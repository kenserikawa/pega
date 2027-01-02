// Mide el rendimiento al jugar, siempre igual: mismas escenas, misma semilla, mismas poses. Chrome sin ventana y con la GPU de verdad.
// Desde source/:
//   node herramientas/rendimiento.mjs [--movil] [--escenas parado,corriendo] [--segundos 5] [--salida f.json] [--perfil] [--fotos carpeta]
//   node herramientas/rendimiento.mjs --raiz /otra/copia/del/repositorio       (para comparar versiones)
//   node herramientas/rendimiento.mjs --memoria 300                            (la memoria durante esos segundos jugando)
//   node herramientas/rendimiento.mjs --consulta f.js [--normal]               (ejecuta f.js en la calle ancha, o en la normal, y escribe lo que devuelva)
//   node herramientas/rendimiento.mjs --pose 66.1,230.1,1.0472                   (dónde se mide y hacia dónde se mira, en vez de en los sitios de siempre)
//   node herramientas/rendimiento.mjs --parametros 'multitud=1'                 (los de la dirección; antes de medir espera a que las pintadas estén preparadas)
//   node herramientas/rendimiento.mjs --escenas vida --segundos 20             (lo que cuesta la «Vida de calle», encendida y apagada cada medio segundo en la misma partida)
//   node herramientas/rendimiento.mjs --semilla 7                              (otro reparto de gente y coches: para comparar versiones, varias)
// --movil: 390 × 844 a 2x y la CPU frenada 4 veces (la GPU no se puede frenar: es la de este ordenador).
// --software: con la GPU emulada; los tiempos de GPU y los fps no valen.
// Compila la copia que se le diga dejando la escena a mano en globalThis.estrato: la web publicada no lleva nada de esto.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const args = process.argv.slice(2);
const opcion = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; }, hay = n => args.includes(n);
const AQUI = fileURLToPath(new URL('../../', import.meta.url));
const RAIZ = resolve(opcion('--raiz', AQUI)), MOVIL = hay('--movil'), SEGUNDOS = Number(opcion('--segundos', '5')), MEMORIA = Number(opcion('--memoria', '0')), PARAMETROS = opcion('--parametros', '');
const SEMILLA = String(Number(opcion('--semilla', '12345'))); // otra reparte a la gente y los coches de otra manera
const PUERTO = Number(process.env.PUERTO ?? 8830), PUERTO_CDP = Number(process.env.PUERTO_CDP ?? 9330);
const TODAS = ['portada', 'bajada', 'parado', 'andando', 'corriendo', 'gentio', 'persecucion', 'pintar', 'respawn', 'lleno'];
const ESCENAS = MEMORIA ? ['memoria'] : hay('--consulta') ? ['consulta'] : opcion('--escenas', TODAS.join(',')).split(',');
/** Alberto Aguilera (ancha, con tráfico y gente) y San Bernardo con Luna (una calle normal). */
const POSE = opcion('--pose', '').split(',').map(Number), pose = d => (POSE.length === 3 ? { p: POSE.slice(0, 2), rumbo: POSE[2] } : d);
const ANCHA = pose({ p: [-11.5, -519.83], rumbo: -1.7148 }), NORMAL = pose({ p: [66.1, 230.1], rumbo: 1.0472 });
const espera = ms => new Promise(r => setTimeout(r, ms));
const dir = mkdtempSync(join(tmpdir(), 'estrato-rendimiento-'));

// ---------- la web, compilada para medir ----------

