// Lo del extintor que hay por la calle: dónde salen las válvulas y los extintores, y cómo se cogen y vuelven. Sin three.
import { distanciaASegmento } from '../../datos/lib/plano.ts';
import type { Calle, Punto, Zona } from '../../datos/lib/tipos.ts';
import { AJUSTES } from './ajustes.ts';
import { parcela, vanosDe } from './casas.ts';
import { libre, type Mundo, puntosDeAcera, recintoEn } from './mundo.ts';
import { fachadasACalle } from './trazos.ts';

const { extintor: E, latasCalle: { alcance: ALCANCE } } = AJUSTES;
const { porton: DEL_PORTON, portal: DEL_PORTAL, cerca: CERCA, margen: MARGEN } = E.sale;
const NINGUNA: readonly Puesto[] = [];

/** Un sitio de la calle; `rumbo`, hacia donde mira lo que hay en él. */
export type Puesto = { p: Punto; rumbo: number };

const lejos = (a: Punto, b: Punto) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const delante = (p: Punto, rumbo: number, d: number): Punto => [p[0] + Math.sin(rumbo) * d, p[1] + Math.cos(rumbo) * d];

/** Las válvulas: delante de cada portón de garaje y en la primera salida de cada recinto, donde haya sitio. */
export function sitiosValvula(m: Mundo): Puesto[] {
 const vados = (m.zona?.vados ?? []).map(v => ({ p: delante(v.p, v.rumbo, DEL_PORTON), rumbo: v.rumbo }));
 const recintos = m.recintos.flatMap(r => r.salidas.slice(0, 1).map(p => ({ p, rumbo: 0 })));
 return [...vados, ...recintos].filter(x => libre(m, x.p));
}

/** El punto a la mitad de lo que mide el eje. */
function medio(eje: Punto[]): Punto {
 let falta = eje.slice(1).reduce((s, p, i) => s + lejos(eje[i], p), 0) / 2;
 for (let i = 0; i + 1 < eje.length; i++) {
  const a = eje[i], b = eje[i + 1], l = lejos(a, b);
  if (l && falta <= l) return [a[0] + ((b[0] - a[0]) * falta) / l, a[1] + ((b[1] - a[1]) * falta) / l];
  falta -= l;
 }
 return eje[0];
}

/** Delante de cada portal de las casas que están a mano de esos `centros` (mirar solo esas cuesta mucho menos que todo el barrio). */
function portales({ edificios, calles, vados }: Zona, centros: Punto[]): Puesto[] {
 const R = CERCA + DEL_PORTAL, aMano = new Set<string>();
 for (const e of edificios) {
  const xs = e.planta.map(p => p[0]), zs = e.planta.map(p => p[1]), x0 = Math.min(...xs) - R, x1 = Math.max(...xs) + R, z0 = Math.min(...zs) - R, z1 = Math.max(...zs) + R;
  if (centros.some(([x, z]) => x >= x0 && x <= x1 && z >= z0 && z <= z1)) aMano.add(parcela(e.id));
 }
 // Parcelas enteras: los portales de una casa se reparten entre todas sus fachadas.
 return fachadasACalle(edificios.filter(e => aMano.has(parcela(e.id))), calles, undefined, vados).flatMap(f => {
  const l = lejos(f.a, f.b), rumbo = Math.atan2(f.normal[0], f.normal[1]);
  return vanosDe(f).filter(v => v.bajo === 'portal').map(v => ({ p: delante([f.a[0] + ((f.b[0] - f.a[0]) * v.centro) / l, f.a[1] + ((f.b[1] - f.a[1]) * v.centro) / l], rumbo, DEL_PORTAL), rumbo }));
 });
}

const alEje = (p: Punto, { eje }: Calle) => Math.min(...eje.slice(1).map((b, i) => distanciaASegmento(p, eje[i], b)));

