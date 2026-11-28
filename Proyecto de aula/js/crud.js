// RESPONSABILIDAD: el flujo de una pantalla con listado, formulario, editar y eliminar.
// Es genérico: no sabe si trabaja con productos, clientes u órdenes.
// Cada pantalla le entrega una "configuración" con lo que cambia entre ellas.
// Los datos ya no están en localStorage: se piden al servidor con api.js.
//
// Configuración que recibe:
//   clave, camposBusqueda, textos, crearFila, leerFormulario, llenarFormulario, validar
//   (opcionales) convertir, prepararNuevo, filtroAdicional, alPintar

function iniciarCrud(config) {
  const vistaListado = document.getElementById("vista-listado");
  const vistaFormulario = document.getElementById("vista-formulario");
  const listado = document.getElementById("listado");
  const mensajeVacio = document.getElementById("mensaje-vacio");
  const buscador = document.getElementById("buscador");
  const formulario = document.getElementById("formulario");
  const modal = document.getElementById("modal");

  let registros = []; // copia de lo que hay en la base de datos (se llena en cargarRegistros)
  let idEditando = null; // null = el formulario está registrando uno nuevo
  let idAEliminar = null;

  // ----- Datos -----
  // Los ids de MySQL son números, pero dataset.id (del HTML) siempre es texto.
  // Por eso se comparan como texto.
  function buscarEnCopia(id) {
    return registros.find(function (registro) {
      return String(registro.id) === id;
    });
  }

  // Pide la lista al servidor y la pinta. Es la ÚNICA función que consulta la lista.
  async function cargarRegistros() {
    try {
      registros = await listar(config.clave);
    } catch (error) {
      mostrarAviso(error.message);
      return;
    }
    pintarListado();
  }

  // ----- Listado -----
  function obtenerRegistrosVisibles(todos) {
    const buscados = filtrarRegistros(todos, buscador.value, config.camposBusqueda);
    return config.filtroAdicional ? buscados.filter(config.filtroAdicional) : buscados;
  }

  // Pinta desde la copia, sin pedir nada al servidor (así el buscador no hace una petición por tecla)
  function pintarListado() {
    const visibles = obtenerRegistrosVisibles(registros);
    vaciarElemento(listado);
    visibles.forEach(function (registro) {
      listado.appendChild(config.crearFila(registro));
    });
    mostrarSi(mensajeVacio, visibles.length === 0);
    if (config.alPintar) {
      config.alPintar(registros);
    }
  }

  // ----- Cambiar entre el listado y el formulario -----
  function mostrarListado() {
    mostrarSi(vistaFormulario, false);
    mostrarSi(vistaListado, true);
    window.scrollTo(0, 0);
  }

  function mostrarFormulario(titulo) {
    document.getElementById("titulo-formulario").textContent = titulo;
    limpiarErrores();
    mostrarSi(vistaListado, false);
    mostrarSi(vistaFormulario, true);
    window.scrollTo(0, 0);
  }

  function abrirFormularioNuevo() {
    idEditando = null;
    formulario.reset();
    mostrarFormulario(config.textos.nuevo);
  }

  function abrirFormularioEdicion(id) {
    idEditando = id;
    formulario.reset();
    config.llenarFormulario(buscarEnCopia(id));
    mostrarFormulario(config.textos.editar);
  }

  // ----- Guardar -----
  async function guardarRegistro(datos) {
    try {
      if (idEditando === null) {
        await crear(config.clave, config.prepararNuevo ? config.prepararNuevo(datos) : datos);
        mostrarAviso(config.textos.registrado);
      } else {
        await actualizar(config.clave, idEditando, datos);
        mostrarAviso(config.textos.actualizado);
      }
    } catch (error) {
      // Aquí caen los errores del servidor (por ejemplo, "Ya existe un cliente con ese correo")
      mostrarAviso(error.message);
      return; // nos quedamos en el formulario para que pueda corregir
    }
    await cargarRegistros();
    mostrarListado();
  }

  function manejarEnvioDelFormulario(evento) {
    evento.preventDefault(); // para que la página no se recargue
    const datos = config.leerFormulario();
    const errores = config.validar(datos);
    limpiarErrores();
    mostrarErrores(errores);
    if (Object.keys(errores).length === 0) {
      guardarRegistro(config.convertir ? config.convertir(datos) : datos);
    }
  }

  // ----- Eliminar -----
  function pedirConfirmacion(id) {
    idAEliminar = id;
    const registro = buscarEnCopia(id);
    document.getElementById("modal-texto").textContent = config.textos.confirmarEliminar(registro);
    mostrarSi(modal, true);
  }

  async function confirmarEliminacion() {
    mostrarSi(modal, false);
    try {
      await borrar(config.clave, idAEliminar);
      mostrarAviso(config.textos.eliminado);
    } catch (error) {
      // Por ejemplo: "No se puede eliminar: el cliente tiene órdenes"
      mostrarAviso(error.message);
      return;
    }
    await cargarRegistros();
  }

  // ----- Clic en una fila: ¿fue en editar o en eliminar? -----
  function manejarClicEnListado(evento) {
    const fila = evento.target.closest("[data-id]");
    if (fila === null) {
      return;
    }
    if (evento.target.closest(".boton-editar")) {
      abrirFormularioEdicion(fila.dataset.id);
    } else if (evento.target.closest(".boton-eliminar")) {
      pedirConfirmacion(fila.dataset.id);
    }
  }

  // ----- Conectar los eventos -----
  document.getElementById("boton-nuevo").addEventListener("click", abrirFormularioNuevo);
  document.getElementById("boton-cancelar").addEventListener("click", mostrarListado);
  document.getElementById("modal-cancelar").addEventListener("click", function () { mostrarSi(modal, false); });
  document.getElementById("modal-aceptar").addEventListener("click", confirmarEliminacion);
  formulario.addEventListener("submit", manejarEnvioDelFormulario);
  listado.addEventListener("click", manejarClicEnListado);
  buscador.addEventListener("input", pintarListado); // filtra mientras se escribe

  cargarRegistros();
  return { pintarListado: pintarListado };
}