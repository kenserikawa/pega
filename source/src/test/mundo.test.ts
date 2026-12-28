import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Punto, Zona } from '../../datos/lib/tipos.ts';
import { alrededor, cabeCamara, alturaSuelo, apartar, bajadaALaCalle, bajadaHacia, crearMundo, estorbo, libre, mover, moverCuerpo, pegadoAPoste, ponerObstaculos, RADIO_POSTE, poseCruce, puntoDeAcera, rumboHacia, sobreCalzada, vistaLibre } from '../calle/mundo.ts';
import { angulo, dentro, distanciaASegmento } from '../../datos/lib/plano.ts';
import { zonaReal } from './zonaReal.ts';
import { ZONA_PRUEBA } from './zonaPrueba.ts';

const ZONA: Zona = {
 version: 1, id: 'prueba', nombre: 'Prueba', origen: [0, 0],
 limite: [[0, 0], [200, 0], [200, 200], [0, 200], [0, 0]],
 edificios: [{ id: 'e', planta: [[50, 50], [60, 50], [60, 60], [50, 60], [50, 50]], plantas: 3, altura: 9.6 }],
 calles: [{ id: 'c', nombre: 'Prueba', eje: [[-50, 0], [250, 0]], ancho: 8, sentido: 'doble', peatonal: false }],
 pegables: [], cruces: [], fuentes: [], peatonales: [],
 aceras: [[[[-90, 4], [290, 4], [290, 290], [-90, 290]]], [[[-90, -90], [290, -90], [290, -4], [-90, -4]]]],
};
const m = crearMundo(ZONA);

test('libre: dentro del edificio no', () => assert.equal(libre(m, [55, 55]), false));
test('libre: a menos de 0,25 m de una pared no', () => assert.equal(libre(m, [49.9, 55]), false));
test('libre: a 0,5 m de la pared sí', () => assert.equal(libre(m, [49.5, 55]), true));
// El plano cercano de la cámara (0,2 m) llega en sus esquinas a ~0,38 m en una pantalla 21:9: con menos margen se ve a través de la pared.
test('libre: a 0,35 m de una pared no (la cámara no la atraviesa en pantallas anchas)', () => assert.equal(libre(m, [49.65, 55]), false));
test('libre: a más de 25 m fuera del límite no', () => assert.equal(libre(m, [-30, 10]), false));
test('libre: a 20 m fuera del límite sí', () => assert.equal(libre(m, [-20, 10]), true));
test('mover: contra la pared en diagonal se desliza a lo largo de ella', () => {
 const p = mover(m, [49.5, 55], [1, 1]);
 assert.ok(p[0] <= 49.75 && p[1] > 55, `${p}`);
});
test('mover: un paso largo no se salta la pared', () => {
 const p = mover(m, [45, 55], [20, 0]);
 assert.ok(p[0] <= 49.75, `${p}`);
});
test('mover: por la esquina no se cuela dentro', () => {
 const p = mover(m, [49.6, 49.6], [3, 3]);
 assert.ok(libre(m, p), `${p}`);
});
test('sobreCalzada', () => {
 assert.equal(sobreCalzada(m, [0, 2]), true);
 assert.equal(sobreCalzada(m, [0, 5]), false);
});
test('puntoDeAcera: fuera de la calzada y libre', () => {
 const p = puntoDeAcera(m, [100, 0]);
 assert.ok(libre(m, p) && !sobreCalzada(m, p) && Math.hypot(p[0] - 100, p[1]) <= 4.5 + 1e-9, `${p}`);
});
test('rumboHacia', () => assert.equal(rumboHacia([0, 0], [0, -5]), angulo(0, -5)));

test('Malasaña: cada cruce tiene un punto de acera libre a menos de 40 m', () => {
 const zona = zonaReal();
 const mundo = crearMundo(zona);
 assert.ok(zona.cruces.length > 0);
 for (const c of zona.cruces) {
  const p: Punto = puntoDeAcera(mundo, c.p);
  assert.ok(libre(mundo, p) && !sobreCalzada(mundo, p) && Math.hypot(p[0] - c.p[0], p[1] - c.p[1]) <= 40, `cruce ${c.id} (${c.nombre}): ${p}`);
 }
});

