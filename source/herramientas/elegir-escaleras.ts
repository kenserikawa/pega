// Busca en qué fachadas cabe una escalera de incendios y qué tejados se recorren desde cada una (su «isla»). Desde source/:
//   node --experimental-strip-types herramientas/elegir-escaleras.ts [--n 40]      las candidatas, bien repartidas y con su isla
//   node --experimental-strip-types herramientas/elegir-escaleras.ts --aleros       las cornisas que unen dos islas
//   node --experimental-strip-types herramientas/elegir-escaleras.ts --material     comprueba lo elegido y escribe el mapa (SVG) y las tablas (Markdown), para meterlas en la propuesta
//   node --experimental-strip-types herramientas/elegir-escaleras.ts --fotos        desde dónde fotografiar cada fachada y cornisa elegidas, en JSON
// No toca ajustes.ts: la lista la aprueba Ken.
// Isla: a donde se llega andando desde lo alto de la escalera, subiendo bordes de hasta `vertical.borde` y dejándose caer lo que no mata.
// No cuenta los saltos a la carrera por encima de un hueco ni los aleros.
import { readFile, writeFile } from 'node:fs/promises';
import type { Edificio, Punto } from '../datos/lib/tipos.ts';
import { dentro, distanciaASegmento } from '../datos/lib/plano.ts';
import { expandirVida } from '../datos/lib/vida.ts';
import { AJUSTES } from '../src/calle/ajustes.ts';
import { BICIS } from '../src/calle/bicisMalasana.ts';
import { FUENTES } from '../src/calle/fuentes.ts';
import { obstaculosBocas } from '../src/calle/metro.ts';
import { obstaculosVida } from '../src/calle/mobiliario.ts';
import { MONUMENTOS, obstaculosMonumentos } from '../src/calle/monumentos.ts';
import { alturaSuelo, anchoCalle, clave, crearMundo, edificioBajo, libre, type Obstaculo, ponerObstaculos, recintoEn, sobreCalzada, vistaLibre } from '../src/calle/mundo.ts';
import { aLaVista, pieDe, type Tramo, tramos } from '../src/calle/pared.ts';
import { PATINETES_MALASANA } from '../src/calle/patinetesMalasana.ts';
import { RECINTOS, VALLAS } from '../src/calle/recintosMalasana.ts';
import { type Cartel, sitiosCarteles } from '../src/calle/rotulos.ts';
import { puertaDe, SEDES } from '../src/calle/sedes.ts';
import { MUROS } from '../src/calle/soportes.ts';
import { conSalida, metrosCaidos, mortal } from '../src/calle/vertical.ts';
import { zonaReal } from '../src/test/zonaReal.ts';

/** Lo elegido a mano entre las candidatas: las ocho, las de reserva y las cornisas (la última, de la primera reserva). */
const PROPUESTA = [
 { edificio: 'catastro:0050302VK4705A_part3', tramo: 6, s: 16 },
 { edificio: 'catastro:0053307VK4705C_part2', tramo: 2, s: 6.5 },
 { edificio: 'catastro:0353628VK4705C_part1', tramo: 1, s: 13 },
 { edificio: 'catastro:0557106VK4705H_part4', tramo: 3, s: 11.5 },
 { edificio: 'catastro:9755106VK3795F_part1', tramo: 4, s: 24.5 },
 { edificio: 'catastro:9758501VK3795H_part6', tramo: 0, s: 25 },
 { edificio: 'catastro:0451716VK4705A_part4', tramo: 1, s: 7 },
 { edificio: 'catastro:0157402VK4705G_part3', tramo: 2, s: 5 },
], RESERVA = [
 { edificio: 'catastro:0251902VK4705A_part3', tramo: 6, s: 4.5 },
 { edificio: 'catastro:0555309VK4705F_part3', tramo: 3, s: 8 },
 { edificio: 'catastro:9954505VK3795D_part5', tramo: 0, s: 4.5 },
], ALEROS = [
 { edificio: 'catastro:0353631VK4705C_part1', tramo: 1 },
 { edificio: 'catastro:0353601VK4705C_part1', tramo: 1 },
 { edificio: 'catastro:0557105VK4705H_part2', tramo: 1 },
 { edificio: 'catastro:0251905VK4705A_part3', tramo: 12 },
];

const V = AJUSTES.vertical, Z = zonaReal(), M = crearMundo(Z, VALLAS, RECINTOS, MUROS), VIDA = expandirVida(JSON.parse(await readFile('../assets/zonas/malasana-vida.json', 'utf8')));
const MUEBLES: Obstaculo[] = [...obstaculosVida(VIDA), ...obstaculosMonumentos([...MONUMENTOS, ...FUENTES]), ...[...BICIS, ...PATINETES_MALASANA].map(([x, z]): Obstaculo => ({ p: [x, z], r: 0.8 }))], METRO = obstaculosBocas();
ponerObstaculos(M, [...MUEBLES, ...METRO]);
const SEDE = SEDES.flatMap(s => puertaDe(M, s) ?? []);
const CARTELES = ((): Cartel[] => { const g = sitiosCarteles(Z, M); let r = g.next(); while (!r.done) r = g.next(); return r.value; })();

