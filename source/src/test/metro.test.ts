// El metro: que las bocas de la lista sean las del barrio, que las tres movidas quepan en su acera, y que se llegue bien a cada una.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dentro } from '../../datos/lib/plano.ts';
import type { Punto } from '../../datos/lib/tipos.ts';
import { expandirVida } from '../../datos/lib/vida.ts';
import { FUENTES } from '../calle/fuentes.ts';
import { BOCAS_NUEVAS, conBocasNuevas, ESTACIONES, estacionCerca, llegadaA, porQueNo, vecina } from '../calle/metro.ts';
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

test('a cada estación se llega de pie en la acera, con la boca detrás y a un lado, que no la tape a la cámara, y con calle delante', () => {
 const m = mundo(conBocasNuevas(VIDA));
 for (const e of ESTACIONES) {
  const x = llegadaA(m, e);
  assert.ok(x, e.nombre);
  const { p, rumbo } = x, boca = e.bocas[0], d = lejos(p, boca), delante: Punto = [p[0] + Math.sin(rumbo), p[1] + Math.cos(rumbo)];
  assert.ok(dentro(p, Z.limite) && libre(m, p) && !estorbo(m, p, 0.4) && !sobreCalzada(m, p) && recintoEn(m, p) === null, e.nombre);
  assert.ok(d >= 1.19 && d <= 2.51, `${e.nombre}: a ${d} m`);
  const atras = -((boca[0] - p[0]) * Math.sin(rumbo) + (boca[1] - p[1]) * Math.cos(rumbo)) / d; // 1: justo detrás; 0: al lado
  assert.ok(atras > 0.3 && atras < 0.6, `${e.nombre}: la boca queda a ${atras}`);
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

test('con las flechas se pasa a la más cercana de ese lado, y si no hay ninguna no se mueve', () => {
 const cruz: { id: string; p: Punto }[] = [{ id: 'n', p: [0, -10] }, { id: 's', p: [2, 10] }, { id: 'e', p: [10, 3] }, { id: 'o', p: [-10, 0] }, { id: 'lejos', p: [0, -30] }];
 assert.deepEqual(([[0, -1], [0, 1], [1, 0], [-1, 0]] as Punto[]).map(h => vecina([0, 0], h, cruz)), ['n', 's', 'e', 'o']);
 assert.equal(vecina([0, 0], [1, 0], cruz.filter(x => x.id !== 'e')), null);
});

test('a todas las estaciones se llega con las flechas, desde cualquiera', () => {
 const lista = ESTACIONES.map(e => ({ id: e.id, p: e.bocas[0] })), flechas: Punto[] = [[0, -1], [0, 1], [1, 0], [-1, 0]];
 for (const origen of lista) {
  const resto = lista.filter(x => x.id !== origen.id), vistas = new Set([origen.id]), cola = [origen];
  for (let x = cola.pop(); x; x = cola.pop()) for (const h of flechas) { const id = vecina(x.p, h, resto); if (id && !vistas.has(id)) { vistas.add(id); cola.push(lista.find(y => y.id === id)!); } }
  assert.equal(vistas.size, 10, `desde ${origen.id}: ${[...vistas]}`);
 }
});
