import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Punto } from '../../datos/lib/tipos.ts';
import { AJUSTES } from '../calle/ajustes.ts';
import { crearJugador } from '../calle/fisica.ts';
import { crearMundo, libre, recintoEn, salidaDe } from '../calle/mundo.ts';
import { Patrulla } from '../calle/patrulla.ts';
import { RECINTOS, VALLAS } from '../calle/recintosMalasana.ts';
import { crearRed, rutaHasta } from '../calle/red.ts';
import { pasoRodar, RODADAS } from '../calle/rodar.ts';
import { zonaReal } from './zonaReal.ts';

const Z = zonaReal(), M = crearMundo(Z, VALLAS, RECINTOS), RED = crearRed(Z, M), DT = 1 / 30;
const PARED: Punto = [81.7, 225.3], OCULTO: Punto = [110, 262];
const lejos = (a: Punto, b: Punto) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const nueva = (azar = () => 0) => new Patrulla(M, q => rutaHasta(RED, M, salidaDe(M, q) ?? q), azar, [0, 0]);
const en = (p: Punto, bici = false) => ({ p, v: [0, 0] as Punto, creando: false, bici });
function hasta(x: Patrulla, s: number, j: () => ReturnType<typeof en>, parar: (visto: string[]) => boolean, cada?: () => void) {
 const visto: string[] = [];
 let t = 0;
 for (; t < s && !parar(visto); t += DT) { visto.push(...x.avanzar(DT, j())); cada?.(); }
 return { visto, t };
}

test('rodar: acelera, gira poco a poco y no atraviesa paredes', () => {
 let j = crearJugador(M, PARED, 0);
 for (let k = 0; k < 300; k++) {
  const antes = j;
  j = pasoRodar(M, j, [Math.sin(k / 40), Math.cos(k / 40)], 8, RODADAS.bici, DT);
  assert.ok(libre(M, j.p));
  assert.ok(Math.abs(Math.atan2(Math.sin(j.rumbo - antes.rumbo), Math.cos(j.rumbo - antes.rumbo))) <= AJUSTES.bici.rodada.gira * DT + 1e-9);
  assert.ok(lejos(j.p, antes.p) <= 8 * DT + 0.02);
 }
});
test('motos: vienen dos, solo si toca o si vas en bici; si no, el coche', () => {
 for (const [conMotos, bici, son] of [[0, false, false], [0, true, true], [1, false, true]] as const) {
  const x = nueva(); x.conMotos = conMotos; x.avanzar(DT, en(PARED, bici)); x.llamar(PARED);
  hasta(x, 5, () => en(PARED, bici), v => v.includes('aviso'));
  assert.equal(x.estado.motos?.length ?? 0, son ? 2 : 0);
  if (son) assert.ok(lejos(x.estado.motos![0].p, x.estado.motos![1].p) > 2);
 }
});
test('motos: llegan, se bajan para cogerte y se van las dos juntas en sus motos', () => {
 for (const azar of [() => 0, () => 0.99]) {
  const x = nueva(azar); x.conMotos = 1; x.llamar(PARED);
  let antes: Punto[] | null = null, max = 0;
  const mide = () => { const m = x.estado.motos?.map(k => k.p) ?? null; if (m && antes?.length === m.length) m.forEach((p, i) => { max = Math.max(max, lejos(p, antes![i])); }); antes = m; };
  const r = hasta(x, 30, () => en(PARED), v => v.includes('atrapado'), mide);
  assert.deepEqual(r.visto, ['aviso', 'bajan', 'atrapado']);
  hasta(x, 1, () => en(PARED), () => false, mide);
  assert.ok(x.estado.motos!.every(m => m.sola) && x.estado.agentes.length === 2);
  const f = hasta(x, 90, () => en(OCULTO), () => !x.estado.motos && !x.estado.agentes.length && x.estado.fase === 'calma', mide);
  assert.ok(f.t < 85, `se van: ${f.t}`);
  assert.ok(max < 1.6, `sin saltos: ${max}`);
  assert.equal(x.estado.coche, null);
 }
});
test('motos: con una reja en medio se bajan, la saltan a pie y la moto se queda fuera', () => {
 let probados = 0;
 for (const r of RECINTOS.slice(0, 8)) {
  const j = Math.floor(r.filas.length / 2), f = r.filas[j], p: Punto = [(r.x0 + f[0] + Math.floor(f[1] / 2)) / 2, (r.z0 + j) / 2];
  if (!libre(M, p)) continue;
  probados++;
  const x = new Patrulla(M, q => rutaHasta(RED, M, salidaDe(M, q) ?? q), () => 0, [0, 0]); x.conMotos = 1;
  const { visto } = hasta(x, 60, () => ({ ...en(p), creando: true }), v => v.includes('atrapado') || v.includes('escapas'), () => { for (const m of x.estado.motos ?? []) assert.equal(recintoEn(M, m.p), null); });
  assert.ok(visto.includes('atrapado'), `${p}: ${visto}`);
  const g = hasta(x, 120, () => en(r.salidas[0]), () => !x.estado.motos && !x.estado.agentes.length);
  assert.ok(g.t < 119, `${p}: no se van`);
 }
 assert.ok(probados > 4);
});
