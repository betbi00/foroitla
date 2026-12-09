// =========================================================
// FORO ITLA - Comunicados: texto completo y PDF (versión de diseño)
// "Descargar PDF" abre la ventana de impresión solo con el comunicado;
// ahí se elige "Guardar como PDF".
// =========================================================
const COMUNICADOS = {
  1: {
    titulo: "Circular 01-2025: lineamientos para el nuevo período académico",
    fecha: "09 ene 2025",
    area: "Rectoría ITLA",
    texto: [
      "A toda la comunidad del Instituto Tecnológico Latinoamericano:",
      "Damos la bienvenida al nuevo período académico. Para que el inicio de clases sea ordenado, compartimos los lineamientos generales que aplicarán a partir de esta fecha.",
      "1. Inscripciones y reinscripciones: del 13 al 24 de enero en Servicios Escolares, de 9:00 a 17:00 h. Es necesario presentar el comprobante de pago y no tener adeudos de documentos.",
      "2. Inicio de clases: lunes 27 de enero en todos los turnos. Los horarios por grupo se publicarán en esta sección a más tardar el 22 de enero.",
      "3. Credencial: los estudiantes de nuevo ingreso recibirán su credencial durante la primera semana de clases. Es obligatoria para usar biblioteca y laboratorios.",
      "4. Canales oficiales: la información institucional se publicará únicamente en el portal de la Comunidad ITLA. Te pedimos no tomar como oficial ningún aviso que no aparezca aquí.",
      "Les deseamos un cuatrimestre lleno de aprendizaje.",
      "Atentamente, Rectoría ITLA.",
    ],
  },
  2: {
    titulo: "Reglamento actualizado de evaluación estudiantil",
    fecha: "20 dic 2024",
    area: "Dirección Académica",
    texto: [
      "La Dirección Académica informa que el Reglamento de Evaluación Estudiantil fue actualizado y entra en vigor a partir del período enero–abril.",
      "Los cambios principales son:",
      "• Calificación mínima aprobatoria de 7.0 en todas las asignaturas.",
      "• Cada asignatura tendrá tres evaluaciones parciales; la calificación final es el promedio de las tres.",
      "• Asistencia mínima del 80 % para tener derecho a evaluación ordinaria.",
      "• Quien no apruebe en ordinario podrá presentar un examen extraordinario por asignatura, en las fechas que publique la Dirección Académica.",
      "• Las revisiones de calificación se solicitan por escrito con el docente dentro de los 5 días hábiles siguientes a la publicación.",
      "El documento completo está disponible en Servicios Escolares. Para dudas, acude con tu coordinador de carrera.",
      "Atentamente, Dirección Académica.",
    ],
  },
  3: {
    titulo: "Comunicado sobre uso responsable de laboratorios",
    fecha: "17 dic 2024",
    area: "Servicios Tecnológicos",
    texto: [
      "Para cuidar los equipos y mantener espacios de aprendizaje seguros, Servicios Tecnológicos recuerda las siguientes reglas de uso de los laboratorios de cómputo:",
      "• No se permite introducir alimentos ni bebidas.",
      "• Al terminar, cierra tu sesión y apaga el equipo si eres el último grupo del día.",
      "• No instales programas sin autorización del responsable del laboratorio.",
      "• Guarda tus archivos en tu cuenta institucional en la nube: los equipos se limpian cada viernes.",
      "• Reporta cualquier falla con el responsable del laboratorio o en el área de Servicios Tecnológicos.",
      "El préstamo de laboratorios fuera de horario de clase se solicita con 24 horas de anticipación.",
      "Gracias por ayudarnos a mantener los laboratorios en buen estado.",
      "Atentamente, Servicios Tecnológicos.",
    ],
  },
};

document.addEventListener("DOMContentLoaded", () => {
  const modalEl = document.getElementById("modalComunicado");
  if (!modalEl) return;
  const modal = bootstrap.Modal.getOrCreateInstance(modalEl);
  const escapar = (t) => String(t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function mostrar(id) {
    const c = COMUNICADOS[id];
    if (!c) return false;
    document.getElementById("tituloModal").textContent = c.titulo;
    document.getElementById("metaModal").textContent = `${c.fecha} · ${c.area}`;
    document.getElementById("textoComunicado").innerHTML = c.texto.map((p) => `<p>${escapar(p)}</p>`).join("");
    modalEl.dataset.comunicado = id;
    return true;
  }

  // Imprime solo el comunicado (el navegador ofrece "Guardar como PDF")
  function imprimir() {
    document.body.classList.add("imprimiendo-modal");
    window.print();
  }
  addEventListener("afterprint", () => document.body.classList.remove("imprimiendo-modal"));

  document.getElementById("listaComunicados").addEventListener("click", (e) => {
    const boton = e.target.closest("[data-accion]");
    if (!boton) return;
    e.preventDefault();
    const id = boton.closest("[data-comunicado]").dataset.comunicado;
    if (!mostrar(id)) return;
    if (boton.dataset.accion === "pdf") {
      // Se abre la ventana y, ya visible, se manda a imprimir
      modalEl.addEventListener("shown.bs.modal", imprimir, { once: true });
    }
    modal.show();
  });

  document.getElementById("btnPdf").addEventListener("click", imprimir);
});
