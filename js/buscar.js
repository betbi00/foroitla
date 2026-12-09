// =========================================================
// Búsqueda global: foro, comunicados, avisos y videos
// =========================================================
document.addEventListener("DOMContentLoaded", async () => {
  const { api, esc, fechaCorta, parametro, cargando, mostrarError } = App;
  const res = document.getElementById("resultados");
  const q = (parametro("q") || "").trim();
  document.getElementById("q").value = q;

  if (q.length < 2) {
    res.innerHTML = `<div class="estado-lista">Escribe al menos 2 letras en el buscador de arriba.</div>`;
    document.getElementById("q").focus();
    return;
  }
  document.getElementById("tituloBusqueda").textContent = `Resultados para «${q}»`;
  document.title = `${q} | Buscar | Comunidad ITLA`;
  cargando(res);

  const bloque = (titulo, icono, items, verTodo) =>
    items.length
      ? `<section class="mb-5">
          <div class="d-flex justify-content-between align-items-end mb-3">
            <h2 class="h5 mb-0"><i class="bi ${icono} me-2 text-verde"></i>${titulo} <span class="text-gris fw-normal">(${items.length})</span></h2>
            ${verTodo ? `<a class="link-flecha small" href="${verTodo}">Ver todo <i class="bi bi-arrow-right"></i></a>` : ""}
          </div>
          <div class="list-group shadow-sm">${items.join("")}</div>
        </section>`
      : "";

  const item = (href, titulo, detalle) =>
    `<a href="${href}" class="list-group-item list-group-item-action py-3">
       <div class="fw-semibold text-azul">${titulo}</div><small class="text-gris">${detalle}</small></a>`;

  try {
    const d = await api("contenido.php?que=buscar&q=" + encodeURIComponent(q));
    const qUrl = encodeURIComponent(q);
    const html =
      bloque("Foro", "bi-chat-square-text",
        d.temas.map((t) => item(`tema.html?id=${t.id}`, esc(t.titulo), `${esc(t.categoria)} · ${t.respuestasTotal} respuestas`)),
        `foro.html?q=${qUrl}`) +
      bloque("Comunicados", "bi-newspaper",
        d.comunicados.map((c) => item(`comunicados.html?id=${c.id}`, esc(c.titulo), `${esc(c.area)} · ${fechaCorta(c.publicadoEn)}`)),
        `comunicados.html?q=${qUrl}`) +
      bloque("Avisos", "bi-megaphone",
        d.anuncios.map((a) => item("index.html#anuncios", esc(a.titulo), `${esc(a.tipo)} · ${fechaCorta(a.fecha)} · ${esc(a.descripcion)}`))) +
      bloque("Videos", "bi-camera-video",
        d.videos.map((v) => item(`videos.html?v=${v.id}`, esc(v.titulo), v.duracion ? esc(v.duracion) : "Video")));
    res.innerHTML = html || `<div class="estado-lista">No encontramos nada con «${esc(q)}». Prueba con otra palabra.</div>`;
  } catch (e) {
    mostrarError(res, e);
  }
});
