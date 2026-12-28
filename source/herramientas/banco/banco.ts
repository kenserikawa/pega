// El banco de figuras (herramientas/banco.mjs): gente, coches y la lata sobre un suelo liso, con la luz y los contornos de la calle.
import * as THREE from 'three';
import { Contornos } from '../../src/calle/estilo.ts';
import { dosTonos } from '../../src/calle/estilo.ts';
import { figuraDe, ANDARES, SILUETAS } from '../../src/calle/figuras.ts';
import { Muneco } from '../../src/calle/muneco.ts';
import { PAPEL, SOMBRA, SUELO, TINTA } from '../../src/calle/paleta.ts';
import { Peaton } from '../../src/calle/peaton.ts';
import { Policia } from '../../src/calle/policia.ts';
import { type Sonido, Sonidos } from '../../src/calle/sonido.ts';
import { LLANO } from '../../src/calle/terreno.ts';
import { Flota } from '../../src/calle/turismo.ts';
import { Animador } from '../../src/calle/poses.ts';

type Ver = { modo?: string; t?: number; vista?: string; n?: number; desde?: number; v?: number };
const lienzo = document.getElementById('lienzo') as HTMLCanvasElement;
const renderer = new THREE.WebGLRenderer({ canvas: lienzo, antialias: false });
renderer.setPixelRatio(1);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
renderer.shadowMap.enabled = true;
renderer.info.autoReset = false;
const escena = new THREE.Scene();
escena.background = new THREE.Color(PAPEL);
const camara = new THREE.PerspectiveCamera(30, 1, 0.2, 200);
const sol = new THREE.DirectionalLight('#ffffff', 0.55 * Math.PI);
sol.position.set(-5.5, 7.5, -6.2); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048);
Object.assign(sol.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 40 });
sol.shadow.bias = -0.0003; sol.shadow.normalBias = 0.025;
escena.add(new THREE.AmbientLight(SOMBRA, Math.PI), sol, sol.target);
const suelo = new THREE.Mesh(new THREE.PlaneGeometry(80, 80).rotateX(-Math.PI / 2), new THREE.MeshToonMaterial({ color: SUELO, gradientMap: dosTonos() }));
suelo.receiveShadow = true;
escena.add(suelo);
const contornos = new Contornos(TINTA);
const g = Muneco.crear(new THREE.MeshToonMaterial({ color: '#e2e2e2', gradientMap: dosTonos() }));
let r = g.next(); while (!r.done) r = g.next();
const jugador = r.value;
jugador.grupo.visible = false;
escena.add(jugador.grupo);

const raiz = new THREE.Group();
escena.add(raiz);
let hecho = '';
type Paso = (dt: number, t: number) => void;
let pasos: Paso[] = [];
const MODOS: Record<string, (o: Ver) => void> = {
 /** La gente andando en el sitio, de lado: del número `desde` en adelante. */
 gente(o) {
  const n = o.n ?? 9, desde = o.desde ?? 0, rumbo = o.vista === 'frente' ? 0 : Math.PI / 2;
  for (let k = 0; k < n; k++) {
   const p = new Peaton(jugador, desde + k), x = (k - (n - 1) / 2) * 1.05, v = o.v ?? 1.1 + ((desde + k) * 0.37 % 0.5);
   raiz.add(p.grupo);
   pasos.push(dt => { p.poner({ p: [x, 0], y: 0, v: [v, 0], vy: 0, rumbo, estado: 'suelo', t: 0, bufer: 0, animo: 'pasea', nota: 0, telefono: 0, dicho: null }, dt, camara, false); p.opacidad(1); });
  }
 },
 /** Como antes de esta pasada: el muñeco de todos, igual de alto y con el mismo paso (para comparar). */
 clones(o) {
  const n = o.n ?? 9;
  for (let k = 0; k < n; k++) {
   const m = jugador.gemelo(new THREE.MeshToonMaterial({ color: ['#f0d6bd', '#cfe6d6', '#e8d3ee', '#f3e6b2', '#f2cfcf', '#d5ecee'][k % 6], gradientMap: dosTonos() })), a = new Animador(), x = (k - (n - 1) / 2) * 1.05;
   raiz.add(m.grupo);
   pasos.push(dt => { m.poner(a.avanzar({ velocidad: 1.1 + (k * 0.37 % 0.5), vy: 0, estado: 'suelo', t: 0 }, dt)); m.colocar([x, 0, 0], Math.PI / 2); });
  }
 },
 /** Los coches rodando: una fila que acelera, tuerce y frena. */
 coches(o) {
  const f = new Flota(LLANO, 8), n = o.n ?? 4;
  raiz.add(f.grupo);
  pasos.push((dt, t) => {
   // Arrancan, cogen 8 m/s, tuercen y frenan: en 4 s se ve todo.
   const v = t < 2.2 ? Math.min(8, 4 * t) : Math.max(0, 8 - 6 * (t - 2.2)), giro = t > 1 && t < 2.2 ? 0.5 * (t - 1) : t >= 2.2 ? 0.6 : 0;
   f.poner(Array.from({ length: n }, (_, k) => ({ id: k + (o.desde ?? 0), p: [(k - (n - 1) / 2) * 5.2, 0] as [number, number], rumbo: Math.PI / 2 + giro, velocidad: v, modelo: k })), dt);
  });
 },
 policias() {
  for (let k = 0; k < 2; k++) {
   const p = new Policia(jugador);
   raiz.add(p.grupo);
   pasos.push(dt => { p.poner({ p: [k * 1.2 - 0.6, 0], y: 0, v: [k ? 6 : 0, 0], vy: 0, rumbo: Math.PI / 2, estado: 'suelo', t: 0, bufer: 0, porra: k ? 0 : 1, golpe: 0 } as never, dt); p.opacidad(1); });
  }
 },
};
const VISTAS: Record<string, [THREE.Vector3Tuple, THREE.Vector3Tuple]> = {
 lado: [[0, 1.0, 6.4], [0, 0.95, 0]], tres: [[5.2, 1.7, 5.6], [0, 0.9, 0]], frente: [[0, 1.0, 6.4], [0, 0.95, 0]], cerca: [[0.6, 1.5, 4.2], [0, 1.25, 0]], coches: [[0, 2.4, 17], [0, 0.8, 0]], coche: [[4.5, 1.9, 6], [0.3, 0.8, 0]],
};

