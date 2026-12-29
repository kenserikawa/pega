// Las bocas de metro por dentro: el suelo que se abre, y que la obra tape el borde y no se salga de su sitio.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { Atlas } from '../calle/atlas.ts';
import type { Punto } from '../../datos/lib/tipos.ts';
import { BocasMetro, geometriaBoca, huecoDe } from '../calle/bocas.ts';
import { crearMateriales } from '../calle/estilo.ts';
import { geometriaPoligonos, perforar } from '../calle/geometria.ts';
import { construirGrafico } from '../calle/grafico.ts';
import { type Boca, BOCAS, enBoca, ESTACIONES } from '../calle/metro.ts';
import { terrenoDe } from '../calle/terreno.ts';
import { zonaReal } from './zonaReal.ts';

const ATLAS: Atlas = { textura: null, mascaraLuces: null, celda: () => [0, 0, 1, 1] };

const area = (g: THREE.BufferGeometry) => {
 const p = g.getAttribute('position').array;
 let s = 0;
 for (let i = 0; i < p.length; i += 9) s += Math.abs((p[i + 3] - p[i]) * (p[i + 8] - p[i + 2]) - (p[i + 6] - p[i]) * (p[i + 5] - p[i + 2])) / 2;
 return s;
};
/** Las alturas de una geometría sin índice en la vertical de p. */
const alturas = (g: THREE.BufferGeometry, [x, z]: Punto) => {
 const p = g.index ? g.toNonIndexed().getAttribute('position').array : g.getAttribute('position').array, r: number[] = [];
 for (let i = 0; i < p.length; i += 9) {
  const [ax, ay, az, bx, by, bz, cx, cy, cz] = p.slice(i, i + 9), d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
  if (Math.abs(d) < 1e-9) continue;
  const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d;
  if (u >= -1e-6 && v >= -1e-6 && u + v <= 1 + 1e-6) r.push(u * ay + v * by + (1 - u - v) * cy);
 }
 return r;
};
const PLAZA: Punto[] = [[0, 0], [20, 0], [20, 20], [0, 20]];
const suelto = (b: Partial<Boca> = {}): Boca => ({ p: [10, 10], rumbo: 0.5, ancho: 3.2, largo: 6, ...b });

test('perforar quita el área del hueco y ni un palmo más, aunque pille a varios triángulos', () => {
 const antes = geometriaPoligonos([[PLAZA]]), h = huecoDe(suelto());
 const lado = (a: Punto, b: Punto) => Math.hypot(a[0] - b[0], a[1] - b[1]), quita = lado(h[0], h[1]) * lado(h[1], h[2]);
 const g = perforar(antes, [h]);
 assert.ok(Math.abs(area(g) - (400 - quita)) < 1e-2, `${area(g)}`);
 assert.equal(alturas(g, [10, 10]).length, 0);
 assert.ok(alturas(g, [2, 2]).length > 0);
 for (const orden of [h, [...h].reverse()]) assert.ok(Math.abs(area(perforar(geometriaPoligonos([[PLAZA]]), [orden])) - (400 - quita)) < 1e-2, 'da igual el sentido');
});

test('perforar deja como está lo que no toca, y las caras siguen mirando arriba', () => {
 const antes = geometriaPoligonos([[PLAZA]]);
 assert.equal(perforar(antes, [huecoDe(suelto({ p: [100, 100] }))]), antes);
 const p = perforar(antes, [huecoDe(suelto())]).getAttribute('position').array;
 for (let i = 0; i < p.length; i += 9) assert.ok((p[i + 5] - p[i + 2]) * (p[i + 6] - p[i]) - (p[i + 3] - p[i]) * (p[i + 8] - p[i + 2]) > -1e-6);
});

const Z = zonaReal(), T = terrenoDe(Z), cota = (x: number, z: number) => T.cota(x, z);

test('en el barrio, cada boca tiene su hueco en todas las capas del suelo, y alrededor sigue habiendo suelo', () => {
 const m = crearMateriales(ATLAS), g = construirGrafico(Z, m, BOCAS.map(huecoDe)), suelos = g.ciudad.filter(x => [m.calzada, m.suelo, m.peatonal].includes(x.material as never));
 const hay = (p: Punto) => suelos.some(x => { const e = x.geometry.boundingSphere!; return Math.hypot(e.center.x - p[0], e.center.z - p[1]) < e.radius + 1 && alturas(x.geometry, p).length > 0; });
 for (const b of BOCAS) {
  for (const z of [-1.5, 0, 1]) assert.ok(!hay(enBoca(b, [0, z])), `${b.p}: tapado en ${z}`);
  for (const q of [[b.ancho / 2 + 0.1, 0], [-b.ancho / 2 - 0.1, 0], [0, -b.largo / 2 - 0.1], [0, b.largo / 2]] as Punto[]) assert.ok(hay(enBoca(b, q)), `${b.p}: sin suelo en ${q}`);
 }
});

test('la obra no se sale de su sitio y tapa el borde del hueco, también en cuesta', () => {
 for (const b of BOCAS) {
  const { obra, reja } = geometriaBoca(b, cota), s = Math.sin(b.rumbo), c = Math.cos(b.rumbo);
  for (const g of [obra, reja]) {
   const p = g.getAttribute('position').array;
   for (let i = 0; i < p.length; i += 3) {
    const dx = p[i] - b.p[0], dz = p[i + 2] - b.p[1], x = dx * c - dz * s, z = dx * s + dz * c;
    assert.ok(Math.abs(x) <= b.ancho / 2 + 0.05 && Math.abs(z) <= b.largo / 2 + 0.05, `${b.p}: ${x}, ${z}`);
   }
  }
  // En cada punto del borde del hueco, algo de la obra queda por encima del suelo.
  const h = huecoDe(b);
  h.forEach((a, k) => {
   const d = h[(k + 1) % 4];
   for (let i = 1; i < 8; i++) {
    const q: Punto = [a[0] + ((d[0] - a[0]) * i) / 8, a[1] + ((d[1] - a[1]) * i) / 8];
    assert.ok(Math.max(...alturas(obra, q)) > cota(...q), `${b.p}: rendija en el borde ${k}`);
   }
  });
 }
});

test('una malla por boca, ligera: la reja solo de cerca, y lo demás siempre', () => {
 const x = new BocasMetro(ESTACIONES, T, new THREE.Texture());
 assert.equal([...x.pasos()].length, 13);
 assert.equal(x.raiz.children.length, 13);
 const rejas = () => x.raiz.children.filter(b => b.getObjectByName('reja')!.visible).length;
 x.ver(null); assert.equal(rejas(), 0);
 x.ver(ESTACIONES[0].bocas[0].p); assert.equal(rejas(), 1);
 assert.ok(x.raiz.children.every(b => b.visible));
 // Desde el aire se puede tocar: el rayo dice qué boca es, también por el hueco.
 for (const b of BOCAS) { const r = new THREE.Raycaster(new THREE.Vector3(b.p[0], 200, b.p[1]), new THREE.Vector3(0, -1, 0)); assert.equal(x.tocada(r)?.boca, b); }
 assert.equal(x.tocada(new THREE.Raycaster(new THREE.Vector3(0, 200, 0), new THREE.Vector3(0, -1, 0))), null);
 let n = 0;
 x.raiz.traverse(o => { const g = (o as THREE.Mesh).geometry; if (g) n += (g.index ? g.index.count : g.getAttribute('position').count) / 3; });
 assert.ok(n / 13 < 4500, `${Math.round(n / 13)} triángulos por boca`);
 x.dispose();
 assert.equal(x.raiz.parent, null);
});
