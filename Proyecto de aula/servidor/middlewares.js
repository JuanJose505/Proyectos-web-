import jwt from "jsonwebtoken";

// Revisa la firma y que el token no haya vencido
export function verificarToken(req, res, next) {
  const header = req.headers.authorization ?? "";
const [tipo, tokenBearer] = header.split(" ");

const cookieSesion = (req.headers.cookie ?? "")
  .split(";")
  .map((cookie) => cookie.trim())
  .find((cookie) => cookie.startsWith("sesion="));

const token = tipo === "Bearer"
  ? tokenBearer
  : cookieSesion?.slice("sesion=".length);

if (!token) {
  return res.status(401).json({ error: "Falta el token" });
}

  try {
    req.usuario = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch (error) {
    res.status(401).json({ error: "Token inválido o vencido" });
  }
}

// Debe ir DESPUÉS de verificarToken (usa req.usuario)
export function soloAdmin(req, res, next) {
  if (req.usuario?.rol !== "admin") {
    return res.status(403).json({ error: "Solo administradores" });
  }
  next();
}