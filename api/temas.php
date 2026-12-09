<?php
// =========================================================
// Foro: temas y respuestas
//   GET  temas.php?cat=&q=&orden=recientes|populares|sinRespuesta&mios=1&pagina=1
//   GET  temas.php?id=5&pagina=1                     -> tema con sus respuestas
//   POST temas.php?accion=crear              {titulo, categoriaId, etiquetas, mensaje}
//   POST temas.php?accion=editar             {id, titulo, categoriaId, etiquetas, mensaje}
//   POST temas.php?accion=eliminar           {id}
//   POST temas.php?accion=responder          {temaId, mensaje}
//   POST temas.php?accion=editarRespuesta    {id, mensaje}
//   POST temas.php?accion=eliminarRespuesta  {id}
//   POST temas.php?accion=moderar            {id, fijado, cerrado}   (admin)
//   POST temas.php?accion=reportar           {temaId, respuestaId?, motivo}
// =========================================================
require __DIR__ . '/nucleo.php';

const TEMAS_POR_PAGINA = 15;
const RESPUESTAS_POR_PAGINA = 20;

function autor(array $fila): array
{
    return [
        'nombre' => $fila['autorNombre'],
        'cargo' => $fila['autorCargo'],
        'rol' => $fila['autorRol'],
        'iniciales' => iniciales($fila['autorNombre']),
    ];
}

function puedeEditar(?array $u, int $usuarioId): bool
{
    return $u && ($u['id'] === $usuarioId || $u['rol'] === 'admin');
}

function categoriaValida(array $datos): int
{
    $id = entero($datos, 'categoriaId');
    if (!consulta('SELECT 1 FROM categorias WHERE id = ?', [$id])->fetchColumn()) {
        fallar('Elige una categoría válida.');
    }
    return $id;
}

function etiquetasValidas(array $datos): string
{
    $crudo = texto($datos, 'etiquetas', 'Las etiquetas', 0, 200);
    $lista = [];
    foreach (explode(',', $crudo) as $t) {
        $t = trim(ltrim(trim($t), '#'));
        $t = preg_replace('/[^\p{L}\p{N}_\- ]/u', '', $t);
        if ($t !== '' && mb_strlen($t) <= 30 && !in_array(mb_strtolower($t), array_map('mb_strtolower', $lista), true)) {
            $lista[] = $t;
        }
    }
    return implode(',', array_slice($lista, 0, 5));
}

function temaExistente(int $id): array
{
    $t = consulta('SELECT id, usuarioId, titulo, cerrado FROM temas WHERE id = ?', [$id])->fetch();
    if (!$t) {
        fallar('El tema no existe o fue eliminado.', 404);
    }
    return $t;
}

