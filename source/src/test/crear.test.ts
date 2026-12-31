import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { Edificio } from '../../datos/lib/tipos.ts';
import type { Escena } from '../calle/escena.ts';
import { medidas, type Trazo } from '../calle/graffiti.ts';
import { marcasDeTrazo } from '../comun/marcas.ts';
import { enMundo, SEPARACION, type Sitio, tramos } from '../calle/pared.ts';
import { largo } from '../calle/extintor.ts';
import { AJUSTES } from '../calle/ajustes.ts';
import { cabeCamara, crearMundo, libre } from '../calle/mundo.ts';
import { camaraPintar, distanciaPintar, ocupaPintar, pasoLateral, puestoParaPintar, zonaParaPintar } from '../calle/zonas.ts';
import { componente } from './componente.ts';
import { zonaReal } from './zonaReal.ts';

test('distanciaPintar: la zona cabe entera, con pared alrededor, sin alejarse más de la cuenta; en horizontal cabe también el muñeco', () => {
 for (const zona of [{ ancho: 2, alto: 1.5 }, { ancho: 3, alto: 1.9 }]) for (const aspecto of [390 / 844, 768 / 1024, 1, 1280 / 800, 16 / 9, 844 / 390]) {
  const d = distanciaPintar(aspecto, 65, zona), x = zona.ancho / 2, y = zona.alto / 2, k = Math.tan((65 * Math.PI) / 360), n = `${aspecto.toFixed(2)} ${d}`;
  // Vista de lado y de frente, no pasa de lo que dicen los ajustes: queda pared a la vista por los cuatro lados.
  for (const lado of [1, -1, 0]) { const [a, b] = ocupaPintar(aspecto, 65, zona, d, lado); assert.ok(a <= AJUSTES.pintar.ancho + 1e-9 && b <= AJUSTES.pintar.alto + 1e-9, `${n} ${lado} ${a} ${b}`); }
  assert.ok(AJUSTES.pintar.ancho <= 0.8 && AJUSTES.pintar.alto <= 0.62);
  // Y no se aleja de más: al centímetro, llena lo que se le deja (en horizontal manda el muñeco).
  const [a, b] = ocupaPintar(aspecto, 65, zona, d - 0.02);
  if (aspecto <= 1.2) assert.ok(a > AJUSTES.pintar.ancho || b > AJUSTES.pintar.alto, `${n} de más`);
  assert.ok(d >= 1.5 && d < 5.5 * x, n);
  if (aspecto > 1.2) assert.ok((x + 0.4) / ((d - 0.65) * k * aspecto) <= 1.01 && d < 2.6 * x, n);
 }
});