const lejos = (a: Punto, b: Punto) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const INICIO = Z.cruces.find(c => c.id === AJUSTES.esquina.cruce)!.p;
const EDIFICIO = new Map(Z.edificios.map(e => [e.id, e])), tejado = (e: Edificio) => M.terreno.base(e) + e.altura;
/** A `s` metros del principio del tramo y a `fuera` de la pared (negativo, hacia dentro). */
const en = (t: Tramo, s: number, fuera: number): Punto => [t.a[0] + ((t.b[0] - t.a[0]) / t.largo) * s + t.normal[0] * fuera, t.a[1] + ((t.b[1] - t.a[1]) / t.largo) * s + t.normal[1] * fuera];

// ---------- dónde cabe una escalera ----------

const PIE = 0.6, SITIO = 2, ACERA = 3;     // m: del pie a la pared, sin nada alrededor del pie, y de acera delante
type Lugar = { t: Tramo; s: number; e: Edificio; pie: Punto };
const cercaDe = (l: readonly Obstaculo[], p: Punto) => l.reduce((d, o) => Math.min(d, lejos(o.p, p) - o.r), Infinity);
/** Los metros de acera seguida y libre que hay desde la pared, hasta 12. */
function acera(t: Tramo, s: number): number {
 let d = 0.45;
 while (d < 12 && libre(M, en(t, s, d)) && !sobreCalzada(M, en(t, s, d))) d += 0.05;
 return d - 0.05;
}
/** Lo que cumple el sitio, una cosa por línea del informe. */
function comprobar({ t, s, e, pie }: Lugar) {
 const y = tejado(e), arriba = en(t, s, -PIE), vista = aLaVista(M, t, s, 1);
 return {
  altura: e.altura >= V.caidaMortal && e.altura <= 20, largo: t.largo >= 6, acera: acera(t, s) >= ACERA && anchoCalle(M, pie) >= ACERA,
  paredLibre: !!vista && vista[1] - vista[0] >= V.anchoEscalera + 0.1 && Math.min(s - vista[0], vista[1] - s) >= V.anchoEscalera / 2,
  poste: Math.min(Infinity, ...Z.pegables.map(x => lejos(x.p, pie))) >= SITIO, mueble: cercaDe(MUEBLES, pie) >= SITIO, metro: cercaDe(METRO, pie) >= SITIO,
  calle: libre(M, pie) && recintoEn(M, pie) === null && conSalida(M, pie), arriba: libre(M, arriba, true, y) && edificioBajo(M, arriba, y)?.id === e.id,
  sinCosas: VIDA.locales.every(l => lejos(l.p, en(t, s, 0)) >= (l.ancho + V.anchoEscalera) / 2 + 0.1) && SEDE.every(x => lejos([x.centro[0], x.centro[2]], en(t, s, 0)) > 3)
   && CARTELES.every(c => lejos([c.centro[0], c.centro[2]], en(t, s, 0)) > (V.anchoEscalera + 0.9) / 2 + 0.1),
 };
}
const vale = (l: Lugar) => Object.values(comprobar(l)).every(Boolean);

/** Un sitio por fachada: el que valga más cerca de su centro. */
function lugares(): Lugar[] {
 const r: Lugar[] = [];
 for (const e of Z.edificios) if (e.altura >= V.caidaMortal && e.altura <= 20 && dentro(e.planta[0], Z.limite)) for (const t of tramos(e, M.terreno)) {
  if (t.largo < 6) continue;
  const sitios = Array.from({ length: Math.floor((t.largo - 2) / 0.5) + 1 }, (_, k) => 1 + k * 0.5).sort((a, b) => Math.abs(a - t.largo / 2) - Math.abs(b - t.largo / 2));
  for (const s of sitios) {
   const pie = en(t, s, PIE), l = { t, s, e, pie };
   // Lo barato, antes: buscar la salida a la calle cuesta mucho más.
   if (!libre(M, pie) || sobreCalzada(M, pie) || acera(t, s) < ACERA || !vale(l)) continue;
   r.push(l);
   break;
  }
 }
 return r;
}

// ---------- la isla ----------

