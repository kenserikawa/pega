// La obra: el objetivo del juego en local. Una lista de calles, en orden; en cada una hay que dejar una pieza. Al acabarla empieza otra, más lejos.
// Va en su propia clave (estrato.v2:<ruta>:obra): no toca lo pegado ni lo pintado, y si se borra solo se pierde la cuenta.
// Cuentas puras: las usa la vista (VistaCalle, Obra.tsx) y se prueban solas.
import { dentro, distanciaASegmento } from '../../datos/lib/plano.ts';
import type { Calle, Edificio, Punto } from '../../datos/lib/tipos.ts';
import { AJUSTES } from './ajustes.ts';
import type { Pieza } from './graffiti.ts';

/** `numero`: obras terminadas (la que se hace es la numero + 1). `hechas`: las piezas que cuentan en la que se hace, una por calle y en orden. `visto`: lo que ya se ha explicado. */
export type Obra = { version: 1; numero: number; hechas: string[]; visto: string[] };
export const OBRA_NUEVA: Obra = Object.freeze({ version: 1, numero: 0, hechas: Object.freeze([]) as unknown as string[], visto: Object.freeze([]) as unknown as string[] }) as Obra;
/** Las calles más cortas no entran: apenas tienen pared. */
const LARGO_MIN = 40, ACERA = 5, HECHAS_MAX = 64;

/** El punto del eje de la calle `nombre` más cercano a `p` y a cuántos metros queda `p` de la calle (de su borde: 0 si está en ella); null si no existe. */
export function haciaCalle(calles: Calle[], nombre: string, p: Punto): { d: number; q: Punto } | null {
 let mejor: { d: number; q: Punto } | null = null;
 for (const c of calles) {
  if (c.nombre !== nombre) continue;
  for (let i = 0; i + 1 < c.eje.length; i++) {
   const a = c.eje[i], b = c.eje[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz;
   const t = l2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l2)) : 0;
   const q: Punto = [a[0] + dx * t, a[1] + dz * t], d = Math.max(0, Math.hypot(q[0] - p[0], q[1] - p[1]) - c.ancho / 2);
   if (!mejor || d < mejor.d) mejor = { d, q };
  }
 }
 return mejor;
}

/** Las calles que tienen alguna casa al lado (una esquina a `cerca` m o menos de su borde): en una glorieta o ante un jardín no hay dónde pintar. */
function conPared(calles: Calle[], edificios: Edificio[]): Set<string> {
 type Una = { n: string; hay: boolean };
 const CELDA = 50, cerca = AJUSTES.obra.cerca, celda = (x: number, z: number) => (Math.floor(x / CELDA) + 4096) * 8192 + Math.floor(z / CELDA) + 4096;
 const rejilla = new Map<number, { l: { a: Punto; b: Punto; r: number; de: Una }[]; quedan: boolean }>(), todas = new Map<string, Una>();
 for (const c of calles) {
  if (!c.nombre) continue;
  let de = todas.get(c.nombre);
  if (!de) todas.set(c.nombre, de = { n: c.nombre, hay: false });
  const r = c.ancho / 2 + cerca;
  for (let i = 0; i + 1 < c.eje.length; i++) {
   const a = c.eje[i], b = c.eje[i + 1], s = { a, b, r, de };
   for (let x = Math.min(a[0], b[0]) - r; x < Math.max(a[0], b[0]) + r + CELDA; x += CELDA)
    for (let z = Math.min(a[1], b[1]) - r; z < Math.max(a[1], b[1]) + r + CELDA; z += CELDA) {
     const k = celda(x, z), c = rejilla.get(k);
     if (c) c.l.push(s); else rejilla.set(k, { l: [s], quedan: true });
    }
  }
 }
 // Con una esquina de cada tres sobra para saber si hay casas, y se tarda la tercera parte.
 for (const e of edificios) for (let i = 0; i < e.planta.length; i += 3) {
  const p = e.planta[i], c = rejilla.get(celda(p[0], p[1]));
  // Casi todas las calles tienen casa en la primera manzana: después, su celda ya no se repasa.
  if (!c?.quedan) continue;
  c.quedan = false;
  for (const s of c.l) if (!s.de.hay && !(s.de.hay = distanciaASegmento(p, s.a, s.b) <= s.r)) c.quedan = true;
 }
 return new Set([...todas.values()].filter(x => x.hay).map(x => x.n));
}

/**
 * Las calles con nombre del barrio, una vez cada una, en el orden en que se recorren saliendo de `desde`: siempre la más cercana que quede.
 * Solo cuenta lo que cae dentro de `limite`: las calles de fuera y las del borde están en el plano, pero sin casas.
 */
