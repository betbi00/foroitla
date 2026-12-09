<?php
// =========================================================
// Contenido público (solo lectura)
//   GET contenido.php?que=inicio                      -> estadísticas + anuncios próximos
//   GET contenido.php?que=comunicados&q=&area=&pagina=
//   GET contenido.php?que=comunicado&id=
//   GET contenido.php?que=videos
//   GET contenido.php?que=buscar&q=                    -> búsqueda global
//   GET contenido.php?que=notificaciones               -> (con sesión) últimas notificaciones
//   POST contenido.php?que=leerNotificaciones          -> marca todas como leídas
// =========================================================
require __DIR__ . '/nucleo.php';

const COMUNICADOS_POR_PAGINA = 10;

function pdfUrl(?string $archivo): ?string
{
    return $archivo ? 'uploads/comunicados/' . $archivo : null;
}

function videoFormato(array $v): array
{
    $mini = $v['miniatura'];
    if (!$mini && $v['youtubeId']) {
        $mini = 'https://i.ytimg.com/vi/' . $v['youtubeId'] . '/hqdefault.jpg';
    }
    return [
        'id' => (int)$v['id'],
        'titulo' => $v['titulo'],
        'descripcion' => $v['descripcion'],
        'youtubeId' => $v['youtubeId'],
        'miniatura' => $mini ?: 'img/logo-itla.png',
        'duracion' => $v['duracion'],
        'destacado' => (bool)$v['destacado'],
    ];
}

$que = $_GET['que'] ?? '';

if (metodo() === 'POST') {
    verificarCsrf();
    $u = requiereSesion();
    if ($que === 'leerNotificaciones') {
        consulta('UPDATE notificaciones SET leida = 1 WHERE usuarioId = ? AND leida = 0', [$u['id']]);
        responder(['ok' => true]);
    }
    fallar('Acción no válida.', 404);
}

