// El cuaderno cerrado es el menú y la pausa; abierto, un libro de tres páginas.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { AJUSTES } from '../calle/ajustes.ts';
import { CUADERNO_NUEVO } from '../calle/cuaderno.ts';
import { claveLocal } from '../calle/guardado.ts';
import { abrir, acabar, cerrar, CERRADO, controlesQuietos, guardarQuieto, leerQuieto, mundoParado, pasarA, porDonde, seSienta } from '../calle/libro.ts';
import { ponerQuieto, sinMovimiento } from '../calle/movimiento.ts';
import { AEREA_DESDE_LA_CALLE } from '../calle/teclado.ts';
import { componente } from './componente.ts';

const src = new URL('../', import.meta.url), css = readFileSync(new URL('style.css', src), 'utf8');

test('reducir movimiento: el interruptor se suma al sistema y nunca lo apaga', () => {
 assert.equal(sinMovimiento(), false);
 ponerQuieto(true); assert.equal(sinMovimiento(), true);
 ponerQuieto(false); assert.equal(sinMovimiento(), false);
 const g = globalThis as { matchMedia?: unknown }, antes = g.matchMedia;
 g.matchMedia = () => ({ matches: true });
 try { assert.equal(sinMovimiento(), true); ponerQuieto(false); assert.equal(sinMovimiento(), true); } finally { g.matchMedia = antes; }
});
test('reducir movimiento: se pregunta en un solo sitio, y la clase del juego quita lo mismo que el sistema', () => {
 const quien = readdirSync(new URL('calle/', src)).filter(f => /\.tsx?$/.test(f) && /matchMedia\([^)]*prefers-reduced-motion/.test(readFileSync(new URL(`calle/${f}`, src), 'utf8')));
 assert.deepEqual(quien, ['movimiento.ts']);
 const bloques = [...css.matchAll(/@media \(prefers-reduced-motion:reduce\)\{(.*)\}$/gm)].map(m => m[1]);
 assert.ok(bloques.length >= 3);
 for (const b of bloques) for (const r of b.match(/[^{}]+\{[^}]+\}/g)!) {
  const [, quienes, que] = r.match(/([^{]+)\{([^}]+)\}/)!;
  for (const s of quienes.split(',')) assert.ok(css.includes(`.calle-quieta ${s.trim()}{${que}}`), s);
 }
});

test('por dónde se abre: siempre por Dibujar, salvo la cuenta, la obra terminada y donde no se puede', () => {
 assert.equal(porDonde('cuaderno', true), 'dibujar');
 assert.equal(porDonde('cuaderno', false), 'obra');
 for (const p of [true, false]) { assert.equal(porDonde('cuenta', p), 'ajustes'); assert.equal(porDonde('obra', p), 'obra'); }
});
test('abrir, pasar de página y cerrar; con reducir movimiento no hay estados intermedios', () => {
 const a = abrir(CERRADO, 'dibujar', 'tapa', false);
 assert.equal(a.paso, 'abriendose'); assert.equal(acabar(a).paso, 'abierto');
 assert.equal(cerrar(acabar(a), false).paso, 'cerrandose'); assert.equal(acabar(cerrar(a, false)).paso, 'cerrado');
 const q = abrir(CERRADO, 'obra', 'juego', true);
 assert.deepEqual(q, { paso: 'abierto', pagina: 'obra', desde: 'juego' }); assert.equal(cerrar(q, true).paso, 'cerrado');
 assert.equal(pasarA(q, 'ajustes').pagina, 'ajustes'); assert.equal(pasarA(CERRADO, 'ajustes'), CERRADO);
});
test('pulsar dos veces no lo abre dos veces, y a media apertura se puede cerrar', () => {
 const a = abrir(CERRADO, 'dibujar', 'tapa', false);
 assert.equal(abrir(a, 'obra', 'juego', false), a);
 const c = cerrar(a, false);
 assert.equal(c.paso, 'cerrandose'); assert.equal(cerrar(c, false), c);
 assert.equal(abrir(c, 'obra', 'juego', false).paso, 'abriendose', 'cerrándose se puede volver a abrir');
 assert.equal(acabar(CERRADO), CERRADO);
});
test('la animación no pasa de medio segundo', () => {
 assert.ok(AJUSTES.libro.abre <= 500 && AJUSTES.libro.pasa <= 500);
});

