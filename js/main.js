// =========================================================
// FORO ITLA - Interacciones básicas (avance)
// =========================================================

document.addEventListener("DOMContentLoaded", () => {
  const buscador = document.getElementById("buscar");
  const sinResultados = document.getElementById("sinResultados");

  // ---------- Página Comunicados: búsqueda + filtro por área ----------
  const lista = document.getElementById("listaComunicados");
  const filtroArea = document.getElementById("filtroArea");

  if (lista) {
    const filtrarComunicados = () => {
      const texto = buscador.value.toLowerCase();
      const area = filtroArea.value;
      let visibles = 0;

      lista.querySelectorAll(".comunicado").forEach((item) => {
        const coincideTexto = item.textContent.toLowerCase().includes(texto);
        const coincideArea = area === "todos" || item.dataset.area === area;
        const mostrar = coincideTexto && coincideArea;
        item.classList.toggle("d-none", !mostrar);
        if (mostrar) visibles++;
      });

      sinResultados.classList.toggle("d-none", visibles > 0);
    };

    buscador.addEventListener("input", filtrarComunicados);
    filtroArea.addEventListener("change", filtrarComunicados);
  }

  // ---------- Página Foro: filtros por categoría, búsqueda y nuevo tema ----------
  const listaTemas = document.getElementById("listaTemas");
  const filtros = document.getElementById("filtros");

  if (listaTemas) {
    let categoriaActiva = "todos";

    const filtrarTemas = () => {
      const texto = buscador.value.toLowerCase();
      let visibles = 0;

      listaTemas.querySelectorAll(".tema").forEach((tema) => {
        const coincideCat = categoriaActiva === "todos" || tema.dataset.cat === categoriaActiva;
        const coincideTexto = tema.textContent.toLowerCase().includes(texto);
        const mostrar = coincideCat && coincideTexto;
        tema.classList.toggle("d-none", !mostrar);
        if (mostrar) visibles++;
      });

      sinResultados.classList.toggle("d-none", visibles > 0);
    };

    filtros.addEventListener("click", (e) => {
      const boton = e.target.closest("button");
      if (!boton) return;
      filtros.querySelectorAll("button").forEach((b) => b.classList.remove("active"));
      boton.classList.add("active");
      categoriaActiva = boton.dataset.cat;
      filtrarTemas();
    });

    buscador.addEventListener("input", filtrarTemas);

    // Publicar un nuevo tema (solo en la página, todavía sin base de datos)
    const iconos = {
      "Carreras / Áreas": "bi-book",
      "Trámites y becas": "bi-file-earmark-text",
      "Vida estudiantil": "bi-people",
      "Eventos": "bi-mortarboard",
    };

    const form = document.getElementById("formNuevoTema");
    form.addEventListener("submit", (e) => {
      e.preventDefault();

      const titulo = document.getElementById("temaTitulo").value.trim();
      const categoria = document.getElementById("temaCategoria").value;
      const etiquetas = document.getElementById("temaEtiquetas").value
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);

      const articulo = document.createElement("article");
      articulo.className = "tema d-flex gap-4";
      articulo.dataset.cat = categoria;
      articulo.innerHTML = `
        <div class="icono-tema d-none d-sm-flex"><i class="bi ${iconos[categoria]}"></i></div>
        <div class="flex-grow-1">
          <div class="d-flex justify-content-between">
            <span class="categoria"></span>
            <span class="fecha">Ahora</span>
          </div>
          <div class="d-flex justify-content-between align-items-start gap-3">
            <h3><a href="#"></a></h3>
            <span class="respuestas text-nowrap"><strong>0</strong> respuestas</span>
          </div>
          <div class="row align-items-center g-2">
            <div class="col-lg-7 d-flex flex-wrap align-items-center gap-2 autor">
              <span class="avatar avatar-sm">JS</span> Tú · Estudiante
            </div>
            <div class="col-lg-4 hashtags"></div>
            <div class="col-lg-1 text-lg-end"><a href="#" class="flecha" aria-label="Abrir tema"><i class="bi bi-arrow-right"></i></a></div>
          </div>
        </div>`;

      // textContent evita insertar HTML escrito por el usuario
      articulo.querySelector(".categoria").textContent = categoria;
      articulo.querySelector("h3 a").textContent = titulo;
      const hashtags = articulo.querySelector(".hashtags");
      etiquetas.forEach((t) => {
        const span = document.createElement("span");
        span.textContent = "#" + t.replace(/^#/, "");
        hashtags.appendChild(span);
      });

      listaTemas.prepend(articulo);
      form.reset();
      bootstrap.Modal.getInstance(document.getElementById("modalNuevoTema")).hide();
      filtrarTemas();
    });
  }
});
