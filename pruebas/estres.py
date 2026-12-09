"""
Prueba de estrés del Foro ITLA.

Uso:
    python pruebas/estres.py http://localhost/foroitla [--usuarios 100] [--segundos 20]

Antes, para que la prueba sea realista, carga datos masivos:
    mysql --default-character-set=utf8mb4 -u USUARIO -p foroitla < pruebas/datosMasivos.sql
Al terminar, borra todo lo de prueba:
    mysql --default-character-set=utf8mb4 -u USUARIO -p foroitla < pruebas/limpiar.sql

Fases:
  1. Lectura: muchas personas navegando a la vez (inicio, foro, búsquedas, temas, comunicados).
  2. Escritura simultánea: muchas personas respondiendo el MISMO tema al mismo tiempo
     (revisa que el contador de respuestas no se descuadre).
  3. Pico de inicios de sesión (ej. todo un salón entrando al mismo tiempo).
  4. Peticiones abusivas: cuerpos enormes, páginas absurdas, búsquedas raras.
"""
import argparse
import random
import statistics
import threading
import time
import urllib.parse
from concurrent.futures import ThreadPoolExecutor

from cliente import Cliente

p = argparse.ArgumentParser()
p.add_argument("base")
p.add_argument("--usuarios", type=int, default=100, help="usuarios simultáneos en la fase de lectura")
p.add_argument("--segundos", type=int, default=20)
p.add_argument("--escritores", type=int, default=40)
args = p.parse_args()

marca = str(int(time.time()))[-6:]


def percentil(datos, q):
    if not datos:
        return 0
    datos = sorted(datos)
    return datos[min(len(datos) - 1, int(len(datos) * q))]


def reporte(nombre, tiempos, errores, duracion):
    total = len(tiempos) + len(errores)
    print(f"\n  {nombre}")
    print(f"    peticiones: {total}   por segundo: {total / duracion:.1f}   errores: {len(errores)} ({100 * len(errores) / max(total, 1):.2f}%)")
    if tiempos:
        print(f"    tiempo de respuesta ms -> mediana {statistics.median(tiempos):.0f} | p95 {percentil(tiempos, .95):.0f} | p99 {percentil(tiempos, .99):.0f} | máx {max(tiempos):.0f}")
    if errores:
        resumen = {}
        for e in errores:
            resumen[e] = resumen.get(e, 0) + 1
        for e, n in sorted(resumen.items(), key=lambda x: -x[1])[:5]:
            print(f"    · {n} x {e}")


# ---------- Preparación ----------
base = Cliente(args.base)
e, d = base.get("temas.php?q=ESTRES")
if not d.get("temas"):
    print("No hay datos masivos. Carga primero pruebas/datosMasivos.sql")
    raise SystemExit(1)
e, d = base.get("temas.php?orden=populares")
tema_viral = d["temas"][0]["id"]
stats = base.get("contenido.php?que=inicio")[1]["stats"]
max_id = stats["temas"] + 50
print(f"Datos: {stats}  · tema con más respuestas: #{tema_viral}")

# ---------- Fase 1: lectura ----------
PALABRAS = ["beca", "programación", "inscripción", "servicio", "laboratorio", "trámite", "zzz-no-existe", "ñandú", "50%", "a_b"]


def ruta_aleatoria():
    r = random.random()
    if r < 0.20:
        return "contenido.php?que=inicio"
    if r < 0.45:
        return f"temas.php?cat={random.randint(0, 4)}&orden={random.choice(['recientes', 'populares', 'sinRespuesta'])}&pagina={random.randint(1, 30)}"
    if r < 0.60:
        return "temas.php?q=" + urllib.parse.quote(random.choice(PALABRAS))
    if r < 0.85:
        tid = tema_viral if random.random() < 0.15 else random.randint(1, max_id)
        return f"temas.php?id={tid}&pagina={random.randint(1, 300)}"
    if r < 0.93:
        return "contenido.php?que=buscar&q=" + urllib.parse.quote(random.choice(PALABRAS))
    return "contenido.php?que=comunicados"


def fase_lectura(usuarios, segundos):
    tiempos, errores = [], []
    candado = threading.Lock()
    fin = time.time() + segundos

    def trabajador():
        c = Cliente(args.base)
        while time.time() < fin:
            ruta = ruta_aleatoria()
            t0 = time.perf_counter()
            try:
                estado, _ = c.get(ruta)
                ms = (time.perf_counter() - t0) * 1000
                with candado:
                    if estado in (200, 404):  # 404 = tema borrado o id fuera de rango (válido)
                        tiempos.append(ms)
                    else:
                        errores.append(f"HTTP {estado} en {ruta.split('?')[0]}")
            except Exception as ex:
                with candado:
                    errores.append(type(ex).__name__)

    t0 = time.time()
    with ThreadPoolExecutor(usuarios) as ex:
        for _ in range(usuarios):
            ex.submit(trabajador)
    reporte(f"Lectura con {usuarios} personas navegando a la vez durante {segundos}s", tiempos, errores, time.time() - t0)
    return tiempos, errores


