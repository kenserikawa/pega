// La mezcla del sonido: graba cada uno sin que suene (OfflineAudioContext, en Chrome) y dice lo fuerte que es, para compararlos.
// Uso (desde source/): node herramientas/mezcla.mjs. LUFS: el momento (0,4 s) más fuerte, como se oye; pico: el máximo, en dB (0 es saturar).
import { build } from 'esbuild';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';

const ENTRADA = `
import { AJUSTES } from './src/calle/ajustes.ts';
import { fuerzaDe, MUESTRAS, rotorA, sirenaA } from './src/calle/efectos.ts';
import { golpeDe, Sonidos } from './src/calle/sonido.ts';
const HZ = 44100;
async function grabar(hacer, s = 3) {
 const off = new OfflineAudioContext(1, HZ * (s + 0.5), HZ), x = new Sonidos({ crear: () => off, almacen: null, oculta: () => false, enDiferido: true, traer: m => fetch('/fx/' + m + '.mp3').then(r => r.arrayBuffer()) });
 x.despertar(); await x.cargadas;
 const cuando = (t, f) => { if (!t) f(x); else off.suspend(t).then(() => { f(x); off.resume(); }); };
 hacer(cuando);
 return off.startRendering();
}
async function medir(b) {
 // La ponderación K de la norma BS.1770, a oído de los filtros del navegador.
 const off = new OfflineAudioContext(1, b.length, HZ), f = off.createBufferSource(), a = off.createBiquadFilter(), p = off.createBiquadFilter();
 f.buffer = b; a.type = 'highshelf'; a.frequency.value = 1500; a.gain.value = 4; p.type = 'highpass'; p.frequency.value = 38; p.Q.value = -6;
 f.connect(a).connect(p).connect(off.destination); f.start();
 const d = (await off.startRendering()).getChannelData(0), n = Math.round(0.4 * HZ), c = b.getChannelData(0);
 let suma = 0, max = 0, pico = 0;
 for (let i = 0; i < d.length; i++) { suma += d[i] * d[i] - (i >= n ? d[i - n] * d[i - n] : 0); max = Math.max(max, suma); pico = Math.max(pico, Math.abs(c[i])); }
 return [-0.691 + 10 * Math.log10(max / n), 20 * Math.log10(pico)].map(v => v.toFixed(1).padStart(7));
}
const pasos = (en, v, cada) => { for (let k = 0; k * cada < 2.8; k++) en(k * cada, x => x.sonar('suela', golpeDe(v), k)); };
const BOQUILLA = AJUSTES.boquillas[1].grosor;
const LISTA = {
 'pasos andando': en => pasos(en, 1.8, 0.5), 'pasos corriendo': en => pasos(en, 7, 0.3), 'spray': en => en(0, x => x.rociar(BOQUILLA)),
 ...Object.fromEntries(['paso', 'lleno', 'sacar', 'bolita', 'clic', 'lanza', 'golpe', 'rueda', 'pitido', 'radio'].map(s => ['(' + s + ')', en => en(0, x => x.sonar(s, 1, 0))])),
 ...Object.fromEntries(MUESTRAS.filter(m => m !== 'sirena').map(m => [m, en => en(0, x => x.efecto(m, 1))])),
 'coche a 12 km/h': en => en(0, x => x.efecto('cuerpo-a', fuerzaDe(12))), 'coche te aparta': en => en(0, x => x.efecto('cuerpo-a', fuerzaDe(6))),
 'sirena a 60 m': en => en(0, x => x.sirena(sirenaA(60))), 'sirena a 60 m, calor 4': en => en(0, x => x.sirena(sirenaA(60, 4))), 'rotor encima (18 m)': en => en(0, x => x.rotor(rotorA(18))), 'rotor a 100 m': en => en(0, x => x.rotor(rotorA(100))), 'sirena a 5 m': en => en(0, x => x.sirena(sirenaA(5))),
 'JUNTO: huir de las motos': en => { pasos(en, 7, 0.3); en(0.01, x => x.sirena(1)); en(0.5, x => x.efecto('seco', 1)); },
 'JUNTO: con el helicóptero': en => { pasos(en, 7, 0.3); en(0, x => x.rotor(rotorA(18))); en(0.5, x => x.voz('esquinazo-a')); },
 'JUNTO: te reducen': en => { en(0, x => x.efecto('porra-a', 1)); en(0.37, x => { x.efecto('porra-b', 1); x.voz('ohno'); }); en(0.75, x => x.efecto('porra-a', 1)); },
 'JUNTO: todo a la vez': en => { en(0, x => { x.rociar(BOQUILLA); x.sirena(1); }); en(0.5, x => { x.voz('privado'); x.efecto('cuerpo-a', 1); x.efecto('cuerpo-b', 1); x.efecto('porra-b', 1); x.sonar('golpe', 1, 0); }); },
};
let r = '';
for (const [n, f] of Object.entries(LISTA)) { const [l, p] = await medir(await grabar(f)); r += n.padEnd(28) + l + ' LUFS' + p + ' dB\\n'; }
document.body.textContent = r; await fetch('/fin', { method: 'POST', body: r });
`;
const { outputFiles: [js] } = await build({ stdin: { contents: ENTRADA, resolveDir: new URL('..', import.meta.url).pathname, loader: 'ts' }, bundle: true, format: 'esm', write: false });
const perfil = mkdtempSync(join(tmpdir(), 'mezcla-'));
const servidor = createServer((q, r) => {
 if (q.url === '/fin') { let t = ''; q.on('data', x => { t += x; }); q.on('end', () => { r.end(); console.log(t); cerrar(); }); return; }
 if (q.url.startsWith('/fx/')) { try { r.end(readFileSync(new URL(`../../assets${q.url}`, import.meta.url))); } catch { r.writeHead(404).end(); } return; }
 if (q.url === '/m.js') { r.writeHead(200, { 'content-type': 'text/javascript' }).end(js.contents); return; }
 r.writeHead(200, { 'content-type': 'text/html' }).end('<body><script type="module" src="/m.js"></script>');
}).listen(0, '127.0.0.1');
await new Promise(ok => servidor.once('listening', ok));
const chrome = spawn('google-chrome', ['--headless=new', `--user-data-dir=${perfil}`, '--no-first-run', '--enable-logging=stderr', `http://127.0.0.1:${servidor.address().port}/`], { stdio: ['ignore', 'ignore', 'pipe'] });
chrome.stderr.on('data', x => { if (/CONSOLE/.test(x)) process.stderr.write(x); });
const tope = setTimeout(() => { console.error('Chrome no ha contestado en 60 s'); process.exitCode = 1; cerrar(); }, 60_000);
function cerrar() { clearTimeout(tope); servidor.close(); servidor.closeAllConnections(); chrome.once('exit', () => setTimeout(() => { try { rmSync(perfil, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch { /* Chrome aún la usa */ } }, 500)); chrome.kill(); }
