const authService = {
  login: (datos) => solicitar("login", { method: "POST", datos, protegida: false }),
  registrar: (datos) => solicitar("registro", { method: "POST", datos, protegida: false }),
  sesion: () => solicitar("sesion"),
  actualizarPerfil: (nombre) => solicitar("sesion", { method: "PATCH", datos: { nombre } }),
  listarUsuarios: () => solicitar("usuarios"),
  crearUsuario: (datos) => solicitar("usuarios", { method: "POST", datos }),
};