const CUADRO = 0.5, SALVA = 1.25;          // m: el cuadro de la rejilla, y lo que se cruza de una vez al subir o bajar un borde (0,4 a cada lado de la pared, y el redondeo)
type Cuadro = { p: Punto; e: Edificio | null; y: number; cabe: boolean };
const cuadros = new Map<number, Cuadro>(), nodo = (p: Punto): [number, number] => [Math.round(p[0] / CUADRO), Math.round(p[1] / CUADRO)];
function cuadro(i: number, j: number): Cuadro {
 const k = clave(i, j);
 let c = cuadros.get(k);
 if (!c) {
  const p: Punto = [i * CUADRO, j * CUADRO], e = edificioBajo(M, p, Infinity), y = e ? tejado(e) : alturaSuelo(M, p);
  cuadros.set(k, c = { p, e, y, cabe: libre(M, p, !!e, e ? y : undefined) });
 }
 return c;
}
const PASOS = Array.from({ length: 49 }, (_, k): Punto => [Math.floor(k / 7) - 3, (k % 7) - 3]).filter(([i, j]) => (i || j) && Math.hypot(i, j) * CUADRO <= SALVA);
/** Lo que se pisaría en p mirando desde arriba. */
const encima = (p: Punto) => { const e = edificioBajo(M, p, Infinity); return e ? tejado(e) : alturaSuelo(M, p); };
/** ¿Se pasa de a a b sin nada más alto en medio ni, al subir, un hueco? */
function paso(a: Cuadro, b: Cuadro): boolean {
 const d = lejos(a.p, b.p), alto = Math.max(a.y, b.y) + V.apoyo, bajo = Math.min(a.y, b.y) - V.apoyo;
 for (let t = 0.1; t < d; t += 0.1) { const y = encima([a.p[0] + ((b.p[0] - a.p[0]) * t) / d, a.p[1] + ((b.p[1] - a.p[1]) * t) / d]); if (y > alto || (y < bajo && b.e)) return false; }
 return true;
}
type Salto = { a: number; caida: number; calle: boolean };
const saltos = new Map<number, Salto[]>();
/** A dónde se va desde un cuadro de tejado, sin morir. */
function desde(k: number): Salto[] {
 const ya = saltos.get(k);
 if (ya) return ya;
 const i = Math.floor(k / 0x10000) - 0x8000, j = (k % 0x10000) - 0x8000, a = cuadro(i, j), r: Salto[] = [];
 for (const [di, dj] of PASOS) {
  const b = cuadro(i + di, j + dj), sube = b.y - a.y, junto = Math.abs(di) <= 1 && Math.abs(dj) <= 1;
  if (!b.cabe || sube > V.borde + 1e-6 || mortal(metrosCaidos(a.y, b.y)) || (Math.abs(sube) <= V.apoyo && !junto) || !paso(a, b) || (!b.e && !conSalida(M, b.p))) continue;
  r.push({ a: clave(i + di, j + dj), caida: metrosCaidos(a.y, b.y), calle: !b.e });
 }
 saltos.set(k, r);
 return r;
}
type Isla = { cuadros: Set<number>; vuelve: Set<number>; hundidos: Map<Edificio, number>; tejados: Map<Edificio, number>; m2: number; m2vuelve: number; min: number; max: number; aCalle: { p: Punto; caida: number; veces: number } | null; pared: number; niveles: number };
const real = (e: Edificio) => e.id.replace(/_part\d+$/, '');

/** Desde qué cuadro se empieza: el libre de ese tejado más cercano al punto. */
function primero(p: Punto, e: Edificio): number | null {
 const [i, j] = nodo(p);
 let mejor: number | null = null, d = 1.5;
 for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) { const c = cuadro(i + a, j + b), l = lejos(c.p, p); if (c.cabe && c.e === e && l < d) { d = l; mejor = clave(i + a, j + b); } }
 return mejor;
}
const islas: Isla[] = [];
function islaDe(p: Punto, e: Edificio): Isla | null {
 const k0 = primero(p, e);
 if (k0 === null) return null;
 const ya = islas.find(i => i.vuelve.has(k0)); // de ida y vuelta: desde cualquiera de sus cuadros se llega a los mismos
 if (ya) return ya;
 const vistos = new Set([k0]), atras = new Map<number, number[]>(), salen = new Set([k0]);
 let aCalle: Isla['aCalle'] = null;
 for (const k of vistos) for (const s of desde(k)) {
  if (s.calle) {
   salen.add(k);
   aCalle = { p: !aCalle || s.caida < aCalle.caida ? cuadros.get(k)!.p : aCalle.p, caida: Math.min(aCalle?.caida ?? Infinity, s.caida), veces: (aCalle?.veces ?? 0) + 1 };
   continue;
  }
  (atras.get(s.a) ?? atras.set(s.a, []).get(s.a)!).push(k);
  vistos.add(s.a);
 }
 const hacia = (de: Set<number>) => { for (const k of de) for (const q of atras.get(k) ?? []) de.add(q); return de; };
 const vuelve = hacia(new Set([k0])), sale = hacia(salen), tejados: Isla['tejados'] = new Map(), hundidos: Isla['hundidos'] = new Map();
 let min = Infinity, max = -Infinity;
 for (const k of vistos) {
  const c = cuadros.get(k)!;
  tejados.set(c.e!, (tejados.get(c.e!) ?? 0) + CUADRO ** 2);
  if (!sale.has(k)) hundidos.set(c.e!, (hundidos.get(c.e!) ?? 0) + CUADRO ** 2);
  min = Math.min(min, c.y); max = Math.max(max, c.y);
 }
 const isla = { cuadros: vistos, vuelve, hundidos, tejados, m2: vistos.size * CUADRO ** 2, m2vuelve: vuelve.size * CUADRO ** 2, min, max, aCalle, ...paredes(vistos, tejados) };
 islas.push(isla);
 return isla;
}

