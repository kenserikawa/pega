import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { Edificio } from '../../datos/lib/tipos.ts';
import type { Escena } from '../calle/escena.ts';
import type { Trazo } from '../calle/graffiti.ts';
import { type Sitio, tramos } from '../calle/pared.ts';
import { AJUSTES } from '../calle/ajustes.ts';
import { cabeCamara, crearMundo, libre } from '../calle/mundo.ts';
import { ve, enRuta, rutaPatrulla } from '../calle/patrulla.ts';
import { encuadreZona, enPantalla, puestoParaPintar, zonaParaPintar } from '../calle/zonas.ts';
import { zonaReal } from './zonaReal.ts';

test('encuadreZona: la zona entera cabe; en horizontal queda calle a un lado y en vertical va de frente', () => {
 for (const aspecto of [390 / 844, 768 / 1024, 1, 1280 / 800, 16 / 9, 844 / 390]) {
  const e = encuadreZona(aspecto, 65), n = `${aspecto.toFixed(2)} ${JSON.stringify(e)}`;
  for (const x of [-1, 1]) for (const y of [-0.75, 0.75]) {
   const [px, py] = enPantalla(e, aspecto, 65, x, y);
   assert.ok(Math.abs(px) <= 0.96 && Math.abs(py) <= 0.7, `${n}: ${px} ${py}`);
  }
  assert.ok(e.distancia < 4.5, n);
  if (aspecto > 1.2) { assert.ok(enPantalla(e, aspecto, 65, 1, 0)[0] <= 0.35, n); assert.ok(e.giro > 0.3, n); }
  if (aspecto < 1) assert.equal(e.giro, 0);
 }
});

test('puestoParaPintar: en toda la esquina la cámara cabe, el muñeco pisa libre y la patrulla lo ve', () => {
 const z = zonaReal(), m = crearMundo(z), r = rutaPatrulla(z), c = z.cruces.find(k => k.id === AJUSTES.esquina.cruce)!.p;
 let n = 0;
 const vistas = new Set<string>();
 for (let x = -28; x <= 28; x += 4) for (let y = -28; y <= 28; y += 4) {
  const p: [number, number] = [c[0] + x, c[1] + y];
  if (!libre(m, p)) continue;
  const q = zonaParaPintar(m, r, c, p, []);
  if (typeof q === 'string' || vistas.has(`${q.sitio.tramo.edificio}${q.sitio.tramo.indice}`)) continue;
  vistas.add(`${q.sitio.tramo.edificio}${q.sitio.tramo.indice}`);
  for (const aspecto of [390 / 844, 1280 / 800]) {
   const s = puestoParaPintar(m, q.sitio, p, encuadreZona(aspecto, 65)), t = `${p} ${aspecto.toFixed(2)}`;
   assert.ok(cabeCamara(m, [s.camara[0], s.camara[2]], s.camara[1], 0.2), `cámara ${t}`);
   assert.ok(libre(m, s.pies), `pies ${t}`);
   assert.ok(Array.from({ length: Math.floor(r.largo) }, (_, d) => d).some(d => ve(m, enRuta(r, d).p, s.pies)), `no se ve ${t}`);
   n++;
  }
 }
 assert.ok(n >= 10, String(n));
});

// ---------- el trazo, con los controles de verdad y una escena de mentira ----------
const g = globalThis as unknown as Record<string, unknown>;
const ventana = new EventTarget(), documento = Object.assign(new EventTarget(), { pointerLockElement: null });
g.addEventListener = ventana.addEventListener.bind(ventana);
g.removeEventListener = ventana.removeEventListener.bind(ventana);
g.document = documento;
g.Element ??= class {};
const { Controles } = await import('../calle/controles.ts');

