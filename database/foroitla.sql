-- =========================================================
-- FORO ITLA - Estructura y datos iniciales
-- Ejecutar con:  mysql --default-character-set=utf8mb4 -u USUARIO -p < database/foroitla.sql
-- =========================================================
SET NAMES utf8mb4;
SET time_zone = '-06:00';

CREATE DATABASE IF NOT EXISTS foroitla CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE foroitla;

DROP TABLE IF EXISTS reportes;
DROP TABLE IF EXISTS notificaciones;
DROP TABLE IF EXISTS respuestas;
DROP TABLE IF EXISTS temas;
DROP TABLE IF EXISTS categorias;
DROP TABLE IF EXISTS comunicados;
DROP TABLE IF EXISTS anuncios;
DROP TABLE IF EXISTS videos;
DROP TABLE IF EXISTS intentos;
DROP TABLE IF EXISTS usuarios;

-- ---------- Usuarios ----------
CREATE TABLE usuarios (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nombre VARCHAR(80) NOT NULL,
  correo VARCHAR(120) NOT NULL,
  contrasena VARCHAR(255) NOT NULL,
  rol ENUM('estudiante','docente','oficial','departamento','direccion','admin') NOT NULL DEFAULT 'estudiante',
  cargo VARCHAR(80) NOT NULL DEFAULT 'Estudiante',
  activo TINYINT(1) NOT NULL DEFAULT 1,
  creadoEn DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ultimoAcceso DATETIME NULL,
  UNIQUE KEY uqUsuariosCorreo (correo)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- Foro ----------
CREATE TABLE categorias (
  id TINYINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nombre VARCHAR(40) NOT NULL,
  icono VARCHAR(40) NOT NULL,
  orden TINYINT NOT NULL DEFAULT 0,
  UNIQUE KEY uqCategoriasNombre (nombre)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE temas (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  usuarioId INT UNSIGNED NOT NULL,
  categoriaId TINYINT UNSIGNED NOT NULL,
  titulo VARCHAR(150) NOT NULL,
  mensaje TEXT NOT NULL,
  etiquetas VARCHAR(200) NOT NULL DEFAULT '',
  respuestasTotal INT UNSIGNED NOT NULL DEFAULT 0,
  fijado TINYINT(1) NOT NULL DEFAULT 0,
  cerrado TINYINT(1) NOT NULL DEFAULT 0,
  creadoEn DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  actividadEn DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idxTemasActividad (fijado, actividadEn),
  KEY idxTemasCategoria (categoriaId, fijado, actividadEn),
  KEY idxTemasPopulares (respuestasTotal, actividadEn),
  KEY idxTemasUsuario (usuarioId, actividadEn),
  FULLTEXT KEY ftTemas (titulo, mensaje, etiquetas),
  CONSTRAINT fkTemasUsuario FOREIGN KEY (usuarioId) REFERENCES usuarios(id) ON DELETE CASCADE,
  CONSTRAINT fkTemasCategoria FOREIGN KEY (categoriaId) REFERENCES categorias(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE respuestas (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  temaId INT UNSIGNED NOT NULL,
  usuarioId INT UNSIGNED NOT NULL,
  mensaje TEXT NOT NULL,
  creadoEn DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idxRespuestasTema (temaId, id),
  CONSTRAINT fkRespuestasTema FOREIGN KEY (temaId) REFERENCES temas(id) ON DELETE CASCADE,
  CONSTRAINT fkRespuestasUsuario FOREIGN KEY (usuarioId) REFERENCES usuarios(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE notificaciones (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  usuarioId INT UNSIGNED NOT NULL,
  temaId INT UNSIGNED NOT NULL,
  mensaje VARCHAR(200) NOT NULL,
  leida TINYINT(1) NOT NULL DEFAULT 0,
  creadoEn DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idxNotificacionesUsuario (usuarioId, leida, id),
  CONSTRAINT fkNotificacionesUsuario FOREIGN KEY (usuarioId) REFERENCES usuarios(id) ON DELETE CASCADE,
  CONSTRAINT fkNotificacionesTema FOREIGN KEY (temaId) REFERENCES temas(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE reportes (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  temaId INT UNSIGNED NOT NULL,
  respuestaId INT UNSIGNED NULL,
  usuarioId INT UNSIGNED NOT NULL,
  motivo VARCHAR(300) NOT NULL,
  atendido TINYINT(1) NOT NULL DEFAULT 0,
  creadoEn DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idxReportesAtendido (atendido, id),
  CONSTRAINT fkReportesTema FOREIGN KEY (temaId) REFERENCES temas(id) ON DELETE CASCADE,
  CONSTRAINT fkReportesRespuesta FOREIGN KEY (respuestaId) REFERENCES respuestas(id) ON DELETE CASCADE,
  CONSTRAINT fkReportesUsuario FOREIGN KEY (usuarioId) REFERENCES usuarios(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- Contenido institucional ----------
CREATE TABLE comunicados (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  titulo VARCHAR(200) NOT NULL,
  resumen VARCHAR(400) NOT NULL,
  contenido TEXT NOT NULL,
  area VARCHAR(80) NOT NULL,
  archivoPdf VARCHAR(120) NULL,
  publicadoEn DATE NOT NULL,
  creadoEn DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idxComunicadosPublicado (publicadoEn),
  KEY idxComunicadosArea (area, publicadoEn),
  FULLTEXT KEY ftComunicados (titulo, resumen, contenido)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE anuncios (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  tipo ENUM('Evento','Fecha límite','Novedad','Aviso') NOT NULL DEFAULT 'Aviso',
  titulo VARCHAR(120) NOT NULL,
  descripcion VARCHAR(300) NOT NULL,
  fecha DATE NOT NULL,
  creadoEn DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idxAnunciosFecha (fecha)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE videos (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  titulo VARCHAR(150) NOT NULL,
  descripcion VARCHAR(400) NOT NULL DEFAULT '',
  youtubeId VARCHAR(20) NULL,
  miniatura VARCHAR(120) NULL,
  duracion VARCHAR(10) NOT NULL DEFAULT '',
  destacado TINYINT(1) NOT NULL DEFAULT 0,
  creadoEn DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- Límite de intentos (login, registro, publicaciones) ----------
CREATE TABLE intentos (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  clave VARCHAR(120) NOT NULL,
  creadoEn DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idxIntentosClave (clave, creadoEn)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =========================================================
-- Datos iniciales
-- =========================================================
INSERT INTO categorias (id, nombre, icono, orden) VALUES
  (1, 'Carreras / Áreas', 'bi-book', 1),
  (2, 'Trámites y becas', 'bi-file-earmark-text', 2),
  (3, 'Vida estudiantil', 'bi-people', 3),
  (4, 'Eventos', 'bi-mortarboard', 4);

-- Cuentas institucionales de ejemplo. La contraseña '!' no es un hash válido:
-- nadie puede entrar con ellas hasta que un administrador las reactive.
-- El administrador real se crea con:  php herramientas/crearUsuario.php
INSERT INTO usuarios (id, nombre, correo, contrasena, rol, cargo) VALUES
  (1, 'Ing. Carlos Méndez', 'carlos.mendez@ejemplo.itla', '!', 'docente', 'Docente de Tecnología'),
  (2, 'Bienestar Estudiantil', 'becas@ejemplo.itla', '!', 'oficial', 'Oficina de Becas'),
  (3, 'Laura Castillo', 'laura.castillo@ejemplo.itla', '!', 'departamento', 'Coordinación de Vida Estudiantil'),
  (4, 'Dirección de Vinculación', 'vinculacion@ejemplo.itla', '!', 'direccion', 'Dirección');

INSERT INTO temas (id, usuarioId, categoriaId, titulo, mensaje, etiquetas, respuestasTotal, creadoEn, actividadEn) VALUES
  (1, 1, 1, 'Ruta recomendada para iniciar en Desarrollo de Software',
   'Les comparto una ruta para quienes empiezan: lógica de programación, un lenguaje (Python o JavaScript), Git, bases de datos y un proyecto propio. ¿Qué recursos les han funcionado?',
   'Software,Orientación', 2, NOW() - INTERVAL 1 DAY, NOW() - INTERVAL 3 HOUR),
  (2, 2, 2, 'Documentos necesarios para solicitar una beca',
   'Para la convocatoria vigente necesitas: identificación oficial, comprobante de inscripción, historial académico y comprobante de ingresos. Pregunta aquí tus dudas.',
   'Becas,Trámites', 1, NOW() - INTERVAL 4 DAY, NOW() - INTERVAL 2 DAY),
  (3, 3, 3, 'Voluntariado ITLA: únete a las jornadas de impacto',
   'Estamos formando equipos para las jornadas de voluntariado de este cuatrimestre. Las horas cuentan para servicio social. Comenta si te interesa participar.',
   'Comunidad,Voluntariado', 1, NOW() - INTERVAL 5 DAY, NOW() - INTERVAL 5 DAY),
  (4, 4, 4, 'Tech Talk: innovación y empleabilidad',
   'Egresados y empresas invitadas hablarán de las habilidades más buscadas. Deja aquí tus preguntas para los ponentes.',
   'Eventos,Empleo', 0, NOW() - INTERVAL 6 DAY, NOW() - INTERVAL 6 DAY);

INSERT INTO respuestas (temaId, usuarioId, mensaje, creadoEn) VALUES
  (1, 3, 'Muy útil. Agregaría practicar con ejercicios cortos todos los días.', NOW() - INTERVAL 20 HOUR),
  (1, 4, 'En Vinculación tenemos convenios de prácticas para quienes ya tengan un proyecto en su portafolio.', NOW() - INTERVAL 3 HOUR),
  (2, 3, 'Recuerden que la Oficina de Becas atiende de 9:00 a 15:00.', NOW() - INTERVAL 2 DAY),
  (3, 1, 'Cuenten conmigo para apoyar con el taller de computación básica.', NOW() - INTERVAL 5 DAY);

INSERT INTO comunicados (titulo, resumen, contenido, area, publicadoEn) VALUES
  ('Circular 01: lineamientos para el nuevo período académico',
   'Conoce las fechas clave, procesos de inscripción y orientaciones generales para iniciar con éxito.',
   'A toda la comunidad estudiantil:\n\nSe informa que el nuevo período académico inicia conforme al calendario oficial. La reinscripción se realiza en Servicios Escolares presentando el comprobante de pago y la credencial vigente.\n\nLos horarios estarán disponibles en el portal una semana antes del inicio de clases. Cualquier ajuste de carga académica deberá solicitarse durante la primera semana.\n\nAtentamente,\nRectoría ITLA',
   'Rectoría ITLA', CURDATE() - INTERVAL 3 DAY),
  ('Reglamento actualizado de evaluación estudiantil',
   'Documento de referencia para estudiantes y docentes sobre criterios, calificaciones y recuperación.',
   'El reglamento de evaluación establece que cada asignatura se evalúa con al menos tres parciales. La calificación mínima aprobatoria es 7.0.\n\nLos exámenes de recuperación se programan al final del cuatrimestre y solo aplican a quienes tengan una asistencia mínima del 80%.',
   'Dirección Académica', CURDATE() - INTERVAL 20 DAY),
  ('Comunicado sobre uso responsable de laboratorios',
   'Recomendaciones para cuidar los equipos y mantener espacios de aprendizaje seguros.',
   'Para conservar los laboratorios en buen estado se solicita: no ingresar alimentos ni bebidas, apagar los equipos al terminar, reportar fallas al responsable del área y no instalar software sin autorización.',
   'Servicios Tecnológicos', CURDATE() - INTERVAL 25 DAY);

INSERT INTO anuncios (tipo, titulo, descripcion, fecha) VALUES
  ('Evento', 'Tech Talk ITLA', 'Innovación y empleabilidad con egresados y empresas invitadas.', CURDATE() + INTERVAL 7 DAY),
  ('Fecha límite', 'Convocatoria de becas', 'Entrega de documentos en la Oficina de Becas.', CURDATE() + INTERVAL 14 DAY),
  ('Novedad', 'Inicio de cuatrimestre', 'Consulta horarios y lineamientos del nuevo período académico.', CURDATE() + INTERVAL 21 DAY);

INSERT INTO videos (titulo, descripcion, youtubeId, miniatura, duracion, destacado) VALUES
  ('Tech Talk: innovación y empleabilidad', 'La Dirección de Vinculación conversa con egresados y empresas sobre las habilidades más buscadas y cómo prepararte desde el primer cuatrimestre.', NULL, 'img/video-principal.png', '0:56', 1),
  ('¿Para qué leer?', '', NULL, 'img/video-leer.png', '3:12', 0),
  ('Becas: paso a paso', '', NULL, 'img/video-becas.png', '5:40', 0),
  ('Voluntariado ITLA', '', NULL, 'img/video-voluntariado.png', '2:58', 0),
  ('Laboratorios seguros', '', NULL, 'img/video-laboratorios.png', '4:05', 0);
