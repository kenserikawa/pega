// El metro: que cada boca quepa en su acera, que no se entre andando en el hueco, y que se llegue bien a cada una.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dentro } from '../../datos/lib/plano.ts';
import type { Punto } from '../../datos/lib/tipos.ts';
import { expandirVida } from '../../datos/lib/vida.ts';
import { alLado } from '../calle/bici.ts';
import { FUENTES } from '../calle/fuentes.ts';
import { type Boca, BOCAS, enBoca, ESTACIONES, estacionCerca, llegadaA, obstaculosBocas, porQueNo, REBORDE, sinBocas, vecina } from '../calle/metro.ts';
import { filtrarVida, obstaculosVida } from '../calle/mobiliario.ts';
import { MONUMENTOS, obstaculosMonumentos, pisaMonumento } from '../calle/monumentos.ts';
import { bajadaALaCalle, crearMundo, estorbo, libre, moverCuerpo, ponerObstaculos, recintoEn, sobreCalzada, vistaLibre } from '../calle/mundo.ts';
import { RECINTOS, VALLAS } from '../calle/recintosMalasana.ts';
import { puertaDe, SEDES } from '../calle/sedes.ts';
import { zonaReal } from './zonaReal.ts';

const Z = zonaReal(), VIDA = expandirVida(JSON.parse(readFileSync(new URL('../../../assets/zonas/malasana-vida.json', import.meta.url), 'utf8')));
const mundo = (vida: typeof VIDA) => {
 const m = crearMundo(Z, VALLAS, RECINTOS);
 ponerObstaculos(m, obstaculosVida(vida));
 ponerObstaculos(m, obstaculosMonumentos([...MONUMENTOS, ...FUENTES]));
 return m;
};
const lejos = (a: Punto, b: Punto) => Math.hypot(a[0] - b[0], a[1] - b[1]);

test('diez estaciones, cada una con su nombre', () => {
 assert.equal(ESTACIONES.length, 10);
 for (const k of ['id', 'nombre'] as const) assert.equal(new Set(ESTACIONES.map(e => e[k])).size, 10);
});

test('trece bocas, y ninguna sale ya con el mobiliario', () => {
 assert.equal(BOCAS.length, 13);
 assert.deepEqual(sinBocas(VIDA).metros, []);
 assert.equal(VIDA.metros.length, 13); // no toca lo que le dan
});

/** Los puntos de un rectángulo de una boca, en sus medidas, cada 0,3 m como mucho. */
function* rejilla(b: Boca, x0: number, x1: number, z0: number, z1: number): Generator<Punto> {
 const n = Math.ceil((x1 - x0) / 0.3), m = Math.ceil((z1 - z0) / 0.3);
 for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) yield enBoca(b, [x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * j) / m]);
}

test('cada boca cabe en su acera sin pisar la calzada ni nada, con sitio delante y paso por un costado', () => {
 const m = mundo(sinBocas(filtrarVida(VIDA, p => !pisaMonumento(obstaculosBocas(), p))));
 const acera = (p: Punto) => dentro(p, Z.limite) && libre(m, p) && !sobreCalzada(m, p) && recintoEn(m, p) === null;
 for (const e of ESTACIONES) for (const b of e.bocas) {
  const w = b.ancho / 2, l = b.largo / 2, que = `${e.nombre} ${b.p}`;
  for (const p of rejilla(b, -w, w, -l, l)) assert.ok(acera(p) && !estorbo(m, p, 0.05), `${que}: no cabe en ${p}`);
  for (const p of rejilla(b, -0.7, 0.7, l, l + 1.6)) assert.ok(acera(p) && !estorbo(m, p, 0.2), `${que}: sin sitio delante`);
  assert.ok([1, -1].some(s => [...rejilla(b, s > 0 ? w : -w - 1.2, s > 0 ? w + 1.2 : -w, -l, l)].every(acera)), `${que}: no deja paso`);
  for (const x of Z.pegables) assert.ok(!enRectangulo(b, x.p, 0.2), `${que}: farola o señal en ${x.p}`);
  for (const s of SEDES) { const q = puertaDe(m, s); assert.ok(!q || !enRectangulo(b, q.sale, 0.8), `${que}: tapa una sede`); }
 }
});
const enRectangulo = (b: Boca, p: Punto, mas: number) => {
 const dx = p[0] - b.p[0], dz = p[1] - b.p[1], s = Math.sin(b.rumbo), c = Math.cos(b.rumbo);
 return Math.abs(dx * c - dz * s) < b.ancho / 2 + mas && Math.abs(dx * s + dz * c) < b.largo / 2 + mas;
};

