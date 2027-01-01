// Pintar desde un tejado: la planta de debajo del borde y lo que sube por encima, sin que el muñeco se baje a la calle.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Edificio, Punto, Zona } from '../../datos/lib/tipos.ts';
import { AJUSTES } from '../calle/ajustes.ts';
import { medidas, type Pieza } from '../calle/graffiti.ts';
import { quePintar } from '../calle/intento.ts';
import { alturaPiso, cabeCamara, crearMundo, libre, type Mundo } from '../calle/mundo.ts';
import { altoDePared, enMundo, franjasDe, pieDe, type Sitio, tramos } from '../calle/pared.ts';
import { RECINTOS, VALLAS } from '../calle/recintosMalasana.ts';
import { MUROS } from '../calle/soportes.ts';
import { enTramo, islaDe, ponerAleros, ponerEscaleras } from '../calle/vertical.ts';
import { distanciaPintar, puestoParaPintar, zonaParaPintar } from '../calle/zonas.ts';
import { zonaReal } from './zonaReal.ts';

const V = AJUSTES.vertical, REAL = zonaReal(), BARRIO = crearMundo(REAL, VALLAS, RECINTOS, MUROS), TRAMOS = REAL.edificios.flatMap(e => tramos(e, BARRIO.terreno));
ponerEscaleras(BARRIO, TRAMOS);
ponerAleros(BARRIO, TRAMOS);
const RUMBOS = Array.from({ length: 8 }, (_, k) => (k * Math.PI) / 4), pide = (z: { ancho: number; alto: number }) => distanciaPintar(16 / 9, 65, z);
const zona = (m: Mundo, p: Punto, y: number, rumbo?: number, piezas: Pieza[] = [], fija = false) => zonaParaPintar(m, p, piezas, pide, rumbo, fija, 0, y);

/** Lo que tiene que cumplir toda zona que se ofrezca a unos pies en `p`, a `y`. */
function bien(m: Mundo, s: Sitio, p: Punto, y: number, que: string) {
 const { alto, ancho } = medidas(s), centro = pieDe(s.tramo, s.s) + s.y, techo = pieDe(s.tramo, s.s) + altoDePared(s.tramo, s.s);
 assert.ok(Math.abs(centro - y) <= 2.5, `${que}: el centro, a ${centro - y} m de los pies`);
 assert.ok(centro + alto / 2 <= techo + 1e-6 && s.y - alto / 2 >= AJUSTES.zona.abajo - 1e-6, `${que}: se sale de la pared`);
 if (techo > y + V.apoyo) assert.ok(centro - alto / 2 >= y, `${que}: la tapa el tejado que se pisa`);
 assert.ok(!franjasDe(m, s.tramo).some(([a, b]) => s.s + ancho / 2 > a + 1e-6 && s.s - ancho / 2 < b - 1e-6), `${que}: pisa la escalera`);
 const puesto = puestoParaPintar(m, s, p, pide(medidas(s)), y, true), { pies, camara } = puesto;
 assert.ok(libre(m, pies, true, y) && Math.abs(alturaPiso(m, pies, y) - y) <= V.apoyo, `${que}: los pies se salen del tejado`);
 const [x, , z] = enMundo(s.tramo, s.s, s.y, 0).centro;
 assert.ok(Math.hypot(pies[0] - x, pies[1] - z) < ancho / 2 + 1.5, `${que}: pinta desde lejos`);
 assert.ok(cabeCamara(m, [camara[0], camara[2]], camara[1], 0.1), `${que}: la cámara, dentro de un edificio`);
}

test('Desde lo alto de las dieciocho escaleras hay dónde pintar, mire a donde mire', () => {
 assert.equal(BARRIO.escaleras!.length, 18);
 for (const e of BARRIO.escaleras!) for (const r of RUMBOS) for (const fija of [false, true]) {
  const q = zona(BARRIO, e.arriba, e.yArriba, r, [], fija), que = `${e.tramo.edificio}, ${r.toFixed(1)}`;
  assert.ok(typeof q === 'object', `${que}: ${q}`);
  assert.ok(q.sitio.y < altoDePared(q.sitio.tramo, q.sitio.s) || pieDe(q.sitio.tramo, q.sitio.s) + q.sitio.y > e.yArriba);
  bien(BARRIO, q.sitio, e.arriba, e.yArriba, que);
 }
});
test('Por los bordes de todos los tejados a los que se llega, lo que se ofrece siempre está bien', () => {
 const vistos = new Set<Edificio>();
 let hay = 0, suben = 0;
 for (const e of BARRIO.escaleras!) for (const x of islaDe(BARRIO, e)) {
  if (vistos.has(x)) continue;
  vistos.add(x);
  const y = BARRIO.terreno.base(x) + x.altura;
  for (const t of tramos(x, BARRIO.terreno)) for (let s = 0.7; s < t.largo; s += 2.3) {
   const p = enTramo(t, s, -0.6);
   if (!libre(BARRIO, p, true, y) || Math.abs(alturaPiso(BARRIO, p, y) - y) > 1e-6) continue;
   for (const r of [Math.atan2(t.normal[0], t.normal[1]), undefined]) {
    const q = zona(BARRIO, p, y, r);
    if (typeof q === 'string') continue;
    hay++;
    if (pieDe(q.sitio.tramo, q.sitio.s) + q.sitio.y > y) suben++;
    bien(BARRIO, q.sitio, p, y, `${x.id}, lado ${t.indice} a ${s.toFixed(1)}`);
   }
  }
 }
 assert.ok(vistos.size > 40 && hay > 500 && suben > 50, `${vistos.size} tejados, ${hay} zonas, ${suben} por encima`);
});

