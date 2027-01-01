// Las crews en la web: elegir y cambiar, la hoja del cuaderno, la firma que cierra la pieza, los avisos y el mapa.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { avisoCalle, marcaDeFirma, textoGanada, textoQueda } from '../calle/firmaCrew.ts';
import { conCrew, CREW, CUADERNO_NUEVO, elegirHoja, hojaParaPintar, usables } from '../calle/cuaderno.ts';
import { cerrarDeOtra, conPendiente, leerPendiente, type Pendiente, SIN_PENDIENTES } from '../calle/pendientes.ts';
import { chapasDeCalles, TINTE } from '../calle/minimapa.ts';
import { letrero } from '../calle/red/useCompartido.ts';
import { CREWS } from '../comun/crews.ts';
import { idMarca, leerMarca } from '../comun/marcas.ts';
import { piezaDe } from '../comun/piezasCrew.ts';
import { Perfiles } from '../cuenta/perfil.ts';
import { componente } from './componente.ts';

const [ZERO, ASCO] = CREWS;

function base(contesta: unknown = []) {
 const pedidas: { method: string; ruta: string; cuerpo: unknown }[] = [];
 return { pedidas, p: new Perfiles({ url: 'https://x', clave: 'c', token: async () => 't', traer: async (url, { method, body }) => { pedidas.push({ method, ruta: url.replace('https://x/rest/v1/', ''), cuerpo: body && JSON.parse(body) }); return { ok: true, status: 200, json: async () => contesta }; } }) };
}
test('perfil: la crew viene en la misma lectura; la que no está en juego es como no tener', async () => {
 const con = async (crew: unknown) => { const { p, pedidas } = base([{ apodo: 'ana', crew }]), r = await p.leer('id1'); assert.equal(pedidas.length, 1); assert.match(pedidas[0].ruta, /select=[^&]*\bcrew\b/); return r!.crew; };
 assert.deepEqual([await con('zero'), await con('nada'), await con(null)], ['zero', null, null]);
});
test('perfil: elegir es una sola llamada, y no se manda una que no existe', async () => {
 const { p, pedidas } = base();
 assert.equal(await p.ponerCrew('id1', 'asco'), true); assert.equal(await p.ponerCrew('id1', 'nada'), false);
 assert.deepEqual(pedidas, [{ method: 'PATCH', ruta: 'perfiles?id=eq.id1', cuerpo: { crew: 'asco' } }]);
});
test('perfil: cuánta gente hay en cada una; lo que no se entienda se salta', async () => {
 assert.deepEqual(await base([{ crew: 'zero', gente: 3 }, { crew: 'nada', gente: 9 }, { crew: 'asco', gente: 'x' }]).p.crews(), { zero: 3 });
});

test('perfil: si ha hecho el tutorial viene en la misma lectura; si no se sabe, no se le pide', async () => {
 const con = async (x: object) => { const { p, pedidas } = base([{ apodo: 'ana', ...x }]), r = await p.leer('id1'); assert.equal(pedidas.length, 1); assert.match(pedidas[0].ruta, /select=[^&]*\btutorial\b/); return r!.tutorial; };
 assert.deepEqual([await con({ tutorial: true }), await con({ tutorial: false }), await con({})], [true, false, true]);
});
test('perfil: apuntar que lo ha hecho es una sola llamada', async () => {
 const { p, pedidas } = base();
 assert.equal(await p.tutorialHecho('id1'), true);
 assert.deepEqual(pedidas, [{ method: 'PATCH', ruta: 'perfiles?id=eq.id1', cuerpo: { tutorial: true } }]);
});
test('perfil: las detenciones y el calabozo vienen en la misma lectura', async () => {
 const { pedidas, p } = base([{ apodo: 'ana', detenciones_dia: '2026-12-31', detenciones: 3, castigado_hasta: '2026-12-31T23:00:00+00:00' }]);
 assert.deepEqual((await p.leer('id1'))!.calabozo, { dia: '2026-12-31', detenciones: 3, hasta: Date.parse('2027-01-01T00:00:00+01:00') });
 assert.equal(pedidas.length, 1);
 assert.match(pedidas[0].ruta, /^perfiles\?id=eq\.id1&select=.*detenciones_dia,detenciones,castigado_hasta$/, 'solo el suyo: a quien administra, la base le deja leer los de todos');
 for (const mal of [{}, { detenciones_dia: null, detenciones: 0, castigado_hasta: null }, { detenciones_dia: 7, detenciones: -1, castigado_hasta: 'x' }])
  assert.deepEqual((await base([{ apodo: 'ana', ...mal }]).p.leer('id1'))!.calabozo, { dia: null, detenciones: 0, hasta: null });
});
test('perfil: al perder la racha se dice si ha sido una detención, en la misma llamada', async () => {
 const { pedidas, p } = base(null);
 await p.perdida(true); await p.perdida(false);
 assert.deepEqual(pedidas, [true, false].map(detenido => ({ method: 'POST', ruta: 'rpc/racha_perdida', cuerpo: { detenido } })));
});

