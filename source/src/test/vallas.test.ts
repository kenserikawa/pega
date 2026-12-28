import { test } from 'node:test';
import assert from 'node:assert/strict';
import { distanciaASegmento } from '../../datos/lib/plano.ts';
import type { Punto } from '../../datos/lib/tipos.ts';
import { AJUSTES } from '../calle/ajustes.ts';
import { crearJugador } from '../calle/fisica.ts';
import { alturaSuelo, bajadaHacia, crearMundo, cruzaValla, libre, moverCuerpo, puntosDeAcera, recintoEn, salidaDe, sitioDePie, vistaLibre } from '../calle/mundo.ts';
import { pasosReaparicion, Patrulla } from '../calle/patrulla.ts';
import { Persecucion } from '../calle/persecucion.ts';
import { RECINTOS, VALLAS } from '../calle/recintosMalasana.ts';
import { crearRed, rutaHasta } from '../calle/red.ts';
import { pasosCarriles } from '../calle/trafico.ts';
import { distanciaPintar, posterAMano, puestoParaPegar, puestoParaPintar, zonaParaPintar } from '../calle/zonas.ts';
import { medidas } from '../calle/graffiti.ts';
import { enMundo, sitioTocado } from '../calle/pared.ts';
import { zonaReal } from './zonaReal.ts';

const Z = zonaReal(), M = crearMundo(Z, VALLAS, RECINTOS), SIN = crearMundo(Z), PATIO: Punto = [-19, 34];
const lejos = (a: Punto, b: Punto) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/** Puntos libres a `d` m de cada valla, cada 2 m, con el de enfrente. */
function* juntoAVallas(d: number): Generator<{ p: Punto; q: Punto; n: Punto }> {
 for (const [a, b] of VALLAS) {
  const l = lejos(a, b), u: Punto = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], n: Punto = [-u[1], u[0]];
  for (let t = 0.6; t < l - 0.5; t += 2) for (const s of [1, -1]) {
   const en = (k: number): Punto => [a[0] + u[0] * t + n[0] * s * k, a[1] + u[1] * t + n[1] * s * k];
   if (libre(M, en(d)) && libre(M, en(-d))) yield { p: en(d), q: en(-d), n: [-n[0] * s, -n[1] * s] };
  }
 }
}