test('vistaLibre: se corta al entrar en un edificio', () => {
 const d = vistaLibre(m, [40, 55], [55, 55]);
 assert.ok(d >= 9 && d <= 10.5, `${d}`);
 assert.equal(vistaLibre(m, [40, 20], [55, 20], 60), 60);
});
test('poseCruce: en la acera, mirando al cruce y viendo más allá', () => {
 const zona: Zona = { ...ZONA, edificios: [...ZONA.edificios, { id: 'tapa', planta: [[90, 5], [110, 5], [110, 30], [90, 30], [90, 5]], plantas: 3, altura: 9.6 }] };
 const mm = crearMundo(zona), c: Punto = [100, 0];
 const pose = poseCruce(mm, c);
 const d = Math.hypot(pose.p[0] - c[0], pose.p[1] - c[1]);
 assert.ok(libre(mm, pose.p) && !sobreCalzada(mm, pose.p), `${pose.p}`);
 assert.ok(d >= 6 && d <= 25, `${d}`);
 assert.equal(pose.rumbo, rumboHacia(pose.p, c));
 assert.ok(vistaLibre(mm, pose.p, c) >= d + 10, `${vistaLibre(mm, pose.p, c)}`);
});
test('poseCruce: prefiere un sitio desde el que se ven los semáforos del cruce', () => {
 const c: Punto = [100, 0], focos: Punto[] = [[104, 5], [96, -5]];
 const pose = poseCruce(m, c, focos, 0.28);
 assert.equal(visibles(m, pose.p, c, focos, 0.28), 2, `${pose.p}`);
});
test('poseCruce: no se pone pegado a un poste', () => {
 const c: Punto = [100, 0], antes = poseCruce(m, c).p;
 const farola = { id: 'f', tipo: 'farola' as const, p: [antes[0] + 0.6, antes[1]] as Punto, modelo: '', luz: '', posicion: 'real' as const };
 const mm = crearMundo({ ...ZONA, pegables: [farola] });
 const p = poseCruce(mm, c).p;
 assert.ok(Math.hypot(p[0] - farola.p[0], p[1] - farola.p[1]) >= 2, `${p}`);
});
const visibles = (mm: ReturnType<typeof crearMundo>, p: Punto, c: Punto, focos: Punto[], semi: number) => focos.filter(f => {
 const a = Math.abs(Math.atan2((c[0] - p[0]) * (f[1] - p[1]) - (c[1] - p[1]) * (f[0] - p[0]), (c[0] - p[0]) * (f[0] - p[0]) + (c[1] - p[1]) * (f[1] - p[1])));
 const d = Math.hypot(f[0] - p[0], f[1] - p[1]);
 return a <= semi && vistaLibre(mm, p, f, d) >= d - 0.5;
}).length;
test('Malasaña: desde la pose de cada cruce se ve el cruce y alguno de sus semáforos', () => {
 const zona = zonaReal();
 const mundo = crearMundo(zona), semi = Math.atan(Math.tan((65 / 2) * Math.PI / 180) * (390 / 844)); // móvil en vertical
 for (const c of zona.cruces) {
  const focos = zona.pegables.flatMap(x => (x.tipo === 'semaforo' && x.cruce === c.id ? [x.p] : []));
  const pose = poseCruce(mundo, c.p, focos, semi);
  const d = Math.hypot(pose.p[0] - c.p[0], pose.p[1] - c.p[1]);
  assert.ok(libre(mundo, pose.p) && !sobreCalzada(mundo, pose.p) && d <= 40, `cruce ${c.id}: ${pose.p}`);
  assert.ok(vistaLibre(mundo, pose.p, c.p) >= d, `cruce ${c.id} (${c.nombre}): no se ve el cruce`);
  if (focos.length) assert.ok(visibles(mundo, pose.p, c.p, focos, semi) >= 1, `cruce ${c.id} (${c.nombre}): ningún semáforo a la vista de ${focos.length}`);
 }
});

// ---------- bajar desde el aire: solo a una acera desde la que se llegue andando a una calle ----------

