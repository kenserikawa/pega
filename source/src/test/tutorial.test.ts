// El tutorial: los pasos, lo guardado, por dónde se va y lo que se pinta.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AJUSTES } from '../calle/ajustes.ts';
import { claveLocal } from '../calle/guardado.ts';
import { abrirBasico, abrirEn, alCumplir, BASICOS, faltanBasicos, anterior, atras, deLeer, guardarTutorial, hazDe, type Hechos, leerTutorial, marcar, NUEVO, paraElMundo, type Paso, PASOS, pendientes, saltar, seguir, siguiente, textoDe, visibles } from '../calle/tutorial.ts';
import { componente } from './componente.ts';

const paso = (id: string) => PASOS.find(p => p.id === id)!;
const CERO: Hechos = { andado: 0, latas: 0, bocetos: 0, piezas: 0 }, TODOS = { version: 1 as const, visto: true, hechos: PASOS.map(p => p.id), cumplidos: [] as string[] };
const sin = (...ids: string[]) => ({ ...TODOS, hechos: TODOS.hechos.filter(h => !ids.includes(h)) });
/** Cada paso con `cuando`, y lo que lo cumple. Al añadir uno, su línea. */
const CUANDO: Record<string, Partial<Hechos>> = { andar: { andado: 20 }, latas: { latas: 1 }, cuaderno: { bocetos: 1 }, pieza: { piezas: 1 } };
function almacen(inicial: Record<string, string> = {}) {
 const m = new Map(Object.entries(inicial)), escritas: string[] = [];
 return { m, escritas, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { escritas.push(k); m.set(k, v); } };
}

test('pasos: ids únicos y guardables, con título y texto corto, del andar a la calle compartida', () => {
 assert.equal(new Set(PASOS.map(p => p.id)).size, PASOS.length);
 for (const p of PASOS) {
  assert.match(p.id, /^[a-z]+$/);
  assert.ok(p.titulo.trim(), p.id);
  for (const t of [textoDe(p, false), textoDe(p, true)]) { assert.ok(t.trim(), p.id); assert.ok(t.length <= 240, `${p.id}: ${t.length}`); assert.doesNotMatch(t, /[{}]|undefined|NaN/, p.id); }
 }
 assert.equal(PASOS[0].id, 'andar'); assert.equal(PASOS.at(-1)!.id, 'compartida');
});
test('pasos: los números salen de los ajustes', () => {
 const lleva = (id: string, ...n: number[]) => { for (const x of n) assert.match(paso(id).texto, new RegExp(`(^|\\D)${x}(\\D|$)`), `${id}: ${x}`); };
 lleva('andar', AJUSTES.stamina.dura);
 lleva('obra', AJUSTES.obra.primera);
 lleva('latas', AJUSTES.latas.lleva, AJUSTES.latas.caben);
 lleva('cuaderno', AJUSTES.cuaderno.hojas);
 lleva('pieza', AJUSTES.boceto.termina * 100, AJUSTES.obra.cerca);
 lleva('patrulla', AJUSTES.aviso, AJUSTES.latas.aturde);
 lleva('cogido', AJUSTES.vigilada, AJUSTES.calor.niveles[0].vigilada);
 lleva('calabozo', AJUSTES.calabozo.detenciones);
});
test('pasos: en táctil no se nombra ninguna tecla, y los botones son los de la pantalla', () => {
 // La A no se mira: también empieza frases.
 for (const p of PASOS) for (const t of [textoDe(p, true), hazDe(p, true) ?? '']) assert.doesNotMatch(t, /(^|[ (])([B-Z]|Espacio|Esc|Mayúsculas)(?=[ ,.;:)]|$)/, `${p.id}: ${t}`);
 for (const [id, ...botones] of [['cuaderno', 'Cuaderno'], ['pieza', 'Graffiti'], ['patrulla', 'Tirar lata'], ['pegar', 'Sticker', 'Tamaño'], ['barrio', 'Trepar', 'Subir', 'Agacharse', 'Coger', 'Metro', 'Gestos'], ['extintor', 'Montar', 'Recargar', 'Graffiti']])
  for (const b of botones) assert.ok(textoDe(paso(id), true).includes(`«${b}»`), `${id}: ${b}`);
});
test('pasos: los que se hacen dicen qué hacer en una línea; los que se leen, no', () => {
 for (const p of PASOS) assert.equal(!!p.haz, !!p.cuando, p.id);
 for (const p of PASOS) if (p.cuando) for (const t of [hazDe(p, false), hazDe(p, true)]) assert.ok(t && t.length <= 60, p.id);
 assert.notEqual(textoDe(paso('andar'), true), textoDe(paso('andar'), false));
 assert.equal(textoDe(paso('obra'), true), textoDe(paso('obra'), false));
});

