// RESPONSABILIDAD: lo propio de la pantalla de Órdenes.

const ESTADOS_ORDEN = {
  entregada: { texto: "Entregada", color: "verde" },
  proceso: { texto: "En proceso", color: "lila" },
  pendiente: { texto: "Pendiente", color: "naranja" },
  cancelada: { texto: "Cancelada", color: "rojo" }
};

const filtroEstado = document.getElementById("filtro-estado");

// ----- Listado -----
function crearCeldaCliente(nombreCliente) {
  const contenedor = crearElemento("span", "persona");
  contenedor.append(crearAvatar(nombreCliente), crearElemento("span", "", nombreCliente));
  return crearCelda(contenedor);
}

// El servidor ya trae "cliente" y "producto" como nombres (gracias al JOIN)
function crearFilaOrden(orden) {
  const estado = ESTADOS_ORDEN[orden.estado];
  const fila = crearElemento("tr");
  fila.dataset.id = orden.id;
  fila.append(
    crearCelda(orden.codigo),
    crearCeldaCliente(orden.cliente),
    crearCelda(orden.producto),
    crearCelda(formatearFecha(orden.fecha)),
    crearCelda(formatearPrecio(orden.total)),
    crearCelda(crearEtiqueta(estado.texto, estado.color)),
    crearCelda(crearBotonesDeFila())
  );
  fila.firstChild.classList.add("id-orden");
  fila.lastChild.classList.add("derecha");
  return fila;
}

function pasaFiltroDeEstado(orden) {
  return filtroEstado.value === "todas" || orden.estado === filtroEstado.value;
}

// ----- Formulario -----
// Aquí "cliente" y "producto" guardan el ID que trae el select (así los valida validarOrden)
function leerFormularioOrden() {
  return {
    cliente: valorDe("cliente"),
    producto: valorDe("producto"),
    fecha: valorDe("fecha"),
    total: valorDe("total"),
    estado: valorDe("estado")
  };
}

// La base de datos guarda ids, no nombres. El código (#ORD-xxxx) lo genera el servidor.
function convertirOrden(datos) {
  return {
    cliente_id: Number(datos.cliente),
    producto_id: Number(datos.producto),
    fecha: datos.fecha,
    total: Number(datos.total),
    estado: datos.estado
  };
}

function llenarFormularioOrden(orden) {
  escribirValor("cliente", orden.cliente_id);
  escribirValor("producto", orden.producto_id);
  escribirValor("fecha", orden.fecha);
  escribirValor("total", orden.total);
  escribirValor("estado", orden.estado);
}

// Los clientes y productos que se pueden elegir vienen de la base de datos.
// Cada opción muestra el nombre, pero su valor es el id.
async function llenarOpcionesDelFormulario() {
  try {
    const [clientes, productos] = await Promise.all([clientesService.listar(), productosService.listar()]);
    llenarOpciones("cliente", clientes.map(function (cliente) {
      return { valor: cliente.id, texto: cliente.nombre };
    }));
    llenarOpciones("producto", productos.map(function (producto) {
      return { valor: producto.id, texto: producto.nombre };
    }));
  } catch (error) {
    mostrarAviso(error.message);
  }
}

sesionPanel.then((sesion) => { if (sesion) return llenarOpcionesDelFormulario(); });

const pantallaOrdenes = iniciarCrud({
  servicio: ordenesService,
  camposApi: { cliente_id: "cliente", producto_id: "producto" },
  camposBusqueda: ["codigo", "cliente", "producto"],
  textos: {
    nuevo: "Registrar orden",
    editar: "Editar orden",
    registrado: "Orden registrada correctamente.",
    actualizado: "Cambios guardados correctamente.",
    eliminado: "Orden eliminada.",
    confirmarEliminar: function (orden) { return "¿Seguro que quieres eliminar la orden " + orden.codigo + "?"; }
  },
  crearFila: crearFilaOrden,
  leerFormulario: leerFormularioOrden,
  llenarFormulario: llenarFormularioOrden,
  validar: validarOrden,
  convertir: convertirOrden,
  filtroAdicional: pasaFiltroDeEstado,
  alPintar: actualizarInsigniaOrdenes
});

filtroEstado.addEventListener("change", pantallaOrdenes.pintarListado);