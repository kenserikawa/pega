// Las calles por las que puede ir el coche, unidas por sus vértices, y la ruta hasta quien pinta. Cuentas puras, sin escena.
import type { Punto, Zona } from '../../datos/lib/tipos.ts';
import { AJUSTES } from './ajustes.ts';
import { cabeCamara, cruzaValla, libre, type Mundo, recintoEn } from './mundo.ts';
import type { Ruta } from './patrulla.ts';
import { seVe } from './persecucion.ts';

/** Un tramo recto entre dos vértices; si es de sentido `unico`, se circula de a hacia b. `cabe`: undefined hasta que se mira. */
export type Lado = { a: Punto; b: Punto; largo: number; peatonal: boolean; ancho: number; unico: boolean; cabe?: boolean };
type Salida = { hasta: Punto; lado: Lado };
export type Red = { lados: Lado[]; desde: Map<string, Salida[]> };
/** Un trozo de camino desde la parada: los puntos por los que pasa, si cada tramo es peatonal, y lo que mide y gira. */
type Camino = { puntos: Punto[]; lentos: boolean[]; metros: number; giro: number };

const MEDIO_COCHE = 0.95;
const JUNTO = 0.5;          // m: el extremo de una calle a esta distancia de otra está en ella
const A_LA_VISTA = 40;      // m: más lejos no se busca una parada desde la que se te vea
const CORTA = 60;           // m: con una ruta más corta el coche aparecería de la nada; mejor otra calle a la vista, si hay
const DE_MAS = 10;          // m que se admite alejar la parada por una ruta más larga

const lejos = (a: Punto, b: Punto) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const clave = (p: Punto) => `${p[0]},${p[1]}`;
const enLado = ({ a, b }: Lado, t: number): Punto => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

/** Con `m`, sin los tramos que corta una valla ni los de dentro de un recinto. */
export function crearRed(zona: Zona, m?: Mundo): Red {
 const lados: Lado[] = [], desde: Red['desde'] = new Map();
 const unir = (p: Punto, s: Salida) => { const k = clave(p), v = desde.get(k); if (v) v.push(s); else desde.set(k, [s]); };
 // Muchas calles acaban a unos centímetros de otra, a mitad de un tramo y sin vértice común: ahí se parte ese tramo.
 const puntas = zona.calles.filter(c => c.eje.length > 1).flatMap(c => [c.eje[0], c.eje[c.eje.length - 1]]);
 for (const c of zona.calles) for (let i = 0; i + 1 < c.eje.length; i++) {
  const a = c.eje[i], b = c.eje[i + 1], l = lejos(a, b);
  if (!l) continue;
  // Primero la caja: son cientos de puntas por cada tramo de la zona, y casi ninguna está cerca.
  const x0 = Math.min(a[0], b[0]) - 1, x1 = Math.max(a[0], b[0]) + 1, z0 = Math.min(a[1], b[1]) - 1, z1 = Math.max(a[1], b[1]) + 1;
  const enMedio = puntas.filter(p => p[0] > x0 && p[0] < x1 && p[1] > z0 && p[1] < z1).map(p => ({ p, t: ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / (l * l) }))
   .filter(({ p, t }) => t > 0 && t < 1 && clave(p) !== clave(a) && clave(p) !== clave(b) && lejos(p, [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]) < JUNTO)
   .sort((x, y) => x.t - y.t).map(x => x.p);
  const puntos = [a, ...enMedio, b];
  for (let k = 0; k + 1 < puntos.length; k++) {
   const lado: Lado = { a: puntos[k], b: puntos[k + 1], largo: lejos(puntos[k], puntos[k + 1]), peatonal: c.peatonal, ancho: c.ancho, unico: c.sentido === 'unico' };
   if (!lado.largo || (m && (cruzaValla(m, lado.a, lado.b) || recintoEn(m, enLado(lado, 0.5)) !== null))) continue;
   lados.push(lado);
   unir(lado.a, { hasta: lado.b, lado });
   unir(lado.b, { hasta: lado.a, lado });
  }
 }
 return { lados, desde };
}

/** ¿Pasa el coche por ahí sin rozar los edificios? Se mira la primera vez que hace falta. */
function cabe(m: Mundo, l: Lado): boolean {
 if (l.cabe === undefined) {
  const n = Math.ceil(l.largo);
  l.cabe = true;
  for (let k = 0; k <= n && l.cabe; k++) l.cabe = cabeCamara(m, enLado(l, k / n), -Infinity, MEDIO_COCHE);
 }
 return l.cabe;
}

