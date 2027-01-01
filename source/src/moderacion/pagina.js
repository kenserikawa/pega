// La página de moderación: quién está en la calle compartida, lo que ha pintado, y echar, vetar o quitar. Todo lo da y lo hace el servidor
// (servidor/src/moderacion.ts), y solo para su dueño, que entra con la misma cuenta de Google que en el juego. Con la demostración
// (servidor/herramientas/moderacion-demo.ts) contesta este ordenador, sin cuenta.
import { claveLocal } from '../calle/guardado.ts';
import { CREWS } from '../comun/crews.ts';
import { SUPABASE_CLAVE, SUPABASE_URL } from '../cuenta/config.ts';
import { Cuenta } from '../cuenta/sesion.ts';

const LOCAL = document.documentElement.hasAttribute('data-local');
const DATOS = LOCAL ? '/moderacion' : (process.env.SERVIDOR ?? '').replace(/^ws/, 'http').replace(/\/[^/]*$/, '/moderacion');
/** Cada mirada puede despertar el objeto de la zona: ni con la pestaña oculta ni si hace rato que no se toca nada. */
const CADA_MS = 20_000, QUIETO_MS = 600_000, TECLEO_MS = 500;
const GESTOS = { pie: 'a pie', agachado: 'agachado', aire: 'en el aire', trepa: 'trepando', pinta: 'pintando', pega: 'pegando', bici: 'en bici', suelo: 'en el suelo', banana: 'en patinete', pina: 'en patinete', escalera: 'en una escalera', colgado: 'colgado' };
const TIPOS = { poster: 'Póster', pegatina: 'Pegatina', trazo: 'Graffiti' };

