// Dónde cae cada marca y cuál se va cuando un sitio se llena: el servidor y todos los navegadores, a lo mismo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Punto, Zona } from '../../datos/lib/tipos.ts';
import { alrededor, aplicar, avanzar, copia, type Cuadro, cuadroDe, LADO_CUADRO, type Novedad, piezasDe, type Seguido, vacio } from '../comun/cuadros.ts';
import { leerMarca, type Marca, type MarcaPegatina, type MarcaPoster, type MarcaTrazo } from '../comun/marcas.ts';
import { indiceDe, posicionDe } from '../comun/sitio.ts';
import { LADO_TROZO } from '../calle/grafico.ts';
import { GIRO_MAX, GIRO_PEGATINA } from '../calle/guardado.ts';
import { crearMundo } from '../calle/mundo.ts';
import { colocar, tramos } from '../calle/pared.ts';
import { zonaParaPintar } from '../calle/zonas.ts';
import { encajar, superficies } from '../calle/superficies.ts';
import { LLANO } from '../calle/terreno.ts';
import { zonaReal } from './zonaReal.ts';

/** Azar con semilla (mulberry32): las pruebas son siempre las mismas. */
function azar(semilla: number) {
 return () => {
  let t = (semilla = (semilla + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
 };
}

const firma = 'f' + 'A'.repeat(43);
/** Un id con la forma de los de verdad, y que se reconozca: p000…7. */
const id = (prefijo: string, i: number) => prefijo + String(i).padStart(22, '0');
const poster: MarcaPoster = { tipo: 'poster', id: id('p', 0), firma, edificio: 'e', tramo: 0, s: 5, y: 1.5, giro: 0 };
const pegatina: MarcaPegatina = { tipo: 'pegatina', id: id('s', 0), firma, objeto: 'farola', parte: 'columna', cara: 0, u: 1, v: 1.5, giro: 0 };
const trazo: MarcaTrazo = { tipo: 'trazo', id: id('t', 0), pieza: id('g', 1), edificio: 'e', tramo: 0, s: 5, y: 1.45, ancho: 3, alto: 1.9, color: '#ff00aa', grosor: 40, puntos: [0, 0, 100, 50] };

const ids = (lista: { id: string }[]) => lista.map(m => m.id);
const poner = (c: Cuadro, marca: Marca, n: number) => aplicar(c, { n, marca });

test('el cuadro mide lo mismo que un trozo de la escena', () => assert.equal(LADO_CUADRO, LADO_TROZO));

test('los cuadros negativos no se mezclan con el 0', () => {
 assert.equal(cuadroDe([-1, 0]), '-1,0');
 assert.equal(cuadroDe([199.9, 200]), '0,1');
});

test('los 9 cuadros cubren 150 m a la redonda', () => {
 const r = azar(1);
 assert.equal(alrededor([10, 10])[0], '0,0');
 for (let i = 0; i < 500; i++) {
  const p: Punto = [r() * 2000 - 1000, r() * 2000 - 1000], a = r() * 2 * Math.PI, d = i % 5 ? r() * 150 : 150;
  const q: Punto = [p[0] + Math.cos(a) * d, p[1] + Math.sin(a) * d];
  const nueve = alrededor(p);
  assert.equal(new Set(nueve).size, 9);
  assert.equal(nueve[0], cuadroDe(p));
  assert.ok(nueve.includes(cuadroDe(q)), `${p} → ${q}`);
 }
});

test('el trazo 301 se lleva el primero', () => {
 const c = vacio();
 poner(c, { ...trazo, id: id('t', 999), pieza: id('g', 2) }, 0);
 for (let i = 0; i < 300; i++) assert.deepEqual(poner(c, { ...trazo, id: id('t', i) }, i + 1), []);
 assert.deepEqual(poner(c, { ...trazo, id: id('t', 300) }, 301), [id('t', 0)]);
 assert.equal(c.trazos.filter(t => t.pieza === trazo.pieza).length, 300);
 assert.deepEqual(ids(c.trazos.filter(t => t.pieza === id('g', 2))), [id('t', 999)]);
});

test('la pegatina 41 de un objeto se lleva la primera de ese objeto', () => {
 const c = vacio();
 poner(c, { ...pegatina, id: id('s', 999), objeto: 'otra' }, 0);
 for (let i = 0; i < 40; i++) assert.deepEqual(poner(c, { ...pegatina, id: id('s', i) }, i + 1), []);
 assert.deepEqual(poner(c, { ...pegatina, id: id('s', 40) }, 41), [id('s', 0)]);
 assert.equal(c.pegatinas.filter(p => p.objeto === 'farola').length, 40);
 assert.ok(ids(c.pegatinas).includes(id('s', 999)));
});

test('con más de 10 pósters encimados se va el de abajo', () => {
 const c = vacio();
 poner(c, { ...poster, id: id('p', 100), s: 8 }, 1);
 poner(c, { ...poster, id: id('p', 101), tramo: 1 }, 2);
 poner(c, { ...poster, id: id('p', 102), edificio: 'otro' }, 3);
 for (let i = 0; i < 10; i++) assert.deepEqual(poner(c, { ...poster, id: id('p', i) }, i + 4), []);
 assert.deepEqual(poner(c, { ...poster, id: id('p', 10) }, 20), [id('p', 0)]);
 assert.equal(c.posters.length, 13);
 for (const i of [100, 101, 102]) assert.ok(ids(c.posters).includes(id('p', i)));
});

test('solo cuentan los pósters que tapa el nuevo, y se miran el ancho y el alto', () => {
 const c = vacio();
 // diez a un lado, y uno nuevo a 70 cm (o encima, a 70 cm): no los toca
 for (let i = 0; i < 10; i++) poner(c, { ...poster, id: id('p', i) }, i);
 assert.deepEqual(poner(c, { ...poster, id: id('p', 20), s: 5.7 }, 20), []);
 assert.deepEqual(poner(c, { ...poster, id: id('p', 21), y: 2.2 }, 21), []);
 // a 62 cm, con el giro, todavía se tocan
 assert.deepEqual(poner(c, { ...poster, id: id('p', 22), s: 4.38 }, 22), [id('p', 0)]);
});

test('quitar quita y repetir no cambia', () => {
 const c = vacio();
 poner(c, poster, 1);
 poner(c, pegatina, 2);
 poner(c, trazo, 3);
 const antes = structuredClone(c);
 for (const m of [poster, pegatina, trazo]) assert.deepEqual(poner(c, m, 1), []);
 assert.deepEqual(c, antes);
 const quita: Novedad = { n: 4, quita: [poster.id, trazo.id] };
 assert.deepEqual(aplicar(c, quita), []);
 assert.deepEqual(aplicar(c, quita), []);
 assert.deepEqual(c, { posters: [], pegatinas: antes.pegatinas, trazos: [] });
});

test('el mismo id no entra dos veces, aunque llegue con otra n', () => {
 const c = vacio();
 poner(c, poster, Number.MAX_SAFE_INTEGER / 2);
 poner(c, poster, 3);
 assert.equal(c.posters.length, 1);
});

test('las listas van por n aunque las marcas lleguen desordenadas', () => {
 const c = vacio(), pendiente = Number.MAX_SAFE_INTEGER / 2;
 for (const [i, n] of [[1, pendiente], [2, 7], [3, pendiente + 1], [4, 2], [5, 9]]) {
  poner(c, { ...poster, id: id('p', i), s: i }, n);
  poner(c, { ...pegatina, id: id('s', i) }, n);
  poner(c, { ...trazo, id: id('t', i) }, n);
 }
 for (const lista of [c.posters, c.pegatinas, c.trazos]) assert.deepEqual(lista.map(m => m.n), [2, 7, 9, pendiente, pendiente + 1]);
});

test('un póster que toca cuatro montones solo echa a uno', () => {
 const c = vacio();
 // cuatro montones de 10 que no se tocan entre sí y, en medio de los cuatro, uno que los toca a todos
 for (const [k, [s, y]] of [[5, 1], [6, 1], [5, 2], [6, 2]].entries())
  for (let j = 0; j < 10; j++) assert.deepEqual(poner(c, { ...poster, id: id('p', k * 10 + j), s, y }, k * 10 + j + 1), []);
 assert.deepEqual(poner(c, { ...poster, id: id('p', 40), s: 5.5, y: 1.5 }, 100), [id('p', 0)]);
 assert.equal(c.posters.length, 40);
});

/** Lo sigue desde cero, y devuelve también lo que ha salido por los topes. */
function seguir(novedades: Novedad[], s: Seguido = { n: 0, cuadro: vacio() }) {
 const fuera = novedades.flatMap(x => avanzar(s, x));
 return { s, fuera };
}

test('repetir lo que salió por un tope o se quitó no lo devuelve', () => {
 const casos: [string, Novedad[], Novedad][] = [];
 // un póster que salió por el tope
 const p0: Novedad = { n: 1, marca: { ...poster, id: id('p', 0) } };
 casos.push(['póster', [p0, ...Array.from({ length: 9 }, (_, k): Novedad => ({ n: k + 2, marca: { ...poster, id: id('p', k + 1), s: 6 } })),
  { n: 11, marca: { ...poster, id: id('p', 10), s: 5.5 } }], p0]);
 // un trazo que salió por el tope, cuando después se quita otro y vuelve a haber hueco
 const t0: Novedad = { n: 1, marca: { ...trazo, id: id('t', 0) } };
 casos.push(['trazo', [t0, ...Array.from({ length: 300 }, (_, k): Novedad => ({ n: k + 2, marca: { ...trazo, id: id('t', k + 1) } })),
  { n: 302, quita: [id('t', 5)] }], t0]);
 // puesto y quitado
 const puesta: Novedad = { n: 1, marca: pegatina };
 casos.push(['quitado', [puesta, { n: 2, quita: [pegatina.id] }], puesta]);
 for (const [caso, novedades, repetida] of casos) {
  const { s } = seguir(novedades), antes = structuredClone(s);
  assert.ok(![...s.cuadro.posters, ...s.cuadro.pegatinas, ...s.cuadro.trazos].some(m => 'marca' in repetida && m.id === repetida.marca.id), caso);
  assert.deepEqual(avanzar(s, repetida), [], caso);
  assert.deepEqual(s, antes, caso);
 }
});

test('avanzar aplica lo nuevo y apunta su n', () => {
 const s: Seguido = { n: 5, cuadro: vacio() };
 assert.deepEqual(avanzar(s, { n: 5, marca: poster }), []);
 assert.deepEqual(s, { n: 5, cuadro: vacio() });
 avanzar(s, { n: 8, marca: poster });
 assert.equal(s.n, 8);
 assert.deepEqual(ids(s.cuadro.posters), [poster.id]);
});

test('aplicar sobre una copia no toca el cuadro', () => {
 const c = vacio();
 for (const [n, m] of [poster, pegatina, trazo].entries()) poner(c, m, n);
 const antes = structuredClone(c), otra = copia(c);
 assert.deepEqual(otra, c);
 poner(otra, { ...poster, id: id('p', 1) }, 7);
 poner(otra, { ...pegatina, id: id('s', 1) }, 8);
 poner(otra, { ...trazo, id: id('t', 1) }, 9);
 aplicar(otra, { n: 10, quita: [poster.id] });
 assert.deepEqual(c, antes);
});

test('el resultado no depende de recibirlo de golpe, de una en una o con repeticiones', () => {
 const r = azar(7), novedades: Novedad[] = [], puestas: string[] = [], alAzar = <T>(lista: T[]) => lista[Math.floor(r() * lista.length)];
 for (let n = 1; n <= 500; n++) {
  const que = r(), de = id(que < 0.75 ? 't' : que < 0.85 ? 's' : 'p', n);
  if (puestas.length && que >= 0.97) novedades.push({ n, quita: [alAzar(puestas)] });
  else {
   const marca: Marca = que < 0.75 ? { ...trazo, id: de, pieza: id('g', r() < 0.95 ? 1 : 2) }
    : que < 0.85 ? { ...pegatina, id: de, objeto: r() < 0.9 ? 'farola' : 'otra' }
    : { ...poster, id: de, s: 5 + r(), y: 1.5 + r() * 0.2 };
   novedades.push({ n, marca });
   puestas.push(de);
  }
 }
 const { s: deGolpe, fuera } = seguir(novedades);
 for (const prefijo of ['t', 's', 'p']) assert.ok(fuera.some(x => x.startsWith(prefijo)), `ningún tope de ${prefijo}`);

 // cada una, a veces seguida de otra ya recibida
 const repetida = novedades.flatMap((x, k) => (r() < 0.3 ? [x, novedades[Math.floor(r() * (k + 1))]] : [x]));
 assert.ok(repetida.length > novedades.length + 100);
 assert.deepEqual(seguir(repetida), { s: deGolpe, fuera });

 // guardado a medias y, al volver, llega otra vez un tramo de lo que ya tenía
 for (const corte of [60, 250, 420]) {
  const antes = seguir(novedades.slice(0, corte)), guardado = JSON.parse(JSON.stringify(antes.s)) as Seguido;
  const despues = seguir(novedades.slice(corte - 50), guardado);
  assert.deepEqual(despues.s, deGolpe, `corte en ${corte}`);
  assert.deepEqual([...antes.fuera, ...despues.fuera], fuera, `corte en ${corte}`);
 }
});

test('los trazos se reúnen por pieza, en orden', () => {
 const otra = id('g', 2);
 const piezas = piezasDe([
  { ...trazo, id: id('t', 1) }, { ...trazo, id: id('t', 2), pieza: otra, s: 12 }, { ...trazo, id: id('t', 3), color: '#000000' },
 ]);
 const sitio = { edificio: 'e', tramo: 0, y: 1.45, ancho: 3, alto: 1.9, fecha: '', compartida: true };
 const t = { color: '#ff00aa', grosor: 40, puntos: [0, 0, 100, 50] };
 assert.deepEqual(piezas, [
  { ...sitio, id: trazo.pieza, s: 5, trazos: [{ ...t, id: id('t', 1) }, { ...t, id: id('t', 3), color: '#000000' }] },
  { ...sitio, id: otra, s: 12, trazos: [{ ...t, id: id('t', 2) }] },
 ]);
});

// ---------- el sitio ----------

const ZONA: Pick<Zona, 'edificios' | 'pegables'> = {
 edificios: [
  { id: 'e', planta: [[50, 50], [60, 50], [60, 60], [50, 60], [50, 50]], plantas: 3, altura: 9.6 },
  { id: 'largo', planta: [[0, 300], [229, 300], [229, 310], [0, 310], [0, 300]], plantas: 3, altura: 9.6 },
 ],
 pegables: [
  { id: 'farola', tipo: 'farola', p: [199.95, 80], modelo: '', luz: '', posicion: 'real' },
  { id: 'senal', tipo: 'senal', p: [20, 20], rumbo: 0, soporte: 'poste', posicion: 'real', placas: [{ codigo: 'R-101', descripcion: '', alta: '2020-01-01' }] },
 ],
};
const i = indiceDe(ZONA);
test('el índice trae siempre su terreno: llano donde no hay cuestas', () => {
 assert.equal(indiceDe(ZONA).terreno(), LLANO);
});

test('cada marca está donde su pared o su objeto', () => {
 assert.deepEqual(posicionDe(i, poster), [55, 50]);
 assert.deepEqual(posicionDe(i, trazo), [55, 50]);
 // una pegatina, en el pie de su objeto: así el objeto de un borde no tiene dos topes
 assert.deepEqual(posicionDe(i, pegatina), [199.95, 80]);
 assert.deepEqual(posicionDe(i, { ...pegatina, u: Math.PI / 2 }), [199.95, 80]);
});

test('una marca sin sitio se rechaza', () => {
 assert.equal(posicionDe(i, { ...poster, edificio: 'no-existe' }), null);
 assert.equal(posicionDe(i, { ...poster, tramo: 9 }), null);
 assert.equal(posicionDe(i, { ...poster, s: 999 }), null);
 assert.equal(posicionDe(i, { ...poster, s: 0.33 }), null); // habría que correrlo 2 cm
 assert.notEqual(posicionDe(i, { ...poster, s: 0.345 }), null); // medio centímetro, no
 assert.equal(posicionDe(i, { ...pegatina, objeto: 'no-existe' }), null);
 assert.equal(posicionDe(i, { ...pegatina, parte: 'placa:9' }), null);
 assert.equal(posicionDe(i, { ...pegatina, cara: 1 }), null);
 assert.equal(posicionDe(i, { ...pegatina, v: 0.1 }), null);
 assert.equal(posicionDe(i, { ...pegatina, objeto: 'senal', parte: 'placa:0', u: 0.5, v: 0 }), null);
 assert.equal(posicionDe(i, { ...trazo, edificio: 'no-existe' }), null);
 assert.equal(posicionDe(i, { ...trazo, s: 0.1 }), null); // la pieza se saldría de la pared
 assert.equal(posicionDe(i, { ...trazo, s: 9 }), null);
 assert.equal(posicionDe(i, { ...trazo, y: 0.5 }), null); // bajo el suelo
 assert.equal(posicionDe(i, { ...trazo, y: 9 }), null); // por encima del tejado
});

test('en un edificio largo, el cuadro es el de la marca', () => {
 const a = posicionDe(i, { ...poster, edificio: 'largo', s: 5 })!, b = posicionDe(i, { ...poster, edificio: 'largo', s: 224 })!;
 assert.notEqual(cuadroDe(a), cuadroDe(b));
});

test('todo lo que la web deja pegar, el servidor lo acepta', () => {
 const zona = zonaReal(), indice = indiceDe(zona), r = azar(3), entre = (a: number, b: number) => a + r() * (b - a);
 /** Como le llega al servidor: en texto, y pasando por la validación. */
 const acepta = (m: Marca) => {
  const leida = leerMarca(JSON.parse(JSON.stringify(m)));
  assert.ok(leida && posicionDe(indice, leida), JSON.stringify(m));
 };
 let pegatinas = 0;
 for (let k = 0; k < 300; k++) {
  const o = zona.pegables[Math.floor(r() * zona.pegables.length)];
  for (const s of superficies(o)) for (let j = 0; j < 20; j++) {
   const plana = s.tipo === 'plana';
   const sitio = encajar(s, plana ? entre(-0.6, 0.6) : entre(-Math.PI, Math.PI), plana ? entre(-0.6, 0.6) : entre(0, 3), entre(-GIRO_PEGATINA, GIRO_PEGATINA));
   if (!sitio) continue;
   acepta({ ...pegatina, objeto: o.id, parte: s.parte, cara: s.cara, u: sitio.u, v: sitio.v, giro: sitio.giro });
   pegatinas++;
  }
 }
 assert.ok(pegatinas > 10_000, `${pegatinas} pegatinas`);
 let posters = 0;
 for (let k = 0; k < 2000; k++) {
  const e = zona.edificios[Math.floor(r() * zona.edificios.length)];
  for (const t of tramos(e)) {
   const c = colocar(t, entre(0, t.largo), entre(0, 3));
   if (c) { acepta({ ...poster, edificio: e.id, tramo: t.indice, ...c, giro: entre(-GIRO_MAX, GIRO_MAX) }); posters++; }
  }
 }
 assert.ok(posters > 1000, `${posters} pósters`);
 // las zonas de pintar, las que propone la web a quien va por la calle
 const mundo = crearMundo(zona);
 let piezas = 0, mayores = 0;
 for (let k = 0; k < 5000 && piezas < 300; k++) {
  const { eje } = zona.calles[Math.floor(r() * zona.calles.length)], [x, z] = eje[Math.floor(r() * eje.length)];
  const x0 = zonaParaPintar(mundo, [x + entre(-2, 2), z + entre(-2, 2)], [], undefined, entre(-Math.PI, Math.PI));
  if (typeof x0 === 'string') continue;
  const { tramo, s, y, ancho, alto } = x0.sitio;
  acepta({ ...trazo, edificio: tramo.edificio, tramo: tramo.indice, s, y, ancho: ancho!, alto: alto! });
  piezas++;
  if (ancho === 3 && alto === 1.9) mayores++;
 }
 assert.ok(piezas === 300 && mayores > 50, `${piezas} piezas, ${mayores} de 3 × 1,9`);
});
