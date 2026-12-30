// El suelo de los vados: el bordillo rebajado donde hay calzada delante y, en las calles a ras de acera, un recuadro con un aspa. El portón
// lo dibujan los trazos de la fachada (trazos.ts) y la placa va con los rótulos de las sedes (rotulosSedes.ts).
import type * as THREE from 'three';
import type { Poligono, Punto, Vado } from '../../datos/lib/tipos.ts';
import { BORDILLO } from '../../datos/lib/plano.ts';
import { Malla } from './geometria.ts';
import { LLANO, type Terreno, tenderConvexo } from './terreno.ts';
import { medioPorton } from './trazos.ts';

type V3 = [number, number, number];
const DESDE = 0.2, LEJOS = 8;                       // m de la fachada entre los que se busca el bordillo
const REBAJE = { vuelo: 0.5, sobre: 0.004, solape: 0.05, sesgo: 1.5 };
const MARCA = { desde: 0.35, hasta: 2.4, raya: 0.1 };

/** El punto a `x` m a la derecha del centro del portón y a `d` m de la fachada. */
const en = ({ p, rumbo }: Vado, x: number, d: number): Punto => [p[0] + Math.sin(rumbo) * d + Math.cos(rumbo) * x, p[1] + Math.cos(rumbo) * d - Math.sin(rumbo) * x];

/** A cuántos metros de la fachada está el bordillo a cada lado del portón; null si la calle va a ras (o el bordillo hace ahí una esquina). */
export function bordilloDe(v: Vado, aceras: Poligono[]): [number, number] | null {
 const w = medioPorton(v.ancho), n: Punto = [Math.sin(v.rumbo), Math.cos(v.rumbo)], de = [en(v, -w, DESDE), en(v, w, DESDE)], hasta = [Infinity, Infinity];
 // El primer borde de la acera que cruza la recta que sale de cada lado del portón.
 for (const a of aceras) for (const r of a) for (let i = 0; i < r.length; i++) {
  const p = r[i], q = r[i + 1 < r.length ? i + 1 : 0], ux = q[0] - p[0], uz = q[1] - p[1], k = n[0] * uz - n[1] * ux;
  if (Math.abs(k) < 1e-9) continue;
  for (let l = 0; l < 2; l++) {
   const dx = p[0] - de[l][0], dz = p[1] - de[l][1], t = (dx * n[1] - dz * n[0]) / k;
   if (t < 0 || t > 1) continue;
   const d = (dx * uz - dz * ux) / k;
   if (d >= 0 && d + DESDE < hasta[l]) hasta[l] = d + DESDE;
  }
 }
 const [a, b] = hasta;
 return a > LEJOS || b > LEJOS || Math.abs(a - b) > REBAJE.sesgo ? null : [a, b];
}

/** Una cuña de la acera a la calzada delante de cada portón. */
export function geometriaRebajes(vados: readonly Vado[], aceras: Poligono[], t: Terreno = LLANO): THREE.BufferGeometry {
 const m = new Malla();
 for (const v of vados) {
  const d = bordilloDe(v, aceras);
  if (!d) continue;
  const w = medioPorton(v.ancho), s = Math.sin(v.rumbo), c = Math.cos(v.rumbo);
  const alto = (x: number, f: number, y: number): V3 => { const [px, pz] = en(v, x, f); return [px, t.cota(px, pz) + y, pz]; };
  const [a, b] = d, i = alto(-w, a - REBAJE.solape, REBAJE.sobre), j = alto(w, b - REBAJE.solape, REBAJE.sobre), l = alto(w, b + REBAJE.vuelo, -BORDILLO), k = alto(-w, a + REBAJE.vuelo, -BORDILLO);
  m.quad(i, j, l, k, [0, 1, 0]);
  m.tri(i, k, alto(-w, a - REBAJE.solape, -BORDILLO), [-c, 0, s]);
  m.tri(j, l, alto(w, b - REBAJE.solape, -BORDILLO), [c, 0, -s]);
 }
 return m.geometria();
}

/** Los trozos convexos de la marca de un vado a ras de calle: el recuadro y su aspa. */
export function marcaDe(v: Vado): Punto[][] {
 const w = medioPorton(v.ancho), { desde: a, hasta: b, raya: g } = MARCA, caja = (x0: number, d0: number, x1: number, d1: number) => [en(v, x0, d0), en(v, x1, d0), en(v, x1, d1), en(v, x0, d1)];
 const l = Math.hypot(2 * w, b - a), hx = (g * (b - a)) / l / 2, hd = (g * w) / l;
 const diagonal = (k: number) => [en(v, k * (-w - hx), a + hd), en(v, k * (-w + hx), a - hd), en(v, k * (w + hx), b - hd), en(v, k * (w - hx), b + hd)];
 return [caja(-w, a, w, a + g), caja(-w, b - g, w, b), caja(-w, a, -w + g, b), caja(w - g, a, w, b), diagonal(1), diagonal(-1)];
}

export function ponerMarcas(m: Malla, vados: readonly Vado[], aceras: Poligono[], t: Terreno = LLANO): void {
 const aRas = m.ponerSuelo(t);
 for (const v of vados) if (!bordilloDe(v, aceras)) for (const p of marcaDe(v)) tenderConvexo(t, p, aRas);
}
