// RESPONSABILIDAD: hablar con el servidor (la API). Reemplaza a almacenamiento.js.
// No sabe nada de la pantalla ni de las reglas de validación.
// Todas estas funciones son async: devuelven una "promesa", por eso se usan con await.

// Función base: hace la petición y deja listos los errores para mostrarlos
async function pedir(ruta, opciones = {}) {
  let respuesta;
  try {
    respuesta = await fetch("/api/" + ruta, {
      headers: { "Content-Type": "application/json" },
      ...opciones,
    });
  } catch (error) {
    // fetch solo falla así cuando no hay conexión con el servidor
    throw new Error("No se pudo conectar con el servidor. ¿Está corriendo npm start?");
  }

  if (respuesta.status === 204) {
    return null; // DELETE responde sin cuerpo
  }

  let datos;
  try {
    datos = await respuesta.json();
  } catch (error) {
    throw new Error("Respuesta inesperada del servidor.");
  }

  if (!respuesta.ok) {
    // el servidor manda { error: "mensaje" } en los 400, 404, 409, 500...
    throw new Error(datos.error || "Error del servidor.");
  }
  return datos;
}

// "recurso" es productos, clientes u ordenes
function listar(recurso) {
  return pedir(recurso);
}

function crear(recurso, datos) {
  return pedir(recurso, { method: "POST", body: JSON.stringify(datos) });
}

function actualizar(recurso, id, datos) {
  return pedir(recurso + "/" + id, { method: "PUT", body: JSON.stringify(datos) });
}

function borrar(recurso, id) {
  return pedir(recurso + "/" + id, { method: "DELETE" });
}