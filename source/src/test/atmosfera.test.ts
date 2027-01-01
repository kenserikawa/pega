// El dibujo del suelo y la noche.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { AJUSTES } from '../calle/ajustes.ts';
import { guardarNoche, leerNoche, mascara } from '../calle/barrido.ts';
import type { Atlas } from '../calle/caras.ts';
import { crearMateriales, LUZ_PINTADA, type Materiales } from '../calle/estilo.ts';
import { Cielo, Farolas } from '../calle/noche.ts';
import { DIA, NOCHE, TINTA } from '../calle/paleta.ts';
import { pavimento, piezaEn, ponerPavimento } from '../calle/pavimento.ts';
import { TONO_PAPEL } from '../calle/posteres.ts';
import { terrenoDe } from '../calle/terreno.ts';
import { zonaReal } from './zonaReal.ts';

const ATLAS: Atlas = { textura: null, mascaraLuces: null, celda: () => [0, 0, 1, 1] };
const { suelos, seVe, noche } = AJUSTES.atmosfera, { adoquin, losa } = suelos;
const SUELOS = ['calzada', 'suelo', 'peatonal', 'cebra'] as const;

test('cada suelo es coherente: la junta cabe en la pieza, y el adoquín es más pequeño, más oscuro y con más contraste que la losa', () => {
 for (const [n, s] of Object.entries(suelos)) {
  assert.ok(s.junta < Math.min(...s.pieza) / 4, `${n}: junta ${s.junta}`);
  for (const k of ['cara', 'varia', 'oscuraJunta', 'salteado', 'canto'] as const) assert.ok(s[k] >= 0 && s[k] <= 1, `${n}.${k}`);
  assert.ok(s.cara + s.varia < 0.6, `${n} no se ensucia`);
 }
 assert.ok(Math.max(...adoquin.pieza) < Math.min(...losa.pieza));
 assert.ok(adoquin.oscuraJunta > adoquin.cara + adoquin.varia, 'la junta del adoquín, más oscura que la pieza');
 assert.ok(losa.oscuraJunta < losa.cara, 'la de la losa, más clara');
 assert.ok(losa.varia < adoquin.varia && losa.canto > losa.cara + losa.varia);
 assert.ok(seVe[0] > seVe[1] && seVe[1] >= 2, 'se pierde antes de bajar de dos píxeles');
});

test('piezaEn: qué pieza se pisa y lo que falta para su borde, con las hiladas a soga', () => {
 const en = (x: number, z: number) => piezaEn(x, z, adoquin, 0), cerca = (a: number[], b: number[]) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 1e-9, `${a} ≠ ${b}`));
 assert.deepEqual(en(0.1, 0.05).pieza, [0, 0]);
 cerca(en(0.1, 0.05).borde, [0.1, 0.05]);      // el centro de la primera
 cerca(en(0.2, 0.05).borde, [0, 0.05]);        // en la junta entre dos
 cerca(en(0.2, 0.15).borde, [0.1, 0.05]);      // en la hilada siguiente, ahí cae el centro de una pieza
 assert.deepEqual(en(0.25, 0.15).pieza, [1, 1]);
 cerca(en(-0.1, -0.05).borde, [0, 0.05]);      // también en negativo van alternas
 const g = Math.PI / 2;                        // girado un cuarto, el largo va hacia z
 cerca(piezaEn(-0.05, 0.1, adoquin, g).borde, [0.1, 0.05]);
});

/** El sombreador de un material, como lo recibe Three al compilarlo. */
function sombreador(m: THREE.Material) {
 const s = { vertexShader: THREE.ShaderLib.toon.vertexShader, fragmentShader: THREE.ShaderLib.toon.fragmentShader, uniforms: {} as Record<string, THREE.IUniform> };
 m.onBeforeCompile(s as unknown as THREE.WebGLProgramParametersWithUniforms, null as unknown as THREE.WebGLRenderer);
 return s;
}

