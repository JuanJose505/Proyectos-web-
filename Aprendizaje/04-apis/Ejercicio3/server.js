import express from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { db } from "./db.js";
import { verificarToken, soloAdmin } from "./middlewares.js";

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

function datosInvalidos(nombre, precio, stock) {
  return (
    typeof nombre !== "string" ||
    nombre.trim() === "" ||
    typeof precio !== "number" ||
    precio < 0 ||
    typeof stock !== "number" ||
    stock < 0
  );
}

const ERROR_BD = { error: "Error en la base de datos" };

// ---------- AUTENTICACIÓN ----------

// POST /registro -> guarda bcrypt.hash. 201 ok, 409 repetido, 400 datos malos
app.post("/registro", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (
      typeof email !== "string" ||
      !email.includes("@") ||
      typeof password !== "string" ||
      password.length < 6
    ) {
      return res.status(400).json({
        error: "Email válido y contraseña de al menos 6 caracteres"
      });
    }

    const hash = await bcrypt.hash(password, 10);

    // El rol NO se toma del body: todo registro nuevo es "usuario"
    const [resultado] = await db.query(
      "INSERT INTO usuarios (email, password) VALUES (?, ?)",
      [email.trim().toLowerCase(), hash]
    );

    res.status(201).json({
      id: resultado.insertId,
      email: email.trim().toLowerCase(),
      rol: "usuario"
    });
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ error: "El email ya está registrado" });
    }
    res.status(500).json(ERROR_BD);
  }
});

// POST /login -> compara y devuelve { token }
app.post("/login", async (req, res) => {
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
    const coincide = usuario
      ? await bcrypt.compare(password, usuario.password)
      : false;

    if (!coincide) {
      return res.status(401).json({ error: "Credenciales incorrectas" });
    }

    const token = jwt.sign(
      { id: usuario.id, email: usuario.email, rol: usuario.rol },
      process.env.JWT_SECRET,
      { expiresIn: "1h" }
    );

    res.status(200).json({ token });
  } catch (error) {
    res.status(500).json(ERROR_BD);
  }
});

// ---------- PRODUCTOS ----------

// GET /productos (público)
app.get("/productos", async (req, res) => {
  try {
    const { max } = req.query;

    if (max === undefined) {
      const [filas] = await db.query("SELECT * FROM productos");
      return res.status(200).json(filas);
    }

    const precioMaximo = Number(max);

    if (Number.isNaN(precioMaximo) || precioMaximo < 0) {
      return res.status(400).json({
        error: "El parámetro max debe ser un número mayor o igual a cero"
      });
    }

    const [filas] = await db.query(
      "SELECT * FROM productos WHERE precio <= ?",
      [precioMaximo]
    );

    res.status(200).json(filas);
  } catch (error) {
    res.status(500).json(ERROR_BD);
  }
});

// GET /productos/:id (público)
app.get("/productos/:id", async (req, res) => {
  try {
    const [filas] = await db.query(
      "SELECT * FROM productos WHERE id = ?",
      [req.params.id]
    );

    if (filas.length === 0) {
      return res.status(404).json({ error: "Producto no encontrado" });
    }

    res.status(200).json(filas[0]);
  } catch (error) {
    res.status(500).json(ERROR_BD);
  }
});

// POST /productos (requiere token)
app.post("/productos", verificarToken, async (req, res) => {
  try {
    const { nombre, precio, stock = 0 } = req.body;

    if (datosInvalidos(nombre, precio, stock)) {
      return res.status(400).json({
        error: "Nombre, precio o stock no son válidos"
      });
    }

    const [resultado] = await db.query(
      "INSERT INTO productos (nombre, precio, stock) VALUES (?, ?, ?)",
      [nombre.trim(), precio, stock]
    );

    res.status(201).json({
      id: resultado.insertId,
      nombre: nombre.trim(),
      precio,
      stock
    });
  } catch (error) {
    res.status(500).json(ERROR_BD);
  }
});

// PUT /productos/:id (requiere token)
app.put("/productos/:id", verificarToken, async (req, res) => {
  try {
    const { nombre, precio, stock } = req.body;

    if (datosInvalidos(nombre, precio, stock)) {
      return res.status(400).json({
        error: "PUT requiere nombre, precio y stock válidos"
      });
    }

    const [resultado] = await db.query(
      "UPDATE productos SET nombre = ?, precio = ?, stock = ? WHERE id = ?",
      [nombre.trim(), precio, stock, req.params.id]
    );

    if (resultado.affectedRows === 0) {
      return res.status(404).json({ error: "Producto no encontrado" });
    }

    res.status(200).json({
      id: Number(req.params.id),
      nombre: nombre.trim(),
      precio,
      stock
    });
  } catch (error) {
    res.status(500).json(ERROR_BD);
  }
});

// PATCH /productos/:id (requiere token)
app.patch("/productos/:id", verificarToken, async (req, res) => {
  try {
    const camposPermitidos = ["nombre", "precio", "stock"];
    const camposRecibidos = Object.keys(req.body);

    if (
      camposRecibidos.length === 0 ||
      camposRecibidos.some((campo) => !camposPermitidos.includes(campo))
    ) {
      return res.status(400).json({
        error: "Envía al menos un campo válido: nombre, precio o stock"
      });
    }

    const [filas] = await db.query(
      "SELECT * FROM productos WHERE id = ?",
      [req.params.id]
    );

    if (filas.length === 0) {
      return res.status(404).json({ error: "Producto no encontrado" });
    }

    const actual = filas[0];
    const nombre = req.body.nombre ?? actual.nombre;
    const precio = req.body.precio ?? actual.precio;
    const stock = req.body.stock ?? actual.stock;

    if (datosInvalidos(nombre, precio, stock)) {
      return res.status(400).json({
        error: "Los datos enviados no son válidos"
      });
    }

    await db.query(
      "UPDATE productos SET nombre = ?, precio = ?, stock = ? WHERE id = ?",
      [nombre.trim(), precio, stock, req.params.id]
    );

    res.status(200).json({
      id: actual.id,
      nombre: nombre.trim(),
      precio,
      stock
    });
  } catch (error) {
    res.status(500).json(ERROR_BD);
  }
});

// DELETE /productos/:id (token + admin)
app.delete("/productos/:id", verificarToken, soloAdmin, async (req, res) => {
  try {
    const [resultado] = await db.query(
      "DELETE FROM productos WHERE id = ?",
      [req.params.id]
    );

    if (resultado.affectedRows === 0) {
      return res.status(404).json({ error: "Producto no encontrado" });
    }

    res.status(204).end();
  } catch (error) {
    res.status(500).json(ERROR_BD);
  }
});

app.listen(PORT, (error) => {
  if (error) {
    console.error(`No se pudo iniciar en el puerto ${PORT}:`, error.message);
    process.exit(1);
  }
  console.log(`Servidor listo en http://localhost:${PORT}`);
});