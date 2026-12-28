import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { Farola, Pegable, Punto, Semaforo, Senal } from '../../datos/lib/tipos.ts';
import type { Pegatina } from '../calle/guardado.ts';
import type { FabricaAtlas, Tarjeta } from '../calle/atlas.ts';
import { Pegatinas, capasPegatinas, hoja } from '../calle/pegatinas.ts';
import { type SitioObjeto, encajar, puntoDe, superficies } from '../calle/superficies.ts';
import { LLANO, type Terreno } from '../calle/terreno.ts';

const placa = (codigo: string) => ({ codigo, descripcion: codigo, alta: '2016-10-07' });
const senal: Senal = { id: 'senal:1', tipo: 'senal', p: [10, 0], rumbo: 0.4, placas: [placa('R-101')], soporte: 'poste', posicion: 'real' };
const semaforo: Semaforo = { id: 'semaforo:osm1-p1', tipo: 'semaforo', p: [5, 5], coches: null, peatones: 2, pulsador: true, cruce: null, posicion: 'aproximada' };
const farolaEn = (id: string, p: Punto): Farola => ({ id, tipo: 'farola', p, modelo: 'LBE002', luz: 'DESCARGA', posicion: 'real' });
const farola = farolaEn('farola:1', [0, 10]);
const parte = (o: Pegable, p: string, cara = 0) => superficies(o).find(s => s.parte === p && s.cara === cara)!;
const columna = parte(farola, 'columna');
const cerca = (a: number, b: number, error = 1e-6) => assert.ok(Math.abs(a - b) < error, `${a} ≠ ${b}`);

const PNG = 'data:image/png;base64,AAAA';
const PEG: Pegatina = { id: 's1', firma: 'f1', objeto: 'farola:1', parte: 'columna', cara: 0, u: 0, v: 1.5, giro: 0, fecha: '2026-12-28T10:00:00.000Z' };
const ENCIMA: Pegatina = { ...PEG, id: 's2', v: 1.52 };
const firmas = { f1: PNG };
const muchasFirmas = (n: number) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`f${i}`, `${PNG}${i}`]));

type Hecho = { lado: number; pedidas: { casilla: number; firma: string; listo: () => void }[]; subidas: unknown[]; libre: boolean; textura: THREE.Texture };
function nuevo(pegables: Pegable[] = [farola], terreno: Terreno = LLANO) {
 const raiz = new THREE.Group(), lados: number[] = [], atlas: Hecho[] = [], cambios = { n: 0 };
 const fabrica: FabricaAtlas = lado => {
  const a: Hecho = { lado, pedidas: [], subidas: [], libre: false, textura: new THREE.Texture() };
  lados.push(lado); atlas.push(a);
  return { textura: a.textura, pintar(casilla, firma, listo) { a.pedidas.push({ casilla, firma, listo }); }, subir(t) { a.subidas.push(t); }, dispose() { a.libre = true; } };
 };
 const p = new Pegatinas(raiz, pegables, '#1f3fae', fabrica, () => { cambios.n++; }, terreno);
 return { raiz, p, lados, atlas, cambios };
}
const todas = (raiz: THREE.Group) => raiz.children.filter((x): x is THREE.Mesh => x instanceof THREE.Mesh);
const mallas = (raiz: THREE.Group) => todas(raiz).filter(m => m.visible && m.name !== 'previa');
const previas = (raiz: THREE.Group) => todas(raiz).filter(m => m.name === 'previa');
const triangulos = (m: THREE.Mesh) => m.geometry.index!.count / 3;
const alturas = (m: THREE.Mesh) => { const a = m.geometry.getAttribute('position'); return Array.from({ length: a.count }, (_, i) => a.getY(i)); };
/** Lo que se separan del eje de la farola de [0, 10] los lados de la malla: el que menos y el que más. */
const extremos = (m: THREE.Mesh) => {
 const g = m.geometry, d = separaciones({ pos: Array.from(g.getAttribute('position').array), nor: [], uv: [], indices: Array.from(g.index!.array) }, [0, 10]);
 return [Math.min(...d) - 0.07 * APOTEMA, Math.max(...d) - 0.07 * APOTEMA];
};
/** Los triángulos de unas pegatinas de la columna. */
const suyos = (...lista: Pegatina[]) => lista.reduce((n, p) => n + hoja({ superficie: columna, u: p.u, v: p.v, giro: p.giro }, 0, 0.001, ENTERA).indices.length / 3, 0);

