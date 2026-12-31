// Montar y cargar el extintor: las posturas, lo que lleva en las manos y el camino de verdad de la escena, sin dibujar (como en cogidoColgado.test.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';
import * as THREE from 'three';
import type { Punto } from '../../datos/lib/tipos.ts';
import { AJUSTES } from '../calle/ajustes.ts';
import { TOBILLO } from '../calle/cuerpo.ts';
import { formaExtintor } from '../calle/extintorForma.ts';
import { crearJugador } from '../calle/fisica.ts';
import { ManosExtintor, rumboLabor } from '../calle/manosExtintor.ts';
import { crearMundo, libre } from '../calle/mundo.ts';
import { Muneco } from '../calle/muneco.ts';
import { type Pose, poseAndar, poseLabor, poseMontar, poseRecargar, poseReposo } from '../calle/poses.ts';
import { RECINTOS, VALLAS } from '../calle/recintosMalasana.ts';
import { DE_PIE } from '../calle/sentarse.ts';
import { MUROS } from '../calle/soportes.ts';
import { zonaReal } from './zonaReal.ts';

const { animacion: A, cadera: CADERA } = AJUSTES.extintor, NADA = () => {};
const LABORES = [['montar', poseMontar, AJUSTES.extintor.montaje], ['recargar', poseRecargar, AJUSTES.extintor.recarga]] as const;
const distinta = (a: Pose, b: Pose) => Math.max(...Object.keys(a).map(n => Math.abs(a[n as keyof Pose] - b[n as keyof Pose])));

for (const [que, pose, dura] of LABORES) {
 test(`${que}: empieza y acaba en la postura que traía, y sin saltos entre medias`, () => {
  for (const p of [poseReposo(0), poseReposo(9), poseAndar(0.3)]) {
   assert.ok(distinta(pose(p, 0), p) < 1e-9 && distinta(pose(p, 1), p) < 1e-9);
   const n = Math.round(dura * 60);
   for (let i = 1; i <= n; i++) { const d = distinta(pose(p, (i - 1) / n), pose(p, i / n)); assert.ok(d < 0.35, `${d} en ${i / n}`); }
  }
 });
 test(`${que}: a mitad los dos brazos están en otra cosa`, () => {
  const p = poseReposo(9), m = pose(p, 0.5);
  for (const l of ['I', 'D'] as const) assert.ok(Math.abs(m[`brazo${l}`] - p[`brazo${l}`]) + Math.abs(m[`codo${l}`] - p[`codo${l}`]) > 0.5, l);
 });
}
test('montar: con una rodilla en tierra, la muñeca derecha tuerce a un lado y a otro tantas veces como vueltas da, y acaba en un apretón', () => {
 const p = poseReposo(9), giros = Array.from({ length: 400 }, (_, i) => poseMontar(p, 0.24 + (0.52 * i) / 400).giraD), cambios = giros.filter((g, i) => i && Math.sign(g) !== Math.sign(giros[i - 1])).length;
 assert.ok(poseMontar(p, 0.5).cadera < 0.55);
 assert.ok(Math.max(...giros) > 0.4 && Math.min(...giros) < -0.4);
 assert.ok(cambios >= 2 * A.montar.vueltas - 1, `${cambios}`);
 assert.ok(poseMontar(p, 0.83).tronco > poseMontar(p, 0.5).tronco + 0.1);
});

