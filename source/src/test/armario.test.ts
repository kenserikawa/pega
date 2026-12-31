// La ropa (la lista es Armario.tsx): lo ganado se pone; lo bloqueado se ve, con el candado y lo que falta, y tocarlo no cambia nada. Tiene su página en el cuaderno, con botón en las dos tapas. Y no se mueve, como el menú.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SIN_LOGROS } from '../calle/skins.ts';
import { PARTES, RAREZAS, SKINS } from '../comun/skins.ts';
import { componente } from './componente.ts';

const A = await componente('calle/Armario.tsx'), L = await componente('calle/Libro.tsx');
type Elemento = { type: unknown; props: Record<string, any> };
/** Todos los botones que pinta, con lo que dicen: el componente no tiene estado, así que se puede llamar y mirar. */
function botones(x: unknown, de: Elemento[] = []): Elemento[] {
 if (Array.isArray(x)) for (const y of x) botones(y, de);
 else if (x && typeof x === 'object' && 'props' in x) { const e = x as Elemento; if (e.type === 'button') de.push(e); botones(e.props.children, de); }
 return de;
}
const texto = (x: unknown): string => (Array.isArray(x) ? x.map(texto).join('') : x && typeof x === 'object' && 'props' in x ? texto((x as Elemento).props.children) : typeof x === 'string' || typeof x === 'number' ? String(x) : '');
const armario = (logros: object, puesto = '') => { const pedidos: string[] = []; return { pedidos, botones: botones(A.Armario({ puesto, logros, ponerAspecto: (t: string) => pedidos.push(t) })) }; };
const boton = (bs: Elemento[], nombre: RegExp) => { const b = bs.filter(x => nombre.test(texto(x))); assert.equal(b.length, 1, String(nombre)); return b[0]; };

test('lo bloqueado sale con el candado y lo que falta, y tocarlo no llama a ponerAspecto', () => {
 const h = A.pintar('Armario', { puesto: '', logros: { ...SIN_LOGROS, racha: 4 }, ponerAspecto() {} });
 assert.match(h, /<button[^>]*aria-disabled="true"[^>]*><b>Chistera<\/b><small><i>fresh<\/i><svg[^>]*>.*?<\/svg><span>Racha 4 de 10<\/span><\/small><\/button>/);
 assert.match(h, /<b>Pasamontañas<\/b><small><i>king<\/i><svg[^>]*>.*?<\/svg><span>Obras 0 de 1<\/span>/);
 const { pedidos, botones: bs } = armario({ ...SIN_LOGROS, racha: 4 });
 assert.equal(bs.length, 24 + PARTES.length, 'las 24 y un «Nada» por parte');
 for (const b of bs.filter(x => x.props['aria-disabled'])) b.props.onClick();
 assert.equal(bs.filter(x => x.props['aria-disabled']).length, 24, 'sin nada hecho, todo está bloqueado');
 assert.deepEqual(pedidos, []);
});

test('lo ganado se pone, parte por parte, y «Nada» lo quita', () => {
 const { pedidos, botones: bs } = armario({ piezas: 1, racha: 1, obras: 0 });
 const gorra = boton(bs, /^Gorratoy$/);
 assert.equal(gorra.props['aria-disabled'], undefined); assert.equal(gorra.props['aria-pressed'], false);
 gorra.props.onClick();
 boton(bs, /^Sudaderatoy$/).props.onClick();
 boton(bs, /^Gorro de lana/).props.onClick(); // biter: aún no
 assert.deepEqual(pedidos, ['100', '0001000']);
 const puesto = armario({ piezas: 1, racha: 1, obras: 0 }, '1001000');
 assert.equal(boton(puesto.botones, /^Gorratoy$/).props['aria-pressed'], true);
 boton(puesto.botones, /^Gorratoy$/).props.onClick();
 assert.deepEqual(puesto.pedidos, [], 'lo que ya lleva no se vuelve a pedir');
 puesto.botones.filter(b => texto(b) === 'Nada')[0].props.onClick();
 boton(puesto.botones, /^Bolsillos a los ladostoy$/).props.onClick();
 assert.deepEqual(puesto.pedidos, ['0001000', '1001001']);
});

test('una skin de cada rareza, con su nombre; y lo que se lleva de antes sin haberlo ganado se ve puesto y se puede quitar', () => {
 const h = A.pintar('Armario', { puesto: '', logros: { piezas: 200, racha: 50, obras: 1 }, ponerAspecto() {} });
 for (const r of RAREZAS) assert.match(h, new RegExp(`class="calle-armario-cosa calle-armario-${r}"[^>]*><b>[^<]+</b><small><i>${r}</i></small>`));
 for (const p of PARTES) for (const s of SKINS[p]) assert.ok(h.includes(`<b>${s.nombre}</b>`), s.nombre);
 assert.doesNotMatch(h, /aria-disabled|<svg/);
 const { pedidos, botones: bs } = armario(SIN_LOGROS, '300');
 const chistera = boton(bs, /^Chistera/);
 assert.equal(chistera.props['aria-pressed'], true); assert.equal(chistera.props['aria-disabled'], true);
 bs.filter(b => texto(b) === 'Nada')[0].props.onClick();
 assert.deepEqual(pedidos, ['']);
});