type Hoja = ReturnType<typeof hoja>;
const ENTERA: [number, number, number, number] = [0, 0, 1, 1];
const LADO_PRISMA = Math.PI / 6, APOTEMA = Math.cos(Math.PI / 12);
const trianguloDe = (h: Hoja, t: number) => [0, 1, 2].map(k => new THREE.Vector3(...h.pos.slice(h.indices[t + k] * 3, h.indices[t + k] * 3 + 3))) as [THREE.Vector3, THREE.Vector3, THREE.Vector3];
const area = (h: Hoja) => { let a = 0; for (let t = 0; t < h.indices.length; t += 3) a += new THREE.Triangle(...trianguloDe(h, t)).getArea(); return a; };
/** La normal del lado del prisma (12 caras, aristas cada 30° desde +z) en el que cae un triángulo, por su centro. */
function normalDeLado([a, b, c]: THREE.Vector3[], [x, z]: Punto): THREE.Vector3 {
 const m = a.clone().add(b).add(c).divideScalar(3), lado = (Math.floor(Math.atan2(m.x - x, m.z - z) / LADO_PRISMA) + 0.5) * LADO_PRISMA;
 return new THREE.Vector3(Math.sin(lado), 0, Math.cos(lado));
}
/** Lo que cada vértice se separa del eje, medido en la normal de su lado. */
function separaciones(h: Hoja, eje: Punto): number[] {
 const r: number[] = [];
 for (let t = 0; t < h.indices.length; t += 3) {
  const tri = trianguloDe(h, t), n = normalDeLado(tri, eje);
  for (const p of tri) r.push((p.x - eje[0]) * n.x + (p.z - eje[1]) * n.z);
 }
 return r;
}
const posteSenal = parte(senal, 'poste');

