// Sirve la web como GitHub Pages (gzip, caché de 10 minutos y ETag), para medir con la red frenada.
// Uso (desde source/): node herramientas/servir.mjs [carpeta, por defecto la raíz del repositorio] [puerto, 8765] [--sin-cache]
// Con --sin-cache el navegador pregunta siempre si hay versión nueva: para jugar en local mientras se cambia el código.
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const raiz = resolve(process.argv[2] ?? fileURLToPath(new URL('../../', import.meta.url)));
const puerto = Number(process.argv[3] ?? 8765);
const CACHE = process.argv.includes('--sin-cache') ? 'no-cache' : 'max-age=600';
const TIPOS = {
 '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
 '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json',
};
createServer(async (req, res) => {
 let ruta = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname);
 if (ruta.endsWith('/')) ruta += 'index.html';
 const fichero = resolve(raiz, '.' + ruta);
 if (!fichero.startsWith(raiz + sep)) { res.writeHead(403).end(); return; }
 let datos;
 try { datos = await readFile(fichero); } catch { res.writeHead(404).end(); return; }
 const tipo = TIPOS[extname(fichero)] ?? 'application/octet-stream';
 const etag = `"${createHash('sha1').update(datos).digest('hex').slice(0, 16)}"`;
 const cabeceras = { 'Content-Type': tipo, 'Cache-Control': CACHE, ETag: etag, 'Access-Control-Allow-Origin': '*', Vary: 'Accept-Encoding' };
 if (req.headers['if-none-match'] === etag) { res.writeHead(304, cabeceras).end(); return; }
 if (/\bgzip\b/.test(req.headers['accept-encoding'] ?? '') && /text|json|svg/.test(tipo)) { datos = gzipSync(datos); cabeceras['Content-Encoding'] = 'gzip'; }
 res.writeHead(200, { ...cabeceras, 'Content-Length': datos.length }).end(datos);
}).listen(puerto, '127.0.0.1', () => console.log(`Sirviendo ${raiz} en http://127.0.0.1:${puerto}/`));
