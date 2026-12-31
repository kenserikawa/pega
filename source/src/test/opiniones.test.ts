import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { Punto } from '../../datos/lib/tipos.ts';
import { AJUSTES } from '../calle/ajustes.ts';
import { Escupitajos } from '../calle/escupitajo.ts';
import { crearJugador } from '../calle/fisica.ts';
import { COLOR, conFlecha, partir, presencia, subida } from '../calle/frases.ts';
import { alturaSuelo, crearMundo, libre, sobreCalzada } from '../calle/mundo.ts';
import { Muneco } from '../calle/muneco.ts';
import { blanco, FRASES, type Obra, type Opinion, OPINIONES, puestos, Repertorio } from '../calle/opiniones.ts';
import { obraDe } from '../calle/piezas.ts';
import { tramos } from '../calle/pared.ts';
import { ESCUPE_S, type Pose, poseOpina, poseReposo } from '../calle/poses.ts';
import { type SucesoGente, Transeuntes } from '../calle/transeuntes.ts';
import { zonaReal } from './zonaReal.ts';

const Z = zonaReal(), M = crearMundo(Z), DT = 1 / 30, P = AJUSTES.publico;
const dist = (a: Punto, b: Punto) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const azar = (s = 1) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
/** Una obra de 2 m en la pared más cercana a la esquina de siempre, y el pintor delante. */
const ESQUINA: Punto = [81.7, 225.3];
const OBRA: Obra = (() => {
 let mejor: { o: Obra; d: number } | null = null;
 for (const e of Z.edificios) for (const t of tramos(e, M.terreno)) {
  if (t.largo < 6) continue;
  const o = obraDe({ tramo: t, s: t.largo / 2, y: 1.25, ancho: 2, alto: 1.5 }), d = dist(o.p, ESQUINA), q: Punto = [o.p[0] + o.normal[0] * 1.2, o.p[1] + o.normal[1] * 1.2];
  if ((!mejor || d < mejor.d) && libre(M, q) && !sobreCalzada(M, q)) mejor = { o, d };
 }
 return mejor!.o;
})();
const PINTOR: Punto = [OBRA.p[0] + OBRA.normal[0] * 1.2, OBRA.p[1] + OBRA.normal[1] * 1.2];
/** `n` personas en la acera, a unos metros del pintor y mirándolo. */
function publico(n: number, que: Opinion | null = null, suerte: number | null = 0.5) {
 const x = new Transeuntes(M, azar(11), 0);
 x.suerte = suerte; x.opinion = que;
 let hay = 0;
 for (let d = 3; d < 12 && hay < n; d += 0.8) for (const s of [1, -1]) {
  const q: Punto = [PINTOR[0] + OBRA.normal[1] * d * s, PINTOR[1] - OBRA.normal[0] * d * s];
  if (hay < n && libre(M, q) && !sobreCalzada(M, q)) { x.meter(crearJugador(M, q, Math.atan2(PINTOR[0] - q[0], PINTOR[1] - q[1]))); hay++; }
 }
 assert.equal(hay, n, 'sitio de la prueba');
 return x;
}
const pintando = { p: PINTOR, delinque: true, atento: true, obra: OBRA, pintando: true, obras: [] as Obra[] };
const acabado = { ...pintando, delinque: false, pintando: false, obras: [OBRA] };
function correr(x: Transeuntes, s: number, j: typeof pintando, ver?: () => void) {
 const r: (SucesoGente & { t: number })[] = [];
 for (let t = 0; t < s; t += DT) { for (const k of x.avanzar(DT, j)) r.push({ ...k, t }); ver?.(); }
 return r;
}
const tipos = (r: SucesoGente[]) => r.map(k => k.tipo);

