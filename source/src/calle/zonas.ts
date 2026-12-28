// Qué pared toca: la que se propone para el póster y la zona donde se pinta. Así nadie tiene que adivinar dónde se puede.
import type { Edificio, Punto } from '../../datos/lib/tipos.ts';
import { AJUSTES } from './ajustes.ts';
import { medidas, type Pieza } from './graffiti.ts';
import { conSitioDetras, type Encuadre } from './camara.ts';
import { cabeCamara, clave, cruzaValla, libre, type Mundo, pegadoAPoste, puntosDeAcera, RADIO_POSTE, sobreCalzada, vistaLibre } from './mundo.ts';
import { ALCANCE, aLaVista, enMundo, MARGEN, type Medidas, type Sitio, sitioTocado, type Tramo, tramos } from './pared.ts';
import { puntoDe, type SitioObjeto } from './superficies.ts';
import type { Terreno } from './terreno.ts';
import { buscarAndando } from './patrulla.ts';

const CADA = 0.25;          // cada cuánto se prueba a lo largo de una pared
const ALTURA_POSTER = 1.5;  // sobre la acera: a la altura de los ojos, más o menos
const ANDANDO_MAX = 40;
/** A qué distancia de la pared se está al pintar. */
export const FRENTE = 1.2;
const CELDA_MUNDO = 20;     // la rejilla de mundo.ts

const lejos = (a: Punto, b: Punto) => Math.hypot(a[0] - b[0], a[1] - b[1]);

type Toque = { t: Tramo; s: number; p: Punto; metros: number };

const tramosDe = new WeakMap<Terreno, WeakMap<Edificio, Tramo[]>>();
function susTramos(e: Edificio, terreno: Terreno): Tramo[] {
 let suyos = tramosDe.get(terreno);
 if (!suyos) tramosDe.set(terreno, suyos = new WeakMap());
 let r = suyos.get(e);
 if (!r) suyos.set(e, r = tramos(e, terreno));
 return r;
}

/**
 * Los puntos de pared a 4 m o menos que se tienen delante, sin nada en medio, del más cercano al más lejano. Con `rumbo`,
 * primero los de la pared a la que se mira, desde donde se mira.
 */
function* aMano(m: Mundo, desde: Punto, rumbo?: number): Generator<Toque> {
 const edificios = new Set<Edificio>(), c = (v: number) => Math.floor(v / CELDA_MUNDO);
 for (let i = c(desde[0] - ALCANCE); i <= c(desde[0] + ALCANCE); i++)
  for (let j = c(desde[1] - ALCANCE); j <= c(desde[1] + ALCANCE); j++)
   for (const e of m.celdas.get(clave(i, j))?.edificios ?? []) edificios.add(e);
 const toques: Toque[] = [];
 const ve: Punto | null = rumbo === undefined ? null : [Math.sin(rumbo), Math.cos(rumbo)];
 let mirada: { t: Tramo; p: Punto; d: number } | null = null;
 for (const e of edificios) for (const t of susTramos(e, m.terreno)) {
  const vx = desde[0] - t.a[0], vz = desde[1] - t.a[1];
  const fuera = vx * t.normal[0] + vz * t.normal[1];
  if (fuera <= 0 || fuera > ALCANCE) continue;
  const ux = (t.b[0] - t.a[0]) / t.largo, uz = (t.b[1] - t.a[1]) / t.largo, s0 = vx * ux + vz * uz;
  const de = ve ? -(ve[0] * t.normal[0] + ve[1] * t.normal[1]) : 0;
  if (ve && de > 1e-6) {
   const d = fuera / de, s = s0 + (ve[0] * ux + ve[1] * uz) * d;
   if (s >= 0 && s <= t.largo && (!mirada || d < mirada.d)) mirada = { t, p: [t.a[0] + ux * s, t.a[1] + uz * s], d };
  }
  const medio = Math.sqrt(ALCANCE * ALCANCE - fuera * fuera);
  const probar = (s: number) => { const p: Punto = [t.a[0] + ux * s, t.a[1] + uz * s]; toques.push({ t, s, p, metros: lejos(desde, p) }); };
  if (s0 > 0 && s0 < t.largo) probar(s0);
  for (let k = Math.max(0, Math.ceil((s0 - medio) / CADA)); k * CADA <= Math.min(t.largo, s0 + medio); k++) probar(k * CADA);
 }
 const orden = (x: Toque) => (mirada && x.t === mirada.t ? lejos(x.p, mirada.p) - 1000 : x.metros);
 toques.sort((a, b) => orden(a) - orden(b));
 for (const x of toques) {
  const delante: Punto = [x.p[0] + x.t.normal[0] * 0.1, x.p[1] + x.t.normal[1] * 0.1], d = lejos(desde, delante);
  if (vistaLibre(m, desde, delante, d) === d && !cruzaValla(m, desde, delante)) yield x;
 }
}