const g = Muneco.crear(new THREE.MeshToonMaterial()); let r = g.next(); while (!r.done) r = g.next();
const muneco = r.value, extintor = new THREE.Mesh(formaExtintor(false), new THREE.MeshToonMaterial()), manos = new ManosExtintor(muneco, extintor);
const en = (que: 'montar' | 'recargar', k: number) => {
 muneco.poner((que === 'montar' ? poseMontar : poseRecargar)(poseReposo(9), k)); muneco.colocar([0, 0, 0], Math.PI / 2); manos.poner(que, k); muneco.grupo.updateMatrixWorld(true);
 const v = () => new THREE.Vector3(), caja = (m: THREE.Mesh) => new THREE.Box3().setFromObject(m, true);
 return { I: muneco.puno('I', v()), D: muneco.puno('D', v()), hombro: muneco.hueso('brazoD').getWorldPosition(v()), pies: (['pieI', 'pieD'] as const).map(n => muneco.hueso(n).getWorldPosition(v()).y), extintor: caja(extintor), cosa: caja(manos.cosa), boca: v().set(0, A.montar.alto, 0).applyMatrix4(extintor.matrixWorld) };
};
test('montar: el extintor, de pie en el suelo y sujeto; la válvula, en su boca y bajo la mano; nada se hunde', () => {
 for (const k of [0.3, 0.5, 0.7, 0.83]) {
  const x = en('montar', k), centro = x.cosa.getCenter(new THREE.Vector3());
  assert.ok(Math.abs(x.extintor.min.y) < 1e-6);
  assert.ok(x.extintor.distanceToPoint(x.I) < 0.05, `izquierda ${x.extintor.distanceToPoint(x.I)}`);
  assert.ok(Math.hypot(centro.x - x.boca.x, centro.z - x.boca.z) < 0.01 && Math.abs(x.cosa.min.y - x.boca.y) <= A.montar.rosca + 1e-6, 'en la boca');
  assert.ok(x.cosa.distanceToPoint(x.D) < 0.08, `derecha ${x.cosa.distanceToPoint(x.D)}`);
 }
 for (let k = 0; k <= 1; k += 0.01) { const x = en('montar', k); assert.ok(Math.min(...x.pies) > TOBILLO - 0.06, `pie a ${Math.min(...x.pies)} en ${k}`); assert.ok(x.extintor.min.y > -0.01, `${x.extintor.min.y} en ${k}`); }
});
test('cargar: el puño del bote va por encima del hombro, y al volcarlo su boca queda sobre la del extintor', () => {
 for (const k of [0.2, 0.45, 0.5, 0.6, 0.75]) assert.ok(en('recargar', k).D.y > en('recargar', k).hombro.y + 0.05, `${k}`);
 const x = en('recargar', 0.5), tapa = new THREE.Vector3(0, 0.24, 0).applyMatrix4(manos.cosa.matrixWorld);
 assert.ok(tapa.y > x.boca.y - 0.01 && tapa.y < x.boca.y + 0.1, `${tapa.y - x.boca.y} por encima`);
 assert.ok(Math.hypot(tapa.x - x.boca.x, tapa.z - x.boca.z) < 0.05, `${Math.hypot(tapa.x - x.boca.x, tapa.z - x.boca.z)} al lado`);
 assert.ok(x.D.y > tapa.y, 'boca abajo');
 assert.ok(x.extintor.distanceToPoint(x.I) < 0.05);
});
test('de lado izquierdo es lo mismo en un espejo: también en las manos', () => {
 for (const que of ['montar', 'recargar'] as const) for (const k of [0.2, 0.5, 0.6, 0.83]) {
  const x = en(que, k), centro = (b: THREE.Box3) => b.getCenter(new THREE.Vector3()), a = [x.D, x.I, centro(x.extintor), centro(x.cosa)];
  muneco.poner(poseLabor(poseReposo(9), que, k, -1)); manos.poner(que, k, -1); muneco.grupo.updateMatrixWorld(true);
  const caja = (m: THREE.Mesh) => centro(new THREE.Box3().setFromObject(m, true)), b = [muneco.puno('I', new THREE.Vector3()), muneco.puno('D', new THREE.Vector3()), caja(extintor), caja(manos.cosa)];
  a.forEach((v, i) => assert.ok(v.clone().setZ(-v.z).distanceTo(b[i]) < 0.025, `${que} ${k} ${i}: ${v.toArray()} y ${b[i].toArray()}`)); // la de pie no es del todo simétrica
 }
 const p = poseAndar(0.3); assert.ok(distinta(poseLabor(p, 'montar', 0.001, -1), p) < 0.01);
});
test('se pone de perfil a la cámara por el camino corto, y al acabar mira a donde miraba', () => {
 assert.equal(rumboLabor(0, 1, 2), 1); assert.equal(rumboLabor(1, 1, 2), 1);
 for (const rumbo of [-3, 0, 3]) for (const lado of [1, -1] as const) { const a = rumboLabor(0.5, rumbo, 0, lado); assert.ok(Math.abs(a - rumbo) <= Math.PI + 1e-9); assert.ok(Math.abs(Math.sin(a) - -lado * Math.sin((A.giro * Math.PI) / 180)) < 1e-9); }
});

