// De OpenStreetMap a la vida de la calle: cada cosa en su sitio real, pero solo si no estorba (REGLAS), y cada local en un vano
// comercial de las fachadas. Solo para Node: lo usa
// el guion datos/vida.ts, que escribe el fichero, y los tests.
import type { Punto, Zona } from './tipos.ts';
import { ejeCercano } from './aceras.ts';
import { aLocal, lonLatAUtm } from './geo.ts';
import { angulo, dentro, distanciaASegmento, r1 } from './plano.ts';
import { azar, hash, type Vano, vanosDe } from '../../src/calle/casas.ts';
import { FUENTES } from '../../src/calle/fuentes.ts';
import { obstaculosBocas } from '../../src/calle/metro.ts';
import { MONUMENTOS, obstaculosMonumentos, pisaMonumento } from '../../src/calle/monumentos.ts';
import { crearMundo, libre, type Mundo, sobreCalzada, vistaLibre } from '../../src/calle/mundo.ts';
import { tipoDeLocal } from '../../src/calle/pictogramas.ts';
import { sitiosCarteles } from '../../src/calle/rotulos.ts';
import { fachadasACalle } from '../../src/calle/trazos.ts';
import { type CocheAparcado, type DatosVida, gradosARumbo, type Local, type Mueble, MUEBLES, type Orientado, rumboAGrados, type Talla, type TipoLocal, TOLDO, vidaVacia } from './vida.ts';

export type ElementoOsm = { type: string; id: number; lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Record<string, string> };

/**
 * En metros. `aLaAcera`: lo más que se mueve algo para que quepa. `pared`: lo que queda libre hasta la fachada, para que pase un peatón.
 * `poste`: a farolas, señales y semáforos. `junto`: entre dos cosas de la vida. `ejePeatonal`: al eje de una calle peatonal, por donde
 * pasa el coche patrulla. `vista`: hasta dónde se busca una calle desde la que se vea (lo que queda en un patio cerrado no se pone).
 * `vano`: de un local a su vano de fachada. `tallas`: el sitio hasta la fachada más cercana que pide un árbol mediano y uno grande
 * (con menos, pequeño), para que la copa no se meta en los balcones. `cartel`: del centro de un vano a un cartel de calle o a una
 * señal de pared, para que la banderola no los tape. `toldos`: lo que queda libre entre dos toldos, y entre un toldo y un poste.
 * `mesas`: cuántas saca una terraza, a cuánto de la pared, cada cuánto a lo largo de ella, hasta dónde tiene que seguir la acera
 * para que se pueda pasar, y lo que dejan libre ante un portal. `motos`: cada cuánto van en su aparcamiento y cuántas se ponen como mucho.
 * `coches`: el medio ancho y el medio largo de uno aparcado, cada cuánto van en fila y en batería, desde qué ancho de banda van en batería, cuántas plazas quedan
 * libres (tanto por uno), y lo que dejan a árboles y muebles, a un poste, a una pared y al eje de la calle, por donde pasan los que circulan.
 * `marquesina`: del poste de la parada al centro de su marquesina, a lo largo de la calle.
 */
export const REGLAS = { aLaAcera: 1.5, pared: 1, poste: 0.8, junto: 0.8, ejePeatonal: 1.5, vista: 80, vano: 12, tallas: [2, 3.5] as [number, number],
 cartel: 1.2, toldos: 0.2, mesas: { n: 3, pared: 0.8, cada: 1.8, paso: 2.3, portal: 1.2 }, motos: { cada: 0.9, max: 6 }, marquesina: 2.5,
 coches: { medio: [0.9, 2.15] as [number, number], fila: 5.3, bateria: 2.5, ancha: 3.5, libres: 0.25, junto: 0.45, poste: 0.2, pared: 0.8, eje: 1.1 } };

/** Los puntos de cada mueble que tienen que caber, [a lo largo de la calle, hacia ella] desde su centro: así deja el mismo paso que lo pequeño, pero contado desde su borde. */
export const HUELLAS: Record<Mueble, Punto[]> = {
 motos: [[0, 0], [0, 0.9], [0, -0.9]],
 contenedores: [[0, 0], [-0.75, 0.55], [0.75, 0.55], [-0.75, -0.55], [0.75, -0.55]],
 buzones: [[0, 0]],
 kioscos: [[0, 0], [-1.2, 0.95], [1.2, 0.95], [-1.2, -0.95], [1.2, -0.95]],
 marquesinas: [[0, 0], [-1.6, 0.6], [1.6, 0.6], [-1.6, -0.6], [1.6, -0.6]],
};

