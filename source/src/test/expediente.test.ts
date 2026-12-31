// El expediente: los números de la ficha, su forma y que lo que se ve y lo que se comparte es la misma imagen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AJUSTES } from '../calle/ajustes.ts';
import { compartir, type Datos, dibujar, FICHA, piezasDeHoy, recortar, renglones, resumen } from '../calle/expediente.ts';
import type { Pieza } from '../calle/graffiti.ts';
import { componente } from './componente.ts';

const TARDE = Date.parse('2026-12-31T18:00:00+01:00'), FIN = Date.parse('2027-01-01T00:00:00+01:00');
const DATOS: Datos = { apodo: 'ana', crew: 'zero', piezas: 4, detenciones: 3, racha: 0, record: 12, ahora: TARDE, hasta: FIN };
const pieza = (fecha: string) => ({ id: 'g' + fecha, fecha }) as Pieza;

/** Un contexto 2D que apunta los textos y dónde se pintan. */
function papel() {
 const textos: string[] = [], imagenes: unknown[] = [];
 const g = new Proxy({} as Record<string, unknown>, {
  get: (o, k) => k === 'fillText' ? (t: string) => { textos.push(t); } : k === 'drawImage' ? (x: unknown) => { imagenes.push(x); } : k === 'measureText' ? (t: string) => ({ width: t.length * 10 }) : o[k as string] ?? (() => {}),
  set: (o, k, v) => { o[k as string] = v; return true; },
 }) as unknown as CanvasRenderingContext2D;
 return { g, textos, imagenes };
}

test('piezas de hoy: solo las del día de Madrid', () => {
 const l = ['2026-12-30T22:59:59Z', '2026-12-30T23:00:00Z', '2026-12-31T10:00:00Z', '2026-12-31T22:59:59Z', '2026-12-31T23:00:00Z', 'rota'].map(pieza);
 assert.equal(piezasDeHoy(l, TARDE), 3);
});
test('los números de la ficha: piezas y detenciones de hoy, racha, récord y multa', () => {
 assert.equal(AJUSTES.expediente.multa, 600);
 assert.deepEqual(renglones(DATOS), [['Piezas de hoy', '4'], ['Detenciones de hoy', '3 de 3'], ['Racha', '0'], ['Récord', '12'], ['Multa por daños', '600 €']]);
 assert.equal(renglones({ ...DATOS, detenciones: 1 })[1][1], '1 de 3');
});
test('la ficha es 4:5, de 1080 × 1350', () => {
 assert.deepEqual([FICHA.ancho, FICHA.alto], [1080, 1350]);
 assert.equal(FICHA.ancho / FICHA.alto, 4 / 5);
});
test('lo que lleva escrito: quién, la comisaría con la fecha y, en el calabozo, hasta cuándo', () => {
 const p = papel(), foto = {} as CanvasImageSource;
 dibujar(p.g, DATOS, foto);
 for (const t of ['ana', 'ZERO', '4', '3 de 3', '12', '600 €', 'COMISARÍA DE MALASAÑA · 31-12-2026', 'Hasta mañana, 00:00']) assert.ok(p.textos.includes(t), t);
 assert.deepEqual(p.imagenes, [foto]);
 const q = papel();
 dibujar(q.g, { ...DATOS, apodo: null, crew: null, hasta: null }, null);
 assert.ok(q.textos.includes('Sin identificar'));
 assert.ok(!q.textos.some(t => t.startsWith('Hasta')));
 assert.equal(q.imagenes.length, 0);
 assert.ok(q.textos.includes('En libertad'));
 const r = papel();
 dibujar(r.g, { ...DATOS, hasta: null, sueltan: true }, null);
 assert.ok(r.textos.includes('En libertad con cargos'), 'fichado en local: te sueltan');
});
test('quien no ve la imagen se entera de lo mismo', () => {
 const t = resumen(DATOS);
 for (const x of ['ana', 'ZERO', 'Detenciones de hoy: 3 de 3', 'Multa por daños: 600 €', 'Hasta mañana, 00:00']) assert.ok(t.includes(x), x);
});

// ——— compartir ———

