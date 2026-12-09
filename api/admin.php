<?php
// =========================================================
// Panel de administración (solo rol admin)
//   GET  admin.php?que=resumen | usuarios&q=&pagina= | reportes | anuncios | videos
//   POST admin.php?accion=guardarComunicado  (multipart: id?, titulo, resumen, contenido, area, publicadoEn, pdf?, quitarPdf?)
//   POST admin.php?accion=eliminarComunicado {id}
//   POST admin.php?accion=guardarAnuncio     {id?, tipo, titulo, descripcion, fecha}
//   POST admin.php?accion=eliminarAnuncio    {id}
//   POST admin.php?accion=guardarVideo       (multipart: id?, titulo, descripcion, youtube, duracion, destacado, miniatura?)
//   POST admin.php?accion=eliminarVideo      {id}
//   POST admin.php?accion=usuario            {id, rol, cargo, activo}
//   POST admin.php?accion=atenderReporte     {id}
// =========================================================
require __DIR__ . '/nucleo.php';

$yo = requiereAdmin();
const DIR_SUBIDAS = __DIR__ . '/../uploads';
const TIPOS_ANUNCIO = ['Evento', 'Fecha límite', 'Novedad', 'Aviso'];

/** Guarda un archivo subido validando su contenido real. Devuelve el nombre generado o null si no se envió. */
function guardarSubida(string $campo, string $carpeta, array $tiposPermitidos, int $maxBytes): ?string
{
    $f = $_FILES[$campo] ?? null;
    if (!$f || ($f['error'] ?? UPLOAD_ERR_NO_FILE) === UPLOAD_ERR_NO_FILE) {
        return null;
    }
    if ($f['error'] === UPLOAD_ERR_INI_SIZE || $f['error'] === UPLOAD_ERR_FORM_SIZE || $f['size'] > $maxBytes) {
        fallar('El archivo pesa demasiado (máximo ' . round($maxBytes / 1048576) . ' MB).');
    }
    if ($f['error'] !== UPLOAD_ERR_OK || !is_uploaded_file($f['tmp_name'])) {
        fallar('No se pudo subir el archivo. Intenta de nuevo.');
    }
    $tipo = (new finfo(FILEINFO_MIME_TYPE))->file($f['tmp_name']);
    if (!isset($tiposPermitidos[$tipo])) {
        fallar('Tipo de archivo no permitido.');
    }
    $destino = DIR_SUBIDAS . '/' . $carpeta;
    if (!is_dir($destino) && !mkdir($destino, 0755, true)) {
        fallar('No se pudo crear la carpeta de subidas. Revisa permisos de uploads/.', 500);
    }
    $nombre = bin2hex(random_bytes(12)) . '.' . $tiposPermitidos[$tipo];
    if (!move_uploaded_file($f['tmp_name'], "$destino/$nombre")) {
        fallar('No se pudo guardar el archivo. Revisa permisos de uploads/.', 500);
    }
    return $nombre;
}

function borrarSubida(string $carpeta, ?string $nombre): void
{
    if ($nombre && preg_match('/^[a-f0-9]{24}\.(pdf|jpg|png|webp)$/', $nombre)) {
        @unlink(DIR_SUBIDAS . "/$carpeta/$nombre");
    }
}

/** Acepta un enlace de YouTube en cualquier formato o el ID directo. */
function youtubeId(string $valor): ?string
{
    $valor = trim($valor);
    if ($valor === '') {
        return null;
    }
    if (preg_match('~^[A-Za-z0-9_-]{11}$~', $valor)) {
        return $valor;
    }
    if (preg_match('~(?:youtube\.com/(?:watch\?(?:.*&)?v=|embed/|shorts/|live/)|youtu\.be/)([A-Za-z0-9_-]{11})~', $valor, $m)) {
        return $m[1];
    }
    fallar('El enlace de YouTube no es válido.');
}

function fecha(array $datos, string $campo, string $etiqueta): string
{
    $v = texto($datos, $campo, $etiqueta, 10, 10);
    $d = DateTime::createFromFormat('!Y-m-d', $v);
    if (!$d || $d->format('Y-m-d') !== $v) {
        fallar("$etiqueta no es válida.");
    }
    return $v;
}