const CLASES = ['arboles', 'bancos', 'papeleras', 'metros', 'buses', 'bicis', 'fuentes'] as const;
type Clase = (typeof CLASES)[number];
const ORIENTADAS = new Set<Clase>(['bancos', 'bicis']);
const TERRAZAS = new Set<TipoLocal>(['bar', 'cafe', 'restaurante']);
const CARDINALES: Record<string, number> = { N: 0, NE: 45, E: 90, SE: 135, S: 180, SW: 225, W: 270, NW: 315 };

function claseDe(t: Record<string, string>): Clase | null {
 if (t.natural === 'tree') return 'arboles';
 if (t.railway === 'subway_entrance') return 'metros';
 if (t.highway === 'bus_stop') return 'buses';
 switch (t.amenity) {
  case 'bench': return 'bancos';
  case 'waste_basket': return 'papeleras';
  case 'bicycle_parking': case 'bicycle_rental': return 'bicis';
  case 'drinking_water': case 'fountain': return 'fuentes';
 }
 return null;
}

/** Qué mueble grande sale de unas etiquetas. Los contenedores, solo los de la calle; de las paradas, las que tienen marquesina. */
function muebleDe(t: Record<string, string>): Mueble | null {
 if (t.highway === 'bus_stop') return t.shelter === 'yes' ? 'marquesinas' : null;
 if (t.shop === 'kiosk') return 'kioscos';
 switch (t.amenity) {
  case 'motorcycle_parking': return 'motos';
  case 'recycling': return t.recycling_type === 'container' ? 'contenedores' : null;
  case 'post_box': return 'buzones';
 }
 return null;
}

/** Una rejilla para preguntar qué hay cerca de un punto: cada cosa se apunta en las celdas que toca su caja. */
function rejilla<T>(lado: number) {
 const celdas = new Map<string, T[]>();
 return {
  poner(x0: number, z0: number, x1: number, z1: number, cosa: T) {
   for (let i = Math.floor(x0 / lado); i <= Math.floor(x1 / lado); i++)
    for (let j = Math.floor(z0 / lado); j <= Math.floor(z1 / lado); j++) {
     const k = `${i},${j}`, c = celdas.get(k);
     if (c) c.push(cosa); else celdas.set(k, [cosa]);
    }
  },
  en: (p: Punto): T[] => celdas.get(`${Math.floor(p[0] / lado)},${Math.floor(p[1] / lado)}`) ?? [],
 };
}

