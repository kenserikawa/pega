// Capturas de la web con Chrome sin ventana (CDP), siguiendo unos pasos: para las de los planes, a 1280 × 800 y a 390 × 844.
// Con la web servida desde la raíz del repositorio (herramientas/servir.mjs) en 127.0.0.1:$PUERTO (por defecto 8765):
//   node herramientas/captura.mjs pasos.json
// pasos.json: { "ruta": "/index.html?huecos=1#/3d", "tam": "1280x800" | "390x844", "guardado": { "partida": {…} }, "pasos": [ … ] }
// Con MOVIMIENTO=1 no se pide reducir el movimiento: para fotografiar animaciones a medias (los gestos de la rueda).
// `guardado` se escribe en localStorage antes de cargar, con la clave del juego para cada nombre (estrato.v2:/:<nombre>).
// Cada paso, uno de: { "espera": ms } · { "hasta": "expresión JS que acaba siendo cierta" } · { "clic": "texto o aria-label del botón" } · { "tecla": "KeyW", "ms": 500 }
// · { "toque": [x, y] } · { "js": "expresión" } (su valor sale por consola) · { "foto": "salida.png" }
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const guion = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const PUERTO = process.env.PUERTO ?? '8765', PUERTO_CDP = Number(process.env.PUERTO_CDP ?? 9223);
const [ancho, alto] = (guion.tam ?? '1280x800').split('x').map(Number), movil = ancho < 600;
const espera = ms => new Promise(r => setTimeout(r, ms));

const chrome = spawn('google-chrome', ['--headless=new', '--accept-lang=es', `--remote-debugging-port=${PUERTO_CDP}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), 'estrato-captura-'))}`,
 '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-first-run', '--hide-scrollbars', ...(process.env.MOVIMIENTO ? [] : ['--force-prefers-reduced-motion']), 'about:blank'], { stdio: 'ignore' });
let objetivo;
for (let i = 0; i < 75 && !objetivo; i++) {
 await espera(200);
 try { objetivo = (await (await fetch(`http://127.0.0.1:${PUERTO_CDP}/json/list`)).json()).find(t => t.type === 'page'); } catch { /* arrancando */ }
}
if (!objetivo) { chrome.kill(); throw new Error(`Chrome no abrió el puerto ${PUERTO_CDP}`); }
const ws = new WebSocket(objetivo.webSocketDebuggerUrl);
await new Promise(r => ws.addEventListener('open', r, { once: true }));
let id = 0;
const pendientes = new Map();
ws.addEventListener('message', e => {
 const m = JSON.parse(e.data);
 if (m.id && pendientes.has(m.id)) { pendientes.get(m.id)(m); pendientes.delete(m.id); }
 else if (m.method === 'Runtime.consoleAPICalled' && ['warning', 'error'].includes(m.params.type)) console.log(`  [${m.params.type}]`, m.params.args.map(a => a.value ?? a.description ?? '').join(' ').slice(0, 300));
 else if (m.method === 'Runtime.exceptionThrown') console.log('  [excepción]', m.params.exceptionDetails.exception?.description?.slice(0, 400) ?? m.params.exceptionDetails.text);
});
const cdp = (method, params = {}) => new Promise(r => { const i = ++id; pendientes.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const evaluar = async expr => { const r = (await cdp('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true })).result; return r?.exceptionDetails ? `¡${r.exceptionDetails.exception?.description ?? r.exceptionDetails.text}!` : r?.result?.value; };

try {
 await cdp('Page.enable');
 await cdp('Runtime.enable');
 await cdp('Emulation.setDeviceMetricsOverride', { width: ancho, height: alto, deviceScaleFactor: 1, mobile: movil });
 if (movil) await cdp('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
 const guardado = Object.entries(guion.guardado ?? {}).map(([k, v]) => `localStorage.setItem('estrato.v2:/:${k}', ${JSON.stringify(JSON.stringify(v))});`).join('');
 if (guardado) await cdp('Page.addScriptToEvaluateOnNewDocument', { source: `if (!sessionStorage.getItem('captura')) { sessionStorage.setItem('captura', '1'); ${guardado} }` });
 await cdp('Page.navigate', { url: `http://127.0.0.1:${PUERTO}${guion.ruta}` });
 // El botón cuyo texto, título o aria-label lo contenga: su centro.
 const boton = t => evaluar(`(() => { const t = ${JSON.stringify(t)}, b = [...document.querySelectorAll('button, a, [role=button]')].find(b => b.offsetParent && [b.textContent, b.getAttribute('aria-label'), b.title].some(x => x && x.includes(t))); if (!b) return null; const r = b.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
 const tocar = async ([x, y]) => {
  if (movil) { await cdp('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await espera(60); await cdp('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); }
  else for (const type of ['mousePressed', 'mouseReleased']) await cdp('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
 };
 for (const p of guion.pasos) {
  if (p.espera) await espera(p.espera);
  else if (p.hasta) { const t0 = Date.now(); while (!(await evaluar(`!!(${p.hasta})`))) { if (Date.now() - t0 > (p.ms ?? 120000)) throw new Error(`No llega: ${p.hasta}`); await espera(250); } }
  else if (p.clic) { let c = null; for (let i = 0; i < 80 && !(c = await boton(p.clic)); i++) await espera(250); if (!c) throw new Error(`No hay botón «${p.clic}»: ${await evaluar(`[...document.querySelectorAll('button')].filter(b => b.offsetParent).map(b => b.getAttribute('aria-label') || b.textContent).join(' | ')`)}`); await tocar(c); }
  else if (p.toque) await tocar(p.toque);
  else if (p.tecla) { const k = { code: p.tecla, key: p.key ?? p.tecla.replace(/^Key/, '').toLowerCase() }; await cdp('Input.dispatchKeyEvent', { type: 'keyDown', ...k }); await espera(p.ms ?? 50); await cdp('Input.dispatchKeyEvent', { type: 'keyUp', ...k }); }
  else if (p.js) console.log('  js:', JSON.stringify(await evaluar(p.js)));
  else if (p.foto) { const { data } = (await cdp('Page.captureScreenshot', { format: 'png' })).result; writeFileSync(p.foto, Buffer.from(data, 'base64')); console.log(p.foto); }
 }
} finally { ws.close(); chrome.kill(); }
