// El calabozo: tres detenciones en el día de Madrid y a la calle no se vuelve hasta la medianoche de allí, se juegue desde donde se juegue.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AJUSTES } from '../calle/ajustes.ts';
import { type Calabozo, detener, detenerEnLocal, diaDeMadrid, enCalabozo, fichado, guardarCalabozo, horaDeSalida, juntar, leerCalabozo, medianocheDeMadrid } from '../calle/calabozo.ts';

const en = (iso: string) => Date.parse(iso);
const TARDE = en('2026-12-31T18:00:00+01:00');
const libre = (dia = '2026-12-31'): Calabozo => ({ version: 1, dia, detenciones: 0, hasta: null });
function almacen(texto?: string) {
 const x = new Map<string, string>(texto === undefined ? [] : [['k', texto]]);
 return { getItem: (k: string) => x.get(k) ?? null, setItem: (k: string, v: string) => { x.set(k, v); } };
}
/** Hace `f` como si el aparato estuviera en esa zona horaria. */
function desde(zona: string, f: () => void) {
 const antes = process.env.TZ;
 process.env.TZ = zona;
 try { f(); } finally { if (antes === undefined) delete process.env.TZ; else process.env.TZ = antes; }
}

test('el día es el de Madrid, también desde otra zona horaria', () => {
 for (const zona of ['Europe/Madrid', 'America/Mexico_City', 'Asia/Tokyo', 'UTC']) desde(zona, () => {
  assert.equal(diaDeMadrid(en('2026-12-31T23:59:59+01:00')), '2026-12-31', zona);
  assert.equal(diaDeMadrid(en('2027-01-01T00:00:00+01:00')), '2027-01-01', zona);
  assert.equal(medianocheDeMadrid(TARDE), en('2027-01-01T00:00:00+01:00'), zona);
 });
});
test('la medianoche siguiente, también los días en que cambia la hora', () => {
 assert.equal(medianocheDeMadrid(en('2026-07-15T12:00:00+02:00')), en('2026-07-16T00:00:00+02:00'));
 assert.equal(medianocheDeMadrid(en('2026-03-29T12:00:00+02:00')), en('2026-03-30T00:00:00+02:00'));
 assert.equal(medianocheDeMadrid(en('2026-03-28T12:00:00+01:00')), en('2026-03-29T00:00:00+01:00'));
 assert.equal(medianocheDeMadrid(en('2026-10-25T00:30:00+02:00')), en('2026-10-26T00:00:00+01:00'));
 assert.equal(medianocheDeMadrid(en('2027-01-01T00:00:00+01:00')), en('2027-01-02T00:00:00+01:00'), 'justo a medianoche, la del día que empieza');
});
test('a la tercera del día, al calabozo hasta la medianoche', () => {
 assert.equal(AJUSTES.calabozo.detenciones, 3);
 const una = detener(libre(), TARDE), dos = detener(una, TARDE), tres = detener(dos, TARDE);
 assert.deepEqual([una.detenciones, una.hasta, dos.detenciones, dos.hasta], [1, null, 2, null]);
 assert.deepEqual(tres, { version: 1, dia: '2026-12-31', detenciones: 3, hasta: en('2027-01-01T00:00:00+01:00') });
 assert.deepEqual([una, dos, tres].map(c => enCalabozo(c, TARDE)), [false, false, true]);
});
test('en local se ficha a la tercera, pero no hay calabozo: la cuenta vuelve a empezar', () => {
 const l = [1, 2, 3, 4, 5, 6].reduce<Calabozo[]>(a => [...a, detenerEnLocal(a.at(-1) ?? libre(), TARDE)], []);
 assert.deepEqual(l.map(c => c.detenciones), [1, 2, 3, 1, 2, 3]);
 assert.deepEqual(l.map(c => fichado(c)), [false, false, true, false, false, true]);
 assert.ok(l.every(c => c.hasta === null && !enCalabozo(c, TARDE)));
 assert.deepEqual(detenerEnLocal(l[1], Date.parse('2027-01-01T10:00:00+01:00')), { version: 1, dia: '2027-01-01', detenciones: 1, hasta: null }, 'otro día, de cero');
});
test('el tope se puede bajar sin tocar el resto', () => {
 assert.equal(enCalabozo(detener(libre(), TARDE, 1), TARDE), true);
});
test('a medianoche se abre y el contador empieza de cero', () => {
 const tres = [1, 2, 3].reduce(c => detener(c, TARDE), libre()), fin = tres.hasta!;
 assert.equal(enCalabozo(tres, fin - 1), true);
 assert.equal(enCalabozo(tres, fin), false);
 assert.deepEqual(detener(tres, fin), { version: 1, dia: '2027-01-01', detenciones: 1, hasta: null });
 const dos = detener(detener(libre(), TARDE), TARDE);
 assert.equal(detener(dos, fin + 1).detenciones, 1, 'las de ayer no cuentan');
});
test('se guarda y se lee igual; al día siguiente, de cero', () => {
 const a = almacen(), tres = [1, 2, 3].reduce(c => detener(c, TARDE), libre());
 assert.equal(guardarCalabozo(a, 'k', tres), true);
 assert.deepEqual(leerCalabozo(a, 'k', TARDE), tres);
 assert.deepEqual(leerCalabozo(a, 'k', tres.hasta!), libre('2027-01-01'));
});
test('sin almacén, vacío, roto o de otra versión no revienta', () => {
 const roto = { getItem() { throw new Error('no'); }, setItem() { throw new Error('no'); } };
 for (const a of [null, roto, almacen()]) assert.deepEqual(leerCalabozo(a, 'k', TARDE), libre());
 for (const a of [null, roto]) assert.equal(guardarCalabozo(a, 'k', libre()), false);
 const base = { version: 1, dia: '2026-12-31', detenciones: 2, hasta: null };
 for (const x of ['{', '[]', 'null', '7', ...[{ version: 2 }, { detenciones: -1 }, { detenciones: 1.5 }, { detenciones: 'x' }, { hasta: 'mañana' }, { dia: 7 }].map(m => JSON.stringify({ ...base, ...m }))])
  assert.deepEqual(leerCalabozo(almacen(x), 'k', TARDE), libre(), x);
});
test('un «hasta» manipulado no encierra más allá de esta medianoche', () => {
 const x = JSON.stringify({ version: 1, dia: '2026-12-31', detenciones: 3, hasta: 9e15 });
 assert.equal(leerCalabozo(almacen(x), 'k', TARDE).hasta, medianocheDeMadrid(TARDE));
});
test('con cuenta: vale el «hasta» más tardío y no se pierde ninguna detención', () => {
 const fin = medianocheDeMadrid(TARDE), una = detener(libre(), TARDE), tres = [1, 2, 3].reduce(c => detener(c, TARDE), libre());
 assert.deepEqual(juntar(una, { dia: '2026-12-31', detenciones: 3, hasta: fin }, TARDE), tres, 'lo del servidor cierra también aquí');
 assert.deepEqual(juntar(tres, { dia: null, detenciones: 0, hasta: null }, TARDE), tres, 'lo de aquí no lo abre el servidor');
 assert.equal(juntar(una, { dia: '2026-12-31', detenciones: 2, hasta: null }, TARDE).detenciones, 2);
 assert.deepEqual(juntar(una, { dia: '2026-12-30', detenciones: 3, hasta: en('2026-12-31T00:00:00+01:00') }, TARDE), una, 'lo de ayer ya no cuenta');
 assert.equal(juntar(una, { dia: '2026-12-31', detenciones: 0, hasta: null }, TARDE), una, 'si nada cambia, el mismo');
});
test('la hora de salida: a quien juega desde fuera se le dice que es la de Madrid', () => {
 const fin = medianocheDeMadrid(TARDE);
 desde('Europe/Madrid', () => assert.equal(horaDeSalida(fin), '00:00'));
 desde('America/Mexico_City', () => assert.equal(horaDeSalida(fin), '00:00 de Madrid'));
});
