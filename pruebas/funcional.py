"""
Pruebas funcionales del Foro ITLA: recorre lo que hace un visitante, un estudiante y un administrador.

Uso:
    python pruebas/funcional.py http://localhost/foroitla correoAdmin contrasenaAdmin [--sin-subidas]

--sin-subidas  omite las pruebas de subir PDF (útil si un antivirus local inspecciona las subidas).

Crea cuentas @prueba.local. Para borrarlas después:
    mysql --default-character-set=utf8mb4 -u USUARIO -p foroitla < pruebas/limpiar.sql
Nota: el registro limita las cuentas por hora por IP (registrosPorHora); esta prueba crea 2.
"""
import sys
import time

from cliente import Cliente

if len(sys.argv) < 4:
    print(__doc__)
    sys.exit(1)

BASE, ADMIN_CORREO, ADMIN_CLAVE = sys.argv[1:4]
SIN_SUBIDAS = "--sin-subidas" in sys.argv
marca = str(int(time.time()))[-6:]
fallos = 0
total = 0


def revisar(nombre, condicion, detalle=""):
    global fallos, total
    total += 1
    if condicion:
        print(f"  OK   {nombre}")
    else:
        fallos += 1
        print(f"  FALLA {nombre}  ->  {detalle}")


print("\n== Visitante sin sesión ==")
v = Cliente(BASE)
e, d = v.get("auth.php")
revisar("consulta de sesión", e == 200 and d["usuario"] is None and len(d["csrf"]) == 64, d)
e, d = v.get("contenido.php?que=inicio")
revisar("inicio con estadísticas y avisos", e == 200 and "stats" in d and isinstance(d["anuncios"], list), d)
e, d = v.get("temas.php")
revisar("lista de temas", e == 200 and "temas" in d and "total" in d, d)
e, d = v.get("contenido.php?que=comunicados")
revisar("lista de comunicados", e == 200 and "comunicados" in d, d)
e, d = v.get("contenido.php?que=videos")
revisar("lista de videos", e == 200 and "videos" in d, d)
e, d = v.get("contenido.php?que=buscar&q=beca")
revisar("búsqueda global", e == 200 and "temas" in d, d)
e, d = v.get("contenido.php?que=buscar&q=x")
revisar("búsqueda demasiado corta se rechaza", e == 400, d)
e, d = v.get("temas.php?id=999999999")
revisar("tema inexistente da 404", e == 404, d)
e, d = v.get("temas.php?id=abc")
revisar("id no numérico se rechaza", e == 400, d)
e, d = v.get("temas.php?q=%25%27%22%3B--")
revisar("búsqueda con caracteres de inyección SQL no rompe", e == 200, d)
e, d = v.post("temas.php?accion=crear", {"titulo": "x"})
revisar("publicar sin sesión da 401", e == 401, d)
e, d = v.post("temas.php?accion=crear", {}, csrf=False)
revisar("POST sin token CSRF se rechaza", e == 403 and d.get("codigo") == "csrf", d)
e, d = v.get("admin.php?que=resumen")
revisar("panel admin sin sesión da 401", e == 401, d)
e, d = v.get("contenido.php?que=notificaciones")
revisar("notificaciones sin sesión da 401", e == 401, d)

print("\n== Registro e inicio de sesión ==")
ana = Cliente(BASE)
correo_ana = f"ana{marca}@prueba.local"
e, d = ana.post("auth.php?accion=registro", {"nombre": "Ana Pérez Ñúñez", "correo": correo_ana, "contrasena": "clave1234"})
revisar("registro con acentos y ñ", e == 201, d)
e, d = ana.get("auth.php")
revisar("sesión iniciada tras registro", d.get("usuario") and d["usuario"]["nombre"] == "Ana Pérez Ñúñez" and d["usuario"]["iniciales"] == "AP", d)
e, d = Cliente(BASE).post("auth.php?accion=registro", {"nombre": "Otra", "correo": correo_ana.upper(), "contrasena": "clave1234"})
revisar("correo duplicado (aunque cambie mayúsculas) se rechaza", e == 409, d)
e, d = Cliente(BASE).post("auth.php?accion=registro", {"nombre": "Débil", "correo": f"d{marca}@prueba.local", "contrasena": "12345678"})
revisar("contraseña sin letras se rechaza", e == 400, d)
e, d = Cliente(BASE).post("auth.php?accion=registro", {"nombre": "Mal", "correo": "no-es-correo", "contrasena": "clave1234"})
revisar("correo inválido se rechaza", e == 400, d)
e, d = Cliente(BASE).post("auth.php?accion=registro", {"nombre": ["array"], "correo": "a@b.c", "contrasena": "clave1234"})
revisar("tipos de dato raros no truenan el servidor", e == 400, d)

