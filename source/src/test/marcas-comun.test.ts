// Qué marca se acepta: lo mismo en el navegador y en el servidor, donde lo que llega es hostil.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AJUSTES } from '../calle/ajustes.ts';
import { leerGraffiti } from '../calle/graffiti.ts';
import { piezasDe } from '../comun/cuadros.ts';
import { largo } from '../calle/extintor.ts';
import { rociar } from '../calle/spray.ts';
import { idFirma, idMarca, ladoImagen, leerMarca, LIMITES, marcasDeTrazo, type MarcaPegatina, type MarcaPoster, type MarcaTrazo } from '../comun/marcas.ts';

const firma = 'f' + 'A'.repeat(43);
const poster: MarcaPoster = { tipo: 'poster', id: idMarca('p'), firma, edificio: 'e1', tramo: 0, s: 2, y: 1.5, giro: 0 };
const pegatina: MarcaPegatina = { tipo: 'pegatina', id: idMarca('s'), firma, objeto: 'farola-1', parte: 'columna', cara: 0, u: 1, v: 0.5, giro: 0 };
const trazo: MarcaTrazo = { tipo: 'trazo', id: idMarca('t'), pieza: idMarca('g'), edificio: 'e1', tramo: 0, s: 2, y: 1.5, ancho: 3, alto: 1.9, color: '#ff00aa', grosor: 40, puntos: [0, 0, 100, 50] };

