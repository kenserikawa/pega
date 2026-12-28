// De OpenStreetMap a la vida de la calle: cada cosa en su sitio real, pero solo si no estorba (REGLAS). Solo para Node: lo usa
// el guion datos/vida.ts, que escribe el fichero, y los tests.
import type { Punto, Zona } from './tipos.ts';
import { aLocal, lonLatAUtm } from './geo.ts';
import { angulo, dentro, distanciaASegmento, r1 } from './plano.ts';
import { crearMundo, libre, sobreCalzada, vistaLibre } from '../../src/calle/mundo.ts';
import { type DatosVida, gradosARumbo, type Orientado, rumboAGrados, type Talla, vidaVacia } from './vida.ts';

export type ElementoOsm = { type: string; id: number; lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Record<string, string> };

/**
 * En metros. `aLaAcera`: lo más que se mueve algo para que quepa. `pared`: lo que queda libre hasta la fachada, para que pase un peatón.
 * `poste`: a farolas, señales y semáforos. `junto`: entre dos cosas de la vida. `ejePeatonal`: al eje de una calle peatonal, por donde
 * pasa el coche patrulla. `vista`: hasta dónde se busca una calle desde la que se vea (lo que queda en un patio cerrado no se pone).
 * `vano`: de un local a su vano de fachada. `tallas`: el sitio hasta la fachada más cercana que pide un árbol mediano y uno grande
 * (con menos, pequeño), para que la copa no se meta en los balcones.
 */
export const REGLAS = { aLaAcera: 1.5, pared: 1, poste: 0.8, junto: 0.8, ejePeatonal: 1.5, vista: 80, vano: 12, tallas: [2, 3.5] as [number, number] };

const CLASES = ['arboles', 'bancos', 'papeleras', 'metros', 'buses', 'bicis', 'fuentes'] as const;
type Clase = (typeof CLASES)[number];
const ORIENTADAS = new Set<Clase>(['bancos', 'bicis']);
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
 const ocupado = (p: Punto) => puestos.en(p).some(q => lejos(p, q) < REGLAS.junto - 1e-9);
 const ocupar = (p: Punto) => puestos.poner(p[0] - margen, p[1] - margen, p[0] + margen, p[1] + margen, p);
 return { pega, aLaVista, ocupado, ocupar, calles, talla };
}

/** Hacia dónde mira un banco: lo que diga su etiqueta `direction` (grados desde el norte, o un punto cardinal) o, si no, la calle. */
function rumboDe(t: Record<string, string>, p: Punto, calle: Punto | undefined): number {
 const d = t.direction === undefined ? NaN : CARDINALES[t.direction.toUpperCase()] ?? Number(t.direction);
 if (Number.isFinite(d)) return gradosARumbo(rumboAGrados(gradosARumbo(180 - d)));
 return calle && (calle[0] !== p[0] || calle[1] !== p[1]) ? gradosARumbo(rumboAGrados(angulo(calle[0] - p[0], calle[1] - p[1]))) : 0;
}

const porSitio = (a: Punto, b: Punto) => a[0] - b[0] || a[1] - b[1];

/**
 * Los árboles y el mobiliario de OSM que caben en el barrio. Lo que cae en la calzada, pegado a una pared o a un poste, o en el paso
 * de una calle peatonal se corre hasta metro y medio; si ni así cabe, se quita (`quitados` dice cuántos de cada clase).
 * Lo que OSM trae de fuera del límite del barrio no cuenta como quitado: va en `fuera`.
 */
export function montarVida(osm: { elements: ElementoOsm[] }, zona: Zona): { vida: DatosVida; quitados: Record<string, number>; fuera: Record<string, number> } {
 const s = sitios(zona), vida = vidaVacia(), ceros = () => Object.fromEntries(CLASES.map(c => [c, 0])), quitados: Record<string, number> = ceros(), fuera: Record<string, number> = ceros();
 const cosas: { clase: Clase; p: Punto; id: number; tags: Record<string, string> }[] = [];
 for (const e of osm.elements) {
  const tags = e.tags ?? {}, clase = claseDe(tags), lon = e.lon ?? e.center?.lon, lat = e.lat ?? e.center?.lat;
  if (clase && lon !== undefined && lat !== undefined) cosas.push({ clase, p: aLocal(lonLatAUtm(lon, lat), zona.origen), id: e.id, tags });
 }
 // Siempre en el mismo orden, venga como venga el fichero: de dos cosas en el mismo sitio se queda la primera.
 cosas.sort((a, b) => CLASES.indexOf(a.clase) - CLASES.indexOf(b.clase) || porSitio(a.p, b.p) || a.id - b.id);
 const cabe = (p: Punto) => !s.pega(p) && !s.ocupado(p) && s.aLaVista(p);
 for (const { clase, p, tags } of cosas) {
  if (!dentro(p, zona.limite)) { fuera[clase]++; continue; }
  let sitio: Punto | null = null;
  if (!s.ocupado(p)) {
   if (cabe(p)) sitio = p;
   else
    busca: for (let r = 0.3; r <= REGLAS.aLaAcera + 1e-9; r += 0.3)
     for (let k = 0; k < 12; k++) {
      const a = (k / 12) * 2 * Math.PI, q: Punto = [r1(p[0] + Math.cos(a) * r), r1(p[1] + Math.sin(a) * r)];
      if (cabe(q)) { sitio = q; break busca; }
     }
  }
  if (!sitio) { quitados[clase]++; continue; }
  s.ocupar(sitio);
  if (ORIENTADAS.has(clase)) (vida[clase] as Orientado[]).push({ p: sitio, rumbo: rumboDe(tags, sitio, s.calles(sitio)[0]?.q) });
  else (vida[clase] as Punto[]).push(sitio);
 }
 for (const c of CLASES) if (ORIENTADAS.has(c)) (vida[c] as Orientado[]).sort((a, b) => porSitio(a.p, b.p)); else (vida[c] as Punto[]).sort(porSitio);
 vida.tallas = vida.arboles.map(s.talla);
 return { vida, quitados, fuera };
}

/** Las pegas de un fichero de vida para una zona (ninguna si está bien): una por cada cosa mal puesta. */
export function validarVida(v: DatosVida, zona: Zona): string[] {
 const s = sitios(zona), pegas: string[] = [];
 const mirar = (clase: string, lista: (Punto | Orientado)[], conPared: boolean) => {
  lista.forEach((x, i) => {
   const p = Array.isArray(x) ? x : x.p, donde = `${clase}[${i}] en ${p[0]}, ${p[1]}`;
   const pega = s.pega(p, conPared)
    ?? (!Array.isArray(x) && x.rumbo !== gradosARumbo(rumboAGrados(x.rumbo)) ? 'con un rumbo que no es de grados enteros' : null)
    ?? (i > 0 && porSitio(Array.isArray(lista[i - 1]) ? lista[i - 1] as Punto : (lista[i - 1] as Orientado).p, p) > 0 ? 'desordenado' : null);
   if (pega) pegas.push(`${donde}: ${pega}`);
  });
 };
 for (const c of CLASES) mirar(c, v[c], true);
 if (v.tallas.length !== v.arboles.length) pegas.push(`hay ${v.arboles.length} árboles y ${v.tallas.length} tallas`);
 else v.arboles.forEach((p, i) => { if (v.tallas[i] > s.talla(p)) pegas.push(`arboles[${i}] en ${p[0]}, ${p[1]}: de talla ${v.tallas[i]} donde solo cabe la ${s.talla(p)}`); });
 mirar('mesas', v.mesas, false);
 return pegas;
}
