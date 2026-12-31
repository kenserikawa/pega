import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AJUSTES } from '../calle/ajustes.ts';
import { cambiarGraffiti, conTrazo, esAlta, esSitioPieza, leerGraffiti, llena, medidas, seSolapanEnAlto, simplificarTrazo, sinPieza, SIN_PIEZAS, type Graffiti, type Pieza, type Trazo } from '../calle/graffiti.ts';

const CLAVE = 'estrato.v2:/pega/:graffiti';
function falso(inicial: Record<string, string> = {}): Storage {
 const m = new Map(Object.entries(inicial));
 return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } } as unknown as Storage;
}
const con = (piezas: unknown[]) => falso({ [CLAVE]: JSON.stringify({ version: 1, piezas }) });
const T: Trazo = { color: '#f96358', grosor: 50, puntos: [0, 0, 120, -40] };
const PUNTO: Trazo = { color: '#16151c', grosor: 20, puntos: [-1000, 750] };
const SITIO = { id: 'g1', edificio: 'e', tramo: 0, s: 5, y: 1.25 };
const P: Pieza = { ...SITIO, fecha: '2026-12-27T10:00:00.000Z', trazos: [T, PUNTO] };

test('graffiti: ida y vuelta, con un trazo de un solo punto', () => {
 const a = falso();
 const r = cambiarGraffiti(a, CLAVE, SIN_PIEZAS, () => ({ version: 1, piezas: [P] }));
 assert.equal(r.resultado, 'guardado');
 assert.deepEqual(leerGraffiti(a, CLAVE), { datos: { version: 1, piezas: [P] }, descartadas: 0, modo: 'disponible' });
});
test('graffiti: lo que mide la zona se guarda con la pieza', () => {
 const a = falso();
 cambiarGraffiti(a, CLAVE, SIN_PIEZAS, g => conTrazo(g, { ...SITIO, ancho: 2.6, alto: 1.9 }, T));
 const [p] = leerGraffiti(a, CLAVE).datos.piezas;
 assert.deepEqual([medidas(p), medidas(P)], [{ ancho: 2.6, alto: 1.9 }, { ancho: 2, alto: 1.5 }]);
});
test('graffiti: sin nada guardado no hay piezas ni aviso', () => {
 assert.deepEqual(leerGraffiti(falso(), CLAVE), { datos: SIN_PIEZAS, descartadas: 0, modo: 'disponible' });
});
test('graffiti: una pieza rota se descarta y las demás siguen', () => {
 const conT = (t: object) => ({ ...P, id: 'g2', trazos: [{ ...T, ...t }] });
 const malas = [
  conT({ puntos: [1] }), conT({ puntos: [] }), conT({ puntos: [0.5, 0] }), conT({ puntos: [5001, 0] }), conT({ puntos: [0, -5001] }),
  conT({ color: 'red' }), conT({ grosor: 0 }), conT({ grosor: 5000 }), conT({ grosor: '50' }), { ...P, id: 'g2', trazos: Array(5001).fill(T) },
  { ...P, id: 'g2', s: null }, { ...P, id: 'g2', tramo: 1.5 }, { ...P, id: 'g2', fecha: 'ayer' }, { ...P, id: 'x' }, { ...P, id: 'g2', ancho: 0 }, { ...P, id: 'g2', alto: '2' }, { ...P, id: 'g2', ancho: 50 }, P /* id repetido */, null,
 ];
 for (const mala of malas) {
  const r = leerGraffiti(con([P, mala]), CLAVE);
  assert.deepEqual([r.datos.piezas, r.descartadas], [[P], 1], JSON.stringify(mala)?.slice(0, 200));
 }
});
test('graffiti: JSON ilegible o de otra versión', () => {
 for (const texto of ['{', '[]', 'null', '{"version":2,"piezas":[]}'])
  assert.deepEqual(leerGraffiti(falso({ [CLAVE]: texto }), CLAVE), { datos: SIN_PIEZAS, descartadas: 1, modo: 'disponible' });
});
test('graffiti: dos pestañas no se pisan', () => {
 const a = falso(), b = { ...SITIO, id: 'g2', s: 9 };
 cambiarGraffiti(a, CLAVE, SIN_PIEZAS, g => conTrazo(g, SITIO, T));
 const r = cambiarGraffiti(a, CLAVE, SIN_PIEZAS, g => conTrazo(g, b, T)); // la otra pestaña aún no sabe de g1
 assert.deepEqual(r.datos.piezas.map(p => p.id), ['g1', 'g2']);
 assert.deepEqual(leerGraffiti(a, CLAVE).datos, r.datos);
});
test('graffiti: sin espacio, el almacén no cambia y el trazo sigue en memoria', () => {
 const lleno = { ...con([P]), setItem() { throw new DOMException('', 'QuotaExceededError'); } } as unknown as Storage;
 const r = cambiarGraffiti(lleno, CLAVE, SIN_PIEZAS, g => conTrazo(g, SITIO, T));
 assert.equal(r.resultado, 'lleno');
 assert.equal(r.datos.piezas[0].trazos.length, 3);
 assert.equal(leerGraffiti(lleno, CLAVE).datos.piezas[0].trazos.length, 2);
});
test('graffiti: sin almacén se trabaja en memoria', () => {
 const uno = cambiarGraffiti(null, CLAVE, SIN_PIEZAS, g => conTrazo(g, SITIO, T));
 const dos = cambiarGraffiti(null, CLAVE, uno.datos, g => conTrazo(g, SITIO, PUNTO));
 assert.equal(dos.resultado, 'sin-guardar');
 assert.equal(dos.datos.piezas[0].trazos.length, 2);
 assert.equal(leerGraffiti(null, CLAVE).modo, 'sin-guardar');
});
test('graffiti: tras quedarse sin espacio, el siguiente trazo no pierde el que solo está en memoria', () => {
 const lleno = { ...con([P]), setItem() { throw new DOMException('', 'QuotaExceededError'); } } as unknown as Storage;
 const uno = cambiarGraffiti(lleno, CLAVE, leerGraffiti(lleno, CLAVE).datos, g => conTrazo(g, SITIO, T));
 const dos = cambiarGraffiti(lleno, CLAVE, uno.datos, g => conTrazo(g, SITIO, T), true);
 assert.equal(dos.datos.piezas[0].trazos.length, 4);
});
test('graffiti: con 300 trazos no entra ninguno más', () => {
 const g: Graffiti = { version: 1, piezas: [{ ...P, trazos: Array(AJUSTES.maxTrazos).fill(T) }] };
 assert.ok(llena(g.piezas[0]));
 assert.equal(conTrazo(g, SITIO, T), g);
 assert.ok(!llena(P));
});
test('graffiti: conTrazo no cambia lo que recibe y sinPieza quita solo esa', () => {
 const g: Graffiti = { version: 1, piezas: [P, { ...P, id: 'g2' }] };
 assert.equal(conTrazo(g, SITIO, T).piezas[0].trazos.length, 3);
 assert.equal(g.piezas[0].trazos.length, 2);
 assert.deepEqual(sinPieza(g, 'g1').piezas.map(p => p.id), ['g2']);
});
test('simplificarTrazo: una recta queda en sus extremos y un punto sigue igual', () => {
 const recta = Array.from({ length: 200 }, (_, i) => [i * 3 + 0.2, i + 0.1]).flat();
 assert.deepEqual(simplificarTrazo(recta), [0, 0, 597, 199]);
 assert.deepEqual(simplificarTrazo([10.4, -3.6]), [10, -4]);
});
test('simplificarTrazo: una esquina se conserva', () => {
 assert.deepEqual(simplificarTrazo([0, 0, 50, 1, 100, 0, 100, 100]), [0, 0, 100, 0, 100, 100]);
});
test('graffiti: afinar las boquillas o el máximo de trazos no borra lo ya pintado', () => {
 const { boquillas, maxTrazos } = AJUSTES;
 AJUSTES.boquillas = [{ ...boquillas[0], grosor: 90 }]; AJUSTES.maxTrazos = 1;
 try { assert.deepEqual(leerGraffiti(con([P]), CLAVE), { datos: { version: 1, piezas: [P] }, descartadas: 0, modo: 'disponible' }); }
 finally { AJUSTES.boquillas = boquillas; AJUSTES.maxTrazos = maxTrazos; }
});
test('graffiti: guardar dos veces seguidas respeta lo que otra pestaña cambió en medio', () => {
 const a = falso(), otro = { ...SITIO, id: 'g2', s: 12 };
 const uno = cambiarGraffiti(a, CLAVE, SIN_PIEZAS, g => conTrazo(g, SITIO, T)).datos;
 a.setItem(CLAVE, JSON.stringify({ version: 1, piezas: [...uno.piezas, { ...P, ...otro }] })); // la otra pestaña
 cambiarGraffiti(a, CLAVE, uno, g => conTrazo(g, SITIO, PUNTO));
 assert.deepEqual(leerGraffiti(a, CLAVE).datos.piezas.map(p => [p.id, p.trazos.length]), [['g1', 2], ['g2', 2]]);
 cambiarGraffiti(a, CLAVE, uno, g => conTrazo(g, SITIO, T)); // sin cambios en medio
 assert.deepEqual(leerGraffiti(a, CLAVE).datos.piezas.map(p => [p.id, p.trazos.length]), [['g1', 3], ['g2', 2]]);
});
test('graffiti: vale a cualquier altura hasta 150 m', () => {
 for (const [y, vale] of [[0, true], [1.25, true], [12, true], [150, true], [150.1, false], [-0.1, false], [NaN, false]] as const) assert.equal(esSitioPieza({ ...SITIO, y }), vale, `${y}`);
 const alta = { ...P, id: 'g2', y: 12 }, r = leerGraffiti(con([P, alta, { ...P, id: 'g3', y: 150.1 }]), CLAVE);
 assert.deepEqual([r.datos.piezas, r.descartadas], [[P, alta], 1]);
});
test('graffiti: lo guardado antes de pintar en alto se lee idéntico', () => {
 const texto = JSON.stringify({ version: 1, piezas: [P, { ...SITIO, id: 'g2', y: 1.45, ancho: 3, alto: 1.9, fecha: P.fecha, trazos: [PUNTO] }] });
 assert.equal(JSON.stringify(leerGraffiti(falso({ [CLAVE]: texto }), CLAVE).datos), texto);
});
test('seSolapanEnAlto: una pieza estorba a lo que le queda encima o debajo sin llegar a separarse', () => {
 const { alto } = AJUSTES.zona;
 assert.ok(seSolapanEnAlto({ y: 1.25 }, 1.25 + alto - 0.01));
 assert.ok(!seSolapanEnAlto({ y: 1.25 }, 1.25 + alto));
});

test('es alta la pieza que pasa del alto de la lata; y la del extintor, con su y, tiene sitio', () => {
 assert.equal(esSitioPieza({ ...SITIO, y: 8, alto: 6 }), true);
 assert.deepEqual([{ alto: 1.9 }, { alto: 2.4 }, {}].map(esAlta), [false, true, false]);
});
