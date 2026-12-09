<?php
// =========================================================
// Configuración. NO edites este archivo en el servidor:
// copia config.ejemplo.php como config.local.php y cambia ahí tus datos.
// =========================================================

$config = [
    'dbHost' => '127.0.0.1',
    'dbPuerto' => 3306,
    'dbNombre' => 'foroitla',
    'dbUsuario' => 'root',
    'dbContrasena' => '',
    'zonaHoraria' => 'America/Mexico_City',
    // Si se llena, solo se aceptan registros con correos de estos dominios. Ej. ['itla.mx']
    'dominiosPermitidos' => [],
    // Tamaño máximo de PDF en MB (revisa también upload_max_filesize de PHP)
    'pdfMaxMb' => 10,
    // Cuentas que se pueden crear por hora desde una misma IP (contra registros masivos).
    // Es alto porque un salón completo suele salir a internet con la misma IP.
    'registrosPorHora' => 60,
    // true si el sitio se sirve por HTTPS (marca la cookie de sesión como segura)
    'https' => !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off',
];

$local = __DIR__ . '/config.local.php';
if (is_file($local)) {
    $config = array_merge($config, require $local);
}

// Variables de entorno (útiles en pruebas o contenedores)
foreach (['dbHost' => 'FORO_DB_HOST', 'dbPuerto' => 'FORO_DB_PUERTO', 'dbNombre' => 'FORO_DB_NOMBRE',
          'dbUsuario' => 'FORO_DB_USUARIO', 'dbContrasena' => 'FORO_DB_CONTRASENA',
          'registrosPorHora' => 'FORO_REGISTROS_POR_HORA'] as $clave => $env) {
    $valor = getenv($env);
    if ($valor !== false) {
        $config[$clave] = $valor;
    }
}

return $config;