/** Metros de fachada con sitio para la zona a un nivel o más, colgado de esos tejados y con salida al pie. */
function paredes(isla: Set<number>, tejados: Map<Edificio, number>): { pared: number; niveles: number } {
 const { ancho, alto, abajo } = AJUSTES.zona, cada = 0.25;
 let pared = 0, niveles = 0;
 for (const e of tejados.keys()) for (const t of tramos(e, M.terreno)) {
  let seguidos = 0;
  const cerrar = () => { if (seguidos * cada >= ancho + 0.1) pared += seguidos * cada; seguidos = 0; };
  for (let s = cada / 2; s < t.largo; s += cada) {
   const n = Math.floor((tejado(e) - pieDe(t, s) - abajo - alto) / V.planta + 1e-9), k = n >= 1 ? primero(en(t, s, -PIE), e) : null;
   if (k === null || !isla.has(k) || edificioBajo(M, en(t, s, 0.06), Infinity) || edificioBajo(M, en(t, s, PIE), Infinity) || !conSalida(M, en(t, s, PIE))) { cerrar(); continue; }
   seguidos++; niveles = Math.max(niveles, n);
  }
  cerrar();
 }
 return { pared, niveles };
}

// ---------- las cornisas ----------

/** Una cornisa a lo largo de una fachada entera de `e`; en cada punta, el cuadro de tejado del que se pasa a ella, lo que hay que subir (o bajar) hasta ese tejado y el hueco sin suelo. */
type Punta = { k: number; c: Cuadro; hueco: number };
type Alero = { t: Tramo; e: Edificio; y: number; a: Punta; b: Punta };
/** El tejado que toca una punta: el cuadro libre más cercano, sin nada más alto en medio. */
function punta(t: Tramo, s: number, e: Edificio): Punta | null {
 const q = en(t, s, V.alero / 2), [i, j] = nodo(q);
 let mejor: Punta | null = null;
 for (const [di, dj] of [[0, 0] as Punto, ...PASOS]) {
  const c = cuadro(i + di, j + dj), d = lejos(c.p, q);
  if (!c.e || !c.cabe || d > SALVA || tejado(e) - c.y <= V.borde) continue;
  let hueco = 0;
  for (let u = 0; u < d; u += 0.05) {
   const p: Punto = [c.p[0] + ((q[0] - c.p[0]) * u) / d, c.p[1] + ((q[1] - c.p[1]) * u) / d], y = encima(p), l = (p[0] - t.a[0]) * (t.b[0] - t.a[0]) / t.largo + (p[1] - t.a[1]) * (t.b[1] - t.a[1]) / t.largo;
   if (y > c.y + V.apoyo) { hueco = Infinity; break; }
   if (y < c.y - V.apoyo && (l < 0 || l > t.largo)) hueco += 0.05;
  }
  if (hueco <= V.alero && (!mejor || hueco < mejor.hueco - 0.01)) mejor = { k: clave(i + di, j + dj), c, hueco };
 }
 return mejor;
}
function aleros(de: Edificio[] = Z.edificios.filter(e => dentro(e.planta[0], Z.limite))): Alero[] {
 const r: Alero[] = [];
 for (const e of de) for (const t of tramos(e, M.terreno)) {
  if (t.largo < 2 || t.largo > 30) continue;
  const a = punta(t, 0.1, e), b = a && punta(t, t.largo - 0.1, e);
  if (!a || !b || a.c.e === b.c.e) continue;
  // Entre las dos alturas que tendría a ras de cada tejado: a menos de un borde de los dos.
  const ya = a.c.y - pieDe(t, 0), yb = b.c.y - pieDe(t, t.largo), y = Math.min(ya, yb);
  if (Math.abs(ya - yb) > V.borde - V.apoyo) continue;
  let cabe = true;
  for (let s = 0.1; s < t.largo && cabe; s += 0.25) cabe = [0.05, 0.4, 0.6].every(f => encima(en(t, s, f)) <= pieDe(t, s) + y - 1);
  if (cabe) r.push({ t, e, y, a, b });
 }
 return r;
}
const calleDe = (p: Punto) => { let r = '', d = Infinity; for (const c of Z.calles) for (let i = 0; i + 1 < c.eje.length; i++) { const l = distanciaASegmento(p, c.eje[i], c.eje[i + 1]); if (c.nombre && l < d) { d = l; r = c.nombre; } } return r; };
const caidaACalle = ({ t, s, e }: Lugar) => metrosCaidos(tejado(e), alturaSuelo(M, en(t, s, PIE)));

