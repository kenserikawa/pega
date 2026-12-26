// Lectura de los CSV del Ayuntamiento de Madrid (CC BY 4.0): señalización vertical y unidades luminosas.
import { parseCsv } from '../../src/crossings.ts';
import type { Utm } from './tipos.ts';

export type SenalCruda = { utm: Utm; alta: string; vigente: boolean; codigo: string; descripcion: string };
export type FarolaCruda = { utm: Utm; modelo: string; luz: string };

/** El CSV de señales viene en ISO-8859-1. */
export function leerLatin1(bytes: Uint8Array): string {
 return new TextDecoder('latin1').decode(bytes);
}

/** 'dd/mm/aa hh:mm' → 'AAAA-MM-DD' (aa < 50 es 20aa; si no, 19aa). */
export function fecha(ddmmaa: string): string {
 const m = /^(\d{2})\/(\d{2})\/(\d{2})/.exec(ddmmaa.trim());
 if (!m) throw new Error(`Fecha no reconocida: «${ddmmaa}»`);
 const aa = Number(m[3]);
 return `${aa < 50 ? 2000 + aa : 1900 + aa}-${m[2]}-${m[1]}`;
}

function columnas(cabecera: string[], nombres: string[]): number[] {
 const limpia = cabecera.map(h => h.split(',')[0].trim());
 return nombres.map(n => {
  const i = limpia.indexOf(n);
  if (i < 0) throw new Error(`Falta la columna «${n}» en el CSV.`);
  return i;
 });
}

const numero = (s: string | undefined) => Number((s ?? '').trim().replace(',', '.'));

export function parseSenales(texto: string): SenalCruda[] {
 const [cabecera, ...filas] = parseCsv(texto.replace(/^\uFEFF/, ''));
 if (!cabecera) return [];
 const [x, y, alta, baja, tipo, codigo, desc] = columnas(cabecera, ['Gis_X', 'Gis_Y', 'Fecha de Alta', 'Fecha de Baja', 'Tipo de Señalización', 'Código', 'Descripción']);
 const lista: SenalCruda[] = [];
 for (const f of filas) {
  const e = numero(f[x]), n = numero(f[y]);
  // Los «Carteles de Orientación» no traen código ni descripción: se describen por su tipo.
  const cod = (f[codigo] ?? '').trim(), descripcion = (f[desc] ?? '').trim() || (f[tipo] ?? '').trim();
  if (!Number.isFinite(e) || !Number.isFinite(n) || (!cod && !descripcion)) continue;
  lista.push({ utm: [e, n], alta: fecha(f[alta]), vigente: (f[baja] ?? '').trim().startsWith('31/12/99'), codigo: cod, descripcion });
 }
 return lista;
}

export function parseFarolas(texto: string): FarolaCruda[] {
 const [cabecera, ...filas] = parseCsv(texto.replace(/^\uFEFF/, ''));
 if (!cabecera) return [];
 const [x, y, modelo, luz] = columnas(cabecera, ['X_UTM', 'Y_UTM', 'tipo_bloqu', 'TIPOL']);
 const lista: FarolaCruda[] = [];
 for (const f of filas) {
  const e = numero(f[x]), n = numero(f[y]);
  if (!f[x]?.trim() || !f[y]?.trim() || !Number.isFinite(e) || !Number.isFinite(n)) continue;
  lista.push({ utm: [e, n], modelo: (f[modelo] ?? '').trim(), luz: (f[luz] ?? '').trim() });
 }
 return lista;
}