// ===================== Lectura =====================
if (metodo() === 'GET') {
    $u = usuarioActual();

    // ---------- Un tema con sus respuestas ----------
    if (isset($_GET['id'])) {
        $id = idObligatorio($_GET);
        $t = consulta('SELECT t.*, c.nombre AS categoria, c.icono,
                              u.nombre AS autorNombre, u.cargo AS autorCargo, u.rol AS autorRol
                       FROM temas t
                       JOIN categorias c ON c.id = t.categoriaId
                       JOIN usuarios u ON u.id = t.usuarioId
                       WHERE t.id = ?', [$id])->fetch();
        if (!$t) {
            fallar('El tema no existe o fue eliminado.', 404);
        }
        $total = (int)$t['respuestasTotal'];
        $paginas = max(1, (int)ceil($total / RESPUESTAS_POR_PAGINA));
        $pagina = entero($_GET, 'pagina', 1, 1, $paginas);
        $respuestas = consulta('SELECT r.id, r.usuarioId, r.mensaje, r.creadoEn,
                                       u.nombre AS autorNombre, u.cargo AS autorCargo, u.rol AS autorRol
                                FROM respuestas r JOIN usuarios u ON u.id = r.usuarioId
                                WHERE r.temaId = ?
                                ORDER BY r.id
                                LIMIT ' . RESPUESTAS_POR_PAGINA . ' OFFSET ' . (($pagina - 1) * RESPUESTAS_POR_PAGINA),
            [$id])->fetchAll();

        // Al abrir el tema se marcan como leídas sus notificaciones
        if ($u) {
            consulta('UPDATE notificaciones SET leida = 1 WHERE usuarioId = ? AND temaId = ? AND leida = 0', [$u['id'], $id]);
        }

        responder([
            'tema' => [
                'id' => (int)$t['id'],
                'titulo' => $t['titulo'],
                'mensaje' => $t['mensaje'],
                'categoria' => $t['categoria'],
                'categoriaId' => (int)$t['categoriaId'],
                'icono' => $t['icono'],
                'etiquetas' => etiquetasLista($t['etiquetas']),
                'respuestasTotal' => $total,
                'fijado' => (bool)$t['fijado'],
                'cerrado' => (bool)$t['cerrado'],
                'creadoEn' => $t['creadoEn'],
                'autor' => autor($t),
                'puedeEditar' => puedeEditar($u, (int)$t['usuarioId']),
            ],
            'respuestas' => array_map(fn($r) => [
                'id' => (int)$r['id'],
                'mensaje' => $r['mensaje'],
                'creadoEn' => $r['creadoEn'],
                'autor' => autor($r),
                'puedeEditar' => puedeEditar($u, (int)$r['usuarioId']),
            ], $respuestas),
            'pagina' => $pagina,
            'paginas' => $paginas,
            'esAdmin' => $u && $u['rol'] === 'admin',
            'conSesion' => (bool)$u,
        ]);
    }

    // ---------- Lista de temas ----------
    $where = [];
    $params = [];
    $cat = entero($_GET, 'cat');
    if ($cat > 0) {
        $where[] = 't.categoriaId = ?';
        $params[] = $cat;
    }
    $q = texto($_GET, 'q', 'La búsqueda', 0, 100);
    if ($q !== '') {
        [$condicion, $extra] = condicionBusqueda($q, 't.titulo, t.mensaje, t.etiquetas', 't.titulo');
        $where[] = $condicion;
        array_push($params, ...$extra);
    }
    if (!empty($_GET['mios'])) {
        $yo = requiereSesion();
        $where[] = 't.usuarioId = ?';
        $params[] = $yo['id'];
    }
    $orden = $_GET['orden'] ?? 'recientes';
    if ($orden === 'sinRespuesta') {
        $where[] = 't.respuestasTotal = 0';
    }
    $sqlWhere = $where ? 'WHERE ' . implode(' AND ', $where) : '';
    // Cada orden coincide con un índice de la tabla temas para no ordenar miles de filas
    $orderBy = match ($orden) {
        'populares' => 't.respuestasTotal DESC, t.actividadEn DESC, t.id DESC',
        'sinRespuesta' => 't.actividadEn DESC, t.id DESC',
        default => 't.fijado DESC, t.actividadEn DESC, t.id DESC',
    };

    $total = (int)consulta("SELECT COUNT(*) FROM temas t $sqlWhere", $params)->fetchColumn();
    $pagina = entero($_GET, 'pagina', 1, 1, 100000);
    $offset = ($pagina - 1) * TEMAS_POR_PAGINA;
    $filas = [];
    if ($offset < $total) {
        // Primero se eligen solo los ids de la página (rápido, usa índices) y luego se traen sus datos
        $filas = consulta("SELECT t.id, t.titulo, t.etiquetas, t.respuestasTotal, t.fijado, t.cerrado, t.creadoEn, t.actividadEn,
                                  c.nombre AS categoria, c.icono,
                                  u.nombre AS autorNombre, u.cargo AS autorCargo, u.rol AS autorRol
                           FROM (SELECT t.id FROM temas t $sqlWhere ORDER BY $orderBy
                                 LIMIT " . TEMAS_POR_PAGINA . " OFFSET $offset) pagina
                           JOIN temas t ON t.id = pagina.id
                           JOIN categorias c ON c.id = t.categoriaId
                           JOIN usuarios u ON u.id = t.usuarioId
                           ORDER BY $orderBy", $params)->fetchAll();
    }

    responder([
        'temas' => array_map(fn($t) => [
            'id' => (int)$t['id'],
            'titulo' => $t['titulo'],
            'categoria' => $t['categoria'],
            'icono' => $t['icono'],
            'etiquetas' => etiquetasLista($t['etiquetas']),
            'respuestasTotal' => (int)$t['respuestasTotal'],
            'fijado' => (bool)$t['fijado'],
            'cerrado' => (bool)$t['cerrado'],
            'creadoEn' => $t['creadoEn'],
            'actividadEn' => $t['actividadEn'],
            'autor' => autor($t),
        ], $filas),
        'total' => $total,
        'pagina' => $pagina,
        'hayMas' => $pagina * TEMAS_POR_PAGINA < $total,
        'categorias' => consulta('SELECT id, nombre, icono FROM categorias ORDER BY orden')->fetchAll(),
    ]);
}

// ===================== Escritura =====================
if (metodo() !== 'POST') {
    fallar('Método no permitido.', 405);
}
verificarCsrf();
$u = requiereSesion();
$datos = entrada();
$accion = $_GET['accion'] ?? '';

switch ($accion) {
    case 'crear':
        $titulo = texto($datos, 'titulo', 'El título', 5, 150);
        $categoriaId = categoriaValida($datos);
        $etiquetas = etiquetasValidas($datos);
        $mensaje = texto($datos, 'mensaje', 'El mensaje', 10, 5000);
        limitar('tema:' . $u['id'], 5, 600, 'Publicaste muchos temas seguidos. Espera unos minutos.');
        consulta('INSERT INTO temas (usuarioId, categoriaId, titulo, mensaje, etiquetas) VALUES (?, ?, ?, ?, ?)',
            [$u['id'], $categoriaId, $titulo, $mensaje, $etiquetas]);
        responder(['ok' => true, 'id' => (int)db()->lastInsertId()], 201);

    case 'editar':
        $id = idObligatorio($datos);
        $t = temaExistente($id);
        if (!puedeEditar($u, (int)$t['usuarioId'])) {
            fallar('Solo el autor puede editar este tema.', 403);
        }
        consulta('UPDATE temas SET titulo = ?, categoriaId = ?, etiquetas = ?, mensaje = ? WHERE id = ?', [
            texto($datos, 'titulo', 'El título', 5, 150),
            categoriaValida($datos),
            etiquetasValidas($datos),
            texto($datos, 'mensaje', 'El mensaje', 10, 5000),
            $id,
        ]);
        responder(['ok' => true]);

    case 'eliminar':
        $t = temaExistente(idObligatorio($datos));
        if (!puedeEditar($u, (int)$t['usuarioId'])) {
            fallar('Solo el autor o un administrador pueden eliminar este tema.', 403);
        }
        consulta('DELETE FROM temas WHERE id = ?', [$t['id']]);
        responder(['ok' => true]);

    case 'responder':
        $temaId = idObligatorio($datos, 'temaId');
        $mensaje = texto($datos, 'mensaje', 'La respuesta', 2, 3000);
        temaExistente($temaId);
        limitar('respuesta:' . $u['id'], 10, 120, 'Estás respondiendo muy rápido. Espera un momento.');

        [$respuestaId, $total] = transaccion(function (PDO $pdo) use ($temaId, $mensaje, $u) {
            // Se bloquea primero la fila del tema: así las respuestas simultáneas se forman en fila
            // en lugar de interbloquearse, y el contador nunca se descuadra.
            $t = consulta('SELECT id, titulo, usuarioId, cerrado FROM temas WHERE id = ? FOR UPDATE', [$temaId])->fetch();
            if (!$t) {
                fallar('El tema no existe o fue eliminado.', 404);
            }
            if ($t['cerrado'] && $u['rol'] !== 'admin') {
                fallar('Este tema está cerrado y ya no acepta respuestas.', 403);
            }
            consulta('INSERT INTO respuestas (temaId, usuarioId, mensaje) VALUES (?, ?, ?)', [$temaId, $u['id'], $mensaje]);
            $respuestaId = (int)$pdo->lastInsertId();
            consulta('UPDATE temas SET respuestasTotal = respuestasTotal + 1, actividadEn = NOW() WHERE id = ?', [$temaId]);

            // Avisar al autor del tema y a quienes participaron hace poco (sin repetir y sin avisarte a ti)
            $destinatarios = consulta('SELECT DISTINCT usuarioId FROM (
                                         SELECT usuarioId FROM respuestas WHERE temaId = ? ORDER BY id DESC LIMIT 100
                                       ) ultimos', [$temaId])->fetchAll(PDO::FETCH_COLUMN);
            array_unshift($destinatarios, $t['usuarioId']);
            $aviso = mb_substr($u['nombre'] . ' respondió en «' . $t['titulo'] . '»', 0, 200);
            $insertar = $pdo->prepare('INSERT INTO notificaciones (usuarioId, temaId, mensaje) VALUES (?, ?, ?)');
            foreach (array_slice(array_unique(array_map('intval', $destinatarios)), 0, 30) as $destino) {
                if ($destino !== $u['id']) {
                    $insertar->execute([$destino, $temaId, $aviso]);
                }
            }
            $total = (int)consulta('SELECT respuestasTotal FROM temas WHERE id = ?', [$temaId])->fetchColumn();
            return [$respuestaId, $total];
        });
        responder(['ok' => true, 'id' => $respuestaId,
            'pagina' => max(1, (int)ceil($total / RESPUESTAS_POR_PAGINA))], 201);

    case 'editarRespuesta':
        $id = idObligatorio($datos);
        $r = consulta('SELECT usuarioId FROM respuestas WHERE id = ?', [$id])->fetch();
        if (!$r) {
            fallar('La respuesta no existe.', 404);
        }
        if (!puedeEditar($u, (int)$r['usuarioId'])) {
            fallar('Solo el autor puede editar esta respuesta.', 403);
        }
        consulta('UPDATE respuestas SET mensaje = ? WHERE id = ?', [texto($datos, 'mensaje', 'La respuesta', 2, 3000), $id]);
        responder(['ok' => true]);

    case 'eliminarRespuesta':
        $id = idObligatorio($datos);
        $r = consulta('SELECT usuarioId, temaId FROM respuestas WHERE id = ?', [$id])->fetch();
        if (!$r) {
            fallar('La respuesta no existe.', 404);
        }
        if (!puedeEditar($u, (int)$r['usuarioId'])) {
            fallar('Solo el autor o un administrador pueden eliminar esta respuesta.', 403);
        }
        transaccion(function () use ($id, $r) {
            consulta('SELECT id FROM temas WHERE id = ? FOR UPDATE', [$r['temaId']]);
            if (consulta('DELETE FROM respuestas WHERE id = ?', [$id])->rowCount()) {
                consulta('UPDATE temas SET respuestasTotal = GREATEST(respuestasTotal - 1, 0) WHERE id = ?', [$r['temaId']]);
            }
        });
        responder(['ok' => true]);

    case 'moderar':
        requiereAdmin();
        $t = temaExistente(idObligatorio($datos));
        consulta('UPDATE temas SET fijado = ?, cerrado = ? WHERE id = ?',
            [!empty($datos['fijado']) ? 1 : 0, !empty($datos['cerrado']) ? 1 : 0, $t['id']]);
        responder(['ok' => true]);

    case 'reportar':
        $temaId = idObligatorio($datos, 'temaId');
        temaExistente($temaId);
        $respuestaId = entero($datos, 'respuestaId') ?: null;
        if ($respuestaId && !consulta('SELECT 1 FROM respuestas WHERE id = ? AND temaId = ?', [$respuestaId, $temaId])->fetchColumn()) {
            fallar('La respuesta no existe.', 404);
        }
        $motivo = texto($datos, 'motivo', 'El motivo', 5, 300);
        limitar('reporte:' . $u['id'], 10, 3600, 'Enviaste muchos reportes. Intenta más tarde.');
        consulta('INSERT INTO reportes (temaId, respuestaId, usuarioId, motivo) VALUES (?, ?, ?, ?)',
            [$temaId, $respuestaId, $u['id'], $motivo]);
        responder(['ok' => true], 201);

    default:
        fallar('Acción no válida.', 404);
}
