// Mide la carga de una página de Estrato con Chrome sin ventana (CDP): bytes, tareas largas y tiempos.
// Con la web servida desde la raíz del repositorio en 127.0.0.1:$PUERTO (por defecto 8765):
//   node herramientas/medir.mjs '/index.html#/3d' --cpu 4 [--visitas 2] [--salida medida.json]
// --cpu 4 frena la CPU 4 veces (aprox. un móvil medio). --visitas 2 repite la visita con la caché llena.
// --red lenta frena la red como un móvil con 4G regular (150 ms de latencia, 1,6 Mbit/s de bajada, 750 kbit/s de subida);
// para eso sirve la web con herramientas/servir.mjs, que comprime como GitHub Pages.
// Si el servidor no comprime (python -m http.server), el resumen estima el peso de los ficheros propios con gzip.
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const args = process.argv.slice(2);
const opcion = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const ruta = args.find(a => a.startsWith('/'));
if (!ruta) { console.error("Uso: node herramientas/medir.mjs '/index.html#/3d' [--cpu 4] [--red lenta] [--visitas 2] [--salida f.json]"); process.exit(2); }
const cpu = Number(opcion('--cpu', '1')), visitas = Number(opcion('--visitas', '1')), salida = opcion('--salida', null);
const redLenta = opcion('--red', null) === 'lenta';
const PUERTO = process.env.PUERTO ?? '8765', PUERTO_CDP = Number(process.env.PUERTO_CDP ?? 9223);
const RAIZ = new URL('../../', import.meta.url);
const url = `http://127.0.0.1:${PUERTO}${ruta}`;
const espera = ms => new Promise(r => setTimeout(r, ms));