const M = await componente('calle/Menu.tsx'), C = await componente('calle/Cuaderno.tsx'), L = await componente('calle/Libro.tsx');
let pedidas = 0;
const cuenta = (perfil: object | null) => ({ hay: true, lista: true, dentro: !!perfil, id: 'i', perfil: perfil && { apodo: 'ana', pago: false, aspecto: '', racha: 0, record: 0, crew: null, ...perfil }, fallo: false, crews: async () => { pedidas++; return {}; }, marcador: async () => [], entrar() {}, salir() {} });
const tapa = (c: object | null) => L.pintar('Tapa', { enCalle: true, parado: false, cuenta: c, online: false, porEnviar: 0, alAbrir() {} }), suya = (c: object) => M.pintar('Cuenta', { cuenta: c, porEnviar: 0, alEntrar() {} });
test('menú: sin crew se pide elegirla, con las cinco y su significado, y no se puede entrar', () => {
 const h = suya(cuenta({}));
 assert.match(h, /Elige tu crew/);
 for (const c of CREWS) { assert.ok(h.includes(c.siglas)); assert.ok(h.includes(c.significado)); }
 assert.match(tapa(cuenta({})), /id="calle-menu-candado"[^>]*>[^<]*crew/);
});
test('menú: con crew sale «Tu crew» y no la lista; sin sesión, ninguna de las dos, y «Crear grupo» ya no está', () => {
 pedidas = 0;
 const h = suya(cuenta({ crew: 'zero' })), t = tapa(cuenta({ crew: 'zero' }));
 assert.match(h, /Tu crew[^]*ZERO/); assert.doesNotMatch(h + t, /[Ee]lige tu crew|calle-menu-candado/); assert.match(t, /ana · ZERO/);
 for (const x of [tapa(cuenta(null)), tapa(null), suya(cuenta(null))]) assert.doesNotMatch(x, /[Cc]rew/);
 for (const x of [h, t, tapa(null)]) assert.doesNotMatch(x, /Crear grupo/);
 assert.equal(pedidas, 0, 'cuánta gente hay no se pregunta hasta abrir la lista');
});
test('cambiar de crew espera a que salga lo pintado', () => {
 const E = (porEnviar: number) => M.pintar('ElegirCrew', { cuenta: cuenta({ crew: 'zero' }), porEnviar, alElegir() {} });
 assert.match(E(2), /<button[^>]*disabled=""[^>]*>Cambiar/); assert.match(E(2), /sin enviar/); assert.doesNotMatch(E(0), /sin enviar/);
});

const pieza = piezaDe('zero');
test('cuaderno: online, la primera hoja es la de la crew y con ella se pinta si no se ha usado otra', () => {
 const c = conCrew(CUADERNO_NUEVO, pieza);
 assert.deepEqual(usables(c), [CREW]); assert.equal(hojaParaPintar(c), CREW); assert.equal(c.hojas[CREW].trazos, pieza);
 assert.equal(conCrew(CUADERNO_NUEVO, null), CUADERNO_NUEVO);
 assert.deepEqual(CUADERNO_NUEVO.hojas[CREW].trazos, [], 'lo guardado no cambia');
 const propia = { ...CUADERNO_NUEVO, hojas: CUADERNO_NUEVO.hojas.map((h, i) => (i === 2 ? { trazos: pieza, cambiada: 1 } : h)) };
 assert.equal(hojaParaPintar(conCrew(elegirHoja(propia, 2), pieza)), 2);
 assert.equal(hojaParaPintar(conCrew(elegirHoja(elegirHoja(propia, 2), CREW), pieza)), CREW, 'se puede volver a la de la crew');
});
test('cuaderno: la hoja de la crew se mira y no se dibuja; en local no sale', () => {
 const ver = (c: object, crew: string | null) => C.pintar('Cuaderno', { cuaderno: c, crew, alCambiar: () => true, vista: null, alHoja() {}, alCerrar() {} });
 const online = ver(conCrew(CUADERNO_NUEVO, pieza), 'ZERO'), local = ver(CUADERNO_NUEVO, null);
 assert.match(online, /Pieza de ZERO/); assert.doesNotMatch(online, />Borrar<|aria-label="Colores"/);
 assert.doesNotMatch(local, /[Cc]rew|Pieza de/); assert.match(local, />Borrar</);
 assert.match(ver(elegirHoja(CUADERNO_NUEVO, CREW), null), /aria-label="Hoja 2, para dibujar"/, 'en local no se abre por la de la crew aunque fuera la última');
});