test('a cada estación se llega como quien acaba de subir: delante de su entrada, de espaldas a ella y con calle delante', () => {
 let bien = 0; // las que dejan sitio para que la cámara pase el arco
 const m = mundo(sinBocas(VIDA));
 ponerObstaculos(m, obstaculosBocas());
 for (const e of ESTACIONES) {
  const { p, rumbo } = llegadaA(m, e.bocas[0]), b = e.bocas[0], d = lejos(p, b.p) - b.largo / 2;
  assert.ok(d > 0.99 && d < 2.81 && rumbo === b.rumbo, e.nombre);
  if (d > 2.79) bien++;
  assert.ok(dentro(p, Z.limite) && libre(m, p) && !estorbo(m, p, 0.4) && !sobreCalzada(m, p) && recintoEn(m, p) === null, e.nombre);
  assert.ok(vistaLibre(m, p, [p[0] + Math.sin(rumbo), p[1] + Math.cos(rumbo)], 4) >= 4, `${e.nombre}: pared delante`);
  assert.equal(estacionCerca(p)?.id, e.id);
 }
 assert.equal(bien, 9); // en San Bernardo, a 2 m empieza la calzada
});

test('el metro se coge por delante, no por detrás ni desde el costado de la barandilla', () => {
 for (const e of ESTACIONES) for (const b of e.bocas) {
  const l = b.largo / 2, w = b.ancho / 2;
  assert.equal(estacionCerca(enBoca(b, [0, l + 2.9]))?.id, e.id);
  assert.equal(estacionCerca(enBoca(b, [0, l + 3.1])), null);
  for (const q of [[0, -l - 0.6], [w + 0.6, 0], [-w - 0.6, 0], [w + 0.5, l - 1.5]] as Punto[]) assert.equal(estacionCerca(enBoca(b, q)), null, e.nombre);
 }
});

test('al hueco no se entra andando, desde ningún lado', () => {
 const m = mundo(sinBocas(VIDA));
 ponerObstaculos(m, obstaculosBocas());
 for (const b of BOCAS) for (let k = 0; k < 24; k++) {
  const a = (k / 24) * 2 * Math.PI, r = Math.hypot(b.ancho, b.largo) / 2 + 0.6;
  let p = enBoca(b, [Math.sin(a) * r, Math.cos(a) * r]);
  if (!libre(m, p)) continue;
  for (let i = 0; i < 80; i++) {
   const d = lejos(p, b.p);
   if (d < 0.1) break;
   p = moverCuerpo(m, p, [((b.p[0] - p[0]) / d) * 0.1, ((b.p[1] - p[1]) / d) * 0.1]);
   const dx = p[0] - b.p[0], dz = p[1] - b.p[1], x = dx * Math.cos(b.rumbo) - dz * Math.sin(b.rumbo), z = dx * Math.sin(b.rumbo) + dz * Math.cos(b.rumbo);
   assert.ok(Math.abs(x) > b.ancho / 2 || z < -b.largo / 2 || z > b.largo / 2 - REBORDE, `${b.p}: dentro, en ${x}, ${z}`);
  }
 }
});

test('nadie aparece dentro: ni al bajar del aire encima de una boca ni al bajarse de la bici contra su murete', () => {
 const m = mundo(sinBocas(VIDA));
 ponerObstaculos(m, obstaculosBocas());
 for (const b of BOCAS) {
  const fuera = (p: Punto) => { const dx = p[0] - b.p[0], dz = p[1] - b.p[1], x = dx * Math.cos(b.rumbo) - dz * Math.sin(b.rumbo), z = dx * Math.sin(b.rumbo) + dz * Math.cos(b.rumbo); return Math.abs(x) > b.ancho / 2 || z < -b.largo / 2 || z > b.largo / 2 - REBORDE; };
  for (const p of rejilla(b, -b.ancho / 2, b.ancho / 2, -b.largo / 2, b.largo / 2)) { const q = bajadaALaCalle(m, p, 0); assert.ok(q && fuera(q.p), `${b.p}: baja dentro, en ${q?.p}`); }
  for (const s of [-1, 1]) for (let z = -b.largo / 2; z < b.largo / 2 - REBORDE; z += 0.4) for (const giro of [0, Math.PI]) {
   const p = enBoca(b, [s * (b.ancho / 2 + 0.3), z]);
   if (libre(m, p)) assert.ok(fuera(alLado(m, p, b.rumbo + giro)), `${b.p}: se baja de la bici dentro`);
  }
 }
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
 const lista = ESTACIONES.map(e => ({ id: e.id, p: e.bocas[0].p })), flechas: Punto[] = [[0, -1], [0, 1], [1, 0], [-1, 0]];
 for (const origen of lista) {
  const resto = lista.filter(x => x.id !== origen.id), vistas = new Set([origen.id]), cola = [origen];
  for (let x = cola.pop(); x; x = cola.pop()) for (const h of flechas) { const id = vecina(x.p, h, resto); if (id && !vistas.has(id)) { vistas.add(id); cola.push(lista.find(y => y.id === id)!); } }
  assert.equal(vistas.size, 10, `desde ${origen.id}: ${[...vistas]}`);
 }
});