pepe = Cliente(BASE)
correo_pepe = f"pepe{marca}@prueba.local"
e, d = pepe.post("auth.php?accion=registro", {"nombre": "Pepe Ruiz", "correo": correo_pepe, "contrasena": "clave1234"})
revisar("segundo usuario", e == 201, d)

malo = Cliente(BASE)
e, d = malo.post("auth.php?accion=entrar", {"correo": correo_ana, "contrasena": "incorrecta1"})
revisar("contraseña incorrecta da 401", e == 401, d)

print("\n== Foro ==")
e, d = ana.post("temas.php?accion=crear", {
    "titulo": "<script>alert('xss')</script> ¿Cómo tramito mi beca?",
    "categoriaId": 2,
    "etiquetas": "#Becas, becas, <b>html</b>, Trámites, a, b, c, d",
    "mensaje": "Hola, ¿alguien sabe qué documentos piden? <img src=x onerror=alert(1)>",
})
revisar("crear tema", e == 201 and d.get("id"), d)
tema_id = d.get("id")
e, d = ana.get(f"temas.php?id={tema_id}")
t = d.get("tema", {})
revisar("el tema guarda el texto tal cual (se escapa al mostrar)", t.get("titulo", "").startswith("<script>"), t)
revisar("etiquetas limpias, sin duplicados y máximo 5", t.get("etiquetas") == ["Becas", "bhtmlb", "Trámites", "a", "b"], t.get("etiquetas"))
revisar("la autora puede editar", t.get("puedeEditar") is True, t)
e, d = ana.post("temas.php?accion=crear", {"titulo": "Título válido", "categoriaId": 99, "mensaje": "mensaje suficiente"})
revisar("categoría inexistente se rechaza", e == 400, d)
e, d = ana.post("temas.php?accion=crear", {"titulo": "abc", "categoriaId": 1, "mensaje": "mensaje suficiente"})
revisar("título corto se rechaza", e == 400, d)
e, d = ana.post("temas.php?accion=crear", {"titulo": "Título largo", "categoriaId": 1, "mensaje": "x" * 5001})
revisar("mensaje de más de 5000 caracteres se rechaza", e == 400, d)

e, d = pepe.get(f"temas.php?id={tema_id}")
revisar("otro usuario no puede editar", d["tema"]["puedeEditar"] is False, d["tema"])
e, d = pepe.post("temas.php?accion=responder", {"temaId": tema_id, "mensaje": "Piden INE y comprobante 😀"})
revisar("responder (con emoji)", e == 201, d)
respuesta_id = d.get("id")
e, d = ana.get("auth.php")
revisar("la autora recibe notificación", d.get("noLeidas", 0) >= 1, d)
e, d = ana.get("contenido.php?que=notificaciones")
revisar("la notificación menciona a quien respondió", any("Pepe Ruiz" in n["mensaje"] for n in d.get("notificaciones", [])), d)
ana.get(f"temas.php?id={tema_id}")
e, d = ana.get("auth.php")
revisar("abrir el tema marca la notificación como leída", d.get("noLeidas") == 0, d)
e, d = ana.get(f"temas.php?id={tema_id}")
revisar("contador de respuestas = 1 y emoji intacto", d["tema"]["respuestasTotal"] == 1 and "😀" in d["respuestas"][0]["mensaje"], d["tema"])

e, d = ana.post("temas.php?accion=editarRespuesta", {"id": respuesta_id, "mensaje": "lo cambio yo"})
revisar("no se puede editar la respuesta de otro", e == 403, d)
e, d = pepe.post("temas.php?accion=eliminar", {"id": tema_id})
revisar("no se puede borrar el tema de otro", e == 403, d)
e, d = pepe.post("temas.php?accion=editarRespuesta", {"id": respuesta_id, "mensaje": "Piden INE, comprobante e historial"})
revisar("editar respuesta propia", e == 200, d)
e, d = pepe.post("temas.php?accion=moderar", {"id": tema_id, "cerrado": True})
revisar("un estudiante no puede moderar", e == 403, d)
e, d = pepe.post("temas.php?accion=reportar", {"temaId": tema_id, "respuestaId": None, "motivo": "Prueba de reporte"})
revisar("reportar tema", e == 201, d)
e, d = pepe.post("temas.php?accion=reportar", {"temaId": tema_id, "respuestaId": 999999999, "motivo": "Respuesta inexistente"})
revisar("reportar respuesta inexistente da 404", e == 404, d)

