const productosService = {
  ...servicioCrud("productos", true),
  actualizarExistencias: (id, unidades) => solicitar("productos/" + id, { method: "PATCH", datos: { unidades } }),
};
