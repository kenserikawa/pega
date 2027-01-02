// Lo que dice el cartel al salir de la comisaría o del hospital.
import { AJUSTES } from './ajustes.ts';
import type { Causa } from './escena.ts';
import { textos } from './idioma.ts';
import type { TipoSede } from './sedes.ts';

/** `latas` y `racha`, lo que has perdido: lo que esté a 0 no se dice. `detenciones`: las de hoy; si la próxima es la del calabozo y te acaban de coger, va el `aviso`. `local`: no hay calabozo, te fichan y te sueltan. */
export function lineasSalida({ tipo, latas, racha, record, causa, detenciones, local = false }: { tipo: TipoSede; latas: number; racha: number; record: number; causa?: Causa; detenciones?: number; local?: boolean }): { titulo: string; aviso?: string; lineas: string[] } {
 const hospital = tipo === 'hospital', tope = AJUSTES.calabozo.detenciones, { salida: S } = textos();
 return {
  titulo: S.titulo[tipo],
  ...(causa === 'policia' && detenciones === tope - 1 && { aviso: local ? S.teFichan : S.hastaManana }),
  lineas: [
   ...(latas > 0 ? [hospital ? S.perdidas(latas) : S.requisadas(latas)] : []),
   ...(racha > 0 ? [S.racha(racha)] : []),
   ...(record > 0 ? [S.record(record)] : []),
   ...(hospital ? [S.cojeas(AJUSTES.sedes.cojera)] : []),
   ...(detenciones === undefined ? [] : [S.detenciones(detenciones, tope)]),
   S.sigueAhi,
  ],
 };
}
