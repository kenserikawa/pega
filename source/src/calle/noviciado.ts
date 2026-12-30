// La estación de Noviciado por dentro, debajo de la calle: de la boca de la calle San Bernardo a la del Ministerio de Justicia. Cuentas
// puras, sin escena. Es otro mundo con las mismas coordenadas que la calle; los suelos de los dos coinciden en el borde de cada escalera,
// y ahí se pasa de uno a otro. Sitios de tornos, escaleras, andenes y pasillo: OpenStreetMap (29-12-2026). Las profundidades y los anchos
// no constan: son los que hacen falta para que quepa todo.
import type { Punto, Zona } from '../../datos/lib/tipos.ts';
import { type Boca, enBoca, ESTACIONES, REBORDE } from './metro.ts';
import { crearMundo, libre, moverCuerpo, type Mundo, type Obstaculo, type Pared3, ponerEdificios, ponerObstaculos, ponerParedes } from './mundo.ts';
import type { Ronda } from './rondas.ts';
import type { Terreno } from './terreno.ts';

type Altura = (p: Punto) => number;
/** Un trozo de suelo, de planta convexa. `abierta`: sin paredes (el paso a la calle). `peldanos`: hacia dónde baja y cuántos. */
export type Pieza = {
 id: string; clase: 'calle' | 'boca' | 'pasillo' | 'vestibulo' | 'escalera' | 'anden' | 'via'; planta: Punto[]; suelo: Altura; techo: Altura;
 peldanos?: { arriba: [Punto, Punto]; abajo: [Punto, Punto]; n: number };
};
export type Muro = { a: Punto; b: Punto; pieza: Pieza };
/** `macizo`: la taquilla, en planta. */
export type Tornos = { a: Punto; b: Punto; y: number; macizo: Punto[] };
export type Noviciado = {
 mundo: Mundo;
 /** El de los guardias: los tornos se les abren. */
 guardia: Mundo;
 /** El de pintar y pegar: la cámara no se pone donde puede pasar un tren. */
 pintar: Mundo;
 /** Los muros, para tapar la vista; en los de andenes, vestíbulos y pasillo se pinta. */
 paredes: Pared3[];
 piezas: Pieza[]; muros: Muro[]; tornos: Tornos[]; bancos: { p: Punto; rumbo: number }[]; bocas: readonly Boca[];
 /** Alturas: del andén, de la vía y de los dos vestíbulos. */
 y: { anden: number; via: number; norte: number; sur: number };
};

/** La nave: el eje entre las dos vías, los andenes y la bóveda. */
export const NAVE = { x: 82, z0: 5, z1: 93, via: 3, lado: 7, alto: 2.4, flecha: 2.6 };
export const ALTO = 2.7;                    // m del suelo al techo en pasillos, escaleras y vestíbulos
/** El túnel que se ve desde el andén. */
export const TUBO = { largo: 30, medio: 2.85, alto: 2.9 };
/** La reja del pasillo a Plaza de España. */
export const REJA = { x: 64, z0: 101, z1: 104 };
const MURO = 0.3, DINTEL = 0.2;             // como en bocas.ts: el grueso del murete, y lo que baja el techo de la acera
const HONDO = { norte: 4.2, sur: 3.6 }, CUESTA = { norte: 0.17 / 0.3, sur: 0.19 / 0.3 }; // m bajo la calle, y m que baja cada metro
const BAJA_ANDEN = 4.6, BAJO_VIA = 1.1, BAJA_PASILLO = 3.4, HUELLA = 0.17;
const MURETE = 0.52, SALTA_TORNO = 0.8;
const SALE = 0.7, ENTRA = 0.5;              // m del primer peldaño: distintos, para no ir y venir en la línea

const borde = (b: Boca) => b.largo / 2 - REBORDE, hueco = (b: Boca) => b.ancho / 2 - MURO;
/** De un punto del barrio a las medidas de la boca. */
export function aBoca({ p, rumbo }: Boca, q: Punto): Punto {
 const s = Math.sin(rumbo), c = Math.cos(rumbo), x = q[0] - p[0], z = q[1] - p[1];
 return [x * c - z * s, x * s + z * c];
}

