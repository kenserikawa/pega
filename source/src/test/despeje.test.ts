import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { expandirVida, vidaVacia } from '../../datos/lib/vida.ts';
import type { Punto } from '../../datos/lib/tipos.ts';
import { AJUSTES } from '../calle/ajustes.ts';
import type { Atlas } from '../calle/caras.ts';
import { corteDe, despejar, despejeEn, despejable, ponerCorte, type Corte } from '../calle/despeje.ts';
import { crearMateriales } from '../calle/estilo.ts';
import { medidas } from '../calle/graffiti.ts';
import { filtrarVida, geometriaVida, obstaculosVida } from '../calle/mobiliario.ts';
import { crearMundo, libre, ponerObstaculos } from '../calle/mundo.ts';
import { construirObjetos } from '../calle/objetos.ts';
import { RECINTOS, VALLAS } from '../calle/recintosMalasana.ts';
import { terrenoDe } from '../calle/terreno.ts';
import { distanciaPintar, puestoParaPintar, zonaParaPintar } from '../calle/zonas.ts';
import { zonaReal } from './zonaReal.ts';

const ATLAS = { textura: null, mascaraLuces: null, celda: () => [0, 0, 1, 1] } as Atlas, D = AJUSTES.despeje;
/** Una pared en z = 0 que mira a +z, con una zona de 2 × 1,5 m a 1,25 m del suelo, y la cámara de frente a 5 m. */
const C: Corte = { centro: [0, 1.25, 0], normal: [0, 1], medio: [1, 0.75] }, CAMARA = [0, 1.25, 5] as const;
const en = (x: number, y: number, z: number, camara: readonly [number, number, number] = CAMARA) => despejeEn([x, y, z], camara, C);

test('despejeEn: un poste delante de la zona se aclara; la pared, la acera, lo de al lado y lo de detrás de la cámara, no', () => {
 assert.equal(en(0, 1.25, 2), D.queda, 'a 2 m de la pared');
 assert.equal(en(0, 1.25, 0.01), D.queda, 'pegado a la pared, pero delante de lo pintado');
 assert.equal(en(0, 1.25, -0.06), 1, 'la pared');
 assert.equal(en(0, 1.25, 0), 1, 'lo pintado');
 assert.equal(en(0, 0, 0.5), 1, 'la acera bajo la zona');
 assert.equal(en(0, 3, 2), 1, 'el poste, por encima de la zona');
 assert.equal(en(2, 1.25, 2), 1, 'a un lado');
 assert.equal(en(0, 1.25, 6), 1, 'detrás de la cámara');
 assert.equal(en(0, 1.25, 5), 1, 'a la altura de la cámara');
});

test('despejeEn: cuenta adónde va la mirada, no dónde está la cosa', () => {
 // A 2,5 m, la mitad del camino: lo que tapa el borde de la zona está a medio metro del centro.
 assert.equal(en(0.45, 1.25, 2.5), D.queda);
 assert.equal(en(0.9, 1.25, 2.5), 1);
 // Con la cámara a un lado, lo que tapa el centro de la zona no está enfrente del centro.
 assert.equal(en(1.5, 1.25, 2.5, [3, 1.25, 5]), D.queda);
 assert.equal(en(0, 1.25, 2.5, [3, 1.25, 5]), 1);
});

test('despejeEn: el borde es suave, dentro del margen, y la fuerza va de nada a todo', () => {
 const y = (m: number) => en(0, 1.25 + (0.75 + m) / 2, 2.5); // lo que tapa a `m` metros por encima de la zona
 assert.equal(y(D.margen - D.borde - 0.001), D.queda);
 assert.equal(y(D.margen + 0.001), 1);
 const medio = y(D.margen - D.borde / 2);
 assert.ok(Math.abs(medio - (1 + D.queda) / 2) < 1e-6, `${medio}`);
 assert.equal(despejeEn([0, 1.25, 2], CAMARA, C, 0), 1);
 assert.ok(Math.abs(despejeEn([0, 1.25, 2], CAMARA, C, 0.5) - (1 + D.queda) / 2) < 1e-9);
});