const PNG = new Blob(['x'], { type: 'image/png' });
function navegador(puede: boolean, falla?: string) {
 const dado: File[] = [], bajado: File[] = [];
 return { dado, bajado, n: { canShare: () => puede, share: async ({ files }: { files?: File[] }) => { if (falla) throw Object.assign(new Error(falla), { name: falla }); dado.push(...files!); } } as unknown as Navigator, bajar: (f: File) => { bajado.push(f); } };
}
test('se comparte el PNG; si no se puede, se descarga', async () => {
 const a = navegador(true);
 assert.equal(await compartir(PNG, a.n, a.bajar), 'compartida');
 assert.deepEqual(a.dado.map(f => [f.name, f.type, f.size]), [['expediente.png', 'image/png', 1]]);
 assert.equal(a.bajado.length, 0);
 for (const b of [navegador(false), navegador(true, 'NotAllowedError')]) {
  assert.equal(await compartir(PNG, b.n, b.bajar), 'descargada');
  assert.equal(b.bajado[0].name, 'expediente.png');
 }
 const c = navegador(true);
 assert.equal(await compartir(PNG, {} as Navigator, c.bajar), 'descargada', 'un navegador sin compartir');
});
test('cancelar no es un error, ni descarga nada', async () => {
 const a = navegador(true, 'AbortError');
 assert.equal(await compartir(PNG, a.n, a.bajar), 'cancelada');
 assert.equal(a.bajado.length, 0);
});
test('la misma tirada sirve para la pantalla y para compartir: se dibuja una vez y el PNG sale de ese lienzo', async () => {
 const { hacerFicha } = await import('../calle/expediente.ts');
 const p = papel();
 let lienzos = 0, sacados = 0;
 const lienzo = { width: 0, height: 0, getContext: () => p.g, toBlob: (f: (b: Blob) => void) => { sacados++; f(PNG); } } as unknown as HTMLCanvasElement;
 const f = hacerFicha(DATOS, null, () => { lienzos++; return lienzo; });
 assert.equal(f.lienzo, lienzo);
 assert.deepEqual([lienzo.width, lienzo.height], [1080, 1350]);
 assert.equal(await f.png, PNG);
 assert.equal(await f.png, PNG);
 assert.deepEqual([lienzos, sacados], [1, 1]);
 assert.equal(p.textos.filter(t => t === '600 €').length, 1);
});

// ——— el retrato ———

test('recortar: dentro de la máscara queda el color; fuera, la tinta del contorno, y el papel desaparece', () => {
 const papel = [252, 252, 250, 255], tinta = [31, 63, 174, 255], medio = papel.map((v, i) => Math.round((v + tinta[i]) / 2));
 const color = new Uint8Array([...papel, ...tinta, ...medio, ...papel]), mascara = new Uint8Array([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 255]);
 const r = recortar(color, mascara, 4, 1);
 assert.equal(r[3], 0);
 assert.deepEqual([...r.slice(4, 8)], tinta);
 assert.deepEqual([...r.slice(8, 11)], tinta.slice(0, 3));
 assert.ok(Math.abs(r[11] - 128) <= 2, String(r[11]));
 assert.deepEqual([...r.slice(12, 16)], papel, 'el papel de dentro del muñeco no se borra');
});
test('recortar: las filas salen del revés, como las da la tarjeta', () => {
 const color = new Uint8Array([1, 2, 3, 255, 9, 8, 7, 255]), mascara = new Uint8Array([0, 0, 0, 255, 0, 0, 0, 255]);
 assert.deepEqual([...recortar(color, mascara, 1, 2)], [9, 8, 7, 255, 1, 2, 3, 255]);
});

// ——— en la tapa ———

const L = await componente('calle/Libro.tsx');
const tapa = (mas = {}) => L.pintar('Tapa', { enCalle: false, parado: false, cuenta: null, online: false, alJugar() {}, porEnviar: 0, ...mas });
const cuenta = { hay: true, lista: true, dentro: true, id: 'i', perfil: { apodo: 'ana', pago: false, aspecto: '', racha: 0, record: 0, crew: 'zero' }, crews: async () => ({}), marcador: async () => [] };
test('tapa: en el calabozo «Jugar online» sale apagado, con la nota, y se puede tocar; en local se juega igual', () => {
 for (const c of [null, cuenta]) {
  const h = tapa({ cuenta: c, calabozo: 'En el calabozo hasta las 00:00' });
  assert.match(h, /En el calabozo hasta las 00:00/);
  const jugar = [...h.matchAll(/<button[^>]*>Jugar[^<]*/g)].map(x => x[0]);
  assert.equal(jugar.length, c ? 2 : 1);
  const local = jugar.filter(b => b.endsWith('Jugar en local'));
  assert.equal(local.length, c ? 1 : 0);
  for (const b of local) assert.doesNotMatch(b, /aria-disabled|aria-describedby/);
  for (const b of jugar.filter(b => !local.includes(b))) { assert.match(b, /aria-disabled="true"/); assert.match(b, /aria-describedby="calle-libro-calabozo"/); assert.doesNotMatch(b, / disabled=/); }
 }
 assert.doesNotMatch(tapa({ cuenta }), /calabozo|aria-disabled/);
});
test('tapa: «Terminar la partida» sale solo si se puede', () => {
 assert.match(tapa({ enCalle: true, alTerminar() {} }), /Terminar la partida/);
 assert.doesNotMatch(tapa({ enCalle: true }), /Terminar la partida/);
});
