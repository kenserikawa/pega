// Vista aérea: hasta dónde se acerca la cámara y hacia dónde. El zoom va hacia el punto del suelo bajo el ratón
// o los dedos (ese punto se queda quieto en pantalla) y, al alejarse, la vista vuelve sola al centro del barrio.
import type { Punto } from '../../datos/lib/tipos.ts';
import { dentro } from '../../datos/lib/plano.ts';
import type { Caja } from './grafico.ts';

export const DISTANCIA_MINIMA = 150; // m de la cámara al punto mirado, igual en móvil que en ordenador
export const ZOOM_MAXIMO = 1.6;      // relativo a la vista inicial de todo el barrio

export type { Caja };
/** El barrio: su caja (de ella sale el centro de la vista inicial) y su contorno (la vista nunca mira fuera de él). */
export type Barrio = { caja: Caja; limite: Punto[] };
/** giro alrededor de `centro` (rad), zoom relativo a la vista inicial y `centro`, el punto del suelo que se mira. */
export type Aire = { giro: number; zoom: number; centro: Punto };

/** El zoom que deja la cámara a DISTANCIA_MINIMA, dada la distancia de la vista inicial (depende de la pantalla). */
export function zoomMinimo(distanciaInicial: number): number {
 return Math.min(1, DISTANCIA_MINIMA / distanciaInicial);
}

export function centroDeCaja([[x0, z0], [x1, z1]]: Caja): Punto {
 return [(x0 + x1) / 2, (z0 + z1) / 2];
}

/**
 * Recorta `centro` al contorno del barrio encogido alrededor del centro de su caja: acercado del todo se llega a cualquier
 * punto del barrio (y no a los huecos de su caja), desde la vista inicial (zoom 1) hacia fuera la vista queda centrada,
 * y en medio en proporción. Fuera del contorno encogido, al punto más cercano de su borde.
 */
export function limitarCentro(centro: Punto, zoom: number, zMin: number, b: Barrio): Punto {
 const s = zMin >= 1 ? 0 : Math.max(0, Math.min(1, (1 - zoom) / (1 - zMin)));
 const [cx, cz] = centroDeCaja(b.caja);
 if (s === 0) return [cx, cz];
 const poligono = b.limite.map(([x, z]): Punto => [cx + (x - cx) * s, cz + (z - cz) * s]);
 return dentro(centro, poligono) ? [centro[0], centro[1]] : masCercanoDelBorde(centro, poligono);
}

function masCercanoDelBorde(p: Punto, poligono: Punto[]): Punto {
 let mejor: Punto = poligono[0], dMejor = Infinity;
 for (let i = 0; i < poligono.length; i++) {
  const a = poligono[i], b = poligono[(i + 1) % poligono.length];
  const vx = b[0] - a[0], vz = b[1] - a[1], l2 = vx * vx + vz * vz;
  const t = l2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * vx + (p[1] - a[1]) * vz) / l2)) : 0;
  const q: Punto = [a[0] + vx * t, a[1] + vz * t], d = Math.hypot(q[0] - p[0], q[1] - p[1]);
  if (d < dMejor) { mejor = q; dMejor = d; }
 }
 return mejor;
}

/** Acerca (factor < 1) o aleja (factor > 1) hacia `punto` del suelo; sin punto (el puntero apunta al cielo), hacia `centro`. */
export function acercarHacia(a: Aire, factor: number, punto: Punto | null, b: Barrio, distanciaInicial: number): Aire {
 const zMin = zoomMinimo(distanciaInicial);
 const zoom = Math.max(zMin, Math.min(ZOOM_MAXIMO, a.zoom * factor));
 const k = zoom / a.zoom;
 const centro: Punto = punto ? [punto[0] + (a.centro[0] - punto[0]) * k, punto[1] + (a.centro[1] - punto[1]) * k] : [a.centro[0], a.centro[1]];
 return { giro: a.giro, zoom, centro: limitarCentro(centro, zoom, zMin, b) };
}

/** ¿Se ha apartado la vista del centro del barrio (más de 1 m)? Entonces lo que se mira manda al bajar a la calle. */
export function vistaMovida(a: Aire, c: Caja): boolean {
 const [cx, cz] = centroDeCaja(c);
 return Math.hypot(a.centro[0] - cx, a.centro[1] - cz) > 1;
}

/** El cruce más cercano al punto (null si no hay ninguno). */
export function cruceMasCercano<T extends { p: Punto }>(cruces: T[], p: Punto): T | null {
 let mejor: T | null = null, dMejor = Infinity;
 for (const k of cruces) {
  const d = Math.hypot(k.p[0] - p[0], k.p[1] - p[1]);
  if (d < dMejor) { mejor = k; dMejor = d; }
 }
 return mejor;
}

/**
 * Al bajar con la vista movida: ¿volver a la última posición a pie de calle en vez de ir a `alternativa`?
 * Sí si está igual o más cerca de lo mirado. Tras subir sin tocar nada, lo mirado es justo donde estabas.
 */
export function volverAUltima(centro: Punto, ultima: Punto | null, alternativa: Punto | null): boolean {
 if (!ultima) return false;
 if (!alternativa) return true;
 return Math.hypot(ultima[0] - centro[0], ultima[1] - centro[1]) <= Math.hypot(alternativa[0] - centro[0], alternativa[1] - centro[1]);
}

/**
 * Al cambiar la forma de la pantalla (girar el móvil) cambia la vista inicial, `distanciaAntes` → `distanciaAhora`.
 * Con la vista acercada se conserva la distancia de la cámara (sin pasar de la vista inicial); sin acercar, se sigue
 * viendo todo el barrio. Después, los límites de siempre.
 */
export function reencuadrar(a: Aire, distanciaAntes: number, distanciaAhora: number, b: Barrio): Aire {
 const zoom = a.zoom >= 1 ? a.zoom : Math.min(1, (a.zoom * distanciaAntes) / distanciaAhora);
 return acercarHacia({ ...a, zoom }, 1, null, b, distanciaAhora);
}
