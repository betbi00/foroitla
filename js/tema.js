// =========================================================
// FORO ITLA - Página de conversación (tema.html?id=N)
// =========================================================
document.addEventListener("DOMContentLoaded", () => {
  const contenido = document.getElementById("contenidoTema");
  const seccion = document.getElementById("seccionRespuestas");
  const lista = document.getElementById("listaRespuestas");
  const form = document.getElementById("formResponder");
  const texto = document.getElementById("textoRespuesta");
  const contador = document.getElementById("contadorRespuesta");
  const id = new URLSearchParams(location.search).get("id");

  const parrafos = (lineas) => lineas.map((l) => `<p>${esc(l)}</p>`).join("");

  function pintar() {
    const t = Foro.buscar(id);
    if (!t) {
      contenido.innerHTML = `<div class="estado-lista">Esta conversación no existe. <a href="foro.html">Volver al foro</a>.</div>`;
      seccion.classList.add("d-none");
      return;
    }
    document.title = `${t.titulo} | Foro ITLA`;
    document.getElementById("migaCategoria").textContent = t.categoria;

    contenido.innerHTML = `
      <article class="card border-0 shadow-sm tema-detalle">
        <div class="card-body p-4">
          <div class="d-flex justify-content-between align-items-start gap-3 mb-2">
            <span class="eyebrow mb-0"><i class="bi ${t.icono} me-1"></i>${esc(t.categoria)}</span>
            <span class="text-gris small text-nowrap">${esc(t.fecha)}</span>
          </div>
          <h1 class="h2 mb-3">${esc(t.titulo)}</h1>
          <div class="d-flex flex-wrap align-items-center gap-2 text-gris">${autorHtml(t.autor)}</div>
          <div class="mensaje mt-3">${t.mensaje.length ? parrafos(t.mensaje) : '<p class="text-gris">Sin mensaje.</p>'}</div>
          <div class="mt-3">${t.etiquetas.map((e) => `<a class="tag" href="foro.html?q=${encodeURIComponent(e)}">#${esc(e)}</a>`).join("")}</div>
        </div>
      </article>`;

    const n = t.respuestas.length;
    document.getElementById("tituloRespuestas").textContent = `${n} ${n === 1 ? "respuesta" : "respuestas"}`;
    lista.innerHTML = n
      ? t.respuestas.map((r, i) => `
        <article class="respuesta card border-0 shadow-sm mb-3" id="r${i + 1}">
          <div class="card-body">
            <div class="d-flex flex-wrap align-items-center gap-2 text-gris">
              ${autorHtml(r.autor)}
              <span class="small ms-auto">${esc(r.fecha)}</span>
            </div>
            <div class="mensaje mt-2">${parrafos(r.mensaje)}</div>
          </div>
        </article>`).join("")
      : `<div class="estado-lista">Nadie ha respondido todavía. ¡Sé el primero!</div>`;
    seccion.classList.remove("d-none");
  }

  const contar = () => (contador.textContent = `${texto.value.length} / ${texto.maxLength}`);
  texto.addEventListener("input", contar);

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    texto.value = texto.value.trim();
    if (!form.checkValidity()) {
      form.classList.add("was-validated");
      return;
    }
    Foro.agregarRespuesta(id, texto.value);
    form.reset();
    form.classList.remove("was-validated");
    contar();
    pintar();
    const ultima = lista.lastElementChild;
    ultima?.scrollIntoView({ behavior: "smooth", block: "center" });
    aviso("Respuesta publicada.");
  });

  pintar();
});
