// Mide con el código real, sin navegador, cuántas veces se escapa del vigilante. Desde source/:
//   node --experimental-strip-types herramientas/simular-vigilante.ts [--corre 6.5] [--reaccion 0.7] [--n 60] [--segundos 45]
// Pone al jugador en sitios repartidos del patio y al vigilante a cada distancia, mirándolo. Quien juega tarda `reaccion` segundos
// en echar a correr, va por el camino más corto a la reja que tiene más cerca y la trepa, aunque el vigilante esté en medio: por eso
// se cuentan aparte las veces en que le corta el paso (quien juega de verdad iría a otra reja).
import type { Punto } from '../datos/lib/tipos.ts';
import { AJUSTES } from '../src/calle/ajustes.ts';
import { crearJugador, ESPRINTAR, type Orden, pasoJugador, QUIETO } from '../src/calle/fisica.ts';
import { crearMundo, libre, recintoEn } from '../src/calle/mundo.ts';
import { seVe } from '../src/calle/persecucion.ts';
import { RECINTOS, VALLAS } from '../src/calle/recintosMalasana.ts';
import { RONDAS } from '../src/calle/rondas.ts';
import { Stamina } from '../src/calle/stamina.ts';
import { pasoTrepar, type Trepada, vallaDelante } from '../src/calle/trepar.ts';
import { zonaReal } from '../src/test/zonaReal.ts';

const args = process.argv.slice(2), opcion = (n: string, d: number) => { const i = args.indexOf(n); return i < 0 ? d : Number(args[i + 1]); };
AJUSTES.vigilante.corre = opcion('--corre', AJUSTES.vigilante.corre);
// Después de cambiar la velocidad: el módulo la copia al cargarse.
const { Vigilante } = await import('../src/calle/vigilante.ts');
const M = crearMundo(zonaReal(), VALLAS, RECINTOS), DT = 1 / 30, CELDA = 0.5, reaccion = opcion('--reaccion', 0.7), N = opcion('--n', 60);
const lejos = (a: Punto, b: Punto) => Math.hypot(a[0] - b[0], a[1] - b[1]), clave = (i: number, j: number) => `${i},${j}`;

