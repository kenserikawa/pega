// Regenera el import map de index.html: descarga cada módulo de esm.sh (y los que importa),
// calcula su huella SHA-384 y pone al día el sha256 del bloque en la CSP.
// Uso (desde source/): node herramientas/mapa-importaciones.mjs
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';

const THREE = 'https://esm.sh/three@0.188.0';
const IMPORTACIONES = {
 'react': 'https://esm.sh/react@19.2.3?target=es2022',
 'react-dom/client': 'https://esm.sh/react-dom@19.2.3/client?target=es2022',
 // react-dom pide scheduler por rango; se fija a la versión exacta.
 'https://esm.sh/scheduler@^0.27.0?target=es2022': 'https://esm.sh/scheduler@0.27.0/es2022/scheduler.mjs',
 'three': `${THREE}?target=es2022`,
 'three/addons/lines/LineSegments2.js': `${THREE}/examples/jsm/lines/LineSegments2.js?target=es2022`,
 'three/addons/lines/LineSegmentsGeometry.js': `${THREE}/examples/jsm/lines/LineSegmentsGeometry.js?target=es2022`,
 'three/addons/lines/LineMaterial.js': `${THREE}/examples/jsm/lines/LineMaterial.js?target=es2022`,
 'three/addons/utils/BufferGeometryUtils.js': `${THREE}/examples/jsm/utils/BufferGeometryUtils.js?target=es2022`,
};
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
const antes = await readFile(INDICE, 'utf8');
const despues = antes
 .replace(/(<script type="importmap">)[\s\S]*?(<\/script>)/, (_, a, b) => a + bloque + b)
 .replace(/'sha256-[A-Za-z0-9+/=]+'/, csp);
if (despues === antes) console.log('sin cambios');
else { await writeFile(INDICE, despues); console.log(`index.html al día: ${huellas.size} módulos, CSP ${csp}`); }
