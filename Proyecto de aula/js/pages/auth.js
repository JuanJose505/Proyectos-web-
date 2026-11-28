const formularioLogin = document.getElementById("formulario-login");
const formularioRegistro = document.getElementById("formulario-registro");

function escribirErroresAuth(formulario, errores) {
  let hayErrores = false;
  formulario.querySelectorAll("[data-error-campo]").forEach((elemento) => {
    elemento.textContent = errores?.[elemento.dataset.errorCampo] ?? "";
    hayErrores ||= Boolean(elemento.textContent);
  });
  return hayErrores;
}

function configurarFormularioAuth(formulario, enviar) {
  const boton = formulario.querySelector("button[type=submit]");
  const mensaje = formulario.querySelector("[data-error-general]");

  formulario.addEventListener("submit", async (evento) => {
    evento.preventDefault();
    boton.disabled = true;
    mensaje.textContent = "";
    escribirErroresAuth(formulario);
    try {
      await enviar(Object.fromEntries(new FormData(formulario)));
    } catch (error) {
      if (!escribirErroresAuth(formulario, error.errores)) mensaje.textContent = error.message;
    } finally {
      boton.disabled = false;
    }
  });
}

configurarFormularioAuth(formularioLogin, async (datos) => {
  const { token } = await authService.login(datos);
  guardarToken(token);
  try {
    const sesion = await authService.sesion();
    window.location.replace(sesion.rol === "admin" ? "/app.html" : "/catalogo.html");
  } catch (error) {
    borrarToken();
    throw error;
  }
});

configurarFormularioAuth(formularioRegistro, async (datos) => {
  const usuario = await authService.registrar(datos);
  formularioRegistro.reset();
  formularioLogin.elements.email.value = usuario.email;
  document.getElementById("estado-registro").textContent = "Cuenta creada. Ya puedes iniciar sesión.";
  formularioLogin.elements.password.focus();
});