/** ¿Se llega andando (con `mover`) desde p hasta alguna calle cercana? Oráculo independiente del criterio de mundo.ts. */
function llegaAUnaCalle(mm: ReturnType<typeof crearMundo>, zona: Zona, p: Punto): boolean {
 const cerca: { q: Punto; r: number; d: number }[] = [];
 for (const c of zona.calles) for (let i = 0; i + 1 < c.eje.length; i++) {
  const [a, b] = [c.eje[i], c.eje[i + 1]], vx = b[0] - a[0], vz = b[1] - a[1], l2 = vx * vx + vz * vz;
  const t = l2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * vx + (p[1] - a[1]) * vz) / l2)) : 0;
  const q: Punto = [a[0] + vx * t, a[1] + vz * t], d = Math.hypot(p[0] - q[0], p[1] - q[1]);
  if (d <= c.ancho / 2 + 6.5) cerca.push({ q, r: c.ancho / 2, d });
 }
 cerca.sort((x, y) => x.d - y.d);
 for (const { q, r } of cerca) {
  let x: Punto = [p[0], p[1]];
  for (let i = 0; i < 60; i++) {
   const dx = q[0] - x[0], dz = q[1] - x[1], l = Math.hypot(dx, dz);
   if (l < r) return true;
   const s = Math.min(0.5, l), y = mover(mm, x, [(dx / l) * s, (dz / l) * s]);
   if (Math.hypot(y[0] - x[0], y[1] - x[1]) < 1e-3) break;
   x = y;
  }
 }
 return false;
}

test('puntoDeAcera: desde un patio cerrado sin calle cerca no hay sitio para bajar', () => {
 const caja = (id: string, x0: number, z0: number, x1: number, z1: number) => ({ id, planta: [[x0, z0], [x1, z0], [x1, z1], [x0, z1], [x0, z0]] as Punto[], plantas: 3, altura: 9.6 });
 const zona: Zona = { ...ZONA, edificios: [caja('n', 90, 90, 120, 100), caja('s', 90, 110, 120, 120), caja('o', 90, 100, 100, 110), caja('e', 110, 100, 120, 110)] };
 const mm = crearMundo(zona);
 assert.equal(puntoDeAcera(mm, [105, 105]), null);
});
test('puntoDeAcera: junto a la calle devuelve el mismo punto', () => assert.deepEqual(puntoDeAcera(m, [100, 6]), [100, 6]));
test('puntoDeAcera: muy lejos de la zona no hay sitio para bajar', () => assert.equal(puntoDeAcera(m, [-200, -200]), null));

test('Malasaña: tocar un tejado o el suelo nunca baja a un patio ni fuera de la zona', () => {
 const zona = zonaReal();
 const mm = crearMundo(zona);
 const toques: Punto[] = [[-735.4, -674.3], [-575.4, -544.3]];
 zona.edificios.forEach((e, i) => {
  if (i % 10) return;
  const n = e.planta.length - 1;
  toques.push([e.planta.slice(0, n).reduce((a, q) => a + q[0], 0) / n, e.planta.slice(0, n).reduce((a, q) => a + q[1], 0) / n]);
 });
 let xs = zona.limite.map(q => q[0]), zs = zona.limite.map(q => q[1]);
 for (let x = Math.min(...xs) - 90; x <= Math.max(...xs) + 90; x += 40) for (let z = Math.min(...zs) - 90; z <= Math.max(...zs) + 90; z += 40) toques.push([x, z]);
 let bajadas = 0;
 for (const t of toques) {
  const p = puntoDeAcera(mm, t);
  if (p === null) continue;
  bajadas++;
  assert.ok(libre(mm, p) && !sobreCalzada(mm, p), `toque ${t} → ${p}: no es una acera libre`);
  assert.ok(llegaAUnaCalle(mm, zona, p), `toque ${t} → ${p}: desde ahí no se llega a ninguna calle`);
 }
 assert.ok(bajadas > toques.length / 3, `solo ${bajadas} de ${toques.length} toques encuentran dónde bajar`);
});

// Bajar desde el aire hacia un punto (al tocar una calle o con «Bajar a la calle» y la vista acercada): a la acera más cercana.
test('bajadaHacia: a la acera más cercana, mirando hacia el punto', () => {
 const b = bajadaHacia(m, [55, 12], 1.23)!;
 assert.ok(b && b.p[1] <= 10 + 1e-6 && b.p[1] > 4, `${b?.p}`);
 assert.equal(b.rumbo, rumboHacia(b.p, [55, 12]));
});
test('bajadaHacia: si el punto ya es acera, ahí mismo y con el rumbo dado', () => {
 assert.deepEqual(bajadaHacia(m, [20, 6], 1.23), { p: [20, 6], rumbo: 1.23 });
});
test('bajadaHacia: lejos de cualquier calle, ninguna', () => assert.equal(bajadaHacia(m, [150, 150], 0), null));