/** Lo que hay que saber del barrio para decidir si algo cabe en un punto. */
function sitios(zona: Zona) {
 const mundo = crearMundo(zona), margen = Math.max(REGLAS.pared, REGLAS.poste, REGLAS.junto, ...REGLAS.tallas) + 0.1;
 const paredes = rejilla<[Punto, Punto]>(10), postes = rejilla<Punto>(10), puestos = rejilla<Punto>(10);
 for (const e of zona.edificios)
  for (let i = 0; i + 1 < e.planta.length; i++) {
   const a = e.planta[i], b = e.planta[i + 1];
   paredes.poner(Math.min(a[0], b[0]) - margen, Math.min(a[1], b[1]) - margen, Math.max(a[0], b[0]) + margen, Math.max(a[1], b[1]) + margen, [a, b]);
  }
 for (const x of zona.pegables) postes.poner(x.p[0] - margen, x.p[1] - margen, x.p[0] + margen, x.p[1] + margen, x.p);
 const tramos = zona.calles.flatMap(c => c.eje.slice(1).map((b, i): [Punto, Punto] => [c.eje[i], b]));
 const peatonales = zona.calles.filter(c => c.peatonal).flatMap(c => c.eje.slice(1).map((b, i): [Punto, Punto] => [c.eje[i], b]));
 const lejos = (a: Punto, b: Punto) => Math.hypot(a[0] - b[0], a[1] - b[1]);
 const proyectar = (p: Punto, [a, b]: [Punto, Punto]): Punto => {
  const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz, t = l2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l2)) : 0;
  return [a[0] + dx * t, a[1] + dz * t];
 };
 /** Los puntos de calle más cercanos a p (uno por tramo), del más cercano al más lejano. */
 const calles = (p: Punto) => tramos.map(t => proyectar(p, t)).map(q => ({ q, d: lejos(p, q) })).filter(x => x.d <= REGLAS.vista).sort((a, b) => a.d - b.d);
 /** Por qué no cabe algo en p, o null si cabe. `conPared`: guardando el paso junto a la fachada (las mesas de una terraza no lo guardan). */
 const pega = (p: Punto, conPared = true): string | null => {
  if (!dentro(p, zona.limite)) return 'fuera del barrio';
  if (!libre(mundo, p)) return 'dentro de un edificio o pegado a su pared';
  if (sobreCalzada(mundo, p)) return 'en la calzada';
  if (conPared && paredes.en(p).some(([a, b]) => distanciaASegmento(p, a, b) < REGLAS.pared - 1e-9)) return 'a menos de 1 m de una pared';
  if (postes.en(p).some(q => lejos(p, q) < REGLAS.poste - 1e-9)) return 'pegado a una farola, una señal o un semáforo';
  if (peatonales.some(([a, b]) => distanciaASegmento(p, a, b) < REGLAS.ejePeatonal - 1e-9)) return 'en el paso del coche patrulla por una calle peatonal';
  return null;
 };
 /** ¿Se ve p desde alguna de las tres calles más cercanas? Lo que queda en un patio cerrado, no. */
 const aLaVista = (p: Punto) => calles(p).slice(0, 3).some(({ q, d }) => d < 0.5 || vistaLibre(mundo, p, q, d) >= d);
 /** La talla más grande que cabe en p sin que la copa llegue a una fachada. */
 const talla = (p: Punto): Talla => {
  const hueco = Math.min(Infinity, ...paredes.en(p).map(([a, b]) => distanciaASegmento(p, a, b)));
  return hueco < REGLAS.tallas[0] - 1e-9 ? 0 : hueco < REGLAS.tallas[1] - 1e-9 ? 1 : 2;
 };
 /** ¿Se puede andar por p? En la acera o en una calle peatonal: ni calzada ni edificio. */
 const acera = (p: Punto) => dentro(p, zona.limite) && libre(mundo, p) && !sobreCalzada(mundo, p);
 const ocupado = (p: Punto) => puestos.en(p).some(q => lejos(p, q) < REGLAS.junto - 1e-9);
 const ocupar = (p: Punto) => puestos.poner(p[0] - margen, p[1] - margen, p[0] + margen, p[1] + margen, p);
 // Los monumentos y las bocas de metro no están en la zona: los pone la web.
 const fijos = zona.id === 'malasana' ? [...obstaculosMonumentos([...MONUMENTOS, ...FUENTES]), ...obstaculosBocas()] : [];
 const huella = (c: Mueble, { p, rumbo }: Orientado) => HUELLAS[c].map(([x, z]): Punto => [p[0] + x * Math.cos(rumbo) + z * Math.sin(rumbo), p[1] - x * Math.sin(rumbo) + z * Math.cos(rumbo)]);
 /** Lo mismo que `pega`, para un mueble entero. */
 const pegaMueble = (c: Mueble, o: Orientado): string | null => {
  for (const q of huella(c, o)) { const r = pega(q) ?? (pisaMonumento(fijos, q, REGLAS.junto) ? 'encima de un monumento o de una boca de metro' : null); if (r) return r; }
  return null;
 };
 /** Lo mismo, para un coche aparcado, que sí puede estar en la calzada: solo donde hay una banda de aparcamiento. */
 const pegaCoche = (o: CocheAparcado): string | null => {
  const { medio: [a, l], poste, pared, eje } = REGLAS.coches, s = Math.sin(o.rumbo), c = Math.cos(o.rumbo);
  const en = (x: number, z: number): Punto => [o.p[0] + x * c + z * s, o.p[1] - x * s + z * c];
  const borde = [-1, 1].flatMap(k => [-1, -0.5, 0, 0.5, 1].map(t => en(k * a, t * l))), ruedas = [-1, 1].flatMap(k => [-1, 1].map(t => en(k * 0.75, t * 1.35)));
  if (borde.some(q => !dentro(q, zona.limite))) return 'fuera del barrio';
  if (borde.some(q => !libre(mundo, q) || paredes.en(q).some(([x, y]) => distanciaASegmento(q, x, y) < pared - 1e-9))) return 'pegado a una pared';
  if (ruedas.some(q => sobreCalzada(mundo, q) !== o.hondo)) return 'con unas ruedas en la acera y otras en la calzada';
  if (borde.some(q => tramos.some(([x, y]) => distanciaASegmento(q, x, y) < eje - 1e-9))) return 'en el paso de los que circulan';
  if (borde.some(q => pisaMonumento(fijos, q, REGLAS.junto))) return 'encima de un monumento o de una boca de metro';
  if (postes.en(o.p).concat(...borde.map(postes.en)).some(q => distanciaACoche(q, o) < poste)) return 'pegado a una farola, una señal o un semáforo';
  return null;
 };
 return { pegaCoche, huella, pegaMueble, pega, aLaVista, ocupado, ocupar, calles, talla, acera, mundo };
}