export function planDeObras(calles: Calle[], limite: Punto[], edificios: Edificio[], desde: Punto): string[] {
 const largo = new Map<string, number>(), tramos = new Map<string, Calle[]>(); // cada calle con sus tramos, para no repasarlas todas a cada paso
 for (const c of calles) {
  if (!c.nombre) continue;
  const l0 = tramos.get(c.nombre);
  if (l0) l0.push(c); else tramos.set(c.nombre, [c]);
  let l = 0;
  for (let i = 0; i + 1 < c.eje.length; i++) {
   const a = c.eje[i], b = c.eje[i + 1], d = Math.hypot(b[0] - a[0], b[1] - a[1]), x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2;
   if (!d) continue;
   // Las dos aceras dentro: las calles que hacen de borde solo tienen casas (si las tienen) a un lado.
   const nx = ((b[1] - a[1]) / d) * (c.ancho / 2 + ACERA), nz = (-(b[0] - a[0]) / d) * (c.ancho / 2 + ACERA);
   if (dentro([x + nx, z + nz], limite) && dentro([x - nx, z - nz], limite)) l += d;
  }
  largo.set(c.nombre, (largo.get(c.nombre) ?? 0) + l);
 }
 const pared = conPared(calles, edificios);
 const quedan = new Set([...largo].filter(([n, l]) => l >= LARGO_MIN && pared.has(n)).map(([n]) => n).sort()), plan: string[] = [];
 let p = desde;
 while (quedan.size) {
  let mejor: { n: string; d: number; q: Punto } | null = null;
  for (const n of quedan) { const h = haciaCalle(tramos.get(n)!, n, p)!; if (!mejor || h.d < mejor.d) mejor = { n, ...h }; }
  plan.push(mejor!.n);
  quedan.delete(mejor!.n);
  p = mejor!.q;
 }
 return plan;
}

/** Las calles de la obra número `numero` (0 la primera): un trozo del plan; al acabarse el plan, se vuelve a empezar. */
export function callesDeObra(plan: string[], numero: number): string[] {
 const { primera, calles } = AJUSTES.obra, n = numero === 0 ? primera : calles, desde = numero === 0 ? 0 : primera + (numero - 1) * calles;
 const r: string[] = [];
 for (let i = 0; i < Math.min(n, plan.length); i++) r.push(plan[(desde + i) % plan.length]);
 return r;
}

/** Los metros de trazo de una pieza (sus puntos van en milímetros). */
export function metrosDePieza(p: Pick<Pieza, 'trazos'>): number {
 let mm = 0;
 for (const { puntos } of p.trazos) for (let i = 0; i + 3 < puntos.length; i += 2) mm += Math.hypot(puntos[i + 2] - puntos[i], puntos[i + 3] - puntos[i + 1]);
 return mm / 1000;
}

export type Paso = 'nada' | 'poco' | 'hecha' | 'terminada';
/**
 * Se acaba de dejar una pieza: `metros` de trazo y a `lejos` m de la calle que toca (null si esa calle no existe).
 * 'poco': está en su calle pero le falta trazo. 'hecha': cuenta. 'terminada': cuenta y era la última.
 */
export function avanzarObra(o: Obra, total: number, pieza: { id: string; metros: number; lejos: number | null }): { obra: Obra; paso: Paso } {
 if (o.hechas.length >= total || pieza.lejos === null || pieza.lejos > AJUSTES.obra.cerca || o.hechas.includes(pieza.id)) return { obra: o, paso: 'nada' };
 if (pieza.metros < AJUSTES.obra.metros) return { obra: o, paso: 'poco' };
 const obra = { ...o, hechas: [...o.hechas, pieza.id] };
 return { obra, paso: obra.hechas.length >= total ? 'terminada' : 'hecha' };
}

/** La obra siguiente, vacía. */
export const otraObra = (o: Obra): Obra => ({ ...o, numero: o.numero + 1, hechas: [] });
export const conVisto = (o: Obra, que: string): Obra => (o.visto.includes(que) ? o : { ...o, visto: [...o.visto, que] });

const texto = (x: unknown): x is string => typeof x === 'string' && x.length > 0 && x.length <= 64;
/** Lo guardado; si no hay nada, o no se entiende, una obra nueva (lo estropeado no se borra hasta que se guarde otra cosa). */
export function leerObra(a: Pick<Storage, 'getItem'> | null, clave: string): Obra {
 try {
  const x = JSON.parse(a?.getItem(clave) ?? 'null') as Partial<Obra> | null;
  if (!x || x.version !== 1 || !Number.isInteger(x.numero) || x.numero! < 0 || x.numero! > 1e6 || !Array.isArray(x.hechas) || !x.hechas.every(texto) || x.hechas.length > HECHAS_MAX) return OBRA_NUEVA;
  return { version: 1, numero: x.numero!, hechas: [...x.hechas], visto: Array.isArray(x.visto) ? x.visto.filter(texto).slice(0, HECHAS_MAX) : [] };
 } catch { return OBRA_NUEVA; }
}

/** false si no se ha podido guardar (sin permiso o sin sitio): la obra sigue en memoria. */
export function guardarObra(a: Pick<Storage, 'setItem'> | null, clave: string, o: Obra): boolean {
 try { if (!a) return false; a.setItem(clave, JSON.stringify(o)); return true; } catch { return false; }
}
