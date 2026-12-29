// La obra: el plan de calles sale del barrio y siempre igual, cada calle se puede hacer, y la cuenta se guarda en su clave sin tocar lo demás.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Punto } from '../../datos/lib/tipos.ts';
import { AJUSTES } from '../calle/ajustes.ts';
import { claveLocal } from '../calle/guardado.ts';
import { crearMundo, libre } from '../calle/mundo.ts';
import { avanzarObra, callesDeObra, conVisto, guardarObra, haciaCalle, leerObra, metrosDePieza, OBRA_NUEVA, otraObra, planDeObras } from '../calle/obra.ts';
import { RECINTOS, VALLAS } from '../calle/recintosMalasana.ts';
import { fachadasACalle } from '../calle/trazos.ts';
import { zonaReal } from './zonaReal.ts';

const Z = zonaReal(), cruce = Z.cruces.find(c => c.id === AJUSTES.menu.cruce)!, PLAN = planDeObras(Z.calles, Z.limite, Z.edificios, cruce.p);
const almacen = (x: Record<string, string> = {}) => ({ x, getItem: (k: string) => x[k] ?? null, setItem: (k: string, v: string) => { x[k] = v; } });

test('el plan se calcula y se dice lo que tarda (sin umbral: el reloj de una máquina ocupada no prueba nada)', () => {
 // La mejor de varias: con la máquina ocupada, una pasada suelta no dice nada.
 let ms = Infinity;
 for (let i = 0; i < 8; i++) { const t = performance.now(); planDeObras(Z.calles, Z.limite, Z.edificios, cruce.p); ms = Math.min(ms, performance.now() - t); }
 console.log(`# obra: el plan tarda ${ms.toFixed(1)} ms`);
 assert.ok(Number.isFinite(ms));
});

test('el plan lleva cada calle con nombre una sola vez, sale siempre igual y empieza donde se baja', () => {
 assert.ok(PLAN.length > 60, `${PLAN.length} calles`);
 assert.equal(new Set(PLAN).size, PLAN.length);
 assert.deepEqual(planDeObras(Z.calles, Z.limite, Z.edificios, cruce.p), PLAN);
 assert.ok(haciaCalle(Z.calles, PLAN[0], cruce.p)!.d < 15, `la primera, ${PLAN[0]}, está a ${haciaCalle(Z.calles, PLAN[0], cruce.p)!.d} m`);
 console.log(`# obra: ${PLAN.length} calles; la primera obra: ${callesDeObra(PLAN, 0).join(', ')}`);
});

test('cada obra es un trozo del plan: la primera, corta; las demás, de 6; y al acabarse las calles se vuelve a empezar', () => {
 const { primera, calles } = AJUSTES.obra;
 assert.deepEqual(callesDeObra(PLAN, 0), PLAN.slice(0, primera));
 assert.deepEqual(callesDeObra(PLAN, 1), PLAN.slice(primera, primera + calles));
 assert.deepEqual(callesDeObra(PLAN, 2), PLAN.slice(primera + calles, primera + 2 * calles));
 const vuelta = Math.ceil(PLAN.length / calles) + 1;
 assert.equal(callesDeObra(PLAN, vuelta).length, calles);
 for (const c of callesDeObra(PLAN, vuelta)) assert.ok(PLAN.includes(c));
 assert.deepEqual(callesDeObra(['a', 'b'], 0), ['a', 'b']);
 assert.deepEqual(callesDeObra([], 3), []);
});

test('de una calle a la siguiente no hay una caminata: lo normal, menos de 150 m', () => {
 let p: Punto = cruce.p, lejos = 0;
 const saltos: number[] = [];
 for (const n of PLAN) { const h = haciaCalle(Z.calles, n, p)!; saltos.push(h.d); p = h.q; }
 const orden = saltos.slice().sort((a, b) => a - b);
 for (const s of saltos.slice(0, AJUSTES.obra.primera + 2 * AJUSTES.obra.calles)) lejos = Math.max(lejos, s);
 assert.ok(orden[Math.floor(orden.length / 2)] < 60, `mediana de ${orden[Math.floor(orden.length / 2)]} m`);
 assert.ok(lejos < 150, `en las tres primeras obras, un salto de ${lejos} m`);
});

