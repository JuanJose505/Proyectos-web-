const listadoCatalogo = document.getElementById("productos-catalogo");
const estadoCatalogo = document.getElementById("estado-catalogo");
const dialogoCompra = document.getElementById("dialogo-compra");

function crearTarjetaCatalogo(producto) {
  const tarjeta = crearElemento("article", "tarjeta producto-catalogo");
  const foto = crearMiniaturaProducto(producto);
  foto.classList.add("foto-catalogo");
  const imagen = foto.querySelector("img");

  if (imagen) {
    imagen.loading = "lazy";
    imagen.addEventListener("error", () => {
      foto.textContent = "Sin imagen";
    }, { once: true });
  } else if (!foto.textContent) {
    foto.textContent = "Sin imagen";
  }

  const disponible = producto.unidades > 0;
  const detalles = crearElemento("div", "detalles-catalogo");
  const boton = crearElemento("button", "boton boton-morado", "Comprar");
  boton.type = "button";
  boton.setAttribute("aria-label", "Comprar " + producto.nombre);
  boton.addEventListener("click", () => dialogoCompra.showModal());

  detalles.append(
    crearElemento("p", "gris", producto.categoria),
    crearElemento("h2", "", producto.nombre),
    crearElemento("p", "precio-catalogo", formatearPrecio(producto.precio) + " USD"),
    crearEtiqueta(disponible ? "Disponible" : "Agotado", disponible ? "verde" : "rojo"),
    boton
  );

  tarjeta.append(foto, detalles);
  return tarjeta;
}

async function cargarCatalogo() {
  let sesion;
  try {
    sesion = await authService.sesion();
  } catch (error) {
    window.location.replace("/index.html");
    return;
  }

  if (sesion.rol !== "usuario") {
    window.location.replace("/app.html");
    return;
  }

  try {
    const productos = await productosService.listar();
    listadoCatalogo.replaceChildren(...productos.map(crearTarjetaCatalogo));
    estadoCatalogo.hidden = productos.length > 0;
    if (productos.length === 0) {
      estadoCatalogo.textContent = "Aún no hay artículos en el catálogo.";
    }
  } catch (error) {
    estadoCatalogo.textContent = "No pudimos cargar los productos. " + error.message;
  }
}

cargarCatalogo();
