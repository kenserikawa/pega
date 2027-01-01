// La gente te contesta y reacciona a tus gestos. Ejecutar: node --test --experimental-strip-types src/test/charla.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Punto } from '../../datos/lib/tipos.ts';
import { AJUSTES } from '../calle/ajustes.ts';
import { azar } from '../calle/casas.ts';
import { crearJugador } from '../calle/fisica.ts';
import { crearMundo } from '../calle/mundo.ts';
import { Cuentos, DE_OFICIO, HISTORIAS, LARGO, SE_CALLA, TE_HA_VISTO } from '../calle/charlas.ts';
import { DE_AMEDIAS, FRASES } from '../calle/opiniones.ts';
import { accionDe } from '../calle/teclado.ts';
import { type Jugando, Transeuntes } from '../calle/transeuntes.ts';
import { zonaReal } from './zonaReal.ts';

const M = crearMundo(zonaReal()), YO: Punto = [81.7, 225.3], DT = 1 / 20, H = AJUSTES.hablar;
const j = (mas: Partial<Jugando> = {}): Jugando => ({ p: YO, delinque: false, atento: true, ...mas });
/** `n` personas a dos metros y algo de ti, cada una con su azar. */
function gente(n: number, semilla = 1, rumbo = 0): Transeuntes {
 const x = new Transeuntes(M, azar(semilla), 0, azar(semilla + 9));
 for (let k = 0; k < n; k++) x.meter(crearJugador(M, [YO[0], YO[1] - 2 - k * 0.05], rumbo), k);
 return x;
}
const pasar = (x: Transeuntes, s: number, k: Jugando) => { const r: string[] = []; for (let t = 0; t < s; t += DT) for (const q of x.avanzar(DT, k)) r.push(q.tipo); return r; };

