"""Cliente HTTP mínimo para probar la API del Foro ITLA (sin dependencias externas)."""
import http.cookiejar
import json
import urllib.error
import urllib.request
import uuid


class Cliente:
    """Simula un navegador: guarda cookies de sesión y manda el token CSRF."""

    def __init__(self, base):
        self.base = base.rstrip("/") + "/api/"
        self.jar = http.cookiejar.CookieJar()
        self.abridor = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(self.jar))
        self.csrf = ""

    def _pedir(self, metodo, ruta, cuerpo=None, cabeceras=None):
        req = urllib.request.Request(self.base + ruta, data=cuerpo, method=metodo, headers=cabeceras or {})
        try:
            with self.abridor.open(req, timeout=30) as r:
                estado, texto = r.status, r.read().decode("utf-8")
        except urllib.error.HTTPError as e:
            estado, texto = e.code, e.read().decode("utf-8")
        try:
            datos = json.loads(texto)
        except ValueError:
            datos = {"_crudo": texto[:300]}
        if isinstance(datos, dict) and datos.get("csrf"):
            self.csrf = datos["csrf"]
        return estado, datos

    def get(self, ruta):
        return self._pedir("GET", ruta)

    def post(self, ruta, datos=None, csrf=True):
        if csrf and not self.csrf:
            self.get("auth.php")
        cab = {"Content-Type": "application/json; charset=utf-8"}
        if csrf:
            cab["X-CSRF-Token"] = self.csrf
        return self._pedir("POST", ruta, json.dumps(datos or {}, ensure_ascii=False).encode("utf-8"), cab)

    def subir(self, ruta, campos, archivos):
        """POST multipart: archivos = {campo: (nombre, bytes, tipo)}"""
        if not self.csrf:
            self.get("auth.php")
        limite = uuid.uuid4().hex
        partes = []
        for k, v in campos.items():
            partes.append(f'--{limite}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'.encode("utf-8"))
        for k, (nombre, contenido, tipo) in archivos.items():
            partes.append(
                f'--{limite}\r\nContent-Disposition: form-data; name="{k}"; filename="{nombre}"\r\nContent-Type: {tipo}\r\n\r\n'.encode("utf-8")
                + contenido + b"\r\n"
            )
        partes.append(f"--{limite}--\r\n".encode())
        cab = {"Content-Type": f"multipart/form-data; boundary={limite}", "X-CSRF-Token": self.csrf}
        return self._pedir("POST", ruta, b"".join(partes), cab)

    def get_crudo(self, ruta_absoluta):
        req = urllib.request.Request(self.base.replace("/api/", "/") + ruta_absoluta)
        try:
            with self.abridor.open(req, timeout=30) as r:
                return r.status, r.read()
        except urllib.error.HTTPError as e:
            return e.code, e.read()