/** ¿Hay una reja entre `desde` y la pared, ahí? */
function tras(m: Mundo, desde: Punto, sitio: Sitio): boolean {
 const { centro } = enMundo(sitio.tramo, sitio.s, sitio.y, 0.02);
 return cruzaValla(m, desde, [centro[0], centro[2]]);
}

export function posterAMano(m: Mundo, desde: Punto): { sitio: Sitio; metros: number } | null {
 for (const x of aMano(m, desde)) {
  const sitio = sitioTocado(m, desde, [x.p[0], m.terreno.cota(...x.p) + ALTURA_POSTER, x.p[1]], x.t.normal);
  if (!sitio || typeof sitio === 'string') continue;
  // Al no caber donde se tocó, se corre a lo largo de la pared: que siga estando a mano.
  const { a, b, largo } = sitio.tramo, k = sitio.s / largo;
  const metros = lejos(desde, [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]);
  if (metros <= ALCANCE && !tras(m, desde, sitio)) return { sitio, metros };
 }
 return null;
}

/**
 * Dónde pegar el póster: la pared más cercana a 4 m o menos (`camino` null) o la primera a la que se llega andando, con el
 * camino hasta tenerla a mano; `metros`, lo que falta. null si no hay ninguna a 40 m.
 */
export function paredParaPoster(m: Mundo, desde: Punto): { sitio: Sitio; metros: number; camino: Punto[] | null } | null {
 const aqui = posterAMano(m, desde);
 if (aqui) return { ...aqui, camino: null };
 let hallada: { sitio: Sitio } | null = null;
 const g = buscarAndando(m, desde, ANDANDO_MAX, p => !!(hallada = posterAMano(m, p)));
 let paso = g.next();
 while (!paso.done) paso = g.next();
 return paso.value && hallada ? { sitio: (hallada as { sitio: Sitio }).sitio, metros: paso.value.metros, camino: paso.value.camino } : null;
}

/** La pose de llegada, corrida lo justo para tener una pared a mano y sitio para la cámara; si no hay dónde, la misma. */
export function conParedAMano(m: Mundo, pose: { p: Punto; rumbo: number }, e: Encuadre): { p: Punto; rumbo: number } {
 const fin = paredParaPoster(m, pose.p)?.camino?.at(-1);
 const sitios = function* () { yield pose.p; if (fin) yield fin; yield* puntosDeAcera(m, pose.p, 12); };
 for (const p of sitios()) {
  if (!posterAMano(m, p)) continue;
  const q = conSitioDetras(m, { p, rumbo: pose.rumbo }, e);
  if (posterAMano(m, q.p)) return q;
 }
 return pose;
}

/** A cuántos metros de la pared se planta la cámara: a `distancia` o, si ahí hay otro edificio, lo más lejos que quepa; null si no cabe ni a FRENTE. */
function sitioCamara(m: Mundo, sitio: Sitio, distancia: number): number | null {
 const { centro, normal: n } = enMundo(sitio.tramo, sitio.s, sitio.y, 0);
 for (let d = distancia; d > FRENTE; d -= 0.1) if (cabeCamara(m, [centro[0] + n[0] * d, centro[2] + n[1] * d], centro[1], 0.2)) return d;
 const d = Math.min(FRENTE, distancia);
 return cabeCamara(m, [centro[0] + n[0] * d, centro[2] + n[1] * d], centro[1], 0.2) ? d : null;
}

/** Un número de metros, al centímetro por debajo. */
const alCm = (x: number) => Math.floor(x * 100 + 1e-6) / 100;

export type NoPintar = 'lejos' | 'no-cabe' | 'sin-hueco';

/**
 * La zona donde se pintaría desde aquí (de 2 × 1,5 m a 3 × 1,9 m, lo que dé la pared y la cámara vea entero), o por qué no
 * se puede: sin pared a mano, sin sitio en ella o sin hueco delante para la cámara. `pide` dice a cuántos metros se planta
 * esta para cada tamaño. Con `rumbo`, manda la pared a la que se mira. Si pisaría una pieza, se retoma esa.
 */
