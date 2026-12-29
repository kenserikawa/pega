import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Punto } from '../../datos/lib/tipos.ts';
import { AJUSTES } from '../calle/ajustes.ts';
import { CORRER } from '../calle/fisica.ts';
import { crearMundo, libre } from '../calle/mundo.ts';
import { enRuta } from '../calle/patrulla.ts';
import { crearRed, rutaHasta } from '../calle/red.ts';
import { Persecucion } from '../calle/persecucion.ts';
import { zonaReal } from './zonaReal.ts';

const Z = zonaReal(), M = crearMundo(Z), RUTA = rutaHasta(crearRed(Z), M, Z.cruces.find(c => c.id === AJUSTES.esquina.cruce)!.p)!;
const PARED: Punto = [81.7, 225.3], OCULTO: Punto = [110, 262], DT = 1 / 60;
const COCHE = enRuta(RUTA, RUTA.cruce);
const dist = (a: Punto, b: Punto) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const nueva = (p = PARED) => { const x = new Persecucion(M, p); x.mirar(p, 0, true); x.bajar(COCHE); return x; };
function correr(x: Persecucion, s: number, donde: (t: number) => Punto, cada?: () => void) {
 for (let t = 0; t < s; t += DT) { const r = x.avanzar(DT, donde(t), [0, 0]); cada?.(); if (r) return { r, t }; }
 return { r: null, t: s };
}

test('persecución: se bajan dos, junto al coche, en sitio libre y sin pisarse', () => {
 const [a, b] = nueva().agentes;
 for (const x of [a, b]) assert.ok(libre(M, x.p) && dist(x.p, COCHE.p) < 3, String(x.p));
 assert.ok(dist(a.p, b.p) > 1);
});
test('persecución: a quien se queda quieto lo alcanzan, sin atravesar nada ni dar saltos', () => {
 const x = nueva();
 let antes = x.agentes.map(a => a.p), max = 0;
 const { r, t } = correr(x, 20, () => PARED, () => { const p = x.agentes.map(a => a.p); p.forEach((q, i) => { max = Math.max(max, dist(q, antes[i])); assert.ok(libre(M, q)); }); antes = p; });
 assert.equal(r, 'atrapado');
 assert.ok(t > 1 && t < 8, `${t} s`);
 assert.ok(max <= AJUSTES.policia.velocidad * DT + 0.02, `${max}`);
});
test('persecución: al que ya no está donde pintaba lo buscan ahí y, sin verlo, se rinden', () => {
 const x = nueva(), { r, t } = correr(x, 30, () => OCULTO);
 assert.equal(r, 'perdido');
 assert.ok(Math.abs(t - AJUSTES.policia.sinVerte) < 1.5, `${t} s`);
});
test('persecución: siguen el rastro al doblar la esquina', () => {
 // Corre de la pared a la calle de la Luna por donde se puede, más despacio que ellos: que lo pierdan de vista no lo salva.
 const x = nueva(COCHE.p), fin: Punto = OCULTO;
 const { r } = correr(x, 20, t => { const k = Math.min(1, (t * 3) / dist(COCHE.p, fin)); return [COCHE.p[0] + (fin[0] - COCHE.p[0]) * k, COCHE.p[1] + (fin[1] - COCHE.p[1]) * k]; });
 assert.equal(r, 'atrapado');
});
test('persecución: salen más rápidos que tú y, cansados, van más despacio', () => {
 const { velocidad, cansado } = AJUSTES.policia;
 assert.ok(velocidad > CORRER && cansado < CORRER);
});
test('persecución: `cerca` son los metros al más próximo, y levanta la porra al llegar', () => {
 const x = nueva();
 correr(x, 20, () => PARED);
 assert.ok(x.cerca(PARED) < 1);
 assert.ok(x.agentes.some(a => a.porra > 0.5));
});
test('persecución: acabada, vuelven al coche por donde vinieron', () => {
 const x = nueva();
 correr(x, 20, () => PARED);
 let t = 0;
 for (; t < 40 && !x.volver(DT); t += DT);
 assert.ok(t > 0.5 && t < 20, `${t} s`);
 assert.equal(x.agentes.length, 0);
});
test('detención: uno a cada lado, mirándolo, y los dos dan porrazos sin ir a la vez', () => {
 const x = nueva();
 correr(x, 20, () => PARED);
 const sitios = x.puestos!.map(q => [...q] as Punto);
 const golpes = [0, 0], antes = [0, 0];
 let juntos = 0;
 for (let t = 0; t < AJUSTES.detencion; t += DT) {
  x.reducir(DT, PARED);
  const g = x.agentes.map(a => a.golpe);
  g.forEach((v, i) => { if (v > 0.9 && antes[i] <= 0.9) golpes[i]++; antes[i] = v; });
  if (g[0] > 0.9 && g[1] > 0.9) juntos++;
 }
 assert.ok(golpes.every(n => n >= 2), String(golpes));
 assert.equal(juntos, 0);
 const [a, b] = x.agentes;
 sitios.forEach((q, i) => assert.ok(dist(q, x.agentes[i].p) < 0.4, 'acaban donde se dijo al cogerte'));
 assert.ok(dist(a.p, b.p) > 0.9, `${dist(a.p, b.p)}`);
 for (const q of [a, b]) {
  assert.ok(dist(q.p, PARED) > 0.5 && dist(q.p, PARED) < 1.2, `${dist(q.p, PARED)}`);
  const giro = Math.atan2(PARED[0] - q.p[0], PARED[1] - q.p[1]) - q.rumbo;
  assert.ok(Math.cos(giro) > 0.95);
 }
});

