-- Borra todo lo creado por las pruebas (funcional.py y estres.py).
-- Los temas, respuestas, notificaciones y reportes se borran en cascada con sus usuarios.
SET NAMES utf8mb4;
DELETE FROM usuarios WHERE correo LIKE '%@prueba.local' OR correo LIKE '%@estres.local';
DELETE FROM intentos;
-- Recalcular contadores de respuestas por si alguna prueba respondió temas reales
UPDATE temas t SET respuestasTotal = (SELECT COUNT(*) FROM respuestas r WHERE r.temaId = t.id);
