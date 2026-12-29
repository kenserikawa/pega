// Los rótulos de las comisarías y los hospitales: una sola malla, por fuera de su pared y por encima de la gente.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { crearMundo } from '../calle/mundo.ts';
import { RECINTOS, VALLAS } from '../calle/recintosMalasana.ts';
import { RotulosSedes } from '../calle/rotulosSedes.ts';
import { puertaDe, SEDES } from '../calle/sedes.ts';
import { zonaReal } from './zonaReal.ts';

const M = crearMundo(zonaReal(), VALLAS, RECINTOS), PUERTAS = SEDES.map(s => puertaDe(M, s)!);

test('rótulos: una malla con un material, delante de su pared y a más de 2,8 m del suelo', () => {
 const r = new RotulosSedes(PUERTAS, new THREE.Texture()), pos = r.malla.geometry.getAttribute('position'), n = pos.count / PUERTAS.length;
 assert.ok(r.malla.isMesh && !Array.isArray(r.malla.material));
 assert.ok(Number.isInteger(n) && n < 100, `${n} vértices por puerta`);
 PUERTAS.forEach(({ centro: [cx, , cz], normal: [nx, nz] }, k) => {
  const suelo = M.terreno.cota(cx, cz);
  for (let i = k * n; i < (k + 1) * n; i++) {
   // `centro` está a 8 cm de la pared.
   const fuera = (pos.getX(i) - cx) * nx + (pos.getZ(i) - cz) * nz + 0.08;
   assert.ok(fuera >= 0.049 && fuera < 0.8, `a ${fuera} m de la pared`);
   assert.ok(pos.getY(i) - suelo > 2.8, `a ${pos.getY(i) - suelo} m del suelo`);
  }
 });
});

test('rótulos: se ven a pie de calle y cerca; desde el aire, no', () => {
 const r = new RotulosSedes(PUERTAS, new THREE.Texture());
 assert.equal(r.malla.visible, false);
 r.ver(PUERTAS[0].sale); assert.equal(r.malla.visible, true);
 r.ver([-600, -500]); assert.equal(r.malla.visible, false);
 r.ver(PUERTAS[2].sale); r.ver(null); assert.equal(r.malla.visible, false);
});
