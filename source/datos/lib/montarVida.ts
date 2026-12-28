// De OpenStreetMap a la vida de la calle: cada cosa en su sitio real, pero solo si no estorba (REGLAS), y cada local en un vano
// comercial de las fachadas. Solo para Node: lo usa
// el guion datos/vida.ts, que escribe el fichero, y los tests.
import type { Punto, Zona } from './tipos.ts';
import { aLocal, lonLatAUtm } from './geo.ts';
import { angulo, dentro, distanciaASegmento, r1 } from './plano.ts';
import { type Vano, vanosDe } from '../../src/calle/casas.ts';
import { crearMundo, libre, type Mundo, sobreCalzada, vistaLibre } from '../../src/calle/mundo.ts';
import { tipoDeLocal } from '../../src/calle/pictogramas.ts';
import { sitiosCarteles } from '../../src/calle/rotulos.ts';
import { fachadasACalle } from '../../src/calle/trazos.ts';
import { type DatosVida, gradosARumbo, type Local, type Orientado, rumboAGrados, type Talla, type TipoLocal, TOLDO, vidaVacia } from './vida.ts';

export type ElementoOsm = { type: string; id: number; lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Record<string, string> };

/**
 * En metros. `aLaAcera`: lo más que se mueve algo para que quepa. `pared`: lo que queda libre hasta la fachada, para que pase un peatón.
 * `poste`: a farolas, señales y semáforos. `junto`: entre dos cosas de la vida. `ejePeatonal`: al eje de una calle peatonal, por donde
 * pasa el coche patrulla. `vista`: hasta dónde se busca una calle desde la que se vea (lo que queda en un patio cerrado no se pone).
 * `vano`: de un local a su vano de fachada. `tallas`: el sitio hasta la fachada más cercana que pide un árbol mediano y uno grande
 * (con menos, pequeño), para que la copa no se meta en los balcones. `cartel`: del centro de un vano a un cartel de calle o a una
 * señal de pared, para que la banderola no los tape. `toldos`: lo que queda libre entre dos toldos, y entre un toldo y un poste.
 * `mesas`: cuántas saca una terraza, a cuánto de la pared, cada cuánto a lo largo de ella, hasta dónde tiene que seguir la acera
 * para que se pueda pasar, y lo que dejan libre ante un portal.
 */
export const REGLAS = { aLaAcera: 1.5, pared: 1, poste: 0.8, junto: 0.8, ejePeatonal: 1.5, vista: 80, vano: 12, tallas: [2, 3.5] as [number, number],
 cartel: 1.2, toldos: 0.2, mesas: { n: 3, pared: 0.8, cada: 1.8, paso: 2.3, portal: 1.2 } };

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
 return { pega, aLaVista, ocupado, ocupar, calles, talla, acera, mundo };
}

/** Hacia dónde mira un banco: lo que diga su etiqueta `direction` (grados desde el norte, o un punto cardinal) o, si no, la calle. */
function rumboDe(t: Record<string, string>, p: Punto, calle: Punto | undefined): number {
 const d = t.direction === undefined ? NaN : CARDINALES[t.direction.toUpperCase()] ?? Number(t.direction);
 if (Number.isFinite(d)) return gradosARumbo(rumboAGrados(gradosARumbo(180 - d)));
 return calle && (calle[0] !== p[0] || calle[1] !== p[1]) ? gradosARumbo(rumboAGrados(angulo(calle[0] - p[0], calle[1] - p[1]))) : 0;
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
 * Lo que OSM trae de fuera del límite del barrio no cuenta como quitado: va en `fuera`.
 */
export function montarVida(osm: { elements: ElementoOsm[] }, zona: Zona): { vida: DatosVida; quitados: Record<string, number>; fuera: Record<string, number> } {
 const s = sitios(zona), vida = vidaVacia(), ceros = () => Object.fromEntries([...CLASES, 'locales'].map(c => [c, 0])), quitados: Record<string, number> = ceros(), fuera: Record<string, number> = ceros();
 const cosas: { clase: Clase; p: Punto; id: number; tags: Record<string, string> }[] = [];
 const comercios: { tipo: TipoLocal; p: Punto; id: number; terraza: boolean }[] = [];
 for (const e of osm.elements) {
  const tags = e.tags ?? {}, clase = claseDe(tags), tipo = clase ? null : tipoDeLocal(tags), lon = e.lon ?? e.center?.lon, lat = e.lat ?? e.center?.lat;
  if (lon === undefined || lat === undefined) continue;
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
