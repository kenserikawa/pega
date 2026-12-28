import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Atlas } from '../calle/caras.ts';
import { crearMateriales } from '../calle/estilo.ts';
import { crearGrafico, pasosCiudad } from '../calle/grafico.ts';
import { PRIVADO, VALLAS } from '../calle/recintosMalasana.ts';
import { geometriaRejas } from '../calle/reja.ts';
import { zonaReal } from './zonaReal.ts';

const Z = zonaReal(), G = crearGrafico(Z), T = G.terreno;
test('reja: del suelo a 2 m en sus dos puntas, sin salirse de la línea', () => {
 for (const v of VALLAS) {
  const p = geometriaRejas([v], T).getAttribute('position'), [a, b] = v, l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  for (const q of v) {
   let min = Infinity, max = -Infinity;
   for (let i = 0; i < p.count; i++) if (Math.hypot(p.getX(i) - q[0], p.getZ(i) - q[1]) < 0.08) { min = Math.min(min, p.getY(i)); max = Math.max(max, p.getY(i)); }
   const y = T.cota(...q);
   assert.ok(min <= y + 0.02 && min > y - 0.3 && Math.abs(max - y - 2) < 0.06, `${q}: ${min - y} a ${max - y}`);
  }
  for (let i = 0; i < p.count; i += 7) assert.ok(Math.abs((p.getX(i) - a[0]) * (b[1] - a[1]) - (p.getZ(i) - a[1]) * (b[0] - a[0])) / l < 0.05);
 }
});
test('reja: las 75 caben en 120.000 triángulos y se montan con la ciudad', () => {
 assert.ok(geometriaRejas(VALLAS, T).getIndex()!.count / 3 < 120_000);
 const m = crearMateriales({ textura: null, mascaraLuces: null, celda: () => [0, 0, 1, 1] } as Atlas);
 for (const _ of pasosCiudad(G, Z, m, VALLAS));
 const rejas = G.raiz.children.filter(x => x.name === 'rejas');
 assert.ok(rejas.length > 3 && rejas.length < 40, String(rejas.length));
 assert.ok(rejas.every(x => !G.ciudad.includes(x as never))); // tocar una reja es tocar lo que hay detrás
});
test('recintos: su suelo se pinta a ras de acera y, donde hay calzada, hundido; sin ellos no hay malla', () => {
 const m = crearMateriales({ textura: null, mascaraLuces: null, celda: () => [0, 0, 1, 1] } as Atlas), de = (g: typeof G) => g.ciudad.filter(x => x.material === m.privado);
 const con = crearGrafico(Z), sin = crearGrafico(Z);
 for (const _ of pasosCiudad(con, Z, m, VALLAS, PRIVADO));
 for (const _ of pasosCiudad(sin, Z, m));
 assert.deepEqual(de(con).map(x => x.matrix.elements[13]), [0, -0.14]);
 assert.ok(de(con).reduce((s, x) => s + x.geometry.getAttribute('position').count / 3, 0) < 10_000);
 assert.equal(de(sin).length, 0);
});
