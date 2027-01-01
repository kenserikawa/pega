// El carrito, el barrendero y el turista: por dónde van y qué hacen con tus piezas. Ejecutar: node --test --experimental-strip-types src/test/gente-nueva.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Punto } from '../../datos/lib/tipos.ts';
import { AJUSTES } from '../calle/ajustes.ts';
import { azar } from '../calle/casas.ts';
import { crearJugador } from '../calle/fisica.ts';
import { type Graffiti, leerGraffiti, type Pieza } from '../calle/graffiti.ts';
import { LatasCalle } from '../calle/latasCalle.ts';
import { crearMundo, libre, puntosDeAcera, sobreCalzada } from '../calle/mundo.ts';
import type { Obra } from '../calle/opiniones.ts';
import { poseFoto, poseFrota, poseReposo } from '../calle/poses.ts';
import { type Jugando, type Rol, type SucesoGente, Transeuntes } from '../calle/transeuntes.ts';
import { conFoto, esFamosa, fotosDe, type ObraTuya, sePuedeBarrer, terminadas } from '../calle/tuyas.ts';
import { zonaReal } from './zonaReal.ts';

const M = crearMundo(zonaReal()), YO: Punto = [81.7, 225.3], DT = 1 / 20, { carrito: C, barrendero: B, turista: F } = AJUSTES;
const SITIOS: Punto[] = [YO, [66.1, 230.1], [-11.5, -519.83]];
const lejos = (a: Punto, b: Punto) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/** Lejos de la pared, para no estorbar. */
const APARTE: Punto = [YO[0] + 40, YO[1]];
const nada = (p: Punto = APARTE): Jugando => ({ p, delinque: false, atento: true });

/** Una pared de San Bernardo con acera delante, y a alguien a unos metros. */
function pared(): { obra: Obra; de: Punto } {
 for (let r = 0.5; r < 25; r += 0.25) for (let k = 0; k < 48; k++) {
  const g = (k * Math.PI) / 24, n: Punto = [-Math.sin(g), -Math.cos(g)], p: Punto = [YO[0] - n[0] * r, YO[1] - n[1] * r];
  const a = (d: number, u = 0): Punto => [p[0] + n[0] * d - n[1] * u, p[1] + n[1] * d + n[0] * u], bien = (q: Punto) => libre(M, q) && !sobreCalzada(M, q);
  if (libre(M, a(-0.15)) || ![0.6, 1, 1.5, 2, 2.6].every(d => [-1, 0, 1].every(u => bien(a(d, u))))) continue;
  const de = [...puntosDeAcera(M, a(2), 5)].find(q => lejos(q, p) > 3.5 && lejos(q, p) < 6);
  if (de) return { obra: { id: 'sitio', p, normal: n, ancho: 2, pie: 0 }, de };
 }
 throw new Error('no hay pared');
}
const { obra, de } = pared(), TUYA: ObraTuya = { ...obra, id: 'mia', pieza: 'mia' };
/** Uno con ese papel cerca de la pared. */
function con(rol: Rol, semilla = 1): Transeuntes {
 const x = new Transeuntes(M, azar(semilla), 0, azar(semilla + 50));
 x.meter(crearJugador(M, de, Math.atan2(obra.p[0] - de[0], obra.p[1] - de[1])), 0, 'pasea', rol);
 return x;
}
function pasar(x: Transeuntes, j: (t: number) => Jugando, s: number): (SucesoGente & { t: number })[] {
 const r: (SucesoGente & { t: number })[] = [];
 for (let t = 0; t < s; t += DT) for (const k of x.avanzar(DT, j(t))) r.push({ ...k, t });
 return r;
}