const SITIO = { edificio: 'e1', tramo: 0, s: 5, y: 1.4, ancho: 2, alto: 1.5 };
test('la firma: una sola marca válida, abajo a la derecha, con todas las piezas del intento', () => {
 const [g, h] = [idMarca('g'), idMarca('g')], m = marcaDeFirma(ASCO, h, [g, h], SITIO);
 assert.deepEqual(leerMarca(m), m); assert.deepEqual(m.fin, { crew: 'asco', piezas: [g, h] }); assert.equal(m.pieza, h); assert.equal(m.color, ASCO.color);
 for (let i = 0; i < m.puntos.length; i += 2) { assert.ok(m.puntos[i] > 500 && m.puntos[i] < 1000); assert.ok(m.puntos[i + 1] < -500 && m.puntos[i + 1] > -750); }
});

test('piezas a medias: al cambiar de crew se cierran las de la anterior y siguen las propias', () => {
 const de = (id: string, crew?: string): Pendiente => ({ id, boceto: pieza, valor: 0.2, queda: 100, p: [0, 0], calle: '', ...(crew && { crew }) });
 const x = [de('ga'), de('gb', 'zero'), de('gc', 'asco')].reduce(conPendiente, SIN_PENDIENTES), y = cerrarDeOtra(x, 'asco');
 assert.deepEqual(y.lista.map(p => p.id), ['ga', 'gc']); assert.deepEqual(y.cerradas, ['gb']);
 assert.equal(cerrarDeOtra(y, 'asco'), y, 'sin nada que cerrar es la misma');
 assert.equal(leerPendiente(JSON.stringify(de('gb', 'zero')))!.crew, 'zero'); assert.equal(leerPendiente(JSON.stringify(de('gb', 'NO'))), null);
});

test('avisos: a quien gana y a quien pierde; a los demás, nada', () => {
 const pez = 'Calle del Pez';
 assert.equal(avisoCalle(pez, '', 'zero', 'zero'), '¡Calle del Pez es de ZERO!');
 assert.equal(avisoCalle(pez, 'zero', 'asco', 'zero'), 'ASCO os quita Calle del Pez.');
 assert.equal(avisoCalle(pez, 'zero', '', 'zero'), 'Habéis perdido Calle del Pez.');
 assert.equal(avisoCalle(pez, 'asco', 'guns', 'zero'), null);
 assert.equal(textoQueda({ nombre: pez, duena: 'asco', cuantas: { zero: 2, asco: 4 } }), 'Pieza terminada. Calle del Pez: ASCO 4, ZERO 2.');
});
test('sin crew para el servidor: se dice dónde elegirla', () => {
 assert.match(letrero({ estado: 'sin-crew', gente: 0, esperandoCupo: false }, null)!.texto, /crew/);
});

test('mapa: cada calle con dueña lleva su color y su inicial; las demás, nada', () => {
 const calle = (nombre: string, eje: [number, number][]) => ({ id: nombre + eje, nombre, eje, ancho: 6, sentido: 'doble' as const, peatonal: false });
 const calles = [calle('A', [[0, 0], [100, 0]]), calle('A', [[100, 0], [110, 0]]), calle('B', [[0, 50], [100, 50]]), calle('C', [[0, 90], [100, 90]])];
 assert.deepEqual(chapasDeCalles(calles, { A: 'zero', C: 'asco', B: '' }), [{ p: [50, 0], crew: ZERO }, { p: [50, 90], crew: ASCO }]);
 assert.equal(new Set(Object.values(TINTE)).size, CREWS.length);
});
test('mapa ampliado: la inicial se corre por su calle para no tapar un nombre; si no hay sitio, se queda en medio', () => {
 const calles = [{ id: 'a', nombre: 'A', eje: [[0, 0], [100, 0]] as [number, number][], ancho: 6, sentido: 'doble' as const, peatonal: false }], letrero = (ancho: number) => ({ nombre: 'A', p: [50, 0] as [number, number], giro: 0, ancho });
 assert.deepEqual(chapasDeCalles(calles, { A: 'zero' }, [letrero(20)], 1)[0].p, [25, 0]);
 assert.deepEqual(chapasDeCalles(calles, { A: 'zero' }, [letrero(300)], 1)[0].p, [50, 0]);
});

test('menú: con sesión y sin crew siguen el marcador y cerrar sesión; el aspecto ya no es de la cuenta, que es del armario', () => {
 const h = suya(cuenta({}));
 for (const x of [/Marcador/, /Cerrar sesión/, /Elige tu crew/]) assert.match(h, x);
 assert.doesNotMatch(h, /Aspecto|calle-menu-aspecto|<select/);
 assert.doesNotMatch(suya(cuenta({ pago: true, aspecto: '100' })), /Aspecto|<select/);
});
test('avisos: al ganar la calle con tu pieza se dice también cómo queda', () => {
 const x = { nombre: 'Calle del Pez', duena: 'zero', cuantas: { zero: 2, asco: 1 } };
 assert.equal(textoGanada(x), '¡Calle del Pez es de ZERO! ZERO 2, ASCO 1.');
});
