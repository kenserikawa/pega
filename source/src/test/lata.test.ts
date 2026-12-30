import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { AJUSTES } from '../calle/ajustes.ts';
import { Lata } from '../calle/lata.ts';
import { poseLata, poseReposo } from '../calle/poses.ts';
import { CLAVE_SILENCIO, golpeDe, pasoDe, siseoDe, Sonidos } from '../calle/sonido.ts';

const { lata: L, boquillas } = AJUSTES, [FINA, NORMAL, ANCHA] = boquillas.map(b => b.grosor);
function nueva() {
 const l = new Lata(new THREE.MeshToonMaterial()), oido: string[] = [];
 l.alSonar = s => oido.push(s);
 const pasar = (s: number) => { let g = l.avanzar(0); for (let k = 0; k < Math.round(s * 120); k++) g = l.avanzar(1 / 120); return g; };
 return { l, oido, pasar };
}

test('la lata es un grupo aparte, con su cuerpo, su etiqueta y su tapón, y guardada no se ve', () => {
 const { l } = nueva();
 assert.equal(l.grupo.name, 'lata');
 assert.equal(l.grupo.children.length, 3);
 assert.ok(!l.grupo.visible && !l.fuera);
 assert.deepEqual(l.avanzar(0.1), { peso: 0, saca: 0, agita: 0, baja: 0, sube: 0 });
});

test('al entrar a pintar sale de la mochila, se agita dos veces (cuatro golpes de bolita) y queda lista', () => {
 const { l, oido, pasar } = nueva();
 l.sacar('#ff5e57', NORMAL, false);
 assert.equal(l.fase, 'saca');
 assert.ok(!l.avanzar(L.saca * 0.3).peso || !l.grupo.visible, 'hasta que la mano llega a la mochila no se ve');
 pasar(L.saca * 0.5);
 assert.ok(l.grupo.visible);
 let cruces = 0, antes = 0;
 for (let k = 0; k < 200 && l.fase !== 'lista'; k++) { const g = l.avanzar(1 / 120); if (l.fase === 'agita' && antes <= 0 && g.agita > 0) cruces++; antes = l.fase === 'agita' ? g.agita : antes; }
 assert.equal(cruces, 2, 'dos sacudidas');
 assert.deepEqual(oido, ['sacar', 'bolita', 'bolita', 'bolita', 'bolita']);
 assert.ok(pasar(0.3).peso === 0 && l.lista, 'suelta el brazo para apuntar');
});

test('si ya se pinta, lo que quede del gesto se salta', () => {
 const { l, pasar } = nueva();
 l.sacar('#ff5e57', NORMAL, false);
 pasar(0.1); l.apurar();
 assert.equal(l.fase, 'lista');
 assert.ok(l.avanzar(1 / 60).peso < 1 && l.grupo.visible);
});

test('con «reducir movimiento» está ya en la mano: ni sale ni se agita, y los cambios son de golpe', () => {
 const { l, oido } = nueva();
 l.sacar('#ff5e57', NORMAL, true);
 assert.ok(l.lista);
 const g = l.avanzar(1 / 60);
 assert.deepEqual([g.peso, g.saca, g.agita], [0, 0, 0]);
 assert.ok(l.grupo.visible);
 l.poner('#48dbd4', ANCHA, true);
 assert.ok(l.lista);
 assert.deepEqual(l.avanzar(1 / 60), { peso: 0, saca: 0, agita: 0, baja: 0, sube: 0 });
 l.guardar(true);
 assert.ok(!l.fuera);
 assert.ok(!oido.includes('bolita'));
});

