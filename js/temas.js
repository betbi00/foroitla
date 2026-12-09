// =========================================================
// FORO ITLA - Conversaciones de ejemplo (versión de diseño, sin base de datos)
// Los temas y respuestas nuevos se guardan en la pestaña (sessionStorage):
// sobreviven al cambiar de página y se borran al cerrar el navegador.
// =========================================================

const Foro = (() => {
  const ICONOS = {
    "Carreras / Áreas": "bi-book",
    "Trámites y becas": "bi-file-earmark-text",
    "Vida estudiantil": "bi-people",
    "Eventos": "bi-mortarboard",
  };
  const ROLES = {
    docente: "Docente",
    oficial: "Oficial",
    departamento: "Departamento",
    direccion: "Dirección",
    estudiante: "Estudiante",
  };

  const persona = (nombre, cargo, rol, iniciales) => ({
    nombre,
    cargo,
    rol,
    iniciales: iniciales || nombre.replace(/^(Ing\.|Lic\.|Mtra\.|Mtro\.|Dra\.|Dr\.)\s+/, "").split(/\s+/).slice(0, 2).map((p) => p[0]).join("").toUpperCase(),
  });

  const CARLOS = persona("Ing. Carlos Méndez", "Docente de Tecnología", "docente");
  const BECAS = persona("Bienestar Estudiantil", "Oficina de Becas", "oficial");
  const LAURA = persona("Laura Castillo", "Coordinación de Vida Estudiantil", "departamento");
  const VINCULACION = persona("Dirección de Vinculación", "Dirección", "direccion", "DV");

  const BASE = [
    {
      id: 1,
      categoria: "Carreras / Áreas",
      titulo: "Ruta recomendada para iniciar en Desarrollo de Software",
      fecha: "Ayer",
      autor: CARLOS,
      etiquetas: ["Software", "Orientación"],
      mensaje: [
        "Muchos de ustedes me han preguntado por dónde empezar si quieren dedicarse al desarrollo de software. Les comparto la ruta que recomiendo para el primer año:",
        "1) Lógica de programación y un lenguaje (Python o JavaScript).",
        "2) HTML y CSS para entender cómo se construye una página.",
        "3) Git para guardar y compartir su trabajo.",
        "4) Bases de datos con SQL.",
        "Lo más importante es practicar con proyectos pequeños. ¿Qué proyecto les gustaría hacer este cuatrimestre?",
      ],
      respuestas: [
        { autor: persona("Mariana López", "Estudiante de Ing. en TI", "estudiante"), fecha: "Ayer", mensaje: ["¡Gracias, profe! Yo empecé con Python y ahora quiero hacer una página para el negocio de mi familia. ¿Conviene aprender primero HTML y CSS antes que un framework?"] },
        { autor: CARLOS, fecha: "Ayer", mensaje: ["Sí, Mariana. Con HTML, CSS y un poco de JavaScript puedes hacer esa página completa. Los frameworks tienen más sentido cuando ya entiendes lo básico."] },
        { autor: persona("Diego Ramírez", "Estudiante de Ing. en TI", "estudiante"), fecha: "Hace 5 h", mensaje: ["Yo agregaría practicar en el laboratorio los viernes: el grupo de programación se junta a resolver ejercicios y ayuda mucho."] },
        { autor: persona("Sofía Hernández", "Estudiante de Ing. en Sistemas", "estudiante"), fecha: "Hace 2 h", mensaje: ["¿Alguien sabe si hay curso de Git este cuatrimestre? Me gustaría aprenderlo bien desde el inicio."] },
      ],
    },
    {
      id: 2,
      categoria: "Trámites y becas",
      titulo: "Documentos necesarios para solicitar una beca",
      fecha: "13 ene 2025",
      autor: BECAS,
      etiquetas: ["Becas", "Trámites"],
      mensaje: [
        "Para solicitar una beca este cuatrimestre necesitas entregar en la Oficina de Becas:",
        "• Solicitud llena y firmada.",
        "• Comprobante de inscripción.",
        "• Boleta del cuatrimestre anterior (promedio mínimo de 8.0).",
        "• Comprobante de ingresos familiares.",
        "• Identificación oficial.",
        "La fecha límite es el 31 de enero. Si tienes dudas, escríbelas aquí y te respondemos.",
      ],
      respuestas: [
        { autor: persona("Jorge Martínez", "Estudiante de Administración", "estudiante"), fecha: "13 ene 2025", mensaje: ["¿El comprobante de ingresos puede ser una constancia de trabajo o tiene que ser recibo de nómina?"] },
        { autor: BECAS, fecha: "13 ene 2025", mensaje: ["Puede ser cualquiera de los dos, Jorge. Si tu familia trabaja por su cuenta, también aceptamos una carta bajo protesta de decir verdad."] },
        { autor: persona("Ana Torres", "Estudiante de Contaduría", "estudiante"), fecha: "14 ene 2025", mensaje: ["Confirmo que el trámite es rápido: entregué todo en la mañana y me dieron mi folio el mismo día."] },
      ],
    },
    {
      id: 3,
      categoria: "Vida estudiantil",
      titulo: "Voluntariado ITLA: únete a las jornadas de impacto",
      fecha: "12 ene 2025",
      autor: LAURA,
      etiquetas: ["Comunidad", "Voluntariado"],
      mensaje: [
        "Este cuatrimestre tendremos tres jornadas de voluntariado: reforestación, apoyo en comedores comunitarios y talleres de computación para adultos mayores.",
        "Las horas cuentan para tu servicio social. Inscríbete en la Coordinación de Vida Estudiantil o deja tu nombre en esta conversación.",
      ],
      respuestas: [
        { autor: persona("Luis García", "Estudiante de Ing. Industrial", "estudiante"), fecha: "12 ene 2025", mensaje: ["Me apunto a la reforestación. ¿Hay transporte desde el instituto?"] },
        { autor: LAURA, fecha: "12 ene 2025", mensaje: ["¡Sí, Luis! Sale un camión del estacionamiento principal a las 8:00 a. m. Lleva agua y gorra."] },
        { autor: persona("Valeria Cruz", "Estudiante de Ing. en TI", "estudiante"), fecha: "Hace 1 día", mensaje: ["Yo quiero dar el taller de computación. ¿Puedo invitar a compañeros de mi grupo?"] },
      ],
    },
    {
      id: 4,
      categoria: "Eventos",
      titulo: "Tech Talk: innovación y empleabilidad en 2025",
      fecha: "11 ene 2025",
      autor: VINCULACION,
      etiquetas: ["Eventos", "Empleo"],
      mensaje: [
        "Te invitamos al Tech Talk de este mes: egresados y empresas invitadas platicarán sobre las habilidades más buscadas y cómo prepararte desde el primer cuatrimestre.",
        "Será el 24 de enero a las 11:00 a. m. en el auditorio. La entrada es libre y habrá constancia de asistencia.",
      ],
      respuestas: [
        { autor: persona("Fernanda Ruiz", "Estudiante de Mercadotecnia", "estudiante"), fecha: "11 ene 2025", mensaje: ["¿Habrá transmisión en línea para quienes estamos en el turno vespertino?"] },
        { autor: VINCULACION, fecha: "11 ene 2025", mensaje: ["Sí, Fernanda. La grabación estará disponible en la sección de Videos de la comunidad."] },
        { autor: persona("Mtra. Patricia Gómez", "Docente de Administración", "docente"), fecha: "Hace 3 días", mensaje: ["Recomiendo mucho asistir: el año pasado varios estudiantes consiguieron sus prácticas profesionales ahí."] },
        { autor: persona("Ricardo Flores", "Estudiante de Ing. en Sistemas", "estudiante"), fecha: "Hace 1 día", mensaje: ["¿Qué empresas van a ir? Me interesa preguntar por prácticas de desarrollo."] },
      ],
    },
  ];

  const YO = persona("Tú", "Estudiante", "estudiante", "TÚ");

  // ---------- Lo que se agrega durante la presentación ----------
  const CLAVE = "foroDemo";
  const leer = () => {
    try { return JSON.parse(sessionStorage.getItem(CLAVE)) || { nuevos: [], respuestas: {} }; }
    catch (e) { return { nuevos: [], respuestas: {} }; }
  };
  const guardar = (d) => {
    try { sessionStorage.setItem(CLAVE, JSON.stringify(d)); } catch (e) { /* sin almacenamiento: solo dura en la página */ }
  };

  function todos() {
    const d = leer();
    return [...d.nuevos.slice().reverse(), ...BASE].map((t) => ({
      ...t,
      icono: ICONOS[t.categoria] || "bi-chat-left-text",
      respuestas: [...t.respuestas, ...(d.respuestas[t.id] || [])],
    }));
  }

  const buscar = (id) => todos().find((t) => t.id === Number(id));

  function agregarTema({ titulo, categoria, etiquetas, mensaje }) {
    const d = leer();
    const id = 100 + d.nuevos.length + 1;
    d.nuevos.push({
      id, categoria, titulo, fecha: "Ahora", autor: YO, etiquetas,
      mensaje: mensaje ? mensaje.split(/\n+/).filter(Boolean) : [],
      respuestas: [],
    });
    guardar(d);
    return id;
  }

  function agregarRespuesta(id, texto) {
    const d = leer();
    (d.respuestas[id] = d.respuestas[id] || []).push({ autor: YO, fecha: "Ahora", mensaje: texto.split(/\n+/).filter(Boolean) });
    guardar(d);
  }

  return { todos, buscar, agregarTema, agregarRespuesta, ROLES };
})();

/** Escapa texto para insertarlo en HTML sin que se ejecute. */
function esc(texto) {
  return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

/** Nombre, cargo e insignia de rol de una persona. */
function autorHtml(a, chico = true) {
  return `<span class="avatar ${chico ? "avatar-sm" : ""}">${esc(a.iniciales)}</span>
    ${esc(a.nombre)} · ${esc(a.cargo)}
    ${a.rol && a.rol !== "estudiante" ? `<span class="badge-rol rol-${a.rol} ms-2">${Foro.ROLES[a.rol]}</span>` : ""}`;
}
