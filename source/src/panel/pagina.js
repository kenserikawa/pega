// El panel de quien lleva el juego: la actividad, la gente, la calle, la moderación y los gastos. Todo lo da y lo hace el servidor
// (servidor/src/panel.ts, moderacion.ts y metricas.ts), y solo para su dueño, que entra con la misma cuenta de Google que en el juego. Con
// la demostración (servidor/herramientas/panel-demo.ts) contesta este ordenador, sin cuenta.
import { claveLocal } from '../calle/guardado.ts';
import { CREWS } from '../comun/crews.ts';
import { SUPABASE_CLAVE, SUPABASE_URL } from '../cuenta/config.ts';
import { Cuenta } from '../cuenta/sesion.ts';
import { claveDe, miniatura, pintarDibujo } from './dibujo.js';
import { barras, caja, calor, columnas, dia, el, icono, masDias, num, redondo, tiempo } from './graficas.js';

const LOCAL = document.documentElement.hasAttribute('data-local');
const BASE = LOCAL ? '' : (process.env.SERVIDOR ?? '').replace(/^ws/, 'http').replace(/\/[^/]*$/, '');
/** Mirar quién hay puede despertar el objeto de la zona: ni con la pestaña oculta, ni si hace rato que no se toca nada, ni desde donde no se ve. */
const CADA_MS = 20_000, LENTO_MS = 300_000, QUIETO_MS = 600_000;
const GESTOS = { pie: 'a pie', agachado: 'agachado', aire: 'en el aire', trepa: 'trepando', pinta: 'pintando', pega: 'pegando', bici: 'en bici', suelo: 'en el suelo', banana: 'en patinete', pina: 'en patinete', escalera: 'en una escalera', colgado: 'colgado' };
const TIPOS = { poster: 'Póster', pegatina: 'Pegatina', trazo: 'Graffiti' };
const ESTA = { poster: 'este póster', pegatina: 'esta pegatina', trazo: 'este graffiti' };
const SECCIONES = { resumen: 'Resumen', gente: 'Gente', calle: 'Calle', moderacion: 'Moderación', gastos: 'Gastos' };
const CERCA = 0.8;

