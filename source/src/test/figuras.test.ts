import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ANDARES, ATUENDOS, colorDeAtuendo, figuraDe, Figuras, SILUETAS } from '../calle/figuras.ts';
import { Muneco } from '../calle/muneco.ts';
import { Peaton } from '../calle/peaton.ts';
import { Policia } from '../calle/policia.ts';
import { Animador, apoyoPaseo, cicloPaseo, type Pose, poseAndarCon } from '../calle/poses.ts';
import { Flota, siluetaDe, SILUETAS as COCHES } from '../calle/turismo.ts';
import { LLANO } from '../calle/terreno.ts';

const material = () => new THREE.MeshToonMaterial({ color: '#e2e2e2' });
function crear(): Muneco { const g = Muneco.crear(material()); let r = g.next(); while (!r.done) r = g.next(); return r.value; }
const jugador = crear();
const camara = new THREE.PerspectiveCamera();
const paseante = { p: [0, 0] as [number, number], y: 0, v: [1.3, 0] as [number, number], vy: 0, rumbo: 0, estado: 'suelo' as const, t: 0, bufer: 0, animo: 'pasea' as const, nota: 0, telefono: 0, dicho: null };

test('la gente: cada cual es siempre el mismo y entre nueve seguidos salen todas las siluetas y al menos cinco ropas y cinco andares', () => {
 assert.deepEqual(figuraDe(7), figuraDe(7));
 for (let desde = 0; desde < 40; desde += 9) {
  const f = Array.from({ length: 9 }, (_, k) => figuraDe(desde + k));
  assert.equal(new Set(f.map(x => x.silueta)).size, SILUETAS.length);
  assert.ok(new Set(f.map(x => x.atuendo)).size >= 5, `ropas desde ${desde}`);
  assert.ok(new Set(f.map(x => x.andar)).size >= 5, `andares desde ${desde}`);
 }
 const tallas = Array.from({ length: 60 }, (_, k) => figuraDe(k).talla * 1.75);
 assert.ok(Math.min(...tallas) > 1.48 && Math.min(...tallas) < 1.6 && Math.max(...tallas) > 1.82 && Math.max(...tallas) < 1.95, `de ${Math.min(...tallas)} a ${Math.max(...tallas)} m`);
});

test('la gente no construye nada suyo: cien transeúntes comparten malla, colores y materiales, y las formas no crecen con ellos', () => {
 const gente = Array.from({ length: 100 }, (_, k) => new Peaton(jugador, k));
 const mallas = (p: Peaton) => { const m: THREE.Mesh[] = []; p.grupo.traverse(o => { if (o instanceof THREE.Mesh) m.push(o); }); return m; };
 const geometrias = new Set(gente.flatMap(p => mallas(p).map(m => m.geometry))), materiales = new Set(gente.flatMap(p => mallas(p).map(m => m.material)));
 assert.equal(materiales.size, 2, 'el de los cuerpos y el de lo que llevan');
 assert.ok(geometrias.size <= ATUENDOS.length + 7 * 6 + 6 + 2, `${geometrias.size} formas para 100`);
 const antes = geometrias.size;
 const mas = Array.from({ length: 100 }, (_, k) => new Peaton(jugador, 100 + k));
 for (const p of mas) for (const m of mallas(p)) geometrias.add(m.geometry);
 assert.ok(geometrias.size - antes <= 6, 'otros cien apenas añaden combinaciones de pelo');
 // La malla vestida es la de todos: mismos vértices, pesos y triángulos; solo cambia el color.
 const cuerpo = gente[0].muneco.grupo.getObjectByProperty('isSkinnedMesh', true) as THREE.SkinnedMesh;
 for (const n of ['position', 'normal', 'skinIndex', 'skinWeight']) assert.equal(cuerpo.geometry.getAttribute(n), jugador.geometria.getAttribute(n), n);
 assert.equal(cuerpo.geometry.getIndex(), jugador.geometria.getIndex());
 assert.notEqual(cuerpo.geometry.getAttribute('color'), jugador.geometria.getAttribute('color'));
 for (const p of [...gente, ...mas]) p.dispose();
});

test('la ropa: todos los vértices llevan color y hay al menos piel, prenda de arriba, de abajo y zapatos', () => {
 for (const a of ATUENDOS) {
  const c = colorDeAtuendo(jugador.geometria, a), vistos = new Set<string>();
  for (let i = 0; i < c.count; i++) vistos.add(`${c.getX(i).toFixed(2)},${c.getY(i).toFixed(2)},${c.getZ(i).toFixed(2)}`);
  assert.ok(vistos.size >= 3 && vistos.size <= 5, `${vistos.size} colores`);
 }
});

test('las tallas: cada cual mide lo suyo y pisa el suelo', () => {
 for (const n of [0, 1, 2, 3]) {
  const p = new Peaton(jugador, n), f = figuraDe(n);
  p.poner(paseante, 0, camara, false);
  p.grupo.updateMatrixWorld(true);
  const cabeza = p.muneco.hueso('cabeza').getWorldPosition(new THREE.Vector3()), pie = p.muneco.hueso('pieD').getWorldPosition(new THREE.Vector3());
  assert.ok(Math.abs(cabeza.y - 1.47 * f.talla) < 0.05 * f.talla, `cabeza de ${n} a ${cabeza.y}`);
  assert.ok(pie.y > 0 && pie.y < 0.2, `pie de ${n} a ${pie.y}`);
  p.dispose();
 }
});