export const BOCAS_NOVICIADO: readonly Boca[] = ESTACIONES.find(e => e.id === 'noviciado')!.bocas;

const METRO = 'metro:';
/** ¿Es un muro del metro? Lo que hay en ellos es de abajo: ni cuenta como calle ni lo ve quien pasa por encima. */
export const esDelMetro = (edificio: string): boolean => edificio.startsWith(METRO);
/** Por dónde hace la ronda el guardia: un andén, el vestíbulo sur, el otro andén y el vestíbulo norte. */
export const RONDA_METRO: Ronda = ([[82, -9.8, 3], [77, -9, 0], [77, 6, 0], [77.4, 30, 3], [77.4, 60, 3], [77, 92, 0], [77, 101, 0], [82, 102.5, 4], [87, 101, 0], [87, 92, 0], [86.6, 60, 3], [86.6, 30, 3], [87, 6, 0], [87, -9, 0]] as const).map(([x, z, para]) => ({ punto: [x, z], para }));
/** Dónde espera el guardia de cada boca, junto a los tornos y por fuera. */
export const PUESTOS: readonly Punto[] = [[82.2, -12.95], [79.8, 106.4]];
const GENTE = 7;

/** ¿Está en el primer peldaño, viniendo de la calle? */
export const entraEn = (p: Punto): boolean => BOCAS_NOVICIADO.some(b => { const [x, z] = aBoca(b, p); return Math.abs(x) < hueco(b) && z < borde(b) + ENTRA && z > borde(b) - 1; });
/** ¿Ha salido ya a la acera? */
export const saleDe = (p: Punto): boolean => BOCAS_NOVICIADO.some(b => { const [x, z] = aBoca(b, p); return Math.abs(x) < b.ancho && z < b.largo && z > borde(b) && (z > borde(b) + SALE || Math.abs(x) > b.ancho / 2 - 0.05); });

const juntoABoca = (p: Punto) => BOCAS_NOVICIADO.some(b => { const [x, z] = aBoca(b, p); return Math.abs(x) < 9 && z > -b.largo / 2 && z < 12; });
const caja = (x0: number, z0: number, x1: number, z1: number): Punto[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];

/** ¿Está p en la planta convexa, o a `pelo` de su borde? */
export function enPlanta(planta: Punto[], [x, z]: Punto, pelo = 1e-6): boolean {
 let giro = 0;
 for (let i = 0; i < planta.length; i++) {
  const a = planta[i], b = planta[(i + 1) % planta.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), d = ((b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0])) / l;
  if (Math.abs(d) <= pelo) continue;
  if (giro && Math.sign(d) !== giro) return false;
  giro = Math.sign(d);
 }
 return true;
}

/** Los trozos del lado a–b que no dan a otra pieza. */
function cerrados(a: Punto, b: Punto, otras: Pieza[]): [Punto, Punto][] {
 const l = Math.hypot(b[0] - a[0], b[1] - a[1]), u: Punto = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
 const al = (q: Punto) => (q[0] - a[0]) * u[0] + (q[1] - a[1]) * u[1], fuera = (q: Punto) => Math.abs((q[0] - a[0]) * u[1] - (q[1] - a[1]) * u[0]);
 let quedan: [number, number][] = [[0, l]];
 for (const { planta } of otras) planta.forEach((c, i) => {
  const d = planta[(i + 1) % planta.length];
  if (fuera(c) > 1e-3 || fuera(d) > 1e-3) return;
  const t0 = Math.min(al(c), al(d)), t1 = Math.max(al(c), al(d));
  quedan = quedan.flatMap(([p, q]) => [[p, Math.min(q, t0)], [Math.max(p, t1), q]].filter(([m, n]) => n - m > 1e-3) as [number, number][]);
 });
 return quedan.map(([p, q]) => [[a[0] + u[0] * p, a[1] + u[1] * p], [a[0] + u[0] * q, a[1] + u[1] * q]]);
}

