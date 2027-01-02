// El idioma: cuál toca, que se recuerda sin tocar nada más, que los dos diccionarios dicen lo mismo y caben, y que se cambia en caliente.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { CLAVE_IDIOMA, delNavegador, type Idioma, Idiomas, leerIdioma } from '../comun/idioma.ts';
import { CARGA } from '../comun/textosCarga.ts';
import { LARGO } from '../calle/charlas.ts';
import { dibujar } from '../calle/expediente.ts';
import { partir } from '../calle/frases.ts';
import { conectarIdioma, fraseDicha, frasesDe, TEXTOS, textos } from '../calle/idioma.ts';
import { aMedias, DE_AMEDIAS, FRASES } from '../calle/opiniones.ts';
import { hazDe, NUMEROS, PASOS, textoDe } from '../calle/tutorial.ts';
import { CERRADO } from '../calle/libro.ts';
import { componente } from './componente.ts';

const { es, en } = TEXTOS;
function almacen(de: Record<string, string> = {}) {
 const m = new Map(Object.entries(de));
 return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } };
}
const pagina = (busca = '', a: ReturnType<typeof almacen> | null = almacen(), lenguas: string[] | null = ['es-ES']) => { const raiz = { lang: 'es' }; return { raiz, a, i: new Idiomas({ busca, almacen: a, lenguas, raiz }) }; };
/** Con la calle en un idioma, y luego como estaba. */
function en_<X>(que: Idioma, f: () => X): X {
 conectarIdioma({ actual: que, poner() {}, alCambiar: () => () => {} });
 try { return f(); } finally { conectarIdioma({ actual: 'es', poner() {}, alCambiar: () => () => {} }); }
}

// — Cuál toca —
test('sin elegir, el del navegador: cualquier español, en español; otro, en inglés; sin saberlo, en español', () => {
 for (const l of ['es', 'es-ES', 'es-MX', 'ES-419', 'es_AR']) assert.equal(delNavegador([l, 'en']), 'es', l);
 for (const l of ['en-GB', 'fr', 'ca-ES', 'est', 'pt-BR']) assert.equal(delNavegador([l, 'es']), 'en', l);
 for (const l of [null, undefined, [], ['']]) assert.equal(delNavegador(l), 'es');
});
test('manda la dirección, luego lo recordado y luego el navegador; lo que no vale no cuenta', () => {
 assert.equal(pagina('?idioma=en', almacen({ [CLAVE_IDIOMA]: 'es' })).i.actual, 'en');
 assert.equal(pagina('?idioma=es', almacen({ [CLAVE_IDIOMA]: 'en' }), ['en']).i.actual, 'es');
 assert.equal(pagina('', almacen({ [CLAVE_IDIOMA]: 'en' })).i.actual, 'en');
 assert.equal(pagina('?idioma=fr', almacen({ [CLAVE_IDIOMA]: 'de' }), ['en-US']).i.actual, 'en');
 assert.equal(pagina('', null, null).i.actual, 'es');
});
test('lo de la dirección y lo elegido se recuerdan; lo del navegador, no', () => {
 assert.equal(pagina('?idioma=en').a!.m.get(CLAVE_IDIOMA), 'en');
 const { i, a } = pagina(); assert.equal(a!.m.size, 0);
 i.poner('en'); assert.equal(leerIdioma(a), 'en');
});
test('guardar el idioma no toca nada de la partida', () => {
 const partida = { 'estrato.v2:/pega/:graffiti': '{"version":1}', 'estrato.v2:/pega/:noche': '1', 'agua.silencio': '1' };
 const { i, a } = pagina('?idioma=en', almacen(partida)); i.poner('es'); i.poner('en');
 assert.deepEqual(Object.fromEntries(a!.m), { ...partida, [CLAVE_IDIOMA]: 'en' });
});
test('si no se puede guardar ni leer, vale para la visita', () => {
 const falla = { getItem(): string { throw new Error('no'); }, setItem() { throw new Error('no'); } };
 const i = new Idiomas({ busca: '', almacen: falla, lenguas: ['es'], raiz: { lang: '' } });
 i.poner('en'); assert.equal(i.actual, 'en');
});
test('al cambiar se avisa una vez y cambia el lang de la página; también si se elige en otra pestaña', () => {
 const { i, raiz } = pagina(); let veces = 0; const quitar = i.alCambiar(() => { veces++; });
 assert.equal(raiz.lang, 'es'); i.poner('en'); assert.equal(raiz.lang, 'en'); i.poner('en'); assert.equal(veces, 1);
 i.deOtraPestana('agua.silencio', 'es'); i.deOtraPestana(CLAVE_IDIOMA, 'fr'); i.deOtraPestana(CLAVE_IDIOMA, null); assert.equal(veces, 1);
 i.deOtraPestana(CLAVE_IDIOMA, 'es'); assert.equal(raiz.lang, 'es'); assert.equal(veces, 2);
 quitar(); i.poner('en'); assert.equal(veces, 2);
});

