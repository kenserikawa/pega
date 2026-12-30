// Los vados: ni un boquete de calzada suelto, un portón en cada garaje real, y nada aparcado delante.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { SEPARACION } from '../calle/pared.ts';
import { RotulosSedes } from '../calle/rotulosSedes.ts';
import { readFileSync } from 'node:fs';
import type { Punto } from '../../datos/lib/tipos.ts';
import { dentro, distanciaASegmento } from '../../datos/lib/plano.ts';
import { expandirVida } from '../../datos/lib/vida.ts';
import { anteVado } from '../../datos/lib/vados.ts';
import { BICIS } from '../calle/bicisMalasana.ts';
import { vanosDe } from '../calle/casas.ts';
import { PATINETES_MALASANA } from '../calle/patinetesMalasana.ts';
import { bordilloDe, geometriaRebajes, marcaDe } from '../calle/vados.ts';
import { fachadasACalle, trazosFachada } from '../calle/trazos.ts';
import { zonaReal } from './zonaReal.ts';

const Z = zonaReal(), VADOS = Z.vados ?? [];
const area = (r: Punto[]) => Math.abs(r.reduce((s, [x, z], i) => { const [u, w] = r[(i + 1) % r.length]; return s + x * w - u * z; }, 0)) / 2;

test('en el barrio no queda ningún trozo de calzada suelto', () => {
 const sueltos = Z.aceras.flatMap(p => p.slice(1)).filter(h => area(h) < 40);
 assert.deepEqual(sueltos.map(h => `${h[0]}: ${area(h).toFixed(1)} m²`), []);
});

test('cada vado está en la fachada de una casa, y ahí hay un portón y no otra cosa', () => {
 assert.ok(VADOS.length >= 8 && VADOS.length <= 12, `${VADOS.length} vados`);
 const portones = fachadasACalle(Z.edificios, Z.calles, undefined, VADOS).flatMap(f => {
  const l = Math.hypot(f.b[0] - f.a[0], f.b[1] - f.a[1]);
  return vanosDe(f).filter(v => v.bajo === 'garaje').map(v => { assert.ok(trazosFachada(f).length); return [f.a[0] + ((f.b[0] - f.a[0]) * v.centro) / l, f.a[1] + ((f.b[1] - f.a[1]) * v.centro) / l] as Punto; });
 });
 assert.equal(portones.length, VADOS.length);
 for (const v of VADOS) {
  assert.ok(dentro(v.p, Z.limite));
  assert.ok(portones.some(p => Math.hypot(p[0] - v.p[0], p[1] - v.p[1]) < 0.2), `sin portón en ${v.p}`);
 }
});

test('la salida del garaje de San Andrés es un vado, y su rampa ya no es una calle', () => {
 assert.ok(VADOS.some(v => distanciaASegmento([424.1, -313.9], v.p, v.p) < 4));
 assert.ok(!Z.calles.some(c => c.id === 'osm:1276764285'));
});

test('delante de un vado no hay nada aparcado ni ningún mueble', () => {
 const vida = expandirVida(JSON.parse(readFileSync(new URL('../../../assets/zonas/malasana-vida.json', import.meta.url), 'utf8')));
 const mal: string[] = [];
 for (const [clase, lista] of Object.entries(vida)) {
  if (!Array.isArray(lista) || clase === 'locales') continue;
  for (const o of lista as unknown[]) { const p = (Array.isArray(o) ? o : (o as { p?: Punto }).p) as Punto | undefined; if (p && anteVado(VADOS, p)) mal.push(`${clase} en ${p}`); }
 }
 for (const [x, z] of [...BICIS, ...PATINETES_MALASANA]) if (anteVado(VADOS, [x, z])) mal.push(`bici o patinete en ${x},${z}`);
 assert.deepEqual(mal, []);
});

test('la casa de un vado conserva su portal, y sus vecinas siguen dibujadas', () => {
 const fachadas = fachadasACalle(Z.edificios, Z.calles, undefined, VADOS), casas = new Set(fachadas.filter(f => f.garaje !== undefined).map(f => f.casa.semilla));
 for (const s of casas) assert.ok(fachadas.some(f => f.casa.semilla === s && vanosDe(f).some(v => v.bajo === 'portal')), `la casa ${s}, sin portal`);
 // Una fachada de Tudescos que solo daba a la rampa.
 assert.ok(fachadas.some(f => distanciaASegmento([217, 459], f.a, f.b) < 1.2 && Math.hypot(f.b[0] - f.a[0], f.b[1] - f.a[1]) > 8));
});

test('con calzada delante, el bordillo baja; a ras de calle, un recuadro pintado fuera de las casas', () => {
 const rebajes = VADOS.filter(v => bordilloDe(v, Z.aceras)), ras = VADOS.filter(v => !bordilloDe(v, Z.aceras));
 assert.ok(rebajes.length && ras.length);
 assert.equal(geometriaRebajes(VADOS, Z.aceras).getAttribute('position').count, rebajes.length * 12);
 for (const v of ras) for (const p of marcaDe(v).flat()) assert.ok(!Z.edificios.some(e => dentro(p, e.planta)), `${p} dentro de una casa`);
});

test('la placa asoma de la chapa pero queda por detrás de lo que se pinte encima', () => {
 const g = new RotulosSedes([], new THREE.Texture(), VADOS).malla.geometry.getAttribute('position'), n = g.count / VADOS.length;
 VADOS.forEach((v, k) => {
  const fuera = Array.from({ length: n }, (_, i) => (g.getX(k * n + i) - v.p[0]) * Math.sin(v.rumbo) + (g.getZ(k * n + i) - v.p[1]) * Math.cos(v.rumbo));
  assert.ok(Math.max(...fuera) > 0.03 && Math.max(...fuera) < SEPARACION - 0.01, `a ${Math.max(...fuera)} m`);
 });
});