const perfil = mkdtempSync(join(tmpdir(), 'estrato-medir-'));
const chrome = spawn('google-chrome', ['--headless=new', '--accept-lang=es', `--remote-debugging-port=${PUERTO_CDP}`, `--user-data-dir=${perfil}`,
 '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-first-run', '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });
let objetivo;
for (let i = 0; i < 75 && !objetivo; i++) {
 await espera(200);
 try { objetivo = (await (await fetch(`http://127.0.0.1:${PUERTO_CDP}/json/list`)).json()).find(t => t.type === 'page'); } catch { /* arrancando */ }
}
if (!objetivo) { chrome.kill(); throw new Error(`Chrome no abrió el puerto ${PUERTO_CDP}`); }

const ws = new WebSocket(objetivo.webSocketDebuggerUrl);
await new Promise(r => ws.addEventListener('open', r, { once: true }));
let id = 0;
const pendientes = new Map(), peticiones = new Map();
ws.addEventListener('message', e => {
 const m = JSON.parse(e.data);
 if (m.id && pendientes.has(m.id)) { pendientes.get(m.id)(m); pendientes.delete(m.id); return; }
 const p = m.params && peticiones.get(m.params.requestId);
 if (m.method === 'Network.requestWillBeSent') peticiones.set(m.params.requestId, { url: m.params.request.url, bytes: 0, cache: false });
 else if (p && m.method === 'Network.responseReceived') {
  p.cache ||= m.params.response.fromDiskCache || m.params.response.fromMemoryCache;
  p.comprimido = /gzip|br/.test(Object.entries(m.params.response.headers ?? {}).find(([k]) => k.toLowerCase() === 'content-encoding')?.[1] ?? '');
 }
 else if (p && m.method === 'Network.requestServedFromCache') p.cache = true;
 else if (p && m.method === 'Network.loadingFinished') p.bytes = m.params.encodedDataLength;
});
const cdp = (method, params = {}) => new Promise(r => { const i = ++id; pendientes.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const evaluar = async expr => (await cdp('Runtime.evaluate', { expression: expr, returnByValue: true })).result?.result?.value;

await cdp('Network.enable');
await cdp('Page.enable');
await cdp('Runtime.enable');
await cdp('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await cdp('Emulation.setCPUThrottlingRate', { rate: cpu });
if (redLenta) await cdp('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 });
await cdp('Page.addScriptToEvaluateOnNewDocument', { source: `
 window.__tareas = []; window.__lista = null;
 new PerformanceObserver(l => { for (const e of l.getEntries()) window.__tareas.push([Math.round(e.startTime), Math.round(e.duration)]); }).observe({ type: 'longtask', buffered: true });
 new MutationObserver(() => {
  if (window.__lista === null && [...document.querySelectorAll('button, .pega-app section:not(.pega-status)')].some(b => /Bajar a la calle|Vista aérea/.test(b.textContent) || b.tagName === 'SECTION'))
   window.__lista = Math.round(performance.now());
 }).observe(document, { subtree: true, childList: true });
` });

const gzipLocal = u => {
 try { return gzipSync(readFileSync(new URL('.' + decodeURIComponent(new URL(u).pathname), RAIZ)), { level: 9 }).length; } catch { return null; }
};

async function visitar() {
 peticiones.clear();
 await cdp('Page.navigate', { url });
 const t0 = Date.now();
 while (Date.now() - t0 < 120000 && !(await evaluar('window.__lista'))) await espera(250);
 await espera(6000); // deja terminar lo diferido y, en #/3d/<id>, el vuelo y el aterrizaje
 const lista = await evaluar('window.__lista');
 const tareas = (await evaluar('window.__tareas')) ?? [];
 const fases = (await evaluar(`performance.getEntriesByType('measure').filter(m => m.name.startsWith('estrato:')).map(m => [m.name.slice(8), Math.round(m.startTime), Math.round(m.duration)])`)) ?? [];
 const red = [...peticiones.values()].filter(p => !p.url.startsWith('data:'));
 const local = red.filter(p => p.url.startsWith(`http://127.0.0.1:${PUERTO}/`) && !p.cache);
 const fuera = red.filter(p => !p.url.startsWith(`http://127.0.0.1:${PUERTO}/`) && !p.cache);
 return {
  lista,
  tareaMasLargaAntes: Math.max(0, ...tareas.filter(([t]) => lista === null || t < lista).map(([, d]) => d)),
  tareaMasLargaDespues: Math.max(0, ...tareas.filter(([t]) => lista !== null && t >= lista).map(([, d]) => d)),
  tareas,
  fases,
  kbPropiosGzip: Math.round(local.reduce((a, p) => a + (p.comprimido ? p.bytes : gzipLocal(p.url) ?? p.bytes), 0) / 1024),
  kbFuera: Math.round(fuera.reduce((a, p) => a + p.bytes, 0) / 1024),
  desdeCache: red.filter(p => p.cache).length,
  three: red.some(p => /three@/.test(p.url)),
  red: red.map(p => ({ url: p.url, bytes: p.bytes, gzip: p.comprimido ? p.bytes : p.url.includes('127.0.0.1') ? gzipLocal(p.url) : null, cache: p.cache })),
 };
}

const resultado = { ruta, cpu, red: redLenta ? 'lenta' : 'sin freno', visitas: [] };
for (let v = 0; v < visitas; v++) {
 if (v) { await cdp('Page.navigate', { url: 'about:blank' }); await espera(1000); }
 resultado.visitas.push(await visitar());
}
ws.close();
chrome.kill();
if (salida) writeFileSync(salida, JSON.stringify(resultado, null, 1));
for (const [i, v] of resultado.visitas.entries())
 console.log(`${ruta} · CPU ${cpu}×${redLenta ? ' · red lenta' : ''} · visita ${i + 1}: lista a ${v.lista ?? '—'} ms · tarea más larga ${v.tareaMasLargaAntes} ms antes y ${v.tareaMasLargaDespues} ms después · ` +
  `propios ${v.kbPropiosGzip} KB (gzip) + fuera ${v.kbFuera} KB · ${v.desdeCache} desde caché · Three.js ${v.three ? 'sí' : 'no'}`);
for (const v of resultado.visitas) if (v.fases.length) {
 const suma = new Map();
 for (const [n, , d] of v.fases) { const x = suma.get(n) ?? [0, 0, 0]; suma.set(n, [x[0] + 1, x[1] + d, Math.max(x[2], d)]); }
 console.log('  fases: ' + [...suma].map(([n, [k, d, m]]) => `${n}${k > 1 ? ` ×${k}` : ''} ${d} ms${k > 1 ? ` (máx. ${m})` : ''}`).join(' · '));
}
process.exit(0);