// — Los diccionarios —
/** Cada texto con su camino. Las funciones se prueban con y sin, con uno y con varios. */
function hojas(x: unknown, camino = '', de = new Map<string, string>()): Map<string, string> {
 if (typeof x === 'string') de.set(camino, x);
 else if (typeof x === 'function') for (const [k, a] of camino === '.tutorial' ? [['', [NUMEROS]]] as const : ([['varios', [3, 2, 4, 5, 6]], ['uno', [1, 1, 1, 1, 1]], ['si', [true, true, true, true, true]], ['no', [false, false, false, false, false]], ['p', ['p', 'g', 'p', 'g', 'p']]] as const)) hojas((x as (...a: unknown[]) => unknown)(...a), `${camino}(${k})`, de);
 else if (x && typeof x === 'object') for (const [k, v] of Object.entries(x)) hojas(v, `${camino}.${k}`, de);
 return de;
}
const deEs = hojas(es), deEn = hojas(en);
test('los dos tienen las mismas claves, y ninguna vacía', () => {
 assert.deepEqual([...deEn.keys()], [...deEs.keys()]); assert.ok(deEs.size > 500);
 for (const d of [deEs, deEn, hojas(CARGA)]) for (const [k, v] of d) { assert.ok(v.trim(), k); assert.doesNotMatch(v, /undefined|NaN|\[object/, k); }
 assert.deepEqual([...hojas(CARGA.en).keys()], [...hojas(CARGA.es).keys()]);
});
/** Lo que se dice igual en los dos idiomas: nombres propios, cifras y préstamos. */
const IGUAL = /^(Online|Stamina|Metro|BiciMAD|Graffiti|Sticker|Tutorial|Crews|Menu|Coral|Hospital|HOSPITAL|No|Roll-top|Color →|← Color)$|^[\d\s.,:%€/·-]+$/;
test('en inglés no queda nada en español', () => {
 const raro = /[áéíóúñü¿¡«»]|\b(el|los|las|una|que|está|para|por|con|sin|pero|calle|aquí|tus?|del|pieza|latas?|cuaderno|firma|borrar|pegar)\b/i;
 for (const [k, v] of [...deEn, ...hojas(CARGA.en)]) { const x = v.replace(/Malasaña|MALASAÑA|“agua!”/g, ''); assert.doesNotMatch(x, raro, `${k}: ${v}`); }
 const iguales = [...deEn].filter(([k, v]) => v === deEs.get(k) && !IGUAL.test(v) && !k.startsWith('.decimal')).map(([k, v]) => `${k}: ${v}`);
 assert.deepEqual(iguales, []);
});
test('ningún componente lleva textos escritos dentro', () => {
 const calle = new URL('../calle/', import.meta.url), donde = [...readdirSync(calle), 'red/Aviso.tsx'].filter(f => f.endsWith('.tsx') && f !== 'RevisionHuecos.tsx');
 for (const f of donde) {
  const x = readFileSync(new URL(f, calle), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '').replace(/console\.\w+\(.*$/gm, '').replace(/'Metro Noviciado'|new Error\([^)]*\)/g, '');
  assert.doesNotMatch(x, /(aria-label|title|placeholder|alt)="[^"]/, f);
  assert.doesNotMatch(x, /['"`>][^'"`<>\n]*[áéíóúñ¡¿][^'"`<>\n]*['"`<]/, f);
 }
});