test('siguiente y anterior no se salen de la lista, ni con ella vacía', () => {
 assert.equal(siguiente('andar')!.id, 'obra'); assert.equal(anterior('obra')!.id, 'andar');
 assert.equal(siguiente('compartida'), null); assert.equal(anterior('andar'), null);
 assert.equal(siguiente('andar', []), null); assert.equal(anterior('andar', []), null);
 assert.equal(siguiente('no-existe'), null); assert.equal(anterior('no-existe'), null);
});
test('pendientes: todos, ninguno y uno; el de la calle compartida, solo en ella', () => {
 assert.equal(pendientes(NUEVO, true).length, 14); assert.equal(pendientes(TODOS, true).length, 0);
 assert.deepEqual(pendientes(sin('extintor'), true).map(p => p.id), ['extintor']);
 assert.equal(pendientes(NUEVO, false).length, 13);
 assert.equal(pendientes(sin('compartida'), false).length, 0); assert.equal(pendientes(sin('compartida'), true).length, 1);
 assert.equal(visibles(false).some(p => p.online), false);
});
test('cuando: con nada hecho, no; con lo suyo, sí', () => {
 assert.deepEqual(PASOS.filter(p => p.cuando).map(p => p.id), Object.keys(CUANDO));
 for (const [id, h] of Object.entries(CUANDO)) { assert.equal(paso(id).cuando!(CERO), false, id); assert.equal(paso(id).cuando!({ ...CERO, ...h }), true, id); }
 assert.equal(paso('andar').cuando!({ ...CERO, andado: 19 }), false);
});
test('alCumplir: da por hechos los que se cumplen, también sin estar en ellos, y si no cambia nada devuelve el mismo', () => {
 assert.equal(alCumplir(NUEVO, CERO), NUEVO);
 const g = alCumplir(NUEVO, { ...CERO, andado: 50, piezas: 1 });
 assert.deepEqual(g.hechos, ['andar', 'pieza']); assert.equal(alCumplir(g, { ...CERO, andado: 50 }), g);
});
test('saltar da por hechos los visibles y queda visto; marcar uno que no existe no cambia nada', () => {
 const g = saltar(NUEVO, false);
 assert.equal(g.visto, true); assert.equal(pendientes(g, false).length, 0);
 assert.deepEqual(pendientes(g, true).map(p => p.id), ['compartida'], 'en local no se ha visto el de la calle compartida');
 assert.equal(marcar(NUEVO, 'no-existe'), NUEVO); assert.deepEqual(marcar(NUEVO, 'obra').hechos, ['obra']);
 const o = marcar(NUEVO, 'obra'); assert.equal(marcar(o, 'obra'), o);
});

test('abrir: la primera vez, el primero en tarjeta; luego, por el que falte; con todo hecho, entero desde el principio', () => {
 assert.deepEqual(abrirEn(NUEVO, false), { id: 'andar', leyendo: true, repaso: false });
 const v = { ...NUEVO, visto: true };
 assert.deepEqual(abrirEn(v, false), { id: 'andar', leyendo: false, repaso: false });
 assert.deepEqual(abrirEn(sin('extintor'), true), { id: 'extintor', leyendo: true, repaso: false });
 assert.deepEqual(abrirEn(TODOS, false), { id: 'andar', leyendo: true, repaso: true });
});
test('seguir: los de leer se dan por hechos; los de hacer pasan de la tarjeta a la línea, y de ella no se sale sin hacerlo', () => {
 let r = seguir(NUEVO, { id: 'andar', leyendo: true, repaso: false }, false);
 assert.deepEqual(r.en, { id: 'andar', leyendo: false, repaso: false }); assert.equal(r.guardado, NUEVO);
 r = seguir(marcar(NUEVO, 'andar'), r.en!, false);
 assert.deepEqual(r.en, { id: 'obra', leyendo: true, repaso: false });
 r = seguir(r.guardado, r.en!, false);
 assert.ok(r.guardado.hechos.includes('obra')); assert.deepEqual(r.en, { id: 'latas', leyendo: false, repaso: false });
 assert.deepEqual(seguir(r.guardado, r.en!, false).en, r.en);
});
test('seguir: se salta lo ya hecho, salvo al verlo entero otra vez; al final se acaba', () => {
 assert.equal(seguir(sin('extintor'), { id: 'extintor', leyendo: true, repaso: false }, true).en, null, 'un paso nuevo no obliga a releer los demás');
 let en = abrirEn(TODOS, false), g = TODOS, vistos = 0;
 for (let x: typeof en | null = en; x; vistos++) { en = x; assert.equal(x.leyendo, true); ({ en: x, guardado: g } = seguir(g, x, false)); }
 assert.equal(vistos, 13); assert.equal(g, TODOS, 'verlo otra vez no cambia lo guardado');
});
test('atras: al anterior, para leerlo; en el primero, no hay', () => {
 assert.deepEqual(atras({ id: 'patrulla', leyendo: true, repaso: false }, false), { id: 'testigos', leyendo: true, repaso: false });
 assert.deepEqual(atras({ id: 'latas', leyendo: true, repaso: true }, false)?.id, 'obra');
 assert.equal(atras({ id: 'andar', leyendo: true, repaso: true }, false), null);
});
test('paraElMundo: solo leyendo y en local', () => {
 assert.equal(paraElMundo(paso('obra'), false), true); assert.equal(paraElMundo(paso('obra'), true), false);
 assert.equal(paraElMundo(paso('latas'), false), false); assert.equal(paraElMundo(paso('latas'), true), false);
 assert.equal(paraElMundo(deLeer(paso('latas')), false), true, 'en tarjeta, uno de hacer también se lee');
 assert.equal(paraElMundo(null, false), false);
});

