// Mide la dificultad de la patrulla con el código real, sin navegador. Desde source/:
//   node --experimental-strip-types herramientas/simular-patrulla.ts quieto [--cada 1] [--parte 0/8]
//   node --experimental-strip-types herramientas/simular-patrulla.ts huir --cada 40 --reaccion 1 [--parte 0/8]
// quieto: en cuántas paredes no te cogen aunque te quedes. huir: cuántas huidas salen bien, con una persona que corre por el
// camino más corto hasta un sitio lejano, elegido entre 6 bien separados. --cada n: una pared de cada n. --parte k/n reparte el trabajo.
// --motos: vienen siempre en moto. --bici: quien huye va en bici (y entonces también vienen en moto).
// --uno: en cuanto se bajan, otro jugador se lleva a uno. --cebo: no viene patrulla; te ve pintar, a unos 20 m, uno de los que perseguían a otro.
// --calor n: con ese calor (de 0 a 4) desde el aviso hasta el final; no cambia cuánto vienen en moto, que es cosa de --motos.
// A los --segundos (45) para y cuenta lo hecho («de» dice cuántas eran).
import type { Punto } from '../datos/lib/tipos.ts';
import { AJUSTES } from '../src/calle/ajustes.ts';
import { crearJugador, ESPRINTAR, type Orden, pasoJugador, QUIETO } from '../src/calle/fisica.ts';
import { crearMundo, libre } from '../src/calle/mundo.ts';
import { tramos } from '../src/calle/pared.ts';
import { Patrulla, type Suceso } from '../src/calle/patrulla.ts';
import { seVe } from '../src/calle/persecucion.ts';
import { pasoRodar, RODADAS } from '../src/calle/rodar.ts';
import { Stamina } from '../src/calle/stamina.ts';
import { crearRed, rutaHasta } from '../src/calle/red.ts';
import { puestoParaPintar, zonaParaPintar } from '../src/calle/zonas.ts';
import { zonaReal } from '../src/test/zonaReal.ts';

const args = process.argv.slice(2), opcion = (n: string, d: string) => { const i = args.indexOf(n); return i < 0 ? d : args[i + 1]; };
const Z = zonaReal(), M = crearMundo(Z), RED = crearRed(Z), rutas = new Map<string, ReturnType<typeof rutaHasta>>();
const rutaDe = (p: Punto) => { const k = p.join(); if (!rutas.has(k)) rutas.set(k, rutaHasta(RED, M, p)); return rutas.get(k)!; };
const lejos = (a: Punto, b: Punto) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const MOTOS = args.includes('--motos'), BICI = args.includes('--bici'), UNO = args.includes('--uno'), CEBO = args.includes('--cebo'), CALOR = Number(opcion('--calor', '0')), DT = 1 / 30, CELDA = 0.5, LEJOS = 200;

/** Un punto delante de cada pared en la que cabe la zona, cada 6 m como mucho. */
export function delante(): Punto[] {
 const r: Punto[] = [];
 for (const e of Z.edificios) for (const t of tramos(e, M.terreno)) {
  if (t.largo < 2.1) continue;
  const n = Math.max(1, Math.floor(t.largo / 6));
  for (let i = 0; i < n; i++) {
   const k = (i + 0.5) / n, p: Punto = [t.a[0] + (t.b[0] - t.a[0]) * k + t.normal[0], t.a[1] + (t.b[1] - t.a[1]) * k + t.normal[1]];
   if (libre(M, p)) r.push(p);
  }
 }
 return r;
}
/** Dónde se planta quien pinta ahí; null si no se puede pintar. */
export function puesto(p: Punto): Punto | null {
 const q = zonaParaPintar(M, p, []);
 return typeof q === 'string' ? null : puestoParaPintar(M, q.sitio, p, 2.5).pies;
}

const pisable = new Map<number, boolean>();
const clave = (i: number, j: number) => (i + 8192) * 16384 + j + 8192;
const centro = (k: number): Punto => [(Math.floor(k / 16384) - 8192) * CELDA, ((k % 16384) - 8192) * CELDA];
const sePisa = (k: number) => { let v = pisable.get(k); if (v === undefined) pisable.set(k, v = libre(M, centro(k))); return v; };
/** Hasta 6 huidas de `metros` andando, en direcciones distintas. Ninguna, si es un patio del que no se sale. */
export function huidas(desde: Punto, metros = LEJOS): Punto[][] {
 const k0 = clave(Math.round(desde[0] / CELDA), Math.round(desde[1] / CELDA)), D = new Map([[k0, 0]]), antes = new Map<number, number>(), cubos: number[][] = [[k0]], fin: number[] = [];
 for (let q = 0; q < cubos.length; q++) for (const k of cubos[q] ?? []) {
  const d = D.get(k)!;
  if (Math.floor(d / CELDA) < q) continue;
  if (d >= metros) { fin.push(k); continue; }
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
   if (!a && !b) continue;
   const v = k + a * 16384 + b, w = d + CELDA * Math.hypot(a, b);
   if (w >= (D.get(v) ?? Infinity) - 1e-6 || !sePisa(v)) continue;
   D.set(v, w); antes.set(v, k); (cubos[Math.floor(w / CELDA)] ??= []).push(v);
  }
 }
 const metas: number[] = [];
 while (metas.length < 6 && fin.length) {
  const k = metas.length ? fin.reduce((x, y) => (Math.min(...metas.map(m => lejos(centro(m), centro(y)))) > Math.min(...metas.map(m => lejos(centro(m), centro(x)))) ? y : x)) : fin[0];
  if (metas.some(m => lejos(centro(m), centro(k)) < 25)) break;
  metas.push(k);
 }
 return metas.map(m => { const c: Punto[] = []; for (let k: number | undefined = m; k !== undefined; k = antes.get(k)) c.push(centro(k)); return c.reverse(); });
}
/** ¿Se va recto de a a b sin tropezar? */
function recto(a: Punto, b: Punto): boolean {
 const d = lejos(a, b);
 for (let u = 0.3; u < d; u += 0.3) if (!libre(M, [a[0] + ((b[0] - a[0]) * u) / d, a[1] + ((b[1] - a[1]) * u) / d])) return false;
 return true;
}