test('hoja: en un cilindro cada trozo va plano sobre un lado del prisma que se dibuja', () => {
 for (const [s, eje, r] of [[columna, farola.p, 0.07], [posteSenal, senal.p, 0.038]] as const) for (const giro of [0, 0.2, -0.26]) {
  const h = hoja({ superficie: s, u: 0.5, v: 1.5, giro }, 3, 0.001, ENTERA);
  for (const d of separaciones(h, eje)) cerca(d, r * APOTEMA + 0.001);
  const ys = h.pos.filter((_, i) => i % 3 === 1);
  assert.ok(Math.min(...ys) > 4.4 && Math.max(...ys) < 4.6);
 }
});
test('hoja: dos solapadas y giradas al revés van paralelas, a medio milímetro', () => {
 const giro = Math.PI / 12, abajo = hoja({ superficie: posteSenal, u: 0.3, v: 1.5, giro }, 0, 0.001, ENTERA);
 for (const du of [0, 0.05, 0.13, 0.26, 0.7, -0.4]) {
  const encima = hoja({ superficie: posteSenal, u: 0.3 + du, v: 1.52, giro: -giro }, 0, 0.0015, ENTERA);
  let n = 0;
  for (let t = 0; t < encima.indices.length; t += 3) {
   const tri = trianguloDe(encima, t), normal = normalDeLado(tri, senal.p), [a, b, c] = tri;
   for (let i = 1; i < 12; i++) for (let j = 1; i + j < 12; j++) {
    const p = a.clone().multiplyScalar(1 - (i + j) / 12).addScaledVector(b, i / 12).addScaledVector(c, j / 12);
    // desde el eje, a la misma altura y en el mismo ángulo: dónde está la de abajo
    const eje = new THREE.Vector3(senal.p[0], p.y, senal.p[1]), rayo = new THREE.Ray(eje, p.clone().sub(eje).normalize());
    for (let k = 0; k < abajo.indices.length; k += 3) {
     const q = rayo.intersectTriangle(...trianguloDe(abajo, k), false, new THREE.Vector3());
     if (!q) continue;
     cerca(p.clone().sub(q).dot(normal), 0.0005); n++;
    }
   }
  }
  assert.ok(n > 300, `solo ${n} puntos con u + ${du}`);
 }
});
test('hoja: el área es la de la pegatina, y en un cilindro la de las cuerdas en vez de los arcos', () => {
 cerca(area(hoja({ superficie: parte(senal, 'placa:0'), u: 0.02, v: 0, giro: 0.2 }, 0, 0.001, ENTERA)), 0.01, 1e-9);
 for (const [s, r] of [[columna, 0.07], [posteSenal, 0.038]] as const) for (const u of [0, 0.5, 2]) {
  const cuerda = 2 * (r + 0.001 / APOTEMA) * Math.sin(Math.PI / 12);
  cerca(area(hoja({ superficie: s, u, v: 1.5, giro: 0.2 }, 0, 0.001, ENTERA)), 0.01 * cuerda / (r * LADO_PRISMA), 1e-9);
 }
});
test('hoja: la que cruza ±π es continua y mide lo mismo', () => {
 const en = (u: number) => hoja({ superficie: posteSenal, u, v: 1.5, giro: 0.2 }, 0, 0.001, ENTERA);
 for (const u of [Math.PI, 3.1, -3.1]) {
  const h = en(u);
  cerca(area(h), area(en(0.5)), 1e-9);
  // continua: ningún triángulo es más ancho que un lado del prisma, y una vuelta entera da la misma hoja
  for (let t = 0; t < h.indices.length; t += 3) {
   const [a, b, c] = trianguloDe(h, t);
   for (const [p, q] of [[a, b], [b, c], [c, a]]) assert.ok(Math.hypot(p.x - q.x, p.z - q.z) < 0.0205);
  }
  en(u - Math.sign(u) * 2 * Math.PI).pos.forEach((x, i) => cerca(x, h.pos[i], 1e-9));
 }
});
test('hoja: en una cara plana, dos triángulos', () => {
 assert.equal(hoja({ superficie: parte(senal, 'placa:0'), u: 0, v: 0, giro: 0.2 }, 0, 0.001, ENTERA).indices.length, 6);
});
test('hoja: las caras miran hacia fuera', () => {
 for (const s of [columna, parte(senal, 'placa:0', 0), parte(senal, 'placa:0', 1)]) {
  const sitio = encajar(s, 0.15, s === columna ? 1.5 : 0, 0.2)!, h = hoja(sitio, 0, 0.001, [0, 0, 1, 1]);
  const punto = (a: number[], i: number) => new THREE.Vector3(...a.slice(i * 3, i * 3 + 3));
  assert.ok(h.indices.length > 0);
  const [nx, nz] = puntoDe(sitio, 0).normal;
  assert.ok(punto(h.nor, h.indices[0]).dot(new THREE.Vector3(nx, 0, nz)) > 0);
  for (let t = 0; t < h.indices.length; t += 3) {
   const [a, b, c] = h.indices.slice(t, t + 3), A = punto(h.pos, a);
   const cara = punto(h.pos, b).sub(A).cross(punto(h.pos, c).sub(A));
   for (const i of [a, b, c]) assert.ok(cara.dot(punto(h.nor, i)) > 0, `${s.parte}/${s.cara}, triángulo ${t / 3}`);
  }
 }
});
test('hoja: la firma se lee al derecho mirándola desde fuera, y el giro positivo es antihorario', () => {
 const casos: SitioObjeto[] = [
  { superficie: columna, u: 0.8, v: 1.5, giro: 0.2 },
  { superficie: parte(senal, 'placa:0', 0), u: 0.1, v: 0, giro: 0.2 },
  { superficie: parte(senal, 'placa:0', 1), u: 0.1, v: 0, giro: 0.2 },
  { superficie: parte(semaforo, 'peatones', 1), u: 0, v: 0, giro: 0.2 },
  { superficie: parte(semaforo, 'peatones', 2), u: 0, v: 0, giro: 0.2 },
 ];
 for (const s of casos) {
  const h = hoja(s, 0, 0.001, [0.25, 0.5, 0.5, 0.75]), { centro, normal } = puntoDe(s, 0), caso = `${s.superficie.parte}/${s.superficie.cara}`;
  const camara = new THREE.PerspectiveCamera(30, 1, 0.01, 10);
  camara.position.set(centro[0] + normal[0], centro[1], centro[2] + normal[1]);
  camara.lookAt(...centro);
  camara.updateMatrixWorld();
  // dónde cae en la pantalla la esquina que lleva esa UV
  const esquina = (u: number, v: number) => {
   const i = h.uv.findIndex((x, k) => k % 2 === 0 && x === u && h.uv[k + 1] === v) / 2;
   assert.ok(i >= 0, `${caso}: falta la esquina ${u}, ${v}`);
   return new THREE.Vector3(...h.pos.slice(i * 3, i * 3 + 3)).project(camara);
  };
  const abajo = esquina(0.25, 0.5), derecha = esquina(0.5, 0.5), arriba = esquina(0.25, 0.75);
  assert.ok(derecha.x > abajo.x && arriba.y > abajo.y, caso);
  assert.ok(derecha.y > abajo.y && arriba.x < abajo.x, `${caso}: giro`);
 }
});