print("\n== Fase 1: lectura ==")
for n in sorted({max(10, args.usuarios // 4), args.usuarios // 2, args.usuarios}):
    fase_lectura(n, args.segundos)

# ---------- Fase 2: escritura simultánea en el mismo tema ----------
print("\n== Fase 2: escritura simultánea ==")
escritores = []
tiempos, errores = [], []


def registrar(i):
    c = Cliente(args.base)
    estado, d = c.post("auth.php?accion=registro", {"nombre": f"Escritor {i}", "correo": f"esc{marca}x{i}@estres.local", "contrasena": "estres1234"})
    return c if estado == 201 else d


resultados = list(ThreadPoolExecutor(20).map(registrar, range(args.escritores)))
escritores = [r for r in resultados if isinstance(r, Cliente)]
fallidos = [r for r in resultados if not isinstance(r, Cliente)]
print(f"  cuentas creadas: {len(escritores)}/{args.escritores}" + (f"  (ej. error: {fallidos[0]})" if fallidos else ""))

admin_tema = escritores[0]
e, d = admin_tema.post("temas.php?accion=crear", {"titulo": f"ESTRES concurrencia {marca}", "categoriaId": 3, "mensaje": "Tema para respuestas simultáneas"})
tema_conc = d["id"]
antes = admin_tema.get(f"temas.php?id={tema_conc}")[1]["tema"]["respuestasTotal"]
barrera = threading.Barrier(len(escritores))
candado = threading.Lock()


def escribir(c):
    ok = 0
    barrera.wait()  # todos disparan al mismo tiempo
    for k in range(5):
        t0 = time.perf_counter()
        estado, d = c.post("temas.php?accion=responder", {"temaId": tema_conc, "mensaje": f"Respuesta simultánea {k} 😀"})
        with candado:
            if estado == 201:
                tiempos.append((time.perf_counter() - t0) * 1000)
                ok += 1
            else:
                errores.append(f"HTTP {estado}: {d.get('error')}")
    return ok


t0 = time.time()
enviadas = sum(ThreadPoolExecutor(len(escritores)).map(escribir, escritores))
reporte(f"{len(escritores)} personas respondiendo el mismo tema a la vez (5 cada una)", tiempos, errores, time.time() - t0)
noLeidas = admin_tema.get("auth.php")[1].get("noLeidas")
e, d = admin_tema.get(f"temas.php?id={tema_conc}")
contador = d["tema"]["respuestasTotal"]
paginas = d["paginas"]
reales = sum(len(admin_tema.get(f"temas.php?id={tema_conc}&pagina={pg}")[1]["respuestas"]) for pg in range(1, paginas + 1))
print(f"    respuestas aceptadas: {enviadas} · contador del tema: {contador - antes} · respuestas guardadas: {reales}")
print("    CONSISTENCIA:", "OK" if contador - antes == enviadas == reales else "DESCUADRE")
print(f"    notificaciones de la autora: {noLeidas} (esperadas {enviadas - 5}: una por cada respuesta ajena)")

# ---------- Fase 3: pico de inicios de sesión ----------
print("\n== Fase 3: todo un salón entrando a la vez ==")
tiempos, errores = [], []


def entrar(i):
    c = Cliente(args.base)
    t0 = time.perf_counter()
    estado, d = c.post("auth.php?accion=entrar", {"correo": f"esc{marca}x{i}@estres.local", "contrasena": "estres1234"})
    with candado:
        if estado == 200:
            tiempos.append((time.perf_counter() - t0) * 1000)
        else:
            errores.append(f"HTTP {estado}: {d.get('error')}")


t0 = time.time()
list(ThreadPoolExecutor(len(escritores)).map(entrar, range(len(escritores))))
reporte(f"{len(escritores)} inicios de sesión simultáneos", tiempos, errores, time.time() - t0)

# ---------- Fase 4: peticiones abusivas ----------
print("\n== Fase 4: peticiones abusivas (deben rechazarse sin tumbar el servidor) ==")
c = escritores[1]
casos = [
    ("cuerpo JSON de 3 MB", lambda: c.post("temas.php?accion=crear", {"titulo": "x" * 3_000_000, "categoriaId": 1, "mensaje": "y"})),
    ("JSON malformado", lambda: c._pedir("POST", "temas.php?accion=crear", b"{no es json", {"Content-Type": "application/json", "X-CSRF-Token": c.csrf})),
    ("página 999999999", lambda: c.get("temas.php?pagina=999999999")),
    ("página negativa", lambda: c.get("temas.php?pagina=-5")),
    ("búsqueda de 5000 caracteres", lambda: c.get("temas.php?q=" + "a" * 5000)),
    ("categoría con texto", lambda: c.get("temas.php?cat=1%20OR%201=1")),
    ("id con inyección", lambda: c.get("temas.php?id=1%20OR%201=1")),
    ("orden inventado", lambda: c.get("temas.php?orden=DROP%20TABLE")),
    ("acción inexistente", lambda: c.post("temas.php?accion=borrarTodo", {})),
    ("método PUT", lambda: c._pedir("PUT", "temas.php", b"{}", {"X-CSRF-Token": c.csrf})),
    ("bytes inválidos UTF-8", lambda: c._pedir("POST", "temas.php?accion=crear", b'{"titulo":"\xff\xfe abc","categoriaId":1,"mensaje":"hola hola hola"}', {"Content-Type": "application/json", "X-CSRF-Token": c.csrf})),
]
for nombre, f in casos:
    t0 = time.perf_counter()
    try:
        estado, d = f()
        ms = (time.perf_counter() - t0) * 1000
        sano = estado < 500
        print(f"  {'OK   ' if sano else 'FALLA'} {nombre}: HTTP {estado} en {ms:.0f} ms  {str(d.get('error', ''))[:60]}")
    except Exception as ex:
        print(f"  FALLA {nombre}: {type(ex).__name__}")

e, d = base.get("contenido.php?que=inicio")
print("\nEl servidor sigue respondiendo después de todo:", "SÍ" if e == 200 else f"NO (HTTP {e})")