test('despejable: el corte entra en el sombreador de cada material, sin tocar los de la pared ni el suelo', () => {
 const m = crearMateriales(ATLAS), libs = { MeshToonMaterial: THREE.ShaderLib.toon, MeshBasicMaterial: THREE.ShaderLib.basic } as Record<string, { vertexShader: string; fragmentShader: string }>;
 for (const x of [m.blanco, m.tinta, m.caras, m.luces]) {
  const de = x instanceof THREE.ShaderMaterial ? x : libs[x.type], s = { vertexShader: de.vertexShader, fragmentShader: de.fragmentShader, uniforms: {} as Record<string, unknown> };
  x.onBeforeCompile(s as never, null as never);
  assert.match(s.vertexShader, /vCorte = /); assert.match(s.fragmentShader, /varying vec3 vCorte/); assert.match(s.fragmentShader, /gl_FragColor\.a \*= /);
  assert.ok(s.uniforms.corteFuerza && s.uniforms.corteCentro && s.uniforms.corteNormal && s.uniforms.corteMedio);
 }
 const nada = new THREE.Material().onBeforeCompile;
 for (const k of ['edificio', 'privado', 'muneco'] as const) assert.equal(m[k].onBeforeCompile, nada, k);
 // Los del suelo tienen su dibujo (pavimento.ts), pero no el corte.
 for (const k of ['suelo', 'calzada', 'peatonal', 'cebra'] as const) {
  const s = { vertexShader: THREE.ShaderLib.toon.vertexShader, fragmentShader: THREE.ShaderLib.toon.fragmentShader, uniforms: {} as Record<string, unknown> };
  m[k].onBeforeCompile(s as never, null as never);
  assert.ok(!/corte/i.test(s.vertexShader + s.fragmentShader + Object.keys(s.uniforms)), k);
 }
});

test('despejable: cada material se aclara hasta lo suyo, con el mismo programa que los demás', () => {
 const sombreador = (m: THREE.Material, de: { vertexShader: string; fragmentShader: string } = THREE.ShaderLib.basic) => { const s = { vertexShader: de.vertexShader, fragmentShader: de.fragmentShader, uniforms: {} as Record<string, THREE.IUniform> }; m.onBeforeCompile(s as never, null as never); return s; };
 const poste = despejable(new THREE.MeshBasicMaterial()), cabo = despejable(new THREE.MeshBasicMaterial(), 0.4), a = sombreador(poste), b = sombreador(cabo);
 assert.deepEqual([a.uniforms.corteQueda.value, b.uniforms.corteQueda.value], [D.queda, 0.4]);
 // Three.js elige programa por el texto del sombreador y por esta clave: con una distinta habría que compilar otro.
 assert.deepEqual([b.vertexShader, b.fragmentShader, cabo.customProgramCacheKey()], [a.vertexShader, a.fragmentShader, poste.customProgramCacheKey()]);
 assert.match(a.fragmentShader, /uniform float [^;]*corteQueda/);
 assert.match(a.fragmentShader, /corteFuerza \* \( 1\. - corteQueda \)/);
 // Lo demás del corte es de todos: se mueve de una vez.
 for (const k of ['corteFuerza', 'corteCentro', 'corteNormal', 'corteMedio']) assert.equal(a.uniforms[k], b.uniforms[k], k);
 // Y la misma cuenta, aquí.
 assert.equal(despejeEn([0, 1.25, 2], CAMARA, C, 1, 0.4), 0.4);
 assert.ok(Math.abs(despejeEn([0, 1.25, 2], CAMARA, C, 0.5, 0.4) - 0.7) < 1e-9);
 assert.equal(despejeEn([0, 3, 2], CAMARA, C, 1, 0.4), 1);
 poste.dispose(); cabo.dispose();
});