test('sin bajar a la calle, o sin nada cerca, no hay ni malla ni atlas', () => {
 const { raiz, p, lados } = nuevo();
 p.poner([PEG], firmas); p.ver(null);
 assert.equal(raiz.children.length, 0);
 p.ver([0, 75]);
 assert.equal(raiz.children.length, 0); assert.deepEqual(lados, []);
});
test('muchas pegatinas de varias firmas son una sola malla', () => {
 const { raiz, p, lados } = nuevo();
 const treinta = Array.from({ length: 30 }, (_, i): Pegatina => ({ ...PEG, id: `s${i}`, firma: `f${i % 3}`, u: i, v: 0.7 + i * 0.05 }));
 p.poner(treinta, muchasFirmas(3)); p.ver([0, 12]);
 assert.equal(mallas(raiz).length, 1); assert.deepEqual(lados, [512]);
 assert.equal(triangulos(mallas(raiz)[0]), suyos(...treinta));
});
test('el atlas crece al pasar de 16 firmas y con 300 se quedan las 256 más cercanas', () => {
 // una farola cada 10 cm: la firma f0 es la más cercana y la f299 la más lejana
 const fila = Array.from({ length: 300 }, (_, i) => farolaEn(`farola:${i}`, [0, i / 10]));
 const una = (_: unknown, i: number): Pegatina => ({ ...PEG, id: `s${i}`, firma: `f${i}`, objeto: `farola:${i}` });
 const { raiz, p, lados, atlas } = nuevo(fila);
 p.poner(Array.from({ length: 16 }, una), muchasFirmas(16)); p.ver([0, -2]);
 assert.deepEqual(lados, [512]);
 p.poner(Array.from({ length: 17 }, una), muchasFirmas(17));
 assert.deepEqual(lados, [512, 1024]);
 assert.deepEqual(atlas.map(a => a.libre), [true, false]);
 p.poner(Array.from({ length: 300 }, una).reverse(), muchasFirmas(300));
 assert.deepEqual(lados, [512, 1024, 2048]);
 const { pedidas } = atlas[2];
 assert.deepEqual(new Set(pedidas.map(x => x.firma)), new Set(Object.values(muchasFirmas(256))));
 assert.equal(new Set(pedidas.map(x => x.casilla)).size, 256); assert.equal(pedidas.length, 256);
 assert.ok(pedidas.every(x => x.casilla >= 0 && x.casilla < 256));
 assert.equal(triangulos(mallas(raiz)[0]), 256 * suyos(PEG));
});
test('con sitio en el atlas, solo se pinta la firma nueva, en la casilla que quedó libre', () => {
 const { p, atlas } = nuevo(), tres = muchasFirmas(3);
 p.poner([{ ...PEG, firma: 'f0' }, { ...ENCIMA, firma: 'f1' }], tres); p.ver([0, 12]);
 const libre = atlas[0].pedidas.find(x => x.firma === tres.f0)!.casilla;
 p.poner([{ ...ENCIMA, firma: 'f1' }, { ...PEG, id: 's3', firma: 'f2' }], tres);
 assert.equal(atlas.length, 1); assert.equal(atlas[0].pedidas.length, 3);
 assert.deepEqual([atlas[0].pedidas[2].casilla, atlas[0].pedidas[2].firma], [libre, tres.f2]);
});
test('cada casilla tiene sus UV: la 0, arriba a la izquierda', () => {
 const { raiz, p } = nuevo();
 p.poner([PEG], firmas); p.ver([0, 12]);
 const uv = Array.from(mallas(raiz)[0].geometry.getAttribute('uv').array);
 const us = uv.filter((_, i) => i % 2 === 0), vs = uv.filter((_, i) => i % 2 === 1);
 assert.deepEqual([Math.min(...us), Math.max(...us), Math.min(...vs), Math.max(...vs)], [0, 0.25, 0.75, 1]);
});
test('a más de 60 m y desde el aire no se ven', () => {
 const { raiz, p } = nuevo(); p.poner([PEG], firmas);
 p.ver([0, 75]); assert.equal(mallas(raiz).length, 0);
 p.ver([0, 12]); assert.equal(mallas(raiz).length, 1);
 p.ver(null); assert.equal(mallas(raiz).length, 0);
});
test('se rehace al moverse más de 10 m, y lo que está a 40 m está siempre', () => {
 const { raiz, p } = nuevo([farola, farolaEn('farola:2', [0, 62])]);
 p.poner([PEG, { ...PEG, id: 's2', objeto: 'farola:2' }], firmas);
 p.ver([0, 11]); const primera = mallas(raiz)[0];
 assert.equal(triangulos(primera), suyos(PEG)); // la segunda está a 51 m
 p.ver([0, 21]); assert.equal(mallas(raiz)[0], primera);
 p.ver([0, 22]); assert.equal(triangulos(mallas(raiz)[0]), suyos(PEG, ENCIMA));
 assert.equal(todas(raiz).length, 1);
});
test('las de encima se dibujan después, esté quien esté más cerca', () => {
 const { raiz, p } = nuevo(), ALTA = { ...ENCIMA, v: 1.58 };
 for (const [de, desde] of [[PEG, [0, 12]], [ALTA, [0.01, 8]]] as [Pegatina, Punto][]) {
  p.poner(de === PEG ? [PEG, { ...ALTA, u: 0.3 }] : [{ ...ALTA, id: 's1', u: 0.3 }, { ...PEG, id: 's2' }], firmas); p.ver(desde);
  const ys = alturas(mallas(raiz)[0]), media = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length;
  assert.equal(media(ys.slice(0, 4)) < media(ys.slice(-4)), de === PEG);
 }
});
test('lo que se pone estando en el aire se ve al bajar al mismo sitio', () => {
 const { raiz, p } = nuevo(); p.poner([PEG], firmas); p.ver([0, 12]); p.ver(null);
 p.poner([PEG, ENCIMA], firmas); assert.equal(mallas(raiz).length, 0);
 p.ver([0, 12]); assert.equal(triangulos(mallas(raiz)[0]), suyos(PEG, ENCIMA));
});
test('la de un objeto que ya no existe no se dibuja ni rompe', () => {
 const { raiz, p } = nuevo();
 p.poner([{ ...PEG, objeto: 'farola:otra' }, { ...PEG, id: 's2', parte: 'poste' }, { ...PEG, id: 's3', cara: 1 }], firmas); p.ver([0, 12]);
 assert.equal(mallas(raiz).length, 0);
});
test('se dibuja donde se guardó, sin volver a encajarla', () => {
 const { raiz, p } = nuevo(); p.poner([{ ...PEG, v: 0.2 }], firmas); p.ver([0, 12]);
 cerca(Math.min(...alturas(mallas(raiz)[0])), 0.15);
});
test('en cuesta, a la altura del terreno', () => {
 // cota 7 justo en el pie de la farola, y otra en cualquier otro punto
 const { raiz, p } = nuevo([farola], { ...LLANO, llano: false, cota: (x, z) => (x === 0 && z === 10 ? 7 : 0) });
 p.poner([PEG], firmas); p.ver([0, 12]);
 const ys = alturas(mallas(raiz)[0]);
 assert.ok(Math.min(...ys) > 8.4 && Math.max(...ys) < 8.6);
});