const CASA: Edificio = { id: 'e', planta: [[50, 50], [60, 50], [60, 60], [50, 60], [50, 50]], plantas: 3, altura: 9.6 };
const SITIO: Sitio = { tramo: tramos(CASA)[0], s: 5, y: 1.25 };
function montar() {
 const camara = new THREE.PerspectiveCamera(65, 1, 0.1, 100);
 camara.position.set(55, 1.25, 47);
 camara.rotation.set(0, Math.PI, 0, 'YXZ'); // mira hacia +z, a la pared z = 50
 const enCurso: (Trazo | null)[] = [], ordenes: unknown[] = [];
 const escena = {
  modo: 'calle', volando: false, pegando: false, camara, alPaso: null as ((dt: number) => boolean) | null,
  calleActual: { p: [55, 48], rumbo: 1, cabeceo: 0 }, dejarDeMirar() {}, apuntarMano() {}, despertar() {},
  avanzarCalle: (o: unknown) => { ordenes.push(o); return false; },
  piezas: { enCurso: (_: Sitio, t: Trazo | null) => enCurso.push(t) },
 };
 const lienzo = Object.assign(new EventTarget(), { setPointerCapture() {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: 400, height: 400 }) });
 const c = new Controles(escena as unknown as Escena, lienzo as unknown as HTMLCanvasElement), trazos: Trazo[] = [];
 c.modoCrear = { sitio: SITIO, color: '#f96358', grosor: 50 };
 c.alTrazo = t => trazos.push(t);
 const evento = (tipo: string, x: number, y: number, id = 1) => lienzo.dispatchEvent(Object.assign(new Event(tipo), { clientX: x, clientY: y, pointerId: id, pointerType: 'touch', button: 0 }));
 return { c, escena, trazos, enCurso, ordenes, evento };
}

test('trazo: se ve mientras se pinta y se guarda uno al levantar el dedo', () => {
 const { trazos, enCurso, evento } = montar();
 evento('pointerdown', 200, 200); evento('pointermove', 250, 200); evento('pointermove', 250, 250);
 assert.equal(trazos.length, 0);
 assert.ok(enCurso.at(-1)!.puntos.length === 6);
 evento('pointerup', 250, 250);
 assert.equal(trazos.length, 1);
 const p = trazos[0].puntos;
 assert.ok(Math.abs(p[0]) <= 1 && Math.abs(p[1]) <= 1 && p[2] > 300 && Math.abs(p[3]) <= 5 && p[5] < -300, String(p));
 assert.equal(enCurso.at(-1), null);
});
test('trazo: un toque sin arrastrar guarda un punto', () => {
 const { trazos, evento } = montar();
 evento('pointerdown', 200, 200); evento('pointerup', 200, 200);
 assert.deepEqual(trazos.map(t => t.puntos.length), [2]);
});
test('trazo: si el sistema lo corta, se guarda lo pintado y el siguiente empieza limpio', () => {
 const { trazos, evento } = montar();
 evento('pointerdown', 200, 200); evento('pointermove', 260, 200); evento('pointercancel', 0, 0);
 evento('pointermove', 100, 100);
 evento('pointerdown', 150, 150); evento('pointerup', 150, 150);
 assert.deepEqual(trazos.map(t => t.puntos.length), [4, 2]);
});
test('trazo: un segundo dedo no hace nada', () => {
 const { trazos, evento } = montar();
 evento('pointerdown', 200, 200, 1); evento('pointerdown', 100, 100, 2); evento('pointermove', 90, 90, 2); evento('pointerup', 90, 90, 2);
 assert.equal(trazos.length, 0);
 evento('pointermove', 260, 200, 1); evento('pointerup', 260, 200, 1);
 assert.deepEqual(trazos.map(t => t.puntos.length), [4]);
});
test('trazo: al salirse de la zona se termina, y al volver empieza otro', () => {
 const { trazos, evento } = montar();
 evento('pointerdown', 200, 200); evento('pointermove', 260, 200); evento('pointermove', 399, 200); evento('pointermove', 260, 220); evento('pointermove', 200, 220); evento('pointerup', 200, 220);
 assert.deepEqual(trazos.map(t => t.puntos.length), [4, 4]);
});
test('trazo: soltarTrazo lo descarta', () => {
 const { c, trazos, enCurso, evento } = montar();
 evento('pointerdown', 200, 200); evento('pointermove', 260, 200); c.soltarTrazo(); evento('pointerup', 260, 200);
 assert.equal(trazos.length, 0);
 assert.equal(enCurso.at(-1), null);
});
test('crear: ni arrastrar ni las teclas mueven al muñeco o la cámara', () => {
 const { c, escena, ordenes, evento } = montar();
 evento('pointerdown', 200, 200); evento('pointermove', 300, 300); evento('pointerup', 300, 300);
 ventana.dispatchEvent(Object.assign(new Event('keydown', { cancelable: true }), { key: 'w' }));
 escena.alPaso!(0.1);
 assert.deepEqual(escena.calleActual, { p: [55, 48], rumbo: 1, cabeceo: 0 });
 assert.deepEqual((ordenes[0] as { dir: number[] }).dir, [0, 0]);
 c.destruir();
});