test('opiniones: diez frases distintas de cada tipo, sin repetir la última', () => {
 for (const q of OPINIONES) { assert.equal(FRASES[q].length, 10); assert.equal(new Set(FRASES[q]).size, 10); }
 const r = new Repertorio(azar(3)), n = { bien: 0, normal: 0, mal: 0 }, antes: Partial<Record<Opinion, string>> = {}, dichas = new Set<string>();
 for (let i = 0; i < 3000; i++) {
  const d = r.sortear();
  assert.notEqual(d.frase, antes[d.que]);
  antes[d.que] = d.frase; n[d.que]++; dichas.add(d.frase);
 }
 assert.equal(dichas.size, 30);
 for (const q of OPINIONES) assert.ok(n[q] > 900 && n[q] < 1100, `${q}: ${n[q]}`);
});
test('público: quien no llama se acerca a un lado, espera a que acabes, opina 3 s y se va sin llamar', () => {
 const x = publico(1), r = correr(x, 9, pintando);
 assert.deepEqual(tipos(r), ['visto', 'pasa']);
 const g = x.gente[0], u = (g.p[0] - OBRA.p[0]) * OBRA.normal[1] - (g.p[1] - OBRA.p[1]) * OBRA.normal[0];
 assert.equal(g.animo, 'mira');
 assert.ok(Math.abs(u) > OBRA.ancho / 2 && Math.abs(u) < OBRA.ancho / 2 + 2.2, `a un lado: ${u}`);
 assert.ok(Math.cos(Math.atan2(OBRA.p[0] - g.p[0], OBRA.p[1] - g.p[1]) - g.rumbo) > 0.95, 'mira la obra');
 let dice = 0;
 const s = correr(x, 8, acabado, () => { if (x.gente[0].dicho) dice += DT; });
 assert.equal(tipos(s)[0], 'opina');
 assert.ok(Math.abs(dice - P.dura) < 0.15, `${dice} s`);
 assert.equal(x.gente[0].animo, 'pasa');
 assert.ok(dist(x.gente[0].p, OBRA.p) > 3, 'se va');
});
test('público: si sigues pintando, opina igual al cabo de un rato', () => {
 const r = correr(publico(1), 30, pintando);
 assert.ok(tipos(r).includes('opina'));
});
test('público: solo tres a la vez, cada uno en su sitio y hablando por turnos', () => {
 const x = publico(6);
 let juntos = 0;
 correr(x, 14, pintando);
 const miran = x.gente.filter(g => g.animo === 'mira' || g.animo === 'opina');
 assert.equal(miran.length, 3);
 for (const a of miran) for (const b of miran) if (a !== b) assert.ok(dist(a.p, b.p) > 0.4, `${dist(a.p, b.p)}`);
 const r = correr(x, 14, acabado, () => { juntos = Math.max(juntos, x.gente.filter(g => g.dicho).length); });
 assert.equal(juntos, 1);
 assert.ok(r.filter(k => k.tipo === 'opina').length >= 2);
});
test('público: solo escupe a quien no le gusta, al suelo o a la pared, cerca de la obra', () => {
 for (const que of OPINIONES) {
  const x = publico(1, que);
  correr(x, 9, pintando);
  const r = correr(x, 6, acabado), e = r.find(k => k.tipo === 'escupe');
  assert.equal(!!e, que === 'mal', que);
  if (!e) continue;
  assert.ok(Math.abs(e.t - r.find(k => k.tipo === 'opina')!.t - ESCUPE_S) < 0.1);
  assert.ok(Math.hypot(e.blanco!.p[0] - OBRA.p[0], e.blanco!.p[2] - OBRA.p[1]) < 4);
 }
 const cota = (p: Punto) => alturaSuelo(M, p), de = [...puestos(OBRA, PINTOR)][0];
 assert.deepEqual(blanco(OBRA, de, false, cota).normal, [0, 1, 0]);
 const w = blanco(OBRA, de, true, cota);
 assert.ok(w.p[1] > OBRA.pie + 0.5 && Math.hypot(w.p[0] - OBRA.p[0], w.p[2] - OBRA.p[1]) > OBRA.ancho / 2, 'junto a la obra, no encima');
});
test('público: si viene la patrulla o borras la obra, lo dejan', () => {
 for (const j of [{ ...acabado, atento: false }, { ...acabado, obra: null as unknown as Obra, obras: [] }]) {
  const x = publico(1);
  correr(x, 9, pintando);
  assert.equal(x.gente[0].animo, 'mira');
  assert.deepEqual(correr(x, 3, j), []);
  assert.equal(x.gente[0].animo, 'pasa');
 }
});
test('público: quien llama a la policía no se acerca', () => {
 const x = publico(1, null, 0.9), r = correr(x, 15, pintando, () => assert.ok(!['va', 'mira', 'opina'].includes(x.gente[0].animo)));
 assert.deepEqual(tipos(r), ['visto', 'llama', 'avisa']);
});
test('público: de los que pasan junto a una ya hecha, se para uno de cada cuatro, una vez, y luego sigue paseando', () => {
 let paran = 0;
 const j = { ...acabado, obra: null as unknown as Obra };
 for (let k = 0; k < 80; k++) {
  const x = new Transeuntes(M, azar(100 + k * 977), 0), q: Punto = [PINTOR[0] + OBRA.normal[1] * 3, PINTOR[1] - OBRA.normal[0] * 3];
  x.meter(crearJugador(M, q, 0));
  correr(x, 0.3, j);
  if (x.gente[0].animo === 'va') paran++;
 }
 assert.ok(paran > 9 && paran < 32, `${paran} de 80`);
 const x = publico(1, 'bien'), r = correr(x, 40, j);
 assert.equal(r.filter(k => k.tipo === 'opina').length, 1);
 assert.equal(x.gente[0].animo, 'pasea');
});