// ---------- la escena ----------

Object.assign(globalThis, { matchMedia: () => ({ matches: false }) });
const { outputFiles } = await esbuild.build({ stdin: { contents: "export { Escena } from './escena.ts'; export { ponerQuieto } from './movimiento.ts';", resolveDir: fileURLToPath(new URL('../calle', import.meta.url)), loader: 'ts' }, bundle: true, write: false, format: 'esm', platform: 'node', logLevel: 'silent' });
const { Escena: Clase, ponerQuieto: ponerQuietoEscena } = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString('base64')}`);
const M = crearMundo(zonaReal(), VALLAS, RECINTOS, MUROS), P: Punto = [66.1, 230.1];

/** De pie en la acera con el extintor a la cadera, y `cuadro`: lo que hace la escena en un fotograma con el muñeco y la labor, y la postura que sale. */
function conExtintor(que: 'montar' | 'recargar') {
 assert.ok(libre(M, P));
 const g = Muneco.crear(new THREE.MeshToonMaterial()); let r = g.next(); while (!r.done) r = g.next();
 const muneco = r.value, aCuestas = new THREE.Mesh(formaExtintor(false), new THREE.MeshToonMaterial());
 muneco.llevar('pelvis', aCuestas);
 const e = Object.assign(Object.create(Clase.prototype), {
  camara: { aspect: 1.6 }, mundoHecho: M, mundo: () => M, aqui: () => M, modo: 'calle', modoAhora: 'calle', animacion: null, bajada: null, abajo: false, bici: null, vigilantes: [], porteros: [], guardia: null, caida: 0, agachado: false, creacion: null, cuerda: null, labor: null, latas: 0,
  muneco, aCuestas, manos: null, perfil: { k: 0, camara: 0, lado: 1 }, dibuja: DE_PIE, ojos: 0, vuelta: null, calleActual: { p: P, rumbo: 0, cabeceo: 0 }, jugador: { ...crearJugador(M, P, 0), estado: 'suelo' }, moviendose: false, despertar: NADA,
  llevas: { valvulas: que === 'montar' ? 1 : 0, botes: que === 'recargar' ? 1 : 0, aparato: { estado: 'cargado', montado: que === 'recargar', metros: 0, en: null } },
 });
 e.ponerACuestas();
 let respira = 0; // recién parado, el cuerpo aún se mueve
 const cuadro = (dt = 1 / 60): Pose => {
  const p = e.poseDeLabor(poseReposo((respira += 1 / 60)));
  muneco.poner(p); e.colocarMuneco(); e.ponerEnManos(); e.avanzarLabor(dt);
  return p;
 };
 const enSuSitio = (que: string) => {
  assert.equal(aCuestas.parent, muneco.hueso('pelvis'), que);
  assert.deepEqual([aCuestas.position.toArray(), aCuestas.visible], [CADERA, true], que);
  assert.ok(!e.manos || !e.manos.cosa.visible, `${que}: sin nada en la mano`);
 };
 return { e, muneco, aCuestas, cuadro, enSuSitio };
}

for (const [que, , dura] of LABORES) {
 test(`${que} en la escena: al empezar pasa a las manos, y al cancelar, moverse, volver a empezar y acabar, todo vuelve a su sitio`, () => {
  const { e, muneco, aCuestas, cuadro, enSuSitio } = conExtintor(que), mallas = () => { let n = 0; muneco.grupo.traverse(o => { if ((o as THREE.Mesh).isMesh && o.visible) n++; }); return n; };
  const p = poseReposo(9); assert.equal(e.poseDeLabor(p), p, 'sin labor, la misma'); e.ponerEnManos(); assert.equal(e.manos, null, 'y nada que hacer');
  enSuSitio('antes'); const antes = mallas();
  const aMitad = () => {
   assert.equal(e.laborar(), null);
   for (let i = 0; i < (dura * 60) / 2; i++) cuadro();
   assert.equal(aCuestas.parent, muneco.grupo);
   assert.ok(e.manos.cosa.visible && e.manos.cosa.parent === muneco.grupo);
   assert.equal(mallas(), antes + 1);
  };
  aMitad(); e.laborar(); enSuSitio('cancelada con R');
  aMitad(); e.moviendose = true; cuadro(); cuadro(); assert.equal(e.manos.cosa.visible, false, 'al moverse no hay nada en la mano'); assert.ok(aCuestas.position.distanceTo(new THREE.Vector3(...CADERA).applyQuaternion(muneco.hueso('pelvis').quaternion).add(muneco.hueso('pelvis').position)) < 1e-6, 'y va a la cadera');
  e.moviendose = false; e.laborar(); enSuSitio('tras moverse');
  aMitad(); e.sentarse(true); enSuSitio('con el cuaderno'); assert.equal(e.labor, null); e.dibuja = DE_PIE;
  aMitad(); e.atropello = {}; e.avanzarLabor(1 / 60); enSuSitio('atropellado'); e.atropello = null;
  aMitad(); for (let i = 0; e.labor && i < 400; i++) cuadro();
  enSuSitio('acabada'); assert.equal(mallas(), antes);
  assert.deepEqual([e.llevas.valvulas, e.llevas.botes, e.llevas.aparato.montado], [0, 0, true]);
 });
 test(`${que} con «reducir movimiento»: una postura fija, con todo ya en las manos`, () => {
  ponerQuietoEscena(true);
  try {
   const { e, muneco, cuadro } = conExtintor(que);
   e.laborar(); cuadro();
   const p = cuadro(), sitio = e.manos.cosa.matrix.clone(), rumbo = muneco.grupo.rotation.y;
   assert.ok(distinta(p, poseReposo(9)) > 0.5 && e.manos.cosa.visible);
   for (let i = 0; i < 60; i++) { assert.deepEqual(cuadro(), p); e.manos.cosa.updateMatrix(); assert.ok(i === 0 || e.manos.cosa.matrix.equals(sitio)); sitio.copy(e.manos.cosa.matrix); assert.equal(muneco.grupo.rotation.y, rumbo); }
  } finally { ponerQuietoEscena(false); }
 });
}
test('con una pared a su derecha se pone de perfil por la izquierda; con sitio, por la derecha, menos en una pantalla de pie', () => {
 const a = rumboLabor(0.5, 0, 0, 1), junto = (() => { for (let x = P[0] - 15; x < P[0] + 15; x += 0.1) for (let z = P[1] - 15; z < P[1] + 15; z += 0.1) if (libre(M, [x, z]) && !libre(M, [x + 0.45 * Math.sin(a), z + 0.45 * Math.cos(a)]) && libre(M, [x - 0.45 * Math.sin(a), z + 0.45 * Math.cos(a)])) return [x, z] as Punto; })();
 assert.ok(junto);
 for (const [p, lado] of [[P, 1], [junto, -1]] as const) { const { e, cuadro } = conExtintor('montar'); e.jugador.p = [...p]; e.laborar(); cuadro(); assert.equal(e.perfil.lado, lado); }
 const { e, cuadro } = conExtintor('montar'); e.camara.aspect = 0.46; e.laborar(); cuadro(); assert.equal(e.perfil.lado, -1);
});

// ---------- la pintura que cae y la salida al cancelar ----------

test('cargar: el chorro solo se ve mientras vierte, crece de la boca del bote a la del extintor y se corta por arriba; al montar, nunca', () => {
 const suelo = new THREE.Group(); suelo.add(muneco.grupo);
 const mide = new ManosExtintor(muneco, extintor), c = mide.chorro, largos: [number, number][] = [];
 for (let k = 0; k <= 1.0001; k += 0.005) {
  muneco.poner(poseRecargar(poseReposo(9), k)); mide.poner('recargar', k);
  if (c.visible) largos.push([k, c.scale.y]);
  mide.poner('montar', k); assert.equal(c.visible, false);
 }
 assert.ok(largos[0][0] >= 0.4 && largos.at(-1)![0] <= 0.8 && largos.length > 70, `${largos[0]} ${largos.at(-1)} ${largos.length}`);
 const lleno = Math.max(...largos.map(l => l[1])); assert.ok(lleno > 0.08 && largos[0][1] < lleno / 3 && largos.at(-1)![1] < lleno / 3);
 for (const lado of [1, -1] as const) {
  muneco.poner(poseLabor(poseReposo(9), 'recargar', 0.5, lado)); mide.poner('recargar', 0.5, lado); suelo.updateMatrixWorld(true);
  const en = (m: THREE.Mesh, y: number) => new THREE.Vector3(0, y, 0).applyMatrix4(m.matrixWorld);
  assert.ok(en(c, 1).distanceTo(en(mide.cosa, 0.24)) < 1e-6 && en(c, 0).distanceTo(en(extintor, A.montar.alto)) < 0.03, 'de boca a boca');
 }
 mide.quitar(); assert.equal(c.visible, false);
 let sueltas = 0; c.geometry.addEventListener('dispose', () => sueltas++); (c.material as THREE.Material).addEventListener('dispose', () => sueltas++);
 mide.dispose(); assert.deepEqual([sueltas, c.parent], [2, null]);
});

for (const [que, , dura] of LABORES) for (const como of ['R', 'moverse', 'cuaderno'] as const) test(`${que}, cancelar con ${como}: sale de la postura sin saltos y en ${A.suelta} s está en la de base`, () => {
 const { e, muneco, cuadro, enSuSitio } = conExtintor(que), dt = 1 / 60, base = poseReposo(9), pies = () => { muneco.grupo.updateMatrixWorld(true); return Math.min(...['pieI', 'pieD'].map(n => muneco.hueso(n).getWorldPosition(new THREE.Vector3()).y)) - e.jugador.y; };
 const paso = (): [Pose, number] => { const p = e.salirDeLabor(e.poseDeLabor(base), dt); muneco.poner(p); e.colocarMuneco(); e.ponerEnManos(); e.avanzarLabor(dt); return [p, muneco.grupo.rotation.y]; };
 void cuadro; e.laborar();
 let [antes, giro] = paso(); for (let i = 0; i < dura * 30; i++) [antes, giro] = paso();
 assert.ok(distinta(antes, base) > 0.5);
 if (como === 'R') e.laborar(); else if (como === 'moverse') { e.moviendose = true; e.avanzarLabor(dt); } else e.sentarse(true);
 if (como !== 'moverse') enSuSitio(como);
 const n = Math.ceil(A.suelta / dt) + 1, total = distinta(antes, base);
 for (let i = 0; i < n; i++) {
  const [p, g] = paso();
  assert.ok(distinta(p, antes) < Math.max(0.35, total * 0.2), `salto de ${distinta(p, antes)} en ${i}`); assert.ok(Math.abs(Math.atan2(Math.sin(g - giro), Math.cos(g - giro))) < 0.4);
  assert.ok(pies() > TOBILLO - 0.06, `pie a ${pies()}`); assert.ok(!e.manos.cosa.visible, 'nada en la mano');
  antes = p; giro = g;
 }
 assert.equal(antes, base); assert.equal(e.salida, null); assert.ok(Math.abs(giro + Math.PI / 2 - e.jugador.rumbo) < 1e-9);
});
test('acabar la labor no abre otra salida, y con «reducir movimiento» se corta de golpe', () => {
 const dt = 1 / 60, base = poseReposo(9), corre = (quieto: boolean, hasta: number) => {
  ponerQuietoEscena(quieto);
  try { const { e } = conExtintor('montar'); e.laborar(); for (let i = 0; e.labor && i < hasta; i++) { e.salirDeLabor(e.poseDeLabor(base), dt); e.avanzarLabor(dt); } if (e.labor) e.laborar(); return [e.salida ?? null, e.salirDeLabor(e.poseDeLabor(base), dt) === base]; } finally { ponerQuietoEscena(false); }
 };
 assert.deepEqual(corre(false, 999), [null, true]);
 assert.deepEqual(corre(true, 60), [null, true]);
 assert.notEqual(corre(false, 60)[0], null);
});

// ---------- ronda de revisión ----------

const corto = (x: number) => Math.atan2(Math.sin(x), Math.cos(x)), DT = 1 / 60, GIRAR = 10; // rad/s, el de fisica.ts
/** Un fotograma como el de la calle: la labor, la salida, el cuerpo y las manos. Devuelve hacia dónde mira el cuerpo. */
const fotograma = (x: ReturnType<typeof conExtintor>, base = poseReposo(9)): number => { const p = x.e.salirDeLabor(x.e.poseDeLabor(base), DT); x.muneco.poner(p); x.e.colocarMuneco(); x.e.ponerEnManos(); x.e.avanzarLabor(DT); return x.muneco.grupo.rotation.y + Math.PI / 2; };
const aMedias = (que: 'montar' | 'recargar') => { const x = conExtintor(que), dura = que === 'montar' ? AJUSTES.extintor.montaje : AJUSTES.extintor.recarga; x.e.laborar(); for (let i = 0; i < dura * 30; i++) fotograma(x); return x; };

test('cancelar echando a andar hacia cualquiera de los ocho lados: el cuerpo se vuelve sin latigazos, y acaba mirando a donde va', () => {
 for (const lado of [1, -1] as const) for (let i = 0; i < 8; i++) {
  const x = conExtintor('montar'), { e } = x, meta = (i * Math.PI) / 4, giros: number[] = [];
  e.camara.aspect = lado === 1 ? 1.6 : 0.46;
  e.laborar(); let antes = 0; for (let k = 0; k < 75; k++) antes = fotograma(x);
  assert.equal(e.perfil.lado, lado);
  e.moviendose = true;
  for (let k = 0; k < 40; k++) {
   e.jugador.rumbo += Math.max(-GIRAR * DT, Math.min(GIRAR * DT, corto(meta - e.jugador.rumbo))); // como en fisica.ts
   const g = fotograma(x); giros.push((corto(g - antes) * 180) / Math.PI); antes = g;
  }
  assert.ok(Math.max(...giros.map(Math.abs)) < 40, `lado ${lado}, a ${i * 45}°: ${giros.slice(0, 16).map(Math.round)}`);
  assert.ok(Math.abs(corto(antes - meta)) < 1e-6);
 }
});
test('en lo hondo de la estación, donde se esconde la calle, el chorro se sigue viendo', () => {
 const x = conExtintor('recargar'), { e, muneco } = x, escena = new THREE.Group(), calle = new THREE.Group();
 escena.add(muneco.grupo, calle);
 e.laborar(); for (let i = 0; i < AJUSTES.extintor.recarga * 30; i++) fotograma(x);
 const hoja = () => ({ grupo: undefined, raiz: undefined, malla: undefined, target: undefined });
 Object.defineProperty(e, 'enLoHondo', { value: true });
 Object.assign(e, { escena, jugador: { ...e.jugador, p: [1e4, 1e4] }, estacion: hoja(), sol: hoja(), escupitajos: hoja(), peatones: new Map() });
 const fuera = e.quitarCalle();
 assert.ok(e.manos.chorro.visible && e.manos.chorro.parent === escena);
 assert.deepEqual([calle.visible, fuera.length], [false, 1]);
});
for (const que of ['montar', 'recargar'] as const) test(`${que}: tirar una lata cancela la labor, y la lata sale`, () => {
 const { e, enSuSitio } = aMedias(que);
 Object.assign(e, { alLatas: NADA, latas: 2, entreTiros: 0, tiro: null, reaparicion: null, transeuntes: null, pinta: { color: '#ff5e57', grosor: 20 }, proyectil: { sacar: NADA, grupo: new THREE.Group() }, veo: () => true, aTiro: () => null, deOtro: () => null });
 assert.equal(e.lanzarLata(), 'nadie'); assert.ok(e.labor, 'sin nadie a tiro no se tira nada: sigue');
 e.aTiro = () => ({ id: 7, p: [P[0] + 3, P[1]], y: 0 });
 assert.equal(e.lanzarLata(), 'lanzada');
 assert.deepEqual([e.labor, e.latas, e.tiro.id], [null, 1, 7]); enSuSitio('tras tirarla');
 assert.ok(e.salida);
 // Con el brazo aún en el aire no empieza otra: espera a que lo baje.
 e.laborar(); for (let i = 0; i < 20; i++) e.avanzarLabor(DT); assert.equal(e.labor.t, 0);
 e.tiro.t = 0.4; e.avanzarLabor(DT); assert.ok(e.labor.t > 0);
});
test('abrir el cuaderno por cualquier página cancela la labor, también con el tiempo parado y con «reducir movimiento»', () => {
 for (const quieto of [false, true]) {
  ponerQuietoEscena(quieto);
  try {
   const { e, muneco, enSuSitio } = aMedias('montar'); e.pose = poseReposo(9);
   e.dejarLabor(); enSuSitio('abierto'); assert.equal(e.labor, null);
   if (quieto) { assert.equal(e.salida ?? null, null); assert.ok(Math.abs(corto(muneco.grupo.rotation.y + Math.PI / 2 - e.jugador.rumbo)) < 1e-9, 'ya de frente'); assert.ok(muneco.hueso('pelvis').position.y > 0.8, 'ya de pie'); continue; }
   Object.assign(e, { congeladaEn: 0, despierta: true, ultimoPaso: 0, renderer: { info: { reset: NADA } } });
   let pasos = 0; e.girarCamara = NADA; e.seguirConCamara = () => false; e.pedirDibujo = () => pasos++;
   for (let i = 0; e.salida && i < 60; i++) e.avanzarParado(DT);
   assert.equal(e.salida, null); assert.ok(pasos > 5); assert.ok(muneco.hueso('pelvis').position.y > 0.8);
  } finally { ponerQuietoEscena(false); }
 }
});
test('levantándose aún del cuaderno no se empieza', () => {
 const { e } = conExtintor('montar');
 e.dibuja = { ...DE_PIE, k: 0.4 }; assert.equal(e.laborar(), 'sitio'); assert.equal(e.labor, null);
 e.dibuja = DE_PIE; assert.equal(e.laborar(), null); assert.ok(e.labor);
});
test('al cancelar, lo hecho vuelve a cero: también con «reducir movimiento»', () => {
 for (const quieto of [false, true]) { ponerQuietoEscena(quieto); try { const { e } = aMedias('montar'); assert.ok(e.perfil.k > 0); e.laborar(); assert.equal(e.perfil.k, 0); } finally { ponerQuietoEscena(false); } }
});
test('el extintor a cuestas mide lo que el del suelo, y al montarlo o cargarlo encoge a su tamaño sin salto', () => {
 const T = AJUSTES.extintor.tamanoExtintor;
 for (const que of ['montar', 'recargar'] as const) {
  const { e, aCuestas, cuadro } = conExtintor(que);
  assert.equal(aCuestas.scale.x, T);
  e.laborar();
  let antes = T;
  for (let i = 0; i < 60; i++) { cuadro(); const s = aCuestas.scale.x; assert.ok(s <= antes + 1e-9 && antes - s < 0.05, `${antes} ${s}`); antes = s; }
  assert.ok(Math.abs(antes - 1) < 1e-6, String(antes));
  e.laborar();
  assert.equal(aCuestas.scale.x, T);
 }
});
