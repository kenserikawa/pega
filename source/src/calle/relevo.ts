// Un policía que deja a uno para ir a por otro sale un momento en los dos recorridos, o en ninguno, y no justo en el mismo sitio:
// aquí se hace que se vea a uno solo que cambia de dirección. Cuentas puras, sin escena.
import type { Punto } from '../../datos/lib/tipos.ts';
import type { Hace } from '../comun/policia.ts';
import { AJUSTES } from './ajustes.ts';
import type { PistaVista, Visto } from './red/reproductor.ts';

type Pista = PistaVista<Hace>;
const { puente: PUENTE, ajuste: AJUSTE } = AJUSTES.cebo;
const HUECO = 2, PARA = 2; // s que se le espera entre un recorrido y otro: a quien se lo lleva, si no va deprisa, se le ve segundo y medio más por detrás; m del otro jugador a los que se para el cedido
const { velocidad: CORRE, reaccion: ARRANCA } = AJUSTES.policia;
const corto = (g: number) => Math.atan2(Math.sin(g), Math.cos(g));

/** `duenos`: a quiénes ha perseguido, el último el de ahora. `aparte`: lo que se le dibuja lejos de donde dice su recorrido, que se quita en `queda` segundos. `falta`: los que lleva sin salir. */
type Seguido = { duenos: number[]; en: Pista; aparte: { x: number; y: number; z: number; rumbo: number }; queda: number; falta: number };

export class Relevo {
 private seguidos = new Map<number, Seguido>();
 /** Los que he cedido y aún no se ven en el recorrido de quien los tiene. */
 private cedidos = new Map<number, { quien: number; en: Pista; t: number }>();

 /** Acabo de darle a `quien` el policía `poli`, que está en `en`. */
 cedido(quien: number, poli: number, en: Pista): void { this.cedidos.set(poli, { quien, en: { ...en, id: poli }, t: 0 }); }

 /** Los mismos `vistos`, con cada policía una sola vez. `mios`: los que me persiguen a mí. `pisable`: si se puede ir por ahí. */
 unir(vistos: readonly Visto[], mios: readonly number[], dt: number, pisable: (p: Punto) => boolean): Visto[] {
  const salen = new Map<number, Map<number, Pista>>(), cambian = new Set<number>(), pone = new Map<number, Map<number, Pista>>();
  for (const { quien, policia } of vistos) for (const p of policia?.polis ?? []) (salen.get(p.id) ?? salen.set(p.id, new Map()).get(p.id)!).set(quien, p);
  const poner = (quien: number, p: Pista) => { (pone.get(quien) ?? pone.set(quien, new Map()).get(quien)!).set(p.id, p); cambian.add(p.id); };

  for (const id of mios) { this.seguidos.delete(id); this.cedidos.delete(id); if (salen.delete(id)) cambian.add(id); }
  for (const [id, x] of this.cedidos) {
   const meta = vistos.find(v => v.quien === x.quien);
   if (!meta || (x.t += dt) > PUENTE) { this.cedidos.delete(id); continue; }
   if (salen.get(id)?.has(x.quien)) {
    // Ya sale en el suyo: desde donde se le ha llevado hasta donde diga.
    this.seguidos.set(id, { duenos: [-1], en: x.en, aparte: { x: 0, y: 0, z: 0, rumbo: 0 }, queda: 0, falta: 0 });
    this.cedidos.delete(id);
    continue;
   }
   salen.delete(id);
   const dx = meta.x - x.en.x, dz = meta.z - x.en.z, d = Math.hypot(dx, dz), k = Math.min(CORRE * dt, d - PARA) / (d || 1), q: Punto = [x.en.x + dx * k, x.en.z + dz * k], anda = x.t > ARRANCA && d > PARA && pisable(q); // en su pantalla también tarda en arrancar
   x.en = { ...x.en, ...(anda && { x: q[0], z: q[1] }), rumbo: Math.atan2(dx, dz), gesto: 'corre', velocidad: anda ? CORRE : 0 };
   poner(x.quien, x.en);
  }

  for (const [id, en] of salen) {
   let s = this.seguidos.get(id);
   if (!s) this.seguidos.set(id, s = { duenos: [], en: [...en.values()].at(-1)!, aparte: { x: 0, y: 0, z: 0, rumbo: 0 }, queda: 0, falta: 0 });
   for (const quien of en.keys()) if (!s.duenos.includes(quien)) {
    const p = en.get(quien)!;
    if (s.duenos.length) { s.aparte = { x: s.en.x - p.x, y: s.en.y - p.y, z: s.en.z - p.z, rumbo: corto(s.en.rumbo - p.rumbo) }; s.queda = AJUSTE; }
    s.duenos.push(quien);
   }
   const quien = [...s.duenos].reverse().find(q => en.has(q))!, p = en.get(quien)!;
   s.falta = 0;
   s.queda = Math.max(0, s.queda - dt);
   const k = s.queda > 1e-9 ? s.queda / AJUSTE : 0, a = s.aparte;
   s.en = k ? { ...p, x: p.x + a.x * k, y: p.y + a.y * k, z: p.z + a.z * k, rumbo: p.rumbo + a.rumbo * k } : p;
   if (k || en.size > 1) poner(quien, s.en);
  }
  for (const [id, s] of this.seguidos) {
   if (salen.has(id)) continue;
   const quien = s.duenos[s.duenos.length - 1], x = vistos.find(v => v.quien === quien)?.policia;
   // Puede que otro se lo esté llevando: solo si a este le queda alguno.
   if (x?.fase === 'persecucion' && x.polis.length && (s.falta += dt) <= HUECO) poner(quien, s.en = { ...s.en, velocidad: 0 });
   else this.seguidos.delete(id);
  }

  if (!cambian.size) return vistos as Visto[];
  return vistos.map(v => {
   const suyos = pone.get(v.quien);
   if (!suyos && !v.policia?.polis.some(p => cambian.has(p.id))) return v;
   const polis = [...(v.policia?.polis.filter(p => !cambian.has(p.id)) ?? []), ...(suyos?.values() ?? [])], vehiculos = v.policia?.vehiculos ?? [];
   return { ...v, policia: polis.length || vehiculos.length ? { ...(v.policia ?? { fase: 'persecucion', secreta: false }), polis, vehiculos } : undefined };
  });
 }

 vaciar(): void { this.seguidos.clear(); this.cedidos.clear(); }
}