test('capasPegatinas: la solapada va encima; en otra cara, no cuenta', () => {
 const enPlaca = { ...PEG, objeto: 'senal:1', parte: 'placa:0', v: 0 };
 assert.deepEqual([...capasPegatinas([enPlaca, { ...enPlaca, id: 's2', u: 0.02 }, { ...enPlaca, id: 's3', cara: 1 }])], [['s1', 0], ['s2', 1], ['s3', 0]]);
});
test('capasPegatinas: a menos de 13 cm, y en un cilindro por el arco más corto', () => {
 const capa = (a: Partial<Pegatina>, b: Partial<Pegatina>) => capasPegatinas([{ ...PEG, ...a }, { ...PEG, id: 's2', ...b }]).get('s2');
 assert.equal(capa({}, { v: 1.625 }), 1); assert.equal(capa({}, { v: 1.635 }), 0);
 assert.equal(capa({}, { u: 0.125 / 0.07 }), 1); assert.equal(capa({}, { u: 0.135 / 0.07 }), 0);
 assert.equal(capa({ u: 3.1 }, { u: -3.1 }), 1);
 const base = { parte: 'base' }, poste = { objeto: 'semaforo:osm1-p1', parte: 'poste' };
 assert.equal(capa(base, { ...base, u: 0.125 / 0.15 }), 1); assert.equal(capa(base, { ...base, u: 0.135 / 0.15 }), 0);
 assert.equal(capa(poste, { ...poste, u: 0.125 / 0.055 }), 1); assert.equal(capa(poste, { ...poste, u: 0.135 / 0.055 }), 0);
});
test('capasPegatinas: sin tope, y cada una sobre la más alta de las que tapa', () => {
 const r = capasPegatinas(Array.from({ length: 40 }, (_, i) => ({ ...PEG, id: `s${i}` })));
 assert.equal(r.get('s39'), 39);
});
test('la primera a 1 mm y cada solapada, medio más fuera', () => {
 const { raiz, p } = nuevo(); p.poner([PEG, ENCIMA], firmas); p.ver([0, 12]);
 const [min, max] = extremos(mallas(raiz)[0]);
 cerca(min, 0.001); cerca(max, 0.0015);
});

