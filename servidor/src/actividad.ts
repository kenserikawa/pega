// Lo que se apunta de cada día para el panel de quien lleva el juego: una fila por día, que solo se escribe cuando cambia algo.
// El día y la hora son los de Madrid, no los del cupo de Cloudflare (UTC).

/** `gente`: el principio del autor de cada cuenta que ha entrado; pasado un tiempo, solo cuántas. `pico`: cuentas a la vez. `minutos`: jugados en cada hora del día, entre todos. */
export type Dia = { gente: string[] | number; pico: number; minutos: number[]; graffitis: number; posters: number; pegatinas: number; piezas: number };
/** Lo que se cuenta al pintar. */
export type Nuevas = Pick<Dia, 'graffitis' | 'posters' | 'pegatinas' | 'piezas'>;

const HORA = 3_600_000, MINUTO = 60_000;
/** Más no es un rato: es una conexión que se quedó colgada. */
const MAX_RATO = 24 * HORA;
const FECHA = new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Madrid', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit' });

export const diaVacio = (): Dia => ({ gente: [], pico: 0, minutos: Array(24).fill(0), graffitis: 0, posters: 0, pegatinas: 0, piezas: 0 });
export const nadaNuevo = (): Nuevas => ({ graffitis: 0, posters: 0, pegatinas: 0, piezas: 0 });

export function momento(ms: number): { dia: string; hora: number } {
 const p = Object.fromEntries(FECHA.formatToParts(ms).map(x => [x.type, x.value]));
 return { dia: `${p.year}-${p.month}-${p.day}`, hora: Number(p.hour) };
}

/** Los minutos de un rato, por día y hora. Las horas empiezan a la vez en Madrid y en UTC. */
export function rato(desde: number, hasta: number): Map<string, number[]> {
 const dias = new Map<string, number[]>();
 for (let t = Math.max(desde, hasta - MAX_RATO); t < hasta;) {
  const fin = Math.min(hasta, (Math.floor(t / HORA) + 1) * HORA), { dia, hora } = momento(t);
  let m = dias.get(dia);
  if (!m) dias.set(dia, m = Array(24).fill(0) as number[]);
  m[hora] += (fin - t) / MINUTO;
  t = fin;
 }
 return dias;
}

export function sumarRato(d: Dia, minutos: number[]): void {
 d.minutos = d.minutos.map((m, i) => Math.round((m + minutos[i]) * 100) / 100);
}
export function sumarNuevas(d: Dia, n: Nuevas): void {
 for (const k of Object.keys(n) as (keyof Nuevas)[]) d[k] += n[k];
}
