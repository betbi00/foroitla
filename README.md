# Foro ITLA

**Todo ITLA, en un solo lugar.**

Proyecto de la materia de **Diseño Web**: Ingeniería en Tecnologías de la Información, 7.º cuatrimestre, Instituto Tecnológico Latinoamericano.

## ¿De qué se trata?

En la escuela los avisos llegan por muchos lados (grupos de mensajes, correos, carteles) y no siempre sabes cuál es la información oficial. El Foro ITLA es un portal donde la comunidad puede consultar todo en un solo lugar y platicar sobre lo que le importa.

Esta versión es **solo el diseño** (front-end): las páginas tienen contenido de ejemplo y todavía no se conectan a una base de datos.

## Secciones

| Página | Qué tiene |
|---|---|
| `index.html` | **Inicio**: estadísticas, secciones de la comunidad y avisos del mes |
| `comunicados.html` | **Comunicados**: documentos oficiales con búsqueda, filtro por área, lectura completa y PDF (se guarda desde la ventana de impresión) |
| `foro.html` | **Foro**: temas por categoría, búsqueda y formulario para publicar un tema |
| `tema.html` | **Conversación**: el tema completo con sus respuestas y un formulario para responder |
| `videos.html` | **Videos**: video destacado y lista (marcados como "Próximamente" hasta tener sus enlaces de YouTube) |
| `login.html` | **Entrar / crear cuenta**: diseño del formulario, solo para correos **@itla.mx** |
| `404.html` | Página de error para enlaces que no existen |

## Diseño

- **Colores oficiales ITLA** (ver `herramientas/pantone y tipografía itla.pdf`), definidos como variables al inicio de `css/styles.css`:
  azul marino `#1F3154`, azul turquesa `#0A7B9C`, azul petróleo `#04536D` y azul noche `#19203B`.
- **Modo nocturno**: el botón de luna de la barra lo pone y lo quita. El sitio empieza en claro y el navegador recuerda la elección.
- **Insignias de rol** con colores de la paleta: Docente, Oficial, Departamento, Dirección.
- Diseño adaptable a celular.

## Hecho con

- HTML, CSS, [Bootstrap 5](https://getbootstrap.com/) y Bootstrap Icons
- JavaScript sin frameworks: `js/main.js` (filtros, búsqueda, modo nocturno), `js/temas.js` (conversaciones de ejemplo), `js/comunicados.js` (texto de los comunicados) y `js/tema.js` (página de conversación)

Los temas y respuestas que se publican durante la presentación se guardan en la pestaña del navegador: se mantienen al cambiar de página y se borran al cerrarla.

## Cómo verlo

Abre `index.html` en el navegador, o copia la carpeta a `htdocs` de XAMPP y entra a `http://localhost/foroitla`.

### Al cambiar CSS o JavaScript

Los navegadores guardan `css/` y `js/` en caché. Cuando cambies alguno, sube el número de versión en los enlaces de **todas** las páginas (por ejemplo `styles.css?v=3` → `styles.css?v=4`); si no, quien ya visitó el sitio seguirá viendo la versión anterior.

## Equipo

- Betbirai Mendoza Olvera
- Alejandro Islas Escorcia
- Carlo Yubal Álvarez Juarez

Profesor: Israel Barrera Licona