const g = Muneco.crear(new THREE.MeshToonMaterial());
let hecho = g.next(); while (!hecho.done) hecho = g.next();
const muneco = hecho.value, sitio = (h: string) => muneco.hueso(h).getWorldPosition(new THREE.Vector3());
const gesto = (q: Opinion, t: number) => { muneco.poner(poseOpina(poseReposo(t), q, t, P.dura)); muneco.colocar([0, 0, 0], Math.PI / 2); muneco.grupo.updateMatrixWorld(true); };
test('gestos: empiezan y acaban en la postura de reposo, sin tirones ni pies hundidos', () => {
 for (const q of OPINIONES) {
  assert.deepEqual(poseOpina(poseReposo(0), q, 0, P.dura), poseReposo(0));
  let antes: Pose | null = null;
  for (let t = 0; t <= P.dura; t += 1 / 60) {
   const p = poseOpina(poseReposo(t), q, t, P.dura);
   if (antes) for (const k in p) assert.ok(Math.abs(p[k as keyof Pose] - antes[k as keyof Pose]) < 0.2, `${q}: ${k} en ${t}`);
   antes = p;
   gesto(q, t);
   for (const pie of ['pieI', 'pieD']) { const y = sitio(pie).y; assert.ok(y > 0.04 && y < 0.11, `${q}: ${pie} a ${y} en ${t}`); }
  }
 }
});
test('gestos: aplaude juntando las manos; gira la muñeca sin mover el brazo; escupe de atrás adelante', () => {
 const manos: number[] = [];
 for (let t = 0.6; t < 2.4; t += 1 / 60) { gesto('bien', t); manos.push(sitio('manoI').distanceTo(sitio('manoD'))); }
 assert.ok(Math.min(...manos) < 0.12, `juntas a ${Math.min(...manos)}`); assert.ok(Math.max(...manos) > 0.25, `abiertas a ${Math.max(...manos)}`);
 let palmadas = 0;
 for (let i = 1; i + 1 < manos.length; i++) if (manos[i] < manos[i - 1] && manos[i] <= manos[i + 1]) palmadas++;
 assert.ok(palmadas >= 5, `${palmadas} palmadas`);
 const giros: number[] = [], donde: THREE.Vector3[] = [];
 for (let t = 0.6; t < 2.4; t += 1 / 60) { gesto('normal', t); giros.push(poseOpina(poseReposo(t), 'normal', t, P.dura).giraD); donde.push(sitio('manoD')); }
 assert.ok(Math.max(...giros) > 0.7 && Math.min(...giros) < -0.7);
 assert.ok(donde.every(d => d.distanceTo(donde[0]) < 0.05));
 gesto('mal', 0.6); const atras = sitio('cabeza').x; gesto('mal', ESCUPE_S); assert.ok(sitio('cabeza').x > atras + 0.2);
});
test('frases: las largas van en dos líneas, y aparecen y se van poco a poco', () => {
 assert.deepEqual(partir('¡Olé tú!'), ['¡Olé tú!']);
 for (const f of Object.values(FRASES).flat()) { const l = partir(f); assert.equal(l.join(' '), f); assert.ok(l.every(x => x.length <= 16), f); }
 assert.deepEqual(conFlecha(['a', 'b'], 1), ['a →', 'b']); assert.deepEqual(conFlecha(['a'], -1), ['← a']); assert.deepEqual(conFlecha(['a'], 0), ['a']);
 assert.equal(presencia(0, 3), 0); assert.equal(presencia(1.5, 3), 1); assert.equal(presencia(3, 3), 0);
});
test('frases: contrastan con las paredes', () => {
 const luz = (c: string) => { const x = new THREE.Color(c); return 0.2126 * x.r + 0.7152 * x.g + 0.0722 * x.b; };
 assert.ok((luz('#fcfcfa') + 0.05) / (luz(COLOR) + 0.05) >= 7);
});
test('frases: el fundido arranca y frena despacio, y la frase está quieta mientras se lee', () => {
 const v = (t: number) => presencia(t + 0.01, 3) - presencia(t, 3);
 assert.ok(v(0) < v(0.25) / 10 && v(0.48) < v(0.25) / 10, 'al entrar');
 assert.ok(-v(2.31) < -v(2.65) / 10 && -v(2.99) < -v(2.65) / 10, 'al irse');
 assert.equal(subida(0.6, 3), subida(2.2, 3));
});
test('escupitajo: vuela, deja mancha y a los 20 s se borra', () => {
 const x = new Escupitajos();
 x.lanzar([0, 1.5, 0], { p: [1, 0, 0], normal: [0, 1, 0] });
 const [gota, mancha] = x.raiz.children;
 x.avanzar(0.1); assert.ok(gota.visible && !mancha.visible);
 for (let t = 0; t < 1; t += DT) x.avanzar(DT);
 assert.ok(!gota.visible && mancha.visible);
 for (let t = 0; t < 21; t += DT) x.avanzar(DT);
 assert.equal(x.raiz.children.length, 0);
});
test('público: dos pintadas una encima de otra, en niveles distintos, son dos', () => {
 const t = tramos(Z.edificios[0], M.terreno)[0], en = (y: number) => obraDe({ tramo: t, s: t.largo / 2, y, ancho: 2, alto: 1.5 });
 assert.notEqual(en(1.25).id, en(7.65).id);
});
