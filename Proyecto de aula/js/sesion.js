const CLAVE_TOKEN = "tecnomovil.jwt";

function guardarToken(token) {
  localStorage.setItem(CLAVE_TOKEN, token);
}

function obtenerToken() {
  return localStorage.getItem(CLAVE_TOKEN);
}

function borrarToken() {
  localStorage.removeItem(CLAVE_TOKEN);
}

document.querySelectorAll("[data-cerrar-sesion]").forEach((boton) => {
  boton.addEventListener("click", () => {
    borrarToken();
    window.location.replace("/index.html");
  });
});