// ---------- lo que se escribe ----------

const n1 = (x: number) => x.toFixed(1).replace('.', ','), entero = (x: number) => Math.round(x).toLocaleString('es-ES', { useGrouping: 'always' } as Intl.NumberFormatOptions), corto = (id: string) => id.replace('catastro:', '');
const lugarDe = ({ edificio, tramo, s }: { edificio: string; tramo: number; s: number }): Lugar => { const e = EDIFICIO.get(edificio)!, t = tramos(e, M.terreno).find(x => x.indice === tramo)!; return { t, s, e, pie: en(t, s, PIE) }; };
const isla = (l: Lugar) => islaDe(en(l.t, l.s, -PIE), l.e);
/** La calle y la bocacalle más cercana. */
function donde(p: Punto): string {
 const calle = calleDe(p), cerca = new Map<string, number>();
 for (const c of Z.calles) if (c.nombre && c.nombre !== calle) for (let i = 0; i + 1 < c.eje.length; i++) cerca.set(c.nombre, Math.min(cerca.get(c.nombre) ?? Infinity, distanciaASegmento(p, c.eje[i], c.eje[i + 1])));
 const [otra, d] = [...cerca].sort((a, b) => a[1] - b[1])[0];
 return `${calle}, a ${Math.round(d)} m de ${otra}`;
}
const m2 = (l: Iterable<number>) => [...l].reduce((a, b) => a + b, 0), reales = (i: Isla) => new Set([...i.tejados.keys()].map(real)).size;

function tablaDe(l: Lugar[], nombre: (k: number) => string): string {
 const filas = l.map((x, k) => {
  const i = isla(x)!, pie = pieDe(x.t, x.s);
  return [nombre(k), `${donde(x.pie)} · ${entero(lejos(x.pie, INICIO))} m del inicio`, `\`${corto(x.e.id)}\``, x.t.indice, n1(x.s), n1(x.e.altura), n1(caidaACalle(x)),
   `${i.tejados.size} (${reales(i)})`, `${entero(i.m2vuelve)} / ${entero(i.m2)}`, `${n1(i.min - pie)}–${n1(i.max - pie)}`, `${entero(i.pared)} (${i.niveles})`, i.aCalle ? `sí, cayendo ${n1(i.aCalle.caida)}` : '**no**', i.hundidos.size ? `**${i.hundidos.size}** (${entero(m2(i.hundidos.values()))} m²)` : '0'];
 });
 return ['| N.º | Dónde | Edificio | Tramo | `s` | Altura | Caída a la calle | Tejados (edificios) | m² ida y vuelta / total | Alturas | Pared para colgarse (niveles) | ¿Se vuelve sin morir? | Hundidos |', `|${'---|'.repeat(13)}`, ...filas.map(f => `| ${f.join(' | ')} |`)].join('\n');
}
function tablaComprobada(l: Lugar[], nombre: (k: number) => string): string {
 const si = (x: boolean) => (x ? 'sí' : '**NO**');
 return ['| N.º | Pie con salida | Tejado libre arriba | Acera (m) | Calle (m) | Poste (m) | Mueble (m) | Metro (m) | Pared sin tapar | Sin toldo, cartel ni sede | Todo |', `|${'---|'.repeat(11)}`, ...l.map((x, k) => {
  const c = comprobar(x);
  return `| ${nombre(k)} | ${si(c.calle)} | ${si(c.arriba)} | ${n1(acera(x.t, x.s))} | ${n1(anchoCalle(M, x.pie))} | ${n1(Math.min(...Z.pegables.map(q => lejos(q.p, x.pie))))} | ${n1(cercaDe(MUEBLES, x.pie))} | ${entero(cercaDe(METRO, x.pie))} | ${si(c.paredLibre)} | ${si(c.sinCosas)} | ${si(Object.values(c).every(Boolean))} |`;
 })].join('\n');
}
/** De cada cornisa, a qué escalera se suma: la que llega a una de sus puntas, directamente o por otra cornisa. */
function tablaAleros(l: Alero[], escaleras: Lugar[], nombre: (k: number) => string): string {
 const filas = l.map((x, k) => {
  const A = islaDe(x.a.c.p, x.a.c.e!)!, B = islaDe(x.b.c.p, x.b.c.e!)!, n = (i: Isla) => { const j = escaleras.findIndex(q => isla(q) === i); return j < 0 ? '' : `isla ${nombre(j)}, `; };
  const de = (i: Isla) => `${n(i)}${entero(i.m2vuelve)} m² en ${reales(i)} ${reales(i) > 1 ? 'edificios' : 'edificio'}`, c = en(x.t, x.t.largo / 2, 0), sube = (q: Punta, s: number) => n1(q.c.y - pieDe(x.t, s) - x.y);
  return `| ${'ABCD'[k]} | ${donde(c)} | \`${corto(x.e.id)}\` | ${x.t.indice} | 0 | ${x.t.largo.toFixed(2).replace('.', ',')} | ${x.y.toFixed(2).replace('.', ',')} | ${n1(x.e.altura)} | ${de(A)} | ${de(B)} | ${sube(x.a, 0)} / ${sube(x.b, x.t.largo)} | ${[x.a, x.b].map(q => Math.round(q.hueco * 100)).join(' / ')} | ${A.hundidos.size + B.hundidos.size} |`;
 });
 return ['| | Dónde | Edificio que rodea | Tramo | `s0` | `s1` | `y` | Altura | Une | con | Sube al salir por cada punta (m) | Hueco en cada punta (cm) | Hundidos |', `|${'---|'.repeat(13)}`, ...filas].join('\n');
}

