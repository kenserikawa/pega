// El calabozo: online, a la tercera detención del día no se vuelve a la calle hasta el día siguiente. El día es el de Madrid para todos,
// también para quien juega desde fuera: a medianoche se abre a la vez. Va en su propia clave (estrato.v2:<ruta>:calabozo). Cuentas puras.
// En local se ficha igual a la tercera, con su expediente, pero te sueltan: se sigue jugando. Esa cuenta va aparte (…:calabozo-local),
// y ni lo de local cuenta online ni el calabozo de online cierra el local.
// No tiene que ver con `castigado` (sedes.ts), que es quedarse sin latas.
import { AJUSTES } from './ajustes.ts';
import { textos } from './idioma.ts';

/** `dia`: el de Madrid al que se refiere («AAAA-MM-DD»). `hasta`: la hora (ms) a la que se abre; null, no se está dentro. */
export type Calabozo = { version: 1; dia: string; detenciones: number; hasta: number | null };
/** Lo que dice la base de la cuenta. */
export type CalabozoDeCuenta = { dia: string | null; detenciones: number; hasta: number | null };

const HORA = 3_600_000;
const FECHA = new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit' });

export function diaDeMadrid(ms: number): string {
 const p = Object.fromEntries(FECHA.formatToParts(ms).map(x => [x.type, x.value]));
 return `${p.year}-${p.month}-${p.day}`;
}
/** La primera medianoche de Madrid después de `ms`. */
export function medianocheDeMadrid(ms: number): number {
 const [a, m, d] = diaDeMadrid(ms).split('-').map(Number), enUtc = Date.UTC(a, m - 1, d + 1);
 // Madrid va dos horas por delante en verano y una en invierno: con dos de más aún sería el día de antes.
 return diaDeMadrid(enUtc - 2 * HORA) === new Date(enUtc).toISOString().slice(0, 10) ? enUtc - 2 * HORA : enUtc - HORA;
}

/** El mismo, o uno a cero si es de otro día. */
export function deHoy(c: Calabozo, ahora: number): Calabozo {
 const dia = diaDeMadrid(ahora);
 return c.dia === dia ? c : { version: 1, dia, detenciones: 0, hasta: null };
}
export const enCalabozo = (c: Calabozo, ahora: number): boolean => c.hasta !== null && ahora < c.hasta;

/** Una detención más. `tope`: con cuántas se va al calabozo. */
export function detener(c: Calabozo, ahora: number, tope = AJUSTES.calabozo.detenciones): Calabozo {
 const hoy = deHoy(c, ahora), detenciones = hoy.detenciones + 1;
 return { ...hoy, detenciones, hasta: detenciones >= tope ? medianocheDeMadrid(ahora) : hoy.hasta };
}

/** En local: una detención más, sin calabozo. Tras la que ficha (la del `tope`), la cuenta vuelve a empezar. */
export function detenerEnLocal(c: Calabozo, ahora: number, tope = AJUSTES.calabozo.detenciones): Calabozo {
 const hoy = deHoy(c, ahora);
 return { ...hoy, detenciones: (hoy.detenciones >= tope ? 0 : hoy.detenciones) + 1, hasta: null };
}
/** En local: si con esta detención se ficha. */
export const fichado = (c: Calabozo, tope = AJUSTES.calabozo.detenciones): boolean => c.detenciones >= tope;

/** Lo de aquí con lo de la cuenta: el calabozo es uno, y vale el que acabe más tarde. */
export function juntar(c: Calabozo, cuenta: CalabozoDeCuenta, ahora: number): Calabozo {
 const hoy = deHoy(c, ahora), suyas = cuenta.dia === hoy.dia ? cuenta.detenciones : 0, suyo = cuenta.hasta !== null && cuenta.hasta > ahora ? Math.min(cuenta.hasta, medianocheDeMadrid(ahora)) : null;
 const detenciones = Math.max(hoy.detenciones, suyas), hasta = suyo === null ? hoy.hasta : Math.max(hoy.hasta ?? 0, suyo);
 return detenciones === hoy.detenciones && hasta === hoy.hasta ? hoy : { ...hoy, detenciones, hasta };
}

/** Lo guardado; a cero si no hay nada, no se entiende o es de otro día. */
export function leerCalabozo(a: Pick<Storage, 'getItem'> | null, clave: string, ahora: number): Calabozo {
 const cero = deHoy({ version: 1, dia: '', detenciones: 0, hasta: null }, ahora);
 try {
  const x = JSON.parse(a?.getItem(clave) ?? 'null') as Partial<Calabozo> | null;
  if (!x || x.version !== 1 || x.dia !== cero.dia || !Number.isSafeInteger(x.detenciones) || x.detenciones! < 0 || (x.hasta !== null && !Number.isSafeInteger(x.hasta))) return cero;
  return { version: 1, dia: x.dia, detenciones: x.detenciones!, hasta: x.hasta === null ? null : Math.min(x.hasta!, medianocheDeMadrid(ahora)) };
 } catch { return cero; }
}
/** false si no se ha podido guardar: sigue en memoria. */
export function guardarCalabozo(a: Pick<Storage, 'setItem'> | null, clave: string, c: Calabozo): boolean {
 try { if (!a) return false; a.setItem(clave, JSON.stringify(c)); return true; } catch { return false; }
}

/** «00:00»; si aquí es otra hora, se dice que es la de Madrid. */
export const horaDeSalida = (hasta: number): string => textos().tapa.medianoche(new Date(hasta).getHours() !== 0);
