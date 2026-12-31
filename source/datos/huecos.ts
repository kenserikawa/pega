// Genera src/calle/huecosMalasana.ts: los patios sin salida del barrio, con las tapas que los cierran, y las escaleras de mano que hagan falta.
// Uso: npm --prefix source run datos:huecos (al cambiar los edificios, las vallas, las escaleras de incendios o los aleros, o datos/huecos.json)
// La regla: de donde puedes acabar, puedes volver a la calle. El detector está en datos/lib/huecos.ts; las excepciones, marcadas a mano en el mapa (?huecos=1), en datos/huecos.json.
import { readFile, writeFile } from 'node:fs/promises';
import { expandirZona } from './lib/compacto.ts';
import { type Excepcion, type Informe, montarHuecos, type Montado } from './lib/montarHuecos.ts';
import type { Punto, Zona } from './lib/tipos.ts';
import { RECINTOS, VALLAS } from '../src/calle/recintosMalasana.ts';
import { MUROS } from '../src/calle/soportes.ts';

const de = (f: string) => new URL(f, import.meta.url);
/** Una calle de verdad, de donde sale el relleno: Amaniel, la misma de datos/recintos.ts. */
export const CALLE: Punto = [-63, 85];

/** Lo que se escribe en el módulo, tal cual. */
export const escribir = ({ huecos, manos, sinVuelta, excepciones, informe }: Montado): string => `// Generado por datos/huecos.ts: no se edita a mano.
import type { Excepcion, Hueco, Mano } from './huecos.ts';

/** Los patios sin salida, de mayor a menor. Los que no llevan \`deja\` se tapan al montar el mundo. */
export const HUECOS: Hueco[] = [
${huecos.map(h => ` ${JSON.stringify(h).replace(/"(\w+)":/g, '$1:')},`).join('\n')}
];
/** Las escaleras de mano entre tejados: una por cada tejado alcanzable del que no se volvía. */
export const MANOS: Mano[] = ${JSON.stringify(manos).replace(/"(\w+)":/g, '$1:')};
/** Los tejados a los que se llega y de los que no se volvía sin esas escaleras de mano: su edificio y su altura en metros. */
export const SIN_VUELTA: { id: string; alto: number }[] = ${JSON.stringify(sinVuelta).replace(/"(\w+)":/g, '$1:')};
/** Las excepciones de datos/huecos.json con las que se generó: el mapa de revisión parte de ellas. */
export const EXCEPCIONES: Record<string, Excepcion> = ${JSON.stringify(excepciones)};
/** Lo que había antes de arreglar nada, para el mapa de revisión. */
export const ANTES = ${JSON.stringify({ huecos: informe.antes.huecos, m2: informe.antes.m2, tejados: informe.antes.sinVuelta }).replace(/"(\w+)":/g, '$1:')};
`;

export const montar = (zona: Zona, excepciones: Record<string, Excepcion>): Montado => montarHuecos(zona, { calle: CALLE, vallas: VALLAS, recintos: RECINTOS, muros: MUROS, excepciones });
export const leerExcepciones = async (): Promise<Record<string, Excepcion>> => JSON.parse(await readFile(de('./huecos.json'), 'utf8'));

const n = (v: number) => v.toLocaleString('es-ES');
export function contar(i: Informe): string {
 const a = i.antes;
 return [
  `huecos sin salida: ${n(a.huecos)} · ${n(a.m2)} m² (${a.juntos} trozos van con otro mayor; ${a.falsos} no lo eran: tienen un paso que la rejilla no ve)`,
  `los diez mayores: ${a.mayores.map(h => `${n(h.m2)} m² en ${h.c.join(', ')}`).join(' · ')}`,
  `tejados: ${n(a.tejados)}; desde las escaleras se llega a ${a.alcanzables} y de ${a.sinVuelta} no se vuelve`,
  `se tapan ${n(i.tapados)} (${n(i.m2Tapados)} m² de tejado nuevo), se dejan ${i.dejados}; ${i.sinVecinoConVuelta} no tienen al lado un tejado del que se vuelva`,
  `con los patios tapados se llega a ${i.despues.alcanzables} tejados · escaleras de mano: ${i.manos}`,
  `quedan: ${i.quedan.huecos} huecos (${n(i.quedan.m2)} m²) · ${i.quedan.tejados.length} tejados sin vuelta${i.quedan.tejados.length ? `: ${i.quedan.tejados.join(', ')}` : ''}${i.quedan.sinSitio.length ? ` · sin sitio para la escalera: ${i.quedan.sinSitio.join(', ')}` : ''}`,
 ].join('\n');
}

if (import.meta.url === new URL(process.argv[1], 'file:').href) {
 const zona = expandirZona(JSON.parse(await readFile(de('../../assets/zonas/malasana.json'), 'utf8')));
 const montado = montar(zona, await leerExcepciones());
 await writeFile(de('../src/calle/huecosMalasana.ts'), escribir(montado));
 console.log(contar(montado.informe));
 const q = montado.informe.quedan;
 if (q.huecos || q.tejados.length || q.sinSitio.length) { console.error('La regla no se cumple: queda algo sin arreglar.'); process.exitCode = 1; }
}
