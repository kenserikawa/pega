// Calles, límite del barrio y semáforos de OpenStreetMap (© colaboradores de OpenStreetMap, ODbL 1.0).
import type { Calle, Punto } from './tipos.ts';
import { anillo } from './geo.ts';

type Etiquetas = Record<string, string>;
type NodoOsm = { type: 'node'; id: number; lat: number; lon: number; tags?: Etiquetas };
type ViaOsm = { type: 'way'; id: number; nodes: number[]; tags?: Etiquetas };
type RelacionOsm = { type: 'relation'; id: number; members: { type: string; ref: number; role: string }[]; tags?: Etiquetas };
export type Osm = { elements: (NodoOsm | ViaOsm | RelacionOsm)[] };
export type AlPunto = (lon: number, lat: number) => Punto;
export type NodoSemaforo = { nodo: number; p: Punto; clase: 'coches' | 'peatones'; t: Punto; ancho: number; sentido: 'doble' | 'unico' };

const ANCHO: Record<string, number> = { primary: 12, secondary: 10, tertiary: 8, unclassified: 6, residential: 6, living_street: 5, pedestrian: 6, service: 4 };

function indices(osm: Osm) {
 const nodos = new Map<number, NodoOsm>(), vias = new Map<number, ViaOsm>();
 for (const e of osm.elements) {
  if (e.type === 'node') nodos.set(e.id, e);
  else if (e.type === 'way') vias.set(e.id, e);
 }
 return { nodos, vias };
}

function puntos(via: ViaOsm, nodos: Map<number, NodoOsm>, a: AlPunto): Punto[] | null {
 const lista: Punto[] = [];
 for (const id of via.nodes) {
  const n = nodos.get(id);
  if (!n) return null;
  lista.push(a(n.lon, n.lat));
 }
 return lista;
}

export function limiteBarrio(osm: Osm, rel: number, a: AlPunto): Punto[] {
 const r = osm.elements.find((e): e is RelacionOsm => e.type === 'relation' && e.id === rel);
 if (!r) throw new Error(`No está la relación ${rel} en los datos de OSM.`);
 const { nodos, vias } = indices(osm);
 const tramos: Punto[][] = [];
 for (const m of r.members) {
  if (m.type !== 'way' || m.role !== 'outer') continue;
  const v = vias.get(m.ref);
  const p = v && puntos(v, nodos, a);
  if (!p) throw new Error(`Falta la vía ${m.ref} del límite del barrio.`);
  tramos.push(p);
 }
 return anillo(tramos);
}

export function callesOsm(osm: Osm, a: AlPunto): Calle[] {
 const { nodos, vias } = indices(osm);
 const calles: Calle[] = [];
 for (const v of vias.values()) {
  const t = v.tags ?? {};
  const tipo = t.highway;
  if (!tipo || !(tipo in ANCHO)) continue;
  const eje = puntos(v, nodos, a);
  if (!eje || eje.length < 2) continue;
  const unico = t.oneway === 'yes' || t.oneway === '-1' || (t.junction === 'roundabout' && t.oneway !== 'no');
  if (t.oneway === '-1') eje.reverse();
  const w = Number.parseFloat(t.width ?? '');
  calles.push({ id: `osm:${v.id}`, nombre: t.name ?? '', eje, ancho: Number.isFinite(w) && w > 0 ? w : ANCHO[tipo], sentido: unico ? 'unico' : 'doble', peatonal: tipo === 'pedestrian' || tipo === 'living_street' });
 }
 return calles;
}

const mismo = (p: Punto, q: Punto) => p[0] === q[0] && p[1] === q[1];

function unitario(desde: Punto, hasta: Punto): Punto {
 const dx = hasta[0] - desde[0], dz = hasta[1] - desde[1], l = Math.hypot(dx, dz);
 return [dx / l || 0, dz / l || 0];
}

export function semaforosOsm(osm: Osm, calles: Calle[], a: AlPunto): NodoSemaforo[] {
 const lista: NodoSemaforo[] = [];
 for (const e of osm.elements) {
  if (e.type !== 'node' || !e.tags) continue;
  const clases: NodoSemaforo['clase'][] = [];
  if (e.tags.highway === 'traffic_signals') clases.push('coches');
  if (e.tags.crossing === 'traffic_signals') clases.push('peatones');
  if (!clases.length) continue;
  const p = a(e.lon, e.lat);
  let encontrado: { calle: Calle; i: number } | null = null;
  for (const calle of calles) {
   const i = calle.eje.findIndex(q => mismo(q, p));
   if (i >= 0) { encontrado = { calle, i }; break; }
  }
  if (!encontrado) continue;
  const { calle, i } = encontrado;
  const t = i < calle.eje.length - 1 ? unitario(calle.eje[i], calle.eje[i + 1]) : unitario(calle.eje[i - 1], calle.eje[i]);
  for (const clase of clases) lista.push({ nodo: e.id, p, clase, t, ancho: calle.ancho, sentido: calle.sentido });
 }
 return lista;
}
