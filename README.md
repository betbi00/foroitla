# Foro ITLA

**Todo ITLA, en un solo lugar.**

Proyecto de la materia de **Diseño Web**: Ingeniería en Tecnologías de la Información, 7.º cuatrimestre, Instituto Tecnológico Latinoamericano.

## ¿De qué se trata?

En la escuela los avisos llegan por muchos lados (grupos de mensajes, correos, carteles) y no siempre sabes cuál es la información oficial. El Foro ITLA es un portal donde la comunidad puede consultar todo en un solo lugar y platicar sobre lo que le importa.

## Secciones

| Página | Qué tiene |
|---|---|
| `index.html` | **Inicio**: estadísticas reales, próximos avisos y últimas conversaciones |
| `comunicados.html` | **Comunicados**: documentos oficiales con búsqueda, filtro por área, lectura completa, PDF, imprimir y enlace para compartir |
| `foro.html` | **Foro**: temas por categoría, búsqueda, orden (recientes, más respondidos, sin respuesta), "Mis temas" y publicar |
| `tema.html` | **Conversación**: el tema con sus respuestas paginadas, responder, editar, eliminar y reportar |
| `videos.html` | **Videos**: video destacado y lista, con reproductor de YouTube |
| `buscar.html` | **Búsqueda global** en foro, comunicados, avisos y videos |
| `login.html` | **Entrar / crear cuenta** |
| `admin.html` | **Panel de administración**: reportes, comunicados con PDF, avisos, videos y usuarios (roles y suspensiones) |

Otras funciones: notificaciones cuando alguien responde tus temas, insignias de rol (Docente, Oficial, Departamento, Dirección), cambio de contraseña, borrador automático al escribir un tema y diseño para celular.

## Hecho con

- HTML, CSS, [Bootstrap 5](https://getbootstrap.com/) y Bootstrap Icons
- JavaScript (sin frameworks) que consume una API en **PHP 8**
- **MySQL 8** o **MariaDB 10.4+**

## Instalación en el servidor

Requisitos: Apache con PHP 8.1 o más reciente (extensiones `pdo_mysql`, `mbstring` y `fileinfo`), y MySQL o MariaDB. Se recomienda tener **OPcache** activado.

1. **Sube los archivos** al servidor, por ejemplo a `/var/www/foroitla` o a `htdocs/foroitla` en XAMPP. No hace falta subir la carpeta `pruebas/`.
2. **Crea la base de datos** (el script crea la base `foroitla` con todas sus tablas y los datos de ejemplo):
   ```bash
   mysql --default-character-set=utf8mb4 -u root -p < database/foroitla.sql
   ```
   Si es un servidor real, crea un usuario solo para el foro:
   ```sql
   CREATE USER 'foroitla'@'localhost' IDENTIFIED BY 'una-contraseña-larga';
   GRANT SELECT, INSERT, UPDATE, DELETE ON foroitla.* TO 'foroitla'@'localhost';
   ```
3. **Configura la conexión:** copia `api/config.ejemplo.php` como `api/config.local.php` y pon el usuario y la contraseña de MySQL. Ese archivo no se sube a Git.
   - Por defecto solo se pueden crear cuentas con correo **@itla.mx**. Para aceptar cualquier correo pon `dominiosPermitidos => []`.
   - `https => true` si el sitio va con HTTPS.
4. **Permisos:** el servidor web debe poder escribir en `uploads/` (ahí se guardan los PDF y las miniaturas):
   ```bash
   sudo chown -R www-data:www-data uploads && sudo chmod 755 uploads
   ```
5. **Crea la cuenta de administrador** desde la consola del servidor:
   ```bash
   php herramientas/crearUsuario.php "Nombre Apellido" correo@itla.mx admin
   ```
   El mismo comando sirve para **restablecer la contraseña** de cualquier usuario.
6. Abre el sitio, entra con esa cuenta y usa **Panel de administración** para publicar comunicados, avisos y videos.

### Apache

El archivo `.htaccess` ya incluido bloquea el acceso a la configuración, a la base de datos y a las herramientas, y evita que se ejecute código dentro de `uploads/`. Para que funcione, el `VirtualHost` necesita `AllowOverride All`.

Si usas **nginx**, agrega reglas equivalentes: denegar `/api/config*.php`, `/api/nucleo.php`, `/database/`, `/herramientas/` y `/pruebas/`, y no ejecutar PHP en `/uploads/`.

### Al cambiar CSS o JavaScript

Los navegadores guardan `css/` y `js/` en caché un día. Cuando cambies alguno, sube el número de versión en los enlaces de **todas** las páginas (por ejemplo `styles.css?v=2` → `styles.css?v=3`); si no, quien ya visitó el sitio seguirá viendo la versión anterior.

### Videos

Los videos se suben a YouTube (pueden ser "No listados") y en el panel solo se pega el enlace. Así no se gasta espacio ni ancho de banda del servidor.

## Seguridad

- Contraseñas con `password_hash` (bcrypt) y mínimo de 8 caracteres con letras y números.
- Sesiones con cookie `HttpOnly` y `SameSite`, y protección CSRF en todo lo que modifica datos.
- Consultas preparadas (PDO) en toda la API.
- Todo el texto de los usuarios se escapa al mostrarse, para evitar inyección de HTML.
- Límite de intentos: 8 contraseñas incorrectas por correo cada 15 minutos; también hay límites contra spam de temas, respuestas, reportes y registros. Los límites por IP son altos a propósito, porque en la escuela todo un salón comparte la misma IP pública.
- Los PDF se validan por su contenido real, no por la extensión, y se guardan con nombres aleatorios.

## Pruebas

En `pruebas/` hay scripts en Python (sin dependencias externas):

Las pruebas crean cuentas `@prueba.local` y `@estres.local`, así que mientras corren el servidor debe aceptar cualquier dominio: en Apache agrega `SetEnv FORO_DOMINIOS ""` (o pon `dominiosPermitidos => []` en `config.local.php`) y quítalo al terminar.

```bash
# 77 pruebas funcionales: registro, permisos, foro, notificaciones, límites, panel admin, archivos protegidos
python pruebas/funcional.py http://localhost/foroitla correoAdmin contraseñaAdmin

# Estrés: carga 5,000 temas y 60,000 respuestas, y luego simula muchas personas a la vez
mysql --default-character-set=utf8mb4 -u root -p foroitla < pruebas/datosMasivos.sql
python pruebas/estres.py http://localhost/foroitla --usuarios 100

# Borrar todo lo creado por las pruebas
mysql --default-character-set=utf8mb4 -u root -p foroitla < pruebas/limpiar.sql
```

Resultados en una laptop con Windows y XAMPP, con 5,000 temas y 60,000 respuestas cargados:

- 100 personas navegando sin pausa al mismo tiempo: **0 errores**.
- 40 personas respondiendo el mismo tema a la vez (200 respuestas): **0 errores** y el contador de respuestas exacto.
- Búsquedas en ~70 ms gracias a índices FULLTEXT (sin importar acentos: "programacion" encuentra "programación").
- Peticiones abusivas (cuerpos de 3 MB, inyección SQL, UTF-8 inválido, páginas absurdas): todas rechazadas sin tumbar el servidor.

## Equipo

- Betbirai Mendoza Olvera
- Alejandro Islas Escorcia
- Carlo Yubal Álvarez Juarez

Profesor: Israel Barrera Licona
