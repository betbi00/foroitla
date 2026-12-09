-- =========================================================
-- Datos masivos para pruebas de estrés (NO usar en producción con alumnos reales).
-- 300 usuarios @estres.local, 5,000 temas y 60,000 respuestas.
-- Se borran con pruebas/limpiar.sql
-- =========================================================
SET NAMES utf8mb4;

DROP TEMPORARY TABLE IF EXISTS digitos;
CREATE TEMPORARY TABLE digitos (d INT PRIMARY KEY);
INSERT INTO digitos VALUES (0),(1),(2),(3),(4),(5),(6),(7),(8),(9);

DROP TEMPORARY TABLE IF EXISTS numeros;
CREATE TEMPORARY TABLE numeros (n INT PRIMARY KEY);
INSERT INTO numeros
SELECT a.d + b.d * 10 + c.d * 100 + e.d * 1000 + f.d * 10000 + 1
FROM digitos a, digitos b, digitos c, digitos e, digitos f;   -- 1..100000

-- Usuarios (contraseña inutilizable: solo sirven como autores)
INSERT INTO usuarios (nombre, correo, contrasena, rol, cargo)
SELECT CONCAT('Estrés Usuario ', n), CONCAT('u', n, '@estres.local'), '!',
       ELT(1 + n % 6, 'estudiante', 'estudiante', 'estudiante', 'docente', 'oficial', 'departamento'),
       'Prueba de carga'
FROM numeros WHERE n <= 300;

SET @primerUsuario = (SELECT MIN(id) FROM usuarios WHERE correo LIKE '%@estres.local');

-- Temas repartidos en los últimos 2 años
INSERT INTO temas (usuarioId, categoriaId, titulo, mensaje, etiquetas, creadoEn, actividadEn)
SELECT @primerUsuario + (n % 300),
       1 + (n % 4),
       CONCAT('ESTRES tema ', n, ' sobre ', ELT(1 + n % 5, 'becas', 'programación', 'inscripción', 'servicio social', 'laboratorios')),
       CONCAT('Mensaje de prueba de carga número ', n, '. ', REPEAT('Texto de relleno con acentos: información, trámite, ñandú. ', 1 + n % 8)),
       ELT(1 + n % 4, 'Becas,Trámites', 'Software,Python', 'Eventos', 'Comunidad,Voluntariado'),
       NOW() - INTERVAL (n * 3) HOUR,
       NOW() - INTERVAL (n * 3) HOUR
FROM numeros WHERE n <= 5000;

SET @primerTema = (SELECT MIN(id) FROM temas WHERE titulo LIKE 'ESTRES tema %');

-- Respuestas: 12 por tema en promedio, con algunos temas "virales"
INSERT INTO respuestas (temaId, usuarioId, mensaje, creadoEn)
SELECT CASE WHEN n % 10 = 0 THEN @primerTema + (n % 5) ELSE @primerTema + (n % 5000) END,
       @primerUsuario + ((n * 7) % 300),
       CONCAT('Respuesta de carga ', n, '. ', REPEAT('Comentario de prueba. ', 1 + n % 5)),
       NOW() - INTERVAL n MINUTE
FROM numeros WHERE n <= 60000;

UPDATE temas t
JOIN (SELECT temaId, COUNT(*) total, MAX(creadoEn) ultima FROM respuestas GROUP BY temaId) r ON r.temaId = t.id
SET t.respuestasTotal = r.total, t.actividadEn = GREATEST(t.actividadEn, r.ultima)
WHERE t.titulo LIKE 'ESTRES tema %';

SELECT (SELECT COUNT(*) FROM usuarios) usuarios, (SELECT COUNT(*) FROM temas) temas,
       (SELECT COUNT(*) FROM respuestas) respuestas,
       (SELECT MAX(respuestasTotal) FROM temas) maxRespuestasEnUnTema;