await build({
 entryPoints: [join(RAIZ, 'source/src/main.tsx')], bundle: true, minify: false, format: 'esm', splitting: true, outdir: join(dir, 'assets'),
 entryNames: 'estrato', chunkNames: 'estrato-[name]-[hash]', define: { 'process.env.NODE_ENV': '"production"', 'process.env.SERVIDOR': '""', 'process.env.SUPABASE_URL': '""', 'process.env.SUPABASE_CLAVE': '""' }, target: 'chrome120', logLevel: 'error',
 nodePaths: [join(AQUI, 'source/node_modules')],
 plugins: [{ name: 'a-mano', setup(b) {
  b.onLoad({ filter: /[\\/]calle[\\/]escena\.ts$/ }, a => {
   const antes = readFileSync(a.path, 'utf8'), codigo = antes.replace(/(constructor\(private lienzo[^\n]*\{)/, '$1 (globalThis as any).estrato = this; (globalThis as any).THREE = THREE;');
   if (codigo === antes) throw new Error('No encuentro el constructor de Escena');
   return { contents: codigo, loader: 'ts' };
  });
 } }],
});
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml' };
const servidor = createServer((req, res) => {
 const ruta = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/\/$/, '/index.html');
 for (const base of [dir, RAIZ]) {
  const f = resolve(base, '.' + ruta);
  if (!f.startsWith(base + sep) || !existsSync(f)) continue;
  res.writeHead(200, { 'Content-Type': TIPOS[extname(f)] ?? 'application/octet-stream', 'Cache-Control': 'max-age=600' }).end(readFileSync(f));
  return;
 }
 res.writeHead(404).end();
});
await new Promise((r, no) => servidor.once('error', no).listen(PUERTO, '127.0.0.1', r));

// ---------- 50 graffitis y 50 pósters, cerca de donde se mide ----------

async function lleno() {
 const de = f => import(pathToFileURL(join(AQUI, 'source', f)).href);
 const { expandirZona } = await de('datos/lib/compacto.ts'), { tramos } = await de('src/calle/pared.ts'), { terrenoDe } = await de('src/calle/terreno.ts');
 const z = expandirZona(JSON.parse(readFileSync(join(AQUI, 'assets/zonas/malasana.json'), 'utf8'))), t = terrenoDe(z), piezas = [], posters = [], fecha = '2026-12-28T00:00:00.000Z';
 const lejos = q => Math.hypot(q[0] - ANCHA.p[0], q[1] - ANCHA.p[1]);
 const cerca = z.edificios.filter(e => lejos(e.planta[0]) < 140).sort((a, b) => lejos(a.planta[0]) - lejos(b.planta[0]));
 for (const e of cerca) for (const x of tramos(e, t)) {
  if (x.largo < 5) continue;
  if (piezas.length < 50) piezas.push({ id: `g${piezas.length}`, edificio: x.edificio, tramo: x.indice, s: x.largo - 1.3, y: 1.25, fecha,
   trazos: Array.from({ length: 24 }, (_, k) => ({ color: ['#e0245e', '#1a3fd6', '#2fa84f'][k % 3], grosor: [20, 50, 110][k % 3], puntos: Array.from({ length: 24 }, (_, i) => Math.round(i % 2 ? Math.sin(i + k) * 500 : -800 + i * 70)) })) });
  if (posters.length < 50) posters.push({ id: `p${posters.length}`, firma: `f${posters.length % 5}`, edificio: x.edificio, tramo: x.indice, s: 1, y: 1.5, giro: 0.02, fecha });
 }
 const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
 return { graffiti: { version: 1, piezas }, pegado: { version: 1, actual: 'f0', firmas: Object.fromEntries([0, 1, 2, 3, 4].map(k => [`f${k}`, png])), posters } };
}
const LLENO = ESCENAS.includes('lleno') || ESCENAS.includes('memoria') ? await lleno() : null;

// ---------- dentro de la página ----------

function enPagina() {
 let s = 12345; // el mismo azar siempre
 Math.random = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
 const M = window.__m = { largas: [], cuadros: null, sistemas: null, gpu: true };
 new PerformanceObserver(l => { for (const e of l.getEntries()) M.largas.push([e.startTime, e.duration]); }).observe({ type: 'longtask', buffered: true });
 const SISTEMAS = ['avanzarCalle', 'avanzarTrafico', 'avanzarGente', 'avanzarPatrulla', 'avanzarAtropello', 'avanzarReaparicion', 'ponerReflejos', 'actualizarVisibles', 'mirarCaida', 'trabajarFondo'];
 M.preparar = () => {
  const e = window.estrato, r = e.renderer, gl = r.getContext(), ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'), dbg = gl.getExtension('WEBGL_debug_renderer_info');
  M.tarjeta = gl.getParameter(dbg ? dbg.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
  let actual = null;
  const cola = [], sumar = (n, ms) => { if (actual) actual.js[n] = (actual.js[n] ?? 0) + ms; };
  const medir = (o, n, nombre = n) => { const f = o?.[n]; if (typeof f !== 'function') return; o[n] = function (...a) { const t = performance.now(); try { return f.apply(this, a); } finally { sumar(nombre, performance.now() - t); } }; };
  for (const n of SISTEMAS) medir(e, n);
  medir(e.contornos, 'render', 'dibujar');
  // El tiempo de GPU, por pasada: el reloj no se puede anidar, así que la sombra corta el de la pasada en que va.
  let abierta = null;
  const abrir = n => { if (!ext || !actual || !M.gpu) return; const q = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, q); abierta = { q, n, c: actual }; }, cerrar = () => { if (abierta) { gl.endQuery(ext.TIME_ELAPSED_EXT); cola.push(abierta); abierta = null; } };
  const dibuja = r.render.bind(r), sombra = r.shadowMap.render.bind(r.shadowMap);
  r.render = (x, c) => {
   const n = x === e.contornos.plano ? 'composicion' : x.overrideMaterial ? 'normales' : 'color', d0 = r.info.render.calls, t0 = r.info.render.triangles;
   abrir(n); dibuja(x, c); cerrar();
   if (actual) { actual.dibujos[n] = (actual.dibujos[n] ?? 0) + r.info.render.calls - d0; actual.triangulos[n] = (actual.triangulos[n] ?? 0) + r.info.render.triangles - t0; }
  };
  r.shadowMap.render = (...a) => {
   const n = abierta?.n, d0 = r.info.render.calls, t0 = r.info.render.triangles, si = r.shadowMap.needsUpdate && a[0].length > 0;
   if (si) { cerrar(); abrir('sombra'); }
   sombra(...a);
   if (si) { cerrar(); abrir(n); if (actual) { actual.dibujos.sombra = r.info.render.calls - d0; actual.triangulos.sombra = r.info.render.triangles - t0; } }
  };
  const recoger = () => { while (cola.length && gl.getQueryParameter(cola[0].q, gl.QUERY_RESULT_AVAILABLE)) { const { q, n, c } = cola.shift(); c.gpu[n] = (c.gpu[n] ?? 0) + gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; gl.deleteQuery(q); } };
  const f = e.fotograma;
  e.fotograma = ahora => {
   recoger();
   const t = performance.now();
   actual = M.cuadros ? { ahora, ms: 0, js: {}, gpu: {}, dibujos: {}, triangulos: {} } : null;
   if (actual) M.cuadros.push(actual);
   f(ahora);
   if (actual) actual.ms = performance.now() - t;
   actual = null;
  };
 };
 M.empezar = () => { M.largas.length = 0; M.t0 = performance.now(); M.antes = new Set(M.programas()); M.cuadros = []; };
 M.acabar = () => { const c = M.cuadros, t1 = performance.now(); M.cuadros = null; return { cuadros: c, largas: M.largas.filter(([t, d]) => t + d > M.t0 && t < t1), segundos: (t1 - M.t0) / 1000, memoria: M.memoria(), nuevos: M.programas().filter(p => !M.antes.has(p)) }; };
 M.memoria = () => { const i = window.estrato.renderer.info; return { monton: performance.memory?.usedJSHeapSize ?? 0, geometrias: i.memory.geometries, texturas: i.memory.textures, programas: i.programs?.length ?? 0 }; };
 /** Un trabajo siempre igual, en ms: si sale más lento que en otra medida, el ordenador iba frenado (calor, otros programas). */
 M.patron = () => { const t = performance.now(); let x = 0; for (let i = 0; i < 3e6; i++) x += Math.sqrt(i) * Math.sin(i); return x ? performance.now() - t : 0; };
 M.programas = () => (window.estrato.renderer.info.programs ?? []).map(p => `${p.name || p.type || '?'}#${p.id}`);
 /** Adelanta el tráfico y la gente lo que se diga, para que ya estén todos. */
 M.poblar = s => {
  const e = window.estrato, p = e.jugador?.p ?? e.calleActual.p;
  if (e.conTrafico !== false && typeof e.prepararTrafico === 'function') for (let k = 0; k < 5000 && !e.trafico; k++) e.prepararTrafico();
  for (let k = 0; k < s * 10; k++) { e.trafico?.avanzar(0.1, { p, segundos: performance.now() / 1000 + k / 10, patrulla: null, caido: null }); e.transeuntes?.avanzar(0.1, { p, delinque: false, atento: true }); }
 };
 /** Llena la calle: todos los coches y toda la gente que permiten los ajustes, a la vista donde se pueda. */
 M.gentio = () => { const x = window.estrato.transeuntes; if (x) { x.fijos = 9; x.t = 0; } M.poblar(30); };
}

// ---------- Chrome ----------

const chrome = spawn('google-chrome', ['--headless=new', '--accept-lang=es', `--remote-debugging-port=${PUERTO_CDP}`, `--user-data-dir=${join(dir, 'perfil')}`, '--no-first-run', '--hide-scrollbars', '--enable-precise-memory-info', '--js-flags=--expose-gc',
 ...(hay('--software') ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--use-angle=gl-egl', '--ignore-gpu-blocklist']), 'about:blank'], { stdio: 'ignore' });
const cerrarTodo = () => { chrome.kill(); servidor.close(); };
process.on('exit', () => { chrome.kill(); try { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch { /* Chrome aún la usa */ } });
let objetivo;
for (let i = 0; i < 75 && !objetivo; i++) { await espera(200); try { objetivo = (await (await fetch(`http://127.0.0.1:${PUERTO_CDP}/json/list`)).json()).find(t => t.type === 'page'); } catch { /* arrancando */ } }
if (!objetivo) throw new Error('Chrome no arranca');
const ws = new WebSocket(objetivo.webSocketDebuggerUrl);
await new Promise(r => ws.addEventListener('open', r, { once: true }));
let id = 0;
const pendientes = new Map(), errores = [];
ws.addEventListener('message', e => {
 const m = JSON.parse(e.data);
 if (m.id) { pendientes.get(m.id)?.(m); pendientes.delete(m.id); }
 else if (m.method === 'Runtime.exceptionThrown') errores.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
});
const cdp = (method, params = {}) => new Promise((si, no) => { const i = ++id; pendientes.set(i, m => (m.error ? no(new Error(`${method}: ${m.error.message}`)) : si(m.result))); ws.send(JSON.stringify({ id: i, method, params })); });
const evaluar = async (expression, awaitPromise = false) => { const r = await cdp('Runtime.evaluate', { expression, returnByValue: true, awaitPromise }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result.value; };
const hasta = async (expr, s = 60) => { for (let t = Date.now(); Date.now() - t < s * 1000; await espera(50)) if (await evaluar(expr)) return true; return false; };
const [ANCHO, ALTO, DPR] = MOVIL ? [390, 844, 2] : [1920, 1080, 1];
await cdp('Page.enable'); await cdp('Runtime.enable');
await cdp('Emulation.setDeviceMetricsOverride', { width: ANCHO, height: ALTO, deviceScaleFactor: DPR, mobile: MOVIL });
await cdp('Page.addScriptToEvaluateOnNewDocument', { source: `(${String(enPagina).replace('12345', SEMILLA)})()` });
const tecla = (tipo, key, mayus = false) => cdp('Input.dispatchKeyEvent', { type: tipo, key: mayus ? key.toUpperCase() : key, code: `Key${key.toUpperCase()}`, modifiers: mayus ? 8 : 0 });
const raton = (type, x, y) => cdp('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 });

async function abrir(guardado) {
 await cdp('Emulation.setCPUThrottlingRate', { rate: 1 }); // frenar la preparación no mide nada; se frena al medir
 await cdp('Page.navigate', { url: `http://127.0.0.1:${PUERTO}/index.html` });
 await hasta(`document.readyState === 'complete' && !!window.__m`);
 await evaluar(`localStorage.clear(); ${guardado ? Object.entries(guardado).map(([k, v]) => `localStorage.setItem('estrato.v2:/:${k}', ${JSON.stringify(JSON.stringify(v))})`).join(';') : ''}`);
 await cdp('Page.navigate', { url: 'about:blank' });
 await cdp('Page.navigate', { url: `http://127.0.0.1:${PUERTO}/index.html${PARAMETROS && `?${PARAMETROS}`}#/3d` });
 if (!await hasta(`[...document.querySelectorAll('button')].some(b => /Bajar a la calle|^Jugar/.test(b.textContent)) && !!window.estrato`)) throw new Error('La portada no llega: ' + errores.join('\n'));
 // el menú, fuera: tapa la maqueta y se queda con las teclas
 await evaluar(`document.querySelector('.calle-menu-cerrar')?.click()`);
 await evaluar('__m.preparar()');
}
const frenar = () => cdp('Emulation.setCPUThrottlingRate', { rate: MOVIL ? 4 : 1 });
const enCalle = async pose => {
 await evaluar(`estrato.bajarA(${JSON.stringify(pose)}, 200)`);
 if (!await hasta(`estrato.modo === 'calle'`)) throw new Error('No se llega a la calle');
 // Que acabe lo que se prepara en segundo plano, para medir el juego y no la carga.
 await hasta(`(estrato.calentado ?? 'hecho') === 'hecho' && !('haciendoCarteles' in estrato && !estrato.carteles)`, 30);
 await evaluar(`estrato.calle(${JSON.stringify(pose)}); __m.poblar(15)`);
 if (PARAMETROS) { await espera(3000); await hasta('!estrato.piezas.preparar()'); } // que estén pintadas las pintadas
 await espera(1200);
};
const mediana = l => l[Math.floor(l.length / 2)] ?? 0, orden = l => l.slice().sort((a, b) => a - b), pct = (l, p) => { const o = orden(l); return o[Math.min(o.length - 1, Math.ceil(o.length * p) - 1)] ?? 0; };
const d2 = x => Math.round(x * 100) / 100;

function resumir({ cuadros, largas, segundos, memoria, nuevos }) {
 const saltos = cuadros.slice(1).map((c, i) => c.ahora - cuadros[i].ahora), suma = o => Object.values(o).reduce((a, b) => a + b, 0);
 const campo = k => { const n = new Set(cuadros.flatMap(c => Object.keys(c[k]))); return Object.fromEntries([...n].map(x => [x, d2(cuadros.reduce((a, c) => a + (c[k][x] ?? 0), 0) / cuadros.length)])); };
 const conGpu = cuadros.filter(c => Object.keys(c.gpu).length), p = l => ({ p50: d2(pct(l, 0.5)), p95: d2(pct(l, 0.95)), p99: d2(pct(l, 0.99)), max: d2(Math.max(0, ...l)) });
 return { cuadros: cuadros.length, fps: d2(cuadros.length / segundos), intervalo: p(saltos), js: p(cuadros.map(c => c.ms)), gpu: p(conGpu.map(c => suma(c.gpu))),
  ...(cuadros.some(c => 'si' in c) ? { vida: Object.fromEntries([['con', true], ['sin', false]].map(([n, si]) => { const l = cuadros.filter(c => c.si === si), h = l.filter(c => Object.keys(c.gpu).length); return [n, { cuadros: l.length, hay: [0, 1, 2].map(i => mediana(orden(l.map(c => c.hay[i])))), js: p(l.map(c => c.ms)), gpu: p(h.map(c => suma(c.gpu))), dibujos: Math.round(mediana(orden(l.map(c => suma(c.dibujos))))), triangulos: Math.round(mediana(orden(l.map(c => suma(c.triangulos))))) }]; })) } : {}),
  sistemas: campo('js'), gpuPasadas: campo('gpu'), dibujos: Math.round(mediana(orden(cuadros.map(c => suma(c.dibujos))))), triangulos: Math.round(mediana(orden(cuadros.map(c => suma(c.triangulos))))),
  dibujosPasadas: campo('dibujos'), triangulosPasadas: campo('triangulos'), tareas50: largas.filter(([, d]) => d > 50).length, tareaMax: Math.round(Math.max(0, ...largas.map(([, d]) => d))), memoria, compilados: nuevos };
}
async function grabar(durante) {
 const patron = d2(await evaluar('__m.patron()'));
 await frenar();
 await espera(300);
 if (hay('--perfil')) { await cdp('Profiler.enable'); await cdp('Profiler.setSamplingInterval', { interval: 200 }); await cdp('Profiler.start'); }
 await evaluar('__m.empezar()');
 const mhz = [], reloj = setInterval(() => { const x = frecuencia(); if (x) mhz.push(x); }, 100);
 await durante();
 clearInterval(reloj);
 const r = resumir(await evaluar('__m.acabar()'));
 Object.assign(r, { patron, mhz: Math.round(mhz.reduce((a, b) => a + b, 0) / (mhz.length || 1)), calor: leer('gt/gt0/throttle_reason_thermal') === 1 });
 // Lo que tardaría con la tarjeta a su frecuencia máxima: así se pueden comparar medidas hechas con el ordenador caliente y frío.
 const tope = leer('gt_RP0_freq_mhz');
 if (tope && r.mhz) r.gpuPlena = Object.fromEntries(['p50', 'p95'].map(k => [k, d2(r.gpu[k] * r.mhz / tope)]));
 if (hay('--perfil')) r.perfil = propios((await cdp('Profiler.stop')).profile, r.cuadros);
 await cdp('Emulation.setCPUThrottlingRate', { rate: 1 });
 return r;
}
const GPU = ['card0', 'card1'].map(c => `/sys/class/drm/${c}`).find(c => existsSync(`${c}/gt_act_freq_mhz`));
/** Un dato de la tarjeta (Intel en Linux); null si no lo hay. */
function leer(f) { try { return Number(readFileSync(`${GPU}/${f}`, 'utf8')); } catch { return null; } }
function frecuencia() { return leer('gt_act_freq_mhz'); }
/** Las funciones con más tiempo propio, en ms por fotograma. */
function propios(p, cuadros) {
 const n = new Map(p.nodes.map(x => [x.id, x.callFrame])), t = new Map();
 p.samples.forEach((s, i) => { const c = n.get(s), k = `${c.functionName || '(anónima)'} ${c.url.split('/').pop()}:${c.lineNumber + 1}`; t.set(k, (t.get(k) ?? 0) + p.timeDeltas[i] / 1000); });
 return [...t].filter(([k]) => !/^\((idle|program|root)\)/.test(k)).sort((a, b) => b[1] - a[1]).slice(0, 45).map(([k, ms]) => [k, d2(ms / cuadros)]);
}
const foto = async n => { const c = opcion('--fotos', null); if (!c) return; mkdirSync(c, { recursive: true }); writeFileSync(join(c, `${MOVIL ? 'movil' : 'ordenador'}-${n}.png`), Buffer.from((await cdp('Page.captureScreenshot', { format: 'png' })).data, 'base64')); };
const tiene = x => evaluar(`typeof estrato.${x} !== 'undefined'`);
const dura = () => espera(SEGUNDOS * 1000);

const PRUEBAS = {
 async portada() {
  await abrir(); await espera(3000); await foto('portada');
  return grabar(async () => { const x = ANCHO / 2, y = ALTO / 2; await raton('mousePressed', x, y); for (let k = 0; k < SEGUNDOS * 30; k++) { await raton('mouseMoved', x + Math.sin(k / 15) * ANCHO / 3, y); await espera(33); } await raton('mouseReleased', x, y); });
 },
 async bajada() {
  await abrir();
  let llega = 0;
  const r = await grabar(async () => { const t = Date.now(); await evaluar(`estrato.bajarA(${JSON.stringify(ANCHA)})`); await hasta(`estrato.modo === 'calle'`); llega = Date.now() - t; await espera(2500); });
  return { ...r, llega };
 },
 async parado() { await abrir(); await enCalle(ANCHA); const r = await grabar(dura); await foto('parado'); return r; },
 async andando() { await abrir(); await enCalle(NORMAL); const r = await grabar(async () => { await tecla('keyDown', 'w'); await dura(); await tecla('keyUp', 'w'); }); await foto('andando'); return r; },
 async corriendo() { await abrir(); await enCalle(ANCHA); return grabar(async () => { await tecla('keyDown', 'w', true); await dura(); await tecla('keyUp', 'w'); }); },
 async gentio() { if (!await conGente()) return null; await enCalle(ANCHA); await evaluar('__m.gentio()'); await espera(1000); return grabar(async () => { await tecla('keyDown', 'w'); await dura(); await tecla('keyUp', 'w'); }); },
 /**
  * Lo que cuesta la «Vida de calle» con todo a la vista: dos gatos, los perros, el carrito, el barrendero, el turista y el vecino. Se enciende y se apaga
  * cada medio segundo en la misma partida, así que el calor, la batería y los demás programas pesan igual en los dos lados.
  */
 async vida() {
  if (!await conGente()) return null;
  await abrir(); await enCalle(ANCHA); await evaluar('__m.gentio()'); await espera(1500);
  if (!await tiene('bichos')) return null;
  await evaluar(`(() => {
   const e = estrato, x = e.transeuntes, p = e.calleActual.p, lejos = o => Math.hypot(o.a.p[0] - p[0], o.a.p[1] - p[1]), roles = ['perro', 'carrito', 'perro', 'barrendero', 'turista', 'perro'];
   const cerca = x.todos.slice().sort((a, b) => lejos(a) - lejos(b)).slice(0, roles.length);
   x.todos = x.todos.filter(o => !cerca.includes(o));
   cerca.forEach(({ a }, i) => x.meter({ p: [...a.p], v: [0, 0], y: a.y, vy: 0, rumbo: a.rumbo }, 9000 + i, 'pasea', roles[i]));
   const perros = x.gente.filter(a => a.perro).map(a => [a, a.perro]), g = e.gatos;
   if (g) { g.lista.length = 0; for (let r = 2; r < 14 && g.lista.length < 2; r += 0.7) for (let k = 0; k < 24 && g.lista.length < 2; k++) for (let i = 0; i < 12; i++) if (g.poner([p[0] + Math.cos(k * 0.262) * r, p[1] + Math.sin(k * 0.262) * r], i * 0.5236)) break; }
   const gatos = (g?.lista ?? []).map(q => ({ ...q })), nuevo = ['avanzarBichos', 'avanzarVecino'], de = nuevo.map(n => e[n]), f = e.fotograma, t0 = performance.now();
   let iba = null;
   e.fotograma = ahora => {
    const si = Math.floor((performance.now() - t0) / 500) % 2 === 0, k = __m.cuadros?.length;
    if (si !== iba) {
     iba = si; e.sinVida = !si;
     nuevo.forEach((n, i) => { e[n] = si ? de[i] : () => []; });
     perros.forEach(([a, q]) => { a.perro = si ? q : undefined; });
     if (si && g) g.lista.splice(0, g.lista.length, ...gatos.map(q => ({ ...q })));
    }
    f(ahora);
    if (__m.cuadros && __m.cuadros.length > k) Object.assign(__m.cuadros.at(-1), { si, hay: si ? [e.bichos.malla.visible ? e.bichos.malla.count : 0, e.carros.grupo.children.filter(o => o.visible).length, e.gatos?.lista.length ?? 0] : [0, 0, 0] });
   };
   const pinta = e.contornos.render;
   e.contornos.render = function (...a) {
    const q = e.sinVida ? [e.bichos.malla, e.carros.grupo, e.delBalcon?.obra, e.delBalcon?.figura.grupo].filter(Boolean) : [], v = q.map(o => o.visible);
    q.forEach(o => { o.visible = false; }); const r = pinta.apply(this, a); q.forEach((o, i) => { o.visible = v[i]; }); return r;
   };
  })()`);
  return grabar(dura);
 },
 async persecucion() {
  await abrir();
  if (!await tiene('prepararPatrulla')) return null;
  await enCalle(ANCHA);
  const r = await grabar(async () => {
   await evaluar(`estrato.prepararPatrulla().llamar ? estrato.prepararPatrulla().llamar(estrato.calleActual.p) : 0; estrato.despertar()`);
   await hasta(`estrato.patrulla.estado.fase === 'persecucion'`, 15);
   await tecla('keyDown', 'w', true); await dura(); await tecla('keyUp', 'w');
  });
  await foto('persecucion');
  return r;
 },
 async pintar() {
  await abrir(); await enCalle(NORMAL);
  if (!await hayPared()) return null;
  const r = await grabar(async () => {
   for (let k = 0; k < 3; k++) {
    const y = ALTO * (0.42 + 0.05 * k), x = i => ANCHO * (0.5 + 0.12 * Math.sin(i / 6 + k));
    await raton('mousePressed', x(0), y);
    for (let i = 0; i < SEGUNDOS * 10; i++) { await raton('mouseMoved', x(i), y + (i % 7) * 3); await espera(16); }
    await raton('mouseReleased', x(0), y); await espera(300);
   }
  });
  await foto('pintar');
  return r;
 },
 async respawn() {
  await abrir();
  if (!await tiene('lanzarCoche')) return null;
  await enCalle(NORMAL);
  return grabar(async () => {
   await evaluar(`window.__muertes = 0; { const f = estrato.recolocar.bind(estrato); estrato.recolocar = p => { window.__muertes++; f(p); }; } estrato.lanzarCoche(70, 0, 0, 12)`);
   if (!await hasta('window.__muertes > 0', 25)) errores.push('respawn: no ha reaparecido');
   await espera(2500);
  });
 },
 async lleno() { await abrir(LLENO); await enCalle(ANCHA); await espera(2500); const r = await grabar(async () => { await tecla('keyDown', 'w'); await dura(); await tecla('keyUp', 'w'); }); await foto('lleno'); return r; },
 async consulta() { await abrir(); await enCalle(hay('--normal') ? NORMAL : ANCHA); return { consulta: await evaluar(`(async () => {${readFileSync(opcion('--consulta'), 'utf8')}})()`, true) }; },
 async memoria() {
  await abrir(LLENO); await enCalle(ANCHA);
  const puntos = [];
  await tecla('keyDown', 'w', true); await tecla('keyDown', 'd', true);
  for (let s = 0; s <= MEMORIA; s += 30) { await evaluar('globalThis.gc?.()'); puntos.push({ s, ...await evaluar('__m.memoria()') }); if (s < MEMORIA) { await espera(15000); await tecla('keyUp', s % 60 ? 'w' : 'd'); await espera(15000); await tecla('keyDown', s % 60 ? 'w' : 'd', true); } }
  return { puntos };
 },
};
async function conGente() { await abrir(); return tiene('avanzarGente'); }
/** Entra a pintar en la pared más cercana (con la tecla F, como el jugador). */
async function hayPared() {
 if (!await tiene('crear')) return false;
 await evaluar(`document.activeElement?.blur?.()`);
 await tecla('keyDown', 'f'); await tecla('keyUp', 'f');
 if (!await hasta(`!!estrato.creacion && estrato.creacion.t >= 1`, 4)) { errores.push('pintar: no se ha entrado a pintar'); return false; }
 await espera(500);
 return true;
}

const salida = { raiz: RAIZ, movil: MOVIL, escenas: {} };
for (const n of ESCENAS) {
 try { salida.escenas[n] = await PRUEBAS[n](); } catch (e) { salida.escenas[n] = { error: String(e?.message ?? e) }; }
 salida.tarjeta ??= await evaluar('window.__m?.tarjeta ?? null');
}
salida.errores = errores;
if (opcion('--salida', null)) writeFileSync(opcion('--salida', null), JSON.stringify(salida, null, 1));
console.log(`${RAIZ} · ${MOVIL ? 'móvil medio' : 'ordenador'} · ${salida.tarjeta}${/swiftshader|llvmpipe/i.test(salida.tarjeta) ? ' · GPU EMULADA: los fps no valen' : ''}`);
const lista = o => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(' · ');
for (const [n, r] of Object.entries(salida.escenas)) {
 if (!r) { console.log(`${n}: no existe en esta versión`); continue; }
 if (r.error) { console.log(`${n}: ERROR ${r.error}`); continue; }
 if (n === 'consulta') { console.log(typeof r.consulta === 'string' ? r.consulta : JSON.stringify(r.consulta, null, 1)); continue; }
 if (r.puntos) { for (const p of r.puntos) console.log(`${p.s} s: montón ${(p.monton / 1e6).toFixed(1)} MB · ${p.geometrias} geometrías · ${p.texturas} texturas · ${p.programas} programas`); continue; }
 const q = x => `${x.p50}/${x.p95}/${x.p99}`;
 console.log(`${n}${r.llega ? ` (llega en ${r.llega} ms)` : ''}: ${r.fps} fps · fotograma ${q(r.intervalo)} · JS ${q(r.js)} (máx. ${r.js.max}) · GPU ${q(r.gpu)} · ${r.dibujos} dibujos · ${(r.triangulos / 1e3).toFixed(0)}k triángulos · tareas > 50 ms: ${r.tareas50} (máx. ${r.tareaMax})`);
 console.log(`   patrón de CPU ${r.patron} ms · ${r.gpuPlena ? `GPU a plena frecuencia ${r.gpuPlena.p50}/${r.gpuPlena.p95} · ` : ''}GPU a ${r.mhz} MHz${r.calor ? ' (FRENADA POR CALOR)' : ''} · programas compilados jugando: ${r.compilados.length}${r.compilados.length ? ` (${r.compilados.join(', ')})` : ''} · memoria ${(r.memoria.monton / 1e6).toFixed(0)} MB, ${r.memoria.geometrias} geometrías, ${r.memoria.texturas} texturas`);
 console.log(`   JS: ${lista(r.sistemas)}\n   GPU: ${lista(r.gpuPasadas)}\n   dibujos: ${lista(r.dibujosPasadas)}\n   triángulos: ${lista(r.triangulosPasadas)}`);
 if (r.perfil) for (const [k, ms] of r.perfil) console.log(`   ${String(ms).padStart(6)}  ${k}`);
}
if (errores.length) console.log('Errores de la página:\n' + errores.join('\n'));
cerrarTodo();
process.exit(0);
