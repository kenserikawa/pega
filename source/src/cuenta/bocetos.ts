// El cuaderno y las piezas a medias del online, en la cuenta (supabase/migrations/0002_bocetos.sql). null: no se ha podido.
import type { Hoja } from '../calle/cuaderno.ts';
import { leerPendiente, type Pendiente } from '../calle/pendientes.ts';
import { type Base, llamar } from './base.ts';

export class BocetosDeCuenta {
 private b: Base;
 constructor(b: Base) { this.b = b; }

 /** Junta esas hojas con las de la cuenta y devuelve cómo quedan; sin ninguna, solo las lee. */
 async cuaderno(hojas: Hoja[]): Promise<unknown[] | null> { const x = await this.rpc('cuaderno_guardar', { nuevas: hojas }); return Array.isArray(x) ? x : null; }

 async intentos(): Promise<{ abiertas: Pendiente[]; cerradas: string[] } | null> {
  const r = await llamar(this.b, 'GET', 'intentos?select=id,datos,cerrada&order=cerrada.desc.nullsfirst&limit=1000'), x = r?.ok ? await r.json().catch(() => null) : null;
  if (!Array.isArray(x)) return null;
  const filas = x as { id?: unknown; datos?: unknown; cerrada?: unknown }[];
  return {
   abiertas: filas.flatMap(f => { const p = f.cerrada === null ? leerPendiente(f.datos) : null; return p && p.id === f.id ? [p] : []; }),
   cerradas: filas.flatMap(f => (f.cerrada !== null && typeof f.id === 'string' ? [f.id] : [])),
  };
 }

 /** `lleno`: la cuenta ya tiene todas las que puede. */
 async guardar(p: Pendiente): Promise<'abierta' | 'cerrada' | 'lleno' | null> {
  const x = await this.rpc('intento_guardar', { cual: p.id, que: JSON.stringify(p), cuando: Math.round(p.pintada ?? 0) });
  return x === 'abierta' || x === 'cerrada' || x === 'lleno' ? x : null;
 }

 /** true si la ha cerrado esta llamada; false si ya lo estaba. */
 async cerrar(id: string): Promise<boolean | null> { const x = await this.rpc('intento_cerrar', { cual: id }); return typeof x === 'boolean' ? x : null; }

 private async rpc(f: string, cuerpo: unknown): Promise<unknown> { const r = await llamar(this.b, 'POST', 'rpc/' + f, cuerpo); return r?.ok ? r.json().catch(() => null) : null; }
}
