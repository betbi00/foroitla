// =========================================================
// Página Videos: destacado, lista y reproductor de YouTube
// =========================================================
document.addEventListener("DOMContentLoaded", async () => {
  const { api, esc, parametro, cargando, mostrarError, aviso } = App;
  const destacado = document.getElementById("videoDestacado");
  const lista = document.getElementById("listaVideos");
  const modalEl = document.getElementById("modalVideo");
  const reproductor = document.getElementById("reproductor");
  let videos = [];

  cargando(destacado);

  function abrir(id) {
    const v = videos.find((x) => x.id === Number(id));
    if (!v) return;
    if (!v.youtubeId) {
      aviso(`"${v.titulo}" todavía no tiene enlace de YouTube. Estará disponible pronto.`);
      return;
    }
    document.getElementById("tituloVideo").textContent = v.titulo;
    document.getElementById("descripcionVideo").textContent = v.descripcion;
    // youtube-nocookie: no guarda cookies de seguimiento hasta que se reproduce
    reproductor.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(v.youtubeId)}?autoplay=1&rel=0"
      title="${esc(v.titulo)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen loading="lazy"></iframe>`;
    bootstrap.Modal.getOrCreateInstance(modalEl).show();
    history.replaceState(null, "", "videos.html?v=" + v.id);
  }

  // Detener el video al cerrar
  modalEl.addEventListener("hidden.bs.modal", () => {
    reproductor.innerHTML = "";
    history.replaceState(null, "", "videos.html");
  });

  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-video]");
    if (!b) return;
    e.preventDefault();
    abrir(b.dataset.video);
  });

  try {
    ({ videos } = await api("contenido.php?que=videos"));
  } catch (e) {
    mostrarError(destacado, e);
    return;
  }

  if (!videos.length) {
    destacado.innerHTML = `<div class="col-12"><div class="estado-lista">Aún no hay videos publicados.</div></div>`;
    return;
  }

  const [principal, ...resto] = videos;
  destacado.innerHTML = `
    <div class="col-lg-7">
      <div class="video-principal">
        <img src="${esc(principal.miniatura)}" alt="${esc(principal.titulo)}">
        <button class="btn-play" data-video="${principal.id}" aria-label="Reproducir: ${esc(principal.titulo)}">
          <i class="bi bi-play-fill"></i>
        </button>
      </div>
    </div>
    <div class="col-lg-5 video-titulo">
      <h2>${esc(principal.titulo)}</h2>
      ${principal.descripcion ? `<p class="text-gris fs-5 my-4">${esc(principal.descripcion)}</p>` : '<div class="my-4"></div>'}
      ${principal.duracion ? `<p class="text-gris"><i class="bi bi-clock me-1"></i>${esc(principal.duracion)}</p>` : ""}
      ${principal.youtubeId ? "" : `<p><span class="badge-proximamente"><i class="bi bi-hourglass-split me-1"></i>Próximamente</span></p>`}
      <button class="btn btn-outline-verde" data-video="${principal.id}">
        Ver video completo <i class="bi bi-arrow-right ms-2"></i>
      </button>
    </div>`;

  lista.innerHTML = resto
    .map(
      (v) => `
    <div class="col-sm-6 col-lg-3">
      <a href="videos.html?v=${v.id}" class="video-mini" data-video="${v.id}">
        <div class="miniatura"><img src="${esc(v.miniatura)}" alt="" loading="lazy"><i class="bi bi-play"></i></div>
        <div>
          <h6>${esc(v.titulo)}</h6>
          ${v.duracion ? `<small><i class="bi bi-clock me-1"></i>${esc(v.duracion)}</small>` : ""}
          ${v.youtubeId ? "" : `<span class="badge-proximamente d-table mt-1">Próximamente</span>`}
        </div>
      </a>
    </div>`
    )
    .join("");

  if (parametro("v")) abrir(parametro("v"));
});