const rayo = () => new THREE.Raycaster(new THREE.Vector3(0, 1.5, 13), new THREE.Vector3(0, 0, -1));
test('tocada: devuelve la de encima; la oculta no se toca ni se ve', () => {
 const { raiz, p } = nuevo(); p.poner([PEG, ENCIMA], firmas); p.ver([0, 12]);
 const t = p.tocada(rayo())!;
 assert.equal(t.id, 's2'); cerca(t.distancia, 3 - 0.0715, 1e-3);
 p.ocultar('s2');
 assert.equal(p.tocada(rayo())?.id, 's1'); assert.equal(triangulos(mallas(raiz)[0]), suyos(PEG));
 p.mostrar();
 assert.equal(p.tocada(rayo())?.id, 's2'); assert.equal(triangulos(mallas(raiz)[0]), suyos(PEG, ENCIMA));
});
test('tocada: acierta aunque cada pegatina tenga un número distinto de triángulos', () => {
 const { p } = nuevo(), lista = [0, 0.26, -0.26, 0.1, 0].map((giro, i): Pegatina => ({ ...PEG, id: `s${i}`, u: i * 0.13, v: 0.8 + i * 0.3, giro }));
 assert.ok(new Set(lista.map(x => suyos(x))).size > 1);
 p.poner(lista, firmas); p.ver([0, 12]);
 for (const x of lista) for (const [du, dv] of [[0.02, 0.01], [0.5, 0.03], [-0.5, -0.03]]) {
  const u = x.u + du, d = new THREE.Vector3(Math.sin(u), 0, Math.cos(u));
  assert.equal(p.tocada(new THREE.Raycaster(new THREE.Vector3(d.x, x.v + dv, 10 + d.z), d.negate()))?.id, x.id);
 }
});
test('tocada: ni al lado, ni por detrás, ni desde el aire', () => {
 const { p } = nuevo(); assert.equal(p.tocada(rayo()), null);
 p.poner([PEG], firmas); p.ver([0, 12]);
 assert.equal(p.tocada(new THREE.Raycaster(new THREE.Vector3(1, 1.5, 13), new THREE.Vector3(0, 0, -1))), null);
 assert.equal(p.tocada(new THREE.Raycaster(new THREE.Vector3(0, 1.5, 7), new THREE.Vector3(0, 0, 1))), null);
 p.ver(null); assert.equal(p.tocada(rayo()), null);
});

