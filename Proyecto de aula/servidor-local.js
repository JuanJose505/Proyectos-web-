import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const raiz = fileURLToPath(new URL(".", import.meta.url));
const tipos = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
};

const servidor = createServer(async (req, res) => {
  if (req.method !== "GET" && req.method !== "HEAD") {
    return res.writeHead(405, { Allow: "GET, HEAD" }).end();
  }

  try {
    const url = new URL(req.url, "http://localhost");
    const ruta = decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname);
    if (!/^\/(?:[\w-]+\.html|(?:css|js|img)\/[\w./-]+)$/.test(ruta)) {
      return res.writeHead(404).end();
    }
    const archivo = path.resolve(raiz, "." + ruta);
    const relativa = path.relative(raiz, archivo);
    const tipo = tipos[path.extname(archivo)];
    if (!tipo || relativa.startsWith("..") || path.isAbsolute(relativa)) {
      return res.writeHead(404).end();
    }
    const estado = await stat(archivo);
    if (!estado.isFile()) return res.writeHead(404).end();
    res.writeHead(200, { "Content-Type": tipo, "X-Content-Type-Options": "nosniff" });
    if (req.method === "HEAD") return res.end();
    createReadStream(archivo).on("error", () => res.destroy()).pipe(res);
  } catch {
    res.writeHead(404).end();
  }
});

const puerto = Number(process.env.FRONTEND_PORT ?? 5500);
servidor.listen(puerto, "127.0.0.1", () => {
  console.log("TecnoMovil en http://127.0.0.1:" + servidor.address().port);
});