test('guardado: va y vuelve; roto, de otra versión o sin lista, de cero; los ids que no existen se tiran', () => {
 const k = claveLocal('/pega/', 'tutorial'), a = almacen();
 assert.equal(k, 'estrato.v2:/pega/:tutorial');
 assert.deepEqual(leerTutorial(a, k), NUEVO); assert.deepEqual(leerTutorial(null, k), NUEVO);
 const g = { version: 1 as const, visto: true, hechos: ['andar', 'obra'], cumplidos: ['andar'] };
 assert.equal(guardarTutorial(a, k, g), true); assert.deepEqual(leerTutorial(a, k), g);
 for (const roto of ['{', 'null', '[]', '7', '{"version":2,"visto":true,"hechos":["andar"]}', '{"version":1,"visto":true,"hechos":"andar"}', '{"version":1,"visto":"sí","hechos":[]}']) { a.m.set(k, roto); assert.deepEqual(leerTutorial(a, k), NUEVO, roto); }
 a.m.set(k, '{"version":1,"visto":true,"hechos":["andar","quitado",3,"andar"]}'); assert.deepEqual(leerTutorial(a, k).hechos, ['andar']);
 assert.deepEqual(leerTutorial({ getItem() { throw new Error('sin permiso'); } }, k), NUEVO);
});
test('guardado: con el almacén lleno, o sin él, lo dice y no rompe; y solo escribe en su clave', () => {
 const k = claveLocal('/', 'tutorial');
 assert.equal(guardarTutorial({ setItem() { throw new Error('lleno'); } }, k, NUEVO), false); assert.equal(guardarTutorial(null, k, NUEVO), false);
 const otras = Object.fromEntries(['pegado', 'graffiti', 'obra', 'racha', 'partida', 'aviso', 'modo'].map(n => [claveLocal('/', n), `lo de ${n}`])), a = almacen(otras);
 guardarTutorial(a, k, saltar(leerTutorial(a, k), true));
 assert.deepEqual(a.escritas, [k]);
 for (const [c, v] of Object.entries(otras)) assert.equal(a.m.get(c), v);
});

test('básicos: los que se hacen; solo cuentan hechos de verdad, no saltados', () => {
 assert.deepEqual(BASICOS.map(p => p.id), ['andar', 'latas', 'cuaderno', 'pieza']);
 assert.equal(faltanBasicos(NUEVO).length, 4); assert.equal(faltanBasicos(saltar(NUEVO, true)).length, 4, 'saltarlo no vale');
 const g = alCumplir(saltar(NUEVO, true), { ...CERO, andado: 30, latas: 1 });
 assert.deepEqual(g.cumplidos, ['andar', 'latas']); assert.deepEqual(faltanBasicos(g).map(p => p.id), ['cuaderno', 'pieza']);
 assert.equal(faltanBasicos(alCumplir(g, { ...CERO, bocetos: 1, piezas: 1 })).length, 0);
});
test('básicos: se va de uno que falta a otro, cada uno con su tarjeta, y no se sale de uno sin hacerlo', () => {
 const g = alCumplir(NUEVO, { ...CERO, latas: 1 }), en = abrirBasico(g)!;
 assert.deepEqual(en, { id: 'andar', leyendo: true, repaso: false, basico: true }); assert.equal(atras(en, false), null);
 const linea = seguir(g, en, false).en!;
 assert.deepEqual(linea, { ...en, leyendo: false }); assert.deepEqual(seguir(g, linea, false).en, linea);
 const h = alCumplir(g, { ...CERO, andado: 30 });
 assert.deepEqual(seguir(h, linea, false).en, { ...en, id: 'cuaderno' }, 'la lata ya estaba');
 const todo = alCumplir(h, { ...CERO, bocetos: 1, piezas: 1 });
 assert.equal(seguir(todo, { ...en, id: 'pieza' }, false).en, null); assert.equal(abrirBasico(todo), null);
});
test('guardado: lo cumplido que falte o no se entienda, ninguno', () => {
 const k = claveLocal('/', 'tutorial'), lee = (x: object) => leerTutorial({ getItem: () => JSON.stringify({ version: 1, visto: true, hechos: ['andar'], ...x }) }, k);
 assert.deepEqual(lee({}), { version: 1, visto: true, hechos: ['andar'], cumplidos: [] });
 assert.deepEqual(lee({ cumplidos: 7 }).cumplidos, []); assert.deepEqual(lee({ cumplidos: ['latas', 'obra', 'nada', 4, 'latas'] }).cumplidos, ['latas'], 'solo los que se hacen');
});

