async function solicitar(ruta, { method = "GET", datos, protegida = true } = {}) {
  const headers = {};
  if (datos !== undefined) headers["Content-Type"] = "application/json";
  const token = protegida ? obtenerToken() : null;
  if (token) headers.Authorization = "Bearer " + token;

  let respuesta;
  try {
    respuesta = await fetch(API_URL + "/" + ruta, {
      method,
      headers,
      body: datos === undefined ? undefined : JSON.stringify(datos),
    });
  } catch {
    throw new Error("No se pudo conectar con la API.");
  }

  if (respuesta.status === 204) return null;
  const cuerpo = await respuesta.json().catch(() => ({}));
  if (!respuesta.ok) {
    if (respuesta.status === 401 && token && obtenerToken() === token) borrarToken();
    const error = new Error(cuerpo.error || "La API no pudo completar la petición.");
    error.status = respuesta.status;
    error.errores = cuerpo.errores;
    throw error;
  }
  return cuerpo;
}

function servicioCrud(recurso, lecturaPublica = false) {
  return {
    listar: () => solicitar(recurso, { protegida: !lecturaPublica }),
    obtener: (id) => solicitar(recurso + "/" + id, { protegida: !lecturaPublica }),
    crear: (datos) => solicitar(recurso, { method: "POST", datos }),
    actualizar: (id, datos) => solicitar(recurso + "/" + id, { method: "PUT", datos }),
    borrar: (id) => solicitar(recurso + "/" + id, { method: "DELETE" }),
  };
}