function ver(o: Ver = {}): string {
 const modo = o.modo ?? 'gente', clave = JSON.stringify({ ...o, t: 0, vista: '' });
 if (clave !== hecho) {
  raiz.clear(); pasos = []; hecho = clave;
  MODOS[modo](o);
 }
 // Siempre desde el principio: el instante t sale igual se pida cuando se pida.
 const t = o.t ?? 0;
 if (clave !== hecho || true) { raiz.clear(); pasos = []; MODOS[modo](o); }
 for (let k = 0, n = Math.round(t * 60); k <= n; k++) for (const f of pasos) f(k ? 1 / 60 : 0, k / 60);
 const [desde, a] = VISTAS[o.vista ?? 'lado'];
 const w = lienzo.clientWidth, h = lienzo.clientHeight;
 renderer.setSize(w, h, false);
 camara.aspect = w / h; camara.position.set(...desde); camara.lookAt(...a); camara.updateProjectionMatrix();
 renderer.info.reset();
 contornos.render(renderer, escena, camara, false);
 return `${renderer.info.render.calls} dibujos · ${renderer.info.render.triangles} triángulos`;
}
/** Graba un sonido sin que suene y dice cómo es: cuánto dura, lo fuerte que es (RMS y pico) y por dónde anda de agudo (Hz, por cruces por cero). */
async function oir(que: string, valor = 1): Promise<{ dura: number; rms: number; pico: number; hz: number }> {
 const off = new OfflineAudioContext(1, 44100, 44100), s = new Sonidos({ crear: () => off as unknown as AudioContext, almacen: null, oculta: () => false, enDiferido: true });
 s.despertar();
 if (que === 'spray') s.rociar(valor); else s.sonar(que as Sonido, valor, 1);
 const d = (await off.startRendering()).getChannelData(0), fin = que === 'spray' ? d.length : d.findLastIndex(x => Math.abs(x) > 1e-4) + 1;
 let suma = 0, pico = 0, cruces = 0;
 for (let i = 1; i < fin; i++) { suma += d[i] * d[i]; pico = Math.max(pico, Math.abs(d[i])); if ((d[i] >= 0) !== (d[i - 1] >= 0)) cruces++; }
 return { dura: +(fin / 44100).toFixed(3), rms: +Math.sqrt(suma / Math.max(1, fin)).toFixed(4), pico: +pico.toFixed(3), hz: Math.round(cruces / 2 / (fin / 44100)) };
}
const q = new URLSearchParams(location.search);
(window as unknown as { banco: unknown }).banco = { ver, oir, figuraDe, ANDARES, SILUETAS };
document.title = ver({ modo: q.get('modo') ?? 'gente', t: Number(q.get('t') ?? 0), vista: q.get('vista') ?? 'lado' });