const T = await componente('calle/Tutorial.tsx');
const tarjeta = (p: Paso | null, mas = {}) => T.pintar('Tarjeta', { paso: p, tactil: false, n: 3, de: 14, alSeguir() {}, alAnterior() {}, alSaltar() {}, alCerrar() {}, ...mas });
test('tarjeta: un diálogo con título, texto, por dónde se va y sus botones', () => {
 const p = paso('obra'), h = tarjeta(p);
 for (const x of ['role="dialog"', 'aria-modal="true"', `>${p.titulo}<`, p.texto, '3 de 14', '>Siguiente<', '>Saltar<', '>Anterior<', '>Cerrar<']) assert.ok(h.includes(x), x);
 const id = h.match(/aria-labelledby="([^"]+)"/)![1]; assert.match(h, new RegExp(`<h2 id="${id}"[^>]*>${p.titulo}<`));
 assert.doesNotMatch(tarjeta(p, { alAnterior: undefined }), />Anterior</);
 assert.match(tarjeta(p, { n: 14 }), />Terminar</);
 assert.ok(tarjeta(paso('andar'), { tactil: true }).includes('joystick'));
 assert.equal(tarjeta(null), '');
});
test('tarjeta y línea obligatorias: dicen por qué y se pueden dejar para luego, pero no saltar', () => {
 const h = tarjeta(paso('latas'), { n: 2, de: 4, alSaltar: undefined, alAnterior: undefined, previo: 'Antes de jugar online', si: 'Vale' });
 assert.match(h, /Antes de jugar online/); assert.match(h, />Vale</); assert.match(h, />Cerrar</); assert.doesNotMatch(h, />Saltar</);
 const l = T.pintar('Linea', { paso: paso('latas'), tactil: false, alLeer() {}, alDejar() {} });
 assert.match(l, />Ahora no</); assert.doesNotMatch(l, />Saltar</);
});
test('línea: lo que hay que hacer y «Saltar», sin ser un diálogo; pintando no se puede abrir la explicación', () => {
 const linea = (mas = {}) => T.pintar('Linea', { paso: paso('latas'), tactil: false, alLeer() {}, alSaltar() {}, ...mas }), h = linea();
 assert.match(h, /Coge una lata de la acera/); assert.match(h, />Saltar</); assert.match(h, />Cómo</); assert.doesNotMatch(h, /dialog/);
 assert.doesNotMatch(linea({ alLeer: undefined }), />Cómo</);
});
test('tapa: «Tutorial» entre «Obra» y «Ajustes», con los que faltan; sin él, no sale', async () => {
 const L = await componente('calle/Libro.tsx'), tapa = (mas = {}) => L.pintar('Tapa', { enCalle: true, parado: true, cuenta: null, online: false, porEnviar: 0, alJugar() {}, alAbrir() {}, ...mas });
 assert.match(tapa({ alTutorial() {}, porVer: 2 }), />Obra<[^]*>Tutorial · 2<[^]*>Ajustes</);
 assert.match(tapa({ alTutorial() {}, porVer: 0 }), />Tutorial</); assert.doesNotMatch(tapa(), /Tutorial/);
});
test('tapa: con apodo y crew pero sin los básicos, «Jugar online» lleva candado, dice cuántos faltan y avisa al pulsarlo', async () => {
 const L = await componente('calle/Libro.tsx'), cuenta = { hay: true, lista: true, dentro: true, id: 'i', perfil: { apodo: 'ana', pago: false, aspecto: '', racha: 0, record: 0, crew: 'zero', tutorial: false }, fallo: false };
 const tapa = (basicos: number) => L.pintar('Tapa', { enCalle: false, parado: false, cuenta, online: false, porEnviar: 0, alJugar() {}, alAbrir() {}, basicos });
 assert.match(tapa(3), /id="calle-menu-candado"[^>]*>[^<]*tutorial[^<]*3 pasos/); assert.match(tapa(1), /1 paso\b/);
 assert.doesNotMatch(tapa(0), /calle-menu-candado/);
});
