// Muchas pegatinas inventadas, para medir lo que cuestan (?pegatinas=2000). No se guardan.
import type { Pegable, Punto } from '../../datos/lib/tipos.ts';
import { GIRO_PEGATINA, type Pegatina } from './guardado.ts';
import { encajar, superficies, V_MAX, V_MIN } from './superficies.ts';

const FIRMAS = 20, RADIO = 60; // m
/** De 0 a 1, repartido por igual y siempre lo mismo: así dos medidas en el mismo sitio dibujan lo mismo. */
const azar = (n: number) => { const x = Math.sin(n * 12.9898) * 43758.5453; return x - Math.floor(x); };

/** Un número y una flecha, para ver si alguna sale del revés. */
const firma = (n: number) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128"><g fill="none" stroke="hsl(${n * 360 / FIRMAS} 80% 40%)" stroke-width="10"><path d="M16 104H108M86 84l22 20-22 20"/></g><text x="64" y="72" font-family="sans-serif" font-size="68" font-weight="bold" text-anchor="middle" fill="hsl(${n * 360 / FIRMAS} 80% 30%)">R${n}</text></svg>`)}`;

/** `cuantas` pegatinas con FIRMAS firmas, a partes iguales entre los objetos a menos de RADIO de `desde`. */
export function pegatinasDePrueba(pegables: Pegable[], desde: Punto, cuantas: number): { pegatinas: Pegatina[]; firmas: Record<string, string> } {
 const firmas = Object.fromEntries(Array.from({ length: FIRMAS }, (_, n) => [`fprueba${n}`, firma(n)])), pegatinas: Pegatina[] = [];
 const cerca = pegables.filter(o => Math.hypot(o.p[0] - desde[0], o.p[1] - desde[1]) < RADIO).map(o => ({ id: o.id, caras: superficies(o) }));
 // Las que no caben donde les toca se saltan: el tope de vueltas es por si en ningún objeto cabe ninguna.
 for (let i = 0; cerca.length && pegatinas.length < cuantas && i < cuantas * 10; i++) {
  const { id, caras } = cerca[i % cerca.length], s = caras[Math.floor(azar(i + 0.1) * caras.length)];
  if (!s) continue;
  const giro = (azar(i + 0.2) * 2 - 1) * GIRO_PEGATINA, a = azar(i + 0.3), b = azar(i + 0.4);
  const sitio = s.tipo === 'cilindro' ? encajar(s, (a * 2 - 1) * Math.PI, V_MIN + b * (V_MAX - V_MIN), giro) : encajar(s, a - 0.5, b - 0.5, giro);
  if (sitio) pegatinas.push({ id: `sprueba${i}`, firma: `fprueba${i % FIRMAS}`, objeto: id, parte: s.parte, cara: s.cara, u: sitio.u, v: sitio.v, giro, fecha: '2026-12-28T00:00:00.000Z' });
 }
 return { pegatinas, firmas };
}
