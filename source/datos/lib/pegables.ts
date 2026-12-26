// Objetos pegables: señales (un poste por coordenada), farolas de columna y semáforos.
import type { Calle, Edificio, Farola, Punto, Senal, Utm } from './tipos.ts';
import type { FarolaCruda, SenalCruda } from './fuentes.ts';
import { angulo, dentro, distanciaASegmento } from './geo.ts';

type AlLocal = (u: Utm) => Punto;

const clave = (u: Utm) => `${Math.round(u[0] * 10)}-${Math.round(u[1] * 10)}`;
const porId = <T extends { id: string }>(a: T, b: T) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

const RADIO_CALLE = 25;

/** Segmento de calle más cercano a p (dentro de RADIO_CALLE), con su dirección unitaria y su proyección. */
function calleCercana(p: Punto, calles: Calle[]) {
 let mejor: { calle: Calle; t: Punto; proy: Punto; d: number } | null = null;
 for (const calle of calles) {
  for (let i = 0; i + 1 < calle.eje.length; i++) {
   const a = calle.eje[i], b = calle.eje[i + 1];
   const d = distanciaASegmento(p, a, b);
   if (d > RADIO_CALLE || (mejor && d >= mejor.d)) continue;
   const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz);
   if (!l) continue;
   const t: Punto = [dx / l, dz / l];
   const k = Math.max(0, Math.min(l, (p[0] - a[0]) * t[0] + (p[1] - a[1]) * t[1]));
   mejor = { calle, t, proy: [a[0] + t[0] * k, a[1] + t[1] * k], d };
  }
 }
 return mejor;
}

/** La placa mira al conductor que se acerca y la tiene a su derecha. Sin calle a menos de 25 m, rumbo 0. */
function rumboSenal(p: Punto, calles: Calle[]): number {
 const c = calleCercana(p, calles);
 if (!c) return 0;
 let t = c.t;
 if (c.calle.sentido === 'doble') {
  const derecha: Punto = [-t[1], t[0]];
  if ((p[0] - c.proy[0]) * derecha[0] + (p[1] - c.proy[1]) * derecha[1] <= 0) t = [-t[0], -t[1]];
 }
 return angulo(-t[0], -t[1]);
}

export function senalesEnPostes(crudas: SenalCruda[], calles: Calle[], a: AlLocal, limite: Punto[]): Senal[] {
 const postes = new Map<string, Senal>();
 for (const s of crudas) {
  if (!s.vigente) continue;
  const k = clave(s.utm);
  let poste = postes.get(k);
  if (!poste) {
   const p = a(s.utm);
   if (!dentro(p, limite)) continue;
   poste = { id: `senal:${k}`, tipo: 'senal', p, rumbo: rumboSenal(p, calles), placas: [], posicion: 'real' };
   postes.set(k, poste);
  }
  poste.placas.push({ codigo: s.codigo, descripcion: s.descripcion, alta: s.alta });
 }
 return [...postes.values()].sort(porId);
}

const FACHADA = 0.8;

function deFachada(p: Punto, edificios: Edificio[]): boolean {
 for (const e of edificios) {
  if (dentro(p, e.planta)) return true;
  for (let i = 0; i + 1 < e.planta.length; i++) if (distanciaASegmento(p, e.planta[i], e.planta[i + 1]) < FACHADA) return true;
 }
 return false;
}

/** Farolas con poste propio: se descartan las de fachada (a menos de 0,8 m de un edificio o dentro de él). */
export function farolasEnColumna(crudas: FarolaCruda[], edificios: Edificio[], a: AlLocal, limite: Punto[]): Farola[] {
 const lista = new Map<string, Farola>();
 for (const f of crudas) {
  const k = clave(f.utm);
  if (lista.has(k)) continue;
  const p = a(f.utm);
  if (!dentro(p, limite) || deFachada(p, edificios)) continue;
  lista.set(k, { id: `farola:${k}`, tipo: 'farola', p, modelo: f.modelo, luz: f.luz, posicion: 'real' });
 }
 return [...lista.values()].sort(porId);
}