// ===================== Lectura =====================
if (metodo() === 'GET') {
    switch ($_GET['que'] ?? '') {
        case 'resumen':
            responder(consulta('SELECT
                (SELECT COUNT(*) FROM reportes WHERE atendido = 0) AS reportesPendientes,
                (SELECT COUNT(*) FROM usuarios) AS usuarios,
                (SELECT COUNT(*) FROM temas) AS temas,
                (SELECT COUNT(*) FROM respuestas) AS respuestas,
                (SELECT COUNT(*) FROM comunicados) AS comunicados')->fetch());

        case 'usuarios':
            $q = texto($_GET, 'q', 'La búsqueda', 0, 100);
            $params = [];
            $where = '';
            if ($q !== '') {
                $where = 'WHERE nombre LIKE ? OR correo LIKE ?';
                $params = [patronLike($q), patronLike($q)];
            }
            $pagina = entero($_GET, 'pagina', 1, 1, 100000);
            $total = (int)consulta("SELECT COUNT(*) FROM usuarios $where", $params)->fetchColumn();
            $filas = consulta("SELECT id, nombre, correo, rol, cargo, activo, creadoEn, ultimoAcceso,
                                      (contrasena LIKE '$%') AS puedeEntrar
                               FROM usuarios $where ORDER BY id DESC LIMIT 25 OFFSET " . (($pagina - 1) * 25), $params)->fetchAll();
            responder(['usuarios' => $filas, 'total' => $total, 'hayMas' => $pagina * 25 < $total, 'roles' => ROLES]);

        case 'reportes':
            responder(['reportes' => consulta('SELECT r.id, r.temaId, r.respuestaId, r.motivo, r.creadoEn,
                       t.titulo, u.nombre AS reportadoPor,
                       COALESCE(re.mensaje, t.mensaje) AS contenido
                FROM reportes r
                JOIN temas t ON t.id = r.temaId
                JOIN usuarios u ON u.id = r.usuarioId
                LEFT JOIN respuestas re ON re.id = r.respuestaId
                WHERE r.atendido = 0 ORDER BY r.id DESC LIMIT 100')->fetchAll()]);

        case 'anuncios':
            responder(['anuncios' => consulta('SELECT * FROM anuncios ORDER BY fecha DESC LIMIT 200')->fetchAll(),
                'tipos' => TIPOS_ANUNCIO]);

        case 'videos':
            responder(['videos' => consulta('SELECT * FROM videos ORDER BY destacado DESC, id DESC LIMIT 200')->fetchAll()]);

        default:
            fallar('Consulta no válida.', 404);
    }
}

// ===================== Escritura =====================
if (metodo() !== 'POST') {
    fallar('Método no permitido.', 405);
}
verificarCsrf();
$datos = entrada();

switch ($_GET['accion'] ?? '') {
    case 'guardarComunicado':
        $id = entero($datos, 'id');
        $campos = [
            texto($datos, 'titulo', 'El título', 5, 200),
            texto($datos, 'resumen', 'El resumen', 10, 400),
            texto($datos, 'contenido', 'El contenido', 10, 20000),
            texto($datos, 'area', 'El área', 2, 80),
            fecha($datos, 'publicadoEn', 'La fecha de publicación'),
        ];
        $anterior = $id ? consulta('SELECT archivoPdf FROM comunicados WHERE id = ?', [$id])->fetch() : null;
        if ($id && !$anterior) {
            fallar('El comunicado no existe.', 404);
        }
        $pdf = guardarSubida('pdf', 'comunicados', ['application/pdf' => 'pdf'], (int)$CONFIG['pdfMaxMb'] * 1048576);
        $archivo = $anterior['archivoPdf'] ?? null;
        if ($pdf || !empty($datos['quitarPdf'])) {
            borrarSubida('comunicados', $archivo);
            $archivo = $pdf;
        }
        $campos[] = $archivo;
        if ($id) {
            $campos[] = $id;
            consulta('UPDATE comunicados SET titulo = ?, resumen = ?, contenido = ?, area = ?, publicadoEn = ?, archivoPdf = ? WHERE id = ?', $campos);
        } else {
            consulta('INSERT INTO comunicados (titulo, resumen, contenido, area, publicadoEn, archivoPdf) VALUES (?, ?, ?, ?, ?, ?)', $campos);
            $id = (int)db()->lastInsertId();
        }
        responder(['ok' => true, 'id' => $id]);

    case 'eliminarComunicado':
        $id = idObligatorio($datos);
        borrarSubida('comunicados', consulta('SELECT archivoPdf FROM comunicados WHERE id = ?', [$id])->fetchColumn() ?: null);
        consulta('DELETE FROM comunicados WHERE id = ?', [$id]);
        responder(['ok' => true]);

    case 'guardarAnuncio':
        $id = entero($datos, 'id');
        $tipo = texto($datos, 'tipo', 'El tipo', 1, 20);
        if (!in_array($tipo, TIPOS_ANUNCIO, true)) {
            fallar('Tipo de anuncio no válido.');
        }
        $campos = [$tipo, texto($datos, 'titulo', 'El título', 3, 120),
            texto($datos, 'descripcion', 'La descripción', 5, 300), fecha($datos, 'fecha', 'La fecha')];
        if ($id) {
            $campos[] = $id;
            consulta('UPDATE anuncios SET tipo = ?, titulo = ?, descripcion = ?, fecha = ? WHERE id = ?', $campos);
        } else {
            consulta('INSERT INTO anuncios (tipo, titulo, descripcion, fecha) VALUES (?, ?, ?, ?)', $campos);
        }
        responder(['ok' => true]);

    case 'eliminarAnuncio':
        consulta('DELETE FROM anuncios WHERE id = ?', [idObligatorio($datos)]);
        responder(['ok' => true]);

    case 'guardarVideo':
        $id = entero($datos, 'id');
        $duracion = texto($datos, 'duracion', 'La duración', 0, 10);
        if ($duracion !== '' && !preg_match('/^\d{1,2}(:\d{2}){1,2}$/', $duracion)) {
            fallar('La duración debe tener formato 3:45 o 1:02:30.');
        }
        $campos = [
            texto($datos, 'titulo', 'El título', 3, 150),
            texto($datos, 'descripcion', 'La descripción', 0, 400),
            youtubeId(texto($datos, 'youtube', 'El enlace de YouTube', 0, 200)),
            $duracion,
            !empty($datos['destacado']) ? 1 : 0,
        ];
        $anterior = $id ? consulta('SELECT miniatura FROM videos WHERE id = ?', [$id])->fetch() : null;
        if ($id && !$anterior) {
            fallar('El video no existe.', 404);
        }
        $imagen = guardarSubida('miniatura', 'videos', ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp'], 3 * 1048576);
        $miniatura = $anterior['miniatura'] ?? null;
        if ($imagen) {
            if ($miniatura && str_starts_with($miniatura, 'uploads/videos/')) {
                borrarSubida('videos', basename($miniatura));
            }
            $miniatura = 'uploads/videos/' . $imagen;
        }
        $campos[] = $miniatura;
        $pdo = db();
        $pdo->beginTransaction();
        if ($campos[4]) {
            consulta('UPDATE videos SET destacado = 0'); // solo un video destacado
        }
        if ($id) {
            $campos[] = $id;
            consulta('UPDATE videos SET titulo = ?, descripcion = ?, youtubeId = ?, duracion = ?, destacado = ?, miniatura = ? WHERE id = ?', $campos);
        } else {
            consulta('INSERT INTO videos (titulo, descripcion, youtubeId, duracion, destacado, miniatura) VALUES (?, ?, ?, ?, ?, ?)', $campos);
        }
        $pdo->commit();
        responder(['ok' => true]);

    case 'eliminarVideo':
        $id = idObligatorio($datos);
        $mini = consulta('SELECT miniatura FROM videos WHERE id = ?', [$id])->fetchColumn();
        if ($mini && str_starts_with($mini, 'uploads/videos/')) {
            borrarSubida('videos', basename($mini));
        }
        consulta('DELETE FROM videos WHERE id = ?', [$id]);
        responder(['ok' => true]);

    case 'usuario':
        $id = idObligatorio($datos);
        $rol = texto($datos, 'rol', 'El rol', 1, 20);
        if (!in_array($rol, ROLES, true)) {
            fallar('Rol no válido.');
        }
        $activo = !empty($datos['activo']) ? 1 : 0;
        if ($id === $yo['id'] && ($rol !== 'admin' || !$activo)) {
            fallar('No puedes quitarte el rol de administrador ni suspender tu propia cuenta.');
        }
        $cargo = texto($datos, 'cargo', 'El cargo', 2, 80);
        $n = consulta('UPDATE usuarios SET rol = ?, cargo = ?, activo = ? WHERE id = ?', [$rol, $cargo, $activo, $id])->rowCount();
        if (!$n && !consulta('SELECT 1 FROM usuarios WHERE id = ?', [$id])->fetchColumn()) {
            fallar('El usuario no existe.', 404);
        }
        responder(['ok' => true]);

    case 'atenderReporte':
        consulta('UPDATE reportes SET atendido = 1 WHERE id = ?', [idObligatorio($datos)]);
        responder(['ok' => true]);

    default:
        fallar('Acción no válida.', 404);
}