/** Una patrulla desde el aviso. `camino` null: se queda. Devuelve cómo acaba y a los cuántos segundos. */
export function partida(pies: Punto, azar: number, camino: Punto[] | null, reaccion: number, poli: Punto | null = null): { fin: Suceso | 'nada'; t: number } {
 const x = new Patrulla(M, rutaDe, () => azar, [0, 0]);
 if (MOTOS) x.conMotos = 1;
 x.calor = CALOR;
 const stamina = new Stamina();
 let j = crearJugador(M, pies, 0), k = 0, meta = 0, mira = 0, avisado = false;
 for (let t = 0; t < 60; t += avisado ? DT : 0) {
  let o: Orden = QUIETO;
  if (avisado && camino && t >= reaccion) {
   if (t >= mira || lejos(j.p, camino[k]) < 1) {
    mira = t + 0.25; // cada cuánto levanta la vista: va recto al punto más lejano del camino que tiene despejado
    while (k + 1 < camino.length && lejos(j.p, camino[k]) < 1) k++;
    meta = k;
    for (let n = Math.min(camino.length - 1, k + 40); n > k; n -= 5) if (recto(j.p, camino[n])) { meta = n; break; }
    k = meta;
   }
   const q = camino[k], d = lejos(j.p, q);
   if (d > 0.5) o = { dir: [(q[0] - j.p[0]) / d, (q[1] - j.p[1]) / d], corre: true, saltar: false };
  }
  if (stamina.avanzar(o.corre, DT)) o = { ...o, velocidad: ESPRINTAR };
  j = BICI ? pasoRodar(M, j, o.dir, o.velocidad ? AJUSTES.bici.esprinta : AJUSTES.bici.velocidad, RODADAS.bici, DT) : pasoJugador(M, j, o, DT);
  if (poli && !avisado) avisado = x.prestar(crearJugador(M, poli, 0), 1, pies);
  if (UNO && x.estado.fase === 'persecucion' && x.estado.agentes.length === 2) x.ceder(x.estado.agentes[0].poli!);
  const s = x.avanzar(DT, { p: j.p, v: j.v, creando: !camino || t < reaccion, bici: BICI });
  if (!avisado) { if (!s.includes('aviso')) return { fin: 'nada', t: 0 }; avisado = true; }
  const fin = s.find(v => v === 'atrapado' || v === 'escapas');
  if (fin) return { fin, t };
 }
 return { fin: 'nada', t: 60 };
}

if (import.meta.main ?? process.argv[1]?.endsWith('simular-patrulla.ts')) {
 const cada = Number(opcion('--cada', '1')), [parte, partes] = opcion('--parte', '0/1').split('/').map(Number), reaccion = Number(opcion('--reaccion', '1'));
 const suyos = delante().filter((_, i) => i % cada === 0).filter((_, i) => i % partes === parte).map(puesto).filter(p => p !== null);
 const r: Record<string, number> = {}, malos: string[] = [];
 let patios = 0, conSalida = 0, conHuida = 0;
 const hasta = performance.now() + 1000 * Number(opcion('--segundos', '45'));
 let hechas = 0;
 for (const p of suyos) {
  if (performance.now() > hasta) break;
  hechas++;
  if (args[0] === 'quieto') {
   const rs = [0.3, 0.7].map(azar => partida(p, azar, null, 0));
   // Un patio del que no se sale a la calle no cuenta: tampoco se puede llegar. Se mira solo si no te cogen, que es lento.
   if (rs.some(x => x.fin !== 'atrapado') && !huidas(p).length) { patios++; continue; }
   for (const { fin, t } of rs) { r[fin] = (r[fin] ?? 0) + 1; if (fin !== 'atrapado') malos.push(`${p.map(v => v.toFixed(1)).join()} ${fin} ${t.toFixed(1)}`); }
   continue;
  }
  let sale = 0;
  const c = huidas(p);
  c.forEach((h, i) => {
   // El policía viene por otra de las salidas, a la vista.
   const poli = CEBO ? c.filter(o => o !== h).map(o => o[40]).find(q => seVe(M, q, p, AJUSTES.cebo.ve)) ?? null : null;
   if (CEBO && !poli) return;
   const { fin } = partida(p, i % 2 ? 0.3 : 0.7, h, reaccion, poli); r[fin] = (r[fin] ?? 0) + 1; if (fin === 'escapas') sale++; });
  if (c.length) { conHuida++; if (sale) conSalida++; }
 }
 console.log(JSON.stringify({ modo: args[0], reaccion, ...(MOTOS && { motos: true }), ...(BICI && { bici: true }), ...(UNO && { uno: true }), ...(CEBO && { cebo: true }), ...(CALOR && { calor: CALOR }), paredes: hechas, de: suyos.length, patios, ...r, ...(args[0] === 'huir' && { conHuida, conSalida }), malos, max: AJUSTES.policia.maximo }));
}
