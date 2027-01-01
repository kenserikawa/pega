// Las gráficas del panel, en HTML: columnas por día, calor por día de la semana y hora, y barras. Cada una lleva su tabla, y se recorre con
// el ratón, con el dedo o con las flechas.
export const el = (tipo, clase = '', ...dentro) => { const e = document.createElement(tipo); if (clase) e.className = clase; e.append(...dentro.filter(x => x !== null && x !== undefined && x !== false)); return e; };
export const icono = nombre => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), u = document.createElementNS('http://www.w3.org/2000/svg', 'use'); s.setAttribute('class', 'i'); s.setAttribute('aria-hidden', 'true'); u.setAttribute('href', `#i-${nombre}`); s.append(u); return s; };
export const num = (x, d = 0) => x.toLocaleString('es-ES', { maximumFractionDigits: d, useGrouping: 'always' });
export const dia = (d, mas = {}) => new Date(d + 'T12:00Z').toLocaleDateString('es-ES', { day: 'numeric', month: 'short', timeZone: 'UTC', ...mas });
export const tiempo = m => (m < 60 ? `${num(m)} min` : m < 600 && Math.round(m) % 60 ? `${Math.floor(m / 60)} h ${Math.round(m) % 60} min` : `${num(m / 60)} h`);
export const masDias = (d, n) => new Date(Date.parse(d + 'T12:00Z') + n * 86_400_000).toISOString().slice(0, 10);

/** Un tope redondo para el eje, con una mitad que también lo sea. */
export function redondo(max) {
 if (max <= 2) return 2;
 const base = 10 ** Math.floor(Math.log10(max));
 return [1, 1.2, 1.6, 2, 3, 4, 5, 6, 8, 10].map(x => Math.round(x * base)).find(x => x >= max && x % 2 === 0) ?? 10 * base;
}

const globo = () => document.getElementById('globo');
function decir(e, texto) {
 const g = globo(), r = e.getBoundingClientRect();
 g.textContent = texto;
 g.hidden = false;
 const medio = g.offsetWidth / 2 + 6;
 g.style.left = `${Math.max(medio, Math.min(innerWidth - medio, r.left + r.width / 2))}px`;
 g.style.top = `${Math.max(g.offsetHeight + 12, r.top)}px`;
}
/** Una sola parada del tabulador; dentro, las flechas. `salto`: cuántos pasa la flecha de arriba o abajo. */
function recorrer(caja, piezas, textos, salto = 0) {
 let va = -1;
 const callar = () => { piezas[va]?.classList.remove('vivo'); va = -1; globo().hidden = true; };
 const ir = i => { if (!piezas[i]) return; piezas[va]?.classList.remove('vivo'); va = i; piezas[i].classList.add('vivo'); decir(piezas[i], textos[i]); caja.setAttribute('aria-valuetext', textos[i]); };
 caja.tabIndex = 0;
 caja.setAttribute('role', 'slider');
 caja.setAttribute('aria-valuemin', 1); caja.setAttribute('aria-valuemax', piezas.length); caja.setAttribute('aria-valuenow', piezas.length); caja.setAttribute('aria-valuetext', textos.at(-1) ?? '');
 piezas.forEach((p, i) => { p.onpointerenter = p.onpointerdown = () => ir(i); });
 caja.onpointerleave = caja.onblur = callar;
 caja.onfocus = () => { if (caja.matches(':focus-visible')) ir(piezas.length - 1); };
 caja.onkeydown = e => {
  const paso = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -salto, ArrowDown: salto }[e.key];
  if (e.key === 'Escape') return callar();
  if (!paso) return;
  e.preventDefault();
  ir(Math.max(0, Math.min(piezas.length - 1, (va < 0 ? piezas.length - 1 : va) + paso)));
  caja.setAttribute('aria-valuenow', va + 1);
 };
}

const tabla = (cabeza, filas) => el('details', '', el('summary', '', 'Ver como tabla'), el('div', 'tabla', el('table', '',
 el('thead', '', el('tr', '', ...cabeza.map((x, i) => el('th', i ? 'n' : '', x)))), el('tbody', '', ...filas.map(f => el('tr', '', ...f.map((x, i) => el('td', i ? 'n' : '', x))))))));
export const caja = (clase, titulo, detalle, ...dentro) => el('section', `caja ${clase}`, el('header', '', el('h2', '', titulo), detalle ? el('p', 'suave', detalle) : null), ...dentro);
const leyenda = series => el('div', 'leyenda', ...series.map(s => { const i = el('i'); i.style.background = s.color; return el('span', '', i, s.nombre); }));