/** La bajada desde la calle: el paso de la acera, el tramo a cielo abierto y el que va ya bajo techo. */
function bajada(b: Boca, id: 'norte' | 'sur', t: Terreno): { piezas: Pieza[]; pie: [Punto, Punto]; y: number } {
 const z1 = borde(b), i = hueco(b), tapa = -b.largo / 2 + MURO, largo = HONDO[id] / CUESTA[id], pie = z1 - largo, en = (x: number, z: number) => enBoca(b, [x, z]);
 const calle: Altura = p => t.cota(p[0], p[1]), y = calle(en(0, z1)) - HONDO[id];
 const suelo: Altura = p => {
  const [x, z] = aBoca(b, p), k = Math.max(0, Math.min(1, (z1 - z) / largo));
  return k === 0 ? calle(p) : calle(en(x, z1)) * (1 - k) + y * k;
 };
 const tramo = (z0: number, z2: number): Punto[] => [en(-i, z0), en(i, z0), en(i, z2), en(-i, z2)], nada = () => Infinity;
 const peldanos = { arriba: [en(-i, z1), en(i, z1)] as [Punto, Punto], abajo: [en(-i, pie), en(i, pie)] as [Punto, Punto], n: Math.round(HONDO[id] / HUELLA) };
 return {
  y, pie: peldanos.abajo,
  piezas: [
   { id: `calle-${id}`, clase: 'calle', planta: [en(-b.ancho / 2 - 0.6, z1), en(b.ancho / 2 + 0.6, z1), en(b.ancho / 2 + 0.6, z1 + 1.6), en(-b.ancho / 2 - 0.6, z1 + 1.6)], suelo, techo: nada },
   { id: `boca-${id}`, clase: 'boca', planta: tramo(tapa, z1), suelo, techo: nada, peldanos },
   { id: `bajada-${id}`, clase: 'escalera', planta: tramo(pie, tapa), suelo, techo: p => Math.min(suelo(p) + ALTO, calle(p) - DINTEL) },
  ],
 };
}

/** Una escalera recta entre dos alturas; `eje`: a lo largo de cuál va. */
function escalera(id: string, [x0, z0, x1, z1]: [number, number, number, number], eje: 0 | 1, y0: number, y1: number): Pieza {
 const de = eje ? z0 : x0, l = (eje ? z1 : x1) - de, suelo: Altura = p => y0 + (y1 - y0) * Math.max(0, Math.min(1, (p[eje] - de) / l));
 const extremo = (k: number): [Punto, Punto] => (eje ? [[x0, k], [x1, k]] : [[k, z0], [k, z1]]), [alto, bajo] = y0 > y1 ? [de, de + l] : [de + l, de];
 return { id, clase: 'escalera', planta: caja(x0, z0, x1, z1), suelo, techo: p => suelo(p) + ALTO, peldanos: { arriba: extremo(alto), abajo: extremo(bajo), n: Math.round(Math.abs(y1 - y0) / HUELLA) } };
}