const libro = (pagina: string, cuenta: object | null, mas: object = {}) => L.pintar('Abierto', { estado: { paso: 'abierto', pagina }, enCalle: true, cuenta, porEnviar: 0, alPagina() {}, alCerrar() {}, alJugar() {}, sonido: { si: true, al() {} }, quieto: { si: false, sistema: false, al() {} },
 obra: { numero: 0, calles: ['A', 'B'], hechas: 0, racha: 4, record: 4, piezas: 6, alOtra() {} }, armario: { puesto: '100', ponerAspecto() {}, fallo: false }, ...mas });
const CUENTA = { hay: true, lista: true, dentro: true, id: 'i', perfil: { apodo: 'ana', pago: false, aspecto: '', racha: 0, record: 11, crew: 'zero' }, fallo: false, crews: async () => ({}), marcador: async () => [], entrar() {}, salir() {} };

test('la ropa tiene su página en el cuaderno y se abre sin cuenta; en los ajustes solo queda el botón que lleva a ella', () => {
 const sin = libro('ropa', null);
 assert.match(sin, /<h2>Ropa<\/h2>/); assert.match(sin, /<section class="calle-armario"/);
 assert.doesNotMatch(sin, /[Aa]rmario</, 'no se llama armario en ningún sitio que se lea');
 assert.match(sin, /role="tab" aria-selected="true">Ropa</);
 assert.match(sin, /aria-pressed="true"><b>Gorra<\/b>/);
 assert.match(sin, /<b>Gorro de lana<\/b><small><i>biter<\/i><\/small>/, 'con seis piezas, las de cinco');
 assert.match(sin, /<b>Cono de obra<\/b><small><i>clean<\/i><svg[^>]*>.*?<\/svg><span>Racha 4 de 5<\/span>/);
 assert.doesNotMatch(sin, /role="alert"|calle-ropa-retrato/, 'sin retrato que enseñar, no hay hueco');
 const con = libro('ropa', CUENTA, { armario: { puesto: '100', ponerAspecto() {}, fallo: true, retrato: () => null } });
 assert.match(con, /<b>Chistera<\/b><small><i>fresh<\/i><\/small>/, 'vale el récord de la cuenta, que es mayor');
 assert.match(con, /role="alert">No se ha podido guardar en tu cuenta/);
 assert.match(con, /<div class="calle-ropa"><div class="calle-ropa-retrato" role="img" aria-label="Tu muñeco, con lo que lleva puesto"><\/div><section class="calle-armario"/);
 assert.doesNotMatch(con, /calle-menu-cuenta/, 'la cuenta no está en esta página');
 const ajustes = libro('ajustes', CUENTA);
 assert.match(ajustes, /<button class="calle-boton" type="button">Ropa<\/button>/); assert.doesNotMatch(ajustes, /calle-armario/); assert.match(ajustes, /calle-menu-cuenta/);
 assert.equal(L.obrasCerradas({ numero: 2, calles: ['A'], hechas: 1 }), 3); assert.equal(L.obrasCerradas({ numero: 2, calles: [], hechas: 0 }), 2);
});

test('«Ropa» está en la tapa del principio y en la de la pausa; sobre la maqueta el cuaderno se abre solo por ella, y sin pestañas', async () => {
 const { porDonde, seAbre, PAGINAS } = await import('../calle/libro.ts');
 const tapa = (mas: object) => L.pintar('Tapa', { enCalle: false, parado: false, cuenta: null, online: false, porEnviar: 0, alJugar() {}, ...mas });
 assert.match(tapa({ alRopa() {} }), />Jugar<\/button><button class="calle-boton" type="button">Ropa<\/button>/);
 assert.doesNotMatch(tapa({ alRopa() {} }), />Cuaderno<|>Obra<|>Ajustes<|calle-libro-abrible/, 'en el menú del principio, lo demás del cuaderno sigue sin abrirse');
 assert.doesNotMatch(tapa({}), />Ropa</);
 assert.match(tapa({ enCalle: true, alAbrir() {}, alRopa() {} }), />Obra<\/button><button class="calle-boton" type="button">Ropa<\/button><button class="calle-boton" type="button">Ajustes</);
 assert.equal(porDonde('ropa'), 'ropa'); assert.deepEqual(PAGINAS, ['obra', 'ropa', 'ajustes']);
 for (const m of ['cuaderno', 'cuenta', 'obra', 'ropa'] as const) { assert.equal(seAbre(m, true), true); assert.equal(seAbre(m, false), m === 'ropa', m); }
 const inicio = libro('ropa', null, { enCalle: false });
 assert.doesNotMatch(inicio, /role="tab"/); assert.match(inicio, /aria-label="La ropa"/); assert.match(inicio, /<h2>Ropa<\/h2>/); assert.match(inicio, />Cerrar</);
});

test('abierto desde la pausa, la tapa escondida no tapa el cuaderno: ni lo tiñe ni se queda con los toques', () => {
 const css = readFileSync(new URL('../style.css', import.meta.url), 'utf8');
 assert.match(css, /^\.calle-libro-cerrado\.calle-libro-oculto\{background:none;pointer-events:none\}$/m);
 // va después de la regla que lo pone, y con más peso
 assert.ok(css.indexOf('.calle-libro-cerrado.calle-libro-oculto{') > css.indexOf('.calle-libro-en-calle{z-index:14;pointer-events:auto'));
});

test('la ropa no se anima: ni transición ni animación en sus estilos', () => {
 const reglas = readFileSync(new URL('../style.css', import.meta.url), 'utf8').split('\n').filter(l => l.includes('.calle-armario') || l.includes('.calle-ropa'));
 assert.ok(reglas.length >= 12);
 for (const r of reglas) assert.doesNotMatch(r, /animation|transition/, r);
});