// «Bajar a la calle» con la vista acercada: lo mirado suele caer dentro de una manzana. Mirar hacia allí deja ante una
// pared a un metro; se mira a lo largo de la calle (hacia donde más se ve), conservando lo posible el rumbo de la vista aérea.
const FACHADA = crearMundo({ ...ZONA, edificios: [{ id: 'f', planta: [[40, 6], [60, 6], [60, 20], [40, 20], [40, 6]], plantas: 4, altura: 12.8 }] });
const ESTE = angulo(1, 0), OESTE = angulo(-1, 0);
const delante = (b: { p: Punto; rumbo: number }) => vistaLibre(FACHADA, b.p, [b.p[0] + Math.sin(b.rumbo) * 10, b.p[1] + Math.cos(b.rumbo) * 10]);
test('bajadaALaCalle: a la acera más cercana a lo mirado', () => {
 const b = bajadaALaCalle(FACHADA, [50, 15], ESTE)!;
 assert.ok(b && Math.abs(b.p[0] - 50) < 1 && b.p[1] > 4 && b.p[1] < 6, `${b?.p}`);
});
test('bajadaALaCalle: no se queda mirando la pared de la manzana', () => {
 const b = bajadaALaCalle(FACHADA, [50, 15], angulo(0, 1))!; // la vista aérea miraba justo hacia la fachada
 assert.ok(delante(b) >= 30, `ve ${delante(b)} m con rumbo ${b.rumbo}`);
});
test('bajadaALaCalle: entre las vistas largas, la más parecida al rumbo de la vista aérea', () => {
 assert.ok(Math.abs(bajadaALaCalle(FACHADA, [50, 15], ESTE)!.rumbo - ESTE) < 0.1);
 assert.ok(Math.abs(Math.abs(bajadaALaCalle(FACHADA, [50, 15], OESTE)!.rumbo) - Math.abs(OESTE)) < 0.1);
});
test('bajadaALaCalle: lejos de cualquier calle, ninguna', () => assert.equal(bajadaALaCalle(FACHADA, [150, 150], 0), null));

// Tocar un tejado o una fachada desde el aire: el punto tocado queda detrás de la pared, y mirar hacia él dejaría ante ella.
test('bajadaHacia: al tocar un tejado no se queda mirando la fachada', () => {
 for (const punto of [[50, 15], [50, 6]] as Punto[]) {
  const b = bajadaHacia(FACHADA, punto, angulo(0, 1))!;
  assert.ok(b && Math.abs(b.p[0] - 50) < 2, `${b?.p}`);
  assert.ok(delante(b) >= 30, `toque ${punto}: ve ${delante(b)} m con rumbo ${b.rumbo}`);
 }
});
test('bajadaHacia: en una acera, si el rumbo de la vista aérea da a una pared, mira a lo largo de la calle', () => {
 const b = bajadaHacia(FACHADA, [50, 5], angulo(0, 1))!;
 assert.ok(delante(b) >= 30, `ve ${delante(b)} m con rumbo ${b.rumbo}`);
});

// ---------- el bordillo ----------