const $ = id => document.getElementById(id);
const boton = (texto, clave, f, clase = '') => { const b = el('button', clase, texto); b.type = 'button'; b.dataset.clave = clave; b.onclick = f; return b; };
const vacio = texto => el('p', 'vacio', texto);
const hora = t => new Date(t).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
const fecha = t => new Date(t).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const hace = ms => { const m = Math.max(0, Math.floor(ms / 60_000)); return m < 1 ? 'menos de 1 min' : m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`; };
const varios = (n, uno, mas) => `${num(n)} ${n === 1 ? uno : mas}`;
const quienEs = x => x.apodo || (x.autor ? `sin apodo (${x.autor.slice(0, 8)})` : 'sin apodo');
function crew(id) { const c = CREWS.find(x => x.id === id); if (!c) return '—'; const p = el('i', 'punto'); p.style.background = c.color; return el('span', '', p, c.siglas); }
const poner = (n, unidad) => unidad === 'bytes' ? (n >= 1e9 ? `${num(n / 1e9, 2)} GB` : `${num(n / 1e6, 1)} MB`) : unidad === 'gbs' ? `${num(n)} GB-s` : num(n);
const porciento = x => x > 0 && x < 0.001 ? 'menos del 0,1 %' : `${num(x * 100, x < 0.1 ? 1 : 0)} %`;

/** La del juego, que está en la carpeta de encima: si allí se ha entrado, aquí también. */
const cuenta = LOCAL ? null : new Cuenta({
 url: SUPABASE_URL, clave: SUPABASE_CLAVE, almacen: localStorage, temporal: sessionStorage, nombre: claveLocal(new URL('..', location.href).pathname, 'sesion'),
 traer: (url, init) => fetch(url, init), ahora: () => Date.now(), azar: b => crypto.getRandomValues(b), resumir: t => crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)),
});

/** Lo último de cada sitio. Cada uno falla por su lado, y si falla se sigue viendo lo anterior. */
const datos = { vivo: null, panel: null, gastos: null }, fallos = {};
const FUENTES = { vivo: ['/moderacion', 'quién está dentro'], panel: ['/panel', 'el histórico y las cuentas'], gastos: ['/metricas', 'los gastos'] };
let seccion = 'resumen', rango = 30, busca = '', cuantas = 20, orden = ['creado', -1], tocado = Date.now(), lento = 0, abierto = false, mirado = null, engrande = null;
const cargando = new Set();
/** Lo que ya se ha pedido para verlo, mientras la página esté abierta: los trazos de cada graffiti, con cuántos eran, y las imágenes. */
const dibujos = new Map(), fotos = new Map(), lienzos = new Map();
/** Para qué resumen y qué sección se han pedido las muestras, y si ha fallado: hasta el siguiente no se vuelve a probar. */
let pedidas = '', sinMuestras = false;

/** Lo que contesta el servidor; null si no es para esta cuenta, y entonces ya se ha dicho. Lanza con lo que haya que enseñar. */
async function pedir(ruta, cuerpo) {
 const token = cuenta && await cuenta.token();
 if (cuenta && !token) { fuera('Esta página es privada: entra con la cuenta que lleva el juego.'); return null; }
 // sin «content-type»: así el navegador solo pide permiso por el token
 const r = await fetch(BASE + ruta, { method: cuerpo ? 'POST' : 'GET', headers: token ? { authorization: `Bearer ${token}` } : {}, ...(cuerpo && { body: JSON.stringify(cuerpo) }) });
 if (r.status === 401 || r.status === 403) { fuera('Esta cuenta no puede ver el panel.'); return null; }
 const texto = await r.text();
 let x = null;
 try { x = JSON.parse(texto); } catch { /* un error, en texto */ }
 if (!r.ok || !x) throw new Error(x?.error ?? (texto.slice(0, 120) || `ha contestado ${r.status}`));
 return x;
}

function botonCuenta() {
 if (!cuenta) return;
 $('cuenta').hidden = false;
 $('cuenta').textContent = cuenta.dentro ? 'Salir' : 'Entrar con Google';
}
/** Sin permiso no se queda nada a la vista. */
function fuera(texto) {
 abierto = false;
 Object.assign(datos, { vivo: null, panel: null, gastos: null });
 for (const m of [dibujos, fotos, lienzos]) m.clear();
 for (const id of ['seguro', 'grande', 'ficha']) if ($(id).open) $(id).close('');
 $('ficha-todo').replaceChildren();
 $('grande-obra').replaceChildren();
 $('todo').replaceChildren();
 $('titulo').textContent = 'Panel';
 $('estado').textContent = texto;
 for (const id of ['menu', 'otra', 'rango']) $(id).hidden = true;
 botonCuenta();
}

async function cargar(...cuales) {
 await Promise.all(cuales.filter(c => !cargando.has(c)).map(async c => {
  cargando.add(c);
  $('otra').disabled = true;
  try {
   const x = await pedir(FUENTES[c][0]);
   if (!x) return;
   datos[c] = x;
   delete fallos[c];
   abierto = true;
  } catch (e) { fallos[c] = e.message; if (!cuenta || cuenta.dentro) abierto = true; } finally { cargando.delete(c); $('otra').disabled = cargando.size > 0; }
  if (abierto) pintar();
 }));
}
const todo = () => { lento = Date.now(); return cargar('vivo', 'panel', 'gastos'); };

// ——— lo que se ve ———

/** De lo más urgente a lo menos. */
function avisos() {
 const { vivo, panel, gastos } = datos, lista = [], sumar = (clase, texto, a, enlace) => lista.push({ clase, texto, a, enlace });
 for (const c in fallos) sumar('malo', `No se ha podido leer ${FUENTES[c][1]} (${fallos[c]}).${datos[c] ? ` Lo que se ve es de las ${hora(datos[c].cuando)}.` : ''}`);
 for (const m of medidas()) {
  const x = m.usado / m.tope;
  if (x >= CERCA) sumar(x >= 1 ? 'malo' : '', `${m.nombre}: ${porciento(x)} del tope${x >= 1 ? ', agotado' : m.recorta ? `; ${m.recorta.que}` : ''}.`, 'gastos', 'Ver gastos');
 }
 if (gastos) for (const [quien, p] of [['Cloudflare', gastos.cloudflare], ['Supabase', gastos.supabase]]) if (!p.ok) sumar('', `No se ve el gasto de ${quien}: ${p.error ?? `falta poner ${p.falta}`}.`, 'gastos', 'Ver gastos');
 if (panel && !panel.cuentas) sumar('', 'Supabase no ha dado las cuentas: se ve todo lo demás, pero sin apodos.');
 if (vivo && vivo.conectados.length >= vivo.limite * CERCA) sumar('', `${vivo.conectados.length} personas dentro: a partir de ${vivo.limite} no se ven unas a otras.`, 'gente', 'Ver quién');
 const ocultas = panel?.denuncias.filter(d => d.oculta).length;
 if (panel?.denuncias.length) sumar(ocultas ? 'malo' : '', `${varios(panel.denuncias.length, 'pieza denunciada por revisar', 'piezas denunciadas por revisar')}${ocultas ? `, ${varios(ocultas, 'ya oculta', 'ya ocultas')}` : ''}.`, 'moderacion', 'Revisar');
 if (panel?.vetados.length) sumar('dato', varios(panel.vetados.length, 'veto en vigor.', 'vetos en vigor.'), 'moderacion', 'Ver vetos');
 const presos = calabozo();
 if (presos.length) sumar('dato', `En el calabozo: ${presos.map(quienEs).slice(0, 4).join(', ')}${presos.length > 4 ? ` y ${presos.length - 4} más` : ''}.`, 'moderacion', 'Ver calabozo');
 if (!lista.length && vivo && panel && gastos) sumar('bien', 'Todo en orden: sin vetos, sin nadie en el calabozo y lejos de los topes.');
 if (!lista.length) return null;
 return el('ul', 'avisos', ...lista.map(x => el('li', x.clase, icono({ bien: 'bien', dato: 'moderacion' }[x.clase] ?? 'aviso'), el('span', '', x.texto), x.a ? Object.assign(el('a', '', x.enlace), { href: `#${x.a}` }) : null)));
}
const calabozo = () => (datos.panel?.cuentas ?? []).filter(c => Date.parse(c.castigado_hasta) > Date.now());
const medidas = () => { const g = datos.gastos; return g ? [...(g.cloudflare.ok ? [...g.cloudflare.ok.diarias, g.cloudflare.ok.guardado] : []), ...(g.supabase.ok ?? [])] : []; };

function cifra(nombre, valor, detalle, clase = '') { return el('div', `cifra ${clase}`, el('span', 'suave', nombre), el('strong', '', valor), detalle ? (typeof detalle === 'string' ? el('span', 'suave', detalle) : detalle) : null); }

function cifras() {
 const { vivo, panel: p } = datos, hoy = p?.dias.find(d => d.dia === p.hoy), total = m => m.reduce((a, b) => a + b, 0);
 const semana = p?.dias.filter(d => d.dia > masDias(p.hoy, -7)) ?? [], altas = p?.cuentas?.filter(c => Date.now() - Date.parse(c.creado) < 7 * 86_400_000).length;
 const cambio = p && p.semana.antes ? p.semana.ahora - p.semana.antes : null;
 return el('div', 'caja cifras',
  cifra('Dentro ahora', vivo ? num(vivo.conectados.length) : '—', hoy ? `máximo de hoy: ${num(hoy.pico)}` : 'nadie ha entrado hoy', 'ahora'),
  cifra('Han jugado hoy', p ? num(hoy?.gente ?? 0) : '—', hoy?.nuevas ? varios(hoy.nuevas, 'cuenta nueva', 'cuentas nuevas') : 'ninguna cuenta nueva'),
  cifra('Últimos 7 días', p ? num(p.semana.ahora) : '—', cambio === null ? 'personas distintas' : el('span', `suave ${cambio > 0 ? 'sube' : ''}`, `${cambio > 0 ? '+' : cambio < 0 ? '−' : '±'}${num(Math.abs(cambio))} que la semana anterior`)),
  cifra('Vuelven', p?.semana.antes ? porciento(p.semana.vuelven / p.semana.antes) : '—', p?.semana.antes ? `${num(p.semana.vuelven)} de ${num(p.semana.antes)} de la semana anterior` : 'hacen falta dos semanas'),
  cifra('Tiempo jugado', p ? tiempo(total(semana.map(d => total(d.minutos)))) : '—', 'entre todos, en 7 días'),
  cifra('Cuentas', p?.cuentas ? num(p.cuentas.length) + (p.completas ? '' : '+') : '—', altas === undefined ? '' : `${altas ? `+${num(altas)}` : 'ninguna nueva'} en 7 días`));
}

