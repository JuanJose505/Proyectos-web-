import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { db } from "./db.js";
import { verificarToken, soloAdmin } from "./middlewares.js";

const app = express();
const PORT = process.env.PORT || 3000;
const ERROR_BD = { error: "Error en la base de datos" };

// Sin secreto no se pueden firmar tokens: mejor avisar al arrancar que fallar en el login
if (!process.env.JWT_SECRET) {
  console.error("Falta JWT_SECRET en el archivo .env");
  process.exit(1);
}

// Carpeta raíz del proyecto (donde están los .html)
const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

// limit alto porque la imagen viaja como texto base64
app.use(express.json({ limit: "5mb" }));

// Si una petición llega sin body, req.body queda como objeto vacío (evita errores al desestructurar)
app.use((req, res, next) => {
  req.body ??= {};
  next();
});

// No servir el código del servidor ni las dependencias como archivos públicos
app.use(["/servidor", "/node_modules"], (req, res) => res.status(404).end());

// Sirve tus páginas: http://localhost:3000/productos.html
app.use(express.static(raiz));

// ==================== AUTENTICACIÓN ====================

function limpiarNombreUsuario(nombre) {
  return typeof nombre === "string" ? nombre.trim().replace(/\s+/g, " ") : "";
}

// Los administradores pueden crear cuentas y elegir su rol.
app.post("/api/registro", verificarToken, soloAdmin, async (req, res) => {
  try {
    const { email, password, nombre, rol = "usuario" } = req.body;
    const correo = typeof email === "string" ? email.trim().toLowerCase() : "";
    const nombreLimpio = limpiarNombreUsuario(nombre);

    if (correo.length > 100 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) {
      return res.status(400).json({ error: "Ingresa un correo válido de hasta 100 caracteres" });
    }
    if (typeof password !== "string" || password.length < 6 || Buffer.byteLength(password, "utf8") > 72) {
      return res.status(400).json({ error: "La contraseña debe tener al menos 6 caracteres y un máximo de 72 bytes" });
    }
    if (rol !== "usuario" && rol !== "admin") {
      return res.status(400).json({ error: "El rol debe ser usuario o admin" });
    }
    if (nombre !== undefined && (!nombreLimpio || nombreLimpio.length > 100)) {
      return res.status(400).json({ error: "Ingresa un nombre de hasta 100 caracteres" });
    }

    const hash = await bcrypt.hash(password, 10);
    const nombreGuardado = nombreLimpio || null;
    const [resultado] = await db.query(
      "INSERT INTO usuarios (nombre, email, password, rol) VALUES (?, ?, ?, ?)",
      [nombreGuardado, correo, hash, rol]
    );
    res.status(201).json({ id: resultado.insertId, nombre: nombreGuardado, email: correo, rol });
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ error: "El email ya está registrado" });
    }
    console.error(error);
    res.status(500).json(ERROR_BD);
  }
});

// POST /api/login -> compara y devuelve { token }
app.post("/api/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (typeof email !== "string" || typeof password !== "string") {
      return res.status(400).json({ error: "Email y contraseña requeridos" });
    }

    const [filas] = await db.query(
      "SELECT * FROM usuarios WHERE email = ?",
      [email.trim().toLowerCase()]
    );

    // Mismo mensaje si no existe o si la clave es mala (no revelar cuál)
    const usuario = filas[0];
    const coincide = usuario ? await bcrypt.compare(password, usuario.password) : false;

    if (!coincide) {
      return res.status(401).json({ error: "Credenciales incorrectas" });
    }

    // El rol viaja dentro del token: si cambias el rol en la base, hay que volver a hacer login
    const token = jwt.sign(
      { id: usuario.id, email: usuario.email, rol: usuario.rol },
      process.env.JWT_SECRET,
      { expiresIn: "1h" }
    );

    res.cookie("sesion", token, 
    {
      httpOnly: true,
      sameSite: "strict",
      secure: req.secure,
      maxAge: 60 * 60 * 1000,
      path: "/",
    });

    res.status(200).json({ token });
  } catch (error) {
    console.error(error);
    res.status(500).json(ERROR_BD);
  }
});