test('vallas: el cuerpo no cabe a menos de 0,4 m, y la vista pasa', () => {
 let n = 0;
 for (const { p, q, n: u } of juntoAVallas(0.6)) {
  assert.equal(libre(M, [p[0] + u[0] * 0.3, p[1] + u[1] * 0.3]), false);
  assert.ok(vistaLibre(M, p, q, 1.2) >= 1.2);
  assert.equal(cruzaValla(M, p, q), true);
  assert.equal(cruzaValla(M, p, p), false);
  n++;
 }
 assert.ok(n > 300, String(n));
});
test('vallas: corriendo contra ellas, de frente o de lado, no se cruzan', () => {
 for (const { p, n: u } of juntoAVallas(0.6)) for (const giro of [0, 0.7, -0.7]) {
  const c = Math.cos(giro), s = Math.sin(giro), v: Punto = [(u[0] * c - u[1] * s) * 8 / 30, (u[0] * s + u[1] * c) * 8 / 30];
  let r = p;
  for (let k = 0; k < 10; k++) { const antes = r; r = moverCuerpo(M, r, v); assert.equal(cruzaValla(M, antes, r), false, `${p} ${giro}`); }
 }
});
test('vallas: quien cae pegado a una se levanta en su lado', () => {
 for (const { p, n: u } of juntoAVallas(0.6)) {
  const q: Punto = [p[0] + u[0] * 0.55, p[1] + u[1] * 0.55]; // a 5 cm de la reja
  assert.equal(cruzaValla(M, p, sitioDePie(M, q)), false, String(p));
 }
});
test('vallas: pintando o pegando junto a una no se cruza al otro lado', () => {
 let pega = 0, pinta = 0;
 for (const d of [0.6, 1.5]) for (const { p } of juntoAVallas(d)) {
  const a = posterAMano(M, p), b = zonaParaPintar(M, p, []);
  if (a) { pega++; assert.equal(cruzaValla(M, p, puestoParaPegar(M, a.sitio, p)), false, `pegar ${p}`); const c = enMundo(a.sitio.tramo, a.sitio.s, a.sitio.y, 0.02).centro; assert.equal(cruzaValla(M, p, [c[0], c[2]]), false, `póster ${p}`); }
  if (typeof b !== 'string') { pinta++; assert.equal(cruzaValla(M, p, puestoParaPintar(M, b.sitio, p, distanciaPintar(1.6, 65, medidas(b.sitio))).pies), false, `pintar ${p}`); }
  // Tocando una pared del otro lado de la reja.
  const s = SIN && posterAMano(SIN, p);
  if (!s) continue;
  const c = enMundo(s.sitio.tramo, s.sitio.s, s.sitio.y, 0.02).centro;
  if (cruzaValla(M, p, [c[0], c[2]])) assert.equal(sitioTocado(M, p, c, s.sitio.tramo.normal), 'reja');
 }
 assert.ok(pega > 100 && pinta > 100, `${pega} ${pinta}`);
});
test('recintos: dentro no hay acera a la que bajar ni donde aparezca gente', () => {
 assert.notEqual(recintoEn(M, PATIO), null);
 assert.equal(recintoEn(SIN, PATIO), null);
 for (const q of puntosDeAcera(M, PATIO, 25)) assert.equal(recintoEn(M, q), null, String(q));
 for (const r of RECINTOS) for (const s of r.salidas) { const b = bajadaHacia(M, s, 0); if (b) assert.equal(recintoEn(M, b.p), null); }
 const s = salidaDe(M, PATIO)!;
 assert.equal(recintoEn(M, s), null);
 assert.ok(libre(M, s));
 assert.equal(salidaDe(M, s), null);
});
test('coches: ni el tráfico ni la patrulla cruzan vallas ni entran en recintos', () => {
 const g = pasosCarriles(Z, M);
 let r = g.next();
 while (!r.done) r = g.next();
 assert.ok(r.value.length > 100);
 const mal = (a: Punto, b: Punto) => cruzaValla(M, a, b) || recintoEn(M, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]) !== null;
 for (const c of r.value) assert.equal(mal(c.a, c.b), false, `${c.a} ${c.b}`);
 const red = crearRed(Z, M);
 for (const x of RECINTOS) {
  const ruta = rutaHasta(red, M, x.salidas[0]);
  assert.ok(ruta, String(x.salidas[0]));
  for (let i = 1; i < ruta!.puntos.length; i++) assert.equal(mal(ruta!.puntos[i - 1], ruta!.puntos[i]), false);
 }
});
/** Un sitio junto a la reja del patio, por la calle (`p`) y por dentro (`q`). */
const enLaReja = () => { const c = [...juntoAVallas(0.42)].filter(x => recintoEn(M, x.q) === recintoEn(M, PATIO) && recintoEn(M, x.p) === null); return c[Math.floor(c.length / 2)]; };
test('vigilante: a través de la reja no te coge ni la trepa, y se rinde como si no te viera', () => {
 // En medio de la reja: en la punta, por la esquina del edificio, se asoma y te vuelve a ver un momento.
 for (const aturdido of [false, true]) {
  const { p, q } = enLaReja(), x = new Persecucion(M, p, AJUSTES.policia, false);
  x.desde(crearJugador(M, q, 0));
  if (aturdido) x.aturdir(0, AJUSTES.latas.aturde);
  let fin: string | null = null, t = 0;
  for (; t < 20 && !fin; t += 1 / 30) { fin = x.avanzar(1 / 30, p, [0, 0]); assert.notEqual(recintoEn(M, x.agentes[0].p), null); }
  assert.equal(fin, 'perdido');
  assert.ok(t < AJUSTES.policia.sinVerte + 2, String(t));
 }
});
test('policía: si te ve al otro lado de la reja, la trepa y te coge; tarda lo mismo que tú y no la atraviesa', () => {
 const { p, q, n } = enLaReja(), yo: Punto = [q[0] + n[0] * 2, q[1] + n[1] * 2], x = new Persecucion(M, yo);
 assert.ok(libre(M, yo));
 x.desde(crearJugador(M, p, 0));
 let fin: string | null = null, t = 0, trepa = 0, alto = 0, antes = x.agentes[0];
 for (; t < 20 && !fin; t += 1 / 30) {
  fin = x.avanzar(1 / 30, yo, [0, 0]);
  const a = x.agentes[0];
  if (a.trepa !== undefined) { trepa += 1 / 30; alto = Math.max(alto, a.y - alturaSuelo(M, a.p)); assert.notEqual(fin, 'atrapado'); }
  if (cruzaValla(M, antes.p, a.p)) assert.ok(a.trepa !== undefined, 'solo se cruza trepando');
  assert.ok(lejos(antes.p, a.p) < 0.4, 'sin saltos');
  antes = a;
 }
 assert.equal(fin, 'atrapado');
 assert.ok(Math.abs(trepa - AJUSTES.sigilo.trepar) < 0.1, String(trepa));
 assert.ok(alto > 1.5, String(alto));
 // Y vuelve por donde vino, trepándola otra vez.
 for (t = 0; t < 20 && !x.volver(1 / 30); t += 1 / 30) if (x.agentes[0]) antes = x.agentes[0];
 assert.ok(t < 20);
 assert.equal(recintoEn(M, antes.p), null);
 assert.equal(antes.trepa, undefined);
});
test('patrulla: pintando dentro de cualquier recinto, se bajan, trepan y te cogen, y luego se van', () => {
 const red = crearRed(Z, M), mal: string[] = [];
 let n = 0;
 for (const r of RECINTOS) {
  const j = Math.floor(r.filas.length / 2), f = r.filas[j], p: Punto = [(r.x0 + f[0] + Math.floor(f[1] / 2)) / 2, (r.z0 + j) / 2];
  if (!libre(M, p)) continue;
  n++;
  const x = new Patrulla(M, q => rutaHasta(red, M, salidaDe(M, q) ?? q), () => 0, [0, 0]), visto: string[] = [];
  let t = 0;
  for (; t < 60 && !visto.includes('atrapado') && !visto.includes('escapas'); t += 1 / 30) visto.push(...x.avanzar(1 / 30, { p, v: [0, 0], creando: true }));
  if (!visto.includes('atrapado')) { mal.push(`${p.map(Math.round)}: ${visto}`); continue; }
  for (t = 0; t < 120 && (x.estado.fase !== 'calma' || x.estado.agentes.length || x.estado.coche); t += 1 / 30) x.avanzar(1 / 30, { p: r.salidas[0], v: [0, 0], creando: false });
  if (t >= 120) mal.push(`${p.map(Math.round)}: no se van`);
 }
 assert.ok(n > 10, String(n));
 assert.deepEqual(mal, []);
});
test('policía secreta: si acaba dentro de un recinto, sale antes de volver a ser un transeúnte', () => {
 const { p, q, n } = enLaReja(), yo: Punto = [q[0] + n[0] * 2, q[1] + n[1] * 2], x = new Patrulla(M, () => null);
 x.secreta(crearJugador(M, p, 0), yo);
 const visto: string[] = [];
 let suelto = null;
 for (let t = 0; t < 40 && !suelto; t += 1 / 30) { visto.push(...x.avanzar(1 / 30, { p: yo, v: [0, 0], creando: false })); suelto = x.soltar(); }
 assert.deepEqual(visto, ['atrapado', 'pillado']);
 assert.ok(suelto && recintoEn(M, suelto.p) === null && libre(M, suelto.p) && suelto.trepa === undefined);
});
test('reaparecer: desde dentro de cualquier recinto se acaba fuera', () => {
 for (const r of RECINTOS) {
  const j = Math.floor(r.filas.length / 2), f = r.filas[j], p: Punto = [(r.x0 + f[0] + Math.floor(f[1] / 2)) / 2, (r.z0 + j) / 2];
  assert.notEqual(recintoEn(M, p), null);
  const g = pasosReaparicion(M, p, p);
  let x = g.next();
  while (!x.done) x = g.next();
  assert.equal(recintoEn(M, x.value), null, String(p));
  assert.ok(libre(M, x.value));
 }
});