test('hablar: a quien tienes delante y cerca, con la H', () => {
 const x = gente(1), alSur = Math.PI;
 assert.equal(x.conQuien(YO, alSur), 0);
 assert.equal(x.conQuien(YO, 0), null, 'a la espalda, no');
 assert.equal(x.conQuien([YO[0], YO[1] + 5], alSur), null, 'lejos, no');
 assert.equal(accionDe('H', 'calle'), 'hablar');
 assert.equal(accionDe('h', 'crear'), 'hoja');
});
test('hablar: paseando contesta sin más, mirándote te riñe sin escupir y opinando repite lo suyo; luego sigue', () => {
 const x = gente(1), d = x.hablar(0)!;
 assert.ok(HISTORIAS.some(h => h[0] === d.frase));
 x.avanzar(DT, j());
 assert.equal(x.gente[0].gesto?.cual, 'piensa');
 pasar(x, 1, j());
 assert.ok(Math.hypot(...x.gente[0].v) < 0.05, 'se para a contestarte');
 pasar(x, 4, j());
 assert.ok(!x.gente[0].dicho && !x.gente[0].gesto && Math.hypot(...x.gente[0].v) > 0.3);
 const y = gente(1);
 while (y.gente[0].animo !== 'visto') y.avanzar(DT, j({ delinque: true }));
 assert.ok(TE_HA_VISTO.includes(y.hablar(0)!.frase));
 y.avanzar(DT, j());
 assert.equal(y.gente[0].gesto?.cual, 'senala');
 const o = { id: 'obra', p: [YO[0], YO[1] - 4] as Punto, normal: [0, 1] as Punto, ancho: 2, pie: 0 }, z = gente(1);
 z.gente[0].animo = 'opina'; z.gente[0].dicho = { que: 'bien', frase: '¡Olé tú!', t: 2 };
 assert.deepEqual(z.hablar(0), { que: 'bien', frase: '¡Olé tú!', t: 0 });
 void o;
});
test('hablar: ni con quien llama, ni con quien está en el suelo; y un golpe lo calla', () => {
 const x = gente(1);
 x.gente[0].animo = 'llama';
 assert.equal(x.hablar(0), null); assert.equal(x.conQuien(YO, Math.PI), null);
 x.gente[0].animo = 'pasea';
 x.hablar(0); x.avanzar(DT, j());
 x.golpear(0, 'caido', [0, 0], 1); x.avanzar(DT, j());
 assert.ok(!x.gente[0].dicho && !x.gente[0].gesto);
 assert.equal(x.hablar(0), null);
});
test('bailar: alguno se para y aplaude, no todos, y una vez por baile', () => {
 let aplauden = 0;
 for (let k = 1; k <= 60; k++) { const x = gente(1, k); x.avanzar(DT, j({ gesto: 'baile' })); if (x.gente[0].gesto?.cual === 'bien') aplauden++; }
 assert.ok(aplauden > 60 * H.aplaude * 0.5 && aplauden < 60 * H.aplaude * 1.6, `${aplauden} de 60`);
});
test('saludar: devuelven el saludo; con la policía detrás, la mitad ni te mira', () => {
 const saludan = (perseguido: boolean) => { let n = 0; for (let k = 1; k <= 80; k++) { const x = gente(1, k); x.avanzar(DT, j({ gesto: 'hola', perseguido })); if (x.gente[0].gesto?.cual === 'hola') n++; } return n; };
 assert.equal(saludan(false), 80);
 const n = saludan(true);
 assert.ok(n > 25 && n < 55, `${n} de 80`);
});
test('disimular: la sospecha se pasa antes y quien no iba a llamar se va antes; quien llama, ni antes ni después', () => {
 const nota = (gesto: Jugando['gesto']) => { const x = gente(1); x.gente[0].nota = 0.9; pasar(x, 0.5, j({ gesto })); return x.gente[0].nota; };
 assert.ok(nota('disimula') < nota(null) - 0.1);
 const tarda = (suerte: number, gesto: Jugando['gesto']) => { const x = gente(1); x.suerte = suerte; x.gente[0].animo = 'visto'; let t = 0; while (x.gente[0].animo === 'visto') { x.avanzar(DT, j({ gesto })); t += DT; } return [x.gente[0].animo, t] as const; };
 assert.deepEqual([tarda(0.1, 'disimula')[0], tarda(0.9, 'disimula')[0]], ['pasa', 'llama']);
 assert.ok(tarda(0.1, 'disimula')[1] < tarda(0.1, null)[1] * 0.7);
 assert.ok(Math.abs(tarda(0.9, 'disimula')[1] - tarda(0.9, null)[1]) < 0.11);
});
test('a medias: la comentan al pasar, sin pararse, y una vez cada cual', () => {
 let dicen = 0;
 assert.ok(DE_AMEDIAS.length >= 3 && DE_AMEDIAS.every(f => FRASES.normal.includes(f)));
 for (let k = 1; k <= 40; k++) {
  const x = gente(1, k), a = j({ p: [YO[0] + 30, YO[1]], amedias: [{ id: 'g-1', p: YO }] }), frases = new Set<string>();
  let veces = 0, antes = false;
  for (let t = 0; t < 12; t += DT) { x.avanzar(DT, a); const d = x.gente[0].dicho; if (d && !antes) veces++; antes = !!d; if (d) frases.add(d.frase); }
  assert.ok(veces <= 1);
  if (veces) { dicen++; assert.ok(DE_AMEDIAS.includes([...frases][0])); }
 }
 assert.ok(dicen > 8 && dicen < 32, `${dicen} de 40`);
});
test('historias: cada vez que le hablas sigue la suya; al acabarla, se calla; y cada cual, una distinta', () => {
 const x = gente(3), cuenta = (id: number) => [1, 2, 3].map(() => x.hablar(id)!.frase), suyas = [0, 1, 2].map(cuenta);
 for (const s of suyas) assert.ok(HISTORIAS.some(h => h.join() === s.join()), s.join(' / '));
 assert.equal(new Set(suyas.map(s => s[0])).size, 3);
 assert.ok(SE_CALLA.includes(x.hablar(0)!.frase));
 const c = new Cuentos(azar(4)), todas = HISTORIAS.map(() => c.empezar().historia[0]);
 assert.equal(new Set(todas).size, HISTORIAS.length, 'ninguna se repite hasta contarlas todas');
 for (const rol of ['perro', 'carrito', 'barrendero', 'turista'] as const) assert.equal(c.empezar(rol).historia, DE_OFICIO[rol]);
});
test('historias: frases cortas y sin repetir', () => {
 const f = [...HISTORIAS.flat(), ...Object.values(DE_OFICIO).flat(), ...SE_CALLA, ...TE_HA_VISTO];
 assert.equal(new Set(f).size, f.length);
 for (const x of f) assert.ok(x.length <= LARGO && /[.?!]$/.test(x), `${x.length}: ${x}`);
});