// ---------- las latas que se les tiran ----------

test('persecución: un policía aturdido no se mueve, ni ve ni coge, y el otro sigue', () => {
 const x = nueva(), s = AJUSTES.latas.aturde;
 correr(x, 1.5, () => PARED);
 x.aturdir(0, s);
 const quieto = x.agentes[0].p, otro = x.agentes[1].p;
 // El jugador se le pone encima: aturdido no lo coge.
 const { r } = correr(x, 0.5, () => quieto);
 assert.ok(r !== 'atrapado' || dist(x.agentes[1].p, quieto) < AJUSTES.policia.alcance, 'si lo cogen, es el otro');
 const y = nueva();
 correr(y, 1.5, () => PARED);
 y.aturdir(0, s); y.aturdir(1, s);
 // Venían corriendo: frenan en un par de pasos y ahí se quedan.
 correr(y, 0.5, () => PARED);
 const antes = y.agentes.map(a => a.p);
 const fin = correr(y, s - 1, () => PARED);
 assert.equal(fin.r, null, 'aunque estén aturdidos, si sigues a su vista no te pierden');
 y.agentes.forEach((a, i) => assert.ok(dist(a.p, antes[i]) < 0.05, `el ${i} se ha movido ${dist(a.p, antes[i])}`));
 assert.ok(dist(otro, quieto) > 0);
});
test('persecución: pasado el aturdimiento vuelve a correr y a coger', () => {
 const x = nueva();
 correr(x, 1, () => PARED);
 x.aturdir(0, 2); x.aturdir(1, 2);
 const { r, t } = correr(x, 12, () => PARED);
 assert.equal(r, 'atrapado');
 assert.ok(t > 2, `no antes de que se les pase: ${t} s`);
 assert.ok(x.agentes.every(a => !a.aturdido));
});
test('persecución: con los dos aturdidos, quien se quita de su vista los pierde', () => {
 const x = nueva();
 correr(x, 1.5, () => PARED);
 x.aturdir(0, AJUSTES.latas.aturde); x.aturdir(1, AJUSTES.latas.aturde);
 const { r, t } = correr(x, AJUSTES.latas.aturde, () => OCULTO);
 assert.equal(r, 'perdido');
 assert.ok(t < AJUSTES.policia.sinVerte + AJUSTES.policia.intuye + 1.5, `${t} s`);
});

// ---------- tienen cuerpo ----------

const { topar: T } = AJUSTES, FUERA = T.inconsciente + T.levanta;
test('persecución: un policía tumbado con la bici no coge, se levanta al final y vuelve a por ti', () => {
 const x = nueva();
 correr(x, 1, () => PARED);
 x.tumbar(0, [0, 4]); x.tumbar(1, [0, 4]);
 assert.ok(x.agentes[0].tirado); assert.deepEqual(x.agentes[0].empujon, [0, 4]);
 const q: Punto = [x.agentes[0].p[0], x.agentes[0].p[1]];
 x.yace(0, q, 1);
 assert.equal(correr(x, T.inconsciente - 0.2, () => q).r, null, 'encima de él y no coge');
 assert.equal(x.agentes[0].levanta, undefined);
 correr(x, 1, () => q);
 const k = x.agentes[0].levanta!; assert.ok(k > 0 && k < 1);
 const { r, t } = correr(x, 12, () => PARED);
 assert.equal(r, 'atrapado'); assert.ok(t > T.levanta - 1);
});
test('persecución: también se tumba a quien ya está aturdido; no a quien trepa, va en moto o ya está en el suelo', () => {
 const x = nueva();
 x.aturdir(0, 10);
 assert.equal(x.tumbar(0, [0, 4]), true); assert.equal(x.tumbar(0, [0, 4]), false); assert.equal(x.tumbar(7, [0, 4]), false);
 const y = new Persecucion(M, PARED); y.mirar(PARED, 0, true);
 y.bajar(COCHE, [], [COCHE, { p: [COCHE.p[0], COCHE.p[1]], rumbo: COCHE.rumbo }]);
 assert.equal(y.tumbar(0, [0, 4]), false);
});
test('persecución: acabada con uno en el suelo, vuelve al coche cuando se levanta, no antes', () => {
 const x = nueva();
 correr(x, 1.5, () => PARED);
 x.tumbar(0, [0, 0]);
 const p = x.agentes[0].p; let t = 0;
 for (; t < T.inconsciente - 1; t += DT) x.volver(DT);
 assert.ok(dist(x.agentes[0].p, p) < 1.2 && x.agentes[0].tirado);
 for (; t < 60 && !x.volver(DT); t += DT);
 assert.ok(t > FUERA && t < 50, `${t} s`); assert.equal(x.agentes.length, 0);
});
test('persecución: si el otro te coge, el que está en el suelo ahí se queda', () => {
 const x = nueva();
 correr(x, 1.5, () => PARED);
 x.tumbar(0, [0, 0]);
 const { r } = correr(x, 10, () => PARED); assert.equal(r, 'atrapado');
 const p = x.agentes[0].p;
 for (let t = 0; t < 2; t += DT) x.reducir(DT, PARED);
 assert.ok(dist(x.agentes[0].p, p) < 0.05); assert.equal(x.agentes[0].golpe, 0);
});
test('persecución: al rozarte con uno se aparta, sin meterse en una pared', () => {
 const x = nueva(), p = x.agentes[0].p;
 x.empujar(0, [0.1, 0]); assert.ok(dist(p, x.agentes[0].p) > 0.05 && libre(M, x.agentes[0].p));
 x.empujar(9, [1, 0]);
});
