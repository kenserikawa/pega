// La página de gastos. En la web, los números los da el servidor (servidor/src/metricas.ts), y solo a su dueño: se entra con la misma
// cuenta de Google que en el juego. Con «npm run gastos» los da este ordenador, sin cuenta.
import { claveLocal } from '../calle/guardado.ts';
import { SUPABASE_CLAVE, SUPABASE_URL } from '../cuenta/config.ts';
import { Cuenta } from '../cuenta/sesion.ts';

const LOCAL = document.documentElement.hasAttribute('data-local');
const DATOS = (process.env.SERVIDOR ?? '').replace(/^ws/, 'http').replace(/\/[^/]*$/, '/metricas');
const $ = id => document.getElementById(id), globo = $('globo');
const el = (tipo, clase = '', ...dentro) => { const e = document.createElement(tipo); if (clase) e.className = clase; e.append(...dentro); return e; };
const num = (n, d = 0) => n.toLocaleString('es-ES', { maximumFractionDigits: d, useGrouping: 'always' });
const poner = (n, unidad) => unidad === 'bytes' ? (n >= 1e9 ? `${num(n / 1e9, 2)} GB` : `${num(n / 1e6, 1)} MB`) : unidad === 'gbs' ? `${num(n, n < 10 ? 1 : 0)} GB-s` : num(n);
const porciento = x => x > 0 && x < 0.001 ? 'menos del 0,1 %' : `${num(x * 100, x < 0.1 ? 1 : 0)} %`;
const dia = d => new Date(d + 'T00:00Z').toLocaleDateString('es-ES', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const nota = texto => el('div', 'nota', texto);

function medida(m) {
 const x = m.usado / m.tope, corta = m.recorta && x >= m.recorta.en;
 const estado = x >= 1 ? '⛔ Tope alcanzado' : x >= 0.8 ? '⚠ Cerca del tope' : '';
 const pista = el('div', 'pista', el('div', 'lleno'));
 pista.firstChild.style.width = `${Math.min(100, x * 100)}%`;
 pista.setAttribute('role', 'meter');
 for (const [k, v] of Object.entries({ label: m.nombre, valuemin: 0, valuemax: m.tope, valuenow: Math.min(m.usado, m.tope), valuetext: `${poner(m.usado, m.unidad)} de ${poner(m.tope, m.unidad)}` })) pista.setAttribute('aria-' + k, v);
 if (m.recorta) { const c = el('div', 'corte'); c.style.left = `${m.recorta.en * 100}%`; pista.append(c); }
 const caja = el('div', `medida ${x >= 1 ? 'grave' : x >= 0.8 ? 'aviso' : ''}`,
  el('div', 'fila', el('b', '', m.nombre), el('span', 'cifra', `${poner(m.usado, m.unidad)} de ${poner(m.tope, m.unidad)} · ${porciento(x)}`)), pista);
 if (estado) caja.append(el('p', '', estado));
 if (m.recorta) caja.append(el('p', 'suave', `${corta ? 'Pasado el' : 'Al'} ${m.recorta.en * 100} %, ${m.recorta.que}.`));
 if (m.nota) caja.append(el('p', 'suave', m.nota));
 return caja;
}

function grafica(m, dias) {
 const max = Math.max(...m.dias), barras = el('div', 'barras');
 m.dias.forEach((n, i) => {
  const b = el('i'), texto = `${dia(dias[i])}: ${poner(n, m.unidad)} (${porciento(n / m.tope)})`;
  b.style.setProperty('--alto', max ? `${n / max * 100}%` : '0');
  b.tabIndex = 0; b.setAttribute('role', 'img'); b.setAttribute('aria-label', texto);
  b.onpointerenter = b.onfocus = () => { const r = b.getBoundingClientRect(); globo.textContent = texto; globo.hidden = false; globo.style.top = `${r.top}px`; const a = globo.offsetWidth / 2 + 4; globo.style.left = `${Math.max(a, Math.min(innerWidth - a, r.left + r.width / 2))}px`; };
  b.onpointerleave = b.onblur = () => { globo.hidden = true; };
  barras.append(b);
 });
 return el('div', 'caja grafica', el('b', '', m.nombre), el('div', 'suave', max ? `Día con más gasto: ${poner(max, m.unidad)}, ${porciento(max / m.tope)} del tope` : 'Sin gasto'), barras,
  el('div', 'fila suave', el('span', '', dia(dias[0])), el('span', '', 'hoy')));
}

function tabla(c) {
 const cabeza = el('tr', '', el('th', '', 'Día'), ...c.diarias.map(m => el('th', '', m.nombre)));
 const filas = c.dias.map((d, i) => el('tr', '', el('td', '', dia(d)), ...c.diarias.map(m => el('td', '', poner(m.dias[i], m.unidad))))).reverse();
 return el('details', '', el('summary', '', 'Ver los días en una tabla'), el('div', 'tabla', el('table', '', el('thead', '', cabeza), el('tbody', '', ...filas))));
}

const titulo = (texto, detalle = '') => el('h2', '', texto, el('small', '', detalle));
const sin = (p, x, quien) => nota(p.falta ? `${quien}: falta poner ${p.falta}${x.fichero ? ` en ${x.fichero}` : ''}. Cómo se crean, en el README («Gastos del online»).` : p.error);

function pintar(x) {
 const todo = el('div'), c = x.cloudflare.ok, s = x.supabase.ok;
 const quedan = Math.max(0, Math.round((x.reinicio - Date.now()) / 60_000));
 if (x.demo) todo.append(nota('Demostración: todas las cifras son inventadas.'));
 todo.append(titulo('Hoy en Cloudflare', `se reinicia en ${Math.floor(quedan / 60)} h ${quedan % 60} min`));
 if (c) todo.append(el('div', 'caja', ...c.diarias.map(medida))); else todo.append(sin(x.cloudflare, x, 'Cloudflare'));
 todo.append(titulo('En total', 'no se reinicia cada día'));
 const total = [...(c ? [{ ...c.guardado, nombre: 'Cloudflare: ' + c.guardado.nombre.toLowerCase() }] : []), ...(s ? s.map(m => ({ ...m, nombre: 'Supabase: ' + m.nombre.toLowerCase() })) : [])];
 if (total.length) todo.append(el('div', 'caja', ...total.map(medida)));
 if (!s) todo.append(sin(x.supabase, x, 'Supabase'));
 if (s) todo.append(el('p', 'suave', 'El tráfico de Supabase (5 GB al mes) no sale aquí: se mira en su panel, en «Usage».'));
 if (c?.aviso) todo.append(nota(c.aviso));
 if (c?.dias.length > 1) todo.append(titulo(`Últimos ${c.dias.length} días`, 'cada gráfica tiene su propia escala'), el('div', 'graficas', ...c.diarias.map(m => grafica(m, c.dias))), tabla(c));
 $('todo').replaceChildren(todo);
 $('estado').textContent = `Con los planes gratuitos se pagan 0 €: al llegar a un tope, el servicio se corta. Consultado a las ${new Date(x.cuando).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}; Cloudflare va unos minutos por detrás.`;
}

/** La del juego, que está en la carpeta de encima: si allí se ha entrado, aquí también. */
const cuenta = LOCAL ? null : new Cuenta({
 url: SUPABASE_URL, clave: SUPABASE_CLAVE, almacen: localStorage, temporal: sessionStorage, nombre: claveLocal(new URL('..', location.href).pathname, 'sesion'),
 traer: (url, init) => fetch(url, init), ahora: () => Date.now(), azar: b => crypto.getRandomValues(b), resumir: t => crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)),
});