const tobillo = (p: Pose, pie: 'pieI' | 'pieD') => {
 jugador.poner(p);
 jugador.grupo.updateMatrixWorld(true);
 return jugador.hueso(pie).getWorldPosition(new THREE.Vector3());
};
test('los andares: a cualquier velocidad de paseo el pie apoyado no patina, no se hunde y la postura no da saltos', () => {
 jugador.colocar([0, 0, 0], Math.PI / 2);
 for (const a of ANDARES) for (const v of [0.8, 1.1, 1.35, 1.6, 2.2]) {
  const T = cicloPaseo(v, a.zancada), b = apoyoPaseo(v, a.zancada), N = 200;
  assert.ok(b > 0.5, 'andando siempre hay un pie en el suelo');
  for (const [pie, desfase] of [['pieI', 0], ['pieD', 0.5]] as const) {
   let peor = 0;
   for (let k = 2; k / N < b - 0.01; k++) {
    const f = k / N - desfase, d = 1 / N;
    peor = Math.max(peor, Math.abs((tobillo(poseAndarCon(f, v, a), pie).x - tobillo(poseAndarCon(f - d, v, a), pie).x) / (d * T) + v));
   }
   assert.ok(peor <= 0.3, `${a.nombre} a ${v} m/s, ${pie}: patina ${peor} m/s`);
  }
  let antes: Pose | null = null;
  for (let k = 0; k <= N; k++) {
   const p = poseAndarCon(k / N, v, a), bajo = Math.min(tobillo(p, 'pieI').y, tobillo(p, 'pieD').y);
   assert.ok(bajo > 0.05 && bajo < 0.14, `${a.nombre} a ${v}: el pie más bajo a ${bajo}`);
   if (antes) for (const [n, x] of Object.entries(p)) assert.ok(Math.abs(x - antes[n as keyof Pose]) < (n === 'cadera' ? 0.06 : 0.35) * 0.5, `${a.nombre} a ${v}: ${n} salta en ${k}`);
   antes = { ...p };
  }
 }
});

test('los andares se distinguen: no hay dos que lleven los brazos y el paso igual', () => {
 const firma = (k: number) => { const p = poseAndarCon(0.25, 1.3, ANDARES[k]); return [p.brazoD, p.codoD, p.brazoI, p.codoI, p.tronco, p.nuca, cicloPaseo(1.3, ANDARES[k].zancada)].map(x => x.toFixed(2)).join(); };
 assert.equal(new Set(ANDARES.map((_, k) => firma(k))).size, ANDARES.length);
});

test('el animador cuenta una pisada por paso y ninguna parado', () => {
 const a = new Animador();
 for (let k = 0; k < 300; k++) a.avanzar({ velocidad: 2, vy: 0, estado: 'suelo', t: 0 }, 1 / 60);
 assert.ok(a.pisadas >= 11 && a.pisadas <= 13, `${a.pisadas} pisadas en 5 s andando`);
 const n = a.pisadas;
 for (let k = 0; k < 300; k++) a.avanzar({ velocidad: 0, vy: 0, estado: 'suelo', t: 0 }, 1 / 60);
 assert.equal(a.pisadas, n);
});

test('el policía no cambia: su gorra y su porra son las de todos', () => {
 const a = new Policia(jugador), b = new Policia(jugador);
 for (const n of ['gorra', 'porra']) assert.equal((a.grupo.getObjectByName(n) as THREE.Mesh).geometry, (b.grupo.getObjectByName(n) as THREE.Mesh).geometry);
 a.dispose(); b.dispose();
});

test('los coches: la flota entera son siete mallas, haya los coches que haya, y cada rueda gira lo que avanza', () => {
 const f = new Flota(LLANO, 12), coche = (id: number, x: number, v: number) => ({ id, p: [x, id * 6] as [number, number], rumbo: Math.PI / 2, velocidad: v, modelo: id });
 assert.equal(f.grupo.children.length, COCHES.length * 3 + 1);
 assert.equal(f.dibujos, 7);
 f.poner(Array.from({ length: 10 }, (_, k) => coche(k, 0, 5)), 0);
 const ruedas = f.grupo.getObjectByName('ruedas') as THREE.InstancedMesh;
 assert.equal(ruedas.count, 40);
 assert.equal((f.grupo.getObjectByName('turismo') as THREE.InstancedMesh).count + (f.grupo.getObjectByName('furgoneta') as THREE.InstancedMesh).count, 10);
 assert.equal((f.grupo.getObjectByName('furgoneta') as THREE.InstancedMesh).count, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].filter(siluetaDe).length);
 // Un metro adelante: la rueda (0,32 m de radio) gira 1 / 0,32 rad.
 const giro = () => { const m = new THREE.Matrix4(), q = new THREE.Quaternion(); ruedas.getMatrixAt(0, m); q.setFromRotationMatrix(m); return q; };
 const antes = giro();
 f.poner(Array.from({ length: 10 }, (_, k) => coche(k, 1, 5)), 0.2);
 assert.ok(Math.abs(antes.angleTo(giro()) - 1 / 0.32) < 0.02, `giró ${antes.angleTo(giro())}`);
 // Sin coches a la vista no se dibuja nada.
 f.poner([], 0.016);
 for (const x of f.grupo.children as THREE.InstancedMesh[]) assert.ok(x.count === 0 && !x.visible);
 f.dispose();
});

test('las figuras se hacen una vez por muñeco', () => {
 const f = new Figuras(jugador.geometria);
 assert.equal(f.vestido(2), f.vestido(2));
 assert.equal(f.cabeza(1, 0), f.cabeza(1, 0));
 f.dispose();
});
