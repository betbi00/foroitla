// =========================================================
// Página Foro: lista de temas con filtros, búsqueda, orden,
// paginación y formulario para publicar
// =========================================================
document.addEventListener("DOMContentLoaded", () => {
  const { api, esc, fechaRelativa, insigniaRol, parametro, cargando, mostrarError, enviando, debounce, sesion, irALogin } = App;

  const lista = document.getElementById("listaTemas");
  const resumen = document.getElementById("resumenForo");
  const btnMas = document.getElementById("btnMas");
  const filtros = document.getElementById("filtros");
  const orden = document.getElementById("orden");
  const buscador = document.getElementById("buscar");

  const estado = {
    cat: Number(parametro("cat")) || 0,
    orden: parametro("orden") || "recientes",
    q: parametro("q") || "",
    mios: parametro("mios") === "1",
    pagina: 1,
  };
  let peticion = 0; // para ignorar respuestas viejas si el usuario escribe rápido

  if (estado.mios) document.getElementById("tituloForo").textContent = "Mis temas";
  orden.value = estado.orden;
  buscador.value = estado.q;
  marcarCategoria();

  function marcarCategoria() {
    filtros.querySelectorAll("button").forEach((b) => {
      const activo = Number(b.dataset.cat) === estado.cat;
      b.classList.toggle("active", activo);
      b.setAttribute("aria-pressed", activo);
    });
  }

  /** Mantiene los filtros en la URL para poder compartir o regresar con "Atrás". */
  function actualizarUrl() {
    const p = new URLSearchParams();
    if (estado.cat) p.set("cat", estado.cat);
    if (estado.orden !== "recientes") p.set("orden", estado.orden);
    if (estado.q) p.set("q", estado.q);
    if (estado.mios) p.set("mios", "1");
    history.replaceState(null, "", "foro.html" + (p.toString() ? "?" + p : ""));
  }

  const plantillaTema = (t) => `
    <article class="tema d-flex gap-4">
      <div class="icono-tema d-none d-sm-flex"><i class="bi ${esc(t.icono)}"></i></div>
      <div class="flex-grow-1 min-w-0">
        <div class="d-flex justify-content-between gap-2">
          <span class="categoria">${t.fijado ? '<i class="bi bi-pin-angle-fill me-1" title="Fijado"></i>' : ""}${esc(t.categoria)}</span>
          <span class="fecha" title="Última actividad">${fechaRelativa(t.actividadEn)}</span>
        </div>
        <div class="d-flex justify-content-between align-items-start gap-3">
          <h3><a href="tema.html?id=${t.id}">${esc(t.titulo)}</a>${t.cerrado ? ' <i class="bi bi-lock-fill small" title="Cerrado"></i>' : ""}</h3>
          <span class="respuestas text-nowrap"><strong>${t.respuestasTotal}</strong> ${t.respuestasTotal === 1 ? "respuesta" : "respuestas"}</span>
        </div>
        <div class="row align-items-center g-2">
          <div class="col-lg-7 d-flex flex-wrap align-items-center gap-2 autor">
            <span class="avatar avatar-sm">${esc(t.autor.iniciales)}</span>
            ${esc(t.autor.nombre)} · ${esc(t.autor.cargo)}
            ${insigniaRol(t.autor.rol)}
          </div>
          <div class="col-lg-4 hashtags">${t.etiquetas.map((e) => `<span>#${esc(e)}</span>`).join("")}</div>
          <div class="col-lg-1 text-lg-end"><a href="tema.html?id=${t.id}" class="flecha" aria-label="Abrir tema: ${esc(t.titulo)}"><i class="bi bi-arrow-right"></i></a></div>
        </div>
      </div>
    </article>`;

  async function cargar(agregar = false) {
    const id = ++peticion;
    if (!agregar) {
      estado.pagina = 1;
      cargando(lista, true);
      btnMas.classList.add("d-none");
    }
    const p = new URLSearchParams({ cat: estado.cat, orden: estado.orden, q: estado.q, pagina: estado.pagina });
    if (estado.mios) p.set("mios", "1");
    try {
      const datos = await api("temas.php?" + p);
      if (id !== peticion) return;
      const html = datos.temas.map(plantillaTema).join("");
      if (agregar) lista.insertAdjacentHTML("beforeend", html);
      else lista.innerHTML = html || `<div class="estado-lista claro">${estado.q ? "No hay conversaciones que coincidan con tu búsqueda." : "No hay conversaciones en esta categoría todavía."}</div>`;
      resumen.textContent = datos.total ? `${datos.total} ${datos.total === 1 ? "tema" : "temas"}` : "";
      btnMas.classList.toggle("d-none", !datos.hayMas);
    } catch (e) {
      if (id !== peticion) return;
      if (e.estado === 401) return irALogin();
      if (agregar) App.aviso(e.message, "error");
      else mostrarError(lista, e, true);
    }
  }

  filtros.addEventListener("click", (e) => {
    const boton = e.target.closest("button");
    if (!boton) return;
    estado.cat = Number(boton.dataset.cat);
    marcarCategoria();
    actualizarUrl();
    cargar();
  });

  orden.addEventListener("change", () => {
    estado.orden = orden.value;
    actualizarUrl();
    cargar();
  });

  buscador.addEventListener(
    "input",
    debounce(() => {
      estado.q = buscador.value.trim();
      actualizarUrl();
      cargar();
    }, 350)
  );

  btnMas.addEventListener("click", async () => {
    btnMas.disabled = true;
    estado.pagina++;
    await cargar(true);
    btnMas.disabled = false;
  });

  // ---------- Publicar un tema ----------
  const modalEl = document.getElementById("modalNuevoTema");
  const form = document.getElementById("formNuevoTema");
  const errorTema = document.getElementById("errorTema");
  const contador = document.getElementById("contadorMensaje");
  const BORRADOR = "foroitla-borrador-tema";

  document.getElementById("btnNuevoTema").addEventListener("click", async () => {
    const s = await sesion();
    if (!s.usuario) return irALogin();
    if (estado.cat) form.categoriaId.value = estado.cat;
    bootstrap.Modal.getOrCreateInstance(modalEl).show();
  });

  // Guardar borrador para no perder lo escrito si se cierra el modal
  try {
    const b = JSON.parse(localStorage.getItem(BORRADOR) || "null");
    if (b) ["titulo", "categoriaId", "etiquetas", "mensaje"].forEach((c) => b[c] && (form[c].value = b[c]));
  } catch {}
  const guardarBorrador = () => {
    contador.textContent = form.mensaje.value.length;
    try {
      localStorage.setItem(BORRADOR, JSON.stringify(Object.fromEntries(new FormData(form))));
    } catch {}
  };
  form.addEventListener("input", guardarBorrador);
  contador.textContent = form.mensaje.value.length;

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    errorTema.classList.add("d-none");
    if (!form.checkValidity()) {
      form.classList.add("was-validated");
      return;
    }
    await enviando(form, async () => {
      try {
        const r = await api("temas.php?accion=crear", { metodo: "POST", datos: Object.fromEntries(new FormData(form)) });
        localStorage.removeItem(BORRADOR);
        location.href = "tema.html?id=" + r.id;
      } catch (err) {
        if (err.estado === 401) return irALogin();
        errorTema.textContent = err.message;
        errorTema.classList.remove("d-none");
      }
    });
  });

  cargar();
});
