// Las piezas a medias de la calle compartida, mientras no se pintan: cuánto llevan después de lo que otros les han puesto encima, y cuáles ya
// no están. Solo se sabe de las de alrededor: de las demás vale lo último que se vio.
import type { Pieza } from '../graffiti.ts';
import { trasTrazo } from '../intento.ts';
import type { Pendiente } from '../pendientes.ts';
import { huella, loQueSeVe, recortado, suyas } from '../pisado.ts';
import type { Compartido } from './compartido.ts';

const DIA_MS = 86_400_000;

export class Repaso {
 private vistas = new Set<string>();
 private huellas = new Map<string, string>();

 /** `valores`: las que han cambiado. `faltan`: las que ya no están en la pared. Mide como mucho una cada vez: se llama a menudo y no puede dar tirones. */
 pasar(lista: Pendiente[], red: Pick<Compartido, 'piezas' | 'sabeDe' | 'reconocer'>, donde: (p: Pieza) => [number, number], ahora: number): { valores: { id: string; valor: number }[]; faltan: string[] } {
  const valores: { id: string; valor: number }[] = [], faltan: string[] = [], piezas = lista.length ? red.piezas() : [];
  for (const p of lista) {
   const v = loQueSeVe(p, piezas, donde);
   if (!v) {
    // Recién empezada en otro aparato puede no haber llegado todavía al servidor: solo falta si aquí se ha visto, o si ya hace mucho.
    if (red.sabeDe(p.id) && (this.vistas.has(p.id) || ahora - (p.pintada ?? 0) > DIA_MS)) faltan.push(p.id);
    continue;
   }
   this.vistas.add(p.id);
   const h = huella(v);
   if (this.huellas.get(p.id) === h) continue;
   this.huellas.set(p.id, h);
   const mios = new Set(p.mios);
   for (const id of suyas(p)) red.reconocer(id, t => mios.has(recortado(t)));
   const { valor } = trasTrazo(p.boceto, v.visto, v.mio, false);
   if (valor !== p.valor) valores.push({ id: p.id, valor });
   break;
  }
  return { valores, faltan };
 }
}
