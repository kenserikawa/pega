// La ropa (la lista es Armario.tsx): lo ganado se pone; lo bloqueado se ve, con el candado y lo que falta, y tocarlo no cambia nada. Tiene su panel, que no es el cuaderno, con botón en las dos tapas y en los ajustes. Y no se mueve, como el menú.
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
 assert.equal(bs.length, 24, 'las 24, sin botón de «Nada»');
 for (const b of bs.filter(x => x.props['aria-disabled'])) b.props.onClick();
 assert.equal(bs.filter(x => x.props['aria-disabled']).length, 24, 'sin nada hecho, todo está bloqueado');
 assert.deepEqual(pedidos, []);
});

test('lo ganado se pone, parte por parte, y tocar lo puesto lo quita', () => {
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
 assert.deepEqual(puesto.pedidos, ['0001000'], 'tocar lo que lleva se lo quita');
 assert.doesNotMatch(A.pintar('Armario', { puesto: '1001000', logros: SIN_LOGROS, ponerAspecto() {} }), />Nada</);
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
 chistera.props.onClick();
 assert.deepEqual(pedidos, ['']);
});

const PROPS = { estado: { paso: 'cerrado', pagina: 'dibujar', desde: 'tapa' }, tapa: true, enCalle: true, parado: true, online: false, cuenta: null as object | null, porEnviar: 0, alPagina() {}, alCerrar() {}, alJugar() {}, alAbrir() {}, alRopa() {}, sonido: { si: true, al() {} }, quieto: { si: false, sistema: false, al() {} },
 obra: { numero: 0, calles: ['A', 'B'], hechas: 0, racha: 4, record: 4, piezas: 6, alOtra() {} }, armario: { puesto: '100', ponerAspecto() {}, fallo: false } };
const libro = (mas: object = {}) => L.pintar('Libro', { ...PROPS, ...mas });
const CUENTA = { hay: true, lista: true, dentro: true, id: 'i', perfil: { apodo: 'ana', pago: false, aspecto: '', racha: 0, record: 11, crew: 'zero' }, fallo: false, crews: async () => ({}), marcador: async () => [], entrar() {}, salir() {} };

test('la ropa es un panel propio, en lugar de la tapa, y se abre sin cuenta; no es el cuaderno', () => {
 const sin = libro({ ropa: true });
 assert.match(sin, /<div class="calle-ropa-panel" role="dialog" aria-modal="true" aria-label="Ropa">/);
 assert.match(sin, /<div class="calle-ropa-caja"><div class="calle-ropa-cabeza"><h2>Ropa<\/h2><button type="button" class="calle-boton">Volver<\/button>/);
 assert.doesNotMatch(sin, /calle-paint-panel|calle-libro-cuerpo|role="tab"|calle-cuaderno/, 'ni el cuaderno ni sus pestañas');
 assert.match(sin, /calle-libro-oculto/); assert.match(sin, /class="calle-libro-tapa[^"]*" inert/, 'la tapa se quita de en medio');
 assert.doesNotMatch(sin, /[Aa]rmario</, 'no se llama armario en ningún sitio que se lea');
 assert.match(sin, /aria-pressed="true"><b>Gorra<\/b>/);
 assert.match(sin, /<b>Gorro de lana<\/b><small><i>biter<\/i><\/small>/, 'con seis piezas, las de cinco');
 assert.match(sin, /<b>Cono de obra<\/b><small><i>clean<\/i><svg[^>]*>.*?<\/svg><span>Racha 4 de 5<\/span>/);
 assert.doesNotMatch(sin, /role="alert"|calle-ropa-retrato/, 'sin retrato que enseñar, no hay hueco');
 const con = libro({ ropa: true, cuenta: CUENTA, armario: { puesto: '100', ponerAspecto() {}, fallo: true, retrato: () => null } });
 assert.match(con, /<b>Chistera<\/b><small><i>fresh<\/i><\/small>/, 'vale el récord de la cuenta, que es mayor');
 assert.match(con, /role="alert">No se ha podido guardar en tu cuenta/);
 assert.match(con, /<div class="calle-ropa-cuerpo"><div class="calle-ropa-figura"><div class="calle-ropa-retrato" role="slider" tabindex="0"[^>]*><\/div><p[^>]*>Arrastra para girar<\/p><\/div><div class="calle-ropa-lista">/, 'el muñeco y la lista, en la misma caja');
 assert.equal(con.match(/calle-ropa-caja/g)!.length, 1);
 // la vuelta entera, hacia los dos lados y sin salirse
 assert.equal(A.girado(0, -0.5), Math.PI * 2 - 0.5); assert.ok(Math.abs(A.girado(6, 1) - (7 - Math.PI * 2)) < 1e-9); assert.equal(A.girado(1, 0), 1);
 assert.doesNotMatch(libro(), /calle-ropa-panel/); assert.doesNotMatch(libro({ ropa: true, tapa: false }), /calle-ropa-panel/, 'solo con el menú o la pausa delante');
 assert.equal(L.obrasCerradas({ numero: 2, calles: ['A'], hechas: 1 }), 3); assert.equal(L.obrasCerradas({ numero: 2, calles: [], hechas: 0 }), 2);
});

test('«Ropa» está en la tapa del principio, en la de la pausa y en los ajustes; el cuaderno no tiene página de ropa ni se abre sin jugar', async () => {
 const { PAGINAS, porDonde } = await import('../calle/libro.ts');
 const tapa = (mas: object) => L.pintar('Tapa', { enCalle: false, parado: false, cuenta: null, online: false, porEnviar: 0, alJugar() {}, ...mas });
 assert.match(tapa({ alRopa() {} }), />Jugar<\/button><button class="calle-boton" type="button">Ropa<\/button>/);
 assert.doesNotMatch(tapa({ alRopa() {} }), />Cuaderno<|>Obra<|>Ajustes<|calle-libro-abrible/, 'en el menú del principio el cuaderno no se abre');
 assert.doesNotMatch(tapa({}), />Ropa</);
 assert.match(tapa({ enCalle: true, alAbrir() {}, alRopa() {} }), />Obra<\/button><button class="calle-boton" type="button">Ropa<\/button><button class="calle-boton" type="button">Ajustes</);
 assert.deepEqual(PAGINAS, ['obra', 'ajustes']); void porDonde;
 const ajustes = libro({ estado: { paso: 'abierto', pagina: 'ajustes', desde: 'tapa' }, cuenta: CUENTA });
 assert.match(ajustes, /<button class="calle-boton" type="button">Ropa<\/button>/); assert.doesNotMatch(ajustes, /calle-armario|calle-ropa-panel/); assert.match(ajustes, /calle-menu-cuenta/);
 assert.doesNotMatch(libro({ estado: { paso: 'abierto', pagina: 'ajustes', desde: 'juego' }, tapa: false }), />Ropa</, 'sin la pausa detrás, no');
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