test('con la tapa puesta la maqueta se toca; abierto, o en la pausa, no', () => {
 assert.equal(controlesQuietos({ tapa: true, abierto: false, enCalle: false }), false);
 assert.equal(controlesQuietos({ tapa: true, abierto: true, enCalle: false }), true);
 assert.equal(controlesQuietos({ tapa: true, abierto: false, enCalle: true }), true);
 assert.equal(controlesQuietos({ tapa: false, abierto: true, enCalle: true }), true);
 assert.equal(controlesQuietos({ tapa: false, abierto: false, enCalle: true }), false);
});
test('en local, tapa y libro paran el mundo; en la calle compartida, nada lo para', () => {
 for (const [tapa, abierto] of [[true, false], [false, true], [true, true]]) {
  assert.equal(mundoParado({ tapa, abierto, enCalle: true, red: false }), true);
  assert.equal(mundoParado({ tapa, abierto, enCalle: true, red: true }), false);
  assert.equal(mundoParado({ tapa, abierto, enCalle: false, red: false }), false);
 }
 assert.equal(mundoParado({ tapa: false, abierto: false, enCalle: true, red: false }), false);
});
test('sentarse: solo en la calle, al llegar a Dibujar si se puede, y hasta cerrar', () => {
 const x = { abierto: true, enCalle: true, pagina: 'dibujar', puede: true } as const;
 assert.equal(seSienta(false, x), true);
 assert.equal(seSienta(false, { ...x, enCalle: false }), false);
 assert.equal(seSienta(false, { ...x, puede: false }), false);
 for (const pagina of ['obra', 'ajustes'] as const) { assert.equal(seSienta(false, { ...x, pagina }), false); assert.equal(seSienta(true, { ...x, pagina }), true); }
 assert.equal(seSienta(true, { ...x, abierto: false }), false);
});
test('guardado: en su propia clave, y si no se entiende manda el sistema', () => {
 const m = new Map<string, string>(), a = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }, clave = claveLocal('/pega/', 'libro');
 assert.equal(clave, 'estrato.v2:/pega/:libro');
 assert.equal(leerQuieto(a, clave), false);
 assert.equal(guardarQuieto(a, clave, true), true); assert.equal(leerQuieto(a, clave), true); assert.deepEqual([...m.keys()], [clave]);
 for (const roto of ['{', 'null', '[]', '{"quieto":"sí"}']) { m.set(clave, roto); assert.equal(leerQuieto(a, clave), false); }
 assert.equal(leerQuieto(null, clave), false); assert.equal(guardarQuieto(null, clave, true), false);
 assert.equal(guardarQuieto({ setItem() { throw new Error('lleno'); } }, clave, true), false);
});
test('volver al mapa: solo desde la pausa; en la calle, M sigue abriendo el plano', () => {
 assert.equal(AJUSTES.libro.mapaDesdeLaPausa, true); assert.equal(AEREA_DESDE_LA_CALLE, false);
});

const L = await componente('calle/Libro.tsx');
const cuenta = (perfil: object | null) => ({ hay: true, lista: true, dentro: !!perfil, id: 'i', perfil: perfil && { apodo: 'ana', pago: false, aspecto: '', racha: 0, record: 0, crew: null, ...perfil }, fallo: false, crews: async () => ({}), marcador: async () => [], entrar() {}, salir() {} });
const props = (mas = {}) => ({ alAbrir() {}, tapa: true, estado: CERRADO, enCalle: false, parado: false, sentado: false, noDibuja: null, cuenta: null, online: false, porEnviar: 0, cuaderno: CUADERNO_NUEVO, crew: null, alCambiar: () => true,
 obra: { numero: 0, calles: ['Luna', 'Pez'], hechas: 1, racha: 0, record: 0, alOtra() {} }, sonido: { si: true, al() {} }, quieto: { si: false, sistema: false, al() {} }, ...mas });
const libro = (mas = {}) => L.pintar('Libro', props(mas)), inicio = (mas = {}) => libro({ alAbrir: undefined, ...mas }), abierto = (pagina: string, mas = {}) => libro({ estado: { paso: 'abierto', pagina, desde: 'tapa' }, ...mas });