/** ¿Está p en `calle`, y no a la vuelta de la esquina? Junto a ella, y sin otra más cercana que sea de otro ancho. */
function enSuCalle(p: Punto, calle: Calle, calles: Calle[]): boolean {
 const d = alEje(p, calle);
 if (d > calle.ancho / 2 + MARGEN) return false;
 let otra = calle, menos = d;
 for (const c of calles) { const hasta = alEje(p, c); if (hasta < menos) { otra = c; menos = hasta; } }
 return otra.ancho === calle.ancho;
}

/** Los extintores: en las calles más estrechas, junto a su portal más cercano a la mitad o, si no lo hay a mano, en su acera. Separados entre sí. */
export function sitiosExtintor(m: Mundo): Puesto[] {
 const zona = m.zona, l: Puesto[] = [];
 if (!zona) return l;
 const vale = (p: Punto, calle: Calle) => libre(m, p) && recintoEn(m, p) === null && l.every(x => lejos(x.p, p) >= E.separados) && enSuCalle(p, calle, zona.calles);
 // De las más estrechas a las más anchas y, con el mismo ancho, en el orden en que vienen: salen siempre los mismos.
 for (const ancho of [...new Set(zona.calles.map(c => c.ancho))].sort((a, b) => a - b)) {
  if (l.length >= E.sitios) break;
  const suyas = zona.calles.filter(c => c.ancho === ancho).map(calle => ({ calle, c: medio(calle.eje) })), puertas = portales(zona, suyas.map(x => x.c));
  for (const { calle, c } of suyas) {
   if (l.length >= E.sitios) break;
   // Con uno ya puesto tan cerca, nada de lo que hay a mano quedaría bastante separado.
   if (l.some(x => lejos(x.p, c) < E.separados - CERCA)) continue;
   const portal = puertas.map(x => ({ x, d: lejos(x.p, c) })).filter(x => x.d <= CERCA).sort((a, b) => a.d - b.d).find(({ x }) => vale(x.p, calle));
   if (portal) { l.push(portal.x); continue; }
   for (const p of puntosDeAcera(m, c, CERCA)) if (vale(p, calle)) { l.push({ p, rumbo: 0 }); break; }
  }
 }
 return l;
}

/** Cosas en sitios fijos, que se cogen al pasar por encima y vuelven a los `vuelve` segundos, sin que se vean aparecer. */
export class Fijas {
 private sitios: Puesto[];
 private vuelve: number;
 private falta: (number | null)[]; // s que faltan para que vuelva cada una (cumplidos, espera a que no se vea); null, está
 private devueltas = new Set<number>(); // las que no cabían: no se cogen hasta apartarse

 constructor(sitios: Puesto[], vuelve: number) { this.sitios = sitios; this.vuelve = vuelve; this.falta = sitios.map(() => null); }

 /** Un fotograma. `coge`: si puede cogerlas. `seVe`: si se vería aparecer una en p. El índice de la que coge, o null. */
 avanzar(dt: number, yo: Punto, coge: boolean, seVe: (p: Punto) => boolean): number | null {
  let cogida: number | null = null;
  this.sitios.forEach(({ p }, i) => {
   const d = lejos(p, yo);
   if (d > ALCANCE * 2) this.devueltas.delete(i);
   const falta = this.falta[i];
   if (falta !== null) { this.falta[i] = falta - dt <= 0 && !seVe(p) ? null : falta - dt; return; }
   if (coge && cogida === null && d <= ALCANCE && !this.devueltas.has(i)) { cogida = i; this.falta[i] = this.vuelve; }
  });
  return cogida;
 }

 /** La `i` no cabía: se queda donde estaba. */
 devolver(i: number): void { this.falta[i] = null; this.devueltas.add(i); }

 /** Las que están a menos de `r` metros de `yo`. Se piden en cada fotograma: si no hay, es siempre la misma lista. */
 cercanas(yo: Punto, r: number): readonly Puesto[] {
  let l: Puesto[] | null = null;
  for (let i = 0; i < this.sitios.length; i++) if (this.falta[i] === null && lejos(this.sitios[i].p, yo) < r) (l ??= []).push(this.sitios[i]);
  return l ?? NINGUNA;
 }

 get visibles(): Puesto[] { return this.sitios.filter((_, i) => this.falta[i] === null); }
}
