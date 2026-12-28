// Los carteles con el nombre de cada calle: qué pone en cada uno y en qué fachada va.
// Uno al principio, otro al final y, en las calles largas, alguno en un cruce de entre medias.
import type { Calle, Punto, Zona } from '../../datos/lib/tipos.ts';
import { dentro, distanciaASegmento } from '../../datos/lib/plano.ts';
import { cercaDelLimite, edificiosCerca, type Mundo, vistaLibre } from './mundo.ts';
import { aLaVista, enMundo, MARGEN, SEPARACION, tramos } from './pared.ts';

export const CARTEL = { ancho: 0.9, alto: 0.6, y: 3 };
export type Cartel = { nombre: string; centro: [number, number, number]; normal: Punto };

const ENTRE = 150;           // m entre los carteles de una misma calle
const LEJOS_ESQUINA = 40;    // hasta dónde se busca una fachada desde el extremo o el cruce
const PASO = 2;              // cada cuánto se mira a lo largo del eje
const FACHADA = 20;          // del eje a la fachada, como mucho (la Gran Vía mide 35 m)
const PARALELA = 0.9;        // la fachada va a lo largo de la calle: no es la de la bocacalle
const CRUCE = 2;             // el eje de otra calle pasa a 2 m o menos
const APARTE = 1.2;          // entre dos carteles, o entre un cartel y una señal colgada de la pared
const MISMO_CRUCE = 15;      // dos ejes que cortan más juntos que esto son el mismo cruce
const EXTREMOS = 10;         // más juntos que esto, los dos extremos son el mismo cartel

const TIPO = /^((?:calle|plaza|travesía|glorieta|corredera|costanilla|paseo|avenida|cuesta|callejón|pasaje|ronda|plazuela)(?: (?:alta|baja))?(?: (?:del|de(?: (?:la|las|los))?))?) (.+)$/;
const LINEA = 14;            // letras por línea a partir de las que se parte el nombre

/** «Calle del Espíritu Santo» → ['CALLE DEL', 'ESPÍRITU SANTO']; los nombres largos, en dos líneas parecidas. */
export function lineasCartel(nombre: string): string[] {
 const limpio = nombre.trim().replace(/\s+/g, ' ');
 // El tipo y la preposición, solo con la preposición en minúscula: en «Calle de El Escorial» el artículo es del nombre.
 const m = TIPO.exec(limpio.replace(/^\S+(?: (?:Alta|Baja)\b)?/, x => x.toLocaleLowerCase('es')));
 const corte = m ? m[1].length : 0;
 const resto = limpio.slice(corte).trim(), palabras = resto.split(' ');
 let cuerpo = [resto];
 if (resto.length > LINEA && palabras.length > 1) {
  const partes = palabras.slice(1).map((_, i) => [palabras.slice(0, i + 1).join(' '), palabras.slice(i + 1).join(' ')]);
  const largo = (p: string[]) => Math.max(p[0].length, p[1].length);
  cuerpo = partes.reduce((a, b) => (largo(b) < largo(a) ? b : a));
 }
 return [...(corte ? [limpio.slice(0, corte)] : []), ...cuerpo].map(l => l.toLocaleUpperCase('es'));
}

const lejos = (a: Punto, b: Punto) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/** Un punto del eje y hacia dónde va la calle en él. */
type Paso = { p: Punto; u: Punto };

/** El eje, cada 2 m y con todos sus vértices, en lo que se puede recorrer. */
function pasos(calles: Calle[], m: Mundo): Paso[] {
 const r: Paso[] = [];
 for (const c of calles)
  for (let i = 0; i + 1 < c.eje.length; i++) {
   const a = c.eje[i], b = c.eje[i + 1], l = lejos(a, b), n = Math.max(1, Math.ceil(l / PASO));
   if (!l) continue;
   const u: Punto = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
   for (let k = 0; k <= n; k++) {
    const p: Punto = [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n];
    if (cercaDelLimite(m, p)) r.push({ p, u });
   }
  }
 return r;
}

/** Los dos puntos más separados: desde uno cualquiera, el más lejano, y así hasta que no mejora. */
function extremos(eje: Paso[]): [Punto, Punto] {
 const masLejano = (p: Punto) => eje.reduce((x, y) => (lejos(y.p, p) > lejos(x.p, p) ? y : x)).p;
 let a = masLejano(eje[0].p), b = masLejano(a);
 for (let vez = 0; vez < 4; vez++) {
  const c = masLejano(b);
  if (lejos(c, b) <= lejos(a, b) + 1e-9) break;
  a = b; b = c;
 }
 return [a, b];
}

