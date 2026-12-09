// =========================================================
// Página de una conversación: tema, respuestas paginadas y acciones
// =========================================================
document.addEventListener("DOMContentLoaded", () => {
  const { api, esc, parrafos, fechaRelativa, fechaCorta, insigniaRol, parametro, cargando, mostrarError, enviando, aviso, irALogin } = App;

  const temaId = Number(parametro("id"));
  const contenido = document.getElementById("contenidoTema");
  const seccion = document.getElementById("seccionRespuestas");
  const listaRespuestas = document.getElementById("listaRespuestas");
  const paginacion = document.getElementById("paginacion");
  const cajaResponder = document.getElementById("cajaResponder");
  let datos = null;

  if (!temaId) {
    contenido.innerHTML = `<div class="estado-lista">No se indicó qué conversación abrir. <a href="foro.html">Volver al foro</a>.</div>`;
    return;
  }

  const autorHtml = (a, fecha) => `
    <div class="d-flex align-items-center gap-2 flex-wrap">
      <span class="avatar avatar-sm">${esc(a.iniciales)}</span>
      <strong class="text-azul">${esc(a.nombre)}</strong>
      <span class="text-gris small">${esc(a.cargo)}</span>
      ${insigniaRol(a.rol)}
      <span class="text-gris small ms-auto" title="${fechaCorta(fecha)}">${fechaRelativa(fecha)}</span>
    </div>`;

  const menuAcciones = (tipo, id, puedeEditar) => {
    const items = [];
    if (puedeEditar) {
      items.push(`<li><button class="dropdown-item" data-accion="editar" data-tipo="${tipo}" data-id="${id}"><i class="bi bi-pencil me-2"></i>Editar</button></li>`);
      items.push(`<li><button class="dropdown-item text-danger" data-accion="eliminar" data-tipo="${tipo}" data-id="${id}"><i class="bi bi-trash me-2"></i>Eliminar</button></li>`);
    }
    if (datos.conSesion) {
      items.push(`<li><button class="dropdown-item" data-accion="reportar" data-tipo="${tipo}" data-id="${id}"><i class="bi bi-flag me-2"></i>Reportar</button></li>`);
    }
    if (tipo === "tema" && datos.esAdmin) {
      items.push(`<li><hr class="dropdown-divider"></li>
        <li><button class="dropdown-item" data-accion="fijar"><i class="bi bi-pin-angle me-2"></i>${datos.tema.fijado ? "Desfijar" : "Fijar arriba"}</button></li>
        <li><button class="dropdown-item" data-accion="cerrar"><i class="bi bi-lock me-2"></i>${datos.tema.cerrado ? "Reabrir tema" : "Cerrar tema"}</button></li>`);
    }
    if (!items.length) return "";
    return `<div class="dropdown">
      <button class="btn btn-sm btn-light" data-bs-toggle="dropdown" aria-expanded="false" aria-label="Más acciones"><i class="bi bi-three-dots"></i></button>
      <ul class="dropdown-menu dropdown-menu-end shadow">${items.join("")}</ul></div>`;
  };

  async function cargar(pagina = Number(parametro("pagina")) || 1, irA = null) {
    if (!datos) cargando(contenido);
    try {
      datos = await api(`temas.php?id=${temaId}&pagina=${pagina}`);
    } catch (e) {
      mostrarError(contenido, e);
      contenido.insertAdjacentHTML("beforeend", `<p class="text-center"><a href="foro.html" class="link-flecha">Volver al foro</a></p>`);
      seccion.classList.add("d-none");
      return;
    }
    const t = datos.tema;
    document.title = `${t.titulo} | Comunidad ITLA`;
    const miga = document.getElementById("migaCategoria");
    miga.textContent = t.categoria;

    contenido.innerHTML = `
      <article class="card border-0 shadow-sm tema-detalle">
        <div class="card-body p-4">
          <div class="d-flex justify-content-between align-items-start gap-3 mb-2">
            <span class="eyebrow mb-0">${t.fijado ? '<i class="bi bi-pin-angle-fill me-1"></i>' : ""}<i class="bi ${esc(t.icono)} me-1"></i>${esc(t.categoria)}</span>
            ${menuAcciones("tema", t.id, t.puedeEditar)}
          </div>
          <h1 class="h2 mb-3">${esc(t.titulo)}</h1>
          ${autorHtml(t.autor, t.creadoEn)}
          <div class="mensaje mt-3">${parrafos(t.mensaje)}</div>
          <div>${t.etiquetas.map((e) => `<a class="tag" href="foro.html?q=${encodeURIComponent(e)}">#${esc(e)}</a>`).join("")}</div>
          ${t.cerrado ? `<div class="alert alert-secondary mt-3 mb-0 small"><i class="bi bi-lock-fill me-1"></i>Este tema está cerrado: ya no recibe respuestas.</div>` : ""}
        </div>
      </article>`;

    seccion.classList.remove("d-none");
    document.getElementById("tituloRespuestas").textContent =
      `${t.respuestasTotal} ${t.respuestasTotal === 1 ? "respuesta" : "respuestas"}`;

    listaRespuestas.innerHTML = datos.respuestas.length
      ? datos.respuestas
          .map(
            (r) => `
        <article class="respuesta card border-0 shadow-sm mb-3" id="r${r.id}">
          <div class="card-body">
            <div class="d-flex gap-2 align-items-start">
              <div class="flex-grow-1 min-w-0">${autorHtml(r.autor, r.creadoEn)}</div>
              ${menuAcciones("respuesta", r.id, r.puedeEditar)}
            </div>
            <div class="mensaje mt-2">${parrafos(r.mensaje)}</div>
          </div>
        </article>`
          )
          .join("")
      : `<div class="estado-lista">Nadie ha respondido todavía. ¡Sé el primero!</div>`;

    // Paginación
    paginacion.innerHTML = "";
    if (datos.paginas > 1) {
      for (let p = 1; p <= datos.paginas; p++) {
        if (datos.paginas > 9 && p > 2 && p < datos.paginas - 1 && Math.abs(p - datos.pagina) > 1) {
          if (!paginacion.lastElementChild?.classList.contains("disabled")) {
            paginacion.insertAdjacentHTML("beforeend", `<li class="page-item disabled"><span class="page-link">…</span></li>`);
          }
          continue;
        }
        paginacion.insertAdjacentHTML(
          "beforeend",
          `<li class="page-item ${p === datos.pagina ? "active" : ""}"><button class="page-link" data-pagina="${p}" ${p === datos.pagina ? 'aria-current="page"' : ""}>${p}</button></li>`
        );
      }
    }
    history.replaceState(null, "", `tema.html?id=${temaId}${datos.pagina > 1 ? "&pagina=" + datos.pagina : ""}`);

    pintarCajaResponder();
    if (irA) document.getElementById(irA)?.scrollIntoView({ behavior: "smooth", block: "center" });
    else if (location.hash) document.querySelector(location.hash)?.scrollIntoView();
  }

  function pintarCajaResponder() {
    const t = datos.tema;
    if (!datos.conSesion) {
      cajaResponder.innerHTML = `<div class="card-body text-center py-4">
        <p class="mb-3 text-gris">Inicia sesión para unirte a la conversación.</p>
        <button class="btn btn-itla" id="btnEntrarResponder">Entrar o crear cuenta</button></div>`;
      cajaResponder.querySelector("button").addEventListener("click", irALogin);
      return;
    }
    if (t.cerrado && !datos.esAdmin) {
      cajaResponder.innerHTML = "";
      return;
    }
    if (cajaResponder.querySelector("form")) return; // conservar lo escrito
    cajaResponder.innerHTML = `
      <form class="card-body" id="formResponder" novalidate>
        <label for="textoRespuesta" class="form-label fw-semibold text-azul">Tu respuesta</label>
        <textarea class="form-control" id="textoRespuesta" rows="4" required minlength="2" maxlength="3000" placeholder="Escribe tu respuesta…"></textarea>
        <div class="d-flex justify-content-between align-items-center mt-2">
          <small class="text-gris"><span id="contadorRespuesta">0</span>/3000</small>
          <button type="submit" class="btn btn-verde"><i class="bi bi-send me-2"></i>Responder</button>
        </div>
        <div class="alert alert-danger d-none mt-3 mb-0" role="alert"></div>
      </form>`;
    const form = cajaResponder.querySelector("form");
    const texto = form.querySelector("textarea");
    texto.addEventListener("input", () => (form.querySelector("#contadorRespuesta").textContent = texto.value.length));
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const alerta = form.querySelector(".alert");
      alerta.classList.add("d-none");
      if (texto.value.trim().length < 2) {
        alerta.textContent = "Escribe una respuesta.";
        alerta.classList.remove("d-none");
        return;
      }
      await enviando(form, async () => {
        try {
          const r = await api("temas.php?accion=responder", { metodo: "POST", datos: { temaId, mensaje: texto.value } });
          texto.value = "";
          form.querySelector("#contadorRespuesta").textContent = "0";
          aviso("Respuesta publicada.");
          await cargar(r.pagina, "r" + r.id);
        } catch (err) {
          if (err.estado === 401) return irALogin();
          alerta.textContent = err.message;
          alerta.classList.remove("d-none");
        }
      });
    });
  }

  // ---------- Acciones (editar, eliminar, reportar, moderar) ----------
  const modalEditar = document.getElementById("modalEditar");
  const formEditar = document.getElementById("formEditar");
  const modalReportar = document.getElementById("modalReportar");
  const formReportar = document.getElementById("formReportar");
  let objetivo = null;

  document.addEventListener("click", async (e) => {
    const pag = e.target.closest("[data-pagina]");
    if (pag) {
      await cargar(Number(pag.dataset.pagina));
      document.getElementById("seccionRespuestas").scrollIntoView({ behavior: "smooth" });
      return;
    }
    const b = e.target.closest("[data-accion]");
    if (!b) return;
    const { accion, tipo } = b.dataset;
    const id = Number(b.dataset.id);
    objetivo = { tipo, id };

    try {
      if (accion === "editar") {
        const esTema = tipo === "tema";
        formEditar.querySelector(".campos-tema").classList.toggle("d-none", !esTema);
        document.getElementById("tituloEditar").textContent = esTema ? "Editar tema" : "Editar respuesta";
        if (esTema) {
          formEditar.titulo.value = datos.tema.titulo;
          formEditar.categoriaId.value = datos.tema.categoriaId;
          formEditar.etiquetas.value = datos.tema.etiquetas.join(", ");
          formEditar.mensaje.value = datos.tema.mensaje;
        } else {
          formEditar.mensaje.value = datos.respuestas.find((r) => r.id === id).mensaje;
        }
        formEditar.querySelector(".alert").classList.add("d-none");
        bootstrap.Modal.getOrCreateInstance(modalEditar).show();
      } else if (accion === "eliminar") {
        const esTema = tipo === "tema";
        if (!confirm(esTema ? "¿Eliminar este tema y todas sus respuestas? No se puede deshacer." : "¿Eliminar esta respuesta?")) return;
        await api(`temas.php?accion=${esTema ? "eliminar" : "eliminarRespuesta"}`, { metodo: "POST", datos: { id } });
        if (esTema) {
          location.href = "foro.html";
        } else {
          aviso("Respuesta eliminada.");
          await cargar(datos.pagina);
        }
      } else if (accion === "reportar") {
        formReportar.reset();
        formReportar.querySelector(".alert").classList.add("d-none");
        bootstrap.Modal.getOrCreateInstance(modalReportar).show();
      } else if (accion === "fijar" || accion === "cerrar") {
        const t = datos.tema;
        await api("temas.php?accion=moderar", {
          metodo: "POST",
          datos: { id: t.id, fijado: accion === "fijar" ? !t.fijado : t.fijado, cerrado: accion === "cerrar" ? !t.cerrado : t.cerrado },
        });
        aviso("Tema actualizado.");
        cajaResponder.innerHTML = "";
        await cargar(datos.pagina);
      }
    } catch (err) {
      aviso(err.message, "error");
    }
  });

  formEditar.addEventListener("submit", async (e) => {
    e.preventDefault();
    const alerta = formEditar.querySelector(".alert");
    await enviando(formEditar, async () => {
      try {
        if (objetivo.tipo === "tema") {
          await api("temas.php?accion=editar", { metodo: "POST", datos: { id: objetivo.id, ...Object.fromEntries(new FormData(formEditar)) } });
        } else {
          await api("temas.php?accion=editarRespuesta", { metodo: "POST", datos: { id: objetivo.id, mensaje: formEditar.mensaje.value } });
        }
        bootstrap.Modal.getInstance(modalEditar).hide();
        aviso("Cambios guardados.");
        await cargar(datos.pagina);
      } catch (err) {
        alerta.textContent = err.message;
        alerta.classList.remove("d-none");
      }
    });
  });

  formReportar.addEventListener("submit", async (e) => {
    e.preventDefault();
    const alerta = formReportar.querySelector(".alert");
    await enviando(formReportar, async () => {
      try {
        await api("temas.php?accion=reportar", {
          metodo: "POST",
          datos: { temaId, respuestaId: objetivo.tipo === "respuesta" ? objetivo.id : null, motivo: formReportar.motivo.value },
        });
        bootstrap.Modal.getInstance(modalReportar).hide();
        aviso("Gracias. La administración revisará el reporte.");
      } catch (err) {
        alerta.textContent = err.message;
        alerta.classList.remove("d-none");
      }
    });
  });

  cargar();
});
