<?php
// =========================================================
// Sesión: consultar, entrar, registrarse, salir y cambiar contraseña
//   GET  auth.php                      -> usuario actual + token CSRF
//   POST auth.php?accion=entrar        {correo, contrasena}
//   POST auth.php?accion=registro      {nombre, correo, contrasena}
//   POST auth.php?accion=salir
//   POST auth.php?accion=contrasena    {actual, nueva}
// =========================================================
require __DIR__ . '/nucleo.php';

iniciarSesion();

if (metodo() === 'GET') {
    $u = usuarioActual();
    $noLeidas = 0;
    if ($u) {
        $u['iniciales'] = iniciales($u['nombre']);
        $noLeidas = (int)consulta('SELECT COUNT(*) FROM notificaciones WHERE usuarioId = ? AND leida = 0',
            [$u['id']])->fetchColumn();
    }
    responder(['usuario' => $u, 'csrf' => $_SESSION['csrf'], 'noLeidas' => $noLeidas]);
}

if (metodo() !== 'POST') {
    fallar('Método no permitido.', 405);
}
verificarCsrf();
$datos = entrada();
$accion = $_GET['accion'] ?? '';

function correoValido(array $datos): string
{
    $correo = mb_strtolower(texto($datos, 'correo', 'El correo', 3, 120));
    if (!filter_var($correo, FILTER_VALIDATE_EMAIL)) {
        fallar('Escribe un correo válido.');
    }
    return $correo;
}

function contrasenaSegura(array $datos, string $campo): string
{
    $c = $datos[$campo] ?? '';
    if (!is_string($c) || strlen($c) < 8) {
        fallar('La contraseña debe tener al menos 8 caracteres.');
    }
    if (strlen($c) > 72) {
        fallar('La contraseña no puede pasar de 72 caracteres.');
    }
    if (!preg_match('/[A-Za-z]/', $c) || !preg_match('/\d/', $c)) {
        fallar('La contraseña debe combinar letras y números.');
    }
    return $c;
}

function abrirSesion(int $id): void
{
    session_regenerate_id(true);
    $_SESSION['usuarioId'] = $id;
    $_SESSION['csrf'] = bin2hex(random_bytes(32));
    consulta('UPDATE usuarios SET ultimoAcceso = NOW() WHERE id = ?', [$id]);
}

switch ($accion) {
    case 'entrar':
        $correo = correoValido($datos);
        $contrasena = is_string($datos['contrasena'] ?? null) ? $datos['contrasena'] : '';
        // Solo cuentan los intentos fallidos. El límite por IP es alto porque en la escuela
        // muchos alumnos comparten la misma IP pública.
        revisarLimite('login-ip:' . ipCliente(), 100, 900, 'Demasiados intentos fallidos desde esta red. Espera 15 minutos.');
        revisarLimite('login:' . $correo, 8, 900, 'Demasiados intentos con este correo. Espera 15 minutos.');
        $u = consulta('SELECT id, contrasena, activo FROM usuarios WHERE correo = ?', [$correo])->fetch();
        if (!$u || !password_verify($contrasena, $u['contrasena'])) {
            registrarIntento('login-ip:' . ipCliente());
            registrarIntento('login:' . $correo);
            fallar('Correo o contraseña incorrectos.', 401);
        }
        if (!$u['activo']) {
            fallar('Tu cuenta está suspendida. Contacta a la administración.', 403);
        }
        if (password_needs_rehash($u['contrasena'], PASSWORD_DEFAULT)) {
            consulta('UPDATE usuarios SET contrasena = ? WHERE id = ?', [password_hash($contrasena, PASSWORD_DEFAULT), $u['id']]);
        }
        abrirSesion((int)$u['id']);
        responder(['ok' => true, 'csrf' => $_SESSION['csrf']]);

    case 'registro':
        $nombre = texto($datos, 'nombre', 'El nombre', 3, 60);
        $correo = correoValido($datos);
        if (mb_strlen($correo) > 60) {
            fallar('El correo no puede pasar de 60 caracteres.');
        }
        $contrasena = contrasenaSegura($datos, 'contrasena');
        $dominios = $CONFIG['dominiosPermitidos'];
        if ($dominios && !in_array(substr(strrchr($correo, '@'), 1), $dominios, true)) {
            fallar('Usa tu correo institucional (' . implode(', ', $dominios) . ').');
        }
        limitar('registro:' . ipCliente(), (int)$CONFIG['registrosPorHora'], 3600, 'Se crearon demasiadas cuentas desde esta red en la última hora. Intenta más tarde.');
        try {
            consulta('INSERT INTO usuarios (nombre, correo, contrasena) VALUES (?, ?, ?)',
                [$nombre, $correo, password_hash($contrasena, PASSWORD_DEFAULT)]);
        } catch (PDOException $e) {
            if ($e->getCode() === '23000') {
                fallar('Ya existe una cuenta con ese correo.', 409);
            }
            throw $e;
        }
        abrirSesion((int)db()->lastInsertId());
        responder(['ok' => true, 'csrf' => $_SESSION['csrf']], 201);

    case 'salir':
        $_SESSION = [];
        session_regenerate_id(true);
        $_SESSION['csrf'] = bin2hex(random_bytes(32));
        responder(['ok' => true, 'csrf' => $_SESSION['csrf']]);

    case 'contrasena':
        $u = requiereSesion();
        $actual = is_string($datos['actual'] ?? null) ? $datos['actual'] : '';
        limitar('contrasena:' . $u['id'], 8, 900, 'Demasiados intentos. Espera 15 minutos.');
        $hash = consulta('SELECT contrasena FROM usuarios WHERE id = ?', [$u['id']])->fetchColumn();
        if (!password_verify($actual, (string)$hash)) {
            fallar('La contraseña actual no es correcta.');
        }
        $nueva = contrasenaSegura($datos, 'nueva');
        consulta('UPDATE usuarios SET contrasena = ? WHERE id = ?', [password_hash($nueva, PASSWORD_DEFAULT), $u['id']]);
        session_regenerate_id(true);
        responder(['ok' => true]);

    default:
        fallar('Acción no válida.', 404);
}