/** La fachada a un lado de la calle (hacia `n`), vista desde su eje; null si no hay o el cartel no cabe entero a la vista. */
function enFachada(m: Mundo, q: Punto, n: Punto, nombre: string): Cartel | null {
 const d = vistaLibre(m, q, [q[0] + n[0], q[1] + n[1]], FACHADA);
 if (d >= FACHADA || d < 1) return null; // d < 1: el eje pasa por dentro o pegado a un edificio
 const golpe: Punto = [q[0] + n[0] * (d + 0.25), q[1] + n[1] * (d + 0.25)];
 const hueco = CARTEL.ancho / 2 + MARGEN;
 for (const e of edificiosCerca(m, golpe)) {
  if (e.altura < CARTEL.y + CARTEL.alto) continue;
  for (const t of tramos(e, m.terreno)) {
   if (t.largo < 2 * hueco || -(t.normal[0] * n[0] + t.normal[1] * n[1]) < PARALELA || distanciaASegmento(golpe, t.a, t.b) > 0.6) continue;
   const ux = (t.b[0] - t.a[0]) / t.largo, uz = (t.b[1] - t.a[1]) / t.largo;
   const s = Math.min(t.largo - 0.01, Math.max(0.01, (golpe[0] - t.a[0]) * ux + (golpe[1] - t.a[1]) * uz));
   const vista = aLaVista(m, t, s, 2 * hueco);
   if (!vista || vista[1] - vista[0] < 2 * hueco) continue;
   const { centro, normal } = enMundo(t, Math.min(vista[1] - hueco, Math.max(vista[0] + hueco, s)), CARTEL.y, SEPARACION);
   return { nombre, centro, normal };
  }
 }
 return null;
}

/** Dónde va cada cartel. Es un generador de pasos cortos, para poder hacerlo a ratos. */
export function* sitiosCarteles(zona: Zona, m: Mundo): Generator<void, Cartel[]> {
 const porNombre = new Map<string, Calle[]>();
 for (const c of zona.calles) {
  const nombre = c.nombre.trim();
  if (nombre) porNombre.set(nombre, [...(porNombre.get(nombre) ?? []), c]);
 }
 const colgadas = zona.pegables.flatMap(p => (p.tipo === 'senal' && p.soporte === 'pared' ? [p.p] : []));
 const r: Cartel[] = [];
 const ocupado = (c: Cartel) => {
  const p: Punto = [c.centro[0], c.centro[2]];
  return colgadas.some(q => lejos(p, q) < APARTE) || r.some(x => lejos(p, [x.centro[0], x.centro[2]]) < APARTE);
 };
 for (const [nombre, calles] of porNombre) {
  yield;
  const eje = pasos(calles, m);
  if (!eje.length) continue;
  /** La primera fachada libre a lo largo de la calle desde `p`. */
  const junto = (p: Punto): Cartel | null => {
   const cerca = eje.filter(x => lejos(x.p, p) <= LEJOS_ESQUINA).sort((x, y) => lejos(x.p, p) - lejos(y.p, p));
   for (const { p: q, u } of cerca)
    for (const n of [[u[1], -u[0]], [-u[1], u[0]]] as Punto[]) {
     const c = enFachada(m, q, n, nombre);
     if (c && !ocupado(c)) return c;
    }
   return null;
  };
  const puestos: Punto[] = [];
  const poner = (p: Punto, separacion: number) => {
   const c = junto(p);
   if (!c) return;
   const donde: Punto = [c.centro[0], c.centro[2]];
   if (puestos.some(q => lejos(q, donde) < separacion)) return;
   r.push(c); puestos.push(donde);
  };
  const [a, b] = extremos(eje);
  yield;
  poner(a, 0);
  yield;
  poner(b, EXTREMOS);
  if (lejos(a, b) < 2 * ENTRE) continue;
  // Los cruces: vértices del eje de otra calle con nombre que caen en el de esta.
  const segmentos = calles.flatMap(c => c.eje.slice(1).map((q, i) => [c.eje[i], q] as const));
  const cruces = [...porNombre].flatMap(([otro, cs]) => (otro === nombre ? [] : cs.flatMap(c => c.eje)))
   .filter(p => cercaDelLimite(m, p) && segmentos.some(([s, t]) => distanciaASegmento(p, s, t) <= CRUCE))
   .sort((p, q) => lejos(p, a) - lejos(q, a));
  const probados: Punto[] = [];
  for (const p of cruces) {
   if (puestos.some(q => lejos(q, p) < ENTRE) || probados.some(q => lejos(q, p) < MISMO_CRUCE)) continue;
   yield;
   probados.push(p);
   poner(p, ENTRE);
  }
 }
 return r;
}

/** ¿Está el cartel despejado? Ni dentro de un edificio ni con otro delante (para las pruebas). */
export const despejado = (m: Mundo, c: Cartel): boolean => [-0.5, 0, 0.5].every(k => {
 const p: Punto = [c.centro[0] - c.normal[1] * k * CARTEL.ancho, c.centro[2] + c.normal[0] * k * CARTEL.ancho];
 return !edificiosCerca(m, p).some(e => dentro(p, e.planta));
});
