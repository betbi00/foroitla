<?php
// =========================================================
// FORO ITLA - Núcleo de la API: conexión, sesión, seguridad y utilidades
// =========================================================
declare(strict_types=1);

$CONFIG = require __DIR__ . '/config.php';
date_default_timezone_set($CONFIG['zonaHoraria']);

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');

const ROLES = ['estudiante', 'docente', 'oficial', 'departamento', 'direccion', 'admin'];

// ---------- Errores: nunca mostrar detalles internos al usuario ----------
class ErrorApi extends Exception
{
    public ?string $clave = null;
}

set_exception_handler(function (Throwable $e) {
    if ($e instanceof ErrorApi) {
        $datos = ['error' => $e->getMessage()];
        if ($e->clave) {
            $datos['codigo'] = $e->clave;
        }
        responder($datos, $e->getCode() ?: 400);
    }
    error_log('[foroitla] ' . $e);
    responder(['error' => 'Ocurrió un error en el servidor. Intenta de nuevo.'], 500);
});

function responder(array $datos, int $codigo = 200): void
{
    http_response_code($codigo);
    echo json_encode($datos, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}

function fallar(string $mensaje, int $codigo = 400, ?string $clave = null): void
{
    $e = new ErrorApi($mensaje, $codigo);
    $e->clave = $clave;
    throw $e;
}

// ---------- Base de datos ----------
function db(): PDO
{
    static $pdo = null;
    global $CONFIG;
    if ($pdo === null) {
        $dsn = sprintf('mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4',
            $CONFIG['dbHost'], (int)$CONFIG['dbPuerto'], $CONFIG['dbNombre']);
        try {
            $pdo = new PDO($dsn, $CONFIG['dbUsuario'], $CONFIG['dbContrasena'], [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES => false,
                PDO::ATTR_STRINGIFY_FETCHES => false,
            ]);
        } catch (PDOException $e) {
            error_log('[foroitla] Sin conexión a la BD: ' . $e->getMessage());
            fallar('No hay conexión con la base de datos.', 503);
        }
        $pdo->exec("SET time_zone = '" . (new DateTime())->format('P') . "'");
    }
    return $pdo;
}

function consulta(string $sql, array $params = []): PDOStatement
{
    $st = db()->prepare($sql);
    $st->execute($params);
    return $st;
}

// ---------- Sesión ----------
function iniciarSesion(): void
{
    global $CONFIG;
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }
    session_name('foroitla');
    session_set_cookie_params([
        'lifetime' => 0,
        'path' => '/',
        'secure' => (bool)$CONFIG['https'],
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
    ini_set('session.use_strict_mode', '1');
    session_start();
    if (empty($_SESSION['csrf'])) {
        $_SESSION['csrf'] = bin2hex(random_bytes(32));
    }
}

/** Usuario con sesión (se vuelve a leer de la BD para respetar cambios de rol o bajas). */
function usuarioActual(): ?array
{
    static $usuario = false;
    if ($usuario !== false) {
        return $usuario;
    }
    $usuario = null;
    // Visitantes sin cookie de sesión: no se crea sesión solo por leer (ahorra disco y bloqueos)
    if (metodo() === 'GET' && session_status() !== PHP_SESSION_ACTIVE && empty($_COOKIE['foroitla'])) {
        return null;
    }
    iniciarSesion();
    $idSesion = $_SESSION['usuarioId'] ?? null;
    if (metodo() === 'GET') {
        // En lecturas se libera la sesión de inmediato: otras pestañas del mismo usuario no esperan
        session_write_close();
    }
    if (!empty($idSesion)) {
        $u = consulta('SELECT id, nombre, correo, rol, cargo, activo FROM usuarios WHERE id = ?', [$idSesion])->fetch();
        if ($u && $u['activo']) {
            unset($u['activo']);
            $u['id'] = (int)$u['id'];
            $usuario = $u;
        } elseif (session_status() === PHP_SESSION_ACTIVE) {
            unset($_SESSION['usuarioId']);
        }
    }
    return $usuario;
}

function requiereSesion(): array
{
    $u = usuarioActual();
    if (!$u) {
        fallar('Inicia sesión para continuar.', 401);
    }
    return $u;
}

function requiereAdmin(): array
{
    $u = requiereSesion();
    if ($u['rol'] !== 'admin') {
        fallar('No tienes permiso para esta acción.', 403);
    }
    return $u;
}

/** Las peticiones que cambian datos deben traer el token CSRF en la cabecera X-CSRF-Token. */
function verificarCsrf(): void
{
    iniciarSesion();
    $token = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
    if (!is_string($token) || !hash_equals($_SESSION['csrf'], $token)) {
        fallar('La sesión expiró. Recarga la página.', 403, 'csrf');
    }
}

// ---------- Entrada ----------
function metodo(): string
{
    return $_SERVER['REQUEST_METHOD'] ?? 'GET';
}

/** Cuerpo de la petición: JSON o formulario (para subir archivos). */
function entrada(): array
{
    static $datos = null;
    if ($datos === null) {
        $tipo = $_SERVER['CONTENT_TYPE'] ?? '';
        if (str_contains($tipo, 'application/json')) {
            $crudo = file_get_contents('php://input', false, null, 0, 200000);
            $datos = json_decode($crudo ?: '[]', true);
            if (!is_array($datos)) {
                fallar('Datos inválidos.');
            }
        } else {
            $datos = $_POST;
        }
    }
    return $datos;
}

/** Texto obligatorio u opcional con límites de longitud. Quita caracteres de control. */
function texto(array $origen, string $campo, string $etiqueta, int $min, int $max): string
{
    $valor = $origen[$campo] ?? '';
    if (!is_string($valor) && !is_int($valor)) {
        fallar("$etiqueta no es válido.");
    }
    $valor = (string)$valor;
    if (!mb_check_encoding($valor, 'UTF-8')) {
        fallar("$etiqueta tiene caracteres inválidos.");
    }
    $valor = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', $valor);
    $valor = trim(str_replace("\r\n", "\n", $valor));
    $largo = mb_strlen($valor);
    if ($largo < $min) {
        fallar($min <= 1 ? "$etiqueta es obligatorio." : "$etiqueta debe tener al menos $min caracteres.");
    }
    if ($largo > $max) {
        fallar("$etiqueta no puede pasar de $max caracteres.");
    }
    return $valor;
}

function entero(array $origen, string $campo, int $porDefecto = 0, int $min = 0, int $max = PHP_INT_MAX): int
{
    $valor = $origen[$campo] ?? $porDefecto;
    if (!is_numeric($valor)) {
        return $porDefecto;
    }
    return max($min, min($max, (int)$valor));
}

function idObligatorio(array $origen, string $campo = 'id'): int
{
    $id = entero($origen, $campo, 0, 0);
    if ($id < 1) {
        fallar('Falta el identificador.');
    }
    return $id;
}

// ---------- Límite de intentos (contra fuerza bruta y spam) ----------
function ipCliente(): string
{
    return substr($_SERVER['REMOTE_ADDR'] ?? 'local', 0, 45);
}

/** Falla con 429 si la clave ya llegó al máximo de intentos en la ventana de tiempo. */
function revisarLimite(string $clave, int $maximo, int $segundos, string $mensaje): void
{
    $total = (int)consulta('SELECT COUNT(*) FROM intentos WHERE clave = ? AND creadoEn > NOW() - INTERVAL ? SECOND',
        [substr($clave, 0, 120), $segundos])->fetchColumn();
    if ($total >= $maximo) {
        fallar($mensaje, 429);
    }
}

function registrarIntento(string $clave): void
{
    consulta('INSERT INTO intentos (clave) VALUES (?)', [substr($clave, 0, 120)]);
    // Limpieza ocasional
    if (random_int(1, 200) === 1) {
        consulta('DELETE FROM intentos WHERE creadoEn < NOW() - INTERVAL 1 DAY');
    }
}

/** Revisa y cuenta el intento en un solo paso (para publicaciones y registros). */
function limitar(string $clave, int $maximo, int $segundos, string $mensaje): void
{
    revisarLimite($clave, $maximo, $segundos, $mensaje);
    registrarIntento($clave);
}

// ---------- Utilidades de presentación ----------
function iniciales(string $nombre): string
{
    $limpio = preg_replace('/^(Ing|Lic|Dr|Dra|Mtro|Mtra|Prof)\.?\s+/iu', '', trim($nombre));
    $partes = preg_split('/\s+/u', $limpio, -1, PREG_SPLIT_NO_EMPTY) ?: ['?'];
    $ini = mb_substr($partes[0], 0, 1) . (isset($partes[1]) ? mb_substr($partes[1], 0, 1) : '');
    return mb_strtoupper($ini);
}

function etiquetasLista(string $etiquetas): array
{
    return array_values(array_filter(array_map('trim', explode(',', $etiquetas)), 'strlen'));
}

/**
 * Condición de búsqueda rápida. Usa el índice FULLTEXT con las palabras de 3 letras o más
 * (cada una debe aparecer; también encuentra palabras que empiezan igual: "beca" -> "becas").
 * Si solo hay palabras cortas, busca con LIKE únicamente en la columna principal.
 * Devuelve [sqlCondicion, parametros].
 */
function condicionBusqueda(string $q, string $columnasFulltext, string $columnaCorta): array
{
    $palabras = preg_split('/[^\p{L}\p{N}]+/u', mb_strtolower($q), -1, PREG_SPLIT_NO_EMPTY);
    $largas = array_values(array_filter($palabras, fn($p) => mb_strlen($p) >= 3));
    if ($largas) {
        $booleano = implode(' ', array_map(fn($p) => '+' . $p . '*', array_slice($largas, 0, 8)));
        return ["MATCH($columnasFulltext) AGAINST (? IN BOOLEAN MODE)", [$booleano]];
    }
    return ["$columnaCorta LIKE ?", [patronLike($q)]];
}

/** Ejecuta una transacción y la reintenta si MySQL detecta un interbloqueo entre usuarios simultáneos. */
function transaccion(callable $tarea)
{
    $pdo = db();
    for ($intento = 1; ; $intento++) {
        $pdo->beginTransaction();
        try {
            $resultado = $tarea($pdo);
            $pdo->commit();
            return $resultado;
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            $bloqueo = $e instanceof PDOException && in_array($e->errorInfo[1] ?? 0, [1213, 1205], true);
            if (!$bloqueo || $intento >= 4) {
                throw $e;
            }
            usleep(random_int(20000, 80000) * $intento);
        }
    }
}

/** Para búsquedas con LIKE: escapa % y _ */
function patronLike(string $texto): string
{
    return '%' . addcslashes($texto, '%_\\') . '%';
}
