// Los ocho gestos de la rueda, en bucle: el muñeco, las posturas, la luz y los contornos son los del juego.
import * as THREE from 'three';
import { DETRAS } from '../../src/calle/camara.ts';
import { EMOTES, type Emote, NOMBRE_EMOTE, type Vec3 } from '../../src/calle/emotes.ts';
import { Contornos, dosTonos, SOL } from '../../src/calle/estilo.ts';
import { Figuras } from '../../src/calle/figuras.ts';
import { Gestual } from '../../src/calle/gestual.ts';
import { ponerQuieto } from '../../src/calle/movimiento.ts';
import { Muneco } from '../../src/calle/muneco.ts';
import { PAPEL, SOMBRA, TINTA } from '../../src/calle/paleta.ts';
import { poseReposo } from '../../src/calle/poses.ts';

const DE_PIE = poseReposo(9), PASO = 1 / 60;
// Cuánto gira la cámara alrededor de él desde la del juego.
const VISTAS = [['de frente', Math.PI], ['de lado', Math.PI / 2], ['por detrás, como en el juego', 0]] as const;
const SOCIO: Vec3 = [0, 0, 1.15], CHOQUE_S = 7, LLEGA = 1.6, SE_VA = 5.6; // el otro del choque: dónde está, y cuándo pone la mano y la quita
const NOTA: Record<Emote, string> = { hola: 'bucle de 0,83 s', choque: 'el otro llega a los 1,6 s y se va a los 5,6', baile: 'bucle de 2 s', senala: 'la mirada va sola de un lado a otro', piensa: 'cambia de lado cada 5,5 s', disimula: 'el móvil, cada 4 s', aplaude: 'una palmada cada 0,3 s', risa: 'bucle de 1,5 s' };

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
const escena = new THREE.Scene(), camara = new THREE.PerspectiveCamera(42, 0.75, 0.1, 100), contornos = new Contornos(TINTA);
escena.background = new THREE.Color(PAPEL);
{
 const sol = new THREE.DirectionalLight('#ffffff', 0.55 * Math.PI), c = sol.shadow.camera;
 sol.position.set(...SOL); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); sol.shadow.bias = -0.0003; sol.shadow.normalBias = 0.025;
 c.left = c.bottom = -4; c.right = c.top = 4; c.near = 1; c.far = 300;
 const suelo = new THREE.Mesh(new THREE.CircleGeometry(30, 48).rotateX(-Math.PI / 2), new THREE.MeshToonMaterial({ color: '#f2f4fa', gradientMap: dosTonos() }));
 suelo.receiveShadow = true;
 escena.add(new THREE.AmbientLight(SOMBRA, Math.PI), sol, suelo);
}
const material = new THREE.MeshToonMaterial({ color: '#e2e2e2', gradientMap: dosTonos() });
const primero = (() => { const g = Muneco.crear(material); let r = g.next(); while (!r.done) r = g.next(); return r.value; })();
const figuras = new Figuras(primero.geometria);
function nuevo(): Muneco {
 const m = primero.gemelo(material.clone());
 m.llevar('pecho', Object.assign(new THREE.Mesh(figuras.complemento(1)!.geometria, Object.assign(figuras.cosas.clone(), { transparent: true })), { castShadow: true })); // la mochila
 m.grupo.visible = false;
 escena.add(m.grupo);
 return m;
}

class Celda {
 readonly cual: Emote;
 t = 0;
 private yo = nuevo();
 private gesto = new Gestual();
 /** El del choque: el otro, enfrente. */
 private otro: { m: Muneco; gesto: Gestual } | null;
 private lienzo: CanvasRenderingContext2D;
 private dice: HTMLElement;

 constructor(cual: Emote, titulo: string) {
  this.cual = cual;
  this.otro = cual === 'choque' ? { m: nuevo(), gesto: new Gestual() } : null;
  const s = document.createElement('section');
  s.innerHTML = `<div><h2></h2><small></small></div><canvas></canvas>`;
  s.querySelector('h2')!.textContent = titulo; this.dice = s.querySelector('small')!;
  this.lienzo = s.querySelector('canvas')!.getContext('2d')!;
  document.getElementById('celdas')!.append(s);
  this.gesto.poner(cual);
 }

 /** Lo quita y, al rato, lo vuelve a poner: para ver cómo sale y cómo entra. */
 quitar(): void { this.gesto.poner(null); setTimeout(() => { this.t = 0; this.gesto.poner(this.cual); }, 900); }

 avanzar(dt: number): void {
  this.t += dt;
  const u = this.t % CHOQUE_S, viene = !!this.otro && u >= LLEGA && u < SE_VA;
  if (this.otro) { this.otro.gesto.poner(viene ? 'choque' : null); this.otro.gesto.avanzar(dt, { socio: this.gesto.emote ? [0, 0, 0] : null }); }
  this.gesto.avanzar(dt, { mira: { giro: 0.75 * Math.sin(this.t * 0.9), alto: 0.12 + 0.5 * Math.sin(this.t * 0.6) }, socio: viene ? SOCIO : null });
 }

