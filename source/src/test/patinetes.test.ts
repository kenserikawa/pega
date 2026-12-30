import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import type { Punto } from '../../datos/lib/tipos.ts';
import { expandirVida } from '../../datos/lib/vida.ts';
import { AJUSTES } from '../calle/ajustes.ts';
import { alLado, Bicis, CLASES, esPatinete, PATINETES } from '../calle/bici.ts';
import { BICIS } from '../calle/bicisMalasana.ts';
import { crearJugador } from '../calle/fisica.ts';
import { obstaculosVida } from '../calle/mobiliario.ts';
import { crearMundo, estorbo, libre, ponerObstaculos, recintoEn, sobreCalzada } from '../calle/mundo.ts';
import { avanzarMontar, bajada, FUERA, subida } from '../calle/montar.ts';
import { PATINETES_MALASANA } from '../calle/patinetesMalasana.ts';
import { BICI, PATINETE, poseBici, posePatinete, poseRecta, poseSubir } from '../calle/poses.ts';
import { RECINTOS, VALLAS } from '../calle/recintosMalasana.ts';
import { Balanceo, ESTILO_BICI, pasoRodar, RODADAS } from '../calle/rodar.ts';
import { zonaReal } from './zonaReal.ts';

const Z = zonaReal(), M = crearMundo(Z, VALLAS, RECINTOS);
ponerObstaculos(M, obstaculosVida(expandirVida(JSON.parse(readFileSync(new URL('../../../assets/zonas/malasana-vida.json', import.meta.url), 'utf8')))));
const VACIO = crearMundo({ ...Z, edificios: [], manzanas: [], calles: Z.calles } as typeof Z);
const lejos = (a: Punto, b: Punto) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const DT = 1 / 60, llano = () => 0;

test('patinetes: menos que bicis, de las dos marcas, en la acera y lejos de cualquier bici', () => {
 assert.ok(PATINETES_MALASANA.length >= 8 && PATINETES_MALASANA.length <= BICIS.length / 2);
 assert.deepEqual([...PATINETES], ['banana', 'pina']);
 assert.ok(PATINETES.every(esPatinete) && !CLASES.some(esPatinete));
 for (const [x, z, rumbo] of PATINETES_MALASANA) {
  const p: Punto = [x, z];
  assert.ok(libre(M, p) && !estorbo(M, p, 0.4) && !sobreCalzada(M, p) && recintoEn(M, p) === null, `${p}`);
  assert.ok(libre(M, alLado(M, p, rumbo)), `${p}: no hay por dónde bajarse`);
  for (const b of BICIS) assert.ok(lejos(p, [b[0], b[1]]) > 15, `${p}: junto a una bici`);
 }
});

/** Rueda recto en un sitio despejado durante `s` segundos. */
function velocidadTras(s: number, v: number, r: typeof RODADAS.bici) {
 let j = crearJugador(VACIO, [Z.cruces[0].p[0], Z.cruces[0].p[1]], 0);
 for (let t = 0; t < s; t += DT) j = { ...pasoRodar(VACIO, j, [0, 1], v, r, DT), p: [...Z.cruces[0].p] as Punto };
 return Math.hypot(j.v[0], j.v[1]);
}
test('patinete: 35 km/h, más que la bici sin esprintar', () => {
 assert.equal(Math.round(AJUSTES.patinete.velocidad * 3.6), 35);
 assert.ok(AJUSTES.patinete.velocidad > AJUSTES.bici.velocidad);
 assert.ok(Math.abs(velocidadTras(4, AJUSTES.patinete.velocidad, RODADAS.patinete) - AJUSTES.patinete.velocidad) < 0.05);
});

test('girar: describe un arco, no pivota; y parado aún se puede dar la vuelta', () => {
 for (const r of [RODADAS.bici, RODADAS.patinete]) {
  let j = { ...crearJugador(VACIO, [...Z.cruces[0].p] as Punto, 0), v: [0, 2.5] as Punto };
  const antes = j.rumbo;
  j = pasoRodar(VACIO, j, [1, 0], 7, r, DT);
  assert.ok((j.rumbo - antes) / DT <= Math.max(2.2, Math.hypot(...j.v) / r.radio!) + 0.05);
  let k = crearJugador(VACIO, [...Z.cruces[0].p] as Punto, 0), t = 0;
  while (Math.abs(Math.atan2(Math.sin(k.rumbo - Math.PI), Math.cos(k.rumbo - Math.PI))) > 0.1 && t < 5) { k = pasoRodar(VACIO, k, [0, -1], 7, r, DT); t += DT; }
  assert.ok(t < 2.2, `tarda ${t} s en dar la vuelta`);
 }
});