test('previa: una malla aparte, sobre las que tapa ahí y no más, que no se toca', () => {
 const { raiz, p, cambios } = nuevo(), sitio = (v: number): SitioObjeto => ({ superficie: columna, u: 0, v, giro: 0 });
 p.poner([PEG, ENCIMA], firmas); p.ver([0, 12]);
 const n = cambios.n;
 p.previa({ sitio: sitio(1.5), firma: 'f9', imagen: PNG });
 assert.ok(cambios.n > n); assert.equal(previas(raiz).length, 1); assert.equal(mallas(raiz).length, 1);
 cerca(extremos(previas(raiz)[0])[0], 0.002); // capa 2
 const papel = (previas(raiz)[0].material as THREE.Material[]).find(m => m.transparent)!;
 assert.equal(papel.opacity, 0.82);
 assert.equal(p.tocada(rayo())?.id, 's2');
 p.previa({ sitio: sitio(2.2), firma: 'f9', imagen: PNG });
 assert.equal(previas(raiz).length, 1); cerca(extremos(previas(raiz)[0])[0], 0.001); // ahí no tapa ninguna
 p.previa(null); assert.equal(previas(raiz).length, 0);
});
test('subir: lo pintado llega a la tarjeta, en el atlas de las puestas y en el de la previa', () => {
 const { p, atlas } = nuevo(), tarjeta = {} as Tarjeta;
 p.subir(tarjeta); // sin atlas, nada
 p.poner([PEG], firmas); p.ver([0, 12]);
 p.previa({ sitio: { superficie: columna, u: 0, v: 2.2, giro: 0 }, firma: 'f9', imagen: PNG });
 p.subir(tarjeta);
 assert.deepEqual(atlas.map(a => a.subidas.length), [1, 1]);
 assert.ok(atlas.every(a => a.subidas[0] === tarjeta));
});
test('previa: al moverla no se vuelve a cargar la firma; al quitarla o subir se libera todo', () => {
 const { raiz, p, atlas } = nuevo([farola], { ...LLANO, cota: () => 7 }), v = { firma: 'f1', imagen: PNG };
 p.ver([0, 12]);
 p.previa({ ...v, sitio: { superficie: columna, u: 0, v: 1.5, giro: 0 } });
 p.previa({ ...v, sitio: { superficie: columna, u: 1, v: 1.5, giro: 0 } });
 assert.equal(atlas.length, 1);
 assert.ok(Math.min(...alturas(previas(raiz)[0])) > 8.4);
 p.previa({ firma: 'f2', imagen: `${PNG}2`, sitio: { superficie: columna, u: 1, v: 1.5, giro: 0 } });
 assert.deepEqual(atlas.map(a => a.libre), [true, false]);
 p.ver(null);
 assert.equal(raiz.children.length, 0); assert.ok(atlas.every(a => a.libre));
});

test('una firma que carga tarde, con su atlas ya cambiado o todo destruido, no hace nada', () => {
 const fila = Array.from({ length: 17 }, (_, i): Pegatina => ({ ...PEG, id: `s${i}`, firma: `f${i}`, u: i }));
 const { p, atlas, cambios } = nuevo();
 p.poner([{ ...PEG, firma: 'f0' }], muchasFirmas(17)); p.ver([0, 12]);
 let n = cambios.n;
 atlas[0].pedidas[0].listo(); assert.equal(cambios.n, n + 1);
 p.poner(fila, muchasFirmas(17));
 n = cambios.n;
 atlas[0].pedidas[0].listo(); assert.equal(cambios.n, n);
 atlas[1].pedidas[0].listo(); assert.equal(cambios.n, n + 1);
 p.previa({ sitio: { superficie: columna, u: 0, v: 1.5, giro: 0 }, firma: 'f1', imagen: PNG });
 p.destruir();
 n = cambios.n;
 for (const a of atlas) for (const x of a.pedidas) x.listo();
 assert.equal(cambios.n, n);
});
test('al rehacer, al quedarse sin ninguna y al destruir se libera lo que había', () => {
 const { raiz, p, atlas } = nuevo(); let libres = 0;
 const vigilar = () => mallas(raiz)[0].geometry.addEventListener('dispose', () => { libres++; });
 p.poner([PEG], firmas); p.ver([0, 12]); vigilar();
 p.poner([PEG, ENCIMA], firmas); assert.equal(libres, 1); vigilar();
 p.poner([], {}); assert.equal(libres, 2);
 assert.equal(raiz.children.length, 0); assert.equal(atlas[0].libre, true);
 p.poner([PEG], firmas); vigilar();
 let material = 0;
 (mallas(raiz)[0].material as THREE.Material).addEventListener('dispose', () => { material++; });
 p.destruir();
 assert.equal(libres, 3); assert.equal(material, 1); assert.equal(raiz.children.length, 0); assert.ok(atlas.every(a => a.libre));
});