 dibujar(giro: number): void {
  const c = this.lienzo.canvas, w = c.clientWidth * Math.min(2, devicePixelRatio), h = c.clientHeight * Math.min(2, devicePixelRatio);
  if (!w || !h) return;
  if (c.width !== Math.round(w) || c.height !== Math.round(h)) { c.width = Math.round(w); c.height = Math.round(h); }
  this.yo.poner(this.gesto.pose(DE_PIE)); this.yo.colocar([0, 0, 0], 0); this.yo.grupo.visible = true;
  this.yo.grupo.updateMatrixWorld(true);
  this.gesto.mano(this.yo, [0, 0, 0], 0);
  if (this.otro) {
   const { m, gesto } = this.otro;
   m.poner(gesto.pose(DE_PIE)); m.colocar(SOCIO, Math.PI); m.grupo.visible = true;
   m.grupo.updateMatrixWorld(true);
   gesto.mano(m, SOCIO, Math.PI);
  }
  renderer.setSize(c.width, c.height, false);
  // La del juego en tercera persona (camara.ts), sin paredes con las que topar; girada, más cerca y a media altura.
  const s = Math.sin(giro), k = Math.cos(giro), medio = this.otro ? SOCIO[2] / 2 : 0;
  const lado = giro ? 0 : DETRAS.lado, cerca = giro ? 3.1 : DETRAS.distancia + 0.6, alto = giro ? 1.15 : DETRAS.altura;
  camara.position.set(-k * lado - s * cerca, alto, s * lado - k * cerca + medio);
  camara.rotation.set(giro ? -0.07 : -0.1, giro + Math.PI, 0, 'YXZ');
  camara.aspect = c.width / c.height; camara.updateProjectionMatrix();
  contornos.render(renderer, escena, camara, false);
  this.lienzo.drawImage(renderer.domElement, 0, 0);
  this.yo.grupo.visible = false;
  if (this.otro) this.otro.m.grupo.visible = false;
 }

 decir(s: string): void { this.dice.textContent = s; }
}

const boton = (id: string) => document.getElementById(id) as HTMLButtonElement, quieto = document.getElementById('quieto') as HTMLInputElement;
const pide = new URLSearchParams(location.hash.slice(1)), hoja = pide.get('hoja') as Emote | null;
let parado = false, vista = Math.max(0, Math.min(VISTAS.length - 1, Number(pide.get('vista') ?? 0))), antes = performance.now();
boton('vista').textContent = `Vista: ${VISTAS[vista][0]}`;
if (hoja && EMOTES.includes(hoja)) {
 // Una hoja de contactos: el mismo gesto en n momentos, cada uno contado desde cero a pasos fijos.
 const n = Number(pide.get('n') ?? 12), de = Number(pide.get('de') ?? 0), a = Number(pide.get('a') ?? 2);
 document.querySelector('h1')!.textContent = `${NOMBRE_EMOTE[hoja]}: de ${de} a ${a} s`;
 document.querySelector<HTMLElement>('.mandos')!.hidden = true; document.body.classList.add('hoja');
 const celdas = Array.from({ length: n }, (_, i) => {
  const t = de + ((a - de) * i) / Math.max(1, n - 1), c = new Celda(hoja, `${t.toFixed(2)} s`);
  for (let x = 0; x < t - 1e-9; x += PASO) c.avanzar(Math.min(PASO, t - x));
  return c;
 });
 requestAnimationFrame(() => requestAnimationFrame(() => { for (const c of celdas) c.dibujar(VISTAS[vista][1]); (window as unknown as { listo: boolean }).listo = true; }));
} else {
 const celdas = EMOTES.map((e, i) => new Celda(e, `${i + 1} · ${NOMBRE_EMOTE[e]}`));
 for (const c of celdas) c.decir(NOTA[c.cual]);
 const pausar = (si: boolean) => { parado = si; boton('pausa').textContent = si ? 'Seguir' : 'Pausa'; };
 boton('pausa').onclick = () => pausar(!parado);
 boton('quitar').onclick = () => { pausar(false); for (const c of celdas) c.quitar(); };
 boton('vista').onclick = () => { vista = (vista + 1) % VISTAS.length; boton('vista').textContent = `Vista: ${VISTAS[vista][0]}`; };
 quieto.onchange = () => ponerQuieto(quieto.checked);
 requestAnimationFrame(function sigue(ahora) {
  const dt = parado ? 0 : Math.min(0.1, Math.max(0, (ahora - antes) / 1000));
  antes = ahora;
  for (const c of celdas) { c.avanzar(dt); c.dibujar(VISTAS[vista][1]); }
  (window as unknown as { listo: boolean }).listo = true;
  requestAnimationFrame(sigue);
 });
}
