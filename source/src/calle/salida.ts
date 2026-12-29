// Lo que dice el cartel al salir de la comisaría o del hospital.
import { AJUSTES } from './ajustes.ts';
import type { TipoSede } from './sedes.ts';

const n = (x: number, uno: string, varios: string) => `${x} ${x === 1 ? uno : varios}`;

/** `latas` y `racha`, lo que has perdido: lo que esté a 0 no se dice. */
export function lineasSalida({ tipo, latas, racha, record }: { tipo: TipoSede; latas: number; racha: number; record: number }): { titulo: string; lineas: string[] } {
 const hospital = tipo === 'hospital';
 return {
  titulo: hospital ? 'HOSPITAL' : 'COMISARÍA',
  lineas: [
   ...(latas > 0 ? [`${hospital ? 'Has perdido' : 'Te han requisado'} ${n(latas, 'lata', 'latas')}`] : []),
   ...(racha > 0 ? [`Racha perdida: ${n(racha, 'pieza', 'piezas')}`] : []),
   ...(record > 0 ? [`Récord: ${record}`] : []),
   ...(hospital ? [`Cojeas ${AJUSTES.sedes.cojera} s`] : []),
   'Lo pintado sigue ahí.',
  ],
 };
}
