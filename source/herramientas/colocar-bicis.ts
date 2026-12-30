// Busca dónde poner las bicis y los patinetes, y escribe src/calle/bicisMalasana.ts y patinetesMalasana.ts. Desde source/:
//   node --experimental-strip-types herramientas/colocar-bicis.ts [--n 30] [--patinetes 10]
// Cada una va en la acera, pegada a una fachada y mirando a lo largo de la calle, con vía libre a los dos lados: así siempre hay por dónde escapar.
// Primero, a la salida de los recintos; después, donde más lejos quede cualquier otra. Los patinetes, al final: uno cerca de donde se empieza y el resto, en los huecos.
import { readFile, writeFile } from 'node:fs/promises';
import type { Punto } from '../datos/lib/tipos.ts';
import { dentro } from '../datos/lib/plano.ts';
import { AJUSTES } from '../src/calle/ajustes.ts';
import { expandirVida } from '../datos/lib/vida.ts';
import { obstaculosVida } from '../src/calle/mobiliario.ts';
import { crearMundo, estorbo, libre, pegadoAPoste, ponerObstaculos, recintoEn, sobreCalzada, vistaLibre } from '../src/calle/mundo.ts';
import { RECINTOS, VALLAS } from '../src/calle/recintosMalasana.ts';
import { zonaReal } from '../src/test/zonaReal.ts';

const cuantos = (que: string, si: number) => { const i = process.argv.indexOf(que); return i < 0 ? si : Number(process.argv[i + 1]); };
const N = cuantos('--n', 30), PATINETES = cuantos('--patinetes', 10);
const Z = zonaReal(), M = crearMundo(Z, VALLAS, RECINTOS);
// Los árboles, los bancos y las terrazas también ocupan la acera.
ponerObstaculos(M, obstaculosVida(expandirVida(JSON.parse(await readFile('../assets/zonas/malasana-vida.json', 'utf8')))));
const lejos = (a: Punto, b: Punto) => Math.hypot(a[0] - b[0], a[1] - b[1]);
type Sitio = { p: Punto; rumbo: number };
const VIA = 25, HOLGURA = 0.08;       // m que se ven a cada lado, y del radio con que choca el cuerpo a la bici

/** Todos los sitios: cada 8 m de cada calle, a cada lado, lo más pegado a la fachada que cabe la bici entera. */
function* sitios(): Generator<Sitio> {
 for (const c of Z.calles) for (let i = 0; i + 1 < c.eje.length; i++) {
  const [a, b] = [c.eje[i], c.eje[i + 1]], l = lejos(a, b), u: Punto = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  for (let t = Math.min(4, l / 2); t < l; t += 8) {
   const eje: Punto = [a[0] + u[0] * t, a[1] + u[1] * t], hacia = (f: number): Punto => [eje[0] + u[0] * f, eje[1] + u[1] * f];
   if (!libre(M, eje) || !dentro(eje, Z.limite) || [1, -1].some(s => vistaLibre(M, eje, hacia(10 * s), 60) < VIA)) continue;
   for (const s of [1, -1]) {
    const en = (f: number, d: number): Punto => [eje[0] + u[0] * f + u[1] * s * d, eje[1] + u[1] * f - u[0] * s * d], cabe = (d: number) => [-0.8, -0.4, 0, 0.4, 0.8].every(f => libre(M, en(f, d)));
    let d = 0;
    while (d < 14 && cabe(d + 0.1)) d += 0.1;
    d -= HOLGURA;
    const p = en(0, d);
    if (d < 1.2 || d > 13 || sobreCalzada(M, p) || sobreCalzada(M, en(0.7, d)) || sobreCalzada(M, en(-0.7, d)) || pegadoAPoste(M, p, 1.1) || [-0.8, 0, 0.8].some(f => estorbo(M, en(f, d), 0.45)) || recintoEn(M, p) !== null) continue;
    yield { p, rumbo: Math.atan2(u[0], u[1]) };
   }
  }
 }
}

const todos = [...sitios()], puestos: Sitio[] = [], cerca = (p: Punto) => Math.min(Infinity, ...puestos.map(x => lejos(x.p, p)));
/** De los candidatos, siempre el que más lejos quede de las ya puestas. */
function repartir(candidatos: Sitio[], hasta: number, minimo: number) {
 while (puestos.length < hasta && candidatos.length) {
  const x = candidatos.reduce((a, b) => (cerca(b.p) > cerca(a.p) ? b : a));
  if (cerca(x.p) < minimo) return;
  puestos.push(x);
 }
}
// A 15 m o menos de por donde se sale de un recinto; una por recinto como mucho, hasta 12.
const salidas = RECINTOS.flatMap(r => {
 const x = todos.map((s): [Sitio, number] => [s, Math.min(...r.salidas.map(q => lejos(q, s.p)))]).filter(([, d]) => d < 15).sort((a, b) => a[1] - b[1])[0];
 return x ? [x[0]] : [];
});
// La primera, junto al cruce donde se empieza, para dar con ella enseguida.
const inicio = Z.cruces.find(c => c.id === AJUSTES.esquina.cruce)!.p;
puestos.push(todos.filter(s => lejos(s.p, inicio) > 12).reduce((a, b) => (lejos(b.p, inicio) < lejos(a.p, inicio) ? b : a)));
repartir(salidas, Math.round(N * 0.4), 60);
const deRecinto = puestos.length - 1;
repartir(todos, N, 40);

const num = (x: number) => Number(x.toFixed(2));
await writeFile('src/calle/bicisMalasana.ts', `// Generado por herramientas/colocar-bicis.ts: dónde hay bicis, [x, z, rumbo]. La primera, junto al cruce donde se empieza; las ${deRecinto} siguientes, a la salida de los recintos.\nexport const BICIS: readonly (readonly [number, number, number])[] = ${JSON.stringify(puestos.map(x => [num(x.p[0]), num(x.p[1]), num(x.rumbo)])).replaceAll('],[', '],\n [').replace('[[', '[\n [').replace(']]', '],\n]')};\n`);
const aCada = Z.cruces.filter(c => dentro(c.p, Z.limite)).map(c => cerca(c.p)).sort((a, b) => a - b);
console.log(`${todos.length} sitios, ${salidas.length} de recintos; ${puestos.length} bicis (${deRecinto} junto a recintos). De un cruce a la más cercana: mediana ${aCada[aCada.length >> 1].toFixed(0)} m, máximo ${aCada.at(-1)!.toFixed(0)} m`);
// Los patinetes, con las bicis ya puestas.
const bicis = puestos.length, cercaDelInicio = todos.filter(s => lejos(s.p, inicio) > 25 && cerca(s.p) > 20);
puestos.push(cercaDelInicio.reduce((a, b) => (lejos(b.p, inicio) < lejos(a.p, inicio) ? b : a)));
repartir(todos, bicis + PATINETES, 25);
await writeFile('src/calle/patinetesMalasana.ts', `// Generado por herramientas/colocar-bicis.ts: dónde hay patinetes, [x, z, rumbo]. El primero, cerca del cruce donde se empieza; el resto, lejos de las bicis.\nexport const PATINETES_MALASANA: readonly (readonly [number, number, number])[] = [\n${puestos.slice(bicis).map(x => ` [${num(x.p[0])},${num(x.p[1])},${num(x.rumbo)}],`).join('\n')}\n];\n`);
console.log(`${puestos.length - bicis} patinetes; el primero, a ${lejos(puestos[bicis].p, inicio).toFixed(0)} m del inicio`);