test('puestoParaPintar: en San Bernardo y lejos de allí la cámara cabe y el muñeco pisa libre', () => {
 const z = zonaReal(), m = crearMundo(z);
 let n = 0, deLado = 0, derecha = 0;
 const vistas = new Set<string>();
 for (const c of [z.cruces.find(k => k.id === AJUSTES.esquina.cruce)!.p, ...z.cruces.map(k => k.p).slice(0, 3)]) for (let x = -28; x <= 28; x += 4) for (let y = -28; y <= 28; y += 4) {
  const p: [number, number] = [c[0] + x, c[1] + y];
  if (!libre(m, p)) continue;
  for (const aspecto of [390 / 844, 1280 / 800]) {
   const q = zonaParaPintar(m, p, [], mide => distanciaPintar(aspecto, 65, mide)), k = typeof q === 'string' ? '' : `${aspecto}${q.sitio.tramo.edificio}${q.sitio.tramo.indice}`;
   if (typeof q === 'string' || vistas.has(k)) continue;
   vistas.add(k);
   const s = puestoParaPintar(m, q.sitio, p, distanciaPintar(aspecto, 65, medidas(q.sitio))), t = `${p} ${aspecto.toFixed(2)}`;
   assert.ok(cabeCamara(m, [s.camara[0], s.camara[2]], s.camara[1], 0.2), `cámara ${t}`);
   assert.ok(libre(m, s.pies), `pies ${t}`);
   // La cámara mira al centro de la zona: de lado (a la derecha si cabe) y algo por encima o, si no cabe, de frente y a su altura.
   const { centro, normal: w } = enMundo(q.sitio.tramo, q.sitio.s, q.sitio.y, 0), cx = s.camara[0] - centro[0], cz = s.camara[2] - centro[2];
   const lateral = cx * w[1] - cz * w[0], fuera = cx * w[0] + cz * w[1], d = distanciaPintar(aspecto, 65, medidas(q.sitio));
   assert.deepEqual(s.mira, centro, `mira ${t}`);
   assert.ok(fuera > 1, `delante ${t}`);
   if (Math.abs(lateral) > 1e-6) {
    const [x, y, z] = camaraPintar(d, Math.sign(lateral));
    assert.ok(Math.abs(lateral - x) < 1e-6 && Math.abs(fuera - z) < 1e-6 && Math.abs(s.camara[1] - centro[1] - y) < 1e-9, `de lado ${t}`);
    deLado++; if (lateral > 0) derecha++;
   } else assert.ok(Math.abs(s.camara[1] - centro[1]) < 1e-9, `de frente ${t}`);
   // El muñeco sigue mirando a la pared.
   assert.ok(Math.abs(Math.sin(s.rumbo) + w[0]) < 1e-6 && Math.abs(Math.cos(s.rumbo) + w[1]) < 1e-6, `de frente ${t}`);
   // Con sitio, a la izquierda: la mano derecha queda del lado de la pintura.
   const l = medidas(q.sitio).ancho / 2 + AJUSTES.pintar.aparte, izquierda: [number, number] = [centro[0] - w[1] * l + w[0] * 0.65, centro[2] + w[0] * l + w[1] * 0.65];
   if (libre(m, izquierda)) assert.ok((s.pies[0] - centro[0]) * w[1] - (s.pies[1] - centro[2]) * w[0] < -1, `izquierda ${t}`);
   n++;
  }
 }
 assert.ok(n >= 10, String(n));
 // Casi siempre hay sitio para verla de lado, y casi siempre a la derecha.
 assert.ok(deLado >= n * 0.8 && derecha >= deLado * 0.7, `${deLado} ${derecha} de ${n}`);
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
 const mano: (number[] | null)[] = [], enCurso: (Trazo | null)[] = [], ordenes: unknown[] = [];
 const escena = {
  modo: 'calle', volando: false, pegando: false, camara, alPaso: null as ((dt: number) => boolean) | null,
  calleActual: { p: [55, 48], rumbo: 1, cabeceo: 0 }, dejarDeMirar() {}, ponerPincel() {}, apuntarMano: (p: number[] | null) => { mano.push(p); }, despertar() {},
  avanzarCalle: (o: unknown) => { ordenes.push(o); return false; },
  piezas: { enCurso: (id: string, _: Sitio, t: Trazo | null) => { assert.equal(id, 'g1'); enCurso.push(t); } },
 };
 const lienzo = Object.assign(new EventTarget(), { setPointerCapture() {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: 400, height: 400 }) });
 const c = new Controles(escena as unknown as Escena, lienzo as unknown as HTMLCanvasElement), trazos: Trazo[] = [];
 c.modoCrear = { id: 'g1', sitio: SITIO, color: '#f96358', grosor: 50 };
 c.alTrazo = t => trazos.push(t);
 const evento = (tipo: string, x: number, y: number, id = 1, pointerType = 'touch') => lienzo.dispatchEvent(Object.assign(new Event(tipo), { clientX: x, clientY: y, pointerId: id, pointerType, button: 0 }));
 return { c, escena, lienzo, mano, trazos, enCurso, ordenes, evento };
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
/** Un dedo inquieto: `n` puntos por la zona, con curvas cerradas. */
const garabato = (n: number, semilla: number) => Array.from({ length: n }, (_, i): [number, number] =>
 [200 + 55 * Math.sin(i / (7 + semilla)) + 18 * Math.sin(i * 0.9 + semilla), 200 + 35 * Math.cos(i / (11 + semilla)) + 14 * Math.cos(i * 1.1)]);
test('trazo: con la calle compartida se corta al pintar, y lo que se ve es lo que se guarda', () => {
 for (const semilla of [0, 1, 2, 3]) {
  const { c, trazos, enCurso, evento } = montar(), puntos = garabato(2500, semilla), vistos: Trazo[] = [];
  c.porMarcas = true;
  evento('pointerdown', ...puntos[0]);
  for (const p of puntos.slice(1)) {
   const antes = trazos.length, suyo = enCurso.at(-1)!;
   const copia = { ...suyo, puntos: [...suyo.puntos] };
   evento('pointermove', ...p);
   if (trazos.length > antes) vistos.push(copia);
   assert.ok(enCurso.at(-1), 'se sigue pintando');
  }
  evento('pointerup', 0, 0);
  assert.ok(trazos.length > 3, String(trazos.length));
  for (const [i, t] of trazos.entries()) {
   assert.equal(marcasDeTrazo('g', { edificio: 'e', tramo: 0, s: 5, y: 1.25, ancho: 2, alto: 1.5 }, t).length, 1, 'cada uno es una sola marca');
   if (i) assert.deepEqual(t.puntos.slice(0, 2), trazos[i - 1].puntos.slice(-2), 'sigue donde acaba el anterior');
   // las motas y los goteos dependen de dónde empieza y de lo que mide
   if (vistos[i]) assert.deepEqual(vistos[i].puntos.slice(0, 2).map(Math.round), t.puntos.slice(0, 2));
   if (vistos[i]) assert.deepEqual(vistos[i].puntos.slice(-2).map(Math.round), t.puntos.slice(-2));
  }
 }
});
test('trazo: sin compartir no se corta nunca', () => {
 const { trazos, evento } = montar(), [primero, ...puntos] = garabato(2500, 0);
 evento('pointerdown', ...primero);
 for (const p of puntos) evento('pointermove', ...p);
 evento('pointerup', 0, 0);
 assert.equal(trazos.length, 1);
 assert.ok(marcasDeTrazo('g', { edificio: 'e', tramo: 0, s: 5, y: 1.25, ancho: 2, alto: 1.5 }, trazos[0]).length > 3);
});
test('mano: con el ratón sigue al puntero sin pintar, solo dentro de la zona', () => {
 const { trazos, enCurso, mano, evento } = montar();
 evento('pointermove', 200, 200, 1, 'mouse'); evento('pointermove', 230, 200, 1, 'mouse'); evento('pointermove', 399, 200, 1, 'mouse');
 assert.equal(mano.length, 2);
 assert.ok(Math.abs(mano[0]![0] - 55) < 0.01 && Math.abs(mano[0]![1] - 1.25) < 0.01);
 assert.deepEqual([trazos.length, enCurso.length], [0, 0]);
});
test('teclado: Espacio mantenido pinta con el pincel; al soltarlo se guarda un trazo', () => {
 const { c, escena, trazos, enCurso, mano } = montar();
 const tecla = (tipo: string, key: string) => ventana.dispatchEvent(Object.assign(new Event(tipo, { cancelable: true }), { key }));
 tecla('keydown', 'd'); escena.alPaso!(0.1); tecla('keyup', 'd');
 assert.deepEqual([trazos.length, enCurso.length], [0, 0]);
 assert.ok(mano.length > 0, 'la mano sigue al pincel');
 tecla('keydown', ' '); escena.alPaso!(0.1); tecla('keydown', 'w'); escena.alPaso!(0.1); escena.alPaso!(0.1); tecla('keyup', 'w'); tecla('keyup', ' '); escena.alPaso!(0.1);
 assert.equal(trazos.length, 1);
 const p = trazos[0].puntos;
 assert.ok(Math.abs(p[0] - 80) <= 1 && p[1] === 0 && Math.abs(p.at(-1)! - 160) <= 1, String(p));
 tecla('keydown', ' '); escena.alPaso!(0.1); tecla('keyup', ' '); escena.alPaso!(0.1);
 assert.equal(trazos[1].puntos.length, 2, 'un toque es un punto');
 c.destruir();
});
test('rueda: al pintar cambia de boquilla, a saltos', () => {
 const { c, lienzo } = montar(), pasos: number[] = [];
 c.alBoquilla = n => pasos.push(n);
 const rueda = (deltaY: number) => lienzo.dispatchEvent(Object.assign(new Event('wheel', { cancelable: true }), { deltaY, clientX: 0, clientY: 0 }));
 rueda(-100); rueda(10); rueda(10); rueda(100);
 assert.deepEqual(pasos, [1, -1]);
 c.destruir();
});
test('trazo: soltarTrazo lo descarta', () => {
 const { c, trazos, enCurso, evento } = montar();
 evento('pointerdown', 200, 200); evento('pointermove', 260, 200); c.soltarTrazo(); evento('pointerup', 260, 200);
 assert.equal(trazos.length, 0);
 assert.equal(enCurso.at(-1), null);
});
test('trazo: si se deja de pintar a la fuerza a medio trazo, lo pintado hasta ahí se guarda, una sola vez', () => {
 const { c, escena, trazos, enCurso, evento } = montar();
 evento('pointerdown', 200, 200); evento('pointermove', 260, 200);
 (escena as unknown as { alDejarDePintar: () => void }).alDejarDePintar();
 assert.equal(trazos.length, 1);
 assert.equal(enCurso.at(-1), null);
 (escena as unknown as { alDejarDePintar: () => void }).alDejarDePintar(); evento('pointermove', 280, 200); evento('pointerup', 280, 200);
 assert.equal(trazos.length, 1);
 c.destruir();
});
test('trazo: si la vista se desmonta a medio trazo, se guarda antes de soltar los controles', () => {
 const { c, trazos, evento } = montar();
 evento('pointerdown', 200, 200); evento('pointermove', 260, 200); c.destruir();
 assert.equal(trazos.length, 1);
});
test('trazo: salir con Esc a medio trazo lo descarta, y lo que venga después ya no lo guarda', () => {
 const { c, escena, trazos, evento } = montar();
 evento('pointerdown', 200, 200); evento('pointermove', 260, 200);
 c.soltarTrazo(); // lo que hace Esc; luego la escena deja de pintar
 (escena as unknown as { alDejarDePintar: () => void }).alDejarDePintar(); c.guardarTrazo(); evento('pointerup', 260, 200);
 assert.equal(trazos.length, 0);
 c.destruir();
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
test('pasoLateral: el muñeco va detrás de la mano, sin moverse por cada trazo corto', () => {
 const seguir = (x: number, mano: number, s = 2) => { for (let t = 0; t < s; t += 1 / 60) x = pasoLateral(x, mano, 1 / 60); return x; };
 for (const mano of [-0.95, -0.3, 0.4, 0.95]) {
  const x = seguir(-1.15, mano), alcance = mano - x;
  assert.ok(alcance > 0 && alcance < 0.5, `${mano}: la mano a ${alcance} m a su derecha`);
  assert.equal(pasoLateral(x, mano + 0.02 * (alcance > 0.2 ? -1 : 1), 1 / 60), x, 'quieto si la mano ya le queda cómoda');
 }
 assert.ok(pasoLateral(-1, 1, 1 / 60) + 1 < 0.08, 'sin saltos');
});

const { pintar } = await componente('calle/Crear.tsx');
const PANEL = { numeros: true, color: '#16151c', grosor: 50, alColor() {}, alBoquilla() {} };
test('al pintar con boceto se ve cuánto se lleva, qué hoja es y, si ya está empezada, «Dejarla»', () => {
 const a = pintar('Crear', { ...PANEL, hoja: { nombre: 'Hoja 2', cambiar: null, valor: 0.62, dejar() {} } });
 assert.match(a, /62 %/); assert.match(a, /Hoja 2/); assert.match(a, /Dejarla/);
 const b = pintar('Crear', { ...PANEL, hoja: { nombre: 'Mano alzada', cambiar() {}, valor: null, dejar: null } });
 assert.match(b, /<button[^>]*>[^<]*Mano alzada/); assert.doesNotMatch(b, /Dejarla| %/);
 assert.doesNotMatch(pintar('Crear', { ...PANEL, hoja: null }), /calle-crear-hoja/);
});
test('el porcentaje no dice 80 % antes de estar terminada', () => {
 assert.match(pintar('Crear', { ...PANEL, hoja: { nombre: 'Hoja 2', cambiar: null, valor: 0.799, dejar: null } }), /79 %/);
});

// ---------- con el extintor ----------
const ALTA: Sitio = { tramo: tramos({ ...CASA, altura: 12 })[0], s: 5, y: 3.5, ancho: 6, alto: 6 };
function conExtintor(mm: number, admite = () => true) {
 const x = montar(), gasto = { queda: mm, agotado: 0 }, corridas: [number, number][] = [], centro = { x: 0, y: 0 };
 x.escena.camara.position.set(55, 3.5, 45);
 Object.assign(x.escena, { moverEncuadre: (dx: number, dy: number) => { corridas.push([dx, dy]); x.escena.camara.position.y += dy * 0.1; centro.x += dx * 100; centro.y += dy * 100; return !!(dx || dy); }, centroEncuadre: () => [centro.x, centro.y] });
 x.c.modoCrear = { id: 'g1', sitio: ALTA, color: '#f96358', grosor: AJUSTES.extintor.grosor, chorro: { admite, queda: () => gasto.queda, gasta: n => { gasto.queda = Math.max(0, gasto.queda - n); }, agota: () => { gasto.agotado++; } } };
 return { ...x, gasto, corridas, centro };
}
test('extintor: cada trozo se guarda al llegar a los 3 m, con el último punto repetido, y gasta lo que mide', () => {
 const { trazos, enCurso, evento, gasto } = conExtintor(40_000);
 evento('pointerdown', 60, 200);
 for (let k = 0; k < 4; k++) { evento('pointermove', 340, 200); evento('pointermove', 60, 200); }
 assert.ok(trazos.length >= 3 && enCurso.at(-1), 'se sigue pintando');
 evento('pointerup', 60, 200);
 const mide = trazos.map(t => largo(t.puntos));
 assert.ok(mide.every(l => l <= 3000), String(mide));
 trazos.slice(1).forEach((t, i) => assert.deepEqual(t.puntos.slice(0, 2), trazos[i].puntos.slice(-2)));
 assert.ok(Math.abs(mide.reduce((a, b) => a + b) - (40_000 - gasto.queda)) < 20, `${mide} ${gasto.queda}`);
 assert.ok(trazos.every(t => t.grosor === 240 && marcasDeTrazo('g', { edificio: 'e', tramo: 0, s: 5, y: 3.5, ancho: 6, alto: 6 }, t).length === 1));
});
test('extintor: al acabarse la pintura el trazo termina ahí y lo dice una vez; seguir arrastrando no pinta', () => {
 const { trazos, enCurso, evento, gasto } = conExtintor(1000);
 evento('pointerdown', 60, 200); evento('pointermove', 340, 200); evento('pointermove', 60, 200); evento('pointerup', 60, 200);
 assert.equal(trazos.length, 1); assert.ok(Math.abs(largo(trazos[0].puntos) - 1000) < 2);
 assert.deepEqual([gasto.queda, gasto.agotado, enCurso.at(-1)], [0, 1, null]);
 evento('pointerdown', 60, 200); evento('pointerup', 60, 200);
 assert.deepEqual([trazos.length, gasto.agotado], [1, 2], 'sin pintura no sale ni un punto');
});
test('extintor: si la pieza no admite más, ni se empieza ni se gasta', () => {
 let caben = 2;
 const { trazos, evento, gasto } = conExtintor(40_000, () => caben-- > 0);
 evento('pointerdown', 60, 200); for (let k = 0; k < 4; k++) { evento('pointermove', 340, 200); evento('pointermove', 60, 200); } evento('pointerup', 60, 200);
 assert.equal(trazos.length, 2);
 assert.ok(Math.abs(largo([...trazos[0].puntos]) + largo(trazos[1].puntos) - (40_000 - gasto.queda)) < 10);
});
test('extintor: W y S corren el encuadre y no el pincel; las flechas, el pincel', () => {
 const { c, escena, corridas, mano, trazos } = conExtintor(40_000);
 const tecla = (tipo: string, key: string) => ventana.dispatchEvent(Object.assign(new Event(tipo, { cancelable: true }), { key }));
 tecla('keydown', 'w'); escena.alPaso!(0.1); tecla('keyup', 'w');
 assert.deepEqual([corridas.at(-1), mano.length], [[0, 1], 0]);
 tecla('keydown', 's'); escena.alPaso!(0.1); tecla('keyup', 's');
 assert.deepEqual(corridas.at(-1), [0, -1]);
 tecla('keydown', 'ArrowRight'); escena.alPaso!(0.1); tecla('keyup', 'ArrowRight');
 assert.ok(mano.length > 0); escena.alPaso!(0.1);
 assert.deepEqual([corridas.at(-1), trazos.length], [[0, 0], 0]);
 c.destruir();
});
test('extintor: con el dedo quieto cerca del borde de arriba, el encuadre sube y el trazo con él', () => {
 const { c, escena, corridas, trazos, evento } = conExtintor(40_000);
 evento('pointerdown', 200, 200); escena.alPaso!(0.1);
 assert.deepEqual(corridas.at(-1), [0, 0]);
 evento('pointermove', 200, 40);
 for (let k = 0; k < 3; k++) escena.alPaso!(0.1);
 assert.deepEqual(corridas.at(-1), [0, 1]);
 evento('pointerup', 200, 40);
 // Lo que marcaba el dedo al llegar al borde (la cámara a 5 m de la pared), y 10 cm más por cada uno de los tres pasos.
 const alLlegar = (5 - SEPARACION) * (1 - 40 / 200) * Math.tan((32.5 * Math.PI) / 180) * 1000;
 assert.ok(Math.abs(trazos[0].puntos.at(-1)! - (alLlegar + 300)) < 10, `${trazos[0].puntos} ${alLlegar}`);
 c.destruir();
});
const teclear = (tipo: string, key: string) => ventana.dispatchEvent(Object.assign(new Event(tipo, { cancelable: true }), { key }));
test('extintor: tras subir 2 m con W, Espacio pinta en el centro del encuadre, no donde estaba al entrar', () => {
 const { c, escena, trazos } = conExtintor(40_000);
 escena.alPaso!(0.1);
 teclear('keydown', 'w'); for (let k = 0; k < 20; k++) escena.alPaso!(0.1); teclear('keyup', 'w');
 teclear('keydown', ' '); escena.alPaso!(0.1); teclear('keyup', ' '); escena.alPaso!(0.1);
 assert.deepEqual(trazos.map(t => t.puntos), [[0, 2000]]);
 c.destruir();
});
test('extintor: con el ratón quieto el pincel también sube con el encuadre, y el joystick vale igual', () => {
 const { c, escena, trazos, evento } = conExtintor(40_000);
 evento('pointermove', 240, 200, 1, 'mouse');
 c.joystick(0, 1); for (let k = 0; k < 10; k++) escena.alPaso!(0.1); c.joystick(0, 0);
 teclear('keydown', ' '); escena.alPaso!(0.1); teclear('keyup', ' '); escena.alPaso!(0.1);
 const [x, y] = trazos[0].puntos;
 assert.ok(x > 500 && Math.abs(y - 1000) <= 1, String([x, y]));
 c.destruir();
});
test('extintor: pintando con el teclado, W mueve la vista y no el trazo; el siguiente sale ya del centro', () => {
 const { c, escena, trazos, centro } = conExtintor(40_000);
 teclear('keydown', ' '); escena.alPaso!(0.1);
 teclear('keydown', 'w'); for (let k = 0; k < 10; k++) escena.alPaso!(0.1); teclear('keyup', 'w');
 teclear('keyup', ' '); escena.alPaso!(0.1);
 assert.deepEqual(trazos[0].puntos, [0, 0]);
 teclear('keydown', ' '); escena.alPaso!(0.1); teclear('keyup', ' '); escena.alPaso!(0.1);
 assert.deepEqual(trazos[1].puntos, [Math.round(centro.x), Math.round(centro.y)]);
 assert.ok(centro.y >= 1000 - 1e-6);
 c.destruir();
});
test('extintor: un toque gasta 24 cm; un trazo más largo, lo que mide; y sin 24 cm no sale nada', () => {
 const { trazos, evento, gasto } = conExtintor(1000);
 evento('pointerdown', 200, 200); evento('pointerup', 200, 200);
 assert.deepEqual([trazos.length, gasto.queda], [1, 760]);
 evento('pointerdown', 200, 200); evento('pointermove', 230, 200); evento('pointerup', 230, 200);
 const mide = largo(trazos[1].puntos);
 assert.ok(mide > 240 && Math.abs(760 - gasto.queda - mide) < 2, `${mide} ${gasto.queda}`);
 gasto.queda = 239;
 evento('pointerdown', 200, 200); evento('pointerup', 200, 200);
 assert.deepEqual([trazos.length, gasto.queda, gasto.agotado], [2, 239, 1]);
});
test('extintor: el borde de abajo cuenta desde donde empieza la paleta', () => {
 const { c, escena, corridas, evento } = conExtintor(40_000);
 c.libreHasta = () => 300;
 evento('pointerdown', 200, 250); escena.alPaso!(0.1);
 assert.deepEqual(corridas.at(-1), [0, 0]);
 evento('pointermove', 200, 270); escena.alPaso!(0.1);
 assert.deepEqual(corridas.at(-1), [0, -1]);
 c.destruir();
});
