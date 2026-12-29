// Los tres tamaños de pósters y pegatinas: el mediano es el de siempre y no se guarda; los otros dos, en `tam`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Farola, Punto, Semaforo } from '../../datos/lib/tipos.ts';
import { cambiarTamano } from '../calle/apuntar.ts';
import { ALCANCE_SOLAPE, esPegado, esSitioPegatina, esSitioPoster, type Pegatina, type Poster } from '../calle/guardado.ts';
import { crearMundo } from '../calle/mundo.ts';
import { ABAJO, ARRIBA, colocar, LADO, sitioTocado, tramos } from '../calle/pared.ts';
import { capasPegatinas, hoja } from '../calle/pegatinas.ts';
import { capas } from '../calle/posteres.ts';
import { encajar, esquinas, GIRO_PEGATINA, LADO_PEGATINA, superficies } from '../calle/superficies.ts';
import { alcanceSolape, conTam, ladoPegatina, ladoPoster, siguienteTamano, type Tam } from '../calle/tamano.ts';
import { posterAMano } from '../calle/zonas.ts';
import { aplicar, vacio } from '../comun/cuadros.ts';
import { idMarca, leerMarca, LIMITES, type MarcaPegatina, type MarcaPoster } from '../comun/marcas.ts';
import { indiceDe, posicionDe } from '../comun/sitio.ts';
import { ZONA_PRUEBA } from './zonaPrueba.ts';

const TODOS: Tam[] = ['p', undefined, 'g'];
const farola: Farola = { id: 'f', tipo: 'farola', p: [55, 46], modelo: 'LBE002', luz: 'DESCARGA', posicion: 'real' };
const semaforo: Semaforo = { id: 'semaforo:1', tipo: 'semaforo', p: [5, 5], coches: null, peatones: null, pulsador: true, cruce: null, posicion: 'aproximada' };
const columna = superficies(farola).find(s => s.parte === 'columna')!;
const M = crearMundo({ ...ZONA_PRUEBA, pegables: [farola] });
const firma = 'f' + 'A'.repeat(43);
const poster = (mas: Partial<MarcaPoster> = {}): MarcaPoster => ({ tipo: 'poster', id: idMarca('p'), firma, edificio: 'e1', tramo: 0, s: 5, y: 1.5, giro: 0, ...mas });
const pegatina = (mas: Partial<MarcaPegatina> = {}): MarcaPegatina => ({ tipo: 'pegatina', id: idMarca('s'), firma, objeto: 'f', parte: 'columna', cara: 0, u: 1, v: 1.5, giro: 0, ...mas });

