// Lo que dice el cartel al salir de la comisaría o del hospital.
import { AJUSTES } from './ajustes.ts';
import type { Causa } from './escena.ts';
import type { TipoSede } from './sedes.ts';

const n = (x: number, uno: string, varios: string) => `${x} ${x === 1 ? uno : varios}`;

/** `latas` y `racha`, lo que has perdido: lo que esté a 0 no se dice. `detenciones`: las de hoy; si la próxima es la del calabozo y te acaban de coger, va el `aviso`. `local`: no hay calabozo, te fichan y te sueltan. */
export function lineasSalida({ tipo, latas, racha, record, causa, detenciones, local = false }: { tipo: TipoSede; latas: number; racha: number; record: number; causa?: Causa; detenciones?: number; local?: boolean }): { titulo: string; aviso?: string; lineas: string[] } {
 const hospital = tipo === 'hospital', tope = AJUSTES.calabozo.detenciones;
 return {
  titulo: hospital ? 'HOSPITAL' : 'COMISARÍA',
  ...(causa === 'policia' && detenciones === tope - 1 && { aviso: local ? 'Te queda 1: otra y te fichan' : 'Te queda 1: otra y hasta mañana' }),
  lineas: [
   ...(latas > 0 ? [`${hospital ? 'Has perdido' : 'Te han requisado'} ${n(latas, 'lata', 'latas')}`] : []),
   ...(racha > 0 ? [`Racha perdida: ${n(racha, 'pieza', 'piezas')}`] : []),
   ...(record > 0 ? [`Récord: ${record}`] : []),
   ...(hospital ? [`Cojeas ${AJUSTES.sedes.cojera} s`] : []),
   ...(detenciones === undefined ? [] : [`Detenciones: ${detenciones} de ${tope} hoy`]),
   'Lo pintado sigue ahí.',
  ],
 };
}
