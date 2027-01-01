// El vecino del balcón: dónde está y cuándo chilla. Ejecutar: node --test --experimental-strip-types src/test/vecino.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Punto } from '../../datos/lib/tipos.ts';
import { AJUSTES } from '../calle/ajustes.ts';
import { crearMundo, libre, sobreCalzada } from '../calle/mundo.ts';
import { crearJugador } from '../calle/fisica.ts';
import { Transeuntes } from '../calle/transeuntes.ts';
import { ALTO_PLANTA, fachadasACalle, trazosFachada } from '../calle/trazos.ts';
import { balconDelVecino, type Debajo, DelBalcon, GRITOS } from '../calle/vecino.ts';
import { zonaReal } from './zonaReal.ts';

const Z = zonaReal(), M = crearMundo(Z), V = AJUSTES.vecino, B = balconDelVecino(Z, M)!, DT = 1 / 20;
const lejos = (a: Punto, b: Punto) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/** A `s` metros a lo largo de la pared y `d` de ella. */
const a = (s: number, d: number): Punto => [B.p[0] + B.normal[1] * s + B.normal[0] * d, B.p[1] - B.normal[0] * s + B.normal[1] * d];
const pinta = (s = 0, normal = B.normal): Debajo => ({ p: a(s, 1), pintas: { p: a(s, 0), normal }, atento: true });
const pasea: Debajo = { p: a(0, 1), pintas: null, atento: true };
function pasar(v: DelBalcon, j: (t: number) => Debajo, s: number): { que: string; t: number }[] {
 const r: { que: string; t: number }[] = [];
 for (let t = 0; t < s; t += DT) for (const que of v.avanzar(DT, j(t))) r.push({ que, t });
 return r;
}

test('vecino: su balcón es uno de los dibujados en una fachada, en la primera planta, con acera debajo', () => {
 assert.ok(B, 'no hay balcón');
 assert.ok(lejos(B.p, V.junto) < V.busca);
 const alto = B.y - M.terreno.cota(...a(0, 1));
 assert.ok(alto > 2.6 && alto < 2 * ALTO_PLANTA, `a ${alto} m`);
 for (const d of [0.6, 1.2, 1.8]) assert.ok(libre(M, a(0, d)) && !sobreCalzada(M, a(0, d)));
 // La losa de las líneas: un trazo horizontal de ±0,72 m a esa altura, centrado en él.
 const cerca = Z.edificios.filter(e => e.planta.some(p => lejos(p, B.p) < 60));
 const losa = fachadasACalle(cerca, Z.calles, M.terreno, Z.vados).some(f => { const l = trazosFachada(f); for (let i = 0; i < l.length; i += 6) if (Math.abs(l[i + 1] - B.y) < 1e-3 && Math.abs(l[i + 4] - B.y) < 1e-3 && lejos([(l[i] + l[i + 3]) / 2, (l[i + 2] + l[i + 5]) / 2], B.p) < 0.05) return true; return false; });
 assert.ok(losa, 'no hay ningún balcón dibujado ahí');
});
test('vecino: si pintas debajo chilla, y si sigues llama; una vez, y luego descansa', () => {
 const v = new DelBalcon(B, () => 0), s = pasar(v, () => pinta(), 60);
 assert.deepEqual(s.map(x => x.que), ['grita', 'llama']);
 assert.ok(Math.abs(s[0].t - V.tarda) < 0.2);
 assert.ok(s[1].t - s[0].t >= V.margen, 'da tiempo a dejarlo');
 assert.deepEqual(pasar(v, () => pinta(), V.descansa - 60), []);
});
test('vecino: si paras tras el aviso no llama', () => {
 const v = new DelBalcon(B, () => 0), s = pasar(v, t => (t < V.tarda + 1 ? pinta() : pasea), 40);
 assert.deepEqual(s.map(x => x.que), ['grita']);
 assert.equal(v.vecino.estado, 'asomado');
});
test('vecino: lejos, en otra pared, sin pintar o con la policía ya en camino, ni caso', () => {
 const v = new DelBalcon(B, () => 0);
 for (const j of [pinta(V.cerca + 0.2), pinta(0, [-B.normal[0], -B.normal[1]]), pasea, { ...pinta(), atento: false }]) assert.deepEqual(pasar(v, () => j, 20), []);
 assert.deepEqual(pasar(new DelBalcon(B, () => 0), () => pinta(V.cerca - 0.2), 3).map(x => x.que), ['grita']);
});
test('vecino: se vuelve hacia ti, pero no da la espalda a la barandilla', () => {
 const v = new DelBalcon(B, () => 0), frente = Math.atan2(B.normal[0], B.normal[1]);
 for (const s of [-3, 3]) { pasar(v, () => pinta(s), 3); assert.ok(Math.abs(Math.atan2(Math.sin(v.vecino.rumbo - frente), Math.cos(v.vecino.rumbo - frente))) < 1.3); }
});
test('vecino: su aviso llega a la gente de cerca, que decide como siempre; a la de lejos, no', () => {
 const x = new Transeuntes(M, () => 0.95, 0), cerca = a(0, 2), de: Punto = a(0, 1);
 x.meter(crearJugador(M, cerca, Math.atan2(B.normal[0], B.normal[1])), 0); // de espaldas: por su cuenta no te vería
 const j = { p: de, delinque: true, atento: true };
 assert.deepEqual(x.avanzar(DT, j), []);
 assert.equal(x.alertar([B.p[0] + 500, B.p[1]], V.oyen), 0);
 assert.equal(x.alertar(B.p, V.oyen), 1);
 assert.deepEqual(x.avanzar(DT, j).map(s => s.tipo), ['visto']);
 const s: string[] = [];
 for (let t = 0; t < 12; t += DT) for (const k of x.avanzar(DT, j)) s.push(k.tipo);
 assert.ok(s.includes('llama') && s.includes('avisa'), s.join());
});
test('vecino: los gritos caben en un letrero y no insultan', () => { for (const g of GRITOS) assert.ok(g.length <= 34 && !/imb|idiot|cabr|put|mierd/i.test(g), g); });
