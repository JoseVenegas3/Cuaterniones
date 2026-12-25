// Servidor estático mínimo para desarrollo: npm run servir
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = fileURLToPath(new URL('../web', import.meta.url));
const tipos = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2',
};
const puerto = Number(process.env.PORT ?? 8137);
createServer(async (pet, res) => {
  try {
    let ruta = decodeURIComponent(new URL(pet.url, 'http://x').pathname);
    if (ruta.endsWith('/')) ruta += 'index.html';
    const archivo = normalize(join(raiz, ruta));
    if (!archivo.startsWith(raiz + sep)) throw new Error('fuera de la raíz');
    const datos = await readFile(archivo);
    res.writeHead(200, { 'content-type': tipos[extname(archivo)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(datos);
  } catch {
    res.writeHead(404).end('No encontrado');
  }
}).listen(puerto, '127.0.0.1', () => console.log(`http://localhost:${puerto}`));