e, d = ana.get("temas.php?mios=1")
revisar("filtro 'Mis temas'", d.get("total") == 1 and d["temas"][0]["id"] == tema_id, d)
e, d = ana.get("temas.php?q=tramito&cat=2")
revisar("búsqueda + categoría encuentra el tema", any(x["id"] == tema_id for x in d.get("temas", [])), d)
e, d = ana.get("temas.php?orden=sinRespuesta")
revisar("orden 'sin respuesta' excluye temas respondidos", all(x["respuestasTotal"] == 0 for x in d.get("temas", [])), d)
e, d = ana.get("temas.php?pagina=99999")
revisar("página fuera de rango devuelve lista vacía", e == 200 and d["temas"] == [], d)

print("\n== Límites contra abuso ==")
fuerza = Cliente(BASE)
estados = [fuerza.post("auth.php?accion=entrar", {"correo": f"noexiste{marca}@prueba.local", "contrasena": "x"})[0] for _ in range(10)]
revisar("fuerza bruta: se bloquea tras 8 intentos", estados[:8] == [401] * 8 and estados[8] == 429, estados)
estados = [ana.post("temas.php?accion=crear", {"titulo": f"Spam número {i}", "categoriaId": 1, "mensaje": "mensaje de spam"})[0] for i in range(6)]
revisar("spam de temas: máximo 5 en 10 minutos (contando el anterior)", estados.count(201) == 4 and estados[-1] == 429, estados)

print("\n== Administración ==")
adm = Cliente(BASE)
e, d = adm.post("auth.php?accion=entrar", {"correo": ADMIN_CORREO, "contrasena": ADMIN_CLAVE})
revisar("login admin", e == 200, d)
e, d = adm.get("admin.php?que=reportes")
revisar("ve el reporte", any(r["temaId"] == tema_id for r in d.get("reportes", [])), d)
rep = next((r for r in d.get("reportes", []) if r["temaId"] == tema_id), None)
if rep:
    e, d = adm.post("admin.php?accion=atenderReporte", {"id": rep["id"]})
    revisar("atender reporte", e == 200, d)
e, d = adm.post("temas.php?accion=moderar", {"id": tema_id, "fijado": True, "cerrado": True})
revisar("fijar y cerrar tema", e == 200, d)
e, d = pepe.post("temas.php?accion=responder", {"temaId": tema_id, "mensaje": "¿sigue abierto?"})
revisar("tema cerrado no acepta respuestas", e == 403, d)
e, d = ana.get("temas.php")
revisar("tema fijado aparece primero", d["temas"][0]["id"] == tema_id, d["temas"][0])

if SIN_SUBIDAS:
    print("  (omitidas las pruebas de subida de PDF)")
else:
    pdf = b"%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj 3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n"
    campos = {"titulo": f"Comunicado de prueba {marca}", "resumen": "Resumen de prueba del comunicado",
              "contenido": "Texto completo.\n\nSegundo párrafo con acentos: áéíóú ñ.", "area": "Pruebas", "publicadoEn": "2026-12-01"}
    e, d = adm.subir("admin.php?accion=guardarComunicado", campos, {"pdf": ("circular.pdf", pdf, "application/pdf")})
    revisar("crear comunicado con PDF", e == 200 and d.get("id"), d)
    com_id = d.get("id")
    e, d = adm.get(f"contenido.php?que=comunicado&id={com_id}")
    ruta_pdf = d.get("comunicado", {}).get("pdf")
    revisar("el comunicado tiene su PDF", bool(ruta_pdf), d)
    if ruta_pdf:
        e, contenido = adm.get_crudo(ruta_pdf)
        revisar("el PDF se descarga igual", e == 200 and contenido == pdf, e)
    e, d = adm.subir("admin.php?accion=guardarComunicado", campos, {"pdf": ("falso.pdf", b"<html><body>esto no es un PDF</body></html>", "application/pdf")})
    revisar("un archivo que no es PDF (aunque se llame .pdf) se rechaza", e == 400, d)
    e, d = adm.subir("admin.php?accion=guardarComunicado", {**campos, "id": com_id, "quitarPdf": "1"}, {})
    revisar("quitar PDF", e == 200, d)
    e, d = adm.get(f"contenido.php?que=comunicado&id={com_id}")
    revisar("ya no tiene PDF", d["comunicado"]["pdf"] is None, d)
    if ruta_pdf:
        e, _ = adm.get_crudo(ruta_pdf)
        revisar("el archivo viejo se borró del servidor", e == 404, e)
    e, d = adm.post("admin.php?accion=eliminarComunicado", {"id": com_id})
    revisar("eliminar comunicado", e == 200, d)

