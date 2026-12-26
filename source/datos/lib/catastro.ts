// Edificios del WFS INSPIRE de la Dirección General del Catastro (CC BY 4.0), en EPSG:25830.
import type { Utm } from './tipos.ts';

export type EdificioCrudo = { id: string; anillo: Utm[]; plantas: number };

const BLOQUE = /<bu-ext2d:BuildingPart\s+gml:id="([^"]+)"[\s\S]*?<\/bu-ext2d:BuildingPart>/g;
const EXTERIOR = /<gml:exterior>[\s\S]*?<gml:posList[^>]*>([^<]*)<\/gml:posList>/;
const PLANTAS = /<bu-ext2d:numberOfFloorsAboveGround>\s*(\d+)\s*<\/bu-ext2d:numberOfFloorsAboveGround>/;

/** Partes de edificio con su anillo exterior (pares este-norte) y plantas sobre rasante; descarta las de 0 plantas o sin dato. */
export function edificiosCatastro(xml: string): EdificioCrudo[] {
 const lista: EdificioCrudo[] = [];
 for (const m of xml.matchAll(BLOQUE)) {
  const bloque = m[0];
  const plantas = Number(PLANTAS.exec(bloque)?.[1] ?? 0);
  const pos = EXTERIOR.exec(bloque)?.[1];
  if (!plantas || !pos) continue;
  const v = pos.trim().split(/\s+/).map(Number);
  const anillo: Utm[] = [];
  for (let i = 0; i + 1 < v.length; i += 2) anillo.push([v[i], v[i + 1]]);
  if (anillo.length < 4 || anillo.some(p => !Number.isFinite(p[0]) || !Number.isFinite(p[1]))) continue;
  lista.push({ id: m[1], anillo, plantas });
 }
 return lista;
}

/** Cuadrícula de rectángulos de `lado` metros que cubre [min, max]. */
export function teselas(min: Utm, max: Utm, lado: number): [Utm, Utm][] {
 const lista: [Utm, Utm][] = [];
 for (let e = min[0]; e < max[0]; e += lado)
  for (let n = min[1]; n < max[1]; n += lado)
   lista.push([[e, n], [Math.min(e + lado, max[0]), Math.min(n + lado, max[1])]]);
 return lista;
}
