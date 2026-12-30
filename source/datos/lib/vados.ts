// Los vados: dónde sale a la calle un garaje de verdad. OpenStreetMap dibuja su rampa como una vía de servicio de la calle a la fachada, que
// no es una calle: aquí se separa de las demás y se busca el vano de la fachada donde va el portón.
import { vanosDe } from '../../src/calle/casas.ts';
import { fachadasACalle } from '../../src/calle/trazos.ts';
import type { Osm } from './osm.ts';
import { distanciaASegmento, r1 } from './plano.ts';
import type { Calle, Edificio, Punto, Vado } from './tipos.ts';

const RAMPA = 15;         // m: una vía de servicio sin nombre más larga ya es una calle
const EN_FACHADA = 1;     // m del final de la vía a la fachada
const ANCHO_MINIMO = 2.2; // m de vano: menos no es un portón

/** `vias`: los ids de las calles que solo son la rampa de un garaje. `salidas`: dónde acaba en una fachada un acceso, sea o no solo una rampa. */
export type Accesos = { vias: Set<string>; salidas: Punto[] };

const bajoTierra = (t: Record<string, string>) => !!(t.tunnel && t.tunnel !== 'no') || Number(t.layer) < 0;

export function accesosDeGaraje(osm: Osm, edificios: Edificio[], a: (lon: number, lat: number) => Punto): Accesos {
 const nodos = new Map<number, { p: Punto; garaje: boolean }>(), vias: { id: number; nodes: number[]; tags: Record<string, string> }[] = [], enTunel = new Set<number>();
 for (const e of osm.elements) {
  if (e.type === 'node') nodos.set(e.id, { p: a(e.lon, e.lat), garaje: e.tags?.amenity === 'parking_entrance' });
  else if (e.type === 'way' && e.tags?.highway === 'service') {
   if (bajoTierra(e.tags)) e.nodes.forEach(n => enTunel.add(n));
   else vias.push({ id: e.id, nodes: e.nodes, tags: e.tags });
  }
 }
 const r: Accesos = { vias: new Set(), salidas: [] };
 for (const v of vias) {
  const puntos = v.nodes.map(n => nodos.get(n));
  if (puntos.length < 2 || puntos.some(p => !p)) continue;
  const largo = puntos.slice(1).reduce((s, p, i) => s + Math.hypot(p!.p[0] - puntos[i]!.p[0], p!.p[1] - puntos[i]!.p[1]), 0);
  for (const n of [v.nodes[0], v.nodes[v.nodes.length - 1]]) {
   const { p, garaje } = nodos.get(n)!;
   if (!garaje && !enTunel.has(n)) continue;
   if (!edificios.some(e => e.planta.some((q, i) => i > 0 && distanciaASegmento(p, e.planta[i - 1], q) <= EN_FACHADA))) continue;
   r.salidas.push(p);
   if (!v.tags.name && largo <= RAMPA) r.vias.add(`osm:${v.id}`);
  }
 }
 return r;
}

/** El vado de cada salida: en el centro del vano más cercano de su fachada que no sea un portal. */
export function situarVados(salidas: Punto[], edificios: Edificio[], calles: Calle[]): Vado[] {
 const fachadas = fachadasACalle(edificios, calles), vados: Vado[] = [];
 for (const s of salidas) {
  let mejor: { d: number; v: Vado } | null = null;
  for (const f of fachadas) {
   if (distanciaASegmento(s, f.a, f.b) > EN_FACHADA) continue;
   const l = Math.hypot(f.b[0] - f.a[0], f.b[1] - f.a[1]);
   for (const x of vanosDe(f)) {
    if (x.bajo === 'portal' || x.ancho < ANCHO_MINIMO) continue;
    const p: Punto = [f.a[0] + ((f.b[0] - f.a[0]) * x.centro) / l, f.a[1] + ((f.b[1] - f.a[1]) * x.centro) / l], d = Math.hypot(p[0] - s[0], p[1] - s[1]);
    if (!mejor || d < mejor.d) mejor = { d, v: { p: [r1(p[0]), r1(p[1])], rumbo: Math.atan2(f.normal[0], f.normal[1]), ancho: r1(x.ancho) } };
   }
  }
  if (mejor && !vados.some(v => v.p[0] === mejor!.v.p[0] && v.p[1] === mejor!.v.p[1])) vados.push(mejor.v);
 }
 return vados.sort((a, b) => a.p[0] - b.p[0] || a.p[1] - b.p[1]);
}

/** ¿Está q delante de un vado, a menos de `fondo` m de su fachada? Ahí no se aparca ni se pone nada. */
export function anteVado(vados: readonly Vado[], q: Punto, fondo = 5.5, holgura = 0.2): boolean {
 return vados.some(({ p, rumbo, ancho }) => {
  const dx = q[0] - p[0], dz = q[1] - p[1], s = Math.sin(rumbo), c = Math.cos(rumbo), fuera = dx * s + dz * c;
  return fuera > -0.5 && fuera < fondo && Math.abs(dx * c - dz * s) < ancho / 2 + holgura;
 });
}
