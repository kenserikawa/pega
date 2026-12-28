// Vista aérea: hasta dónde se acerca la cámara y hacia dónde. El zoom va hacia el punto del suelo bajo el ratón
// o los dedos (ese punto se queda quieto en pantalla) y, al alejarse, la vista vuelve sola al centro del barrio.
import type { Punto } from '../../datos/lib/tipos.ts';
import { caja, dentro } from '../../datos/lib/plano.ts';
import type { Caja } from './grafico.ts';

export const DISTANCIA_MINIMA = 150; // m de la cámara al punto mirado, igual en móvil que en ordenador
export const ZOOM_MAXIMO = 1.1;      // relativo a la vista de todo el barrio: más lejos solo se vería la mesa
export const ZOOM_INICIAL = 0.9;     // al entrar, un poco más cerca que el barrio entero
/** Cuánto se puede apartar la vista del centro según se acerca: a partir de aquí (en proporción), por todo el barrio. */
const SOLTURA = 2.5;
/** De dónde mira la cámara respecto a lo mirado, con giro 0: desde el sur y por encima. */
const DESDE = [0, 0.82, 0.57] as const;
/** Lo que ocupa el barrio, como mucho, de media pantalla. */
const MARGEN = 0.94;

export type { Caja };
/** El barrio: el centro de la vista inicial y su contorno (la vista nunca mira fuera de él). */
export type Barrio = { centro: Punto; limite: Punto[] };
/** giro alrededor de `centro` (rad), zoom relativo a la vista inicial y `centro`, el punto del suelo que se mira. */
export type Aire = { giro: number; zoom: number; centro: Punto };

/** El zoom que deja la cámara a DISTANCIA_MINIMA, dada la distancia de la vista inicial (depende de la pantalla). */
export function zoomMinimo(distanciaInicial: number): number {
 return Math.min(1, DISTANCIA_MINIMA / distanciaInicial);
}

/** La posición de la cámara respecto a lo mirado, a `distancia` m y con el giro dado. */
export function desdeDonde(giro: number, distancia: number): [number, number, number] {
 const k = distancia / Math.hypot(...DESDE);
 return [Math.sin(giro) * DESDE[2] * k, DESDE[1] * k, Math.cos(giro) * DESDE[2] * k];
}

/** La distancia más corta a la que cabe todo el contorno mirando a `centro` con ese giro (fov vertical, en grados). */
export function distanciaParaCaber(contorno: Punto[], centro: Punto, giro: number, fov: number, aspecto: number): number {
 const ty = Math.tan((fov * Math.PI) / 360) * MARGEN, tx = ty * aspecto, l = Math.hypot(...DESDE), alto = DESDE[1] / l, llano = DESDE[2] / l;
 return contorno.reduce((d, [x, z]) => {
  const dx = x - centro[0], dz = z - centro[1];
  const derecha = dx * Math.cos(giro) - dz * Math.sin(giro), delante = -dx * Math.sin(giro) - dz * Math.cos(giro);
  return Math.max(d, Math.max(Math.abs(derecha) / tx, Math.abs(delante * alto) / ty) - delante * llano);
 }, 0);
}

/** El punto que hay que mirar para que el contorno quede centrado en la pantalla con el zoom de entrada: la perspectiva agranda lo de cerca. */
function centrar(contorno: Punto[], centro: Punto, giro: number, fov: number, aspecto: number): Punto {
 const l = Math.hypot(...DESDE), alto = DESDE[1] / l, llano = DESDE[2] / l, c = Math.cos(giro), s = Math.sin(giro);
 let [cx, cz] = centro;
 for (let i = 0; i < 20; i++) {
  const d = ZOOM_INICIAL * distanciaParaCaber(contorno, [cx, cz], giro, fov, aspecto);
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const [x, z] of contorno) {
   const derecha = (x - cx) * c - (z - cz) * s, delante = -(x - cx) * s - (z - cz) * c, hondo = d + delante * llano;
   x0 = Math.min(x0, derecha / hondo); x1 = Math.max(x1, derecha / hondo);
   y0 = Math.min(y0, (delante * alto) / hondo); y1 = Math.max(y1, (delante * alto) / hondo);
  }
  const mx = ((x0 + x1) / 2) * d, my = ((y0 + y1) / 2 / alto) * d;
  cx += mx * c - my * s; cz += -mx * s - my * c;
 }
 return [cx, cz];
}

/** El giro con el que el barrio llena más la pantalla, sin apartar el norte más de 60° de arriba, qué se mira y desde qué distancia cabe. */
export function encuadreInicial(contorno: Punto[], fov: number, aspecto: number): { giro: number; centro: Punto; distancia: number } {
 let mejor = { giro: 0, centro: [0, 0] as Punto, distancia: Infinity };
 for (let g = 0; g <= 60; g += 2) for (const giro of g ? [(g * Math.PI) / 180, (-g * Math.PI) / 180] : [0]) {
  const centro = centrar(contorno, centroDeCaja(caja(contorno, 0)), giro, fov, aspecto), distancia = distanciaParaCaber(contorno, centro, giro, fov, aspecto);
  if (distancia < mejor.distancia) mejor = { giro, centro, distancia };
 }
 return mejor;
}

export function centroDeCaja([[x0, z0], [x1, z1]]: Caja): Punto {
 return [(x0 + x1) / 2, (z0 + z1) / 2];
}

/**
 * Recorta `centro` al contorno del barrio encogido alrededor de su centro: a poco que se acerque se llega a cualquier
 * punto del barrio (y no fuera de él), desde la vista inicial (zoom 1) hacia fuera la vista queda centrada,
 * y en medio en proporción. Fuera del contorno encogido, al punto más cercano de su borde.
 */
export function limitarCentro(centro: Punto, zoom: number, zMin: number, b: Barrio): Punto {
 const s = zMin >= 1 ? 0 : Math.max(0, Math.min(1, (SOLTURA * (1 - zoom)) / (1 - zMin)));
 const [cx, cz] = b.centro;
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

/** Arrastra el mapa: el punto del suelo que estaba en `de` pasa a estar en `a` (hasta donde deja el borde del barrio). */
export function arrastrarMapa(a: Aire, de: Punto, hasta: Punto, b: Barrio, distanciaInicial: number): Aire {
 const centro: Punto = [a.centro[0] + de[0] - hasta[0], a.centro[1] + de[1] - hasta[1]];
 return { ...a, centro: limitarCentro(centro, a.zoom, zoomMinimo(distanciaInicial), b) };
}

/** ¿Se ha apartado la vista del centro del barrio (más de 1 m)? Entonces lo que se mira manda al bajar a la calle. */
export function vistaMovida(a: Aire, [cx, cz]: Punto): boolean {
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