test('cambiar de boquilla la levanta y le cambia el tapón; cambiar de color la baja y sube otra', () => {
 const { l, oido, pasar } = nueva(), color = () => ((l.grupo.children[1] as THREE.Mesh).material as THREE.MeshToonMaterial).color.getHexString(), tapa = () => l.grupo.children[2].scale.x;
 l.sacar('#ff5e57', NORMAL, false); pasar(1.5); oido.length = 0;
 const ancho = tapa();
 l.poner('#ff5e57', ANCHA, false);
 const a = pasar(L.tapon * 0.4);
 assert.ok(a.sube > 0.5 && a.baja === 0 && tapa() === ancho, 'sube con el tapón de antes');
 pasar(L.tapon * 0.7);
 assert.ok(tapa() > ancho && l.lista);
 assert.deepEqual(oido, ['clic']);
 l.poner('#ff5e57', FINA, false); pasar(1);
 assert.ok(tapa() < ancho, 'la fina lleva el tapón más estrecho');
 oido.length = 0;
 l.poner('#48dbd4', FINA, false);
 const b = pasar(L.cambio * 0.4);
 assert.ok(b.baja > 0.5 && b.sube === 0 && color() === 'ff5e57', 'baja la de antes');
 pasar(L.cambio * 0.7);
 assert.equal(color(), '48dbd4');
 assert.deepEqual(oido, ['guardar', 'sacar']);
});

test('al salir vuelve a la mochila y deja de verse', () => {
 const { l, oido, pasar } = nueva();
 l.sacar('#ff5e57', NORMAL, false); pasar(1.5); oido.length = 0;
 l.guardar(false);
 assert.ok(pasar(L.guarda * 0.5).saca > 0.5);
 pasar(L.guarda);
 assert.ok(!l.fuera && !l.grupo.visible);
 assert.deepEqual(oido, ['guardar']);
});

test('el gesto mueve solo el brazo derecho y el tronco, y sin peso no cambia nada', () => {
 const p = poseReposo(1), q = poseLata(p, { peso: 1, saca: 1, agita: 0 });
 assert.equal(poseLata(p, { peso: 0, saca: 1, agita: 1 }), p);
 for (const n of Object.keys(p) as (keyof typeof p)[]) if (!['brazoD', 'codoD', 'abreD', 'torso', 'tronco'].includes(n)) assert.equal(q[n], p[n], n);
 assert.ok(q.brazoD > 2.5, 'la mano, por encima del hombro');
});

// ---------- el sonido ----------

function falso() {
 const hechos: { estado: string; nodos: number; osciladores: number }[] = [];
 const param = () => ({ value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {}, setTargetAtTime() {}, cancelScheduledValues() {} });
 const nodo = (c: { nodos: number }) => { c.nodos++; const n: Record<string, unknown> = { connect: (x: unknown) => x, start() {}, stop() {}, gain: param(), frequency: param(), Q: param(), playbackRate: param(), threshold: param(), knee: param(), ratio: param(), attack: param(), release: param() }; return n; };
 const crear = () => {
  const c = { estado: 'running', nodos: 0, osciladores: 0 };
  hechos.push(c);
  return {
   get state() { return c.estado; }, sampleRate: 8000, currentTime: 0, destination: {},
   createGain: () => nodo(c), createBiquadFilter: () => nodo(c), createOscillator: () => (c.osciladores++, nodo(c)), createBufferSource: () => nodo(c), createDynamicsCompressor: () => nodo(c),
   createBuffer: (_: number, n: number) => ({ getChannelData: () => new Float32Array(n) }),
   suspend: async () => { c.estado = 'suspended'; }, resume: async () => { c.estado = 'running'; }, close: async () => { c.estado = 'closed'; },
  } as unknown as AudioContext;
 };
 const guardado = new Map<string, string>();
 const almacen = { getItem: (k: string) => guardado.get(k) ?? null, setItem: (k: string, v: string) => void guardado.set(k, v), removeItem: (k: string) => void guardado.delete(k) };
 return { hechos, crear, almacen, guardado };
}

test('nada suena antes del primer toque, y hay un solo AudioContext por mucho que se toque', () => {
 const f = falso(), s = new Sonidos({ crear: f.crear, almacen: f.almacen, oculta: () => false });
 s.sonar('paso', 1); s.rociar(50);
 assert.equal(f.hechos.length, 0);
 for (let k = 0; k < 5; k++) s.despertar();
 assert.equal(f.hechos.length, 1);
 const antes = f.hechos[0].nodos;
 s.sonar('paso', 1);
 assert.ok(f.hechos[0].nodos > antes, 'ahora sí suena');
});