// ---------- en un barrio de prueba ----------

const caja = (id: string, x0: number, z0: number, x1: number, z1: number, altura: number): Edificio => ({ id, planta: [[x0, z0], [x1, z0], [x1, z1], [x0, z1], [x0, z0]], plantas: 4, altura });
// Uno de 12,8 m, otro de 19,2 pegado a él, y otro de 19,2 al otro lado de un callejón de 3 m.
const PRUEBA: Zona = {
 version: 1, id: 'prueba', nombre: 'Prueba', origen: [0, 0], limite: [[0, 0], [200, 0], [200, 200], [0, 200], [0, 0]],
 edificios: [caja('mio', 50, 50, 70, 70, 12.8), caja('alto', 70, 50, 80, 70, 19.2), caja('enfrente', 50, 73, 70, 90, 19.2)],
 calles: [], pegables: [], cruces: [], fuentes: [], peatonales: [], aceras: [],
};
const M = crearMundo(PRUEBA), Y = 12.8, ESTE = Math.PI / 2;
const de = (q: ReturnType<typeof zona>) => { assert.ok(typeof q === 'object', `${q}`); return q; };

test('En mitad de un tejado sin paredes a mano, sigue lejos', () => { for (const r of [undefined, ...RUMBOS]) assert.equal(zona(M, [60, 60], Y, r), 'lejos'); });
test('Asomado al borde, la planta de debajo; a más de 1,2 m de él, nada', () => {
 const { sitio } = de(zona(M, [60, 50.6], Y, Math.PI));
 assert.equal(sitio.tramo.edificio, 'mio');
 assert.ok(Math.abs(sitio.y - medidas(sitio).alto / 2 - (9.6 + AJUSTES.zona.abajo)) < 1e-9, 'la misma altura que colgado en ese nivel');
 assert.equal(zona(M, [60, 51.3], Y, Math.PI), 'lejos');
});
test('La pared del vecino más alto, por encima del tejado que se pisa', () => {
 const { sitio } = de(zona(M, [67, 60], Y, ESTE));
 assert.equal(sitio.tramo.edificio, 'alto');
 assert.ok(sitio.y - medidas(sitio).alto / 2 >= Y);
 assert.equal(zona(M, [65.5, 60], Y, ESTE), 'lejos', 'a más de 4 m');
});
test('La pared de enfrente, con la calle en medio, no', () => {
 const q = zona(M, [60, 69.4], Y, 0);
 assert.ok(typeof q === 'object' && q.sitio.tramo.edificio === 'mio', 'la suya, sí');
 const libreDeLoSuyo = zona(M, [60, 68.9], Y, 0);
 assert.equal(typeof libreDeLoSuyo === 'object' ? libreDeLoSuyo.sitio.tramo.edificio : 'mio', 'mio');
});
test('Lo que ya hay en esa planta se sigue, y lo de la calle ni estorba ni se retoma', () => {
 const { sitio } = de(zona(M, [60, 50.6], Y, Math.PI)), pieza = (id: string, y: number): Pieza => ({ id, edificio: 'mio', tramo: sitio.tramo.indice, s: sitio.s, y, trazos: [], ...medidas(sitio) }) as unknown as Pieza;
 assert.equal(de(zona(M, [60, 50.6], Y, Math.PI, [pieza('alta', sitio.y)])).pieza?.id, 'alta');
 assert.equal(de(zona(M, [60, 50.6], Y, Math.PI, [pieza('calle', 1.4)])).pieza, null);
});
test('quePintar pasa la altura; sin ella, desde un tejado sigue sin verse nada', () => {
 const desde = { p: [60, 50.6] as Punto, rumbo: Math.PI };
 for (const boceto of [true, false]) { const q = quePintar(M, desde, [], new Set(), boceto, pide, 0, null, Y); assert.ok(typeof q === 'object' && q.que === (boceto ? 'boceto' : 'mano') && q.sitio.y > 9); }
 assert.equal(quePintar(M, desde, [], new Set(), false, pide), 'lejos');
});
