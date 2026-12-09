// =========================================================
// Página de Inicio: estadísticas, próximos avisos y últimos temas
// =========================================================
document.addEventListener("DOMContentLoaded", async () => {
  const { api, esc, fechaCorta, fechaRelativa, cargando, mostrarError } = App;
  const lista = document.getElementById("listaAnuncios");
  const ultimos = document.getElementById("ultimosTemas");
  cargando(lista);
  cargando(ultimos);

  const numero = (n) => (n >= 1000 ? (n / 1000).toFixed(1).replace(".0", "") + "k" : String(n).padStart(2, "0"));

  try {
    const { stats, anuncios } = await api("contenido.php?que=inicio");
    document.querySelectorAll("[data-stat]").forEach((el) => {
      el.textContent = numero(stats[el.dataset.stat] ?? 0);
    });

    lista.innerHTML = anuncios.length
      ? anuncios
          .map(
            (a) => `
        <div class="col-md-4">
          <div class="card h-100 border-0 shadow-sm">
            <div class="card-body">
              <span class="badge bg-menta text-verde mb-2">${esc(a.tipo)}</span>
              <h5 class="card-title">${esc(a.titulo)}</h5>
              <p class="card-text text-gris">${esc(a.descripcion)}</p>
            </div>
            <div class="card-footer bg-white border-0 text-gris small"><i class="bi bi-calendar-event me-1"></i> ${fechaCorta(a.fecha)}</div>
          </div>
        </div>`
          )
          .join("")
      : `<div class="col-12"><div class="estado-lista">No hay avisos por ahora.</div></div>`;
  } catch (e) {
    mostrarError(lista, e);
  }

  try {
    const { temas } = await api("temas.php?pagina=1");
    ultimos.innerHTML = temas.length
      ? temas
          .slice(0, 5)
          .map(
            (t) => `
        <a href="tema.html?id=${t.id}" class="list-group-item list-group-item-action d-flex justify-content-between align-items-center gap-3 py-3">
          <div>
            <small class="text-verde fw-semibold">${esc(t.categoria)}</small>
            <div class="fw-semibold text-azul">${esc(t.titulo)}</div>
            <small class="text-gris">${esc(t.autor.nombre)} · ${fechaRelativa(t.actividadEn)}</small>
          </div>
          <span class="badge rounded-pill bg-menta text-verde">${t.respuestasTotal} <i class="bi bi-chat"></i></span>
        </a>`
          )
          .join("")
      : `<div class="estado-lista">Todavía no hay conversaciones. <a href="foro.html">Inicia la primera</a>.</div>`;
  } catch (e) {
    mostrarError(ultimos, e);
  }
});