/** Hacia dónde mira un banco: lo que diga su etiqueta `direction` (grados desde el norte, o un punto cardinal) o, si no, la calle. */
function rumboDe(t: Record<string, string>, p: Punto, calle: Punto | undefined): number {
 const d = t.direction === undefined ? NaN : CARDINALES[t.direction.toUpperCase()] ?? Number(t.direction);
 if (Number.isFinite(d)) return gradosARumbo(rumboAGrados(gradosARumbo(180 - d)));
 return calle && (calle[0] !== p[0] || calle[1] !== p[1]) ? gradosARumbo(rumboAGrados(angulo(calle[0] - p[0], calle[1] - p[1]))) : 0;
}

/** De un punto a la chapa de un coche aparcado (0, dentro). */
export function distanciaACoche(q: Punto, o: Orientado): number {
 const [a, l] = REGLAS.coches.medio, dx = q[0] - o.p[0], dz = q[1] - o.p[1], s = Math.sin(o.rumbo), c = Math.cos(o.rumbo);
 return Math.hypot(Math.max(0, Math.abs(c * dx - s * dz) - a), Math.max(0, Math.abs(s * dx + c * dz) - l));
}

/** Los sitios que se prueban para algo que va en p: ahí mismo y, si no, alrededor, hasta REGLAS.aLaAcera. */
function* alrededor(p: Punto): Generator<Punto> {
 yield p;
 for (let r = 0.3; r <= REGLAS.aLaAcera + 1e-9; r += 0.3)
  for (let k = 0; k < 12; k++) { const a = (k / 12) * 2 * Math.PI; yield [r1(p[0] + Math.cos(a) * r), r1(p[1] + Math.sin(a) * r)]; }
}

const porSitio = (a: Punto, b: Punto) => a[0] - b[0] || a[1] - b[1];

type Toldo = { p: Punto; rumbo: number; ancho: number };
/** ¿Se pisan dos toldos (o quedan a menos de `margen`)? Cada uno, un rectángulo que sale TOLDO.vuelo de su pared. */
export function toldosSeTocan(a: Toldo, b: Toldo, margen = 0): boolean {
 const caja = (t: Toldo) => {
  const n: Punto = [Math.sin(t.rumbo), Math.cos(t.rumbo)], u: Punto = [n[1], -n[0]];
  return { c: [t.p[0] + (n[0] * TOLDO.vuelo) / 2, t.p[1] + (n[1] * TOLDO.vuelo) / 2] as Punto, ejes: [u, n], medios: [t.ancho / 2 + margen / 2, TOLDO.vuelo / 2 + margen / 2] };
 };
 const A = caja(a), B = caja(b), d: Punto = [B.c[0] - A.c[0], B.c[1] - A.c[1]];
 // Dos rectángulos girados no se tocan si los separa alguno de sus cuatro ejes.
 for (const e of [...A.ejes, ...B.ejes]) {
  const radio = (c: typeof A) => c.medios[0] * Math.abs(c.ejes[0][0] * e[0] + c.ejes[0][1] * e[1]) + c.medios[1] * Math.abs(c.ejes[1][0] * e[0] + c.ejes[1][1] * e[1]);
  if (Math.abs(d[0] * e[0] + d[1] * e[1]) >= radio(A) + radio(B) - 1e-9) return false;
 }
 return true;
}

/** Un vano comercial donde cabe un local: su centro exacto en la pared (`c`), lo que se guarda de él y su sitio en la fachada. */
type VanoLibre = Toldo & { c: Punto; a: Punto; u: Punto; n: Punto; s: number; largo: number; vanos: Vano[] };
const claveVano = (p: Punto) => `${p[0]},${p[1]}`;

/**
 * Los vanos con escaparate o persiana donde cabe un local: los de casas de dos plantas o más (la banderola va a la altura de la
 * primera) que dan a un sitio por donde se anda, sin un poste en medio del toldo y sin un cartel de calle o una señal de pared
 * donde iría la banderola.
 */