/** Un giro sostenido de `w` rad/s a `v` m/s. */
function enCurva(v: number, w: number) {
 const b = new Balanceo(ESTILO_BICI);
 for (let i = 0; i < 90; i++) b.avanzar({ p: [0, 0], rumbo: i * w * DT, velocidad: v }, llano, [BICI.delante, BICI.detras], BICI.radio, DT);
 return b;
}
test('curvas: gira el manillar hacia dentro, más cuanto más despacio, y se inclina poco', () => {
 const rapido = enCurva(9, 1.5), lento = enCurva(2.5, 2.2);
 assert.ok(rapido.giro > 0.15 && lento.giro > rapido.giro && lento.giro <= 0.6);
 assert.ok(enCurva(9, -1.5).giro < -0.15);
 for (const b of [rapido, lento]) assert.ok(b.ladeo < 0 && Math.abs(b.ladeo) <= 0.21, `${b.ladeo}`);
 assert.ok(Math.abs(enCurva(9, 0).giro) < 1e-6);
});
test('curvas: la mano de dentro viene atrás con el puño', () => {
 for (const pose of [(g: number) => poseBici(0, 0, g), posePatinete]) {
  const recto = pose(0), izquierda = pose(0.5);
  assert.equal(recto.codoI, recto.codoD);
  assert.ok(izquierda.codoI > recto.codoI && izquierda.codoD < recto.codoD);
  for (const x of Object.values(izquierda)) assert.ok(Number.isFinite(x));
 }
});

test('dibujo: la dirección gira y el cuadro no; la rueda de delante la sigue', () => {
 const d = new Bicis(4), en = (clase: 'bicimad' | 'reparto' | 'banana' | 'pina', giro: number) => {
  d.poner([{ p: [0, 0], rumbo: 0, clase }], [0, 0], llano, { cual: 0, ladeo: 0, cuesta: 0, vueltas: 0, pedal: 0, giro });
  const de = (n: string, k = 0) => { const m = new THREE.Matrix4(); (d.grupo.getObjectByName(n) as THREE.InstancedMesh).getMatrixAt(k, m); return new THREE.Vector3(0, 0, 1).transformDirection(m); };
  const ruedas = esPatinete(clase) ? 'ruedines' : 'ruedas';
  return { cuadro: de(clase), direccion: de(`${clase}-direccion`), delante: de(ruedas, 0), detras: de(ruedas, 1) };
 };
 for (const clase of [...CLASES, ...PATINETES]) {
  const x = en(clase, 0.5);
  assert.ok(Math.abs(x.cuadro.x) < 1e-6 && Math.abs(x.detras.x) < 1e-6, clase);
  assert.ok(x.direccion.x > 0.4 && x.delante.x > 0.4, clase); // hacia +x: a la izquierda, como crece el rumbo
 }
 d.dispose();
});

test('subir y bajar: del suelo al sillín y vuelta, sin saltos y con los números enteros', () => {
 for (const [clase, tope] of [['bicimad', BICI.sillin + 0.02], ['reparto', BICI.sillin + 0.02], ['banana', 1]] as const) for (const lado of [1, -1] as const) {
  const fin = esPatinete(clase) ? posePatinete(0) : poseBici(0, 0);
  let antes = poseSubir(poseRecta(), fin, clase, 0, lado);
  assert.deepEqual(antes, poseRecta());
  for (let k = 0.02; k <= 1.0001; k += 0.02) {
   const p = poseSubir(poseRecta(), fin, clase, Math.min(1, k), lado);
   for (const n in p) { const a = p[n as keyof typeof p]; assert.ok(Number.isFinite(a) && Math.abs(a - antes[n as keyof typeof p]) < 0.5, `${clase} ${n} en ${k}`); }
   antes = p;
  }
  assert.ok(Math.abs(antes.cadera - tope) < 0.12);
  for (const n in fin) assert.ok(Math.abs(antes[n as keyof typeof fin] - fin[n as keyof typeof fin]) < 1e-9, n);
 }
});
test('subir: se arrima por el lado en que está, la bici se endereza y acaba encima; al bajar, al lado', () => {
 const x = subida({ cual: 3, clase: 'bicimad', de: [1.4, 0.3], rumbo: 2, centro: [0, 0], junto: [FUERA, 0], bici: { rumbo: 0, ladeo: -1.42 }, hacia: 0 });
 assert.equal(x.lado, 1);
 let r = avanzarMontar(x, 0), n = 0, antes = r.p;
 assert.ok(r.velocidad >= 0 && Math.abs(r.bici.ladeo + 1.42) < 1e-6);
 while (!r.acaba && n++ < 200) { r = avanzarMontar(x, DT); assert.ok(lejos(r.p, antes) < 0.12); antes = r.p; }
 assert.ok(n * DT < 1.4 && lejos(r.p, [0, 0]) < 1e-6 && Math.abs(r.rumbo) < 1e-6 && Math.abs(r.bici.ladeo) < 1e-6 && r.k === 1);
 const y = bajada({ cual: 3, clase: 'banana', centro: [0, 0], junto: [-FUERA, 0], rumbo: 0 });
 assert.equal(y.lado, -1);
 r = avanzarMontar(y, 0); n = 0;
 assert.equal(r.k, 1);
 while (!r.acaba && n++ < 200) r = avanzarMontar(y, DT);
 assert.ok(n * DT < 0.7 && lejos(r.p, [-FUERA, 0]) < 1e-6 && r.k === 0);
});
test('sin sitio al lado, se sube y se baja donde está', () => {
 const x = bajada({ cual: 0, clase: 'reparto', centro: [5, 5], junto: [5, 5], rumbo: 1 });
 let r = avanzarMontar(x, 0);
 while (!r.acaba) { r = avanzarMontar(x, DT); assert.ok(lejos(r.p, [5, 5]) < 1e-6); }
});
test('el patinete lleva la tabla por encima de las ruedas y la rueda de delante bajo el manillar', () => {
 assert.ok(PATINETE.tabla > PATINETE.radio && PATINETE.delante > PATINETE.manillar[0]);
});
