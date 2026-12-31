import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dentro } from '../../datos/lib/plano.ts';
import type { Punto } from '../../datos/lib/tipos.ts';
import { rumboDeFrente, mirarDesdeDetras, acercar, alcance, CABECEO, camaraDetras, conSitioDetras, DETRAS, DETRAS_VERTICAL, encuadrePara, ladoLibre, mezclarEncuadre, encuadreObjeto, encuadreSuelo, ojoDetras, opacidad, rumboDespejado, rumboDeHuida, SITIO_DETRAS, entreMedias } from '../calle/camara.ts';
import { alturaSuelo, bajadaHacia, clave, crearMundo, libre, poseCruce, puntoDeAcera, sobreCalzada } from '../calle/mundo.ts';
import { zonaReal } from './zonaReal.ts';
import { crearJugador, pasoJugador } from '../calle/fisica.ts';
import { puestoParaPintar, zonaParaPintar } from '../calle/zonas.ts';
import { caja4, edificio, farola, ZONA_PRUEBA } from './zonaPrueba.ts';

const m = crearMundo(ZONA_PRUEBA);
const cerca = (a: number[], b: number[], e = 1e-6) => a.forEach((x, i) => assert.ok(Math.abs(x - b[i]) < e, `${a} ≠ ${b}`));
/** La cámara tal como quedará, con el lado que elija. */
const camara = (mm: typeof m, p: Punto, rumbo: number, cabeceo = 0) => {
 const pies: [number, number, number] = [p[0], alturaSuelo(mm, p), p[1]];
 return camaraDetras(mm, pies, rumbo, cabeceo, { ...DETRAS, lado: ladoLibre(mm, pies, rumbo, cabeceo, DETRAS) });
};

