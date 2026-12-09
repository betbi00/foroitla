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

    // Pinta los temas desde js/temas.js; cada uno abre su conversación en tema.html
    const pintarTemas = () => {
      listaTemas.innerHTML = Foro.todos().map((t) => `
        <article class="tema d-flex gap-4" data-cat="${esc(t.categoria)}">
          <div class="icono-tema d-none d-sm-flex"><i class="bi ${t.icono}"></i></div>
          <div class="flex-grow-1 min-w-0">
            <div class="d-flex justify-content-between">
              <span class="categoria">${esc(t.categoria)}</span>
              <span class="fecha">${esc(t.fecha)}</span>
            </div>
            <div class="d-flex justify-content-between align-items-start gap-3">
              <h3><a href="tema.html?id=${t.id}">${esc(t.titulo)}</a></h3>
              <span class="respuestas text-nowrap"><strong>${t.respuestas.length}</strong> ${t.respuestas.length === 1 ? "respuesta" : "respuestas"}</span>
            </div>
            <div class="row align-items-center g-2">
              <div class="col-lg-7 d-flex flex-wrap align-items-center gap-2 autor">${autorHtml(t.autor)}</div>
              <div class="col-lg-4 hashtags">${t.etiquetas.map((e) => `<span>#${esc(e)}</span>`).join("")}</div>
              <div class="col-lg-1 text-lg-end"><a href="tema.html?id=${t.id}" class="flecha" aria-label="Abrir: ${esc(t.titulo)}"><i class="bi bi-arrow-right"></i></a></div>
            </div>
          </div>
        </article>`).join("");
      filtrarTemas();
    };
    // ?q= viene del buscador de la página de conversación o de una etiqueta
    const q = new URLSearchParams(location.search).get("q");
    if (q) buscador.value = q;
    pintarTemas();

    // Publicar un nuevo tema (se guarda en la pestaña mientras dure la presentación)
    const form = document.getElementById("formNuevoTema");
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      if (!form.checkValidity()) {
        form.classList.add("was-validated");
        return;
      }
      Foro.agregarTema({
        titulo: document.getElementById("temaTitulo").value.trim(),
        categoria: document.getElementById("temaCategoria").value,
        etiquetas: document.getElementById("temaEtiquetas").value.split(",").map((t) => t.trim().replace(/^#/, "")).filter(Boolean),
        mensaje: document.getElementById("temaMensaje").value.trim(),
      });
      form.reset();
      form.classList.remove("was-validated");
      bootstrap.Modal.getInstance(document.getElementById("modalNuevoTema")).hide();
      pintarTemas();
      aviso("Tema publicado. Ábrelo para ver la conversación.");
    });
  }
});

// =========================================================
// Modo nocturno: la luna lo pone y lo quita en todas las páginas.
// Siempre empieza en claro; la elección se recuerda en el navegador.
// (El <head> de cada página aplica el tema guardado antes de pintar.)
// =========================================================
(() => {
  const html = document.documentElement;
  const oscuro = () => html.getAttribute("data-bs-theme") === "dark";

  function pintar(b) {
    b.innerHTML = `<i class="bi bi-moon-stars${oscuro() ? "-fill" : ""}"></i>`;
    b.title = oscuro() ? "Quitar modo nocturno" : "Poner modo nocturno";
    b.setAttribute("aria-label", b.title);
    b.setAttribute("aria-pressed", String(oscuro()));
  }

  function aplicar(tema, guardar = true) {
    if (tema === "oscuro") html.setAttribute("data-bs-theme", "dark");
    else html.removeAttribute("data-bs-theme");
    if (guardar) {
      try { localStorage.setItem("tema", tema); } catch (e) { /* modo privado: no se guarda */ }
    }
    document.querySelectorAll(".btn-tema").forEach(pintar);
  }

  document.addEventListener("DOMContentLoaded", () => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "btn-tema";
    b.addEventListener("click", () => aplicar(oscuro() ? "claro" : "oscuro"));
    pintar(b);
    const lugar = document.getElementById("zonaTema");
    if (lugar) lugar.replaceWith(b);
    else {
      b.classList.add("flotante");
      document.body.appendChild(b);
    }
    // Se imprime siempre en claro
    let antes;
    addEventListener("beforeprint", () => { antes = oscuro() ? "oscuro" : "claro"; aplicar("claro", false); });
    addEventListener("afterprint", () => aplicar(antes, false));
  });
})();

// ---------- Aviso flotante (toast) ----------
function aviso(mensaje) {
  let zona = document.getElementById("zonaAvisos");
  if (!zona) {
    zona = document.createElement("div");
    zona.id = "zonaAvisos";
    zona.className = "toast-container position-fixed bottom-0 end-0 p-3";
    zona.setAttribute("aria-live", "polite");
    document.body.appendChild(zona);
  }
  const t = document.createElement("div");
  t.className = "toast align-items-center border-0 text-white bg-verde";
  t.setAttribute("role", "status");
  t.innerHTML = `<div class="d-flex"><div class="toast-body"></div>
    <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast" aria-label="Cerrar"></button></div>`;
  t.querySelector(".toast-body").textContent = mensaje;
  zona.appendChild(t);
  t.addEventListener("hidden.bs.toast", () => t.remove());
  new bootstrap.Toast(t, { delay: 4000 }).show();
}

document.addEventListener("DOMContentLoaded", () => {
  // ---------- Videos: todavía sin enlace de YouTube ----------
  document.querySelectorAll("[data-video]").forEach((el) =>
    el.addEventListener("click", (e) => {
      e.preventDefault();
      aviso(`"${el.dataset.video}" todavía no tiene enlace de YouTube. Estará disponible pronto.`);
    })
  );

  // ---------- Login: validación del formulario (vista de diseño, sin servidor) ----------
  document.querySelectorAll(".ver-contrasena").forEach((b) =>
    b.addEventListener("click", () => {
      const input = b.previousElementSibling;
      const ver = input.type === "password";
      input.type = ver ? "text" : "password";
      b.innerHTML = `<i class="bi bi-eye${ver ? "-slash" : ""}"></i>`;
      b.setAttribute("aria-label", ver ? "Ocultar contraseña" : "Mostrar contraseña");
    })
  );
  document.querySelectorAll("form.form-acceso").forEach((form) =>
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      form.classList.add("was-validated");
      if (!form.checkValidity()) return;
      aviso("Vista de diseño: el inicio de sesión todavía no está conectado.");
    })
  );
});