function botones(si) {
 $('otra').hidden = !si;
 if (!cuenta) return;
 $('cuenta').hidden = false;
 $('cuenta').textContent = cuenta.dentro ? 'Salir' : 'Entrar con Google';
}
function fuera(texto) { $('todo').replaceChildren(); $('estado').textContent = texto; botones(false); }

async function cargar() {
 $('otra').disabled = true;
 try {
  const token = cuenta && await cuenta.token();
  if (cuenta && !token) return fuera('Esta página es privada.');
  const r = await fetch(LOCAL ? '/datos' : DATOS, token ? { headers: { authorization: `Bearer ${token}` } } : {});
  if (cuenta && (r.status === 401 || r.status === 403)) return fuera('Esta cuenta no puede ver los gastos.');
  if (!r.ok) throw new Error(await r.text());
  pintar(await r.json());
  botones(true);
 } catch (e) {
  botones(true);
  $('estado').textContent = `No se ha podido actualizar (${e.message}).${LOCAL ? ' ¿Sigue en marcha «npm run gastos»?' : ''}`;
 } finally { $('otra').disabled = false; }
}
$('otra').onclick = cargar;
$('cuenta').onclick = async () => {
 if (cuenta.dentro) { cuenta.salir(); return fuera('Has salido.'); }
 location.href = await cuenta.irAGoogle(location.origin + location.pathname);
};
setInterval(() => { if (!document.hidden && (!cuenta || cuenta.dentro)) cargar(); }, 300_000);
const vuelta = await cuenta?.volver(location.href);
if (vuelta) history.replaceState(null, '', vuelta.limpia);
if (vuelta?.fallo) fuera('No se ha podido entrar con Google. Prueba otra vez.'); else cargar();
