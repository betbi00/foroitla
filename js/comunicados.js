// =========================================================
// Página Comunicados: búsqueda, filtro por área, lectura y PDF
// =========================================================
document.addEventListener("DOMContentLoaded", () => {
  const { api, esc, parrafos, fechaCorta, parametro, cargando, mostrarError, debounce, aviso } = App;

  const lista = document.getElementById("listaComunicados");
  const buscador = document.getElementById("buscar");
  const filtroArea = document.getElementById("filtroArea");
  const btnMas = document.getElementById("btnMas");
  const modalEl = document.getElementById("modalComunicado");
  let pagina = 1;
  let peticion = 0;
  let areasCargadas = false;
  let contador = 0;

  const plantilla = (c) => {
    contador++;
    return `
    <article class="comunicado d-flex gap-4">
      <div class="icono-doc d-none d-sm-flex"><i class="bi bi-file-earmark-text"></i></div>
      <div class="flex-grow-1 min-w-0">
        <div class="meta">${fechaCorta(c.publicadoEn)} &nbsp;•&nbsp; ${esc(c.area)}</div>
        <h3>${esc(c.titulo)}</h3>
        <p>${esc(c.resumen)}</p>
        <div class="d-flex flex-wrap gap-4">
          <a href="comunicados.html?id=${c.id}" class="link-flecha" data-leer="${c.id}">Leer comunicado <i class="bi bi-arrow-right"></i></a>
          ${c.pdf ? `<a href="${esc(c.pdf)}" class="link-pdf" target="_blank" rel="noopener" download><i class="bi bi-download me-1"></i> PDF</a>` : ""}
        </div>
      </div>
      <span class="numero">${String(contador).padStart(2, "0")}</span>
    </article>`;
  };

  async function cargar(agregar = false) {
    const id = ++peticion;
    if (!agregar) {
      pagina = 1;
      contador = 0;
      cargando(lista);
      btnMas.classList.add("d-none");
    }
    const p = new URLSearchParams({ que: "comunicados", q: buscador.value.trim(), area: filtroArea.value, pagina });
    try {
      const d = await api("contenido.php?" + p);
      if (id !== peticion) return;
      if (!areasCargadas) {
        d.areas.forEach((a) => filtroArea.insertAdjacentHTML("beforeend", `<option value="${esc(a)}">${esc(a)}</option>`));
        areasCargadas = true;
      }
      const html = d.comunicados.map(plantilla).join("");
      if (agregar) lista.insertAdjacentHTML("beforeend", html);
      else lista.innerHTML = html || `<div class="estado-lista">No se encontraron comunicados.</div>`;
      btnMas.classList.toggle("d-none", !d.hayMas);
    } catch (e) {
      if (id === peticion) mostrarError(lista, e);
    }
  }

  // ---------- Lectura en modal (también se abre con ?id= para compartir el enlace) ----------
  async function abrir(id) {
    const cuerpo = document.getElementById("cuerpoModal");
    const btnPdf = document.getElementById("btnPdfModal");
    document.getElementById("tituloModal").textContent = "Cargando…";
    document.getElementById("metaModal").textContent = "";
    cuerpo.innerHTML = `<div class="spinner-border spinner-border-sm"></div>`;
    btnPdf.classList.add("d-none");
    bootstrap.Modal.getOrCreateInstance(modalEl).show();
    try {
      const { comunicado: c } = await api(`contenido.php?que=comunicado&id=${id}`);
      document.getElementById("tituloModal").textContent = c.titulo;
      document.getElementById("metaModal").textContent = `${fechaCorta(c.publicadoEn)} • ${c.area}`;
      cuerpo.innerHTML = parrafos(c.contenido);
      if (c.pdf) {
        btnPdf.href = c.pdf;
        btnPdf.classList.remove("d-none");
      }
      history.replaceState(null, "", "comunicados.html?id=" + id);
    } catch (e) {
      document.getElementById("tituloModal").textContent = "Comunicado";
      cuerpo.innerHTML = `<p class="text-danger">${esc(e.message)}</p>`;
    }
  }

  lista.addEventListener("click", (e) => {
    const a = e.target.closest("[data-leer]");
    if (!a) return;
    e.preventDefault();
    abrir(a.dataset.leer);
  });

  modalEl.addEventListener("hidden.bs.modal", () => history.replaceState(null, "", "comunicados.html"));

  document.getElementById("btnImprimir").addEventListener("click", () => {
    document.body.classList.add("imprimiendo-modal");
    window.print();
    document.body.classList.remove("imprimiendo-modal");
  });

  document.getElementById("btnCopiarEnlace").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(location.href);
      aviso("Enlace copiado.");
    } catch {
      aviso("No se pudo copiar. Copia la dirección de la barra del navegador.", "error");
    }
  });

  buscador.addEventListener("input", debounce(() => cargar(), 350));
  filtroArea.addEventListener("change", () => cargar());
  btnMas.addEventListener("click", async () => {
    btnMas.disabled = true;
    pagina++;
    await cargar(true);
    btnMas.disabled = false;
  });

  if (parametro("q")) buscador.value = parametro("q");
  cargar();
  if (Number(parametro("id"))) abrir(Number(parametro("id")));
});
