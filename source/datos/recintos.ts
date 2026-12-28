// Genera src/calle/recintosMalasana.ts con las vallas de datos/vallas.json y los recintos que cierran.
// Uso: npm --prefix source run datos:recintos (al cambiar las vallas o los edificios)
import { readFile, writeFile } from 'node:fs/promises';
import { expandirZona } from './lib/compacto.ts';
import { calcularPrivado, sitiosDe } from './lib/privado.ts';
import { calcularRecintos, type Valla } from './lib/recintos.ts';
import { FUERA_LIMITE, cercaDelLimite, crearMundo, libre } from '../src/calle/mundo.ts';
import type { Punto } from './lib/tipos.ts';

const de = (f: string) => new URL(f, import.meta.url), CALLE: Punto = [-63, 85]; // Amaniel
const zona = expandirZona(JSON.parse(await readFile(de('../../assets/zonas/malasana.json'), 'utf8'))), m = crearMundo(zona);
const todas: Valla[] = JSON.parse(await readFile(de('./vallas.json'), 'utf8'));
// Las que quedan enteras fuera de lo que se puede pisar no están.
const vallas = todas.filter(([a, b]) => [0, 0.5, 1].some(t => cercaDelLimite(m, [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t])));
const recintos = calcularRecintos(vallas, p => libre(m, p), CALLE);
const privado = calcularPrivado(zona, vallas, sitiosDe(recintos, p => libre(m, p)), FUERA_LIMITE);
await writeFile(de('../src/calle/recintosMalasana.ts'), `// Generado por datos/recintos.ts: no se edita a mano.
import type { SueloPrivado } from '../../datos/lib/privado.ts';
import type { Recinto, Valla } from '../../datos/lib/recintos.ts';

export const VALLAS: Valla[] = ${JSON.stringify(vallas)};
export const RECINTOS: Recinto[] = [
${recintos.map(r => ` ${JSON.stringify(r).replace(/"(\w+)":/g, '$1:')},`).join('\n')}
];
export const PRIVADO: SueloPrivado = ${JSON.stringify(privado).replace(/"(\w+)":/g, '$1:')};
`);
console.log(`${vallas.length} vallas de ${todas.length} · ${recintos.length} recintos: ${recintos.map(r => r.m2).join(', ')} m²`);
const m2 = (l: Punto[][][]) => Math.round(l.reduce((s, p) => s + p.reduce((t, r, i) => t + (i ? -1 : 1) * Math.abs(r.reduce((u, [x, z], k) => { const [a, b] = r[(k + 1) % r.length]; return u + x * b - a * z; }, 0)) / 2, 0), 0));
console.log(`suelo privado: ${privado.acera.length} trozos de acera (${m2(privado.acera)} m²) y ${privado.calzada.length} de calzada (${m2(privado.calzada)} m²)`);
