// Desde el aire se acerca hasta 150 m hacia el punto bajo el ratón o los dedos, y al alejarse la vista se recentra.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { type Aire, type Barrio, type Caja, acercarHacia, cruceMasCercano, limitarCentro, reencuadrar, vistaMovida, volverAUltima, zoomMinimo } from '../calle/aire.ts';

const C: Caja = [[-500, -500], [500, 500]];
const B: Barrio = { caja: C, limite: [[-500, -500], [500, -500], [500, 500], [-500, 500], [-500, -500]] };
// En forma de L: la esquina de arriba a la izquierda (x < -100, z > 100) está vacía, como los huecos de la caja de Malasaña.
const L: Barrio = { caja: C, limite: [[-500, -500], [500, -500], [500, 500], [-100, 500], [-100, 100], [-500, 100], [-500, -500]] };
const D = 1000; // distancia de la vista inicial: zoom mínimo 0,15
const aire = (zoom: number, centro: [number, number], giro = 0): Aire => ({ giro, zoom, centro });
const cerca = (a: number, b: number) => Math.abs(a - b) < 1e-9;

test('zoomMinimo: 150 m sea cual sea la vista inicial, nunca más de 1', () => {
 assert.ok(cerca(zoomMinimo(1000), 0.15));
 assert.ok(cerca(zoomMinimo(2500), 0.06));
 assert.equal(zoomMinimo(100), 1);
});
test('acercar sin punto: hacia el centro, entre el mínimo y 1,6', () => {
 const a = acercarHacia(aire(1, [0, 0], 0.3), 0.01, null, B, D);
 assert.ok(cerca(a.zoom, 0.15), String(a.zoom));
 assert.deepEqual(a.centro, [0, 0]);
 assert.equal(a.giro, 0.3);
 assert.equal(acercarHacia(aire(1, [0, 0]), 100, null, B, D).zoom, 1.6);
});
test('acercar hacia un punto: ese punto se queda quieto', () => {
 const a = acercarHacia(aire(1, [0, 0]), 0.5, [200, 100], B, D);
 assert.ok(cerca(a.zoom, 0.5));
 assert.ok(cerca(a.centro[0], 100) && cerca(a.centro[1], 50), `${a.centro}`);
});
test('alejarse recentra: desde la vista inicial hacia fuera, centrado', () => {
 const a = acercarHacia(aire(0.2, [400, 0]), 5, [400, 0], B, D);
 assert.ok(cerca(a.zoom, 1));
 assert.deepEqual(a.centro, [0, 0]);
});
test('a medio camino, el centro puede apartarse en proporción', () => {
 const a = acercarHacia(aire(0.15, [480, 0]), 2, null, B, D);
 assert.ok(cerca(a.zoom, 0.3));
 assert.ok(cerca(a.centro[0], (500 * 0.7) / 0.85), String(a.centro[0]));
 assert.equal(a.centro[1], 0);
});
test('hacia un punto fuera del barrio llega a su borde y no pasa', () => {
 let a = aire(1, [0, 0]);
 for (let i = 0; i < 10; i++) a = acercarHacia(a, 0.8, [2000, 0], B, D);
 assert.ok(cerca(a.centro[0], 500), `${a.centro}`);
 assert.equal(a.centro[1], 0);
 assert.ok(cerca(a.zoom, 0.15), String(a.zoom));
});
test('acercando hacia un punto del barrio, ese punto siempre se queda quieto', () => {
 let semilla = 7;
 const azar = () => ((semilla = (semilla * 1103515245 + 12345) % 2147483648) / 2147483648);
 for (let i = 0; i < 2000; i++) {
  const zoom = 0.15 + azar() * 0.85;
  const a = aire(zoom, limitarCentro([azar() * 1000 - 500, azar() * 1000 - 500], zoom, 0.15, B));
  const P: [number, number] = [azar() * 1000 - 500, azar() * 1000 - 500], f = 0.5 + azar() * 0.5;
  const r = acercarHacia(a, f, P, B, D), k = r.zoom / a.zoom;
  assert.ok(cerca(r.centro[0], P[0] + (a.centro[0] - P[0]) * k) && cerca(r.centro[1], P[1] + (a.centro[1] - P[1]) * k), `${i}: ${a.zoom} ${a.centro} ${P} ${f}`);
 }
});
test('alejar hacia un punto también lo deja quieto mientras no toca recentrar', () => {
 const a = acercarHacia(aire(0.3, [100, 0]), 2, [0, 0], B, D);
 assert.ok(cerca(a.zoom, 0.6));
 assert.ok(cerca(a.centro[0], 200) && cerca(a.centro[1], 0), `${a.centro}`);
});
test('hacia una esquina vacía del barrio no se queda mirando a la nada', () => {
 let a = aire(1, [0, 0]);
 for (let i = 0; i < 15; i++) a = acercarHacia(a, 0.8, [-400, 400], L, D);
 assert.ok(cerca(a.zoom, 0.15), String(a.zoom));
 assert.ok(!(a.centro[0] < -100 - 1e-6 && a.centro[1] > 100 + 1e-6), `en el hueco: ${a.centro}`);
});
test('dentro del barrio en L, igual que con la caja', () => {
 const a = acercarHacia(aire(1, [0, 0]), 0.5, [300, -300], L, D);
 assert.ok(cerca(a.centro[0], 150) && cerca(a.centro[1], -150), `${a.centro}`);
});
test('limitarCentro: un punto fuera del barrio va al punto más cercano de su borde', () => {
 const c = limitarCentro([-300, 400], 0.15, 0.15, L);
 assert.ok(cerca(c[0], -100) && cerca(c[1], 400), `${c}`);
});
test('con zoom mínimo 1 (pantalla diminuta) siempre centrado', () => {
 assert.deepEqual(limitarCentro([300, 300], 1, 1, B), [0, 0]);
});