export function crearNoviciado(t: Terreno): Noviciado {
 const [n, s] = BOCAS_NOVICIADO, norte = bajada(n, 'norte', t), sur = bajada(s, 'sur', t), { x, z0, z1, via, lado } = NAVE;
 const y = { anden: norte.y - BAJA_ANDEN, via: norte.y - BAJA_ANDEN - BAJO_VIA, norte: norte.y, sur: sur.y }, plano = (h: number): Altura => () => h;
 const boveda: Altura = p => y.anden + NAVE.alto + NAVE.flecha * Math.sqrt(Math.max(0, 1 - ((p[0] - x) / lado) ** 2));
 const [no, ne] = [...norte.pie].sort((a, b) => a[0] - b[0]), [so, se] = [...sur.pie].sort((a, b) => a[0] - b[0]);
 const piezas: Pieza[] = [
  ...norte.piezas, ...sur.piezas,
  { id: 'vestibulo-norte', clase: 'vestibulo', planta: [[74.5, -14.8], no, ne, [89.5, -13.5], [89.5, -8], [74.5, -8]], suelo: plano(y.norte), techo: plano(y.norte + ALTO) },
  { id: 'vestibulo-sur', clase: 'vestibulo', planta: [[74, 100], [91, 100], [91, 109], se, so, [74, 107.5]], suelo: plano(y.sur), techo: plano(y.sur + ALTO) },
  escalera('no', [75.5, -8, 78.5, z0], 1, y.norte, y.anden), escalera('ne', [85.5, -8, 88.5, z0], 1, y.norte, y.anden),
  escalera('so', [75.5, z1, 78.5, 100], 1, y.anden, y.sur), escalera('se', [85.5, z1, 88.5, 100], 1, y.anden, y.sur),
  { id: 'anden-oeste', clase: 'anden', planta: caja(x - lado, z0, x - via, z1), suelo: plano(y.anden), techo: boveda },
  { id: 'anden-este', clase: 'anden', planta: caja(x + via, z0, x + lado, z1), suelo: plano(y.anden), techo: boveda },
  { id: 'via', clase: 'via', planta: caja(x - via, z0, x + via, z1), suelo: plano(y.via), techo: boveda },
  escalera('transbordo', [68, REJA.z0, 74, REJA.z1], 0, y.sur - BAJA_PASILLO, y.sur),
  { id: 'pasillo', clase: 'pasillo', planta: caja(REJA.x, REJA.z0, 68, REJA.z1), suelo: plano(y.sur - BAJA_PASILLO), techo: plano(y.sur - BAJA_PASILLO + ALTO) },
 ];
 const muros = piezas.filter(p => p.clase !== 'calle').flatMap(p => p.planta.flatMap((a, i) => cerrados(a, p.planta[(i + 1) % p.planta.length], piezas.filter(o => o !== p)).map(([c, d]) => ({ a: c, b: d, pieza: p }))));
 const tornos: Tornos[] = [
  { a: [74.5, -12], b: [83, -12], y: y.norte, macizo: caja(83, -13, 89.5, -11) },
  { a: [79, 105.3], b: [91, 105.3], y: y.sur, macizo: caja(74, 104.3, 79, 106.3) },
 ];
 const bancos = [16, 34, 64, 82].flatMap(z => [{ p: [x - lado + 0.35, z] as Punto, rumbo: Math.PI / 2 }, { p: [x + lado - 0.35, z] as Punto, rumbo: -Math.PI / 2 }]);

 // Los bordes de andén son como los tornos: paran el cuerpo, no la cámara, y se pasan (a la vía o de vuelta) saltando.
 const filos = [x - via, x + via].map((k): [Punto, Punto] => [[k, z0], [k, z1]]);
 const macizos = tornos.flatMap(q => q.macizo.map((a, i) => ({ a, b: q.macizo[(i + 1) % 4], alto: q.y + ALTO })));
 // La pieza de un punto, probando antes la última: se pregunta muchas veces seguidas por el mismo sitio.
 let ultima = piezas[0];
 const pieza = (p: Punto) => (enPlanta(ultima.planta, p) ? ultima : (ultima = piezas.find(q => enPlanta(q.planta, p)) ?? ultima, enPlanta(ultima.planta, p) ? ultima : null));
 const nada: Zona = { version: 1, id: 'noviciado', nombre: 'Noviciado', origen: { este: 0, norte: 0 } as unknown as Zona['origen'], limite: caja(50, -40, 110, 130), edificios: [], calles: [], pegables: [], aceras: [], peatonales: [], cruces: [] } as unknown as Zona;
 const GROSOR = 0.6; // más que el paso con que se mira si algo tapa la vista
 const suelto = (h: number): Terreno => ({ llano: false, cota: () => h, base: () => h });
 const paredes: Pared3[] = piezas.flatMap(q => muros.filter(w => w.pieza === q).map(({ a, b }, k): Pared3 => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), c = q.planta.reduce((s, v) => [s[0] + v[0] / q.planta.length, s[1] + v[1] / q.planta.length] as Punto, [0, 0] as Punto);
  let n: Punto = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l];
  if (n[0] * (c[0] - a[0]) + n[1] * (c[1] - a[1]) > 0) n = [-n[0], -n[1]];
  const fuera = (p: Punto): Punto => [p[0] + n[0] * GROSOR, p[1] + n[1] * GROSOR], plana = /^(anden|vestibulo|pasillo)$/.test(q.clase) && !(q.id === 'pasillo' && a[0] === REJA.x && b[0] === REJA.x);
  const medio: Punto = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], h = q.suelo(medio);
  return { id: `${METRO}noviciado:${q.id}:${k}`, planta: [a, b, fuera(b), fuera(a), a], plantas: 1, altura: Math.min(ALTO, Math.min(q.techo(a), q.techo(b)) - h), terreno: suelto(h), caras: plana ? 1 : 0 };
 }));
 for (const [k, q] of tornos.entries()) paredes.push({ id: `${METRO}noviciado:taquilla:${k}`, planta: [...q.macizo, q.macizo[0]], plantas: 1, altura: ALTO, terreno: suelto(q.y), caras: 0 });
 const crear = (vallas: [Punto, Punto][]): Mundo => {
 const mundo: Mundo = {
  ...crearMundo(nada, vallas),
  // Fuera de las piezas, junto a una boca está la acera, que para la cámara; en lo demás no hay nada.
  terreno: { llano: false, cota: (px, pz) => pieza([px, pz])?.suelo([px, pz]) ?? (juntoABoca([px, pz]) ? t.cota(px, pz) : y.via - 5), base: e => (e as Pared3).terreno?.cota(0, 0) ?? 0 },
  sube: SALTA_TORNO,
  techo: p => pieza(p)?.techo(p) ?? Infinity,
  dentro: p => !!pieza(p) && !tornos.some(q => enPlanta(q.macizo, p)),
 };
 ponerParedes(mundo, [...muros.map(({ a, b, pieza }) => ({ a, b, alto: pieza.clase === 'boca' ? Math.max(t.cota(...a), t.cota(...b)) + MURETE : Infinity })), ...macizos]);
 ponerObstaculos(mundo, bancos.flatMap(({ p }): Obstaculo[] => [-0.7, 0, 0.7].map(k => ({ p: [p[0], p[1] + k], r: 0.35 }))));
 ponerEdificios(mundo, paredes);
 return mundo;
 };
 const mundo = crear([...tornos.map((q): [Punto, Punto] => [q.a, q.b]), ...filos]), guardia = crear(filos);
 // La gente va del vestíbulo a los andenes; a la calle no sale nadie, ni se mete en el pasillo cerrado.
 const pasea = (p: Punto) => { const q = pieza(p); return !!q && /^(anden|vestibulo)-|^(no|ne|so|se)$/.test(q.id); };
 const sitios: Punto[] = [];
 for (const q of piezas) if (/^(anden|vestibulo)-/.test(q.id)) for (let px = 74.5; px < 91; px += 1) for (let pz = -14; pz < 109; pz += 2) if (enPlanta(q.planta, [px, pz]) && libre(mundo, [px, pz])) sitios.push([px, pz]);
 mundo.gente = { sitios, cuantos: GENTE, vale: pasea };
 const pintar: Mundo = { ...mundo, ocupa: ([px, pz], r) => Math.abs(px - x) < via - 0.25 + r && pz > z0 && pz < z1 };
 return { mundo, guardia, pintar, paredes, piezas, muros, tornos, bancos, bocas: BOCAS_NOVICIADO, y };
}