const texto = (s: string) => [...new TextEncoder().encode(s)];
const be32 = (n: number) => [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const le = (n: number, bytes: number) => Array.from({ length: bytes }, (_, i) => (n >>> (8 * i)) & 255);
/** Solo la cabecera: firma e IHDR hasta el alto. */
const png = (ancho: number, alto: number) => Uint8Array.from([0x89, ...texto('PNG\r\n\x1a\n'), ...be32(13), ...texto('IHDR'), ...be32(ancho), ...be32(alto)]);
const webp = (trozo: string, datos: number[]) =>
 Uint8Array.from([...texto('RIFF'), ...le(datos.length + 12, 4), ...texto('WEBP'), ...texto(trozo), ...le(datos.length, 4), ...datos]);
const vp8 = (ancho: number, alto: number) => webp('VP8 ', [0, 0, 0, 0x9d, 0x01, 0x2a, ...le(ancho, 2), ...le(alto, 2)]);
const vp8l = (ancho: number, alto: number) => webp('VP8L', [0x2f, ...le((ancho - 1) | ((alto - 1) << 14), 4)]);
const vp8x = (ancho: number, alto: number) => webp('VP8X', [0, 0, 0, 0, ...le(ancho - 1, 3), ...le(alto - 1, 3)]);

test('devuelve solo los campos conocidos', () => {
 for (const m of [poster, pegatina, trazo]) assert.deepEqual(leerMarca({ ...m, autor: 'x', html: '<b>' }), m);
});

test('la copia no comparte los puntos con lo que llegó', () => {
 const puntos = [0, 0];
 const leida = leerMarca({ ...trazo, puntos }) as MarcaTrazo;
 puntos.push(1);
 assert.deepEqual(leida.puntos, [0, 0]);
});

test('rechaza lo que no vale', () => {
 for (const mala of [null, undefined, 3, 'poster', [], {}, { ...poster, tipo: 'quita' }, { ...poster, y: 9 }, { ...poster, s: NaN },
  { ...poster, s: Infinity }, { ...poster, s: '2' }, { ...poster, firma: 'f1' }, { ...poster, tramo: 1.5 }, { ...poster, edificio: '' },
  { ...poster, edificio: 'e'.repeat(81) }, { ...poster, giro: 1 }, { ...poster, id: 'p1' }, { ...poster, id: idMarca('s') },
  { ...poster, id: poster.id + 'A' }, { ...poster, id: poster.id + '\n' }, { ...pegatina, parte: 'lente' }, { ...pegatina, cara: 3 },
  { ...pegatina, u: 7 }, { ...pegatina, v: -3 }, { ...pegatina, objeto: 5 }, { ...pegatina, firma: undefined },
  { ...trazo, color: 'red' }, { ...trazo, grosor: 0 }, { ...trazo, puntos: [1] }, { ...trazo, puntos: [] }, { ...trazo, puntos: [0.5, 1] },
  { ...trazo, puntos: [0, 5001] }, { ...trazo, puntos: 'xx' }, { ...trazo, puntos: new Array(4) }, { ...trazo, puntos: Array(4000).fill(-5000) },
  { ...trazo, pieza: 'g1' }, { ...trazo, ancho: 11 }, { ...trazo, alto: undefined }, { ...trazo, y: -1 }])
  assert.equal(leerMarca(mala), null, JSON.stringify(mala)?.slice(0, 200));
});

test('lo pintado puede estar en alto, hasta 150 m; los pósters y las pegatinas, no', () => {
 const alto = leerMarca(JSON.parse(JSON.stringify({ ...trazo, alto: 1.5, y: 7.65 }))) as MarcaTrazo;
 assert.equal(alto.y, 7.65);
 assert.equal(piezasDe([alto])[0].y, 7.65);
 assert.notEqual(leerMarca({ ...trazo, y: 150 }), null); assert.equal(leerMarca({ ...trazo, y: 150.1 }), null);
 for (const y of [2.21, 4.4, 7.65]) assert.equal(leerMarca({ ...poster, y }), null, `${y}`);
 assert.notEqual(leerMarca({ ...poster, y: 2.2 }), null);
 assert.equal(leerMarca({ ...pegatina, v: 2.51 }), null);
});

test('no acepta campos heredados ni trucos con __proto__', () => {
 assert.equal(leerMarca(Object.create(poster)), null);
 assert.equal(leerMarca(JSON.parse(`{"__proto__":${JSON.stringify(poster)}}`)), null);
 assert.deepEqual(leerMarca(JSON.parse(`{"__proto__":{"autor":"x"},${JSON.stringify(poster).slice(1)}`)), poster);
});

test('8 KB como mucho, contados en bytes UTF-8', () => {
 const bytes = (m: unknown) => new TextEncoder().encode(JSON.stringify(m)).length;
 const conPuntos = (base: MarcaTrazo, n: number): MarcaTrazo => ({ ...base, puntos: Array.from({ length: n }, (_, i) => (i % 2 ? -900 : -1400)) });
 const grande = trazo;
 let n = 2;
 while (bytes(conPuntos(grande, n + 2)) <= LIMITES.trazoBytes) n += 2;
 assert.notEqual(leerMarca(conPuntos(grande, n)), null);
 assert.equal(leerMarca(conPuntos(grande, n + 2)), null);
 // los mismos caracteres, pero el nombre del edificio ocupa el doble en bytes
 const largo = { ...grande, edificio: 'n'.repeat(80) };
 let k = 2;
 while (bytes(conPuntos(largo, k + 2)) <= LIMITES.trazoBytes) k += 2;
 const corto = conPuntos(largo, k);
 const ancho = { ...corto, edificio: 'ñ'.repeat(80) };
 assert.ok(JSON.stringify(ancho).length <= LIMITES.trazoBytes && bytes(ancho) > LIMITES.trazoBytes);
 assert.notEqual(leerMarca(corto), null);
 assert.equal(leerMarca(ancho), null);
});

test('los puntos, dentro de su pieza, con un milímetro para el redondeo', () => {
 const en = (...puntos: number[]) => leerMarca({ ...trazo, ancho: 2.9876543, alto: 1.8765432, puntos });
 for (const x of [-1494, 1494]) for (const y of [-938, 938]) assert.notEqual(en(x, y), null, `${x}, ${y}`);
 for (const [x, y] of [[1496, 0], [-1496, 0], [0, 940], [0, -940], [5000, 5000]]) {
  assert.equal(en(x, y), null, `${x}, ${y}`);
  assert.equal(en(0, 0, x, y), null);
 }
});

test('el recorrido, 60 m como mucho', () => {
 const vueltas = (n: number, ...mas: number[]) => leerMarca({ ...trazo, puntos: [...Array.from({ length: n + 1 }, (_, i) => [i % 2 ? 1000 : -1000, 0]).flat(), ...mas] });
 assert.equal(LIMITES.trazoLargo, 60_000);
 assert.notEqual(vueltas(30), null);
 assert.equal(vueltas(30, -999, 0), null);
 assert.equal(vueltas(600), null);
});

test('ni más grueso que la boquilla más ancha, ni en una pieza mayor que las que hace el juego', () => {
 for (const { grosor } of AJUSTES.boquillas) assert.notEqual(leerMarca({ ...trazo, grosor }), null, String(grosor));
 for (const grosor of [111, 300, 1000]) assert.equal(leerMarca({ ...trazo, grosor }), null, String(grosor));
 for (const mide of [{ ancho: 3 + 1e-9 }, { alto: 1.9 + 1e-9 }, { ancho: 2, alto: 1.5 }]) assert.notEqual(leerMarca({ ...trazo, ...mide }), null, JSON.stringify(mide));
 for (const mide of [{ ancho: 3.01 }, { alto: 1.91 }, { ancho: 10, alto: 10 }]) assert.equal(leerMarca({ ...trazo, ...mide }), null, JSON.stringify(mide));
});

test('lo guardado en este navegador se sigue leyendo igual: sin esos topes', () => {
 const pieza = { id: 'g1', edificio: 'e1', tramo: 0, s: 5, y: 1.5, ancho: 10, alto: 10, fecha: '2026-12-20T00:00:00.000Z', trazos: [{ color: '#ff00aa', grosor: 1000, puntos: [-5000, 5000, 5000, -5000] }] };
 const almacen = { getItem: () => JSON.stringify({ version: 1, piezas: [pieza] }) } as unknown as Storage;
 assert.deepEqual(leerGraffiti(almacen, 'x'), { datos: { version: 1, piezas: [pieza] }, descartadas: 0, modo: 'disponible' });
});

/** Los recorridos aceptados que más motas y puntos de curva dan: hasta llenar los 8 KB o los 60 m. */
const PEORES: Record<string, (i: number) => [number, number]> = {
 zigzag: i => (i % 2 ? [1500, 950] : [-1500, -950]),
 cuadrado: i => ([[950, 950], [950, -950], [-950, -950], [-950, 950]] as [number, number][])[i % 4],
 octógono: i => [Math.round(949 * Math.cos((i * Math.PI) / 4 + 0.01)), Math.round(949 * Math.sin((i * Math.PI) / 4 + 0.01))],
 'eses de 50 mm': i => [Math.round(-1450 + (i % 58) * 50), Math.round(25 * Math.sin(i * 0.9)) + Math.floor(i / 58)],
 'puntitos de 1 mm': i => [i % 1000, i % 2],
};
test('el peor trazo que se acepta es barato de rociar con cualquier boquilla', () => {
 for (const [nombre, f] of Object.entries(PEORES)) for (const grosor of [1, ...AJUSTES.boquillas.map(b => b.grosor)]) {
  let m: MarcaTrazo | null = null;
  for (let i = 0, puntos: number[] = []; ; i++) {
   puntos = [...puntos, ...f(i)];
   const cabe = leerMarca({ ...trazo, grosor, puntos }) as MarcaTrazo | null;
   if (!cabe) break;
   m = cabe;
  }
  const { linea, motas } = rociar(m!);
  assert.ok(motas.length < 75_000 && linea.length / 2 < 10_000, `${nombre}, ${grosor}: ${motas.length} motas y ${linea.length / 2} puntos`);
 }
 // El chorro del extintor, que solo vale en piezas altas. 'corto' llega justo a sus 4,5 m.
 const chorro = { ...PEORES, corto: (i: number): [number, number] => [i % 2 ? 450 : -450, 0] };
 for (const [nombre, f] of Object.entries(chorro)) {
  let m: MarcaTrazo | null = null;
  for (let i = 0, puntos: number[] = []; ; i++) {
   puntos = [...puntos, ...f(i)];
   const cabe = leerMarca({ ...alta, puntos }) as MarcaTrazo | null;
   if (!cabe) break;
   m = cabe;
  }
  const { linea, motas, salpicado } = rociar(m!), cuantas = motas.length + salpicado!.motas.length;
  assert.ok(cuantas < 75_000 && linea.length / 2 < 10_000, `${nombre}, chorro: ${cuantas} motas y ${linea.length / 2} puntos`);
 }
});

test('los ids no se repiten y pasan la validación', () => {
 const ids = new Set<string>();
 for (let i = 0; i < 1000; i++) {
  const id = idMarca('p');
  assert.match(id, /^p[\w-]{22}$/);
  assert.notEqual(leerMarca({ ...poster, id }), null);
  ids.add(id);
 }
 assert.equal(ids.size, 1000);
});

test('la firma se identifica por su contenido', async () => {
 const a = await idFirma(png(256, 256));
 assert.match(a, /^f[\w-]{43}$/);
 assert.equal(await idFirma(png(256, 256)), a);
 assert.notEqual(await idFirma(png(256, 255)), a);
 // SHA-256 de «abc», conocido
 assert.equal(await idFirma(new TextEncoder().encode('abc')), 'fungWv48Bz-pBQUDeXa4iI7ADYaOWF3qctBD_YfIAFa0');
 assert.notEqual(leerMarca({ ...poster, firma: a }), null);
});

test('mide la imagen sin abrirla', () => {
 for (const imagen of [png, vp8, vp8l, vp8x]) {
  assert.equal(ladoImagen(imagen(256, 256)), 256);
  assert.equal(ladoImagen(imagen(100, 200)), 200);
  assert.equal(ladoImagen(imagen(200, 100)), 200);
 }
 assert.equal(ladoImagen(png(20000, 20000)), 20000);
 assert.equal(png(20000, 20000).length, 24);
 assert.equal(ladoImagen(vp8x(20000, 1)), 20000);
 assert.equal(ladoImagen(new TextEncoder().encode('<svg/>')), null);
});

test('una cabecera cortada o falsa no mide nada ni rompe', () => {
 for (const imagen of [png, vp8, vp8l, vp8x]) {
  const entera = imagen(256, 256);
  for (let n = 0; n < entera.length; n++) assert.equal(ladoImagen(entera.subarray(0, n)), null, `${imagen.name} cortada en ${n}`);
 }
 assert.equal(ladoImagen(png(0, 256)), null);
 assert.equal(ladoImagen(vp8(0, 256)), null);
 assert.equal(ladoImagen(webp('ALPH', Array(20).fill(1))), null);
 assert.equal(ladoImagen(webp('VP8 ', Array(10).fill(0))), null); // sin código de arranque
 assert.equal(ladoImagen(webp('VP8L', Array(10).fill(0))), null); // sin la marca 0x2f
});

test('un trazo puede cerrar una pieza: con su crew y los ids de lo que la forma', () => {
 const otra = idMarca('g'), con = (fin: unknown) => leerMarca({ ...trazo, fin });
 assert.deepEqual(con({ crew: 'zero', piezas: [trazo.pieza, otra], de: 'mas' }), { ...trazo, fin: { crew: 'zero', piezas: [trazo.pieza, otra] } });
 assert.ok(!('fin' in leerMarca(trazo)!));
 const malos = [null, 'zero', {}, { crew: 'ZERO', piezas: [trazo.pieza] }, { crew: 'z', piezas: [trazo.pieza] }, { crew: 'zero', piezas: [] }, { crew: 'zero', piezas: [otra] },
  { crew: 'zero', piezas: [trazo.pieza, trazo.pieza] }, { crew: 'zero', piezas: [trazo.pieza, 'p' + otra.slice(1)] }, { crew: 'zero', piezas: [trazo.pieza, ...Array.from({ length: 9 }, () => idMarca('g'))] }];
 for (const fin of malos) assert.equal(con(fin), null, JSON.stringify(fin));
 assert.ok(con({ crew: 'zero', piezas: [trazo.pieza, ...Array.from({ length: 8 }, () => idMarca('g'))] }));
 assert.ok(!('fin' in leerMarca({ ...poster, fin: { crew: 'zero', piezas: [trazo.pieza] } })!), 'un póster no cierra nada');
});

// El extintor de pintura: piezas altas, de hasta 6 × 6 m, con un chorro que la lata no da.
const alta: MarcaTrazo = { ...trazo, alto: 6, ancho: 6, y: 8, grosor: 240 };

test('un alto de 6 y un y de 8 pasan', () => {
 assert.deepEqual(leerMarca(alta), alta);
 assert.notEqual(leerMarca({ ...alta, grosor: 110 }), null, 'una alta también admite la lata');
});

test('un alto de 6,1 no pasa', () => {
 assert.equal(leerMarca({ ...alta, alto: 6.1 }), null);
 assert.equal(leerMarca({ ...alta, ancho: 6.1 }), null);
 assert.equal(leerMarca({ ...alta, grosor: 239 }), null, 'entre la lata y el chorro, nada');
 assert.equal(leerMarca({ ...alta, grosor: 241 }), null);
});

test('el chorro no vale en una pieza de lata', () => {
 assert.equal(leerMarca({ ...trazo, ancho: 2, alto: 1.5, grosor: 240 }), null);
 assert.equal(leerMarca({ ...trazo, grosor: 240 }), null);
});

test('la de siempre sigue igual', () => {
 assert.notEqual(leerMarca({ ...trazo, alto: 1.9, grosor: 110 }), null);
});

test('entre la zona de la lata y la pieza del extintor no hay pieza que valga', () => {
 for (const alto of [2, 2.39]) assert.equal(leerMarca({ ...trazo, alto, grosor: 110 }), null, `${alto}`);
 assert.notEqual(leerMarca({ ...trazo, alto: 2.4, grosor: 110 }), null);
});

test('un trazo de chorro no pasa de 4,5 m; los de lata siguen con sus 60', () => {
 const de = (largo: number, grosor: number) => leerMarca({ ...alta, grosor, puntos: [-2500, 0, -2500 + largo, 0] });
 assert.notEqual(de(4400, 240), null);
 assert.notEqual(de(4500, 240), null);
 assert.equal(de(4600, 240), null);
 assert.notEqual(de(4600, 110), null);
});

test('un chorro de 10 m sale en marcas de 3 m o menos, todas válidas, que juntas son el mismo', () => {
 const sitio = { edificio: 'e1', tramo: 0, s: 5, y: 8, ancho: 6, alto: 6 };
 const seguido = Array.from({ length: 101 }, (_, i) => [i <= 50 ? -2500 + i * 100 : 2500 - (i - 50) * 100, i <= 50 ? 0 : 500]).flat(), aSaltos = [-2500, 0, 2500, 0, -2500, 0];
 for (const puntos of [seguido, aSaltos]) {
  const m = marcasDeTrazo(idMarca('g'), sitio, { color: '#ff00aa', grosor: 240, puntos });
  assert.ok(m.length >= 4 && m.every(x => largo(x.puntos) <= 3000 && leerMarca(x)), String(m.map(x => largo(x.puntos))));
  assert.ok(Math.abs(m.reduce((s, x) => s + largo(x.puntos), 0) - largo(puntos)) < 5);
  m.slice(1).forEach((x, i) => assert.deepEqual(x.puntos.slice(0, 2), m[i].puntos.slice(-2)));
 }
 // El mismo recorrido con la lata sigue siendo uno.
 assert.equal(marcasDeTrazo(idMarca('g'), sitio, { color: '#ff00aa', grosor: 110, puntos: seguido }).length, 1);
});