test('las medidas, y el mediano es el de siempre', () => {
 assert.deepEqual(TODOS.map(tam => ladoPoster({ tam })), [0.3, 0.6, 1.2]);
 assert.deepEqual(TODOS.map(tam => ladoPegatina({ tam })), [0.06, 0.1, 0.16]);
 assert.equal(ladoPoster({}), LADO); assert.equal(ladoPegatina({}), LADO_PEGATINA);
 assert.ok(Math.abs(alcanceSolape(ladoPoster({}), ladoPoster({})) - ALCANCE_SOLAPE) < 1e-12);
});
test('se cambia en rueda, y el mediano no deja campo', () => {
 assert.deepEqual([undefined, 'g', 'p'].map(t => siguienteTamano(t as Tam)), ['g', 'p', undefined]);
 assert.deepEqual([conTam(undefined), conTam('g')], [{}, { tam: 'g' }]);
});
test('colocar: cada tamaño cabe entero en la pared', () => {
 const t = { ...tramos(ZONA_PRUEBA.edificios[0])[0] };
 for (const tam of TODOS) for (const [s, y] of [[0, 0], [1000, 9]]) {
  const l = ladoPoster({ tam }), c = colocar(t, s, y, l)!;
  assert.ok(c.s >= l / 2 && c.s <= t.largo - l / 2 && c.y - l / 2 >= ABAJO - 1e-9 && c.y + l / 2 <= ARRIBA + 1e-9, `${tam} ${JSON.stringify(c)}`);
 }
 const estrecha = { ...t, largo: 1 };
 assert.equal(colocar(estrecha, 0.5, 1.5, 1.2), null);
 assert.ok(colocar(estrecha, 0.5, 1.5, 0.6));
});
test('un póster pequeño no se sale de las alturas del mediano: una pestaña con la versión anterior daría por roto todo lo guardado', () => {
 const t = tramos(ZONA_PRUEBA.edificios[0])[0];
 for (const y of [0, 9]) assert.ok(esSitioPoster({ edificio: 'e', tramo: 0, giro: 0, ...colocar(t, 5, y, 0.3)! }), 'vale como mediano');
});
test('sitioTocado y posterAMano llevan el tamaño', () => {
 const desde: Punto = [55, 47], p = posterAMano(M, desde, 'g')!;
 assert.equal(p.sitio.tam, 'g');
 assert.ok(!('tam' in posterAMano(M, desde)!.sitio));
 const { a, normal } = p.sitio.tramo, r = sitioTocado(M, desde, [55, 2.4, a[1]], normal, 'g');
 assert.ok(r && typeof r === 'object' && r.tam === 'g' && Math.abs(r.y - 1.9) < 1e-9);
});
test('encajar: las esquinas y la hoja miden lo que toca', () => {
 for (const tam of TODOS) {
  const s = encajar(columna, 0, 1.5, 0, tam)!, l = ladoPegatina({ tam }), e = esquinas(s), h = hoja(s, 0, 0, [0, 0, 1, 1]);
  assert.ok(Math.abs(e[1][0] - e[0][0] - l) < 1e-9, `${tam}`);
  const ys = h.pos.filter((_, i) => i % 3 === 1);
  assert.ok(Math.abs(Math.max(...ys) - Math.min(...ys) - l) < 1e-9);
 }
});
test('la grande no cabe en el pulsador; las otras, sí', () => {
 const pulsador = superficies(semaforo).find(s => s.parte === 'pulsador')!;
 assert.deepEqual(TODOS.map(tam => !!encajar(pulsador, 0, 0, GIRO_PEGATINA, tam)), [true, true, false]);
});
test('ni la grande con su marco da la vuelta al poste más fino', () => {
 const r = 0.038, lado = ladoPegatina({ tam: 'g' }) + 0.02;
 assert.ok(lado * (Math.cos(GIRO_PEGATINA) + Math.sin(GIRO_PEGATINA)) < 2 * Math.PI * r);
});
test('las capas cuentan lo que mide cada uno', () => {
 const p = (id: string, s: number, tam?: Tam): Poster => ({ id, firma: 'f1', edificio: 'e', tramo: 0, s, y: 1.5, giro: 0, fecha: '', ...conTam(tam) });
 assert.equal(capas([p('a', 5, 'p'), p('b', 5.5, 'p')]).get('b'), 0);
 assert.equal(capas([p('a', 5), p('b', 5.5)]).get('b'), 1);
 assert.equal(capas([p('a', 5), p('b', 5.8)]).get('b'), 0);
 assert.equal(capas([p('a', 5), p('b', 5.8, 'g')]).get('b'), 1);
 const g = (id: string, v: number, tam?: Tam): Pegatina => ({ id, firma: 'f1', objeto: 'f', parte: 'columna', cara: 0, u: 0, v, giro: 0, fecha: '', ...conTam(tam) });
 assert.equal(capasPegatinas([g('a', 1.5, 'p'), g('b', 1.6, 'p')]).get('b'), 0);
 assert.equal(capasPegatinas([g('a', 1.5), g('b', 1.65)]).get('b'), 0);
 assert.equal(capasPegatinas([g('a', 1.5), g('b', 1.65, 'g')]).get('b'), 1);
});
test('leerMarca: guarda el tamaño, y solo los que hay', () => {
 for (const m of [poster({ tam: 'g' }), pegatina({ tam: 'p' }), poster(), pegatina()]) assert.deepEqual(leerMarca({ ...m, otro: 1 }), m);
 for (const tam of ['m', 'x', 3, null, undefined]) { assert.equal(leerMarca({ ...poster(), tam }), null); assert.equal(leerMarca({ ...pegatina(), tam }), null); }
 assert.equal(leerMarca({ ...poster(), y: 2.1, tam: 'g' }), null); // de mediano cabría
 assert.ok(leerMarca({ ...poster(), y: 2.1 }));
 const heredado = Object.assign(Object.create({ tam: 'g' }), poster());
 assert.ok(!('tam' in leerMarca(heredado)!));
});
test('lo guardado con tamaño vale, y sin él también', () => {
 const p = { id: 'p1', firma: 'f1', edificio: 'e', tramo: 0, s: 5, y: 1.5, giro: 0, fecha: '2026-12-29T00:00:00.000Z' };
 const con = (posters: unknown[]) => ({ version: 1, actual: 'f1', firmas: { f1: 'data:image/png;base64,AAAA' }, posters });
 assert.ok(esPegado(con([p, { ...p, id: 'p2', tam: 'g' }])));
 assert.ok(!esPegado(con([{ ...p, tam: 'enorme' }])));
 assert.ok(!esSitioPegatina({ objeto: 'f', parte: 'columna', cara: 0, u: 0, v: 1, giro: 0, tam: 'x' }));
});
test('el servidor mira si cabe con su tamaño', () => {
 const i = indiceDe({ ...ZONA_PRUEBA, pegables: [farola] }), e = ZONA_PRUEBA.edificios[0], en = (mas: Partial<MarcaPoster>) => posicionDe(i, poster({ edificio: e.id, ...mas }));
 assert.ok(en({ s: 0.4 })); assert.equal(en({ s: 0.4, tam: 'g' }), null);
 assert.ok(en({ s: 0.21, tam: 'p' })); assert.equal(en({ s: 0.21 }), null);
 assert.ok(posicionDe(i, pegatina({ v: 0.61 }))); assert.equal(posicionDe(i, pegatina({ v: 0.61, tam: 'g' })), null);
});
test('el tope de solapados cuenta con lo que mide cada uno', () => {
 const lleno = (lejos: number, tam: Tam) => {
  const c = vacio();
  for (let n = 1; n <= LIMITES.solapados; n++) aplicar(c, { n, marca: poster({ s: 5 }) });
  return aplicar(c, { n: 99, marca: poster({ s: 5 + lejos, ...conTam(tam) }) }).length;
 };
 assert.deepEqual([lleno(0.8, undefined), lleno(0.8, 'g'), lleno(0.5, undefined), lleno(0.5, 'p')], [0, 1, 1, 0]);
});
test('al cambiar de tamaño se queda donde estaba, corrido lo justo; si no cabe, null', () => {
 const desde: Punto = [55, 47], sitio = posterAMano(M, desde)!.sitio, g = cambiarTamano(M, { tipo: 'pared', sitio }, desde, 'g');
 assert.ok(g?.tipo === 'pared' && g.sitio.tam === 'g' && Math.abs(g.sitio.s - sitio.s) < 1e-6);
 const s = encajar(columna, Math.PI, 1.5, 0.1)!, o = cambiarTamano(M, { tipo: 'objeto', sitio: s }, desde, 'p');
 assert.ok(o?.tipo === 'objeto' && o.sitio.tam === 'p' && o.sitio.giro === 0.1 && o.sitio.v === 1.5);
 const pulsador = superficies(semaforo).find(x => x.parte === 'pulsador')!;
 assert.equal(cambiarTamano(M, { tipo: 'objeto', sitio: encajar(pulsador, 0, 0, 0)! }, [5, 6], 'g'), null);
});