function resumen() {
 const p = datos.panel, sale = [avisos(), cifras()];
 if (!p) return [...sale, caja('', 'Actividad', '', vacio(fallos.panel ? 'No se ha podido leer el histórico.' : 'Cargando…'))];
 const dias = Array.from({ length: rango }, (_, i) => masDias(p.hoy, i - rango + 1)), por = new Map(p.dias.map(d => [d.dia, d])), desde = p.dias[0]?.dia ?? p.hoy;
 const serie = f => dias.map(d => { const x = por.get(d); return x ? f(x) : 0; }), minutos = serie(d => d.minutos.reduce((a, b) => a + b, 0)), pico = Math.max(0, ...minutos);
 const comun = { dias, desde };
 return [...sale,
  columnas({ ...comun, titulo: 'Gente por día', detalle: 'Cuentas distintas que han entrado en la calle compartida', series: [{ nombre: 'Ya tenían cuenta', color: 'var(--s1)', valores: serie(d => d.gente - d.nuevas) }, { nombre: 'Nuevas ese día', color: 'var(--s2)', valores: serie(d => d.nuevas) }] }),
  columnas({ ...comun, titulo: 'Tiempo jugado por día', detalle: 'Entre todos', series: [{ nombre: 'Tiempo', color: 'var(--s1)', valores: minutos }], poner: tiempo, tope: pico <= 60 ? 60 : redondo(pico / 60) * 60 }),
  calor({ titulo: 'A qué horas se juega', detalle: 'Media de minutos jugados entre todos, en hora de Madrid', dias: dias.filter(d => d >= desde).map(d => [d, por.get(d)?.minutos ?? Array(24).fill(0)]) }),
  columnas({ ...comun, titulo: 'Lo pintado por día', detalle: `Obras terminadas para una crew en estos días: ${num(serie(d => d.piezas).reduce((a, b) => a + b, 0))}`, series: [{ nombre: 'Graffitis', color: 'var(--s1)', valores: serie(d => d.graffitis) }, { nombre: 'Pósters', color: 'var(--s2)', valores: serie(d => d.posters) }, { nombre: 'Pegatinas', color: 'var(--s3)', valores: serie(d => d.pegatinas) }] }),
 ];
}

const extra = t => { t.classList.add('extra'); return t; };
const celda = (que, ...x) => { const t = el('td', '', el('div', '', ...x)); t.dataset.que = que; return t; };
const coincide = x => (x.apodo ?? '').toLowerCase().includes(busca.toLowerCase());

function dentro() {
 const v = datos.vivo;
 if (!v) return caja('', 'Dentro ahora', '', vacio(fallos.vivo ? 'No se ha podido leer quién está dentro.' : 'Cargando…'));
 const filas = v.conectados.filter(coincide).sort((a, b) => a.desde - b.desde);
 const fila = c => el('tr', '', celda('Apodo', el('b', '', quienEs(c))), celda('Crew', crew(c.crew)), celda('Lleva', hace(v.cuando - c.desde)), celda('Calle', c.calle ?? (c.cuadros[0] ? `cuadro ${c.cuadros[0]}` : '—')),
  celda('Qué hace', GESTOS[c.gesto] ?? '—', c.huye ? el('div', 'huye', 'huye de la policía') : null), celda('Pestañas', String(c.conexiones)),
  celda('', el('div', 'acciones', boton('Ver ficha', `ver ${c.autor}`, () => verFicha(c), 'mini'), boton('Expulsar', `expulsar ${c.autor}`, () => echar(c, 'expulsar'), 'mini grave'), boton('Vetar', `vetar ${c.autor}`, () => echar(c, 'vetar'), 'mini grave'))));
 return caja('', `Dentro ahora · ${num(v.conectados.length)}`, filas.some(c => !c.calle) ? 'De quien no tiene a nadie cerca solo se sabe el cuadro de 200 m: el juego deja de contar por dónde va.' : '',
  filas.length ? el('div', 'tabla', el('table', 'tarjetas', el('thead', '', el('tr', '', ...['Apodo', 'Crew', 'Lleva', 'Calle', 'Qué hace', 'Pestañas', ''].map(x => el('th', '', x)))), el('tbody', '', ...filas.map(fila)))) : vacio(busca ? 'Nadie de los que están dentro se llama así.' : 'No hay nadie en la calle compartida.'));
}