test('la tapa ofrece lo mismo que el menú de antes, con cuentas y sin ellas', () => {
 const sin = libro();
 assert.match(sin, />Jugar</); assert.doesNotMatch(sin, /online|sesión/);
 for (const r of ['./privacy/', './service/']) assert.ok(sin.includes(`href="${r}"`));
 const fuera = libro({ cuenta: cuenta(null) });
 for (const x of ['Jugar en local', 'Jugar online', 'Inicia sesión para jugar online.', 'Iniciar sesión con Google']) assert.ok(fuera.includes(x), x);
 assert.match(libro({ cuenta: cuenta({ apodo: null }) }), /Te falta el apodo/); assert.match(libro({ cuenta: cuenta({}) }), /Te falta elegir crew/);
 assert.doesNotMatch(libro({ cuenta: cuenta({ crew: 'zero' }) }), /calle-menu-candado/);
});
test('en la calle es la pausa: seguir, y volver al mapa; sobre la maqueta no tapa ni es un diálogo', () => {
 const p = libro({ enCalle: true, parado: true, alMapa() {} }), aire = libro();
 assert.match(p, /En pausa/); assert.match(p, />Seguir</); assert.match(p, />Volver al mapa</); assert.match(p, /aria-modal="true"/);
 assert.doesNotMatch(aire, /En pausa|Volver al mapa|aria-modal/);
 const red = libro({ enCalle: true, online: true, cuenta: cuenta({ crew: 'zero' }) });
 assert.match(red, />Pasar a local</); assert.match(red, />Seguir online</); assert.doesNotMatch(red, /En pausa/);
 assert.match(css, /^\.calle-libro-cerrado\{[^}]*pointer-events:none/m, 'el hueco alrededor de la tapa deja tocar la maqueta');
});
test('las tres páginas, y por qué no se puede dibujar', () => {
 assert.match(abierto('dibujar'), /para dibujar/); assert.equal(abierto('dibujar').match(/aria-label="Páginas"/g)!.length, 1);
 const no = abierto('dibujar', { noDibuja: 'En la carretera no.' });
 assert.match(no, /En la carretera no\./); assert.doesNotMatch(no, /<canvas/);
 assert.match(abierto('obra'), /<summary><b>1\/2<\/b><span>Pez<\/span>/); assert.doesNotMatch(abierto('obra'), /Otra obra/);
 assert.match(abierto('obra', { obra: { ...props().obra, hechas: 2 } }), /<\/details><button[^>]*>Otra obra/);
 assert.match(abierto('ajustes', { cuenta: cuenta({ crew: 'zero' }) }), /Sonido[^]*Reducir movimiento[^]*Tu crew/);
 assert.match(abierto('ajustes', { quieto: { si: false, sistema: true, al() {} } }), /disabled=""[^>]*checked=""[^]*Lo pide tu sistema/);
});
test('en el menú inicial no hay cuaderno: ni botón ni tapa que se abra, y la cuenta está en la propia tapa', () => {
 for (const c of [null, cuenta(null), cuenta({ apodo: null }), cuenta({}), cuenta({ crew: 'zero' })]) assert.doesNotMatch(inicio({ cuenta: c }), />Cuaderno<|calle-libro-abrible/);
 assert.match(inicio({ cuenta: cuenta({ apodo: null }) }), /id="calle-apodo"/);
 assert.match(inicio({ cuenta: cuenta({ crew: 'zero' }) }), /Tu crew[^]*Marcador[^]*Aspecto/);
 const pausa = libro({ enCalle: true, cuenta: cuenta({ crew: 'zero' }) });
 assert.match(pausa, />Cuaderno</); assert.match(pausa, /calle-libro-abrible/); assert.doesNotMatch(pausa, /Marcador/);
});
test('la tapa que gira solo sale al abrir y al cerrar', () => {
 for (const [paso, si] of [['abriendose', true], ['abierto', false], ['cerrandose', true]] as const) assert.equal(libro({ estado: { paso, pagina: 'obra', desde: 'tapa' } }).includes('calle-libro-cubierta'), si);
});
test('sin crew no se vuelve a la hoja de la crew aunque fuera la que se veía', async () => {
 const C = await componente('calle/Cuaderno.tsx'), h = C.pintar('Cuaderno', { cuaderno: CUADERNO_NUEVO, crew: null, alCambiar: () => true, hoja: { current: 0 } });
 assert.match(h, /aria-label="Hoja 2, para dibujar"/); assert.doesNotMatch(h, /Pieza de/);
});
test('si no se puede guardar «reducir movimiento», se dice en la misma página', () => {
 assert.match(abierto('ajustes', { quieto: { si: true, sistema: false, sinGuardar: true, al() {} } }), /vale hasta recargar/);
});