test('alturaSuelo: la acera a 0, la calzada 14 cm más abajo y una rampa corta en el borde', () => {
 assert.equal(alturaSuelo(m, [0, 6]), 0);
 assert.ok(Math.abs(alturaSuelo(m, [0, 0]) + 0.14) < 1e-9);
 const borde = alturaSuelo(m, [0, 4]);
 assert.ok(borde < -0.03 && borde > -0.11, `${borde}`);
});
test('alturaSuelo: cruzar el bordillo, de frente o en diagonal, baja sin saltos', () => {
 for (const dx of [0, 1, 4]) {
  let antes = alturaSuelo(m, [0, 6]);
  for (let k = 1; k <= 600; k++) {
   const h = alturaSuelo(m, [k * 0.01 * dx, 6 - k * 0.01]);
   assert.ok(h <= antes + 1e-9 && antes - h <= 0.02, `salto de ${antes - h} m en z = ${6 - k * 0.01}`);
   antes = h;
  }
  assert.ok(Math.abs(antes + 0.14) < 1e-9);
 }
});
test('una isla dentro de un hueco de la acera no es calzada', () => {
 const cuadro = (a: number, b: number): Punto[] => [[a, a], [b, a], [b, b], [a, b]];
 const mm = crearMundo({ ...ZONA, aceras: [[cuadro(-90, 290), cuadro(80, 120)], [cuadro(98, 102)]] });
 assert.deepEqual([[70, 100], [90, 100], [100, 100], [110, 100]].map(p => sobreCalzada(mm, p as Punto)), [false, true, false, true]);
 assert.equal(sobreCalzada(mm, [-100, 100]), false); // fuera del suelo no hay calzada
});
test('sin aceras en el fichero, no hay calzada ni desnivel', () => {
 const mm = crearMundo({ ...ZONA, aceras: [] });
 assert.equal(sobreCalzada(mm, [0, 0]), false);
 assert.equal(alturaSuelo(mm, [0, 0]), 0);
});
test('puntoDeAcera: no baja encima del poste de una isla pequeña', () => {
 const isla: Punto[] = [[99.2, -0.8], [100.8, -0.8], [100.8, 0.8], [99.2, 0.8]];
 const farola = { id: 'f', tipo: 'farola' as const, p: [100, 0] as Punto, modelo: '', luz: '', posicion: 'real' as const };
 const mm = crearMundo({ ...ZONA, aceras: [...ZONA.aceras, [isla]], pegables: [farola] });
 const p = puntoDeAcera(mm, [100, 0])!;
 assert.ok(Math.hypot(p[0] - 100, p[1]) >= 1 && !sobreCalzada(mm, p), `${p}`);
});

// ---------- el cuerpo del jugador ----------
test('moverCuerpo rodea un poste resbalando', () => {
 const mm = crearMundo({ ...ZONA, pegables: [{ id: 'f', tipo: 'farola', p: [100, 100], modelo: '', luz: '', posicion: 'real' }] });
 let p: Punto = [98, 100.05];
 for (let k = 0; k < 120; k++) { p = moverCuerpo(mm, p, [0.05, 0]); assert.ok(Math.hypot(p[0] - 100, p[1] - 100) >= RADIO_POSTE - 1e-6, `${p}`); }
 assert.ok(p[0] > 101, `${p}`);
});
test('moverCuerpo: dentro de un poste, sale', () => {
 const mm = crearMundo({ ...ZONA, pegables: [{ id: 'f', tipo: 'farola', p: [100, 100], modelo: '', luz: '', posicion: 'real' }] });
 for (const p of [[100, 100], [100.1, 100]] as Punto[]) {
  const q = moverCuerpo(mm, p, [0, 0]);
  assert.ok(Math.hypot(q[0] - 100, q[1] - 100) >= RADIO_POSTE - 1e-6, `${q}`);
 }
});
test('moverCuerpo se desliza a lo largo de una pared torcida sin frenarse de más', () => {
 // Pared a 30°: yendo en +x, a lo largo de ella se avanza cos²(30°) = 75 % en x.
 const mm = crearMundo({ ...ZONA, edificios: [{ id: 't', planta: [[100, 100], [186.6, 150], [100, 199], [100, 100]], plantas: 3, altura: 9.6 }] });
 let p: Punto = [120, 110.9];
 const x0 = p[0];
 for (let k = 0; k < 100; k++) { p = moverCuerpo(mm, p, [0, 0.05]); assert.ok(libre(mm, p), `${p}`); }
 assert.ok(p[0] - x0 > 1.5, `${p}`);
});
test('moverCuerpo: un paso largo no se salta la pared, y en un rincón se queda', () => {
 assert.ok(moverCuerpo(m, [45, 55], [20, 0])[0] <= 49.6 + 1e-6);
 const L = crearMundo({ ...ZONA, edificios: [{ id: 'l', planta: [[100, 100], [120, 100], [120, 120], [110, 120], [110, 110], [100, 110], [100, 100]], plantas: 3, altura: 9.6 }] });
 let p: Punto = [105, 115];
 for (let k = 0; k < 200; k++) { p = moverCuerpo(L, p, [0.05, -0.05]); assert.ok(libre(L, p), `${p}`); }
 assert.ok(Math.hypot(p[0] - 109.6, p[1] - 110.4) < 0.05, `${p}`);
});