/** Desde `p` pasando por `s`, el camino sin repetir cruce que llega más lejos (hasta AJUSTES.ruta) y, a igualdad, el que menos gira. */
function seguir(red: Red, m: Mundo, p: Punto, s: Salida, pisados: Set<string>): Camino {
 const max = AJUSTES.ruta;
 let mejor: Camino = { puntos: [], lentos: [], metros: 0, giro: 0 };
 const puntos: Punto[] = [], lentos: boolean[] = [];
 const ir = (de: Punto, { hasta, lado }: Salida, metros: number, giro: number, rumbo: number) => {
  const l = lejos(de, hasta), queda = max - metros, k = clave(hasta);
  const fin: Punto = l <= queda ? hasta : [de[0] + ((hasta[0] - de[0]) * queda) / l, de[1] + ((hasta[1] - de[1]) * queda) / l];
  puntos.push(fin); lentos.push(lado.peatonal); pisados.add(k);
  const van = Math.min(max, metros + l);
  if (van > mejor.metros + 1e-6 || (van > mejor.metros - 1e-6 && giro < mejor.giro)) mejor = { puntos: puntos.slice(), lentos: lentos.slice(), metros: van, giro };
  if (van < max) {
   const otras = (red.desde.get(k) ?? []).filter(o => !pisados.has(clave(o.hasta)) && cabe(m, o.lado)).map(o => {
    const r = Math.atan2(o.hasta[0] - hasta[0], o.hasta[1] - hasta[1]), d = r - rumbo;
    return { o, r, g: Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) };
   }).sort((x, y) => x.g - y.g);
   // Si ya hay un camino entero, solo interesa otro que gire menos.
   for (const { o, r, g } of otras) if (mejor.metros < max - 1e-6 || giro + g < mejor.giro) ir(hasta, o, van, giro + g, r);
  }
  puntos.pop(); lentos.pop(); pisados.delete(k);
 };
 if (lejos(p, s.hasta) > 1e-6) ir(p, s, 0, 0, Math.atan2(s.hasta[0] - p[0], s.hasta[1] - p[1]));
 return mejor;
}

/** La ruta que para en `parada`, en ese lado: hasta AJUSTES.ruta metros antes y otros tantos después. */
function rutaPor(red: Red, m: Mundo, lado: Lado, parada: Punto): Ruta {
 const ida = seguir(red, m, parada, { hasta: lado.b, lado }, new Set([clave(lado.a)]));
 const vuelta = seguir(red, m, parada, { hasta: lado.a, lado }, new Set([clave(lado.b), ...ida.puntos.map(clave)]));
 return {
  puntos: [...vuelta.puntos.slice().reverse(), parada, ...ida.puntos],
  lentos: [...vuelta.lentos.slice().reverse(), ...ida.lentos],
  largo: vuelta.metros + ida.metros, cruce: vuelta.metros,
 };
}

/**
 * Por dónde llega el coche hasta `p`: para en el punto más cercano desde el que se le ve (si no hay, en el más cercano),
 * siempre donde se pueda pisar: fuera del barrio los policías no podrían andar.
 * null si no hay ninguna calle por la que quepa.
 */
export function rutaHasta(red: Red, m: Mundo, p: Punto): Ruta | null {
 const cerca = red.lados.map(lado => {
  const { a, b, largo } = lado, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / (largo * largo)));
  const parada = enLado(lado, t);
  return { lado, parada, d: lejos(p, parada) };
 }).sort((x, y) => x.d - y.d);
 let mejor: Ruta | null = null, primera = Infinity;
 for (const { lado, parada, d } of cerca) {
  if (d > Math.min(A_LA_VISTA, primera + DE_MAS)) break;
  if (!cabe(m, lado) || !libre(m, parada) || !seVe(m, parada, p, A_LA_VISTA)) continue;
  primera = Math.min(primera, d);
  const r = rutaPor(red, m, lado, parada);
  if (r.largo >= CORTA) return r;
  if (r.largo > (mejor?.largo ?? 0)) mejor = r;
 }
 if (mejor) return mejor;
 const otro = cerca.find(x => cabe(m, x.lado) && libre(m, x.parada));
 return otro ? rutaPor(red, m, otro.lado, otro.parada) : null;
}