const COLUMNAS = [['apodo', 'Apodo'], ['crew', 'Crew'], ['visto', 'Última vez'], ['dias', 'Días (de 30)'], ['racha', 'Racha'], ['record', 'Récord'], ['detenciones', 'Detenciones hoy'], ['creado', 'Alta']];
function cuentas() {
 const p = datos.panel, lista = p?.cuentas;
 if (!lista) return caja('', 'Cuentas', '', vacio(p || fallos.panel ? 'No se han podido leer las cuentas.' : 'Cargando…'));
 const [que, sentido] = orden, vetados = new Set(p.vetados.map(v => v.autor)), esta = new Set(datos.vivo?.conectados.map(c => c.autor));
 const filas = lista.filter(coincide).sort((a, b) => { const x = a[que] ?? '', y = b[que] ?? ''; return sentido * (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'es')); });
 const cabeza = COLUMNAS.map(([clave, texto]) => { const t = el('th', '', boton(texto + (clave === que ? (sentido > 0 ? ' ↑' : ' ↓') : ''), `orden ${clave}`, () => { orden = [clave, clave === que ? -sentido : clave === 'apodo' || clave === 'crew' ? 1 : -1]; pintar(); })); if (clave === que) t.ariaSort = sentido > 0 ? 'ascending' : 'descending'; return t; });
 const fila = c => { const corto = c.autor.slice(0, 8), marca = vetados.has(corto) ? 'vetada' : Date.parse(c.castigado_hasta) > Date.now() ? 'en el calabozo' : esta.has(corto) ? 'dentro' : ''; return el('tr', '',
  celda('Apodo', el('b', '', quienEs(c)), marca ? ' ' : null, marca ? el('span', 'sello', marca) : null), celda('Crew', crew(c.crew)), celda('Última vez', c.visto ? (c.visto === p.hoy ? 'hoy' : dia(c.visto)) : '—'), celda('Días (de 30)', num(c.dias)), extra(celda('Racha', num(c.racha ?? 0))), extra(celda('Récord', num(c.record ?? 0))), extra(celda('Detenciones hoy', num(c.detenciones ?? 0))), celda('Alta', dia(c.creado.slice(0, 10), { year: 'numeric' })),
  celda('', el('div', 'acciones', boton('Ver ficha', `ficha ${corto}`, () => verFicha(c), 'mini'), boton('Vetar', `vetar-cuenta ${corto}`, () => echar(c, 'vetar'), 'mini grave')))); };
 // en el móvil no hay cabecera en la que tocar
 const ordenar = el('select', 'solo-movil', ...COLUMNAS.map(([clave, texto]) => new Option(`Ordenar por ${texto.toLowerCase()}`, clave, false, clave === que)));
 ordenar.ariaLabel = 'Ordenar las cuentas';
 ordenar.dataset.clave = 'ordenar';
 ordenar.onchange = () => { orden = [ordenar.value, ordenar.value === 'apodo' || ordenar.value === 'crew' ? 1 : -1]; pintar(); };
 const nadie = el('p', 'vacio', busca ? 'Ninguna cuenta se llama así.' : 'Todavía no hay cuentas.', !p.completas && busca.length > 2 ? ' ' : null, !p.completas && busca.length > 2 ? boton('Buscar entre las antiguas', 'antiguas', antiguas) : null);
 return caja('', `Cuentas · ${num(lista.length)}${p.completas ? '' : ' más recientes'}`, `La última vez y los días jugados se cuentan desde el ${dia(p.dias[0]?.dia ?? p.hoy)}, y solo en el online.`,
  ordenar, filas.length ? el('div', 'tabla', el('table', 'tarjetas', el('thead', '', el('tr', '', ...cabeza, el('th'))), el('tbody', '', ...filas.slice(0, cuantas).map(fila)))) : nadie, filas.length > cuantas ? el('p', '', boton(`Ver más (quedan ${num(filas.length - cuantas)})`, 'mas', () => { cuantas += 50; pintar(); })) : null);
}
/** Con más cuentas de las que da Supabase de una vez, las demás se buscan por su apodo. */
async function antiguas() {
 if (!/^\w+$/.test(busca)) return;
 try {
  const x = await pedir(`/moderacion?apodo=${encodeURIComponent(busca)}`), ya = new Set(datos.panel?.cuentas.map(c => c.autor));
  if (!x || !datos.panel) return;
  datos.panel.cuentas.push(...x.perfiles.filter(c => !ya.has(c.autor)).map(c => ({ dias: 0, visto: null, detenciones: 0, ...c })));
  pintar();
 } catch (e) { $('estado').textContent = `No se ha podido buscar (${e.message}).`; }
}
function gente() {
 const campo = el('input');
 Object.assign(campo, { type: 'search', placeholder: 'Buscar por apodo', value: busca, autocomplete: 'off', maxLength: 16, spellcheck: false });
 campo.ariaLabel = 'Buscar por apodo';
 campo.dataset.clave = 'buscar';
 campo.oninput = () => { busca = campo.value.trim(); pintar(); };
 return [el('div', '', campo), dentro(), cuentas()];
}

