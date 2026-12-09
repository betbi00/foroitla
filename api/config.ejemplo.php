<?php
// Copia este archivo como config.local.php y pon los datos de tu servidor.
// config.local.php no se sube a Git.
return [
    'dbHost' => '127.0.0.1',
    'dbPuerto' => 3306,
    'dbNombre' => 'foroitla',
    'dbUsuario' => 'foroitla',
    'dbContrasena' => 'CAMBIA_ESTA_CONTRASENA',
    // Por defecto solo se aceptan registros @itla.mx. Para aceptar cualquier correo:
    // 'dominiosPermitidos' => [],
    // 'https' => true,
];