export function zonaParaPintar(m: Mundo, desde: Punto, piezas: Pieza[], pide: (zona: Medidas) => number = () => FRENTE, rumbo?: number): { sitio: Sitio; pieza: Pieza | null } | NoPintar {
 const { ancho, alto, anchoMax, altoMax, abajo } = AJUSTES.zona, hueco = ancho / 2 + MARGEN, y = abajo + alto / 2;
 let motivo: NoPintar = 'lejos';
 for (const x of aMano(m, desde, rumbo)) {
  if (motivo === 'lejos') motivo = 'no-cabe';
  if (x.t.largo < 2 * hueco || x.t.altura < abajo + alto) continue;
  const vista = aLaVista(m, x.t, x.s, anchoMax + 2 * MARGEN);
  if (!vista || vista[1] - vista[0] < 2 * hueco - 1e-9) continue;
  const s = Math.min(vista[1] - hueco, Math.max(vista[0] + hueco, x.s));
  if (sitioCamara(m, { tramo: x.t, s, y }, FRENTE) === null) { motivo = 'sin-hueco'; continue; }
  let pieza: Pieza | null = null;
  for (const p of piezas) {
   if (p.edificio !== x.t.edificio || p.tramo !== x.t.indice || Math.abs(p.s - s) >= (ancho + medidas(p).ancho) / 2) continue;
   if (!pieza || Math.abs(p.s - s) < Math.abs(pieza.s - s)) pieza = p;
  }
  if (pieza) return { sitio: { tramo: x.t, s: pieza.s, y: pieza.y, ...medidas(pieza) }, pieza };
  // La mínima cabe: crece hasta la máxima sin salirse de lo que se ve de la pared ni pisar las piezas de al lado.
  let [izq, der] = vista;
  for (const p of piezas) {
   if (p.edificio !== x.t.edificio || p.tramo !== x.t.indice) continue;
   const medio = medidas(p).ancho / 2 - MARGEN;
   if (p.s < s) izq = Math.max(izq, p.s + medio); else der = Math.min(der, p.s - medio);
  }
  const suyo = Math.max(ancho, Math.min(anchoMax, alCm(der - izq - 2 * MARGEN))), suAlto = Math.max(alto, Math.min(altoMax, alCm(x.t.altura - abajo)));
  // Y sin que la cámara, para verla entera, tenga que ponerse donde no cabe: si no, encoge hacia la mínima.
  for (let k = 10; ; k--) {
   const mide = { ancho: alCm(ancho + ((suyo - ancho) * k) / 10), alto: alCm(alto + ((suAlto - alto) * k) / 10) }, medio = mide.ancho / 2 + MARGEN;
   const sitio: Sitio = { tramo: x.t, s: Math.min(der - medio, Math.max(izq + medio, x.s)), y: abajo + mide.alto / 2, ...mide };
   if (!k || sitioCamara(m, sitio, pide(mide)) === pide(mide)) return { sitio, pieza: null };
  }
 }
 return motivo;
}

// ---------- la cámara de pintar ----------

/** Dónde se planta el muñeco: a un lado de la zona (metros desde su borde), para no taparla, y a un paso de la pared. */
const A_UN_LADO = 0.15, A_UN_PASO = 0.65, MEDIO_CUERPO = 0.25;
/** Hasta dónde llega la zona en la pantalla (de 0, el centro, a 1, el borde): arriba van los avisos y abajo los colores. */
const OCUPA = { ancho: 0.9, alto: 0.66 };

/** A cuántos metros de la pared, y de frente a ella, cabe la zona entera; en una pantalla ancha, también el muñeco. */
export function distanciaPintar(aspecto: number, fov: number, zona: Medidas): number {
 const alto = Math.tan((fov * Math.PI) / 360), ancho = alto * aspecto;
 const d = Math.max(zona.ancho / 2 / (ancho * OCUPA.ancho), zona.alto / 2 / (alto * OCUPA.alto));
 return aspecto > 1.2 ? Math.max(d, A_UN_PASO + (zona.ancho / 2 + A_UN_LADO + MEDIO_CUERPO) / ancho) : d;
}

/** La cámara y dónde se planta el muñeco. */
export type Puesto = { camara: [number, number, number]; rumbo: number; pies: Punto };