/** Una columna por día, apiladas si hay varias series. `dias`: todos los que se enseñan; los de antes de `desde` no se contaban. */
export function columnas({ clase = 'm', titulo, detalle, dias, desde = dias[0], series, poner = num, tope }) {
 const suma = i => series.reduce((n, s) => n + s.valores[i], 0), max = tope ?? redondo(Math.max(0, ...dias.map((_, i) => suma(i))));
 const faltan = dias.filter(d => d < desde).length, plano = el('div', 'columnas'), piezas = [], textos = [];
 dias.forEach((d, i) => {
  const c = el('div', 'col');
  for (const s of series) if (s.valores[i]) { const b = el('i'); b.style.cssText = `height:calc(${s.valores[i] / max * 100}% - 1px);background:${s.color}`; c.append(b); }
  plano.append(c);
  if (d < desde) return;
  piezas.push(c);
  textos.push([dia(d, { weekday: 'short' }), ...(series.length > 1 ? [...series.map(s => `${s.nombre}: ${poner(s.valores[i])}`), `Total: ${poner(suma(i))}`] : [poner(suma(i))])].join('\n'));
 });
 if (faltan) { const a = el('div', 'antes', faltan / dias.length > 0.3 ? `Se empezó a contar el ${dia(desde)}` : ''); a.style.width = `${faltan / dias.length * 100}%`; plano.append(a); }
 plano.setAttribute('aria-label', `${titulo}, por día`);
 recorrer(plano, piezas, textos);
 const eje = el('div', 'marcas', el('span', '', poner(max)), el('span', '', poner(max / 2)), el('span', '', '0'));
 eje.setAttribute('aria-hidden', 'true');
 const contados = dias.map((d, i) => [d, i]).filter(([d]) => d >= desde).reverse();
 return caja(clase, titulo, detalle, series.length > 1 ? leyenda(series) : null, el('div', 'plano', eje, plano, el('div', 'fechas', el('span', '', dia(dias[0])), el('span', '', 'hoy'))),
  tabla(['Día', ...series.map(s => s.nombre)], contados.map(([d, i]) => [dia(d, { weekday: 'short' }), ...series.map(s => poner(s.valores[i]))])));
}

const SEMANA = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
/** La media de minutos jugados en cada hora de cada día de la semana. `dias`: [día, sus 24 horas]. */
export function calor({ clase = 'm', titulo, detalle, dias }) {
 const veces = Array(7).fill(0), media = SEMANA.map(() => Array(24).fill(0));
 for (const [d, minutos] of dias) { const s = (new Date(d + 'T12:00Z').getUTCDay() + 6) % 7; veces[s]++; minutos.forEach((m, h) => { media[s][h] += m; }); }
 media.forEach((m, s) => m.forEach((x, h) => { m[h] = veces[s] ? x / veces[s] : 0; }));
 const max = Math.max(...media.flat()), rejilla = el('div', 'calor'), piezas = [], textos = [];
 media.forEach((m, s) => {
  rejilla.append(el('span', '', SEMANA[s].slice(0, 3)));
  m.forEach((x, h) => {
   const c = el('i');
   c.style.background = `var(--c${x ? Math.min(5, Math.ceil(x / max * 5)) : 0})`;
   rejilla.append(c);
   piezas.push(c);
   textos.push(`${SEMANA[s]}, de ${h} a ${h + 1} h\n${!veces[s] ? 'sin datos todavía' : x ? `${x < 1 ? 'menos de 1 min' : tiempo(x)} de media` : 'nadie'}`);
  });
 });
 rejilla.append(el('span'), ...[0, 3, 6, 9, 12, 15, 18, 21].map(h => el('span', 'h', `${h} h`)));
 rejilla.setAttribute('aria-label', titulo);
 recorrer(rejilla, piezas, textos, 24);
 const cuadros = [0, 1, 2, 3, 4, 5].map(n => { const i = el('i'); i.style.background = `var(--c${n})`; return i; });
 return caja(clase, titulo, detalle, rejilla, el('div', 'escala', el('span', '', 'nadie'), ...cuadros, el('span', '', max ? tiempo(Math.max(1, max)) : '')),
  tabla(['Hora', ...SEMANA.map(s => s.slice(0, 3))], Array.from({ length: 24 }, (_, h) => [`${h} h`, ...media.map(m => num(m[h], 1))])));
}

/** Una barra por fila, de un solo color: se comparan por el largo. */
export function barras(filas) {
 const max = Math.max(1, ...filas.map(f => f.n));
 return el('div', '', ...filas.map(f => { const b = el('i'); b.style.width = `${f.n / max * 100}%`; if (!f.n) b.style.visibility = 'hidden'; return el('div', 'barra', f.nombre, el('div', '', b), el('span', 'n', num(f.n))); }));
}
