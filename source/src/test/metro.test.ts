// El metro: que las bocas de la lista sean las del barrio, que las tres movidas quepan en su acera, y que se llegue bien a cada una.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dentro } from '../../datos/lib/plano.ts';
import type { Punto } from '../../datos/lib/tipos.ts';
import { expandirVida } from '../../datos/lib/vida.ts';
import { FUENTES } from '../calle/fuentes.ts';
import { BOCAS_NUEVAS, conBocasNuevas, ESTACIONES, estacionCerca, llegadaA, porQueNo } from '../calle/metro.ts';
import { obstaculosVida } from '../calle/mobiliario.ts';
import { MONUMENTOS, obstaculosMonumentos } from '../calle/monumentos.ts';
import { crearMundo, estorbo, libre, ponerObstaculos, recintoEn, sobreCalzada, vistaLibre } from '../calle/mundo.ts';
import { RECINTOS, VALLAS } from '../calle/recintosMalasana.ts';
import { zonaReal } from './zonaReal.ts';

const Z = zonaReal(), VIDA = expandirVida(JSON.parse(readFileSync(new URL('../../../assets/zonas/malasana-vida.json', import.meta.url), 'utf8')));
const mundo = (vida: typeof VIDA) => {
 const m = crearMundo(Z, VALLAS, RECINTOS);
 ponerObstaculos(m, obstaculosVida(vida));
 ponerObstaculos(m, obstaculosMonumentos([...MONUMENTOS, ...FUENTES]));
 return m;
};
const lejos = (a: Punto, b: Punto) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const ordenadas = (l: readonly Punto[]) => l.map(p => p.join()).sort();

test('diez estaciones, cada una con su nombre', () => {
 assert.equal(ESTACIONES.length, 10);
 for (const k of ['id', 'nombre'] as const) assert.equal(new Set(ESTACIONES.map(e => e[k])).size, 10);
});

test('las bocas de la lista son las que se dibujan, ni una más ni una menos', () => {
 assert.deepEqual(ordenadas(ESTACIONES.flatMap(e => e.bocas)), ordenadas(conBocasNuevas(VIDA).metros));
 assert.equal(VIDA.metros.length, 13); // no toca lo que le dan
});

test('las tres bocas movidas caben: en la acera, dentro del barrio y sin nada a 1,2 m', () => {
 const m = mundo(VIDA);
 for (const p of BOCAS_NUEVAS) assert.ok(dentro(p, Z.limite) && libre(m, p) && !sobreCalzada(m, p) && recintoEn(m, p) === null && !estorbo(m, p, 1.2), p.join());
});

test('a cada estación se llega de pie en la acera, junto a su boca, de espaldas a ella y con calle delante', () => {
 const m = mundo(conBocasNuevas(VIDA));
 for (const e of ESTACIONES) {
  const x = llegadaA(m, e);
  assert.ok(x, e.nombre);
  const { p, rumbo } = x, boca = e.bocas[0], d = lejos(p, boca), delante: Punto = [p[0] + Math.sin(rumbo), p[1] + Math.cos(rumbo)];
  assert.ok(dentro(p, Z.limite) && libre(m, p) && !estorbo(m, p, 0.4) && !sobreCalzada(m, p) && recintoEn(m, p) === null, e.nombre);
  assert.ok(d >= 1.19 && d <= 2.51, `${e.nombre}: a ${d} m`);
  assert.ok(lejos(delante, boca) > d + 0.99, `${e.nombre}: no mira hacia fuera`);
  assert.ok(vistaLibre(m, p, delante, 4) >= 4, `${e.nombre}: pared delante`);
  assert.equal(estacionCerca(p)?.id, e.id);
 }
});

test('la boca se tiene a mano a 3 m o menos', () => {
 const [x, z] = ESTACIONES.find(e => e.id === 'tribunal')!.bocas[0];
 assert.equal(estacionCerca([x - 2.9, z])?.id, 'tribunal');
 assert.equal(estacionCerca([x - 3.1, z]), null);
});

test('no se viaja con la policía o un vigilante detrás, ni a medio hacer otra cosa; manda la policía', () => {
 const nada = { alerta: false, vigilante: false, ocupado: false };
 assert.equal(porQueNo(nada), null);
 for (const k of ['alerta', 'vigilante', 'ocupado'] as const) assert.equal(porQueNo({ ...nada, [k]: true }), k);
 assert.equal(porQueNo({ alerta: true, vigilante: true, ocupado: true }), 'alerta');
 assert.equal(porQueNo({ alerta: false, vigilante: true, ocupado: true }), 'vigilante');
});