app.get("/api/sesion", verificarToken, async (req, res) => {
  try {
    const { id, email, rol } = req.usuario;
    const [filas] = await db.query("SELECT nombre FROM usuarios WHERE id = ?", [id]);
    if (!filas[0]) {
      return res.status(401).json({ error: "La cuenta de esta sesión ya no existe" });
    }
    res.set("Cache-Control", "no-store");
    res.json({ id, email, rol, nombre: filas[0].nombre });
  } catch (error) {
    console.error(error);
    res.status(500).json(ERROR_BD);
  }
});

app.patch("/api/sesion", verificarToken, soloAdmin, async (req, res) => {
  const nombre = limpiarNombreUsuario(req.body.nombre);
  if (!nombre || nombre.length > 100) {
    return res.status(400).json({ error: "Ingresa un nombre de hasta 100 caracteres" });
  }

  try {
    const { id, email, rol } = req.usuario;
    const [resultado] = await db.query("UPDATE usuarios SET nombre = ? WHERE id = ?", [nombre, id]);
    if (resultado.affectedRows === 0) {
      return res.status(401).json({ error: "La cuenta de esta sesión ya no existe" });
    }
    res.json({ id, email, rol, nombre });
  } catch (error) {
    console.error(error);
    res.status(500).json(ERROR_BD);
  }
});

// GET /api/usuarios -> lista de usuarios (token + admin). Nunca devuelve la contraseña.
app.get("/api/usuarios", verificarToken, soloAdmin, async (req, res) => {
  try {
    const [filas] = await db.query("SELECT id, nombre, email, rol FROM usuarios ORDER BY id");
    res.status(200).json(filas);
  } catch (error) {
    console.error(error);
    res.status(500).json(ERROR_BD);
  }
});

// ==================== PRODUCTOS ====================
// GET público. Crear y editar piden token. Eliminar pide token + admin.

function productoInvalido({ nombre, categoria, precio, unidades }) {
  return (
    typeof nombre !== "string" || nombre.trim() === "" ||
    typeof categoria !== "string" || categoria.trim() === "" ||
    typeof precio !== "number" || precio < 0 ||
    typeof unidades !== "number" || unidades < 0
  );
}

app.get("/api/productos", async (req, res) => {
  try {
    const [filas] = await db.query("SELECT * FROM productos ORDER BY id DESC");
    res.status(200).json(filas);
  } catch (error) {
    console.error(error);
    res.status(500).json(ERROR_BD);
  }
});

