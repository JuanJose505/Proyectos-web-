// RESPONSABILIDAD: el menú lateral (se usa en todas las páginas).

const barraLateral = document.getElementById("sidebar");
const fondoOscuro = document.getElementById("fondo");

function alternarMenu() {
  if (window.innerWidth > 860) {
    document.body.classList.toggle("menu-oculto"); // escritorio: oculta o muestra la barra
  } else {
    barraLateral.classList.toggle("abierto"); // celular: el menú se desliza encima
    fondoOscuro.classList.toggle("oculto");
  }
}

function cerrarMenuMovil() {
  barraLateral.classList.remove("abierto");
  fondoOscuro.classList.add("oculto");
}

// El número junto a "Órdenes" son las órdenes que todavía hay que atender.
// Si le pasan la lista de órdenes (como hace la pantalla de Órdenes) la usa;
// si no, la pide al servidor.
async function actualizarInsigniaOrdenes(ordenes) {
  try {
    const lista = Array.isArray(ordenes) ? ordenes : await ordenesService.listar();
    const ordenesPorAtender = lista.filter(function (orden) {
      return orden.estado === "pendiente" || orden.estado === "proceso";
    });
    document.getElementById("insignia-ordenes").textContent = ordenesPorAtender.length;
  } catch (error) {
    // Si falla, el número se queda como estaba. El error ya lo muestra la propia pantalla.
  }
}

document.getElementById("boton-menu").addEventListener("click", alternarMenu);
fondoOscuro.addEventListener("click", cerrarMenuMovil);

function pintarNombreAdministrador(sesion) {
  const nombre = sesion.nombre || sesion.email;
  document.querySelectorAll("[data-nombre-admin]").forEach((elemento) => {
    elemento.textContent = nombre;
  });
  document.querySelectorAll("[data-avatar-admin]").forEach((elemento) => {
    elemento.textContent = obtenerIniciales(nombre);
  });
}

async function cargarSesionPanel() {
  try {
    const sesion = await authService.sesion();
    if (sesion.rol === "admin") {
      pintarNombreAdministrador(sesion);
      actualizarInsigniaOrdenes();
      return sesion;
    }
    window.location.replace("/catalogo.html");
    return null;
  } catch (error) {
    // La pantalla de login permite volver a iniciar sesión.
  }
  window.location.replace("/index.html");
  return null;
}

const sesionPanel = cargarSesionPanel();
