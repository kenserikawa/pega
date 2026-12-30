// La policía ante algo grande en la acera: una boca de metro entre ella y tú no puede ser un escondite.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { Punto } from '../../datos/lib/tipos.ts';
import { expandirVida } from '../../datos/lib/vida.ts';
import { crearJugador } from '../calle/fisica.ts';
import { FUENTES } from '../calle/fuentes.ts';
import { BOCAS, enBoca, obstaculosBocas, sinBocas } from '../calle/metro.ts';
import { obstaculosVida } from '../calle/mobiliario.ts';
import { MONUMENTOS, obstaculosMonumentos } from '../calle/monumentos.ts';
import { crearMundo, estorbo, libre, ponerObstaculos, vistaLibre } from '../calle/mundo.ts';
import { Persecucion } from '../calle/persecucion.ts';
import { RECINTOS, VALLAS } from '../calle/recintosMalasana.ts';
import { MUROS } from '../calle/soportes.ts';
import { zonaReal } from './zonaReal.ts';

const M = crearMundo(zonaReal(), VALLAS, RECINTOS, MUROS), DT = 1 / 60;
const VIDA = sinBocas(expandirVida(JSON.parse(readFileSync(new URL('../../../assets/zonas/malasana-vida.json', import.meta.url), 'utf8'))));
ponerObstaculos(M, [...obstaculosMonumentos([...MONUMENTOS, ...FUENTES]), ...obstaculosBocas(), ...obstaculosVida(VIDA)]);

/** Tú, quieto y pegado a la boca; la policía, a la vista por todos los lados. */
function* casos() {
 for (const b of BOCAS) {
  const w = b.ancho / 2 + 0.45, l = b.largo / 2 + 0.45;
  for (const s of [[0, -l], [w, 0], [-w, 0], [w, -1.8], [-w, -1.8], [0, l + 0.6]] as Punto[]) for (const c of [[0, 14], [0, -14], [8, 3], [-8, 3], [6, -8], [-6, -8]] as Punto[]) {
   const yo = enBoca(b, s), el = enBoca(b, c), d = Math.hypot(yo[0] - el[0], yo[1] - el[1]);
   if (libre(M, yo) && libre(M, el) && !estorbo(M, yo, 0.28) && !estorbo(M, el, 0.3) && vistaLibre(M, el, yo, d) >= d - 0.5) yield { que: `${b.p}: tú en ${s}, viene de ${c}`, yo, el };
  }
 }
}
const coge = (x: Persecucion, yo: Punto) => { for (let t = 0; t < 12; t += DT) if (x.avanzar(DT, yo, [0, 0]) === 'atrapado') return true; return false; };

test('un policía solo rodea la boca y te coge', () => {
 const mal: string[] = []; let n = 0;
 for (const { que, yo, el } of casos()) { n++; const x = new Persecucion(M, yo); x.mirar(yo, 0, true); x.desde(crearJugador(M, el, 0)); if (!coge(x, yo)) mal.push(que); }
 assert.ok(n > 100, `${n} casos`);
 assert.deepEqual(mal, []);
});

test('y los dos de una patrulla, también', () => {
 const mal: string[] = [];
 for (const { que, yo, el } of casos()) { const x = new Persecucion(M, yo); x.mirar(yo, 0, true); x.bajar({ p: el, rumbo: 0 }); if (!coge(x, yo)) mal.push(que); }
 assert.deepEqual(mal, []);
});

test('una fila de coches aparcados no es un escondite', () => {
 const mal: string[] = []; let n = 0;
 for (const c of VIDA.coches.filter((_, i) => i % 4 === 0)) for (const l of [-1, 1]) {
  const en = (x: number, z: number): Punto => [c.p[0] + x * Math.cos(c.rumbo) + z * Math.sin(c.rumbo), c.p[1] - x * Math.sin(c.rumbo) + z * Math.cos(c.rumbo)], yo = en(l * 1.3, 0), el = en(-l * 1.4, 9), d = Math.hypot(yo[0] - el[0], yo[1] - el[1]);
  if (!libre(M, yo) || !libre(M, el) || estorbo(M, yo, 0.28) || estorbo(M, el, 0.3) || vistaLibre(M, el, yo, d) < d - 0.5) continue;
  n++; const x = new Persecucion(M, yo); x.mirar(yo, 0, true); x.desde(crearJugador(M, el, 0)); if (!coge(x, yo)) mal.push(`${c.p}, lado ${l}`);
 }
 assert.ok(n > 25, `${n} casos`);
 assert.deepEqual(mal, []);
});
