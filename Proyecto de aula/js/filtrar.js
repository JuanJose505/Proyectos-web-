function filtrarRegistros(registros, texto, campos) {
  const busqueda = texto.trim().toLowerCase();
  if (busqueda === "") {
    return registros;
  }
  return registros.filter(function (registro) {
    return campos.some(function (campo) {
      return String(registro[campo]).toLowerCase().includes(busqueda);
    });
  });
}