// — Que quepa —
test('en los dos: los pasos del tutorial, su línea y lo que se dice por la calle, a su medida', () => {
 for (const que of ['es', 'en'] as const) en_(que, () => {
  for (const p of PASOS) for (const tactil of [false, true]) {
   assert.ok(textoDe(p, tactil).length <= 240, `${que} ${p.id}: ${textoDe(p, tactil).length}`);
   if (p.cuando) assert.ok(hazDe(p, tactil)!.length <= 60, `${que} ${p.id}`);
  }
  const { historias, oficio, seCalla, teHaVisto } = textos().frases;
  for (const x of [...historias.flat(), ...Object.values(oficio).flat(), ...seCalla, ...teHaVisto]) assert.ok(x.length <= LARGO && /[.?!]$/.test(x), `${x.length}: ${x}`);
 });
 // Al aire, partidas en dos, no son más anchas que la más ancha de las españolas.
 const ancho = (T: typeof es) => Math.max(...frasesDe(T).flatMap(partir).map(x => x.length));
 assert.ok(ancho(en) <= ancho(es), `${ancho(en)} > ${ancho(es)}`);
});
test('en inglés el tutorial del móvil llama a los botones como se llaman', () => {
 const { mando, tarjeta: _, ...resto } = en, botones = new Set([...hojas(mando).values(), ...Object.values(resto.tapa).filter(x => typeof x === 'string'), resto.libro.quieto, 'Take', 'Size']);
 let citas = 0;
 en_('en', () => { for (const p of PASOS) for (const [, x] of textoDe(p, true).matchAll(/“([^”]+)”/g)) { citas++; assert.ok(botones.has(x), `${p.id}: ${x}`); } });
 for (const v of hojas(en.noPinta).values()) for (const [, x] of v.matchAll(/“([^”]+)”/g)) { citas++; assert.ok(botones.has(x), x); }
 assert.ok(citas >= 14, String(citas));
});
test('a una pieza a medias nunca se le dice algo de terminada, tampoco en inglés', () => {
 assert.deepEqual(aMedias(es), DE_AMEDIAS);
 assert.deepEqual(aMedias(en), ['Well… it’s there.', 'Something’s missing.', 'Not sure what to say.', 'So-so, right?', 'Must be modern.']);
 for (const [i, x] of DE_AMEDIAS.entries()) assert.equal(en.frases.opinion.normal[FRASES.normal.indexOf(x)], aMedias(en)[i]);
});
test('lo que se dice por la calle se elige en español y se enseña en el idioma de ahora, también a media frase', () => {
 const uno = es.frases.historias[3][0];
 assert.equal(fraseDicha(uno), uno);
 assert.equal(en_('en', () => fraseDicha(uno)), en.frases.historias[3][0]); assert.equal(fraseDicha(uno), uno);
 for (const [i, x] of frasesDe(es).entries()) assert.equal(en_('en', () => fraseDicha(x)), frasesDe(en)[i], x);
});
test('el expediente en inglés: ni un renglón se sale ni queda en español', () => {
 const escrito: string[] = [];
 const g = new Proxy({}, { get: (_, k) => (k === 'fillText' ? (t: string) => { escrito.push(t); } : k === 'measureText' ? (t: string) => ({ width: t.length * 20 }) : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {}), set: () => true }) as CanvasRenderingContext2D;
 en_('en', () => dibujar(g, { apodo: null, crew: null, piezas: 2, detenciones: 3, racha: 4, record: 9, ahora: Date.UTC(2027, 0, 2, 11), hasta: null, sueltan: true }, null));
 const todo = escrito.join('\n');
 assert.match(todo, /POLICE RECORD/); assert.match(todo, /MALASAÑA POLICE STATION · 2027-01-02/); assert.doesNotMatch(todo.replaceAll('MALASAÑA', ''), /[áéíóúñ]|FICHA|Piezas|Racha|COMISARÍA/i);
});

// — En caliente —
test('el interruptor cambia al momento lo que ya está en pantalla, sin recargar', async () => {
 const L = await componente('calle/Libro.tsx'), I = await componente('calle/Idiomas.tsx'), { i, raiz } = pagina();
 L.conectarIdioma(i); I.conectarIdioma(i);
 const nada = () => {}, tapa = () => L.pintar('Tapa', { enCalle: true, parado: true, cuenta: null, online: false, porEnviar: 0, alJugar: nada, alRopa: nada, alTutorial: nada, alTerminar: nada, estado: CERRADO });
 const antes = tapa(); assert.match(antes, /En pausa/); assert.match(antes, /role="group" aria-label="Idioma"/);
 assert.match(antes, /lang="es"[^>]*aria-pressed="true"[^>]*>ES<.*lang="en"[^>]*aria-pressed="false"[^>]*>EN</);
 I.Idiomas().props.children[1].props.onClick();
 assert.equal(raiz.lang, 'en'); const luego = tapa();
 assert.match(luego, /Paused/); assert.match(luego, /Clothes/); assert.match(luego, /aria-label="Language"/); assert.doesNotMatch(luego, /En pausa|Ropa|Privacidad/);
 assert.match(luego, /lang="es"[^>]*aria-pressed="false"[^>]*>ES<.*lang="en"[^>]*aria-pressed="true"[^>]*>EN</);
 let para = 0; I.Idiomas().props.onClick({ stopPropagation: () => { para++; } }); assert.equal(para, 1, 'el toque no llega a la tapa');
 I.Idiomas().props.children[0].props.onClick(); assert.equal(tapa(), antes, 'y de vuelta, igual que estaba');
});
test('los diccionarios no llegan al paquete principal ni a lo que importa el servidor', () => {
 const src = new URL('../', import.meta.url), vistos = new Set<string>();
 const seguir = (u: URL) => { if (vistos.has(u.href)) return; vistos.add(u.href); for (const [, r] of readFileSync(u, 'utf8').matchAll(/^(?:import|export) (?!type )[^;]*?from '(\.[^']+)'/gm)) if (/\.tsx?$/.test(r)) seguir(new URL(r, u)); };
 seguir(new URL('App.tsx', src)); seguir(new URL('../../servidor/src/index.ts', src));
 assert.ok(vistos.size > 20); assert.deepEqual([...vistos].filter(x => /calle\/(idioma|textos\/)/.test(x)), []);
});
