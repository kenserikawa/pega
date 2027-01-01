// Los graffitis en el panel: el servidor da los trazos y aquí se pintan con el mismo pincel que en la calle (calle/pintarTrazo.ts).
import { continua, lienzoDe, pintarTrazo, pxDe } from '../calle/pintarTrazo.ts';
import { rociar } from '../calle/spray.ts';

/** Con la que se pide al servidor. */
export const claveDe = p => `${p.autor.slice(0, 8)}:${p.cuadro}:${p.de}`;

/** Lo que mide el lienzo de una zona para que su lado mayor no pase de `lado` píxeles, y su escala. Nunca más grande que en la calle. */
export function aEscala(sitio, lado) {
 const { width, height } = lienzoDe(sitio, 1), escala = Math.min(1, lado / Math.max(width, height));
 return { escala, width: Math.max(1, Math.round(width * escala)), height: Math.max(1, Math.round(height * escala)) };
}

export function pintarDibujo(lienzo, dibujo, sitio, lado) {
 const { escala, width, height } = aEscala(sitio, lado), c = lienzo.getContext('2d'), px = pxDe(sitio);
 Object.assign(lienzo, { width, height });
 dibujo.forEach((t, i) => pintarTrazo(c, t, lienzo, rociar(t, continua(dibujo[i - 1], t)), escala, px));
}

/** Uno muy trabajado tarda: se pinta cuando va a verse, y de uno en uno para no parar la página. */
const cola = [];
function siguiente() {
 cola.shift()?.();
 if (cola.length) setTimeout(siguiente);
}
const alVerse = new Map();
const mira = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(lista => {
 for (const { target, isIntersecting } of lista) {
  if (!isIntersecting) continue;
  mira.unobserve(target);
  if (cola.push(alVerse.get(target)) === 1) setTimeout(siguiente);
  alVerse.delete(target);
 }
}, { rootMargin: '200px' });

export function miniatura(dibujo, sitio, lado) {
 const lienzo = document.createElement('canvas');
 Object.assign(lienzo, { width: 1, height: 1 });
 alVerse.set(lienzo, () => pintarDibujo(lienzo, dibujo, sitio, lado));
 mira.observe(lienzo);
 return lienzo;
}