/** Píxeles del lado mayor: el doble de lo que se ve, por las pantallas finas. */
const MINI = 208, GRANDE = 1600;
/** La de una pintada, para tocarla y verla en grande. `trazos` y `foto`: null si no hay, undefined si aún no se han pedido. */
function muestra(p, trazos, foto, lienzo) {
 const b = boton('', `muestra ${p.autor} ${p.de}`, () => verGrande(p), 'muestra'), espera = sinMuestras || trazos === null ? 'tocar para ver' : 'cargando…';
 b.ariaLabel = `Ver en grande: ${TIPOS[p.tipo]} de ${quienEs(p)}`;
 b.append(p.tipo === 'trazo' ? (trazos ? lienzo ?? miniatura(trazos, p.sitio, MINI) : espera) : foto ? imagen(foto) : foto === null ? 'no disponible' : espera);
 return b;
}
const huella = u => `${u.trazos} ${u.cuando}`;
/** Las pintadas que enseña cada sección. */
const CON_MUESTRAS = { calle: p => p.ultimas, moderacion: p => p.denuncias };
/** Pide de una vez lo que falta por ver en la sección. Lo que no ha cambiado no se vuelve a pedir. */
async function traerMuestras() {
 const p = datos.panel, esta = seccion, lista = p && CON_MUESTRAS[esta]?.(p), para = p && `${esta} ${p.cuando}`;
 if (!lista || pedidas === para) return;
 pedidas = para;
 sinMuestras = false;
 const faltan = lista.filter(u => u.tipo === 'trazo' && dibujos.get(claveDe(u))?.huella !== huella(u)), firmas = [...new Set(lista.flatMap(u => (u.firma && !fotos.has(u.firma) ? [u.firma] : [])))];
 if (!faltan.length && !firmas.length) return;
 try {
  const x = await pedir(`/moderacion?${new URLSearchParams({ ver: faltan.map(claveDe).join(';'), firmas: firmas.join() })}`);
  if (!x) return;
  for (const u of faltan) dibujos.set(claveDe(u), { huella: huella(u), trazos: x.dibujos[claveDe(u)] ?? null });
  for (const f of firmas) fotos.set(f, x.firmas[f]);
 } catch { sinMuestras = true; }
 if (seccion === esta) pintar();
}
const oculta = u => datos.panel?.denuncias.some(d => d.oculta && claveDe(d) === claveDe(u));
const pieza = (u, ...mas) => {
 const clave = claveDe(u), trazos = dibujos.get(clave)?.trazos;
 // la página se rehace entera cada vez: el dibujo ya hecho se aprovecha
 if (trazos && lienzos.get(clave)?.trazos !== trazos) lienzos.set(clave, { trazos, lienzo: miniatura(trazos, u.sitio, MINI) });
 return el('li', '', muestra(u, trazos, fotos.get(u.firma), lienzos.get(clave)?.lienzo), el('div', 'que', el('b', '', TIPOS[u.tipo]), ` de ${quienEs(u)} · ${u.calle ?? 'sin calle'}`, el('div', 'suave', [u.cuando ? fecha(u.cuando) : 'fecha no disponible', u.trazos ? varios(u.trazos, 'trazo', 'trazos') : '', u.avisada ? '' : oculta(u) && 'oculta por las denuncias'].filter(Boolean).join(' · ')), u.avisada ? el('div', 'suave', el('b', '', `${u.oculta ? 'Oculta' : 'Se sigue viendo'} · ${varios(u.quienes.length, 'persona', 'personas')}`), `: ${u.quienes.map(quienEs).join(', ')}, desde el ${fecha(u.avisada)}`) : null), ...mas);
};
function calle() {
 const p = datos.panel;
 if (!p) return [caja('', 'Crews', '', vacio(fallos.panel ? 'No se han podido leer las crews.' : 'Cargando…'))];
 const suyas = CREWS.filter(c => c.activa).map(c => ({ ...c, calles: 0, piezas: 0, ...p.crews.find(x => x.crew === c.id), gente: p.cuentas?.filter(x => x.crew === c.id).length ?? 0 }));
 const grafica = (titulo, detalle, que) => caja('p', titulo, detalle, barras([...suyas].sort((a, b) => b[que] - a[que]).map(c => ({ nombre: crew(c.id), n: c[que] }))));
 return [grafica('Calles de cada crew', 'Las que dominan ahora mismo', 'calles'), grafica('Obras en pie', 'Las que cuentan para ganar calles', 'piezas'), grafica('Gente de cada crew', p.cuentas ? 'Cuentas que la han elegido' : 'Supabase no ha contestado', 'gente'),
  caja('m', 'Calles con más obras', '', p.calles.length ? el('div', 'tabla', el('table', '', el('thead', '', el('tr', '', el('th', '', 'Calle'), el('th', '', 'Es de'), el('th', '', 'Obras en pie'))), el('tbody', '', ...p.calles.map(c => el('tr', '', el('td', '', c.nombre), el('td', '', c.duena ? crew(c.duena) : 'nadie'), el('td', '', Object.entries(c.piezas).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${CREWS.find(x => x.id === k)?.siglas ?? k} ${n}`).join(' · ')))))))
   : vacio('Ninguna crew tiene obras en pie. La primera que termine una se queda la calle.')),
  caja('m', 'Lo último pintado', 'De quien ha jugado esta semana. De los graffitis, los más recientes de cada zona.', p.ultimas.length ? el('ul', 'filas', ...p.ultimas.map((u, i) => pieza(u, boton('Ver ficha', `ultima ${i}`, () => verFicha(u), 'mini')))) : vacio('Nadie ha pintado nada esta semana.'))];
}

function moderacion() {
 const p = datos.panel;
 if (!p) return [caja('', 'Moderación', '', vacio(fallos.panel ? 'No se ha podido leer el registro.' : 'Cargando…'))];
 const presos = calabozo();
 return [
  caja('', `Denuncias por revisar${p.denuncias.length ? ` (${p.denuncias.length}${p.denuncias.length === 30 ? ' o más' : ''})` : ''}`, 'Lo más urgente, arriba: primero lo oculto y después lo que han denunciado más personas. A la tercera persona deja de verse, aunque sigue contando en su calle. Con «Dejarla» se ve, y ya no se puede volver a denunciar.', p.denuncias.length ? el('ul', 'filas', ...p.denuncias.map(d => pieza(d,
   boton('Dejarla', `dejar ${claveDe(d)}`, () => restaurar(d), 'mini'), boton('Quitar', `quitar ${claveDe(d)}`, () => quitar(d, d), 'mini grave'), boton('Ver ficha', `denuncia ${claveDe(d)}`, () => verFicha(d), 'mini'), ...d.quienes.map(q => boton(`Avisó ${quienEs(q)}`, `avisa ${q.autor} ${claveDe(d)}`, () => verFicha(q), 'mini'))))) : vacio('No hay ninguna denuncia por revisar.')),
  caja('m', 'Vetos en vigor', 'No pueden entrar en la calle compartida', p.vetados.length ? el('ul', 'filas', ...p.vetados.map(v => el('li', '', el('div', 'que', el('b', '', quienEs(v)), el('div', 'suave', `hasta el ${fecha(v.hasta)}`)), boton('Ver ficha', `veto ${v.autor}`, () => verFicha(v), 'mini'), boton('Levantar', `levantar ${v.autor}`, () => levantar(v), 'mini')))) : vacio('Nadie está vetado.')),
  caja('m', 'En el calabozo', 'Lo pone el propio juego, a la tercera detención del día', presos.length ? el('ul', 'filas', ...presos.map(c => el('li', '', el('div', 'que', el('b', '', quienEs(c)), el('div', 'suave', `sale el ${fecha(c.castigado_hasta)}`)), boton('Ver ficha', `preso ${c.autor}`, () => verFicha(c), 'mini')))) : vacio('No hay nadie encerrado.')),
  caja('', 'Registro', 'Lo último que se ha hecho al moderar; se borra a los 90 días', p.registro.length ? el('div', 'tabla', el('table', 'tarjetas', el('thead', '', el('tr', '', ...['Cuándo', 'Qué', 'A quién', 'Motivo'].map(x => el('th', '', x)))), el('tbody', '', ...p.registro.map(r => el('tr', '', celda('Cuándo', fecha(r.cuando)), celda('Qué', r.que), celda('A quién', quienEs(r)), celda('Motivo', r.motivo || '—')))))) : vacio('Todavía no se ha moderado a nadie. Para expulsar, vetar o borrar algo, ve a «Gente».'))];
}

function medida(m) {
 const x = m.usado / m.tope, pista = el('div', 'pista', el('i')), texto = `${poner(m.usado, m.unidad)} de ${poner(m.tope, m.unidad)}`;
 pista.firstChild.style.width = `${Math.min(100, x * 100)}%`;
 pista.setAttribute('role', 'meter');
 for (const [k, v] of Object.entries({ label: m.nombre, valuemin: 0, valuemax: m.tope, valuenow: Math.min(m.usado, m.tope), valuetext: texto })) pista.setAttribute('aria-' + k, v);
 if (m.recorta) { const c = el('i', 'corte'); c.style.left = `${m.recorta.en * 100}%`; pista.append(c); }
 return el('div', `medida ${x >= 1 ? 'tope' : x >= CERCA ? 'cerca' : ''}`, el('div', '', el('b', '', m.nombre), el('span', '', x >= CERCA ? icono('aviso') : null, ` ${texto} · ${porciento(x)}`)), pista,
  m.recorta || m.nota ? el('p', 'suave', [m.recorta ? `${x >= m.recorta.en ? 'Pasado el' : 'Al'} ${m.recorta.en * 100} %, ${m.recorta.que}.` : '', m.nota ?? ''].filter(Boolean).join(' ')) : null);
}
function gastos() {
 const g = datos.gastos;
 if (!g) return [caja('', 'Gastos', '', vacio(fallos.gastos ? 'No se han podido leer los gastos.' : 'Cargando…'))];
 const c = g.cloudflare.ok, s = g.supabase.ok, quedan = Math.max(0, Math.round((g.reinicio - Date.now()) / 60_000)), sin = (p, quien) => vacio(p.falta ? `${quien}: falta poner ${p.falta}. Cómo se crea, en el README.` : p.error);
 return [
  caja('g', 'Hoy en Cloudflare', `Se reinicia en ${Math.floor(quedan / 60)} h ${quedan % 60} min. La raya marca dónde recorta el propio juego.`, ...(c ? c.diarias.map(medida) : [sin(g.cloudflare, 'Cloudflare')])),
  caja('p', 'En total', 'No se reinicia cada día. Con los planes gratuitos se pagan 0 €: al llegar a un tope, el servicio se corta.', ...(c ? [medida({ ...c.guardado, nombre: `Cloudflare: ${c.guardado.nombre.toLowerCase()}` })] : []), ...(s ? s.map(m => medida({ ...m, nombre: `Supabase: ${m.nombre.toLowerCase()}` })) : [sin(g.supabase, 'Supabase')])),
  ...(c?.aviso ? [caja('', 'Días anteriores', '', vacio(c.aviso))] : []),
  ...(c?.dias.length > 1 ? c.diarias.map(m => columnas({ clase: 'p', titulo: m.nombre, detalle: `Día con más: ${poner(Math.max(...m.dias), m.unidad)}, ${porciento(Math.max(...m.dias) / m.tope)} del tope`, dias: c.dias, series: [{ nombre: m.nombre, color: 'var(--s1)', valores: m.dias }], poner: n => poner(n, m.unidad) })) : [])];
}

const VISTAS = { resumen, gente, calle, moderacion, gastos };
function pintar() {
 if (!abierto) return;
 const activo = document.activeElement, foco = activo?.dataset?.clave, cursor = foco === 'buscar' ? activo.selectionStart : 0, abiertas = [...document.querySelectorAll('#todo details')].map(d => d.open), globos = { gente: datos.vivo?.conectados.length, moderacion: datos.panel?.denuncias.length };
 $('globo').hidden = true;
 $('menu').hidden = $('otra').hidden = false;
 $('menu').replaceChildren(...Object.entries(SECCIONES).map(([id, nombre]) => { const a = el('a', '', icono(id), nombre, globos[id] ? el('b', '', num(globos[id])) : null); a.href = `#${id}`; a.dataset.clave = `ir ${id}`; if (id === seccion) a.setAttribute('aria-current', 'page'); return a; }));
 $('rango').hidden = seccion !== 'resumen';
 $('rango').replaceChildren(...[7, 30, 90].map(d => { const b = boton(`${d} días`, `rango ${d}`, () => { rango = d; pintar(); }); b.setAttribute('aria-pressed', d === rango); return b; }));
 $('titulo').textContent = SECCIONES[seccion];
 document.title = `${SECCIONES[seccion]} · Panel de Paint & Run`;
 const cuando = Math.max(...Object.values(datos).map(x => x?.cuando ?? 0));
 $('estado').textContent = cuando ? `Actualizado a las ${hora(cuando)}` : 'Cargando…';
 $('todo').replaceChildren(el('div', 'rejilla', ...VISTAS[seccion]()));
 [...document.querySelectorAll('#todo details')].forEach((d, i) => { d.open = !!abiertas[i]; });
 botonCuenta();
 traerMuestras();
 if (!foco) return;
 const otra = [...document.querySelectorAll('[data-clave]')].find(b => b.dataset.clave === foco);
 otra?.focus({ preventScroll: true });
 if (foco === 'buscar') otra?.setSelectionRange(cursor, cursor);
}

// ——— lo que se hace ———

const BORRAR = 'Borrar también todo lo que ha pintado. No se puede recuperar.';
/** `todo`: la cuenta de la que se ofrece borrarlo todo. Lo que se ha contestado en el diálogo; null si no se sigue. */
function seguro({ que, aviso, si, plazo = false, todo = '' }) {
 const d = $('seguro');
 $('seguro-que').textContent = que;
 $('seguro-nota').textContent = aviso;
 $('seguro-si').textContent = si;
 $('seguro-plazo').hidden = !plazo;
 $('seguro-todo').hidden = !todo;
 $('borrar').checked = false;
 $('borrar-que').textContent = BORRAR;
 // contarlo lee bastante: solo si se marca
 $('borrar').onchange = async () => {
  $('borrar').onchange = null;
  $('borrar-que').textContent = `${BORRAR} Contando…`;
  const x = await pedir(`/moderacion?cuantas=${todo}`).catch(() => null);
  $('borrar-que').textContent = `${BORRAR} ${x ? `Ahora: ${varios(x.cuantas, 'pieza', 'piezas')}.` : 'No se ha podido contar cuánto es.'}`;
 };
 $('horas').value = '24';
 $('motivo').value = '';
 d.returnValue = '';
 d.showModal();
 return new Promise(r => d.addEventListener('close', () => r(d.returnValue === 'si' ? { motivo: $('motivo').value.trim(), ...(plazo && { horas: Number($('horas').value) }), ...(todo && { borrar: $('borrar').checked }) } : null), { once: true }));
}
/** Pregunta, lo hace y vuelve a mirar. Falso si no se ha hecho. */
async function hacer(pregunta, cuerpo, fallo) {
 const r = await seguro(pregunta);
 if (!r) return false;
 let mal = '';
 try { if (!await pedir('/moderacion', { ...cuerpo, ...r })) return false; } catch (e) { mal = `${fallo} (${e.message}).`; }
 await cargar('vivo', 'panel');
 if (mal) { $('estado').textContent = mal; if ($('grande').open) $('grande-nota').textContent = mal; else if ($('ficha').open) $('ficha-todo').prepend(vacio(mal)); }
 return !mal;
}
async function echar(c, accion) {
 const nombre = quienEs(c);
 const hecho = await hacer(accion === 'vetar'
  ? { que: `¿Vetar a ${nombre}?`, aviso: 'No puede entrar en la calle compartida hasta que pase el plazo; si está dentro, sale. Lo que ha pintado se queda, salvo que marques la casilla, y puede seguir jugando en local.', si: 'Vetar', plazo: true, todo: c.autor }
  : { que: `¿Expulsar a ${nombre}?`, aviso: 'Sale de la calle compartida, pero puede volver al recargar. Lo que ha pintado se queda, y puede seguir jugando en local.', si: 'Expulsar' }, { accion, autor: c.autor }, `No se ha podido ${accion} a ${nombre}`);
 if (hecho && $('ficha').open) await verFicha(c);
 return hecho;
}
/** Dice antes cuánto es. */
async function borrarTodo(c) {
 const nombre = quienEs(c);
 let n;
 try {
  const x = await pedir(`/moderacion?cuantas=${c.autor}`);
  if (!x) return;
  n = x.cuantas;
 } catch (e) { $('ficha-todo').prepend(vacio(`No se ha podido contar lo suyo (${e.message}).`)); return; }
 if (!n) { $('ficha-todo').prepend(vacio('No queda nada suyo en la calle.')); return; }
 if (await hacer({ que: `¿Borrar todo lo de ${nombre}?`, aviso: `${varios(n, 'pieza suya desaparece', 'piezas suyas desaparecen')} para todos, entre graffitis, pósters y pegatinas, y no se ${n === 1 ? 'puede' : 'pueden'} recuperar. Puede seguir pintando: para impedirlo, vétale.`, si: n === 1 ? 'Borrarla' : `Borrar las ${num(n)}` }, { accion: 'borrar', autor: c.autor }, 'No se ha podido borrar') && $('ficha').open) await verFicha(c);
}
/** Lo pintado y la cuenta. Hace falta su firma entera, que solo se sabe si Supabase ha dado su perfil. */
async function borrarCuenta(c) {
 const nombre = quienEs(c);
 if (await hacer({ que: `¿Borrar la cuenta de ${nombre}?`, aviso: 'Se borran su perfil, su cuaderno, su racha y todo lo que ha pintado, y si está dentro sale. No se puede recuperar. Solo si lo ha pedido o lo tienes claro: después puede volver a registrarse.', si: 'Borrar la cuenta' }, { accion: 'cuenta', autor: c.autor }, 'No se ha podido borrar la cuenta')) $('ficha').close();
}
const restaurar = d => hacer({ que: `¿Dejar ${ESTA[d.tipo]} de ${quienEs(d)}?`, aviso: `${d.oculta ? 'Vuelve a verse' : 'Se sigue viendo'} en la calle, y ya no se podrá denunciar otra vez.`, si: 'Dejarla' }, { accion: 'restaurar', autor: d.autor, de: d.de, cuadro: d.cuadro }, 'No se ha podido restaurar');
async function levantar(c) {
 if (await hacer({ que: `¿Levantar el veto a ${quienEs(c)}?`, aviso: 'Podrá volver a la calle compartida en cuanto recargue.', si: 'Levantar' }, { accion: 'levantar', autor: c.autor }, 'No se ha podido levantar') && $('ficha').open) await verFicha(c);
}
async function quitar(c, p) {
 const hecho = await hacer({ que: `¿Quitar ${ESTA[p.tipo]} de ${quienEs(c)}?`, aviso: 'Desaparece para todos y no se puede recuperar.', si: 'Quitar' }, { accion: 'quitar', autor: c.autor, de: p.de, cuadro: p.cuadro }, 'No se ha podido quitar');
 if (hecho && $('ficha').open) await verFicha(c);
 return hecho;
}
/** PNG o WebP: el servidor no guarda otra cosa. */
const imagen = base64 => { const i = el('img'); i.src = `data:image/${base64.startsWith('iVBOR') ? 'png' : 'webp'};base64,${base64}`; i.alt = ''; return i; };

/** Una pintada en grande, para decidir mirándola. Lo que no llegó con las demás se pide ahora. */
async function verGrande(p) {
 const obra = $('grande-obra'), esta = engrande = {}, clave = claveDe(p), vetado = datos.panel?.vetados.some(v => v.autor === p.autor.slice(0, 8));
 const cierra = f => async () => { if (await f() && engrande === esta) $('grande').close(); };
 $('grande-que').textContent = `${TIPOS[p.tipo]} de ${quienEs(p)}`;
 $('grande-nota').textContent = [p.calle ?? 'sin calle', p.cuando ? fecha(p.cuando) : 'fecha no disponible', p.sitio.ancho ? `${num(p.sitio.ancho, 1)} × ${num(p.sitio.alto, 1)} m` : ''].filter(Boolean).join(' · ');
 $('grande-acciones').replaceChildren(boton('Cerrar', 'g-cerrar', () => $('grande').close()), p.avisada ? boton('Dejarla', 'g-dejar', cierra(() => restaurar(p))) : '', vetado ? el('span', 'suave', 'Ya tiene un veto') : boton('Vetar al autor', 'g-vetar', cierra(() => echar(p, 'vetar')), 'grave'), boton('Quitar', 'g-quitar', cierra(() => quitar(p, p)), 'grave'));
 obra.replaceChildren('Cargando…');
 $('grande').showModal();
 let trazos = p.dibujo ?? dibujos.get(clave)?.trazos, foto = fotos.get(p.firma);
 try {
  if (p.tipo === 'trazo' ? !trazos : foto === undefined) {
   const x = await pedir(`/moderacion?${new URLSearchParams(p.tipo === 'trazo' ? { ver: clave } : { ver: '', firmas: p.firma })}`);
   if (!x) return;
   if (p.tipo === 'trazo') { trazos = x.dibujos[clave]; if (trazos) dibujos.set(clave, { huella: huella(p), trazos }); } else fotos.set(p.firma, foto = x.firmas[p.firma]);
  }
  if (engrande !== esta) return;
  if (p.tipo !== 'trazo') return obra.replaceChildren(foto ? imagen(foto) : 'La imagen ya no está.');
  if (!trazos) return obra.replaceChildren('Este graffiti ya no está.');
  const lienzo = el('canvas');
  pintarDibujo(lienzo, trazos, p.sitio, GRANDE);
  obra.replaceChildren(lienzo);
 } catch (e) { if (engrande === esta) obra.replaceChildren(`No se ha podido cargar: ${e.message}`); }
}

/** Todo lo de una cuenta, a un lado: su partida, lo que ha pintado y lo que se ha hecho con ella. */
async function verFicha(c) {
 const esta = mirado = {}, corto = c.autor.slice(0, 8), perfil = datos.panel?.cuentas?.find(x => x.autor.startsWith(corto)), vivo = datos.vivo?.conectados.find(x => x.autor === corto);
 const el_ = { ...c, autor: perfil?.autor ?? c.autor, apodo: c.apodo || perfil?.apodo };
 $('ficha-quien').textContent = quienEs(el_);
 const cabeza = [
  perfil ? el('p', 'suave', crew(perfil.crew), ` · racha ${num(perfil.racha ?? 0)} · récord ${num(perfil.record ?? 0)} · alta el ${dia(perfil.creado.slice(0, 10), { year: 'numeric' })}`) : null,
  el('p', 'suave', vivo ? `Dentro desde hace ${hace(Date.now() - vivo.desde)}${vivo.calle ? `, en ${vivo.calle}` : ''}.` : perfil?.visto ? `No está dentro. Última vez: ${perfil.visto === datos.panel.hoy ? 'hoy' : dia(perfil.visto)}.` : 'No está dentro.')];
 if (!$('ficha').open) { $('ficha-todo').replaceChildren(...cabeza.filter(Boolean), vacio('Cargando…')); $('ficha').showModal(); }
 let sale;
 try {
  const x = await pedir(`/moderacion?autor=${el_.autor}`);
  if (!x) return;
  for (const f in x.firmas) fotos.set(f, x.firmas[f]);
  const fila = p => {
   const { sitio } = p;
   const donde = [sitio.en, ...(sitio.tramo === undefined ? [] : [`pared ${sitio.tramo}, a ${num(sitio.s, 1)} m`]), `a ${num(sitio.y, 1)} m de alto`, ...(sitio.ancho ? [`${num(sitio.ancho, 1)} × ${num(sitio.alto, 1)} m`] : []), `cuadro ${p.cuadro}`].join(' · ');
   return el('li', '', muestra({ ...p, autor: el_.autor, apodo: el_.apodo }, p.dibujo, x.firmas[p.firma]),
    el('div', 'que', el('b', '', TIPOS[p.tipo]), ` · ${p.calle ?? 'sin calle'}${p.trazos ? ` · ${varios(p.trazos, 'trazo', 'trazos')}` : ''}`, el('div', 'suave', p.cuando ? fecha(p.cuando) : 'fecha no disponible'), el('div', 'suave', donde), oculta({ ...p, autor: el_.autor }) ? el('div', 'suave', 'Oculta por las denuncias') : null), boton('Quitar', `quitar ${p.de}`, () => quitar(el_, p), 'mini grave'));
  };
  const acciones = el('div', 'acciones', vivo ? boton('Expulsar', 'f-expulsar', () => echar(el_, 'expulsar'), 'grave') : null, x.vetado ? boton('Levantar el veto', 'f-levantar', () => levantar(el_)) : boton('Vetar', 'f-vetar', () => echar(el_, 'vetar'), 'grave'), x.pintadas.length ? boton('Borrar todo lo suyo', 'f-borrar', () => borrarTodo(el_), 'grave') : null, perfil ? boton('Borrar la cuenta', 'f-cuenta', () => borrarCuenta(el_), 'grave') : null);
  acciones.style.cssText = 'justify-content:flex-start;margin-top:14px';
  sale = [x.vetado ? el('p', '', el('span', 'sello', `Con veto hasta el ${fecha(x.vetado)}`)) : null, acciones, el('h3', '', 'Lo que ha pintado'), x.pintadas.length ? el('ul', 'filas', ...x.pintadas.map(fila)) : vacio('No se ha encontrado nada suyo.'),
   el('p', 'suave', 'Sus últimas 50 marcas. Los graffitis se buscan en los 12 cuadros con cambios más recientes en los que ha pintado.'),
   ...(x.historial.length ? [el('h3', '', 'Lo que se ha hecho con esta cuenta'), el('ul', 'filas', ...x.historial.map(h => el('li', '', el('div', 'que', h.que, el('div', 'suave', [fecha(h.cuando), h.motivo].filter(Boolean).join(' · '))))))] : [])];
 } catch (e) { sale = [vacio(`No se ha podido cargar: ${e.message}. Si nunca ha entrado en el online, no hay nada que enseñar.`)]; }
 if (mirado === esta) $('ficha-todo').replaceChildren(...[...cabeza, ...sale].filter(Boolean));
}

// ——— cuándo se mira ———

const parada = () => Date.now() - tocado > QUIETO_MS;
function latido() {
 if (document.hidden || !abierto) return;
 if (parada()) { $('estado').textContent = 'En pausa: hace rato que no tocas nada. Toca la página para seguir.'; return; }
 if (['ficha', 'seguro', 'grande'].some(id => $(id).open)) return;
 if (Date.now() - lento > LENTO_MS) todo(); else if (seccion === 'resumen' || seccion === 'gente') cargar('vivo');
}
function ir() {
 const a = location.hash.slice(1);
 seccion = Object.hasOwn(SECCIONES, a) ? a : 'resumen';
 pintar();
 scrollTo(0, 0);
}
for (const x of ['pointerdown', 'keydown']) addEventListener(x, () => { const estaba = parada(); tocado = Date.now(); if (estaba) latido(); }, true);
addEventListener('hashchange', () => { ir(); $('titulo').focus({ preventScroll: true }); });
addEventListener('scroll', () => { $('globo').hidden = true; }, { passive: true });
document.addEventListener('visibilitychange', latido);
$('otra').onclick = todo;
$('ficha-fuera').onclick = () => $('ficha').close();
$('grande').onclick = e => { if (e.target === $('grande')) $('grande').close(); };
$('grande').addEventListener('close', () => { engrande = null; $('grande-obra').replaceChildren(); });
$('ficha').onclick = e => { if (e.target === $('ficha')) $('ficha').close(); };
$('cuenta').onclick = async () => {
 if (cuenta.dentro) { cuenta.salir(); return fuera('Has salido.'); }
 location.href = await cuenta.irAGoogle(location.origin + location.pathname);
};
setInterval(latido, CADA_MS);
const vuelta = await cuenta?.volver(location.href);
if (vuelta) history.replaceState(null, '', vuelta.limpia);
ir();
if (vuelta?.fallo) fuera('No se ha podido entrar con Google. Prueba otra vez.'); else todo();
