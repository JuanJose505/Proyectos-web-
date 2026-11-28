const formularioLogin = document.getElementById("formulario-login");
const botonLogin = document.getElementById("boton-login");
const errorLogin = document.getElementById("error-login");

formularioLogin.addEventListener("submit", async (evento) => {
  evento.preventDefault();
  errorLogin.textContent = "";
  botonLogin.disabled = true;

  try {
    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;

    await pedir("login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });

    const sesion = await pedir("sesion");

    window.location.replace(sesion.rol === "admin" ? "/productos.html" : "/catalogo.html");
  } catch (error) {
    errorLogin.textContent = error.message;
  } finally {
    botonLogin.disabled = false;
  }
});