test('sin nada detrás, a 3 m, a la altura de la cabeza y a la derecha: el muñeco queda a la izquierda', () => {
 // Mirando a +z, la derecha es −x.
 cerca(camaraDetras(m, [20, 0, 20], 0, 0, DETRAS).posicion, [19.5, 1.6, 17]);
 cerca(camaraDetras(m, [20, 0, 20], Math.PI / 2, 0, DETRAS).posicion, [17, 1.6, 20.5]);
});
test('centrarse sola: hacia el frente si detrás cabe y, con la espalda pegada a la pared, en tres cuartos y con sitio', () => {
 const G = Math.PI / 180, de = (p: Punto, ahora: number, e = DETRAS) => rumboDeFrente(m, [p[0], alturaSuelo(m, p), p[1]], 0, ahora, e);
 assert.equal(de([20, 20], 2), 0);
 assert.equal(de([55, 62.5], 2), 0);
 for (const e of [DETRAS, DETRAS_VERTICAL]) for (const ahora of [1, -1]) {
  const r = de([55, 60.35], ahora, e), pies: [number, number, number] = [55, alturaSuelo(m, [55, 60.35]), 60.35];
  assert.ok(r * ahora >= 45 * G - 1e-9 && r * ahora <= 90 * G + 1e-9, `${r / G}°`);
  assert.ok(camaraDetras(m, pies, r, 0, { ...e, lado: ladoLibre(m, pies, r, 0, e) }).distancia >= SITIO_DETRAS);
 }
});
test('al mirar hacia abajo, sube', () => {
 const { posicion } = camaraDetras(m, [20, 0, 20], 0, -Math.PI / 6, DETRAS);
 cerca(posicion, [19.5, 1.6 + 1.5, 20 - 3 * Math.cos(Math.PI / 6)]);
});
test('con una pared detrás se queda por delante', () => {
 const { posicion: [x, , z], distancia } = camara(m, [55, 62], 0);
 assert.ok(z > 60.2 && z < 62, `${z}`);
 assert.ok(distancia > 1 && distancia < 2);
 assert.ok(!dentro([x, z], ZONA_PRUEBA.edificios[0].planta));
});
test('pegado a una pared a la derecha y mirando a lo largo de ella, la cámara no se le echa encima', () => {
 // La pared x = 60 queda a su derecha mirando a +z desde x = 60,4.
 assert.ok(camara(m, [60.4, 58], 0).distancia > 2.5);
 // Y girada 15°, de modo que la cámara se iría contra la pared, cambia de lado.
 assert.ok(camara(m, [60.4, 58], 15 * Math.PI / 180).distancia > 1.5);
});
test('pasa por encima de un edificio más bajo que ella', () => {
 const bajo = crearMundo({ ...ZONA_PRUEBA, edificios: [{ ...ZONA_PRUEBA.edificios[0], altura: 1 }] });
 assert.equal(camaraDetras(bajo, [55, 0, 62], 0, 0, DETRAS).distancia, 3);
});
test('nunca baja del suelo', () => {
 for (const p of [[20, 20], [100, 0]] as Punto[])
  for (let c = CABECEO.min; c <= CABECEO.max + 1e-9; c += (CABECEO.max - CABECEO.min) / 20)
   assert.ok(camara(m, p, 1, c).posicion[1] >= alturaSuelo(m, p) + 0.2 - 1e-6);
});
test('en la zona real nunca entra en un edificio', () => {
 const zona = zonaReal(), mm = crearMundo(zona);
 let n = 0;
 for (let k = 0; n < 200; k++) {
  const c = zona.cruces[k % zona.cruces.length].p, a = k * 2.4, p = puntoDeAcera(mm, [c[0] + Math.cos(a) * (k % 60), c[1] + Math.sin(a) * (k % 60)]);
  if (!p) continue;
  n++;
  for (let g = 0; g < 24; g++) for (const cab of [-1.05, 0, 0.87]) {
   const { posicion: [x, y, z] } = camara(mm, p, (g / 24) * 2 * Math.PI, cab);
   // Con las esquinas del plano cercano: a 0,2 m a la redonda.
   for (const [dx, dz] of [[0, 0], [0.2, 0], [-0.2, 0], [0, 0.2], [0, -0.2]])
    assert.ok(!mm.celdas.get(clave(Math.floor((x + dx) / 20), Math.floor((z + dz) / 20)))?.edificios.some(e => mm.terreno.base(e) + e.altura > y && dentro([x + dx, z + dz], e.planta)), `${p} ${g} ${cab}`);
  }
 }
});
test('al alejarse de una pared, la cámara no tiembla', () => {
 let d = 0, antes = -Infinity;
 for (let k = 0; k < 240; k++) {
  const z = 60.4 + (k * 2) / 60, pies: [number, number, number] = [55, 0, z];
  d = acercar(d, alcance(m, pies, 0, 0, DETRAS), 1 / 60);
  const c = z - d;
  if (k > 30) assert.ok(c >= antes - 0.002, `retrocede ${(antes - c).toFixed(3)} m en el fotograma ${k}`);
  antes = c;
 }
});
test('ante una pared, al instante; si solo se ve venir, deprisa pero sin saltar; y se aleja poco a poco', () => {
 assert.equal(acercar(3, { posible: 1, comoda: 1 }, 1 / 60), 1);
 const x = acercar(3, { posible: 3, comoda: 1 }, 1 / 60);
 assert.ok(x < 3 && x > 2.3, `${x}`);
 let d = 1, t = 0;
 while (d < 3) { d = acercar(d, { posible: 3, comoda: 3 }, 1 / 60); t += 1 / 60; }
 assert.equal(d, 3);
 assert.ok(t > 0.4 && t < 0.8, `${t}`);
});
test('el muñeco se desvanece cuando la cámara se le acerca a menos de 1 m', () => {
 assert.equal(opacidad(1), 1); assert.equal(opacidad(3), 1); assert.equal(opacidad(0.5), 0); assert.equal(opacidad(0), 0);
 assert.ok(opacidad(0.7) > 0 && opacidad(0.7) < opacidad(0.8) && opacidad(0.8) < 1);
});
test('en vertical, más lejos y más centrado; y se puede pasar de un encuadre a otro', () => {
 assert.equal(encuadrePara(390 / 844), DETRAS_VERTICAL);
 assert.equal(encuadrePara(1.7), DETRAS);
 assert.ok(DETRAS_VERTICAL.distancia > DETRAS.distancia && DETRAS_VERTICAL.lado < DETRAS.lado);
 assert.deepEqual(mezclarEncuadre({ distancia: 3, lado: 0.5, altura: 1.6 }, { distancia: 1, lado: 1.5, altura: 1.6 }, 0.5), { distancia: 2, lado: 1, altura: 1.6 });
});