function vanosLibres(zona: Zona, mundo: Mundo): VanoLibre[] {
 const carteles = sitiosCarteles(zona, mundo);
 let paso = carteles.next();
 while (!paso.done) paso = carteles.next();
 const colgado = rejilla<Punto>(10), postes = rejilla<Punto>(10), margen = REGLAS.cartel + 0.1, alcance = TOLDO.ancho / 2 + TOLDO.vuelo + REGLAS.toldos + 0.1;
 for (const c of paso.value) colgado.poner(c.centro[0] - margen, c.centro[2] - margen, c.centro[0] + margen, c.centro[2] + margen, [c.centro[0], c.centro[2]]);
 for (const x of zona.pegables)
  if (x.tipo === 'senal' && x.soporte === 'pared') colgado.poner(x.p[0] - margen, x.p[1] - margen, x.p[0] + margen, x.p[1] + margen, x.p);
  else postes.poner(x.p[0] - alcance, x.p[1] - alcance, x.p[0] + alcance, x.p[1] + alcance, x.p);
 const r: VanoLibre[] = [];
 for (const f of fachadasACalle(zona.edificios, zona.calles)) {
  if (f.plantas < 2) continue;
  const largo = Math.hypot(f.b[0] - f.a[0], f.b[1] - f.a[1]), u: Punto = [(f.b[0] - f.a[0]) / largo, (f.b[1] - f.a[1]) / largo], n = f.normal, vanos = vanosDe(f);
  for (const v of vanos) {
   if (v.bajo !== 'escaparate' && v.bajo !== 'persiana') continue;
   const c: Punto = [f.a[0] + u[0] * v.centro, f.a[1] + u[1] * v.centro], ancho = r1(Math.min(TOLDO.ancho, v.ancho - TOLDO.holgura));
   // Delante tiene que haber calle desde la misma pared: una medianera tapada por otra casa (aunque sea un cuerpo de medio metro) no vale.
   if (![0.45, TOLDO.vuelo].every(d => { const q: Punto = [c[0] + n[0] * d, c[1] + n[1] * d]; return dentro(q, zona.limite) && libre(mundo, q); })) continue;
   if (colgado.en(c).some(q => Math.hypot(q[0] - c[0], q[1] - c[1]) < REGLAS.cartel)) continue;
   const enMedio = (q: Punto) => {
    const lado = (q[0] - c[0]) * u[0] + (q[1] - c[1]) * u[1], fuera = (q[0] - c[0]) * n[0] + (q[1] - c[1]) * n[1];
    return Math.abs(lado) < ancho / 2 + REGLAS.toldos && fuera > -REGLAS.toldos && fuera < TOLDO.vuelo + REGLAS.toldos;
   };
   if (postes.en(c).some(enMedio)) continue;
   r.push({ c, p: [r1(c[0]), r1(c[1])], rumbo: gradosARumbo(rumboAGrados(angulo(n[0], n[1]))), ancho, a: f.a, u, n, s: v.centro, largo, vanos });
  }
 }
 return r;
}

/**
 * Los árboles, el mobiliario y los locales de OSM que caben en el barrio. Lo que cae en la calzada, pegado a una pared o a un poste,
 * o en el paso de una calle peatonal se corre hasta metro y medio; si ni así cabe, se quita (`quitados` dice cuántos de cada clase).
 * Cada local va al vano comercial libre más cercano (los vanos los pone la fachada, no OSM); sin uno a REGLAS.vano metros, se quita.
 * `bandas`: las de aparcamiento (datos/aparcamientos.json), que se llenan de coches.
 * Lo que OSM trae de fuera del límite del barrio no cuenta como quitado: va en `fuera`.
 */
