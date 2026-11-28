// RESPONSABILIDAD: lo propio de la pantalla de Inventario.
// Solo muestra los productos guardados (no registra nada) y tiene buscador.

const listadoInventario = document.getElementById("listado");
const buscadorInventario = document.getElementById("buscador");
const mensajeVacioInventario = document.getElementById("mensaje-vacio");

let productosInventario = []; // copia de los productos que hay en la base de datos

function crearFilaInventario(producto) {
  const fila = crearElemento("div", "fila");
  fila.append(
    crearMiniaturaProducto(producto),
    crearInfoFila(producto.nombre, producto.categoria),
    crearEtiquetaStock(producto.unidades, "en stock")
  );
  return fila;
}

// Pinta desde la copia, sin pedir nada al servidor (así el buscador no hace una petición por tecla)
function pintarInventario() {
  const productos = filtrarRegistros(productosInventario, buscadorInventario.value, ["nombre", "categoria"]);
  vaciarElemento(listadoInventario);
  productos.forEach(function (producto) {
    listadoInventario.appendChild(crearFilaInventario(producto));
  });
  mostrarSi(mensajeVacioInventario, productos.length === 0);
}

async function cargarInventario() {
  try {
    productosInventario = await productosService.listar();
  } catch (error) {
    mostrarAviso(error.message);
    return;
  }
  pintarInventario();
}

buscadorInventario.addEventListener("input", pintarInventario);
sesionPanel.then((sesion) => { if (sesion) return cargarInventario(); });