// ---------- dónde ponerse al bajar ----------
const sitio = (mm: typeof m, p: Punto, rumbo: number) => camara(mm, p, rumbo).distancia;
test('ojoDetras: desde dónde se mira al bajar; ninguno si la cámara no cabe o le queda un poste justo delante', () => {
 cerca(ojoDetras(m, [20, 20], 0, DETRAS)!, [19.5, 17]);
 assert.equal(ojoDetras(m, [55, 60.5], 0, DETRAS), null);
 const conPoste = crearMundo({ ...ZONA_PRUEBA, pegables: [farola([19.5, 18.2])] });
 assert.equal(ojoDetras(conPoste, [20, 20], 0, DETRAS), null);
});
test('conSitioDetras: con sitio de sobra devuelve la misma pose', () => {
 const pose = { p: [20, 20] as Punto, rumbo: 1 };
 assert.deepEqual(conSitioDetras(m, pose), pose);
});
test('conSitioDetras: de espaldas a una pared se gira o se corre hasta que cabe la cámara', () => {
 const r = conSitioDetras(m, { p: [55, 60.5], rumbo: 0 });
 assert.ok(sitio(m, r.p, r.rumbo) >= SITIO_DETRAS && libre(m, r.p));
 assert.ok(Math.hypot(r.p[0] - 55, r.p[1] - 60.5) <= 8);
});
test('conSitioDetras: en toda la zona real, tocando cualquier calle, hay sitio y es buena acera', () => {
 const zona = zonaReal(), mm = crearMundo(zona);
 let malas = 0, n = 0;
 for (const c of zona.calles) {
  const q = c.eje[Math.floor(c.eje.length / 2)], b = bajadaHacia(mm, q, 0);
  if (!b) continue;
  const r = conSitioDetras(mm, b);
  n++;
  assert.ok(libre(mm, r.p) && !sobreCalzada(mm, r.p), c.id);
  if (sitio(mm, r.p, r.rumbo) < SITIO_DETRAS) malas++;
 }
 assert.ok(n > 300 && malas <= n * 0.01, `${malas} de ${n}`);
});
test('poseCruce mira desde la cámara: se ven tantos semáforos o más que con la pose de los ojos', () => {
 const zona = zonaReal(), mm = crearMundo(zona), semi = 0.28;
 const ojo = (p: Punto, rumbo: number) => ojoDetras(mm, p, rumbo, DETRAS);
 // Semáforos dentro del encuadre de la cámara (sin contar tapados: basta para comparar).
 const vistos = (pose: { p: Punto; rumbo: number }, focos: Punto[]) => {
  const c = camara(mm, pose.p, pose.rumbo).posicion;
  return focos.filter(f => { const a = Math.atan2(f[0] - c[0], f[1] - c[2]) - pose.rumbo; return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) <= semi; }).length;
 };
 let antes = 0, ahora = 0;
 for (const c of zona.cruces.filter((_, i) => i % 3 === 0)) {
  const focos = zona.pegables.flatMap(x => (x.tipo === 'semaforo' && x.cruce === c.id ? [x.p] : []));
  const pose = poseCruce(mm, c.p, focos, semi, ojo);
  antes += vistos(poseCruce(mm, c.p, focos, semi), focos); ahora += vistos(pose, focos);
  assert.ok(camara(mm, pose.p, pose.rumbo).distancia >= SITIO_DETRAS, String(c.id));
 }
 assert.ok(ahora >= antes, `${ahora} frente a ${antes}`);
});
test('mirarDesdeDetras: lo que se quiere ver queda en el centro de la cámara', () => {
 const pies: [number, number, number] = [20, 0, 20];
 for (const meta of [[23, 1.5, 21], [18, 1.5, 18], [20, 1.2, 24]] as [number, number, number][]) {
  const e = { distancia: 2.6, lado: 0.8, altura: 1.6 }, r = mirarDesdeDetras(m, pies, meta, e);
  const { posicion: c } = camaraDetras(m, pies, r.rumbo, r.cabeceo, e);
  const l = Math.hypot(meta[0] - c[0], meta[1] - c[1], meta[2] - c[2]);
  const ve = [c[0] + Math.sin(r.rumbo) * Math.cos(r.cabeceo) * l, c[1] + Math.sin(r.cabeceo) * l, c[2] + Math.cos(r.rumbo) * Math.cos(r.cabeceo) * l];
  assert.ok(Math.hypot(ve[0] - meta[0], ve[1] - meta[1], ve[2] - meta[2]) < 0.05, `${ve} ${meta}`);
 }
});
test('encuadreObjeto: la pegatina que el muñeco acaba de pegar queda en el centro y se ve casi de frente', () => {
 const pies: [number, number, number] = [20, 0, 20];
 for (const v of [0.3, 1.5, 2.5]) for (const metros of [0.55, 0.8, 2, 4]) for (const aspecto of [0.46, 1.6]) {
  const meta: [number, number, number] = [20, v, 20 + metros], e = encuadreObjeto(aspecto, metros), r = mirarDesdeDetras(m, pies, meta, e);
  const { posicion: c } = camaraDetras(m, pies, r.rumbo, r.cabeceo, e);
  cerca([Math.atan2(meta[0] - c[0], meta[2] - c[2]), Math.atan2(meta[1] - c[1], Math.hypot(meta[0] - c[0], meta[2] - c[2]))], [r.rumbo, r.cabeceo], 2 * Math.PI / 180); // a 0,55 m, las de 0,3 y 2,5 m de alto topan con CABECEO y quedan a menos de 2° del centro
  assert.ok(Math.abs(r.rumbo) < 40 * Math.PI / 180, `a ${metros} m y ${v} de alto la ve a ${r.rumbo} rad`);
 }
});
test('rumboDespejado: ni los policías ni la pared quedan entre la cámara y quien está en el suelo', () => {
 const m = crearMundo(ZONA_PRUEBA), pies: [number, number, number] = [55, 0, 48], e = encuadreSuelo(1.6);
 for (const estorban of [[[55, 47.2]], [[54.3, 47.7], [55.7, 47.7]], []] as [number, number][][]) {
  const r = rumboDespejado(m, pies, 0, estorban, e, e.cabeceo), c = camaraDetras(m, pies, r, e.cabeceo, e);
  assert.ok(c.distancia > 2.5, `${c.distancia}`);
  for (const q of estorban) {
   const a = Math.atan2(q[0] - pies[0], q[1] - pies[2]) - Math.atan2(c.posicion[0] - pies[0], c.posicion[2] - pies[2]);
   assert.ok(Math.cos(a) < 0.75, `${q} tapa`);
  }
 }
 assert.equal(rumboDespejado(m, pies, 0, [], e, e.cabeceo), 0, 'si no estorba nada, no gira');
});
test('entreMedias: quien se cruza entre la cámara y lo que se mira', () => {
 const c = { x: 0, y: 1.6, z: 4 }, a = { x: 0, y: 1.25, z: 0 };
 assert.equal(entreMedias(c, a, [0.3, 2], 1), true);
 assert.equal(entreMedias(c, a, [2.5, 2], 1), false, 'a un lado');
 assert.equal(entreMedias(c, a, [0, 6], 1), false, 'detrás de la cámara');
});
test('al salir de pintar con la patrulla encima se mira a lo largo de la pared, hacia el lado contrario', () => {
 // La pared es z = 60 y da a +z.
 const pies: Punto = [55, 60.65], pared = Math.PI;
 cerca([rumboDeHuida(m, pies, pared, [80, 70])], [-Math.PI / 2]);
 cerca([rumboDeHuida(m, pies, pared, [30, 70])], [Math.PI / 2]);
 const tapada = crearMundo({ ...ZONA_PRUEBA, edificios: [...ZONA_PRUEBA.edificios, edificio('t', caja4(45, 60, 50, 80))] });
 cerca([rumboDeHuida(tapada, pies, pared, [80, 70])], [Math.PI / 2]);
});
test('al salir de pintar, correr hacia delante aleja de la pared donde se pintaba (también en calles estrechas)', () => {
 const mm = crearMundo(zonaReal()), malos: string[] = [];
 for (const p of [[81.7, 225.3], [387.6, 132.2], [10.5, -7.3], [-265.1, -420.7], [-251.8, -326.5], [445.8, -282.2], [-150.8, 135.2]] as Punto[]) {
  const q = zonaParaPintar(mm, p, []);
  assert.ok(typeof q !== 'string', `${p}: ${q}`);
  const { pies, rumbo } = puestoParaPintar(mm, q.sitio, p, 2.5), viene: Punto = [pies[0] + 10, pies[1] + 3], r = rumboDeHuida(mm, pies, rumbo, viene);
  let j = crearJugador(mm, pies, rumbo);
  for (let t = 0; t < 2; t += 1 / 60) j = pasoJugador(mm, j, { dir: [Math.sin(r), Math.cos(r)], corre: true, saltar: false }, 1 / 60);
  const d = Math.hypot(j.p[0] - pies[0], j.p[1] - pies[1]);
  if (d < 6) malos.push(`${p}: ${d.toFixed(1)} m`);
 }
 assert.deepEqual(malos, []);
});