export function montarVida(osm: { elements: ElementoOsm[] }, zona: Zona, bandas: Punto[][] = []): { vida: DatosVida; quitados: Record<string, number>; fuera: Record<string, number> } {
 const s = sitios(zona), vida = vidaVacia(), ceros = () => Object.fromEntries([...CLASES, 'locales', ...MUEBLES].map(c => [c, 0])), quitados: Record<string, number> = ceros(), fuera: Record<string, number> = ceros();
 const cosas: { clase: Clase; p: Punto; id: number; tags: Record<string, string> }[] = [];
 const muebles: { clase: Mueble; p: Punto; id: number; tags: Record<string, string> }[] = [];
 const comercios: { tipo: TipoLocal; p: Punto; id: number; terraza: boolean }[] = [];
 for (const e of osm.elements) {
  const tags = e.tags ?? {}, clase = claseDe(tags), mueble = muebleDe(tags), tipo = clase || mueble ? null : tipoDeLocal(tags), lon = e.lon ?? e.center?.lon, lat = e.lat ?? e.center?.lat;
  if (lon === undefined || lat === undefined) continue;
  if (mueble) muebles.push({ clase: mueble, p: aLocal(lonLatAUtm(lon, lat), zona.origen), id: e.id, tags });
  if (clase) cosas.push({ clase, p: aLocal(lonLatAUtm(lon, lat), zona.origen), id: e.id, tags });
  // Solo saca mesas quien sirve: una librería con sillas a la puerta no es una terraza.
  else if (tipo) comercios.push({ tipo, p: aLocal(lonLatAUtm(lon, lat), zona.origen), id: e.id, terraza: TERRAZAS.has(tipo) && tags.outdoor_seating !== undefined && tags.outdoor_seating !== 'no' });
 }
 // Siempre en el mismo orden, venga como venga el fichero: de dos cosas en el mismo sitio se queda la primera.
 cosas.sort((a, b) => CLASES.indexOf(a.clase) - CLASES.indexOf(b.clase) || porSitio(a.p, b.p) || a.id - b.id);
 const cabe = (p: Punto) => !s.pega(p) && !s.ocupado(p) && s.aLaVista(p);
 for (const { clase, p, tags } of cosas) {
  if (!dentro(p, zona.limite)) { fuera[clase]++; continue; }
  let sitio: Punto | null = null;
  if (!s.ocupado(p)) for (const q of alrededor(p)) if (cabe(q)) { sitio = q; break; }
  if (!sitio) { quitados[clase]++; continue; }
  s.ocupar(sitio);
  if (ORIENTADAS.has(clase)) (vida[clase] as Orientado[]).push({ p: sitio, rumbo: rumboDe(tags, sitio, s.calles(sitio)[0]?.q) });
  else (vida[clase] as Punto[]).push(sitio);
 }
 for (const c of CLASES) if (ORIENTADAS.has(c)) (vida[c] as Orientado[]).sort((a, b) => porSitio(a.p, b.p)); else (vida[c] as Punto[]).sort(porSitio);
 vida.tallas = vida.arboles.map(s.talla);

 // Los locales: cada uno, al vano comercial libre más cercano cuyo toldo no toque el de otro.
 const vanos = rejilla<VanoLibre>(REGLAS.vano), toldos = rejilla<Toldo>(10), usados = new Set<VanoLibre>(), alcance = TOLDO.ancho + TOLDO.vuelo + REGLAS.toldos;
 for (const v of vanosLibres(zona, s.mundo)) vanos.poner(v.c[0] - REGLAS.vano, v.c[1] - REGLAS.vano, v.c[0] + REGLAS.vano, v.c[1] + REGLAS.vano, v);
 const a = (v: VanoLibre, p: Punto) => Math.hypot(v.c[0] - p[0], v.c[1] - p[1]);
 const terrazas: VanoLibre[] = [];
 comercios.sort((x, y) => porSitio(x.p, y.p) || x.id - y.id);
 for (const { tipo, p, terraza } of comercios) {
  if (!dentro(p, zona.limite)) { fuera.locales++; continue; }
  const v = vanos.en(p).filter(x => !usados.has(x) && a(x, p) <= REGLAS.vano).sort((x, y) => a(x, p) - a(y, p) || porSitio(x.c, y.c))
   .find(x => !toldos.en(x.c).some(t => toldosSeTocan(x, t, REGLAS.toldos)));
  if (!v) { quitados.locales++; continue; }
  usados.add(v);
  toldos.poner(v.c[0] - alcance, v.c[1] - alcance, v.c[0] + alcance, v.c[1] + alcance, { p: v.c, rumbo: v.rumbo, ancho: v.ancho });
  vida.locales.push({ p: v.p, rumbo: v.rumbo, tipo, terraza, ancho: v.ancho });
  if (terraza) terrazas.push(v);
 }
 vida.locales.sort((x, y) => porSitio(x.p, y.p));

 // Las mesas de cada terraza: delante del local y a los lados, junto a la pared, donde quepan y dejen pasar.
 terrazas.sort((x, y) => porSitio(x.p, y.p));
 for (const v of terrazas) {
  const M = REGLAS.mesas;
  for (const k of [0, 1, -1].slice(0, M.n)) {
   const lado = v.s + k * M.cada, en = (fuera: number): Punto => [v.a[0] + v.u[0] * lado + v.n[0] * fuera, v.a[1] + v.u[1] * lado + v.n[1] * fuera];
   if (lado < 0.5 || lado > v.largo - 0.5 || v.vanos.some(x => x.bajo === 'portal' && Math.abs(x.centro - lado) < M.portal)) continue;
   const q: Punto = [r1(en(M.pared)[0]), r1(en(M.pared)[1])];
   if (s.pega(q, false) || s.ocupado(q) || !s.aLaVista(q) || !s.acera(en(M.paso))) continue;
   s.ocupar(q);
   vida.mesas.push({ p: q, rumbo: v.rumbo });
  }
 }
 vida.mesas.sort((x, y) => porSitio(x.p, y.p));
 montarMuebles(muebles, s, zona, vida, quitados, fuera);
 aparcar(bandas, s, zona, vida);
 return { vida, quitados, fuera };
}