switch ($que) {
    case 'inicio':
        $stats = consulta("SELECT
            (SELECT COUNT(*) FROM anuncios WHERE fecha >= CURDATE() - INTERVAL 30 DAY) AS anuncios,
            (SELECT COUNT(*) FROM comunicados WHERE publicadoEn >= CURDATE() - INTERVAL 60 DAY) AS comunicados,
            (SELECT COUNT(*) FROM temas) AS temas,
            (SELECT COUNT(*) FROM videos) AS videos,
            (SELECT COUNT(*) FROM usuarios WHERE activo = 1) AS miembros")->fetch();
        $anuncios = consulta('SELECT id, tipo, titulo, descripcion, fecha FROM anuncios
                              WHERE fecha >= CURDATE() ORDER BY fecha LIMIT 6')->fetchAll();
        if (!$anuncios) {
            // Si no hay próximos, mostrar los más recientes
            $anuncios = consulta('SELECT id, tipo, titulo, descripcion, fecha FROM anuncios ORDER BY fecha DESC LIMIT 3')->fetchAll();
        }
        responder(['stats' => array_map('intval', $stats), 'anuncios' => $anuncios]);

    case 'comunicados':
        $where = [];
        $params = [];
        $q = texto($_GET, 'q', 'La búsqueda', 0, 100);
        if ($q !== '') {
            [$condicion, $extra] = condicionBusqueda($q, 'titulo, resumen, contenido', 'titulo');
            $where[] = $condicion;
            array_push($params, ...$extra);
        }
        $area = texto($_GET, 'area', 'El área', 0, 80);
        if ($area !== '' && $area !== 'todos') {
            $where[] = 'area = ?';
            $params[] = $area;
        }
        $sqlWhere = $where ? 'WHERE ' . implode(' AND ', $where) : '';
        $total = (int)consulta("SELECT COUNT(*) FROM comunicados $sqlWhere", $params)->fetchColumn();
        $pagina = entero($_GET, 'pagina', 1, 1, 100000);
        $filas = consulta("SELECT id, titulo, resumen, area, archivoPdf, publicadoEn FROM comunicados $sqlWhere
                           ORDER BY publicadoEn DESC, id DESC
                           LIMIT " . COMUNICADOS_POR_PAGINA . ' OFFSET ' . (($pagina - 1) * COMUNICADOS_POR_PAGINA), $params)->fetchAll();
        responder([
            'comunicados' => array_map(fn($c) => [
                'id' => (int)$c['id'],
                'titulo' => $c['titulo'],
                'resumen' => $c['resumen'],
                'area' => $c['area'],
                'pdf' => pdfUrl($c['archivoPdf']),
                'publicadoEn' => $c['publicadoEn'],
            ], $filas),
            'total' => $total,
            'pagina' => $pagina,
            'hayMas' => $pagina * COMUNICADOS_POR_PAGINA < $total,
            'areas' => consulta('SELECT DISTINCT area FROM comunicados ORDER BY area')->fetchAll(PDO::FETCH_COLUMN),
        ]);

    case 'comunicado':
        $c = consulta('SELECT id, titulo, resumen, contenido, area, archivoPdf, publicadoEn FROM comunicados WHERE id = ?',
            [idObligatorio($_GET)])->fetch();
        if (!$c) {
            fallar('El comunicado no existe.', 404);
        }
        $c['id'] = (int)$c['id'];
        $c['pdf'] = pdfUrl($c['archivoPdf']);
        unset($c['archivoPdf']);
        responder(['comunicado' => $c]);

    case 'videos':
        $filas = consulta('SELECT * FROM videos ORDER BY destacado DESC, id DESC LIMIT 200')->fetchAll();
        responder(['videos' => array_map('videoFormato', $filas)]);

    case 'buscar':
        $q = texto($_GET, 'q', 'La búsqueda', 2, 100);
        $p = patronLike($q);
        [$condTemas, $paramsTemas] = condicionBusqueda($q, 't.titulo, t.mensaje, t.etiquetas', 't.titulo');
        $temas = consulta("SELECT t.id, t.titulo, c.nombre AS categoria, t.respuestasTotal
                           FROM temas t JOIN categorias c ON c.id = t.categoriaId
                           WHERE $condTemas
                           ORDER BY t.actividadEn DESC LIMIT 10", $paramsTemas)->fetchAll();
        [$condCom, $paramsCom] = condicionBusqueda($q, 'titulo, resumen, contenido', 'titulo');
        $comunicados = consulta("SELECT id, titulo, area, publicadoEn FROM comunicados
                                 WHERE $condCom
                                 ORDER BY publicadoEn DESC LIMIT 10", $paramsCom)->fetchAll();
        $videos = consulta('SELECT * FROM videos WHERE titulo LIKE ? OR descripcion LIKE ? ORDER BY id DESC LIMIT 10',
            [$p, $p])->fetchAll();
        $anuncios = consulta('SELECT id, tipo, titulo, descripcion, fecha FROM anuncios
                              WHERE titulo LIKE ? OR descripcion LIKE ? ORDER BY fecha DESC LIMIT 10', [$p, $p])->fetchAll();
        responder([
            'temas' => $temas,
            'comunicados' => $comunicados,
            'videos' => array_map('videoFormato', $videos),
            'anuncios' => $anuncios,
        ]);

    case 'notificaciones':
        $u = requiereSesion();
        $filas = consulta('SELECT id, temaId, mensaje, leida, creadoEn FROM notificaciones
                           WHERE usuarioId = ? ORDER BY id DESC LIMIT 15', [$u['id']])->fetchAll();
        responder(['notificaciones' => array_map(fn($n) => [
            'id' => (int)$n['id'],
            'temaId' => (int)$n['temaId'],
            'mensaje' => $n['mensaje'],
            'leida' => (bool)$n['leida'],
            'creadoEn' => $n['creadoEn'],
        ], $filas)]);

    default:
        fallar('Consulta no válida.', 404);
}