const $ = id => document.getElementById(id);
const el = (tipo, clase = '', ...dentro) => { const e = document.createElement(tipo); if (clase) e.className = clase; e.append(...dentro); return e; };
const boton = (texto, clave, f, clase = '') => { const b = el('button', clase, texto); b.type = 'button'; b.dataset.clave = clave; b.onclick = f; return b; };
const nota = texto => el('p', 'nota', texto);
const hora = t => new Date(t).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
const fecha = t => new Date(t).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const hace = ms => { const m = Math.max(0, Math.floor(ms / 60_000)); return m < 1 ? 'menos de 1 min' : m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`; };
const crew = id => CREWS.find(c => c.id === id)?.siglas ?? '—';
const num = (x, d = 1) => x.toLocaleString('es-ES', { maximumFractionDigits: d });

/** La del juego, que está en la carpeta de encima: si allí se ha entrado, aquí también. */
const cuenta = LOCAL ? null : new Cuenta({
 url: SUPABASE_URL, clave: SUPABASE_CLAVE, almacen: localStorage, temporal: sessionStorage, nombre: claveLocal(new URL('..', location.href).pathname, 'sesion'),
 traer: (url, init) => fetch(url, init), ahora: () => Date.now(), azar: b => crypto.getRandomValues(b), resumir: t => crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)),
});

let datos = null, tocado = Date.now(), cargando = false, tecleo = 0, busqueda = 0;
/** De quién se están viendo las pintadas. */
let mirado = null;

/** Lo que contesta el servidor; null si no es para esta cuenta, y entonces ya se ha dicho. Lanza con lo que haya que enseñar. */
async function pedir(q = '', cuerpo) {
 const token = cuenta && await cuenta.token();
 if (cuenta && !token) { fuera('Esta página es privada.'); return null; }
 // sin «content-type»: así el navegador solo pide permiso por el token
 const r = await fetch(DATOS + q, { method: cuerpo ? 'POST' : 'GET', headers: token ? { authorization: `Bearer ${token}` } : {}, ...(cuerpo && { body: JSON.stringify(cuerpo) }) });
 if (r.status === 401 || r.status === 403) { fuera('Esta cuenta no puede moderar.'); return null; }
 const texto = await r.text();
 let x = null;
 try { x = JSON.parse(texto); } catch { /* un error, en texto */ }
 if (!r.ok) throw new Error(x?.error ?? texto);
 return x;
}

function botones(si) {
 $('otra').hidden = $('panel').hidden = !si;
 if (!cuenta) return;
 $('cuenta').hidden = false;
 $('cuenta').textContent = cuenta.dentro ? 'Salir' : 'Entrar con Google';
}
/** Sin permiso no se queda nada a la vista. */
function fuera(texto) {
 datos = mirado = null;
 if ($('seguro').open) $('seguro').close('');
 for (const id of ['lista', 'perfiles', 'suyas']) $(id).replaceChildren();
 $('estado').textContent = texto;
 botones(false);
}

function pintarLista() {
 if (!datos) return;
 const foco = document.activeElement?.dataset?.clave, busca = $('buscar').value.trim().toLowerCase();
 const filas = datos.conectados.filter(c => c.apodo.toLowerCase().includes(busca)).sort((a, b) => a.desde - b.desde);
 const celda = (que, ...x) => { const t = el('td', '', el('div', '', ...x)); t.dataset.que = que; return t; };
 const tabla = filas.map(c => el('tr', '',
  celda('Apodo', el('b', '', c.apodo || c.autor)), celda('Crew', crew(c.crew)), celda('Conectado', hace(datos.cuando - c.desde)),
  celda('Calle', c.calle ?? (c.cuadros[0] ? `cuadro ${c.cuadros[0]}` : '—')), celda('Qué hace', GESTOS[c.gesto] ?? '—', ...(c.huye ? [el('div', 'huye', 'huye de la policía')] : [])),
  celda('Racha', c.racha === null ? '—' : num(c.racha)), celda('Pestañas', String(c.conexiones)),
  celda('', el('div', 'acciones', boton('Ver pintadas', 'ver ' + c.autor, () => verPintadas(c)), boton('Expulsar', 'expulsar ' + c.autor, () => echar(c, 'expulsar'), 'grave'), boton('Vetar', 'vetar ' + c.autor, () => echar(c, 'vetar'), 'grave')))));
 const cabeza = el('tr', '', ...['Apodo', 'Crew', 'Conectado', 'Calle', 'Qué hace', 'Racha', 'Pestañas', ''].map(x => el('th', '', x)));
 $('lista').replaceChildren(...(filas.length ? [el('div', 'caja', el('table', '', el('thead', '', cabeza), el('tbody', '', ...tabla)))] : [nota(busca ? 'Nadie conectado con ese apodo.' : 'No hay nadie en la calle compartida.')]),
  ...(filas.some(c => !c.calle) ? [el('p', 'suave', 'De quien no tiene a nadie cerca solo se sabe el cuadro de 200 m: el juego deja de contar por dónde va.')] : []),
  ...(datos.conectados.length > datos.limite ? [el('p', 'suave', `Solo se sabe qué hacen los ${datos.limite} primeros en entrar.`)] : []));
 if (foco) [...document.querySelectorAll('[data-clave]')].find(b => b.dataset.clave === foco)?.focus();
 const n = datos.conectados.length;
 $('estado').textContent = `${n === 1 ? '1 persona conectada' : `${n} personas conectadas`} a las ${hora(datos.cuando)}.`;
}

async function cargar() {
 if (cargando) return;
 cargando = $('otra').disabled = true;
 try {
  const x = await pedir();
  if (!x) return;
  datos = x;
  botones(true);
  pintarLista();
 } catch (e) {
  botones(!!datos || !cuenta || cuenta.dentro);
  $('estado').textContent = `No se ha podido actualizar (${e.message}).${datos ? ` Lo que se ve es de las ${hora(datos.cuando)}.` : ''}`;
 } finally { cargando = $('otra').disabled = false; }
}

/** Quien no está conectado, en los perfiles. Solo al teclear, y cuando ya no queda nadie en la tabla. */
function buscar() {
 clearTimeout(tecleo);
 const esta = ++busqueda, apodo = $('buscar').value.trim();
 $('perfiles').replaceChildren();
 pintarLista();
 if (!datos || apodo.length < 3 || datos.conectados.some(c => c.apodo.toLowerCase().includes(apodo.toLowerCase()))) return;
 if (!/^\w+$/.test(apodo)) { $('perfiles').replaceChildren(nota('Un apodo solo lleva letras sin tilde, números y _.')); return; }
 tecleo = setTimeout(async () => {
  let sale;
  try {
   const x = await pedir('?apodo=' + encodeURIComponent(apodo));
   if (!x) return;
   const ficha = p => el('li', '', el('div', 'que', el('b', '', p.apodo), ' · no está conectado', el('div', 'suave',
    [`Crew ${crew(p.crew)}`, `racha ${num(p.racha ?? 0)}`, `récord ${num(p.record ?? 0)}`, Date.parse(p.castigado_hasta) > Date.now() ? `en el calabozo hasta el ${fecha(p.castigado_hasta)}` : 'sin calabozo', `alta el ${fecha(p.creado)}`].join(' · '))),
    el('div', 'acciones', boton('Ver pintadas', 'ver ' + p.autor, () => verPintadas(p)), boton('Vetar', 'vetar ' + p.autor, () => echar(p, 'vetar'), 'grave')));
   sale = x.perfiles.length ? [el('ul', 'pintadas caja', ...x.perfiles.map(ficha))] : [nota('Tampoco hay ningún perfil con ese apodo. Si debería haberlo, comprueba que tu cuenta está en «administradores» (README, «Moderación»).')];
  } catch (e) { sale = [nota(`No se ha podido buscar (${e.message}).`)]; }
  if (esta === busqueda) $('perfiles').replaceChildren(...sale);
 }, TECLEO_MS);
}

/** Lo que se ha contestado en el diálogo; null si no se sigue. */
function seguro({ que, aviso, si, plazo = false }) {
 const d = $('seguro');
 $('seguro-que').textContent = que;
 $('seguro-nota').textContent = aviso;
 $('seguro-si').textContent = si;
 $('seguro-plazo').hidden = !plazo;
 $('horas').value = '24';
 $('motivo').value = '';
 d.returnValue = '';
 d.showModal();
 return new Promise(r => d.addEventListener('close', () => r(d.returnValue === 'si' ? { motivo: $('motivo').value.trim(), ...(plazo && { horas: Number($('horas').value) }) } : null), { once: true }));
}

async function echar(c, accion) {
 const r = await seguro(accion === 'vetar'
  ? { que: `¿Vetar a ${c.apodo}?`, aviso: 'No puede entrar en la calle compartida hasta que pase el plazo; si está dentro, sale. Lo que ha pintado se queda, y puede seguir jugando en local.', si: 'Vetar', plazo: true }
  : { que: `¿Expulsar a ${c.apodo}?`, aviso: 'Sale de la calle compartida, pero puede volver al recargar. Lo que ha pintado se queda, y puede seguir jugando en local.', si: 'Expulsar' });
 if (!r) return;
 try { if (!await pedir('', { accion, autor: c.autor, ...r })) return; } catch (e) { $('estado').textContent = `No se ha podido ${accion} a ${c.apodo} (${e.message}).`; return; }
 await cargar();
 if (accion === 'vetar' || mirado === c.autor) await verPintadas(c); // ahí se ve el veto
}

async function levantar(c) {
 const r = await seguro({ que: `¿Levantar el veto a ${c.apodo}?`, aviso: 'Podrá volver a la calle compartida en cuanto recargue.', si: 'Levantar' });
 if (!r) return;
 try { if (!await pedir('', { accion: 'levantar', autor: c.autor, ...r })) return; } catch (e) { $('estado').textContent = `No se ha podido levantar (${e.message}).`; }
 await verPintadas(c);
}

/** PNG o WebP: el servidor no guarda otra cosa. */
const imagen = base64 => { const i = el('img', 'muestra'); i.src = `data:image/${base64.startsWith('iVBOR') ? 'png' : 'webp'};base64,${base64}`; i.alt = ''; return i; };

async function verPintadas(c) {
 mirado = c.autor;
 const caja = $('suyas'), titulo = el('h2', '', `Pintadas de ${c.apodo}`);
 caja.replaceChildren(titulo, el('p', 'suave', 'Cargando…'));
 caja.focus({ preventScroll: true });
 caja.scrollIntoView({ block: 'nearest' });
 let sale;
 try {
  const x = await pedir('?autor=' + c.autor);
  if (!x) return;
  const fila = p => {
   const { sitio } = p, color = el('div', 'muestra sin', 'sin imagen');
   if (p.color) { color.style.background = p.color; color.textContent = ''; }
   const donde = [sitio.en, ...(sitio.tramo === undefined ? [] : [`pared ${sitio.tramo}, a ${num(sitio.s)} m`]), `a ${num(sitio.y)} m de alto`, ...(sitio.ancho ? [`${num(sitio.ancho)} × ${num(sitio.alto)} m`] : []), `cuadro ${p.cuadro}`].join(' · ');
   return el('li', '', p.firma ? (x.firmas[p.firma] ? imagen(x.firmas[p.firma]) : el('div', 'muestra sin', 'imagen no disponible')) : color,
    el('div', 'que', el('b', '', TIPOS[p.tipo]), ` · ${p.calle ?? 'sin calle'}`, ...(p.trazos ? [` · ${p.trazos === 1 ? '1 trazo' : `${p.trazos} trazos`}`] : []), el('div', 'suave', p.cuando ? fecha(p.cuando) : 'fecha no disponible'), el('div', 'suave', donde)),
    boton('Quitar', `quitar ${p.de}`, () => quitar(c, p), 'grave'));
  };
  sale = [
   ...(x.vetado ? [el('div', 'nota acciones', el('span', 'que', `Con veto hasta el ${fecha(x.vetado)}.`), boton('Levantar el veto', 'levantar ' + c.autor, () => levantar(c)))] : []),
   x.pintadas.length ? el('ul', 'pintadas caja', ...x.pintadas.map(fila)) : nota('No se ha encontrado nada suyo.'),
   el('p', 'suave', 'Sus últimas 50 marcas. Los graffitis se buscan en los 12 cuadros con cambios más recientes en los que ha pintado.'),
   ...(x.historial.length ? [el('h2', '', 'Lo que se ha hecho con esta cuenta'), el('ul', '', ...x.historial.map(h => el('li', '', `${fecha(h.cuando)}: ${h.que}${h.motivo ? ` (${h.motivo})` : ''}`)))] : []),
  ];
 } catch (e) { sale = [nota(`No se han podido cargar (${e.message}).`)]; }
 if (mirado === c.autor) caja.replaceChildren(titulo, ...sale);
}

async function quitar(c, p) {
 const r = await seguro({ que: `¿Quitar ${p.tipo === 'pegatina' ? 'esta pegatina' : p.tipo === 'poster' ? 'este póster' : 'este graffiti'} de ${c.apodo}?`, aviso: 'Desaparece para todos y no se puede recuperar.', si: 'Quitar' });
 if (!r) return;
 try { if (!await pedir('', { accion: 'quitar', autor: c.autor, de: p.de, cuadro: p.cuadro, ...r })) return; } catch (e) { $('estado').textContent = `No se ha podido quitar (${e.message}).`; }
 await verPintadas(c);
}

const parada = () => Date.now() - tocado > QUIETO_MS;
for (const x of ['pointerdown', 'keydown']) addEventListener(x, () => { const estaba = parada(); tocado = Date.now(); if (estaba && datos) cargar(); }, true);
$('otra').onclick = cargar;
$('buscar').oninput = buscar;
$('cuenta').onclick = async () => {
 if (cuenta.dentro) { cuenta.salir(); return fuera('Has salido.'); }
 location.href = await cuenta.irAGoogle(location.origin + location.pathname);
};
setInterval(() => {
 if (document.hidden || !datos) return;
 if (parada()) $('estado').textContent = `En pausa: hace rato que no tocas nada. Lo que se ve es de las ${hora(datos.cuando)}.`; else cargar();
}, CADA_MS);
document.addEventListener('visibilitychange', () => { if (!document.hidden && datos && !parada()) cargar(); });
const vuelta = await cuenta?.volver(location.href);
if (vuelta) history.replaceState(null, '', vuelta.limpia);
if (vuelta?.fallo) fuera('No se ha podido entrar con Google. Prueba otra vez.'); else cargar();