// Con la vista acercada, «Bajar a la calle» baja al cruce más cercano a lo que se mira.
test('cruceMasCercano: el más próximo, aunque esté lejos; sin cruces, ninguno', () => {
 const cruces = [{ id: 1, p: [0, 0] as [number, number] }, { id: 2, p: [100, 0] as [number, number] }];
 assert.equal(cruceMasCercano(cruces, [80, 10])?.id, 2);
 assert.equal(cruceMasCercano([], [80, 10]), null);
 assert.equal(cruceMasCercano([{ id: 3, p: [900, 0] as [number, number] }], [0, 0])?.id, 3);
});
test('vistaMovida: solo si el centro mirado se ha apartado más de 1 m del centro del barrio', () => {
 assert.equal(vistaMovida(aire(1, [0, 0]), C), false);
 assert.equal(vistaMovida(aire(0.5, [0.5, 0]), C), false);
 assert.equal(vistaMovida(aire(0.5, [30, 0]), C), true);
});

// Subir con la vista acercada pone el centro encima de donde estabas: bajar sin tocar nada debe devolverte allí.
test('volverAUltima: si la última posición está igual o más cerca de lo mirado que la alternativa, se vuelve a ella', () => {
 assert.equal(volverAUltima([0, 0], [0, 0], [226, 0]), true);
 assert.equal(volverAUltima([10, 0], [0, 0], [20, 0]), true);
 assert.equal(volverAUltima([300, 0], [0, 0], [280, 0]), false);
 assert.equal(volverAUltima([0, 0], null, [226, 0]), false);
 assert.equal(volverAUltima([0, 0], [400, 0], null), true);
});

// Al girar el móvil cambia la vista inicial, y con ella lo que significa el zoom relativo.
test('reencuadrar: con la vista acercada conserva la distancia (girar el móvil no acerca ni aleja)', () => {
 const a = reencuadrar(aire(0.5, [0, 0]), 1000, 2000, B);
 assert.ok(cerca(a.zoom, 0.25), String(a.zoom)); // 500 m antes y después
});
test('reencuadrar: nunca por debajo de 150 m ni por encima de la vista inicial al acercar', () => {
 assert.ok(cerca(reencuadrar(aire(0.06, [0, 0]), 2500, 1000, B).zoom, 0.15)); // 150 m en vertical → 150 m en horizontal
 assert.ok(cerca(reencuadrar(aire(0.9, [0, 0]), 2000, 1000, B).zoom, 1));
});
test('reencuadrar: sin acercar (zoom 1 o más) sigue viendo todo el barrio', () => {
 assert.equal(reencuadrar(aire(1, [0, 0]), 1000, 2500, B).zoom, 1);
 assert.equal(reencuadrar(aire(1.3, [0, 0]), 1000, 2500, B).zoom, 1.3);
});
test('reencuadrar: el centro vuelve dentro de lo permitido para el zoom nuevo', () => {
 const a = reencuadrar(aire(0.5, [290, 0]), 1000, 600, B); // zoom 0,83 en la pantalla nueva: centro ≤ 500·0,17/0,75
 assert.ok(a.centro[0] <= (500 * (1 - a.zoom)) / (1 - 0.25) + 1e-9, `${a.zoom} ${a.centro}`);
});