test('todas las calles del plan se pueden hacer: tienen una pared ante la que ponerse', () => {
 const M = crearMundo(Z, VALLAS, RECINTOS), sitios: Punto[] = [];
 for (const f of fachadasACalle(Z.edificios, Z.calles)) {
  if (Math.hypot(f.b[0] - f.a[0], f.b[1] - f.a[1]) < AJUSTES.zona.ancho + 0.5) continue;
  const m: Punto = [(f.a[0] + f.b[0]) / 2, (f.a[1] + f.b[1]) / 2];
  if (libre(M, [m[0] + f.normal[0] * 1.5, m[1] + f.normal[1] * 1.5])) sitios.push(m);
 }
 const sin = PLAN.filter(n => !sitios.some(s => haciaCalle(Z.calles, n, s)!.d <= AJUSTES.obra.cerca));
 assert.deepEqual(sin, []);
});

test('una pieza cuenta si está en la calle que toca y tiene trazo de sobra; la última termina la obra', () => {
 const m = AJUSTES.obra.metros;
 assert.equal(metrosDePieza({ trazos: [{ color: '#000', grosor: 1, puntos: [0, 0, 3000, 0, 3000, 4000] }, { color: '#000', grosor: 1, puntos: [0, 0, 0, 500] }] }), 7.5);
 let o = OBRA_NUEVA;
 assert.equal(avanzarObra(o, 2, { id: 'a', metros: m, lejos: AJUSTES.obra.cerca + 1 }).paso, 'nada', 'en otra calle');
 assert.equal(avanzarObra(o, 2, { id: 'a', metros: m, lejos: null }).paso, 'nada');
 assert.equal(avanzarObra(o, 2, { id: 'a', metros: m - 0.1, lejos: 3 }).paso, 'poco');
 assert.equal(avanzarObra(o, 2, { id: 'a', metros: m - 0.1, lejos: 3 }).obra, o);
 let r = avanzarObra(o, 2, { id: 'a', metros: m, lejos: 3 });
 assert.equal(r.paso, 'hecha'); o = r.obra;
 assert.deepEqual(o.hechas, ['a']);
 assert.equal(avanzarObra(o, 2, { id: 'a', metros: m * 3, lejos: 3 }).paso, 'nada', 'la misma pieza no vale para dos calles');
 r = avanzarObra(o, 2, { id: 'b', metros: m, lejos: 0 });
 assert.equal(r.paso, 'terminada'); o = r.obra;
 assert.equal(avanzarObra(o, 2, { id: 'c', metros: m, lejos: 0 }).paso, 'nada', 'terminada, no sigue contando');
 assert.deepEqual(otraObra(o), { version: 1, numero: 1, hechas: [], visto: [] });
 assert.deepEqual(OBRA_NUEVA.hechas, [], 'la obra nueva no se ha tocado');
});

test('la obra se guarda en su clave y no toca lo pegado, lo pintado ni la patrulla', () => {
 const clave = claveLocal('/pega/', 'obra'), a = almacen({ 'estrato.v2:/pega/:pegado': 'P', 'estrato.v2:/pega/:graffiti': 'G', 'estrato.v2:/pega/:patrulla': 'V' });
 assert.equal(clave, 'estrato.v2:/pega/:obra');
 assert.deepEqual(leerObra(a, clave), OBRA_NUEVA);
 const o = conVisto({ ...otraObra(OBRA_NUEVA), hechas: ['g1'] }, 'rejas');
 assert.equal(conVisto(o, 'rejas'), o);
 assert.ok(guardarObra(a, clave, o));
 assert.deepEqual(leerObra(a, clave), o);
 assert.deepEqual([a.x['estrato.v2:/pega/:pegado'], a.x['estrato.v2:/pega/:graffiti'], a.x['estrato.v2:/pega/:patrulla']], ['P', 'G', 'V']);
 assert.equal(Object.keys(a.x).length, 4);
});

test('lo que no se entiende es una obra nueva, y sin sitio para guardar no se rompe nada', () => {
 for (const malo of ['', '{', 'null', '[]', '{"version":2,"numero":0,"hechas":[]}', '{"version":1,"numero":-1,"hechas":[]}', '{"version":1,"numero":1.5,"hechas":[]}', '{"version":1,"numero":0,"hechas":[3]}', '{"version":1,"numero":0,"hechas":"a"}'])
  assert.deepEqual(leerObra(almacen({ k: malo }), 'k'), OBRA_NUEVA, malo);
 assert.deepEqual(leerObra(almacen({ k: '{"version":1,"numero":2,"hechas":["a"]}' }), 'k'), { version: 1, numero: 2, hechas: ['a'], visto: [] });
 assert.deepEqual(leerObra(null, 'k'), OBRA_NUEVA);
 assert.deepEqual(leerObra({ getItem() { throw new Error('sin permiso'); } }, 'k'), OBRA_NUEVA);
 assert.equal(guardarObra(null, 'k', OBRA_NUEVA), false);
 assert.equal(guardarObra({ setItem() { throw new Error('lleno'); } }, 'k', OBRA_NUEVA), false);
});
