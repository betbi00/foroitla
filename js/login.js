// =========================================================
// Página de inicio de sesión y registro
// =========================================================
document.addEventListener("DOMContentLoaded", async () => {
  const { api, sesion, parametro, enviando } = App;

  // Solo se regresa a páginas del propio sitio (evita redirecciones a otros dominios)
  const volver = parametro("volver");
  const destino =
    volver && /^[a-z]+\.html(\?[\w=&%.\-]*)?$/i.test(volver) && !volver.startsWith("login") ? volver : "index.html";

  document.querySelectorAll(".ver-contrasena").forEach((b) =>
    b.addEventListener("click", () => {
      const input = b.previousElementSibling;
      const ver = input.type === "password";
      input.type = ver ? "text" : "password";
      b.innerHTML = `<i class="bi bi-eye${ver ? "-slash" : ""}"></i>`;
      b.setAttribute("aria-label", ver ? "Ocultar contraseña" : "Mostrar contraseña");
    })
  );

  const conectar = (form, accion) =>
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
          await api("auth.php?accion=" + accion, { metodo: "POST", datos: Object.fromEntries(new FormData(form)) });
          location.replace(destino);
        } catch (err) {
          alerta.textContent = err.message;
          alerta.classList.remove("d-none");
        }
      });
    });

  conectar(document.getElementById("formEntrar"), "entrar");
  conectar(document.getElementById("formRegistro"), "registro");

  if (parametro("registro")) bootstrap.Tab.getOrCreateInstance(document.getElementById("tabRegistro")).show();

  const s = await sesion();
  if (s.usuario) location.replace(destino);
});