test('moverCuerpo: en el borde del barrio resbala, como mover', () => {
 const mm = crearMundo(ZONA_PRUEBA);
 let p: Punto = [10, 100];
 while (libre(mm, [p[0] - 0.05, p[1]])) p = [p[0] - 0.05, p[1]];
 const q = moverCuerpo(mm, p, [-0.1, 0.1]);
 assert.ok(libre(mm, q) && q[1] - p[1] > 0.09, `${p} → ${q}`);
});

test('en la zona real, descartar por cajas da lo mismo que mirar todos los edificios y todas las paredes', () => {
 const z = zonaReal(), mm = crearMundo(z), c = [100, 230];
 const cerca = z.edificios.filter(e => e.planta.some(p => Math.hypot(p[0] - c[0], p[1] - c[1]) < 200));
 const cabe = (p: Punto, y: number, margen: number) => cerca.every(e => mm.terreno.base(e) + e.altura <= y
  || (!dentro(p, e.planta) && e.planta.every((a, i) => !i || distanciaASegmento(p, e.planta[i - 1], a) >= margen)));
 let caben = 0;
 for (let k = 0; k < 3000; k++) {
  const p: Punto = [c[0] + Math.cos(k * 2.4) * (k % 90), c[1] + Math.sin(k * 2.4) * (k % 90)], y = k % 3 ? -Infinity : mm.terreno.cota(...p) + 12, bien = cabe(p, y, 0.22);
  assert.equal(cabeCamara(mm, p, y, 0.22), bien, `${p}`);
  assert.equal(cabeCamara(alrededor(mm, p, 6), p, y, 0.22), bien, `alrededor de ${p}`);
  assert.equal(libre(mm, p), cabe(p, -Infinity, 0.4), `${p}`);
  if (bien) caben++;
 }
 assert.ok(caben > 300 && caben < 2700, String(caben));
});
// ---------- obstáculos: los árboles y el mobiliario de la vida de la calle ----------
const ARBOL: Punto = [100, 100], TRONCO = 0.3, HASTA = TRONCO + RADIO_POSTE - 0.07;
const conArbol = (zona: Zona = ZONA) => { const mm = crearMundo(zona); ponerObstaculos(mm, [{ p: ARBOL, r: TRONCO }]); return mm; };
const alArbol = (p: Punto) => Math.hypot(p[0] - ARBOL[0], p[1] - ARBOL[1]);
test('obstáculos: el cuerpo se para ante un árbol, a su radio más medio cuerpo', () => {
 const mm = conArbol();
 let p: Punto = [98, 100];
 for (let k = 0; k < 120; k++) { p = moverCuerpo(mm, p, [0.05, 0]); assert.ok(alArbol(p) >= HASTA - 1e-6, `${p}`); }
 assert.ok(p[0] < 100 && p[0] > 99.3, `${p}`);
});
test('obstáculos: empujando de lado, el cuerpo rodea el árbol y sigue', () => {
 const mm = conArbol();
 let p: Punto = [98, 100.05];
 for (let k = 0; k < 120; k++) { p = moverCuerpo(mm, p, [0.05, 0]); assert.ok(alArbol(p) >= HASTA - 1e-6, `${p}`); }
 assert.ok(p[0] > 101, `${p}`);
});
test('obstáculos: si el árbol llega con el cuerpo dentro, el cuerpo sale al primer paso', () => {
 const mm = conArbol();
 for (const p of [[100, 100], [100.2, 100.1], [99.7, 100]] as Punto[]) {
  const q = moverCuerpo(mm, p, [0, 0]);
  assert.ok(alArbol(q) >= HASTA - 1e-6 && alArbol(q) < HASTA + 0.01 && libre(mm, q), `${p} → ${q}`);
 }
});
test('obstáculos: las partes del cuerpo caído tampoco lo atraviesan', () => {
 const q = apartar(conArbol(), [99, 100], [99.9, 100.02], 0.12);
 assert.ok(alArbol(q) >= TRONCO + 0.12 - 0.011, `${q}`);
});
test('obstáculos: no son postes (ni para pegar ni para elegir dónde se baja a la calle)', () => {
 const antes = crearMundo(ZONA), mm = conArbol();
 assert.equal(pegadoAPoste(mm, [100.2, 100]), false);
 assert.equal(libre(mm, ARBOL), true);
 for (const p of [[100, 100], [100, 6], [100, 0], [30, 30]] as Punto[]) assert.deepEqual(puntoDeAcera(mm, p), puntoDeAcera(antes, p));
 assert.deepEqual(poseCruce(mm, [100, 0]), poseCruce(antes, [100, 0]));
});
test('obstáculos: siguen ahí en el mundo recortado alrededor de un punto', () => {
 const cerca = alrededor(conArbol(), [98, 100], 10);
 let p: Punto = [98, 100];
 for (let k = 0; k < 60; k++) p = moverCuerpo(cerca, p, [0.05, 0]);
 assert.ok(p[0] < 100 && alArbol(p) >= HASTA - 1e-6, `${p}`);
});
test('obstáculos: uno en el borde de una celda para también a quien viene por la celda de al lado', () => {
 const mm = crearMundo(ZONA);
 ponerObstaculos(mm, [{ p: [120.1, 100], r: 0.3 }]);
 let p: Punto = [118, 100];
 for (let k = 0; k < 120; k++) p = moverCuerpo(mm, p, [0.05, 0]);
 assert.ok(p[0] < 120.1 - HASTA + 1e-6 && p[0] > 119, `${p}`);
});
test('obstáculos: sin ninguno, o lejos de todos, el cuerpo se mueve como antes', () => {
 const antes = crearMundo(ZONA), mm = conArbol();
 ponerObstaculos(antes, []);
 let a: Punto = [80, 30], b: Punto = [80, 30];
 for (let k = 0; k < 80; k++) { a = moverCuerpo(antes, a, [0.07, 0.03]); b = moverCuerpo(mm, b, [0.07, 0.03]); }
 assert.deepEqual(b, a);
});
test('obstáculos: junto a una pared, quien no cabe entre los dos no se cuela a través del obstáculo', () => {
 // Una mesa de terraza a 0,8 m de la fachada: su choque (0,63 m) y el de la pared (0,4 m) se pisan, y entre las dos no hay paso.
 const MESA: Punto = [49.2, 55], R = 0.35, hasta = R + RADIO_POSTE - 0.07, aLaMesa = (p: Punto) => Math.hypot(p[0] - MESA[0], p[1] - MESA[1]);
 for (const empuje of [0, 0.03, -0.03]) for (const sentido of [1, -1]) {
  const mm = crearMundo(ZONA);
  ponerObstaculos(mm, [{ p: MESA, r: R }]);
  let p: Punto = [49.55, 55 - 2 * sentido];
  for (let k = 0; k < 120; k++) {
   p = moverCuerpo(mm, p, [empuje, 0.05 * sentido]);
   assert.ok(aLaMesa(p) >= hasta - 1e-6 && libre(mm, p), `empuje ${empuje}, sentido ${sentido}, paso ${k}: ${p}, a ${aLaMesa(p).toFixed(3)} m de la mesa`);
  }
 }
});
test('obstáculos: si llega con el cuerpo entre él y la pared, el cuerpo sale andando', () => {
 const mm = crearMundo(ZONA);
 ponerObstaculos(mm, [{ p: [49.2, 55], r: 0.35 }]);
 let p: Punto = [49.55, 55];
 for (let k = 0; k < 40; k++) p = moverCuerpo(mm, p, [0, 0.05]);
 assert.ok(p[1] > 55.6 && libre(mm, p), `${p}`);
});
test('estorbo: lo que hay a menos de la holgura del borde de un obstáculo, para quien elige por dónde andar', () => {
 const mm = conArbol();
 assert.equal(estorbo(mm, [100.7, 100], 0.45), true, 'a 0,7 m del centro de un tronco de 0,3 con 0,45 de holgura');
 assert.equal(estorbo(mm, [100.8, 100], 0.45), false);
 assert.equal(estorbo(mm, [100.2, 100], 0), true, 'dentro');
 assert.equal(estorbo(crearMundo(ZONA), [100, 100], 1), false, 'sin obstáculos, nunca');
 assert.equal(estorbo(mm, [-500, -500], 1), false, 'fuera del barrio');
});