e, d = adm.post("admin.php?accion=guardarAnuncio", {"tipo": "Evento", "titulo": "Fecha mala", "descripcion": "Prueba de fecha", "fecha": "2026-02-30"})
revisar("fecha imposible se rechaza", e == 400, d)
e, d = adm.post("admin.php?accion=guardarAnuncio", {"tipo": "Hackeo", "titulo": "Tipo malo", "descripcion": "Prueba de tipo", "fecha": "2026-12-30"})
revisar("tipo de aviso inválido se rechaza", e == 400, d)

for enlace, esperado in [("https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10", 200), ("https://youtu.be/dQw4w9WgXcQ", 200),
                         ("https://www.youtube.com/shorts/dQw4w9WgXcQ", 200), ("javascript:alert(1)", 400), ("https://vimeo.com/123", 400)]:
    e, d = adm.subir("admin.php?accion=guardarVideo", {"titulo": f"Video prueba {marca}", "youtube": enlace, "duracion": "1:00"}, {})
    revisar(f"enlace de video {enlace[:40]} -> {esperado}", e == esperado, d)
e, d = adm.get("admin.php?que=videos")
for vid in [x for x in d.get("videos", []) if x["titulo"] == f"Video prueba {marca}"]:
    adm.post("admin.php?accion=eliminarVideo", {"id": vid["id"]})

e, d = adm.get(f"admin.php?que=usuarios&q={correo_pepe}")
pepe_id = d["usuarios"][0]["id"]
e, d = adm.post("admin.php?accion=usuario", {"id": pepe_id, "rol": "docente", "cargo": "Docente de Redes", "activo": True})
revisar("cambiar rol a docente", e == 200, d)
e, d = pepe.get(f"temas.php?id={tema_id}")
revisar("la insignia de docente se refleja al momento", d["respuestas"][0]["autor"]["rol"] == "docente", d["respuestas"][0]["autor"])
e, d = adm.post("admin.php?accion=usuario", {"id": pepe_id, "rol": "rey", "cargo": "x", "activo": True})
revisar("rol inexistente se rechaza", e == 400, d)
e, d = adm.post("admin.php?accion=usuario", {"id": pepe_id, "rol": "estudiante", "cargo": "Estudiante", "activo": False})
revisar("suspender cuenta", e == 200, d)
e, d = pepe.get("auth.php")
revisar("la cuenta suspendida pierde la sesión al instante", d["usuario"] is None, d)
e, d = Cliente(BASE).post("auth.php?accion=entrar", {"correo": correo_pepe, "contrasena": "clave1234"})
revisar("la cuenta suspendida no puede entrar", e == 403, d)

print("\n== Cuenta ==")
e, d = ana.post("auth.php?accion=contrasena", {"actual": "mala1234", "nueva": "nueva12345"})
revisar("cambiar contraseña con la actual incorrecta falla", e == 400, d)
e, d = ana.post("auth.php?accion=contrasena", {"actual": "clave1234", "nueva": "nueva12345"})
revisar("cambiar contraseña", e == 200, d)
e, d = Cliente(BASE).post("auth.php?accion=entrar", {"correo": correo_ana, "contrasena": "nueva12345"})
revisar("entrar con la contraseña nueva", e == 200, d)
e, d = ana.post("temas.php?accion=eliminar", {"id": tema_id})
revisar("la autora borra su tema (y sus respuestas)", e == 200, d)
e, d = ana.get(f"temas.php?id={tema_id}")
revisar("el tema ya no existe", e == 404, d)
e, d = ana.post("auth.php?accion=salir")
e, d = ana.get("auth.php")
revisar("cerrar sesión", d["usuario"] is None, d)

print("\n== Archivos protegidos ==")
for ruta in ["api/config.php", "api/nucleo.php", "database/foroitla.sql", "herramientas/crearUsuario.php", "api/config.local.php"]:
    e, contenido = v.get_crudo(ruta)
    revisar(f"{ruta} no expone código ni contraseñas", b"dbContrasena" not in contenido and b"CREATE TABLE" not in contenido and b"<?php" not in contenido, e)

print(f"\nResultado: {total - fallos}/{total} pruebas correctas.")
sys.exit(1 if fallos else 0)