/** La pieza en que está p; null, fuera. */
export const piezaEn = (n: Noviciado, p: Punto): Pieza | null => n.piezas.find(q => enPlanta(q.planta, p)) ?? null;
/** Ya abajo del todo, donde no llega nada de la calle. */
export const hondo = (n: Noviciado, p: Punto): boolean => { const c = piezaEn(n, p); return !!c && !/^(calle|boca|bajada)-/.test(c.id); };
/** Metros en planta hasta el primer peldaño más cercano. */
export const aLaCalle = (p: Punto): number => Math.min(...BOCAS_NOVICIADO.map(b => { const q = enBoca(b, [0, borde(b)]); return Math.hypot(p[0] - q[0], p[1] - q[1]); }));

const ECHA = 4; // m/s
/** Un paso escalera arriba, hacia la boca que tiene más cerca: con la policía detrás no se puede esperar ahí. */
export function haciaFuera(m: Mundo, p: Punto, dt: number): Punto {
 const b = [...BOCAS_NOVICIADO].sort((x, y) => Math.hypot(x.p[0] - p[0], x.p[1] - p[1]) - Math.hypot(y.p[0] - p[0], y.p[1] - p[1]))[0];
 return moverCuerpo(m, p, [Math.sin(b.rumbo) * ECHA * dt, Math.cos(b.rumbo) * ECHA * dt]);
}