/** Los muebles grandes, los últimos: caben donde dejan sitio los demás, y lo que ya había no se mueve por ellos. */
function montarMuebles(muebles: { clase: Mueble; p: Punto; id: number; tags: Record<string, string> }[], s: ReturnType<typeof sitios>, zona: Zona, vida: DatosVida, quitados: Record<string, number>, fuera: Record<string, number>) {
 muebles.sort((a, b) => MUEBLES.indexOf(a.clase) - MUEBLES.indexOf(b.clase) || porSitio(a.p, b.p) || a.id - b.id);
 for (const { clase, p, tags } of muebles) {
  if (!dentro(p, zona.limite)) { fuera[clase]++; continue; }
  const mirando = (q: Punto): Orientado => ({ p: q, rumbo: rumboDe({}, q, s.calles(q)[0]?.q) });
  const cabe = (o: Orientado) => !s.pegaMueble(clase, o) && !s.huella(clase, o).some(s.ocupado) && s.aLaVista(o.p);
  const poner = (o: Orientado) => { s.huella(clase, o).forEach(s.ocupar); vida[clase].push(o); };
  // A lo largo de la calle desde `o`, `d` metros.
  const alLado = (o: Orientado, d: number): Orientado => ({ p: [r1(o.p[0] + d * Math.cos(o.rumbo)), r1(o.p[1] - d * Math.sin(o.rumbo))], rumbo: o.rumbo });
  const desde = clase === 'marquesinas' ? [1, -1].map(l => alLado(mirando(p), l * REGLAS.marquesina).p) : [p];
  let primero: Orientado | null = null;
  busca: for (const d of desde) for (const q of alrededor(d)) { const o = mirando(q); if (cabe(o)) { primero = o; break busca; } }
  if (!primero) { quitados[clase]++; continue; }
  poner(primero);
  if (clase !== 'motos') continue;
  // El aparcamiento, en batería: tantas como plazas tenga, hasta REGLAS.motos.max, mientras quepan.
  const plazas = Math.min(Number(tags.capacity) || REGLAS.motos.max, REGLAS.motos.max);
  for (let k = 1; k < plazas; k++) { const o = alLado(primero, (k % 2 ? 1 : -1) * Math.ceil(k / 2) * REGLAS.motos.cada); if (cabe(o)) poner(o); }
 }
 for (const c of MUEBLES) vida[c].sort((x, y) => porSitio(x.p, y.p));
}

/** Todo lo que un coche aparcado tiene que esquivar: el centro de cada cosa. Las mesas y los locales van junto a la pared. */
const estorbos = (v: DatosVida): Punto[] => [...v.arboles, ...v.papeleras, ...v.buses, ...v.fuentes, ...v.bancos.map(o => o.p), ...v.bicis.map(o => o.p), ...v.mesas.map(o => o.p)];
const pisa = (o: CocheAparcado, puntos: Punto[]) => puntos.some(q => distanciaACoche(q, o) < REGLAS.coches.junto - 1e-9);

/**
 * Los coches aparcados. La banda es real; los coches, no: se llena a lo largo, en fila o en batería según lo ancha que sea, dejando alguna plaza
 * libre, siempre las mismas. El que no cabe (un árbol, una farola, un paso) deja su hueco.
 */