app.get("/api/productos/:id", async (req, res) => {
  try {
    const [filas] = await db.query("SELECT * FROM productos WHERE id = ?", [req.params.id]);
    if (filas.length === 0) {
      return res.status(404).json({ error: "Producto no encontrado" });
    }
    res.status(200).json(filas[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json(ERROR_BD);
  }
});

app.post("/api/productos", verificarToken, soloAdmin, async (req, res) => {
  try {
    if (productoInvalido(req.body)) {
      return res.status(400).json({ error: "Datos de producto no válidos" });
    }
    const { nombre, categoria, precio, unidades, imagen = "" } = req.body;

    const [resultado] = await db.query(
      "INSERT INTO productos (nombre, categoria, precio, unidades, imagen) VALUES (?, ?, ?, ?, ?)",
      [nombre.trim(), categoria.trim(), precio, unidades, imagen]
    );
    res.status(201).json({
      id: resultado.insertId,
      nombre: nombre.trim(),
      categoria: categoria.trim(),
      precio,
      unidades,
      imagen,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json(ERROR_BD);
  }
});

app.put("/api/productos/:id", verificarToken, soloAdmin, async (req, res) => {
  try {
    if (productoInvalido(req.body)) {
      return res.status(400).json({ error: "Datos de producto no válidos" });
    }
    const { nombre, categoria, precio, unidades, imagen = "" } = req.body;

    const [resultado] = await db.query(
      "UPDATE productos SET nombre = ?, categoria = ?, precio = ?, unidades = ?, imagen = ? WHERE id = ?",
      [nombre.trim(), categoria.trim(), precio, unidades, imagen, req.params.id]
    );
    if (resultado.affectedRows === 0) {
      return res.status(404).json({ error: "Producto no encontrado" });
    }
    res.status(200).json({
      id: Number(req.params.id),
      nombre: nombre.trim(),
      categoria: categoria.trim(),
      precio,
      unidades,
      imagen,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json(ERROR_BD);
  }
});

app.patch("/api/productos/:id", verificarToken, soloAdmin, async (req, res) => {
  try {
    // El id viene en la URL, así que se ignora si llega en el body
    const { id, ...cambios } = req.body;

    const permitidos = ["nombre", "categoria", "precio", "unidades", "imagen"];
    const recibidos = Object.keys(cambios);

    if (recibidos.length === 0 || recibidos.some((campo) => !permitidos.includes(campo))) {
      return res.status(400).json({
        error: "Envía al menos un campo válido: nombre, categoria, precio, unidades o imagen",
      });
    }

    const [filas] = await db.query("SELECT * FROM productos WHERE id = ?", [req.params.id]);
    if (filas.length === 0) {
      return res.status(404).json({ error: "Producto no encontrado" });
    }

    // Lo que no mandes se queda como estaba
    const producto = { ...filas[0], ...cambios };

    if (productoInvalido(producto)) {
      return res.status(400).json({ error: "Los datos enviados no son válidos" });
    }

    await db.query(
      "UPDATE productos SET nombre = ?, categoria = ?, precio = ?, unidades = ?, imagen = ? WHERE id = ?",
      [
        producto.nombre.trim(),
        producto.categoria.trim(),
        producto.precio,
        producto.unidades,
        producto.imagen,
        req.params.id,
      ]
    );
    res.status(200).json({ ...producto, id: Number(req.params.id) });
  } catch (error) {
    console.error(error);
    res.status(500).json(ERROR_BD);
  }
});

app.delete("/api/productos/:id", verificarToken, soloAdmin, async (req, res) => {
  try {
    const [resultado] = await db.query("DELETE FROM productos WHERE id = ?", [req.params.id]);
    if (resultado.affectedRows === 0) {
      return res.status(404).json({ error: "Producto no encontrado" });
    }
    res.status(204).end();
  } catch (error) {
    // La llave foránea impide borrar un producto que ya tiene órdenes
    if (error.code === "ER_ROW_IS_REFERENCED_2") {
      return res.status(409).json({ error: "No se puede eliminar: el producto tiene órdenes" });
    }
    console.error(error);
    res.status(500).json(ERROR_BD);
  }
});

// ==================== CLIENTES ====================
// Datos personales: todas las rutas piden token. Eliminar pide además ser admin.
app.use("/api/clientes", verificarToken, soloAdmin);

function clienteInvalido({ nombre, correo, telefono }) {
  return (
    typeof nombre !== "string" || nombre.trim() === "" ||
    typeof correo !== "string" || !correo.includes("@") ||
    typeof telefono !== "string" || telefono.trim() === ""
  );
}

app.get("/api/clientes", async (req, res) => {
  try {
    const [filas] = await db.query("SELECT * FROM clientes ORDER BY id DESC");
    res.status(200).json(filas);
  } catch (error) {
    console.error(error);
    res.status(500).json(ERROR_BD);
  }
});

app.get("/api/clientes/:id", async (req, res) => {
  try {
    const [filas] = await db.query("SELECT * FROM clientes WHERE id = ?", [req.params.id]);
    if (filas.length === 0) {
      return res.status(404).json({ error: "Cliente no encontrado" });
    }
    res.status(200).json(filas[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json(ERROR_BD);
  }
});

app.post("/api/clientes", async (req, res) => {
  try {
    if (clienteInvalido(req.body)) {
      return res.status(400).json({ error: "Datos de cliente no válidos" });
    }
    const nombre = req.body.nombre.trim();
    const correo = req.body.correo.trim().toLowerCase();
    const telefono = req.body.telefono.trim();

    const [resultado] = await db.query(
      "INSERT INTO clientes (nombre, correo, telefono) VALUES (?, ?, ?)",
      [nombre, correo, telefono]
    );
    res.status(201).json({ id: resultado.insertId, nombre, correo, telefono });
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ error: "Ya existe un cliente con ese correo" });
    }
    console.error(error);
    res.status(500).json(ERROR_BD);
  }
});

app.put("/api/clientes/:id", async (req, res) => {
  try {
    if (clienteInvalido(req.body)) {
      return res.status(400).json({ error: "Datos de cliente no válidos" });
    }
    const nombre = req.body.nombre.trim();
    const correo = req.body.correo.trim().toLowerCase();
    const telefono = req.body.telefono.trim();

    const [resultado] = await db.query(
      "UPDATE clientes SET nombre = ?, correo = ?, telefono = ? WHERE id = ?",
      [nombre, correo, telefono, req.params.id]
    );
    if (resultado.affectedRows === 0) {
      return res.status(404).json({ error: "Cliente no encontrado" });
    }
    res.status(200).json({ id: Number(req.params.id), nombre, correo, telefono });
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ error: "Ya existe un cliente con ese correo" });
    }
    console.error(error);
    res.status(500).json(ERROR_BD);
  }
});

app.delete("/api/clientes/:id", soloAdmin, async (req, res) => {
  try {
    const [resultado] = await db.query("DELETE FROM clientes WHERE id = ?", [req.params.id]);
    if (resultado.affectedRows === 0) {
      return res.status(404).json({ error: "Cliente no encontrado" });
    }
    res.status(204).end();
  } catch (error) {
    if (error.code === "ER_ROW_IS_REFERENCED_2") {
      return res.status(409).json({ error: "No se puede eliminar: el cliente tiene órdenes" });
    }
    console.error(error);
    res.status(500).json(ERROR_BD);
  }
});

// ==================== ÓRDENES ====================
// Todas las rutas piden token. Eliminar pide además ser admin.
app.use("/api/ordenes", verificarToken, soloAdmin);

const ESTADOS = ["pendiente", "proceso", "entregada", "cancelada"];

// El JOIN trae los nombres para que la pantalla muestre lo mismo que antes
const SELECT_ORDENES = `
  SELECT o.id, o.codigo, o.cliente_id, o.producto_id,
         c.nombre AS cliente, p.nombre AS producto,
         o.fecha, o.total, o.estado
  FROM ordenes o
  JOIN clientes c ON c.id = o.cliente_id
  JOIN productos p ON p.id = o.producto_id`;

function ordenInvalida({ cliente_id, producto_id, fecha, total, estado }) {
  return (
    !Number.isInteger(cliente_id) ||
    !Number.isInteger(producto_id) ||
    typeof fecha !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(fecha) ||
    typeof total !== "number" || total < 0 ||
    !ESTADOS.includes(estado)
  );
}

// "#ORD-7829" -> la siguiente es "#ORD-7830"
async function generarCodigoOrden() {
  const [filas] = await db.query(
    "SELECT MAX(CAST(SUBSTRING(codigo, 6) AS UNSIGNED)) AS mayor FROM ordenes"
  );
  return "#ORD-" + ((filas[0].mayor ?? 7000) + 1);
}

app.get("/api/ordenes", async (req, res) => {
  try {
    const [filas] = await db.query(SELECT_ORDENES + " ORDER BY o.id DESC");
    res.status(200).json(filas);
  } catch (error) {
    console.error(error);
    res.status(500).json(ERROR_BD);
  }
});

app.get("/api/ordenes/:id", async (req, res) => {
  try {
    const [filas] = await db.query(SELECT_ORDENES + " WHERE o.id = ?", [req.params.id]);
    if (filas.length === 0) {
      return res.status(404).json({ error: "Orden no encontrada" });
    }
    res.status(200).json(filas[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json(ERROR_BD);
  }
});

app.post("/api/ordenes", async (req, res) => {
  try {
    if (ordenInvalida(req.body)) {
      return res.status(400).json({ error: "Datos de orden no válidos" });
    }
    const { cliente_id, producto_id, fecha, total, estado } = req.body;
    const codigo = await generarCodigoOrden();

    const [resultado] = await db.query(
      "INSERT INTO ordenes (codigo, cliente_id, producto_id, fecha, total, estado) VALUES (?, ?, ?, ?, ?, ?)",
      [codigo, cliente_id, producto_id, fecha, total, estado]
    );
    const [filas] = await db.query(SELECT_ORDENES + " WHERE o.id = ?", [resultado.insertId]);
    res.status(201).json(filas[0]);
  } catch (error) {
    if (error.code === "ER_NO_REFERENCED_ROW_2") {
      return res.status(400).json({ error: "El cliente o el producto no existe" });
    }
    console.error(error);
    res.status(500).json(ERROR_BD);
  }
});

app.put("/api/ordenes/:id", async (req, res) => {
  try {
    if (ordenInvalida(req.body)) {
      return res.status(400).json({ error: "Datos de orden no válidos" });
    }
    const { cliente_id, producto_id, fecha, total, estado } = req.body;

    const [resultado] = await db.query(
      "UPDATE ordenes SET cliente_id = ?, producto_id = ?, fecha = ?, total = ?, estado = ? WHERE id = ?",
      [cliente_id, producto_id, fecha, total, estado, req.params.id]
    );
    if (resultado.affectedRows === 0) {
      return res.status(404).json({ error: "Orden no encontrada" });
    }
    const [filas] = await db.query(SELECT_ORDENES + " WHERE o.id = ?", [req.params.id]);
    res.status(200).json(filas[0]);
  } catch (error) {
    if (error.code === "ER_NO_REFERENCED_ROW_2") {
      return res.status(400).json({ error: "El cliente o el producto no existe" });
    }
    console.error(error);
    res.status(500).json(ERROR_BD);
  }
});

app.delete("/api/ordenes/:id", soloAdmin, async (req, res) => {
  try {
    const [resultado] = await db.query("DELETE FROM ordenes WHERE id = ?", [req.params.id]);
    if (resultado.affectedRows === 0) {
      return res.status(404).json({ error: "Orden no encontrada" });
    }
    res.status(204).end();
  } catch (error) {
    console.error(error);
    res.status(500).json(ERROR_BD);
  }
});

// ==================== MANEJO DE ERRORES ====================

// Cualquier ruta /api que no exista responde en JSON (así un "Cannot PATCH" ya no confunde)
app.use("/api", (req, res) => {
  res.status(404).json({ error: `No existe la ruta ${req.method} ${req.originalUrl}` });
});

// JSON mal escrito o body demasiado grande
app.use((error, req, res, next) => {
  if (error.type === "entity.parse.failed") {
    return res.status(400).json({ error: "El JSON enviado está mal formado" });
  }
  if (error.type === "entity.too.large") {
    return res.status(413).json({ error: "El cuerpo de la petición es demasiado grande" });
  }
  console.error(error);
  res.status(500).json(ERROR_BD);
});

app.listen(PORT, (error) => {
  if (error) {
    console.error(`No se pudo iniciar en el puerto ${PORT}:`, error.message);
    process.exit(1);
  }
  console.log(`Servidor listo en http://localhost:${PORT}`);
});