for (const ronda of RONDAS) {
 const k = recintoEn(M, ronda[0].punto)!;
 // A cuántos metros está cada casilla de la reja más cercana por la que se sale, y hacia qué casilla se va.
 const D = new Map<string, number>(), sigue = new Map<string, [number, number]>(), cola: [number, number, number][] = [];
 const metas = new Map<string, Trepada>();
 for (const [a, b] of VALLAS) {
  const l = lejos(a, b), u: Punto = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  for (let t = 0.3; t < l; t += 0.5) for (const s of [1, -1]) {
   const p: Punto = [a[0] + u[0] * t - u[1] * s * 0.6, a[1] + u[1] * t + u[0] * s * 0.6];
   if (!libre(M, p) || recintoEn(M, p) !== k) continue;
   const x = vallaDelante(M, p, Math.atan2(u[1] * s, -u[0] * s));
   if (!x || recintoEn(M, x.a) === k) continue;
   const c = clave(Math.round(p[0] / CELDA), Math.round(p[1] / CELDA));
   if (!D.has(c)) { D.set(c, 0); metas.set(c, x); cola.push([0, Math.round(p[0] / CELDA), Math.round(p[1] / CELDA)]); }
  }
 }
 for (let q = 0; q < cola.length; q++) { // por capas: las diagonales cuentan como un paso, de sobra para elegir por dónde
  const [d, i, j] = cola[q];
  for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
   const c = clave(i + a, j + b), p: Punto = [(i + a) * CELDA, (j + b) * CELDA];
   if (D.has(c) || !libre(M, p) || recintoEn(M, p) !== k) continue;
   D.set(c, d + CELDA); sigue.set(c, [i, j]); cola.push([d + CELDA, i + a, j + b]);
  }
 }
 const recto = (a: Punto, b: Punto) => { const d = lejos(a, b); for (let u = 0.25; u < d; u += 0.25) if (!libre(M, [a[0] + (b[0] - a[0]) * u / d, a[1] + (b[1] - a[1]) * u / d])) return false; return true; };
 const sitios = cola.filter((_, q) => q % Math.max(1, Math.floor(cola.length / N)) === 0).map((x, q): [number, typeof x] => [(q * 7919) % 101, x]).sort((a, b) => a[0] - b[0]).map(x => x[1]); // barajados: si se acaba el tiempo, hay de todo
 console.log(`patio: ${cola.length / 4} m², ${metas.size} casillas desde las que trepar; corre ${AJUSTES.vigilante.corre} m/s, reacción ${reaccion} s`);
 const tabla: Record<string, Record<string, number>> = {};
 const hasta = performance.now() + 1000 * opcion('--segundos', 45);
 let hechos = 0;
 for (const [, i0, j0] of sitios) if (performance.now() < hasta && ++hechos) for (const d of [4, 7, 10, 14, 17]) for (const giro of [0, 1.6, 3.1, 4.7]) {
  const yo: Punto = [i0 * CELDA, j0 * CELDA], q: Punto = [yo[0] + Math.sin(giro) * d, yo[1] + Math.cos(giro) * d];
  if (!libre(M, q) || recintoEn(M, q) !== k || !seVe(M, q, yo, 30)) continue;
  const x = new Vigilante(M, [{ punto: q, para: 1e9 }]), camino: Punto[] = [yo];
  for (let c: [number, number] | undefined = [i0, j0]; c; c = sigue.get(clave(...c))) camino.push([c[0] * CELDA, c[1] * CELDA]);
  const fin0 = camino.at(-1)!, salida = metas.get(clave(Math.round(fin0[0] / CELDA), Math.round(fin0[1] / CELDA)))!;
  x.poner(crearJugador(M, q, Math.atan2(yo[0] - q[0], yo[1] - q[1])));
  let j = crearJugador(M, yo, 0), n = 0, mira = 0, desde = Infinity, trepa: Trepada | null = null, fin = 'nada';
  const stamina = new Stamina();
  for (let t = 0; t < 30 && fin === 'nada'; t += DT) {
   if (trepa) { const r = pasoTrepar(M, trepa, DT); j = { ...j, p: r.p, v: [0, 0] }; if (r.acaba) trepa = null; }
   else {
    let o: Orden = QUIETO;
    if (t >= desde) {
     while (n + 1 < camino.length && lejos(j.p, camino[n]) < 0.5) n++;
     if (t >= mira) { mira = t + 0.25; for (let v = Math.min(camino.length - 1, n + 40); v > n; v -= 4) if (recto(j.p, camino[v])) { n = v; break; } }
     const c = camino[n], l = lejos(j.p, c) || 1;
     o = { dir: [(c[0] - j.p[0]) / l, (c[1] - j.p[1]) / l], corre: true, saltar: false };
     if (n >= camino.length - 1 && l < 0.8) { const v = vallaDelante(M, j.p, salida.rumbo); if (v) { trepa = v; o = QUIETO; } }
    }
    if (stamina.avanzar(o.corre, DT)) o = { ...o, velocidad: ESPRINTAR };
    if (!trepa) j = pasoJugador(M, j, o, DT);
   }
   for (const s of x.avanzar(DT, { p: j.p, v: j.v, recinto: trepa ? k : recintoEn(M, j.p), agachado: false, caido: false })) {
    if (s === 'descubre') desde = t + reaccion; else fin = s;
   }
  }
  const suyo = D.get(clave(Math.round(q[0] / CELDA), Math.round(q[1] / CELDA))) ?? 0;
  const f = tabla[`${suyo < D.get(clave(i0, j0))! ? 'cortando el paso' : 'por detrás'}, visto a ${String(d).padStart(2)} m`] ??= {};
  f[fin] = (f[fin] ?? 0) + 1;
 }
 console.log(`${hechos} sitios de ${sitios.length}`);
 for (const [c, f] of Object.entries(tabla).sort()) { const n = Object.values(f).reduce((a, b) => a + b); console.log(`${c.padEnd(42)} ${String(Math.round((100 * (f.atrapado ?? 0)) / n)).padStart(3)} % te coge  (${JSON.stringify(f)})`); }
}