const COLORES = ['#2a78d6', '#d8442f', '#1f9e6b', '#8a4fc9', '#e07b00', '#c2398a', '#0a8fa3', '#7a6a00'], GRIS = '#6b6b66';
const camino = (l: Punto[]) => `M${l.map(p => `${+p[0].toFixed(1)} ${+p[1].toFixed(1)}`).join('L')}Z`;
/** El barrio entero y, debajo, un recuadro de 170 m por escalera. */
function mapa(elegidas: Lugar[], reservas: Lugar[], cornisas: Alero[]): string {
 const xs = Z.limite.map(p => p[0]), zs = Z.limite.map(p => p[1]), x0 = Math.min(...xs) - 30, z0 = Math.min(...zs) - 30, ancho = Math.max(...xs) + 30 - x0, alto = Math.max(...zs) + 30 - z0;
 const dentroDe = (e: Edificio) => e.planta.some(([x, z]) => x > x0 && x < x0 + ancho && z > z0 && z < z0 + alto);
 const todas = [...elegidas, ...reservas], nombre = (k: number) => (k < elegidas.length ? `${k + 1}` : `R${k - elegidas.length + 1}`), color = (k: number) => (k < elegidas.length ? COLORES[k] : GRIS);
 const base = [`<path d="${Z.edificios.filter(dentroDe).map(e => camino(e.planta)).join('')}" fill="#e3e1da" stroke="#c9c6bc" stroke-width=".3"/>`], pintadas = new Set<Isla>();
 const pintar = (i: Isla, c: string) => {
  if (pintadas.has(i)) return;
  pintadas.add(i);
  const ida = new Set([...i.vuelve].map(k => cuadros.get(k)!.e!));
  // De abajo arriba: donde se solapan dos partes del Catastro, manda la más alta.
  for (const e of [...i.tejados.keys()].sort((a, b) => tejado(a) - tejado(b))) if (ida.has(e) || i.tejados.get(e)! >= 2) base.push(`<path d="${camino(e.planta)}" fill="${c}" fill-opacity="${ida.has(e) ? 0.75 : 0.28}" stroke="${c}" stroke-width=".5"/>`);
 };
 todas.forEach((l, k) => pintar(isla(l)!, color(k)));
 for (const c of cornisas) for (const q of [c.a, c.b]) {
  const i = islaDe(q.c.p, q.c.e!)!, k = todas.findIndex(l => lejos(l.pie, q.c.p) < 90);
  pintar(i, color(k));
 }
 const visto: { n: string; p: Punto }[] = [];
 for (const c of Z.calles) for (let i = 0; i + 1 < c.eje.length; i++) {
  const [a, b] = [c.eje[i], c.eje[i + 1]], l = lejos(a, b), p: Punto = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  if (!c.nombre || l < 25 || !dentro(p, Z.limite) || visto.some(v => (v.n === c.nombre && lejos(v.p, p) < 110) || lejos(v.p, p) < 14)) continue;
  visto.push({ n: c.nombre, p });
  let g = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
  if (g > 90) g -= 180; else if (g <= -90) g += 180;
  base.push(`<text transform="translate(${n0(p[0])} ${n0(p[1])}) rotate(${n0(g)})" y="1.6" font-size="4.6" fill="#4a4944" text-anchor="middle">${c.nombre.replace(/^Calle (de la |de las |de los |del |de )?/, '')}</text>`);
 }
 for (const c of cornisas) { const p = en(c.t, 0, 0.4), q = en(c.t, c.t.largo, 0.4); base.push(`<path d="M${n0(p[0])} ${n0(p[1])}L${n0(q[0])} ${n0(q[1])}" stroke="#1b1b19" stroke-width="3" /><path d="M${n0(p[0])} ${n0(p[1])}L${n0(q[0])} ${n0(q[1])}" stroke="#ffd400" stroke-width="1.6"/>`); }
 for (const l of todas) { const h = V.anchoEscalera / 2 + 0.6, a = en(l.t, l.s - h, 0), b = en(l.t, l.s + h, 0), c = en(l.t, l.s, 3); base.push(`<path d="${camino([a, b, c])}" fill="#ffd400" stroke="#1b1b19" stroke-width=".5"/>`); }
 const chapa = (p: Punto, r: number, k: number) => `<circle cx="${n0(p[0])}" cy="${n0(p[1])}" r="${r}" fill="${color(k)}" stroke="#fff" stroke-width="${r / 7}"/><text x="${n0(p[0])}" y="${n0(p[1] + r * 0.38)}" font-size="${r * (nombre(k).length > 1 ? 0.95 : 1.15)}" font-weight="700" fill="#fff" text-anchor="middle">${nombre(k)}</text>`;
 const letra = (k: number, r: number) => { const p = en(cornisas[k].t, cornisas[k].t.largo / 2, r + 2); return `<circle cx="${n0(p[0])}" cy="${n0(p[1])}" r="${r}" fill="#ffd400" stroke="#1b1b19" stroke-width="${r / 7}"/><text x="${n0(p[0])}" y="${n0(p[1] + r * 0.38)}" font-size="${r * 1.15}" font-weight="700" fill="#1b1b19" text-anchor="middle">${'ABCD'[k]}</text>`; };
 const L = 170, COL = 4, lado = ancho / COL, y1 = z0 + alto + 40;
 const recuadros = todas.map((l, k) => {
  const x = x0 + (k % COL) * lado, y = y1 + Math.floor(k / COL) * (lado + 34), c = cornisas.filter(q => lejos(en(q.t, 0, 0), l.pie) < L * 0.6).map(q => en(q.t, q.t.largo / 2, 0)), medio: Punto = [(l.pie[0] + (c.length ? c.reduce((a, q) => a + q[0], 0) / c.length : l.pie[0])) / 2, (l.pie[1] + (c.length ? c.reduce((a, q) => a + q[1], 0) / c.length : l.pie[1])) / 2];
  return `<text x="${n0(x + 8)}" y="${n0(y + 18)}" font-size="15" font-weight="700" fill="#1b1b19">${nombre(k)} · ${calleDe(l.pie).replace(/^Calle (de la |del |de )?/, '')}</text><svg x="${n0(x + 4)}" y="${n0(y + 26)}" width="${n0(lado - 8)}" height="${n0(lado - 8)}" viewBox="${n0(medio[0] - L / 2)} ${n0(medio[1] - L / 2)} ${L} ${L}"><rect x="${n0(medio[0] - L / 2)}" y="${n0(medio[1] - L / 2)}" width="${L}" height="${L}" fill="#fbfaf6"/><use href="#barrio"/>${chapa(en(l.t, l.s, 8), 4.5, k)}${cornisas.map((_, j) => letra(j, 3.6)).join('')}<rect x="${n0(medio[0] - L / 2)}" y="${n0(medio[1] - L / 2)}" width="${L}" height="${L}" fill="none" stroke="#8b897f"/></svg>`;
 });
 const total = alto + 40 + Math.ceil(todas.length / COL) * (lado + 34) + 70, py = z0 + total - 48;
 const pie = ['Color fuerte: tejados de ida y vuelta a la escalera. Color flojo: se baja a ellos y no se vuelve a subir. Gris oscuro (R): reservas.', 'Triángulo amarillo: pie de la escalera. Raya amarilla con letra: alero. Aro negro: donde se empieza. Norte, arriba.'];
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${n0(x0)} ${n0(z0)} ${n0(ancho)} ${n0(total)}" font-family="system-ui, sans-serif"><title>Escaleras y aleros propuestos</title><rect x="${n0(x0)}" y="${n0(z0)}" width="${n0(ancho)}" height="${n0(total)}" fill="#fbfaf6"/><defs><clipPath id="recorte"><rect x="${n0(x0)}" y="${n0(z0)}" width="${n0(ancho)}" height="${n0(alto)}"/></clipPath></defs>
<g clip-path="url(#recorte)"><g id="barrio">${base.join('\n')}</g><path d="${camino(Z.limite)}" fill="none" stroke="#1b1b19" stroke-width="1.5" stroke-dasharray="8 5"/><circle cx="${n0(INICIO[0])}" cy="${n0(INICIO[1])}" r="7" fill="none" stroke="#1b1b19" stroke-width="3"/>${todas.map((l, k) => chapa(en(l.t, l.s, 18), 14, k)).join('')}${cornisas.map((_, k) => letra(k, 8)).join('')}</g>
${recuadros.join('\n')}
${pie.map((x, k) => `<text x="${n0(x0 + 8)}" y="${n0(py + k * 20)}" font-size="14" fill="#1b1b19">${x}</text>`).join('')}</svg>
`;
}
function n0(x: number): number { return +x.toFixed(1); }

const opcion = (que: string, si: number) => { const i = process.argv.indexOf(que); return i < 0 ? si : Number(process.argv[i + 1]); };
const elegidos = () => ALEROS.flatMap(a => aleros([EDIFICIO.get(a.edificio)!]).filter(x => x.t.indice === a.tramo));
const DESTINO = '../docs/superpowers/plans/2026-12-30-vertical-escaleras';
if (process.argv.includes('--material')) {
 const elegidas = PROPUESTA.map(lugarDe), reservas = RESERVA.map(lugarDe), cornisas = elegidos();
 if (cornisas.length !== ALEROS.length) throw new Error('Una de las cornisas ya no une nada');
 const de = (k: number) => `${k + 1}`, r = (k: number) => `R${k + 1}`, todas = [...elegidas, ...reservas];
 await writeFile(`${DESTINO}.svg`, mapa(elegidas, reservas, cornisas));
 // Las tablas van entre marcas: lo escrito a mano alrededor se queda.
 const partes: Record<string, string> = { escaleras: tablaDe(elegidas, de), reservas: tablaDe(reservas, r), aleros: tablaAleros(cornisas, todas, k => (k < elegidas.length ? de(k) : r(k - elegidas.length))), comprobado: `${tablaComprobada(elegidas, de)}\n${tablaComprobada(reservas, r).split('\n').slice(2).join('\n')}` };
 let md = await readFile(`${DESTINO}.md`, 'utf8');
 for (const [k, tabla] of Object.entries(partes)) md = md.replace(new RegExp(`(<!-- ${k} -->\\n)[^]*?(\\n<!-- /${k} -->)`), (_, a: string, b: string) => a + tabla + b);
 await writeFile(`${DESTINO}.md`, md);
 console.log(todas.every(vale) ? 'Todas cumplen' : 'HAY ALGUNA QUE NO CUMPLE');
} else if (process.argv.includes('--fotos')) {
 const escaleras = [...PROPUESTA, ...RESERVA].map(lugarDe).map((l, k) => {
  const n = l.t.normal, d = Math.min(13, vistaLibre(M, l.pie, [l.pie[0] + n[0], l.pie[1] + n[1]], 30) - 0.5);
  return { n: k < PROPUESTA.length ? `${k + 1}` : `r${k - PROPUESTA.length + 1}`, p: en(l.t, l.s, d), rumbo: Math.atan2(-n[0], -n[1]), pared: en(l.t, l.s, 0), normal: n, pie: pieDe(l.t, l.s), tejado: tejado(l.e) };
 });
 console.log(JSON.stringify({ escaleras, aleros: elegidos().map((x, k) => ({ n: 'ABCD'[k], a: en(x.t, 0, 0.2), b: en(x.t, x.t.largo, 0.2), normal: x.t.normal, ya: pieDe(x.t, 0) + x.y, yb: pieDe(x.t, x.t.largo) + x.y, p: en(x.t, x.t.largo / 2, 3) })) }));
} else if (process.argv.includes('--aleros')) {
 const sitios = lugares().map(l => ({ l, i: isla(l) }));
 for (const x of aleros()) {
  const A = islaDe(x.a.c.p, x.a.c.e!)!, B = islaDe(x.b.c.p, x.b.c.e!)!, con = (i: Isla) => sitios.filter(q => q.i === i).length;
  // Si ya se va y se viene de una a otra, no une nada; y a una con tejados hundidos no se lleva a nadie.
  if ((A.cuadros.has(x.b.k) && B.cuadros.has(x.a.k)) || A.hundidos.size || B.hundidos.size || !(con(A) + con(B))) continue;
  console.log(`${corto(x.e.id)} tramo ${x.t.indice} · ${n1(x.t.largo)} m, y ${x.y.toFixed(2)} · ${donde(en(x.t, x.t.largo / 2, 0))} · ${entero(A.m2vuelve)} m² (${con(A)} fachadas con sitio para escalera) + ${entero(B.m2vuelve)} m² (${con(B)})`);
 }
} else {
 const todas = lugares(), buenas = todas.filter(l => { const i = isla(l); return i && !i.hundidos.size && i.m2vuelve >= 100; }), orden: Lugar[] = [];
 console.log(`${todas.length} fachadas de ${new Set(todas.map(l => real(l.e))).size} edificios cumplen; solo en ${todas.filter(l => !mortal(caidaACalle(l))).length} la caída a la calle no mata. ${buenas.length}, con una isla de 100 m² o más y sin tejados hundidos.`);
 // La más cercana al inicio y, después, siempre la que más lejos quede de las ya puestas.
 const cerca = (l: Lugar) => (orden.length ? Math.min(...orden.map(o => lejos(o.pie, l.pie))) : -lejos(l.pie, INICIO));
 while (orden.length < opcion('--n', 40) && orden.length < buenas.length) orden.push(buenas.reduce((a, b) => (cerca(b) > cerca(a) ? b : a)));
 console.log(tablaDe(orden, k => `${k + 1}`));
}
