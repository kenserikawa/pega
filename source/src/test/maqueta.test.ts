// El corte de la maqueta de la vista aérea.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Atlas } from '../calle/caras.ts';
import { crearMateriales } from '../calle/estilo.ts';
import { areaConSigno, geometriaCanto } from '../calle/geometria.ts';
import { contornoMaqueta, Maqueta } from '../calle/maqueta.ts';
import { LLANO } from '../calle/terreno.ts';
import { dentro } from '../../datos/lib/plano.ts';
import { zonaReal } from './zonaReal.ts';

const zona = zonaReal(), c = contornoMaqueta(zona);

test('todos los edificios y el límite caben en la maqueta: nada queda colgando', () => {
 const fuera = zona.edificios.flatMap(e => e.planta).concat(zona.limite).filter(p => !dentro(p, c));
 assert.equal(fuera.length, 0, `${fuera.length} puntos fuera, p. ej. ${fuera[0]}`);
});
test('tampoco cuelga lo que se dibuja encima: señales, farolas y semáforos caen dentro, y cada edificio entero, también entre esquina y esquina', () => {
 const fuera = zona.pegables.filter(o => !dentro(o.p, c));
 assert.equal(fuera.length, 0, `${fuera.length} objetos fuera, p. ej. ${fuera[0]?.id}`);
 // Un lado largo podría salirse aunque sus dos esquinas estén dentro si el corte tuviera entrantes: se mira cada metro.
 let lados = 0;
 for (const e of zona.edificios) for (let i = 0; i + 1 < e.planta.length; i++) {
  const [a, b] = [e.planta[i], e.planta[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  for (let d = 1; d < l; d += 1) assert.ok(dentro([a[0] + ((b[0] - a[0]) * d) / l, a[1] + ((b[1] - a[1]) * d) / l], c), `un lado de ${e.id} se sale`);
  lados++;
 }
 assert.ok(lados > 10000);
});
test('el corte es sencillo y ceñido: menos de 20 esquinas y sin mucho suelo de más', () => {
 assert.ok(c.length < 20, String(c.length));
 const k = Math.abs(areaConSigno(c)) / Math.abs(areaConSigno(zona.limite));
 assert.ok(k > 1 && k < 1.6, String(k));
});
test('el canto mira hacia fuera y va del suelo al fondo', () => {
 const g = geometriaCanto([[0, 0], [10, 0], [10, 10], [0, 10]], -5), p = g.getAttribute('position'), n = g.getAttribute('normal');
 assert.equal(p.count, 4 * 6);
 for (let i = 0; i < p.count; i++) {
  assert.ok(p.getY(i) === 0 || p.getY(i) === -5);
  assert.ok((p.getX(i) - 5) * n.getX(i) + (p.getZ(i) - 5) * n.getZ(i) > 0);
 }
});
test('el suelo solo se recorta mientras se ve la maqueta', () => {
 const m = crearMateriales({ textura: null, mascaraLuces: null, celda: () => [0, 0, 1, 1] } as Atlas), q = new Maqueta(c, LLANO, m);
 assert.equal(m.calzada.stencilWrite, false);
 q.ver(true);
 assert.ok(q.raiz.visible && m.calzada.stencilWrite && m.suelo.stencilWrite && m.peatonal.stencilWrite && m.privado.stencilWrite && m.cebra.stencilWrite);
 q.ver(false);
 assert.ok(!q.raiz.visible && !m.suelo.stencilWrite);
});
