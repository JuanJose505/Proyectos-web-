import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { db } from "./db.js";

const app = express();
const PORT = process.env.PORT || 3000;
const ERROR_BD = { error: "Error en la base de datos" };

// Carpeta raíz del proyecto (donde están los .html)
const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

// limit alto porque la imagen viaja como texto base64
app.use(express.json({ limit: "5mb" }));
app.use(express.static(raiz));

function productoInvalido({ nombre, categoria, precio, unidades }) {
  return (
    typeof nombre !== "string" || nombre.trim() === "" ||
    typeof categoria !== "string" || categoria.trim() === "" ||
    typeof precio !== "number" || precio < 0 ||
    typeof unidades !== "number" || unidades < 0
  );
}

// ---------- PRODUCTOS ----------
app.get("/api/productos", async (req, res) => {
  try {
    const [filas] = await db.query("SELECT * FROM productos ORDER BY id DESC");
    res.status(200).json(filas);
  } catch (error) {
    console.error(error);
    res.status(500).json(ERROR_BD);
  }
});

app.post("/api/productos", async (req, res) => {
  try {
    const { nombre, categoria, precio, unidades, imagen = "" } = req.body;
    if (productoInvalido(req.body)) {
      return res.status(400).json({ error: "Datos de producto no válidos" });
    }
    const [resultado] = await db.query(
      "INSERT INTO productos (nombre, categoria, precio, unidades, imagen) VALUES (?, ?, ?, ?, ?)",
      [nombre.trim(), categoria.trim(), precio, unidades, imagen]
    );
    res.status(201).json({ id: resultado.insertId, nombre: nombre.trim(), categoria: categoria.trim(), precio, unidades, imagen });
  } catch (error) {
    res.status(500).json(ERROR_BD);
  }
});

app.put("/api/productos/:id", async (req, res) => {
  try {
    const { nombre, categoria, precio, unidades, imagen = "" } = req.body;
    if (productoInvalido(req.body)) {
      return res.status(400).json({ error: "Datos de producto no válidos" });
    }
    const [resultado] = await db.query(
      "UPDATE productos SET nombre = ?, categoria = ?, precio = ?, unidades = ?, imagen = ? WHERE id = ?",
      [nombre.trim(), categoria.trim(), precio, unidades, imagen, req.params.id]
    );
    if (resultado.affectedRows === 0) {
      return res.status(404).json({ error: "Producto no encontrado" });
    }
    res.status(200).json({ id: Number(req.params.id), nombre: nombre.trim(), categoria: categoria.trim(), precio, unidades, imagen });
  } catch (error) {
    res.status(500).json(ERROR_BD);
  }
});

app.delete("/api/productos/:id", async (req, res) => {
  try {
    const [resultado] = await db.query("DELETE FROM productos WHERE id = ?", [req.params.id]);
    if (resultado.affectedRows === 0) {
      return res.status(404).json({ error: "Producto no encontrado" });
    }
    res.status(204).end();
  } catch (error) {
    // La FK impide borrar un producto que ya tiene órdenes
    if (error.code === "ER_ROW_IS_REFERENCED_2") {
      return res.status(409).json({ error: "No se puede eliminar: el producto tiene órdenes" });
    }
    res.status(500).json(ERROR_BD);
  }
});

app.listen(PORT, () => {
  console.log(`Servidor listo en http://localhost:${PORT}`);
});


app.patch("/api/productos/:id", async (req, res) => {
  try {
    // El id viene en la URL, así que se ignora si llega en el body
    const { id, ...cambios } = req.body;

    const permitidos = ["nombre", "categoria", "precio", "unidades", "imagen"];
    const recibidos = Object.keys(cambios);

    if (recibidos.length === 0 || recibidos.some((c) => !permitidos.includes(c))) {
      return res.status(400).json({
        error: "Envía al menos un campo válido: nombre, categoria, precio, unidades o imagen"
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
      [producto.nombre.trim(), producto.categoria.trim(), producto.precio, producto.unidades, producto.imagen, req.params.id]
    );

    res.status(200).json({ ...producto, id: Number(req.params.id) });
  } catch (error) {
    console.error(error);
    res.status(500).json(ERROR_BD);
  }
});