test('carrito: nunca pisa la calzada, ni andando, ni a empujones, ni al volcar', () => {
 let pasos = 0, anda = 0;
 for (const [i, yo] of SITIOS.entries()) for (let semilla = 1; semilla <= 3; semilla++) {
  // 0,2: cae en la franja del carrito (tras la de los perros).
  const x = new Transeuntes(M, azar(semilla * 13 + i), null, () => 1 / AJUSTES.perros.deCada + 0.01);
  for (let t = 0; t < 90; t += DT) {
   if (t % 4 < DT) for (const a of x.gente) x.empujar(a.id, [Math.sin(t * 3) * 1.5, Math.cos(t * 3) * 1.5]);
   if (Math.abs(t - 30) < DT / 2) for (const a of x.gente) x.golpear(a.id, 'caido', [4, 4], 2);
   if (Math.abs(t - 50) < DT / 2) for (const a of x.gente) x.volcar(a.id);
   x.avanzar(DT, { p: yo, delinque: t > 60, atento: true });
   assert.ok(x.gente.filter(a => a.rol === 'carrito').length <= 1);
   for (const a of x.gente) {
    if (!a.carro) continue;
    pasos++; anda += Math.hypot(...a.v) * DT;
    assert.ok(!sobreCalzada(M, a.p), `quien lo lleva, en la calzada a los ${t} s`);
    assert.ok(!sobreCalzada(M, a.carro.p), `el carrito, en la calzada a los ${t} s`);
    assert.notEqual(a.animo, 'caido');
   }
  }
 }
 assert.ok(pasos > 3000 && anda > 100, `${pasos} pasos, ${anda} m`);
});
test('carrito: si lo vuelcas suelta lo que lleva una sola vez, y su dueño lo levanta', () => {
 const x = con('carrito'), suelta = x.volcar(0);
 assert.equal(suelta?.suelta, true);
 assert.equal(x.volcar(0), null, 'ya está en el suelo');
 pasar(x, () => nada(), 1);
 assert.equal(x.gente[0].carro!.vuelca, 1);
 assert.equal(x.gente[0].animo, 'confuso');
 pasar(x, () => nada(), AJUSTES.topar.confunde + C.levanta + 1);
 assert.equal(x.gente[0].carro!.vuelca, 0);
 assert.equal(x.gente[0].animo, 'pasea');
 assert.equal(x.volcar(0)?.suelta, false, 'ya no le queda nada');
 const l = new LatasCalle(M, azar(4));
 l.esparcir(de, 0, C.latas, 0.6, true);
 assert.equal(l.latas.length, C.latas);
 assert.ok(l.latas.every(q => libre(M, q.p) && !q.cae));
});

test('barrendero: avisa, tarda, y solo entonces borra; dos por pasada y de una en una', () => {
 const x = con('barrendero'), s = pasar(x, () => ({ ...nada(), borrables: [TUYA] }), 60);
 assert.deepEqual(s.map(k => [k.tipo, k.pieza]), [['va-a-borrar', 'mia'], ['borra', 'mia']]);
 assert.ok(s[1].t - s[0].t >= B.avisa - 0.1, `${s[1].t - s[0].t} s`);
 assert.ok(!x.gente[0].frota);
});
test('barrendero: si la pieza deja de poder borrarse, o le das con una lata, lo deja', () => {
 const a = pasar(con('barrendero'), t => ({ ...nada(), borrables: t < 6 ? [TUYA] : [] }), 50);
 assert.deepEqual(a.map(k => k.tipo), ['va-a-borrar']);
 const x = con('barrendero'), b = pasar(x, () => ({ ...nada(), borrables: [TUYA] }), 6);
 x.lata(0, [0, 0]);
 b.push(...pasar(x, () => ({ ...nada(), borrables: [TUYA] }), 60));
 assert.deepEqual(b.map(k => k.tipo), ['va-a-borrar']);
});
test('barrendero: uno como mucho, y con un buen rato entre pasadas', () => {
 const r = azar(8), x = new Transeuntes(M, r, null, r), sale: number[] = [];
 let hay = false;
 for (let t = 0; t < 1800; t += 0.1) {
  // Se anda por el barrio, para que los de antes se queden atrás.
  const yo = SITIOS[Math.floor(t / 60) % SITIOS.length];
  x.avanzar(0.1, nada(yo));
  const n = x.gente.filter(a => a.rol === 'barrendero').length;
  assert.ok(n <= 1);
  if (n && !hay) sale.push(t);
  hay = !!n;
 }
 assert.ok(sale.length >= 2 && sale[0] >= B.primera[0], sale.join());
 for (let i = 1; i < sale.length; i++) assert.ok(sale[i] - sale[i - 1] >= B.cada[0], sale.join());
});