/** Desde dónde se pinta: la cámara, de frente al centro de la zona; el muñeco, a la izquierda si cabe (pinta con la derecha). */
export function puestoParaPintar(m: Mundo, sitio: Sitio, desde: Punto, distancia: number): Puesto {
 const { centro, normal: n } = enMundo(sitio.tramo, sitio.s, sitio.y, 0);
 const en = (x: number, z: number): Punto => [centro[0] + n[1] * x + n[0] * z, centro[2] - n[0] * x + n[1] * z];
 const borde = medidas(sitio).ancho / 2, l = borde + A_UN_LADO, z = A_UN_PASO;
 const pies = [en(-l, z), en(-l, 1), en(-borde, z), en(l, z), en(l, 1), en(borde, z), en(0, 0.8)].find(p => libre(m, p) && !cruzaValla(m, desde, p)) ?? [desde[0], desde[1]];
 const c = en(0, sitioCamara(m, sitio, distancia) ?? Math.min(FRENTE, distancia));
 return { camara: [c[0], centro[1], c[1]], rumbo: Math.atan2(-n[0], -n[1]), pies };
}

/** Al pintar: la mano le queda cómoda entre estos metros a la derecha del cuerpo, y él se mueve a esa velocidad como mucho. */
const COMODA = [0.05, 0.42], LATERAL = 3.5, LATERAL_S = 0.12;

/** Dónde se pone, a lo largo de la pared, para pintar en `mano` (metros a la derecha del centro, los dos): se mueve solo si no le queda a mano. */
export function pasoLateral(x: number, mano: number, dt: number): number {
 const meta = Math.max(mano - COMODA[1], Math.min(mano - COMODA[0], x)), falta = meta - x;
 if (Math.abs(falta) < 1e-3) return x;
 return x + Math.max(-LATERAL * dt, Math.min(LATERAL * dt, falta * (1 - Math.exp(-dt / LATERAL_S))));
}

/** Dónde se planta para pegar un póster: a un paso de la pared y a su izquierda si cabe, para no taparlo; si no cabe en ningún lado, donde está. */
export function puestoParaPegar(m: Mundo, sitio: Sitio, desde: Punto): Punto {
 const { centro, normal: n } = enMundo(sitio.tramo, sitio.s, sitio.y, 0);
 for (const [x, z] of [[-0.5, 0.5], [-0.5, 0.65], [-0.25, 0.5], [0.5, 0.5], [0.5, 0.65], [0, 0.5], [0, 0.7]]) {
  const p: Punto = [centro[0] + n[1] * x + n[0] * z, centro[2] - n[0] * x + n[1] * z];
  if (libre(m, p) && !cruzaValla(m, desde, p)) return p;
 }
 return [desde[0], desde[1]];
}

const A_UN_PASO_OBJETO = 0.55, VUELTA = Math.PI / 12;
const DE_FRENTE = 4; // vueltas: hasta 60° de la normal la mano llega sin rodear el poste

/**
 * Dónde se planta para pegar en un objeto, a 0,55 m de la superficie: lo más de frente que quepa. Hasta 60° se prefiere la acera
 * a la calzada; más allá ya da igual (de una placa, sin pasar detrás). Si nada vale, donde está.
 */
export function puestoParaObjeto(m: Mundo, s: SitioObjeto, de: Punto): Punto {
 const { centro, normal } = puntoDe(s, 0), p = s.superficie, r = Math.atan2(normal[0], normal[1]);
 const eje: Punto = p.tipo === 'cilindro' ? p.eje : [centro[0], centro[2]], d = A_UN_PASO_OBJETO + (p.tipo === 'cilindro' ? p.r : 0);
 let calzada: Punto | null = null;
 for (let k = 0; k <= (p.tipo === 'cilindro' ? 12 : 6); k++) {
  if (k > DE_FRENTE && calzada) return calzada;
  const lados = [k, -k].map((v): Punto => [eje[0] + Math.sin(r + v * VUELTA) * d, eje[1] + Math.cos(r + v * VUELTA) * d]);
  for (const q of lados.sort((a, b) => lejos(a, de) - lejos(b, de))) {
   if (!libre(m, q) || pegadoAPoste(m, q, RADIO_POSTE) || cruzaValla(m, de, q)) continue;
   if (k > DE_FRENTE || !sobreCalzada(m, q)) return q;
   calzada ??= q;
  }
 }
 return [de[0], de[1]];
}