test('todos los suelos comparten un solo programa, distinto del de las paredes, sin texturas ni bucles', () => {
 const m = crearMateriales(ATLAS), [a, ...resto] = SUELOS.map(k => sombreador(m[k]));
 for (const b of resto) { assert.equal(b.vertexShader, a.vertexShader); assert.equal(b.fragmentShader, a.fragmentShader); assert.equal(b.uniforms.pavimento, a.uniforms.pavimento); }
 assert.equal(new Set(SUELOS.map(k => m[k].customProgramCacheKey())).size, 1);
 assert.notEqual(m.suelo.customProgramCacheKey(), m.edificio.customProgramCacheKey());
 for (const x of ['pavimento > 0.', 'fwidth', 'outgoingLight = min(']) assert.ok(a.fragmentShader.includes(x), `se ha perdido «${x}»: ¿ha cambiado el sombreador de Three?`);
 assert.ok(a.vertexShader.includes('vSuelo = vec3('));
 const mio = a.fragmentShader.slice(a.fragmentShader.indexOf('if ( pavimento'), a.fragmentShader.indexOf('#include <opaque_fragment>'));
 assert.ok(!/texture|for *\(/.test(mio));
 for (const k of SUELOS) assert.equal(m[k].map, null);
});

test('el dibujo del suelo empieza apagado y se puede quitar del todo en los ajustes', () => {
 assert.equal(pavimento(), 0);
 ponerPavimento(1); assert.equal(pavimento(), 1);
 AJUSTES.atmosfera.pavimento = false;
 ponerPavimento(1); assert.equal(pavimento(), 0);
 AJUSTES.atmosfera.pavimento = true;
 ponerPavimento(0);
});

const escenario = () => {
 const m = crearMateriales(ATLAS), l = { ambiente: new THREE.AmbientLight(DIA.sombra, Math.PI), sol: new THREE.DirectionalLight(DIA.sol, 0.55 * Math.PI), niebla: new THREE.Fog(DIA.papel, 150, 450), tinta: new THREE.Color(TINTA) };
 return { m, l, c: new Cielo(m, l) };
};
/** Todos los colores, intensidades y números de la escena. */
function todo({ m, l, c }: ReturnType<typeof escenario>) {
 const colores = (Object.keys(m) as (keyof Materiales)[]).map(k => { const x = m[k] as unknown as { color?: THREE.Color; uniforms?: Record<string, THREE.IUniform> }; return [k, x.color?.toArray(), x.uniforms && Object.entries(x.uniforms).map(([n, u]) => [n, u.value?.toArray ? u.value.toArray() : typeof u.value === 'number' ? u.value : null])]; });
 return JSON.parse(JSON.stringify([colores, l.ambiente.color, l.ambiente.intensity, l.sol.color, l.sol.intensity, l.niebla.color, l.niebla.near, l.niebla.far, l.tinta, c.papel, c.blanco, c.tinta, c.cebra, LUZ_PINTADA.toArray(), TONO_PAPEL.toArray()]));
}

test('el día y la noche tienen los mismos tonos, todos distintos', () => {
 assert.deepEqual(Object.keys(NOCHE), Object.keys(DIA));
 for (const k of Object.keys(DIA) as (keyof typeof DIA)[]) assert.notEqual(NOCHE[k], DIA[k], k);
});

test('de noche y otra vez de día: todo queda exactamente como estaba', () => {
 const e = escenario(), antes = todo(e), e0 = TONO_PAPEL.g;
 assert.equal(e.c.poner(0), false, 'de día no toca nada');
 assert.deepEqual(todo(e), antes, 'crear el cielo tampoco');
 assert.equal(e.c.poner(1), true);
 assert.notDeepEqual(todo(e), antes);
 assert.equal(`#${e.m.tinta.color.getHexString()}`, NOCHE.tinta);
 assert.equal(`#${e.l.niebla.color.getHexString()}`, NOCHE.papel);
 assert.ok(e.l.ambiente.intensity < Math.PI && e.l.sol.intensity < 0.55 * Math.PI);
 assert.ok(LUZ_PINTADA.r > 1 && TONO_PAPEL.g > e0, 'lo pintado y lo pegado, más claro');
 e.c.poner(0.37);
 e.c.poner(0);
 assert.deepEqual(todo(e), antes);
 e.c.poner(1);
 assert.deepEqual(todo(escenario()), antes, 'y una escena nueva empieza de día, aunque la anterior se cerrara de noche');
});

test('de noche la tinta se lee sobre las paredes', () => {
 const claro = (x: string) => { const c = new THREE.Color(x); return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b; };
 const luz = new THREE.Color(NOCHE.sombra).multiplyScalar(noche.cielo).add(new THREE.Color(NOCHE.sol).multiplyScalar(noche.luna));
 const pared = new THREE.Color(NOCHE.edificio).multiply(luz), contraste = (claro(NOCHE.tinta) + 0.05) / (0.2126 * pared.r + 0.7152 * pared.g + 0.0722 * pared.b + 0.05);
 assert.ok(contraste > 3, contraste.toFixed(2));
});

test('la luz de las farolas es un solo dibujo, apagado de día, sin contorno y con una farola por sitio', () => {
 const z = zonaReal(), t = terrenoDe(z), f = new Farolas(z.pegables, t), g = f.malla.geometry, l = z.pegables.filter(p => p.tipo === 'farola');
 assert.equal(f.malla.visible, false);
 assert.equal(g.groups.length, 0);
 assert.equal(g.instanceCount, l.length);
 assert.ok((g.index!.count / 3) * l.length < 5000, 'triángulos');
 const s = g.getAttribute('sitio');
 l.forEach(({ p: [x, zz] }, i) => { assert.ok(Math.abs(s.getX(i) - x) < 1e-3 && Math.abs(s.getZ(i) - zz) < 1e-3 && Math.abs(s.getY(i) - t.cota(x, zz)) < 1e-3); });
 assert.equal(f.malla.layers.isEnabled(0), false);
 assert.ok(!f.malla.material.depthWrite);
 f.poner(1); assert.ok(f.malla.visible);
 f.poner(0); assert.ok(!f.malla.visible);
 f.dispose();
});

test('el barrido: la máscara lo enseña todo al empezar y nada al acabar', () => {
 const { ms, borde } = AJUSTES.atmosfera.barrido, { imagen, alto } = mascara(borde), paradas = [...imagen.matchAll(/([\d.]+)%/g)].map(m => Number(m[1])), pantallas = parseFloat(alto.split(' ')[1]) / 100;
 assert.ok(ms > 0 && borde > 0);
 assert.deepEqual(paradas, [...paradas].sort((a, b) => a - b));
 assert.ok(Math.abs((paradas[0] / 100) * pantallas - 1) < 1e-3, 'la primera pantalla, transparente');
 assert.ok(Math.abs((1 - paradas.at(-1)! / 100) * pantallas - 1) < 1e-3, 'la última, opaca');
});

test('la noche se recuerda, y la dirección manda sobre lo recordado', () => {
 const m = new Map<string, string>(), a = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
 assert.equal(leerNoche('', a, 'n'), false);
 guardarNoche(a, 'n', true);
 assert.equal(leerNoche('', a, 'n'), true);
 assert.equal(leerNoche('?noche=0', a, 'n'), false);
 guardarNoche(a, 'n', false);
 assert.equal(leerNoche('?noche=1', a, 'n'), true);
 m.set('n', '{roto');
 assert.equal(leerNoche('', a, 'n'), false);
 assert.equal(leerNoche('', null, 'n'), false);
 assert.doesNotThrow(() => guardarNoche({ setItem: () => { throw new Error('lleno'); } }, 'n', true));
});