test('despejar: solo mientras se pinta se dibujan como transparentes, sin recompilar; los que se tiran se olvidan', () => {
 const a = despejable(new THREE.MeshToonMaterial()), v = a.version;
 // Lo que mira Three.js para elegir programa (WebGLPrograms, «opaque»): no puede cambiar al pintar.
 const opaco = () => a.transparent === false && a.blending === THREE.NormalBlending;
 assert.equal(opaco(), false);
 assert.equal(a.transparent, false);
 ponerCorte(C);
 despejar(0.5);
 assert.equal(a.transparent, true);
 assert.equal(a.blending, THREE.NormalBlending);
 assert.equal(opaco(), false);
 const b = despejable(new THREE.MeshBasicMaterial());
 assert.equal(b.transparent, true, 'el que se hace a mitad');
 b.dispose();
 despejar(0);
 assert.equal(a.transparent, false);
 assert.equal(b.transparent, true, 'ya no se toca');
 assert.equal(a.version, v);
 a.dispose();
});

test('en paredes de verdad hay postes y árboles que el corte quita', () => {
 const z = zonaReal(), t = terrenoDe(z), m = crearMundo(z, VALLAS, RECINTOS), vida = expandirVida(JSON.parse(readFileSync(new URL('../../../assets/zonas/malasana-vida.json', import.meta.url), 'utf8')));
 ponerObstaculos(m, obstaculosVida(vida));
 const vistas = new Set<string>(), p3 = new THREE.Vector3(), aspecto = 390 / 844;
 let paredes = 0, conAlgo = 0;
 // Veinte paredes junto a farolas, semáforos y señales, repartidas por el barrio: donde hace falta el corte.
 for (let i = 0; i < z.pegables.length && paredes < 20; i += 37) {
  const o = z.pegables[i].p, desde = ([[1, 0], [-1, 0], [0, 1], [0, -1]] as Punto[]).map(([x, y]): Punto => [o[0] + x, o[1] + y]).find(q => libre(m, q));
  if (!desde) continue;
  const q = zonaParaPintar(m, desde, [], mide => distanciaPintar(aspecto, 65, mide));
  if (typeof q === 'string' || vistas.has(`${q.sitio.tramo.edificio}/${q.sitio.tramo.indice}`)) continue;
  vistas.add(`${q.sitio.tramo.edificio}/${q.sitio.tramo.indice}`);
  paredes++;
  const { camara } = puestoParaPintar(m, q.sitio, desde, distanciaPintar(aspecto, 65, medidas(q.sitio))), corte = corteDe(q.sitio);
  const cerca = (x: Punto) => Math.hypot(x[0] - corte.centro[0], x[1] - corte.centro[2]) < 12;
  const mallas = [geometriaVida({ ...vidaVacia(), ...filtrarVida(vida, cerca) }, t), construirObjetos(z.pegables.filter(x => cerca(x.p)), ATLAS, t).cuerpo];
  let dentro = 0;
  for (const g of mallas) { const pos = g.getAttribute('position'); for (let k = 0; pos && k < pos.count; k++) { p3.fromBufferAttribute(pos, k); if (despejeEn([p3.x, p3.y, p3.z], camara, corte) < 1) dentro++; } }
  if (dentro) conAlgo++;
  // Y la propia pared, nunca: por mucho que se mire de lado.
  const n = corte.normal;
  for (const u of [-1, 0, 1]) for (const v of [-0.7, 0, 0.7]) assert.equal(despejeEn([corte.centro[0] + n[1] * u - n[0] * 0.06, corte.centro[1] + v, corte.centro[2] - n[0] * u - n[1] * 0.06], camara, corte), 1);
 }
 assert.equal(paredes, 20);
 assert.ok(conAlgo >= 3, `solo en ${conAlgo} de ${paredes}`);
});
