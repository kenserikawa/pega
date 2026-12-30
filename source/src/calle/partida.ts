// Dónde y cómo estabas al recargar o cerrar la web: se sigue en el mismo sitio o, si te perseguían o ya te habían cogido, en la comisaría o
// en el hospital. En el almacén de la pestaña y, para cuando se cierra, también en el del navegador.
import type { Punto } from '../../datos/lib/tipos.ts';
import { AJUSTES } from './ajustes.ts';
import { esObjeto } from './guardado.ts';
import type { TipoSede } from './sedes.ts';

/** `cogido`: te perseguían; a dónde vas, a suertes. `llamando`: donde pintabas, si alguien estaba avisando. `cojera`: s que quedan. */
export type Situacion = {
 p: Punto; rumbo: number; abajo: boolean; estado: 'libre' | 'cogido' | TipoSede;
 latas: number; castigado: boolean; cojera: number; stamina: number; llamando: Punto | null;
};
/** `t`: la hora (ms) en que se guardó. `cruce`: el del enlace con el que se jugaba. */
export type Partida = Situacion & { t: number; cruce: number | null };

const VIVA_MS = 3000; // guardada hace menos: puede ser de otra pestaña que sigue jugando
const CERCA = 5000;   // m: más lejos no hay barrio

const entre = (x: unknown, a: number, b: number): x is number => typeof x === 'number' && Number.isFinite(x) && x >= a && x <= b;
const punto = (x: unknown): Punto | null => (Array.isArray(x) && x.length === 2 && x.every(v => entre(v, -CERCA, CERCA)) ? [x[0], x[1]] : null);

function validar(texto: string | null): Partida | null {
 let x: unknown;
 try { x = JSON.parse(texto ?? 'null'); } catch { return null; }
 if (!esObjeto(x) || x.version !== 1) return null;
 const p = punto(x.p), estado = (['libre', 'cogido', 'comisaria', 'hospital'] as const).find(e => e === x.estado);
 if (!p || !estado || !entre(x.rumbo, -1e6, 1e6) || !entre(x.t, 0, 1e16)) return null;
 return {
  p, estado, rumbo: x.rumbo, t: x.t, abajo: x.abajo === true, castigado: x.castigado === true, cruce: entre(x.cruce, -1e15, 1e15) ? x.cruce : null,
  latas: entre(x.latas, 0, AJUSTES.latas.caben) ? Math.floor(x.latas) : 0, cojera: entre(x.cojera, 0, 60) ? x.cojera : 0, stamina: entre(x.stamina, 0, 1) ? x.stamina : 1, llamando: punto(x.llamando),
 };
}
const de = (a: Storage | null, clave: string): Partida | null => { try { return validar(a?.getItem(clave) ?? null); } catch { return null; } };

/** La de esta pestaña; si es nueva, la última de cualquiera: sin castigo si otra pestaña la está jugando ahora mismo. */
export function leerPartida(pestana: Storage | null, navegador: Storage | null, clave: string, ahora = Date.now()): Partida | null {
 const mia = de(pestana, clave);
 if (mia) return mia;
 const x = de(navegador, clave);
 return x && ahora - x.t < VIVA_MS ? { ...x, estado: 'libre', llamando: null } : x;
}

export function guardarPartida(pestana: Storage | null, navegador: Storage | null, clave: string, x: Situacion, cruce: number | null, ahora = Date.now()): void {
 const texto = JSON.stringify({ version: 1, ...x, t: ahora, cruce });
 for (const a of [pestana, navegador]) try { a?.setItem(clave, texto); } catch { /* sin sitio: al recargar se empieza como antes */ }
}
