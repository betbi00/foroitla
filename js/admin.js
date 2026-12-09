// =========================================================
// Panel de administración: reportes, comunicados, avisos, videos y usuarios
// =========================================================
document.addEventListener("DOMContentLoaded", async () => {
  const { api, esc, fechaCorta, sesion, irALogin, aviso, enviando, debounce, ROLES, cargando, mostrarError } = App;

  const s = await sesion();
  if (!s.usuario) return irALogin();
  if (s.usuario.rol !== "admin") {
    const aviso403 = document.getElementById("sinPermiso");
    aviso403.textContent = "Tu cuenta no tiene permisos de administración.";
    aviso403.classList.remove("d-none");
    return;
  }
  document.getElementById("panel").classList.remove("d-none");

  const hoy = () => new Date().toISOString().slice(0, 10);
  const modalEl = document.getElementById("modalAdmin");
  const form = document.getElementById("formAdmin");
  const campos = document.getElementById("camposAdmin");
  let guardar = null; // función que se ejecuta al enviar el modal

  const cache = { comunicados: [], anuncios: [], videos: [], tipos: [] };

  // ---------- Resumen ----------
  async function cargarResumen() {
    const r = await api("admin.php?que=resumen");
    const tarjeta = (n, t, i) => `<div class="col-6 col-md"><div class="card border-0 shadow-sm"><div class="card-body">
      <div class="text-gris small"><i class="bi ${i} me-1"></i>${t}</div><div class="fs-3 fw-bold text-azul">${n}</div></div></div></div>`;
    document.getElementById("resumen").innerHTML =
      tarjeta(r.reportesPendientes, "Reportes pendientes", "bi-flag") +
      tarjeta(r.usuarios, "Usuarios", "bi-people") +
      tarjeta(r.temas, "Temas", "bi-chat-square-text") +
      tarjeta(r.respuestas, "Respuestas", "bi-reply") +
      tarjeta(r.comunicados, "Comunicados", "bi-newspaper");
    const badge = document.getElementById("badgeReportes");
    badge.textContent = r.reportesPendientes;
    badge.classList.toggle("d-none", !Number(r.reportesPendientes));
  }

  // ---------- Reportes ----------
  async function cargarReportes() {
    const el = document.getElementById("listaReportes");
    cargando(el);
    const { reportes } = await api("admin.php?que=reportes");
    el.innerHTML = reportes.length
      ? reportes
          .map(
            (r) => `<div class="card border-0 shadow-sm mb-3"><div class="card-body">
          <div class="d-flex justify-content-between flex-wrap gap-2">
            <div><strong class="text-azul">${esc(r.titulo)}</strong> <span class="badge bg-light text-dark">${r.respuestaId ? "Respuesta" : "Tema"}</span></div>
            <small class="text-gris">${fechaCorta(r.creadoEn)} · reportado por ${esc(r.reportadoPor)}</small>
          </div>
          <p class="mt-2 mb-2"><i class="bi bi-flag text-danger me-1"></i>${esc(r.motivo)}</p>
          <blockquote class="contenido-reportado">${esc(r.contenido).slice(0, 400)}</blockquote>
          <div class="d-flex gap-2">
            <a class="btn btn-sm btn-itla" href="tema.html?id=${r.temaId}${r.respuestaId ? "#r" + r.respuestaId : ""}" target="_blank">Ver en el foro</a>
            <button class="btn btn-sm btn-light" data-atender="${r.id}">Marcar como atendido</button>
          </div></div></div>`
          )
          .join("")
      : `<div class="estado-lista">No hay reportes pendientes. <i class="bi bi-emoji-smile"></i></div>`;
  }

  document.getElementById("listaReportes").addEventListener("click", async (e) => {
    const b = e.target.closest("[data-atender]");
    if (!b) return;
    await accion("atenderReporte", { id: Number(b.dataset.atender) }, "Reporte atendido.");
    cargarReportes();
    cargarResumen();
  });

  // ---------- Comunicados ----------
  async function cargarComunicados() {
    const tb = document.getElementById("tablaComunicados");
    // Se piden todas las páginas (los administradores necesitan ver todo)
    let pagina = 1;
    let lista = [];
    let d;
    do {
      d = await api(`contenido.php?que=comunicados&pagina=${pagina++}`);
      lista = lista.concat(d.comunicados);
    } while (d.hayMas && pagina < 50);
    cache.comunicados = lista;
    cache.areas = d.areas;
    tb.innerHTML = lista.length
      ? lista
          .map(
            (c) => `<tr><td class="text-nowrap">${fechaCorta(c.publicadoEn)}</td><td>${esc(c.titulo)}</td><td>${esc(c.area)}</td>
        <td>${c.pdf ? `<a href="${esc(c.pdf)}" target="_blank"><i class="bi bi-file-earmark-pdf"></i></a>` : '<span class="text-gris">—</span>'}</td>
        <td class="text-end text-nowrap"><button class="btn btn-sm btn-light" data-editar="comunicado" data-id="${c.id}"><i class="bi bi-pencil"></i></button>
        <button class="btn btn-sm btn-light text-danger" data-borrar="eliminarComunicado" data-id="${c.id}"><i class="bi bi-trash"></i></button></td></tr>`
          )
          .join("")
      : `<tr><td colspan="5" class="text-gris">No hay comunicados.</td></tr>`;
  }

  async function formComunicado(id) {
    let c = { titulo: "", resumen: "", contenido: "", area: "", publicadoEn: hoy(), pdf: null };
    if (id) c = (await api(`contenido.php?que=comunicado&id=${id}`)).comunicado;
    campos.innerHTML = `
      <div class="mb-3"><label class="form-label" for="fTitulo">Título</label><input class="form-control" id="fTitulo" name="titulo" required maxlength="200" value="${esc(c.titulo)}"></div>
      <div class="row g-3 mb-3">
        <div class="col-md-7"><label class="form-label" for="fArea">Área</label><input class="form-control" id="fArea" name="area" required maxlength="80" list="listaAreas" value="${esc(c.area)}">
          <datalist id="listaAreas">${(cache.areas || []).map((a) => `<option value="${esc(a)}">`).join("")}</datalist></div>
        <div class="col-md-5"><label class="form-label" for="fFecha">Fecha de publicación</label><input type="date" class="form-control" id="fFecha" name="publicadoEn" required value="${esc(c.publicadoEn)}"></div>
      </div>
      <div class="mb-3"><label class="form-label" for="fResumen">Resumen (se ve en la lista)</label><textarea class="form-control" id="fResumen" name="resumen" rows="2" required maxlength="400">${esc(c.resumen)}</textarea></div>
      <div class="mb-3"><label class="form-label" for="fContenido">Texto completo</label><textarea class="form-control" id="fContenido" name="contenido" rows="8" required maxlength="20000">${esc(c.contenido)}</textarea>
        <div class="form-text">Deja una línea en blanco entre párrafos.</div></div>
      <div><label class="form-label" for="fPdf">Archivo PDF ${c.pdf ? "(ya tiene uno; sube otro para reemplazarlo)" : "(opcional)"}</label>
        <input type="file" class="form-control" id="fPdf" name="pdf" accept="application/pdf">
        ${c.pdf ? `<div class="form-check mt-2"><input class="form-check-input" type="checkbox" id="fQuitar" name="quitarPdf" value="1"><label class="form-check-label" for="fQuitar">Quitar el PDF actual</label></div>` : ""}
      </div>`;
    abrirModal(id ? "Editar comunicado" : "Nuevo comunicado", async () => {
      const fd = new FormData(form);
      if (id) fd.append("id", id);
      if (!fd.get("pdf")?.size) fd.delete("pdf");
      await api("admin.php?accion=guardarComunicado", { metodo: "POST", formulario: fd });
      aviso("Comunicado guardado.");
      cargarComunicados();
      cargarResumen();
    });
  }

  // ---------- Avisos ----------
  async function cargarAnuncios() {
    const d = await api("admin.php?que=anuncios");
    cache.anuncios = d.anuncios;
    cache.tipos = d.tipos;
    document.getElementById("tablaAnuncios").innerHTML = d.anuncios.length
      ? d.anuncios
          .map(
            (a) => `<tr class="${a.fecha < hoy() ? "text-gris" : ""}"><td class="text-nowrap">${fechaCorta(a.fecha)}</td><td>${esc(a.tipo)}</td><td>${esc(a.titulo)}</td>
        <td class="text-end text-nowrap"><button class="btn btn-sm btn-light" data-editar="anuncio" data-id="${a.id}"><i class="bi bi-pencil"></i></button>
        <button class="btn btn-sm btn-light text-danger" data-borrar="eliminarAnuncio" data-id="${a.id}"><i class="bi bi-trash"></i></button></td></tr>`
          )
          .join("")
      : `<tr><td colspan="4" class="text-gris">No hay avisos.</td></tr>`;
  }

  function formAnuncio(id) {
    const a = cache.anuncios.find((x) => Number(x.id) === id) || { tipo: "Aviso", titulo: "", descripcion: "", fecha: hoy() };
    campos.innerHTML = `
      <div class="row g-3 mb-3">
        <div class="col-md-6"><label class="form-label" for="fTipo">Tipo</label>
          <select class="form-select" id="fTipo" name="tipo">${cache.tipos.map((t) => `<option ${t === a.tipo ? "selected" : ""}>${esc(t)}</option>`).join("")}</select></div>
        <div class="col-md-6"><label class="form-label" for="fFechaA">Fecha del evento o límite</label><input type="date" class="form-control" id="fFechaA" name="fecha" required value="${esc(a.fecha)}"></div>
      </div>
      <div class="mb-3"><label class="form-label" for="fTituloA">Título</label><input class="form-control" id="fTituloA" name="titulo" required maxlength="120" value="${esc(a.titulo)}"></div>
      <div><label class="form-label" for="fDesc">Descripción</label><textarea class="form-control" id="fDesc" name="descripcion" rows="3" required maxlength="300">${esc(a.descripcion)}</textarea></div>`;
    abrirModal(id ? "Editar aviso" : "Nuevo aviso", async () => {
      await api("admin.php?accion=guardarAnuncio", { metodo: "POST", datos: { id, ...Object.fromEntries(new FormData(form)) } });
      aviso("Aviso guardado.");
      cargarAnuncios();
    });
  }

  // ---------- Videos ----------
  async function cargarVideos() {
    const d = await api("admin.php?que=videos");
    cache.videos = d.videos;
    document.getElementById("tablaVideos").innerHTML = d.videos.length
      ? d.videos
          .map(
            (v) => `<tr><td>${v.destacado == 1 ? '<i class="bi bi-star-fill text-warning me-1" title="Destacado"></i>' : ""}${esc(v.titulo)}</td>
        <td>${v.youtubeId ? `<a href="https://youtu.be/${esc(v.youtubeId)}" target="_blank" rel="noopener">${esc(v.youtubeId)}</a>` : '<span class="badge bg-warning text-dark">Falta enlace</span>'}</td>
        <td>${esc(v.duracion)}</td>
        <td class="text-end text-nowrap"><button class="btn btn-sm btn-light" data-editar="video" data-id="${v.id}"><i class="bi bi-pencil"></i></button>
        <button class="btn btn-sm btn-light text-danger" data-borrar="eliminarVideo" data-id="${v.id}"><i class="bi bi-trash"></i></button></td></tr>`
          )
          .join("")
      : `<tr><td colspan="4" class="text-gris">No hay videos.</td></tr>`;
  }

  function formVideo(id) {
    const v = cache.videos.find((x) => Number(x.id) === id) || { titulo: "", descripcion: "", youtubeId: "", duracion: "", destacado: 0 };
    campos.innerHTML = `
      <div class="mb-3"><label class="form-label" for="fTituloV">Título</label><input class="form-control" id="fTituloV" name="titulo" required maxlength="150" value="${esc(v.titulo)}"></div>
      <div class="row g-3 mb-3">
        <div class="col-md-8"><label class="form-label" for="fYoutube">Enlace de YouTube</label><input class="form-control" id="fYoutube" name="youtube" maxlength="200" placeholder="https://www.youtube.com/watch?v=..." value="${v.youtubeId ? "https://youtu.be/" + esc(v.youtubeId) : ""}"></div>
        <div class="col-md-4"><label class="form-label" for="fDuracion">Duración</label><input class="form-control" id="fDuracion" name="duracion" maxlength="10" placeholder="3:45" value="${esc(v.duracion)}"></div>
      </div>
      <div class="mb-3"><label class="form-label" for="fDescV">Descripción</label><textarea class="form-control" id="fDescV" name="descripcion" rows="3" maxlength="400">${esc(v.descripcion)}</textarea></div>
      <div class="mb-3"><label class="form-label" for="fMini">Miniatura (opcional; si no subes una se usa la de YouTube)</label><input type="file" class="form-control" id="fMini" name="miniatura" accept="image/jpeg,image/png,image/webp"></div>
      <div class="form-check"><input class="form-check-input" type="checkbox" id="fDestacado" name="destacado" value="1" ${v.destacado == 1 ? "checked" : ""}><label class="form-check-label" for="fDestacado">Mostrar como video principal</label></div>`;
    abrirModal(id ? "Editar video" : "Nuevo video", async () => {
      const fd = new FormData(form);
      if (id) fd.append("id", id);
      if (!fd.get("miniatura")?.size) fd.delete("miniatura");
      await api("admin.php?accion=guardarVideo", { metodo: "POST", formulario: fd });
      aviso("Video guardado.");
      cargarVideos();
    });
  }

  // ---------- Usuarios ----------
  let paginaUsuarios = 1;
  const buscarUsuario = document.getElementById("buscarUsuario");
  async function cargarUsuarios(agregar = false) {
    const tb = document.getElementById("tablaUsuarios");
    if (!agregar) paginaUsuarios = 1;
    const d = await api(`admin.php?que=usuarios&q=${encodeURIComponent(buscarUsuario.value.trim())}&pagina=${paginaUsuarios}`);
    const html = d.usuarios
      .map(
        (u) => `<tr data-usuario="${u.id}">
        <td>${esc(u.nombre)}${u.puedeEntrar == 1 ? "" : ' <span class="badge bg-light text-gris" title="Cuenta institucional sin contraseña">sin acceso</span>'}</td>
        <td class="small">${esc(u.correo)}</td>
        <td><select class="form-select form-select-sm" name="rol" aria-label="Rol">${d.roles.map((r) => `<option value="${r}" ${r === u.rol ? "selected" : ""}>${ROLES[r].texto}</option>`).join("")}</select></td>
        <td><input class="form-control form-control-sm" name="cargo" maxlength="80" value="${esc(u.cargo)}" aria-label="Cargo"></td>
        <td><div class="form-check form-switch"><input class="form-check-input" type="checkbox" name="activo" ${u.activo == 1 ? "checked" : ""} aria-label="Activo"></div></td>
        <td class="text-end"><button class="btn btn-sm btn-verde" data-guardar-usuario>Guardar</button></td></tr>`
      )
      .join("");
    if (agregar) tb.insertAdjacentHTML("beforeend", html);
    else tb.innerHTML = html || `<tr><td colspan="6" class="text-gris">Sin resultados.</td></tr>`;
    document.getElementById("masUsuarios").classList.toggle("d-none", !d.hayMas);
  }
  buscarUsuario.addEventListener("input", debounce(() => cargarUsuarios(), 350));
  document.getElementById("masUsuarios").addEventListener("click", () => {
    paginaUsuarios++;
    cargarUsuarios(true);
  });
  document.getElementById("tablaUsuarios").addEventListener("click", async (e) => {
    const b = e.target.closest("[data-guardar-usuario]");
    if (!b) return;
    const fila = b.closest("tr");
    await accion(
      "usuario",
      {
        id: Number(fila.dataset.usuario),
        rol: fila.querySelector('[name="rol"]').value,
        cargo: fila.querySelector('[name="cargo"]').value,
        activo: fila.querySelector('[name="activo"]').checked,
      },
      "Usuario actualizado."
    );
  });

  // ---------- Utilidades del panel ----------
  async function accion(nombre, datos, mensaje) {
    try {
      await api("admin.php?accion=" + nombre, { metodo: "POST", datos });
      aviso(mensaje);
      return true;
    } catch (e) {
      aviso(e.message, "error");
      return false;
    }
  }

  function abrirModal(titulo, alGuardar) {
    document.getElementById("tituloAdmin").textContent = titulo;
    form.querySelector(".alert").classList.add("d-none");
    guardar = alGuardar;
    bootstrap.Modal.getOrCreateInstance(modalEl).show();
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const alerta = form.querySelector(".alert");
    alerta.classList.add("d-none");
    if (!form.checkValidity()) {
      form.classList.add("was-validated");
      return;
    }
    await enviando(form, async () => {
      try {
        await guardar();
        bootstrap.Modal.getInstance(modalEl).hide();
        form.classList.remove("was-validated");
      } catch (err) {
        alerta.textContent = err.message;
        alerta.classList.remove("d-none");
      }
    });
  });

  document.addEventListener("click", async (e) => {
    const nuevo = e.target.closest("[data-nuevo]");
    const editar = e.target.closest("[data-editar]");
    const borrar = e.target.closest("[data-borrar]");
    try {
      const tipo = nuevo?.dataset.nuevo || editar?.dataset.editar;
      const id = editar ? Number(editar.dataset.id) : 0;
      if (tipo === "comunicado") await formComunicado(id);
      if (tipo === "anuncio") formAnuncio(id);
      if (tipo === "video") formVideo(id);
      if (borrar && confirm("¿Eliminar definitivamente? No se puede deshacer.")) {
        if (await accion(borrar.dataset.borrar, { id: Number(borrar.dataset.id) }, "Eliminado.")) {
          ({ eliminarComunicado: cargarComunicados, eliminarAnuncio: cargarAnuncios, eliminarVideo: cargarVideos })[borrar.dataset.borrar]();
          cargarResumen();
        }
      }
    } catch (err) {
      aviso(err.message, "error");
    }
  });

  try {
    await Promise.all([cargarResumen(), cargarReportes(), cargarComunicados(), cargarAnuncios(), cargarVideos(), cargarUsuarios()]);
  } catch (e) {
    mostrarError(document.getElementById("listaReportes"), e);
  }
});