test('el aire del borde de un tejado es ruido filtrado: sin notas ni ficheros', () => {
 const f = falso(), s = new Sonidos({ crear: f.crear, almacen: f.almacen, oculta: () => false });
 s.despertar();
 const { nodos } = f.hechos[0];
 s.sonar('aire');
 assert.ok(f.hechos[0].nodos > nodos && f.hechos[0].osciladores === 0);
});

test('con la pestaña oculta calla y al volver sigue', () => {
 let oculta = false;
 const f = falso(), s = new Sonidos({ crear: f.crear, almacen: f.almacen, oculta: () => oculta });
 s.despertar();
 oculta = true; s.alVer();
 assert.equal(f.hechos[0].estado, 'suspended');
 const n = f.hechos[0].nodos;
 s.sonar('bolita'); s.rociar(50);
 assert.equal(f.hechos[0].nodos, n, 'oculta no programa nada');
 oculta = false; s.alVer();
 assert.equal(f.hechos[0].estado, 'running');
});

test('el silencio se recuerda en su propia clave, y en silencio ni se crea el AudioContext', () => {
 const f = falso(), s = new Sonidos({ crear: f.crear, almacen: f.almacen, oculta: () => false });
 assert.ok(!s.silencio);
 s.despertar(); s.silenciar(true);
 assert.equal(f.hechos[0].estado, 'suspended');
 assert.deepEqual([...f.guardado], [[CLAVE_SILENCIO, '1']]);
 assert.ok(!CLAVE_SILENCIO.startsWith('estrato.v2'), 'no es una clave de lo pintado ni de lo pegado');
 const otra = new Sonidos({ crear: f.crear, almacen: f.almacen, oculta: () => false });
 assert.ok(otra.silencio);
 otra.despertar(); otra.sonar('paso');
 assert.equal(f.hechos.length, 1, 'en silencio no hace otro');
 otra.silenciar(false);
 assert.equal(f.guardado.size, 0);
 assert.equal(f.hechos.length, 2, 'al quitar el silencio ya puede sonar');
});

test('sin sitio donde guardar o sin Web Audio no falla', () => {
 const s = new Sonidos({ crear: () => { throw new Error('sin audio'); }, almacen: null, oculta: () => false });
 s.despertar(); s.sonar('clic'); s.rociar(20); s.rociar(0); s.silenciar(true); s.silenciar(false); s.destruir();
});

test('el spray suena más agudo con la boquilla fina y más ancho y fuerte con la ancha; los pasos, más fuertes corriendo y nada parado', () => {
 const [f, n, a] = [FINA, NORMAL, ANCHA].map(siseoDe);
 assert.ok(f.hz > n.hz && n.hz > a.hz);
 assert.ok(f.q > n.q && n.q > a.q, 'la ancha deja pasar más banda');
 assert.ok(f.fuerza < a.fuerza);
 assert.equal(golpeDe(0), 0);
 assert.ok(golpeDe(2) > 0 && golpeDe(2) < golpeDe(6) && golpeDe(8) === 1);
});

test('el paso suena según las latas que lleva: con una o ninguna, solo la suela, floja y sin metal; con tres, más lleno que con dos', () => {
 assert.deepEqual([0, 1, 2, 3].map(pasoDe), ['suela', 'suela', 'paso', 'lleno']);
 const f = falso(), s = new Sonidos({ crear: f.crear, almacen: f.almacen, oculta: () => false });
 s.despertar();
 const metal = (que: Parameters<Sonidos['sonar']>[0]) => { const c = f.hechos[0], n = c.osciladores; s.sonar(que, 1); return c.osciladores - n; };
 assert.equal(metal('suela'), 0);
 assert.equal(metal('paso'), 1);
 assert.equal(metal('lleno'), 1);
 assert.equal(metal('asienta'), 1);
});