const pieza = (id: string, mas: Partial<Pieza> = {}): Pieza => ({ id, edificio: 'e1', tramo: 0, s: 3, y: 1.5, fecha: '2027-01-01T10:00:00.000Z', trazos: [{ color: '#16151c', grosor: 40, puntos: [-900, 0, 900, 0, -900, 300, 900, 300, -900, 600] }], ...mas });
test('qué se puede borrar: en la compartida nada; en local, solo lo tuyo y terminado', () => {
 const x = { piezas: [pieza('g-hecha'), pieza('g-amedias'), pieza('g-ahora'), pieza('g-corta', { trazos: [] }), pieza('g-online', { compartida: true })], amedias: new Set(['g-amedias']), pintando: 'g-ahora' };
 assert.deepEqual(x.piezas.filter(p => sePuedeBarrer(p.id, true, x)).map(p => p.id), ['g-hecha']);
 for (const p of x.piezas) assert.equal(sePuedeBarrer(p.id, false, x), false);
 assert.equal(sePuedeBarrer('de-otro', true, x), false);
 assert.ok(terminadas(x).includes('g-hecha') && !terminadas(x).includes('g-amedias') && !terminadas(x).includes('g-ahora'));
});

test('turista: una foto por pieza y visita, y se va', () => {
 const x = con('turista'), s = pasar(x, () => ({ ...nada(), tuyas: [TUYA], obras: [obra] }), 60);
 assert.deepEqual(s.map(k => [k.tipo, k.pieza]), [['foto', 'mia']]);
 const a = x.gente[0];
 assert.ok(a.animo === 'pasea' && a.foto === undefined);
 assert.deepEqual(pasar(con('turista'), () => ({ ...nada(), tuyas: [] }), 40), [], 'sin piezas tuyas, pasea');
});
test('fama: se guarda con la pieza, se lee, y lo guardado de antes sigue valiendo', () => {
 const mem = new Map<string, string>(), a = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) } as unknown as Storage;
 let g: Graffiti = { version: 1, piezas: [pieza('g-una'), pieza('g-otra', { s: 9 })] };
 for (let k = 0; k < F.famosa; k++) { assert.equal(esFamosa(g.piezas[0]), false); g = conFoto(g, 'g-una'); }
 assert.equal(conFoto(g, 'g-no-esta'), g);
 mem.set('k', JSON.stringify(g));
 const r = leerGraffiti(a, 'k');
 assert.equal(r.descartadas, 0);
 assert.deepEqual(r.datos.piezas.map(fotosDe), [F.famosa, 0]);
 assert.deepEqual(r.datos.piezas.map(esFamosa), [true, false]);
 // Un contador roto no tira la pieza.
 mem.set('j', JSON.stringify({ version: 1, piezas: [{ ...pieza('g-rara'), fotos: 'muchas' }] }));
 const j = leerGraffiti(a, 'j');
 assert.equal(j.datos.piezas.length, 1);
 assert.equal(fotosDe(j.datos.piezas[0]), 0);
});

test('posturas: la foto y el cepillo parten de estar de pie y no dejan nada sin número', () => {
 const p = poseReposo(1);
 for (const t of [0, 0.3, 1, 2, F.dura]) for (const q of [poseFoto(p, t, F.dura), poseFrota(p, t)]) assert.ok(Object.values(q).every(v => typeof v !== 'number' || Number.isFinite(v)));
 assert.equal(poseFoto(p, 0, F.dura).brazoD, p.brazoD);
});
