const formularioUsuario = document.getElementById("formulario-usuario");
const formularioPerfil = document.getElementById("formulario-perfil");
const listadoUsuarios = document.getElementById("listado-usuarios");

async function cargarUsuarios() {
  const errorListado = document.getElementById("error-listado-usuarios");
  errorListado.textContent = "";

  try {
    const usuarios = await authService.listarUsuarios();
    const filas = usuarios.map((usuario) => {
      const nombre = usuario.nombre || usuario.email;
      const esAdmin = usuario.rol === "admin";
      const fila = crearElemento("div", "fila");
      fila.append(
        crearAvatar(nombre),
        crearInfoFila(nombre, usuario.nombre ? usuario.email : ""),
        crearEtiqueta(esAdmin ? "Administrador" : "Cliente", esAdmin ? "lila" : "verde")
      );
      return fila;
    });
    listadoUsuarios.replaceChildren(...filas);
  } catch (error) {
    errorListado.textContent = error.message;
  }
}

async function procesarFormularioUsuario(evento, errorId, estadoId, equivalencias, guardar) {
  evento.preventDefault();
  const boton = evento.currentTarget.querySelector('button[type="submit"]');
  const errorFormulario = document.getElementById(errorId);
  const estado = document.getElementById(estadoId);
  boton.disabled = true;
  errorFormulario.textContent = "";
  estado.textContent = "";
  evento.currentTarget.querySelectorAll(".error").forEach((elemento) => { elemento.textContent = ""; });

  try {
    estado.textContent = await guardar();
    await cargarUsuarios();
  } catch (error) {
    if (!mostrarErrores(error.errores, equivalencias)) errorFormulario.textContent = error.message;
  } finally {
    boton.disabled = false;
  }
}

formularioUsuario.addEventListener("submit", (evento) => {
  return procesarFormularioUsuario(evento, "error-usuario", "estado-usuario", { nombre: "nombre-usuario", email: "correo-usuario", password: "clave-usuario", rol: "rol-usuario" }, async () => {
    const cuenta = await authService.crearUsuario({
      nombre: valorDe("nombre-usuario"),
      email: valorDe("correo-usuario"),
      password: document.getElementById("clave-usuario").value,
      rol: valorDe("rol-usuario"),
    });
    formularioUsuario.reset();
    return "Cuenta creada para " + cuenta.nombre + ".";
  });
});

formularioPerfil.addEventListener("submit", (evento) => {
  return procesarFormularioUsuario(evento, "error-perfil", "estado-perfil", { nombre: "nombre-perfil" }, async () => {
    const sesion = await authService.actualizarPerfil(valorDe("nombre-perfil"));
    pintarNombreAdministrador(sesion);
    escribirValor("nombre-perfil", sesion.nombre);
    return "Nombre actualizado.";
  });
});

sesionPanel.then((sesion) => {
  if (!sesion) return;
  escribirValor("nombre-perfil", sesion.nombre ?? "");
  document.getElementById("contenido-usuarios").hidden = false;
  return cargarUsuarios();
});