function aparcar(bandas: Punto[][], s: ReturnType<typeof sitios>, zona: Zona, vida: DatosVida) {
 const C = REGLAS.coches, puntos = [...estorbos(vida), ...MUEBLES.flatMap(c => vida[c].flatMap(o => s.huella(c, o)))];
 for (const b of bandas) {
  const lados = b.map((a, i) => { const z = b[(i + 1) % b.length]; return { a, z, l: Math.hypot(z[0] - a[0], z[1] - a[1]) }; }), { a, z, l } = lados.reduce((x, y) => (y.l > x.l ? y : x));
  const u: Punto = [(z[0] - a[0]) / l, (z[1] - a[1]) / l], area = Math.abs(b.reduce((t, p, i) => { const q = b[(i + 1) % b.length]; return t + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2, ancho = area / l;
  const cx = b.reduce((t, p) => t + p[0], 0) / b.length - a[0], cz = b.reduce((t, p) => t + p[1], 0) / b.length - a[1], lado = Math.sign(cx * -u[1] + cz * u[0]) || 1, n: Punto = [-u[1] * lado, u[0] * lado];
  const bateria = ancho >= C.ancha, plaza = bateria ? C.bateria : C.fila, caben = Math.floor((l + 0.3) / plaza) || (l >= 2 * C.medio[1] ? 1 : 0), sobra = l - caben * plaza;
  for (let k = 0; k < caben; k++) {
   const t = sobra / 2 + plaza * (k + 0.5), p: Punto = [r1(a[0] + u[0] * t + (n[0] * ancho) / 2), r1(a[1] + u[1] * t + (n[1] * ancho) / 2)], eje = ejeCercano(zona.calles, p);
   if (azar(hash(`plaza:${p[0]},${p[1]}`))() < C.libres) continue;
   // En fila, hacia donde va su calle; en batería, de morro a la acera.
   const mira: Punto = bateria ? [p[0] - eje.q[0], p[1] - eje.q[1]] : eje.u, recto = bateria ? n : u, signo = mira[0] * recto[0] + mira[1] * recto[1] < 0 ? -1 : 1;
   const o: CocheAparcado = { p, rumbo: gradosARumbo(rumboAGrados(angulo(recto[0] * signo, recto[1] * signo))), hondo: sobreCalzada(s.mundo, p) };
   if (!s.pegaCoche(o) && !pisa(o, puntos) && !vida.coches.some(x => Math.hypot(x.p[0] - p[0], x.p[1] - p[1]) < (bateria ? 2 : 4.4))) vida.coches.push(o);
  }
 }
 vida.coches.sort((x, y) => porSitio(x.p, y.p));
}

/** Las pegas de un fichero de vida para una zona (ninguna si está bien): una por cada cosa mal puesta. */
export function validarVida(v: DatosVida, zona: Zona): string[] {
 const s = sitios(zona), pegas: string[] = [];
 const mirar = (clase: string, lista: (Punto | Orientado)[], pegaDe: (x: Punto | Orientado) => string | null) => {
  lista.forEach((x, i) => {
   const p = Array.isArray(x) ? x : x.p, donde = `${clase}[${i}] en ${p[0]}, ${p[1]}`;
   const pega = pegaDe(x)
    ?? (!Array.isArray(x) && x.rumbo !== gradosARumbo(rumboAGrados(x.rumbo)) ? 'con un rumbo que no es de grados enteros' : null)
    ?? (i > 0 && porSitio(Array.isArray(lista[i - 1]) ? lista[i - 1] as Punto : (lista[i - 1] as Orientado).p, p) > 0 ? 'desordenado' : null);
   if (pega) pegas.push(`${donde}: ${pega}`);
  });
 };
 const sitioDe = (x: Punto | Orientado) => (Array.isArray(x) ? x : x.p);
 for (const c of CLASES) mirar(c, v[c], x => s.pega(sitioDe(x)));
 for (const c of MUEBLES) mirar(c, v[c], x => s.pegaMueble(c, x as Orientado));
 if (v.tallas.length !== v.arboles.length) pegas.push(`hay ${v.arboles.length} árboles y ${v.tallas.length} tallas`);
 else v.arboles.forEach((p, i) => { if (v.tallas[i] > s.talla(p)) pegas.push(`arboles[${i}] en ${p[0]}, ${p[1]}: de talla ${v.tallas[i]} donde solo cabe la ${s.talla(p)}`); });
 const puntos = [...estorbos(v), ...MUEBLES.flatMap(c => v[c].flatMap(o => s.huella(c, o)))];
 mirar('coches', v.coches, x => s.pegaCoche(x as CocheAparcado) ?? (pisa(x as CocheAparcado, puntos) ? 'encima de otra cosa' : null));
 mirar('mesas', v.mesas, x => s.pega(sitioDe(x), false));
 // Los locales: cada uno en un vano comercial libre de las fachadas de hoy, mirando hacia fuera, con un toldo que quepa y no toque a otro.
 const vanos = new Map(vanosLibres(zona, s.mundo).map(x => [claveVano(x.p), x])), toldos = rejilla<Local>(10), alcance = TOLDO.ancho + TOLDO.vuelo;
 v.locales.forEach((l, i) => {
  const vano = vanos.get(claveVano(l.p)), anterior = v.locales[i - 1];
  const pega = !vano ? 'no está en el centro de un vano comercial libre'
   : rumboAGrados(l.rumbo) !== rumboAGrados(vano.rumbo) ? 'no mira hacia fuera de su pared'
   : l.ancho > vano.ancho + 1e-9 ? `con un toldo de ${l.ancho} m en un vano donde cabe uno de ${vano.ancho}`
   : anterior && porSitio(anterior.p, l.p) > 0 ? 'desordenado'
   : anterior && porSitio(anterior.p, l.p) === 0 ? 'repetido'
   : toldos.en(l.p).some(t => toldosSeTocan(l, t)) ? 'con el toldo pisando el de otro' : null;
  if (pega) pegas.push(`locales[${i}] en ${l.p[0]}, ${l.p[1]}: ${pega}`);
  toldos.poner(l.p[0] - alcance, l.p[1] - alcance, l.p[0] + alcance, l.p[1] + alcance, l);
 });
 return pegas;
}
