// =========================================================
// FORO ITLA - Funciones comunes a todas las páginas
// (sesión, menú de usuario, notificaciones, buscador y utilidades)
// =========================================================

const App = (() => {
  let csrf = "";
  let sesionPromesa = null;

  // ---------- Utilidades de texto ----------
  const esc = (v) =>
    String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  /** Convierte texto plano en párrafos HTML seguros y enlaza URLs. */
  const parrafos = (texto) =>
    esc(texto)
      .split(/\n{2,}/)
      .map((p) => "<p>" + p.replace(/\n/g, "<br>").replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener noreferrer nofollow">$1</a>') + "</p>")
      .join("");

  const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

  const aFecha = (valor) => {
    if (valor instanceof Date) return valor;
    const [f, h = "00:00:00"] = String(valor).split(" ");
    const [a, m, d] = f.split("-").map(Number);
    const [hh, mm, ss] = h.split(":").map(Number);
    return new Date(a, m - 1, d, hh, mm, ss);
  };

  const fechaCorta = (valor) => {
    const d = aFecha(valor);
    return `${String(d.getDate()).padStart(2, "0")} ${MESES[d.getMonth()]} ${d.getFullYear()}`;
  };

  const fechaRelativa = (valor) => {
    const d = aFecha(valor);
    const seg = (Date.now() - d.getTime()) / 1000;
    if (seg < 60) return "Ahora";
    if (seg < 3600) return `Hace ${Math.floor(seg / 60)} min`;
    if (seg < 86400) return `Hace ${Math.floor(seg / 3600)} h`;
    if (seg < 172800) return "Ayer";
    if (seg < 604800) return `Hace ${Math.floor(seg / 86400)} días`;
    return fechaCorta(d);
  };

  const ROLES = {
    estudiante: { texto: "Estudiante", clase: "rol-estudiante" },
    docente: { texto: "Docente", clase: "rol-docente" },
    oficial: { texto: "Oficial", clase: "rol-oficial" },
    departamento: { texto: "Departamento", clase: "rol-departamento" },
    direccion: { texto: "Dirección", clase: "rol-direccion" },
    admin: { texto: "Administración", clase: "rol-admin" },
  };
  const insigniaRol = (rol) => {
    const r = ROLES[rol] || ROLES.estudiante;
    return rol === "estudiante" ? "" : `<span class="badge-rol ${r.clase}">${r.texto}</span>`;
  };

  const parametro = (nombre) => new URLSearchParams(location.search).get(nombre);

  // ---------- Avisos flotantes ----------
  const aviso = (mensaje, tipo = "exito") => {
    let zona = document.getElementById("zonaAvisos");
    if (!zona) {
      zona = document.createElement("div");
      zona.id = "zonaAvisos";
      zona.className = "toast-container position-fixed bottom-0 end-0 p-3";
      zona.setAttribute("aria-live", "polite");
      document.body.appendChild(zona);
    }
    const t = document.createElement("div");
    t.className = `toast align-items-center border-0 text-white ${tipo === "error" ? "bg-danger" : "bg-verde"}`;
    t.setAttribute("role", tipo === "error" ? "alert" : "status");
    t.innerHTML = `<div class="d-flex"><div class="toast-body"></div>
      <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast" aria-label="Cerrar"></button></div>`;
    t.querySelector(".toast-body").textContent = mensaje;
    zona.appendChild(t);
    const b = new bootstrap.Toast(t, { delay: tipo === "error" ? 6000 : 3500 });
    t.addEventListener("hidden.bs.toast", () => t.remove());
    b.show();
  };

  // ---------- Llamadas a la API ----------
  class ErrorApi extends Error {
    constructor(mensaje, estado) {
      super(mensaje);
      this.estado = estado;
    }
  }

  async function api(url, { metodo = "GET", datos = null, formulario = null, reintento = true } = {}) {
    const opciones = { method: metodo, headers: { Accept: "application/json" }, credentials: "same-origin" };
    if (metodo !== "GET") {
      if (!csrf) await sesion();
      opciones.headers["X-CSRF-Token"] = csrf;
      if (formulario) {
        opciones.body = formulario;
      } else {
        opciones.headers["Content-Type"] = "application/json";
        opciones.body = JSON.stringify(datos || {});
      }
    }
    let r;
    try {
      r = await fetch("api/" + url, opciones);
    } catch {
      throw new ErrorApi("Sin conexión con el servidor. Revisa tu internet.", 0);
    }
    let json = null;
    try {
      json = await r.json();
    } catch {
      throw new ErrorApi(
        location.protocol === "file:"
          ? "Abre el sitio desde el servidor (http://...), no como archivo."
          : "El servidor respondió algo inesperado.",
        r.status
      );
    }
    if (json.codigo === "csrf" && reintento) {
      sesionPromesa = null;
      await sesion();
      return api(url, { metodo, datos, formulario, reintento: false });
    }
    if (!r.ok) throw new ErrorApi(json.error || "Ocurrió un error.", r.status);
    if (json.csrf) csrf = json.csrf;
    return json;
  }

  /** Datos de la sesión (se piden una sola vez por página). */
  function sesion(forzar = false) {
    if (!sesionPromesa || forzar) {
      sesionPromesa = api("auth.php")
        .then((s) => {
          csrf = s.csrf;
          return s;
        })
        .catch((e) => {
          sesionPromesa = null;
          return { usuario: null, noLeidas: 0, error: e };
        });
    }
    return sesionPromesa;
  }

  /** Si no hay sesión, manda a iniciar sesión y regresa después a esta página. */
  const irALogin = () => {
    location.href = "login.html?volver=" + encodeURIComponent(location.pathname.split("/").pop() + location.search);
  };

  // ---------- Estado de carga / error en una lista ----------
  const cargando = (el, claro = false) => {
    el.innerHTML = `<div class="estado-lista ${claro ? "claro" : ""}"><div class="spinner-border spinner-border-sm me-2" role="status"></div>Cargando…</div>`;
  };
  const mostrarError = (el, e, claro = false) => {
    el.innerHTML = `<div class="estado-lista ${claro ? "claro" : ""}"><i class="bi bi-exclamation-triangle me-2"></i>${esc(e.message)}</div>`;
  };

  // ---------- Barra de navegación ----------
  async function pintarUsuario() {
    const zona = document.getElementById("zonaUsuario");
    if (!zona) return;
    const s = await sesion();
    const u = s.usuario;
    if (!u) {
      zona.innerHTML = `<a href="login.html" class="btn btn-itla btn-sm px-3 text-nowrap"><i class="bi bi-person me-1"></i>Entrar</a>`;
      zona.querySelector("a").href = "login.html?volver=" + encodeURIComponent(location.pathname.split("/").pop() + location.search);
      return;
    }
    zona.innerHTML = `
      <div class="dropdown">
        <button class="btn-notif" data-bs-toggle="dropdown" data-bs-auto-close="outside" aria-expanded="false" aria-label="Notificaciones" id="btnNotif">
          <i class="bi bi-bell"></i>${s.noLeidas ? `<span class="punto"></span><span class="visually-hidden">${s.noLeidas} sin leer</span>` : ""}
        </button>
        <div class="dropdown-menu dropdown-menu-end panel-notif shadow" id="panelNotif"></div>
      </div>
      <div class="dropdown">
        <button class="avatar border-0" data-bs-toggle="dropdown" aria-expanded="false" aria-label="Mi cuenta" title="${esc(u.nombre)}">${esc(u.iniciales)}</button>
        <ul class="dropdown-menu dropdown-menu-end shadow">
          <li class="px-3 py-2 small"><strong class="d-block text-azul">${esc(u.nombre)}</strong><span class="text-gris">${esc(u.correo)}</span></li>
          <li><hr class="dropdown-divider"></li>
          <li><a class="dropdown-item" href="foro.html?mios=1"><i class="bi bi-chat-left-text me-2"></i>Mis temas</a></li>
          ${u.rol === "admin" ? `<li><a class="dropdown-item" href="admin.html"><i class="bi bi-speedometer2 me-2"></i>Panel de administración</a></li>` : ""}
          <li><button class="dropdown-item" id="btnContrasena"><i class="bi bi-key me-2"></i>Cambiar contraseña</button></li>
          <li><hr class="dropdown-divider"></li>
          <li><button class="dropdown-item text-danger" id="btnSalir"><i class="bi bi-box-arrow-right me-2"></i>Cerrar sesión</button></li>
        </ul>
      </div>`;

    zona.querySelector("#btnSalir").addEventListener("click", async () => {
      try {
        await api("auth.php?accion=salir", { metodo: "POST" });
      } finally {
        location.href = "index.html";
      }
    });
    zona.querySelector("#btnContrasena").addEventListener("click", abrirCambioContrasena);

    const panel = zona.querySelector("#panelNotif");
    zona.querySelector("#btnNotif").addEventListener("show.bs.dropdown", async () => {
      panel.innerHTML = `<div class="p-3 small text-gris">Cargando…</div>`;
      try {
        const { notificaciones } = await api("contenido.php?que=notificaciones");
        panel.innerHTML =
          `<div class="d-flex justify-content-between align-items-center px-3 py-2 border-bottom">
             <strong class="text-azul">Notificaciones</strong>
             ${notificaciones.some((n) => !n.leida) ? `<button class="btn btn-link btn-sm p-0" id="leerTodas">Marcar como leídas</button>` : ""}
           </div>` +
          (notificaciones.length
            ? notificaciones
                .map(
                  (n) => `<a class="notif ${n.leida ? "" : "nueva"}" href="tema.html?id=${n.temaId}">
                    <span>${esc(n.mensaje)}</span><small>${fechaRelativa(n.creadoEn)}</small></a>`
                )
                .join("")
            : `<div class="p-3 small text-gris">Aún no tienes notificaciones. Te avisaremos cuando respondan tus temas.</div>`);
        panel.querySelector("#leerTodas")?.addEventListener("click", async () => {
          await api("contenido.php?que=leerNotificaciones", { metodo: "POST" });
          panel.querySelectorAll(".notif.nueva").forEach((n) => n.classList.remove("nueva"));
          zona.querySelector(".punto")?.remove();
          panel.querySelector("#leerTodas").remove();
        });
      } catch (e) {
        panel.innerHTML = `<div class="p-3 small text-danger">${esc(e.message)}</div>`;
      }
    });
  }

  function abrirCambioContrasena() {
    let modal = document.getElementById("modalContrasena");
    if (!modal) {
      modal = document.createElement("div");
      modal.className = "modal fade";
      modal.id = "modalContrasena";
      modal.tabIndex = -1;
      modal.setAttribute("aria-labelledby", "tituloContrasena");
      modal.innerHTML = `
        <div class="modal-dialog modal-dialog-centered">
          <form class="modal-content" novalidate>
            <div class="modal-header">
              <h5 class="modal-title" id="tituloContrasena">Cambiar contraseña</h5>
              <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Cerrar"></button>
            </div>
            <div class="modal-body">
              <div class="mb-3"><label class="form-label" for="cActual">Contraseña actual</label>
                <input type="password" class="form-control" id="cActual" autocomplete="current-password" required></div>
              <div class="mb-3"><label class="form-label" for="cNueva">Nueva contraseña</label>
                <input type="password" class="form-control" id="cNueva" autocomplete="new-password" minlength="8" maxlength="64" required>
                <div class="form-text">De 8 a 64 caracteres, con letras y números.</div></div>
              <div class="alert alert-danger d-none mb-0" role="alert"></div>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-light" data-bs-dismiss="modal">Cancelar</button>
              <button type="submit" class="btn btn-verde">Guardar</button>
            </div>
          </form>
        </div>`;
      document.body.appendChild(modal);
      const form = modal.querySelector("form");
      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const alerta = form.querySelector(".alert");
        alerta.classList.add("d-none");
        await enviando(form, async () => {
          try {
            await api("auth.php?accion=contrasena", {
              metodo: "POST",
              datos: { actual: form.cActual.value, nueva: form.cNueva.value },
            });
            bootstrap.Modal.getInstance(modal).hide();
            form.reset();
            aviso("Contraseña actualizada.");
          } catch (err) {
            alerta.textContent = err.message;
            alerta.classList.remove("d-none");
          }
        });
      });
    }
    bootstrap.Modal.getOrCreateInstance(modal).show();
  }

  /** Desactiva el botón de envío mientras se procesa (evita dobles publicaciones). */
  async function enviando(form, tarea) {
    const boton = form.querySelector('[type="submit"]');
    const original = boton?.innerHTML;
    if (boton) {
      if (boton.disabled) return;
      boton.disabled = true;
      boton.innerHTML = `<span class="spinner-border spinner-border-sm me-2"></span>Enviando…`;
    }
    try {
      await tarea();
    } finally {
      if (boton) {
        boton.disabled = false;
        boton.innerHTML = original;
      }
    }
  }

  /** El buscador de la barra lleva a la búsqueda global, salvo en páginas con filtro propio. */
  function prepararBuscador() {
    const form = document.querySelector(".navbar-itla form.buscador");
    if (!form) return;
    const input = form.querySelector("input");
    if (input.id === "buscar") {
      form.addEventListener("submit", (e) => e.preventDefault());
      const q = parametro("q");
      if (q) input.value = q;
    }
  }

  function debounce(fn, ms = 300) {
    let t;
    return (...args) => {
      clearTimeout(t);
      t = setTimeout(() => fn(...args), ms);
    };
  }

  // ---------- Modo nocturno ----------
  // Siempre empieza en claro; la luna lo cambia y se recuerda en el navegador.
  // El <head> de cada página aplica el tema guardado antes de pintar (sin destello blanco).
  const temaActual = () => (document.documentElement.getAttribute("data-bs-theme") === "dark" ? "oscuro" : "claro");

  function aplicarTema(tema, guardar = true) {
    if (tema === "oscuro") document.documentElement.setAttribute("data-bs-theme", "dark");
    else document.documentElement.removeAttribute("data-bs-theme");
    if (guardar) {
      try { localStorage.setItem("tema", tema); } catch (e) { /* modo privado: no se guarda */ }
    }
    document.querySelectorAll(".btn-tema").forEach(pintarBotonTema);
  }

  function pintarBotonTema(b) {
    const oscuro = temaActual() === "oscuro";
    b.innerHTML = `<i class="bi bi-moon-stars${oscuro ? "-fill" : ""}"></i>`;
    b.title = oscuro ? "Quitar modo nocturno" : "Poner modo nocturno";
    b.setAttribute("aria-label", b.title);
    b.setAttribute("aria-pressed", String(oscuro));
  }

  function prepararTema() {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "btn-tema";
    b.addEventListener("click", () => aplicarTema(temaActual() === "oscuro" ? "claro" : "oscuro"));
    pintarBotonTema(b);
    const zona = document.getElementById("zonaUsuario");
    if (zona) zona.before(b);
    else {
      b.classList.add("flotante");
      document.body.appendChild(b);
    }
    // Se imprime siempre en claro
    let antes;
    addEventListener("beforeprint", () => { antes = temaActual(); aplicarTema("claro", false); });
    addEventListener("afterprint", () => aplicarTema(antes, false));
  }

  document.addEventListener("DOMContentLoaded", () => {
    prepararTema();
    prepararBuscador();
    pintarUsuario();
  });

  return {
    api, sesion, esc, parrafos, fechaCorta, fechaRelativa, insigniaRol, ROLES, parametro,
    aviso, irALogin, cargando, mostrarError, enviando, debounce, ErrorApi,
  };
})();
