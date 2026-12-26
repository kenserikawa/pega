// Regenera el import map de index.html: descarga cada módulo de esm.sh (y los que importa),
// calcula su huella SHA-384 y pone al día el sha256 del bloque en la CSP. Escribe también la precarga
// (modulepreload con integrity) de los módulos de React y los preconnect a esm.sh y al portal de datos.
// Three.js no se precarga aquí: el mapa 2D no lo usa; lo precarga la web al entrar en #/3d (src/calle/precarga.ts).
// Uso (desde source/): node herramientas/mapa-importaciones.mjs
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';

const THREE = 'https://esm.sh/three@0.188.0';
// Cada nombre apunta al módulo final (…/es2022/….mjs), no al de esm.sh que solo lo reexporta: un viaje menos.
const IMPORTACIONES = {
 'react': 'https://esm.sh/react@19.2.3/es2022/react.mjs',
 'react-dom/client': 'https://esm.sh/react-dom@19.2.3/es2022/client.mjs',
 // react-dom pide scheduler por rango; se fija a la versión exacta.
 'https://esm.sh/scheduler@^0.27.0?target=es2022': 'https://esm.sh/scheduler@0.27.0/es2022/scheduler.mjs',
 'three': `${THREE}/es2022/three.mjs`,
 'three/addons/lines/LineSegments2.js': `${THREE}/es2022/examples/jsm/lines/LineSegments2.mjs`,
 'three/addons/lines/LineSegmentsGeometry.js': `${THREE}/es2022/examples/jsm/lines/LineSegmentsGeometry.mjs`,
 'three/addons/lines/LineMaterial.js': `${THREE}/es2022/examples/jsm/lines/LineMaterial.mjs`,
};
const PRECONEXIONES = ['https://esm.sh', 'https://datos.madrid.es'];
const INDICE = new URL('../../index.html', import.meta.url);
const IMPORTA = /(?:\bfrom\s*|\bimport\s*\(?\s*)["']([^"']+)["']/g;

const huellas = new Map();
const pendientes = Object.values(IMPORTACIONES);
while (pendientes.length) {
 const url = pendientes.shift();
 if (huellas.has(url)) continue;
 const res = await fetch(url);
 if (!res.ok) throw new Error(`${res.status} al descargar ${url}`);
 const bytes = new Uint8Array(await res.arrayBuffer());
 huellas.set(url, `sha384-${createHash('sha384').update(bytes).digest('base64')}`);
 console.log(url);
 for (const [, esp] of new TextDecoder().decode(bytes).matchAll(IMPORTA)) {
  const relativo = esp.startsWith('/') || esp.startsWith('./') || esp.startsWith('../') || esp.startsWith('https://');
  if (!relativo && !IMPORTACIONES[esp]) throw new Error(`«${esp}» (en ${url}) no está en el import map`);
  const absoluto = relativo ? new URL(esp, url).href : esp;
  const destino = IMPORTACIONES[absoluto] ?? absoluto;
  if (!destino.startsWith('https://esm.sh/')) throw new Error(`importación fuera de esm.sh: ${destino}`);
  pendientes.push(destino);
 }
}

const integrity = Object.fromEntries([...huellas].sort(([a], [b]) => (a < b ? -1 : 1)));
const bloque = `\n${JSON.stringify({ imports: IMPORTACIONES, integrity }, null, 1)}\n`;
const csp = `'sha256-${createHash('sha256').update(bloque).digest('base64')}'`;
// Sin crossorigin las descargas de módulos y de datos no llevan credenciales: el preconnect tiene que ir igual.
const preconexiones = PRECONEXIONES.map(o => `<link rel="preconnect" href="${o}" crossorigin>\n`).join('');
// Después del import map: una precarga anterior haría que el navegador lo ignorase.
const precargas = Object.keys(integrity).filter(u => /\/(react|react-dom|scheduler)@/.test(u))
 .map(u => `<link rel="modulepreload" href="${u}" integrity="${integrity[u]}">\n`).join('');
const antes = await readFile(INDICE, 'utf8');
const despues = antes
 .replace(/<link rel="(?:preconnect|modulepreload)"[^>]*>\n/g, '')
 .replace(/(<script type="importmap">)[\s\S]*?(<\/script>\n)/, (_, a, b) => preconexiones + a + bloque + b + precargas)
 .replace(/'sha256-[A-Za-z0-9+/=]+'/, csp);
if (despues === antes) console.log('sin cambios');
else { await writeFile(INDICE, despues); console.log(`index.html al día: ${huellas.size} módulos, CSP ${csp}`); }
