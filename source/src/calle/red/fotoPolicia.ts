// De la patrulla propia, lo que se cuenta a los demás: quién hay en la calle, dónde y qué hace.
import type { Punto } from '../../../datos/lib/tipos.ts';
import type { Fase, Hace, Ocupa } from '../../comun/policia.ts';
import type { EstadoPatrulla } from '../patrulla.ts';
import type { Agente } from '../persecucion.ts';

/** Alguien o algo en un momento. */
export type Quieta<N extends string> = { id: number; x: number; y: number; z: number; rumbo: number; gesto: N };
export type Foto = { fase: Fase; secreta: boolean; polis: Quieta<Hace>[]; vehiculos: (Quieta<Ocupa> & { clase: 'coche' | 'moto' })[] };

function hace(a: Agente, detenido: boolean): Hace {
 if (a.tirado) return a.levanta === undefined ? 'tirado' : 'levanta';
 if (a.aturdido) return 'aturdido';
 if (a.trepa !== undefined || a.sube?.e.tipo === 'vertical') return 'trepa';
 if (a.sube) return 'corre'; // en zigzag, por los peldaños
 if (a.moto?.montada) return 'moto';
 if (a.golpe > 0 || (detenido && a.porra > 0.5)) return 'golpea';
 return a.porra > 0.5 ? 'porra' : 'corre';
}

/** null si no hay nadie. `alto`: la altura del suelo en un punto. */
export function fotoPolicia(e: EstadoPatrulla, alto: (p: Punto) => number): Foto | null {
 // Los demás no ven el helicóptero: el que baja de él aparece al pisar el tejado.
 const pisan = e.agentes.filter(a => a.cabo === undefined);
 if (!e.coche && !e.motos && !pisan.length) return null;
 const en = (x: { p: Punto; rumbo: number }) => ({ x: x.p[0], y: alto(x.p), z: x.p[1], rumbo: x.rumbo });
 const polis: Foto['polis'] = pisan.flatMap(a => (a.poli === undefined ? [] : [{ ...en(a), y: a.y, id: a.poli, gesto: hace(a, e.fase === 'detenido') }]));
 // De camino y al irse no hay agentes: van los dos encima de sus motos.
 if (!e.agentes.length) for (const [k, m] of (e.motos ?? []).entries()) if (e.polis[k] !== undefined) polis.push({ ...en(m), id: e.polis[k], gesto: 'moto' });
 const vehiculos: Foto['vehiculos'] = e.motos ? e.motos.map((m, id) => ({ ...en(m), id, clase: 'moto', gesto: m.sola ? 'sin' : 'con' }))
  : e.coche ? [{ ...en(e.coche), id: 0, clase: 'coche', gesto: e.agentes.length ? 'sin' : 'con' }] : [];
 return { fase: e.fase === 'calma' ? 'vuelta' : e.fase, secreta: e.secreta, polis, vehiculos };
}
