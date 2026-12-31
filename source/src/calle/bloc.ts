// El cuaderno en primera persona: sus medidas, desde dónde se mira para que quepa, cómo se dobla una hoja al pasarla y cómo se ajusta a ella
// lo que se dibuja en pantalla. Sin Three.js ni navegador. En el plano de la hoja: `d`, hacia la derecha, y `a`, hacia arriba del papel, desde su centro (m).

/** El papel y, dentro, donde se dibuja (4:3, como la pared): lo que deja a la izquierda, para la espiral, y arriba. */
export const PAPEL_M = { ancho: 0.42, alto: 0.33, izquierda: 0.045, arriba: 0.022, dibujo: [0.36, 0.27] } as const;
export type Punto2 = readonly [number, number];
/** Cuatro esquinas: arriba a la izquierda, arriba a la derecha, abajo a la derecha y abajo a la izquierda. */
export type Cuatro = readonly [Punto2, Punto2, Punto2, Punto2];
/** Dónde cae en la pantalla (px) lo que se dibuja y el papel entero. */
export type VistaHoja = { dibujo: Cuatro; papel: Cuatro };

const { ancho: W, alto: H, izquierda: IZ, arriba: AR, dibujo: [DW, DH] } = PAPEL_M;
const caja = (d: number, a: number, w: number, h: number): Cuatro => [[d, a], [d + w, a], [d + w, a - h], [d, a - h]];
export const ESQUINAS = { papel: caja(-W / 2, H / 2, W, H), dibujo: caja(-W / 2 + IZ, H / 2 - AR, DW, DH) };

/** Lo que la pantalla deja libre para el cuaderno (px): alrededor van los colores, las herramientas y cerrar. Tumbado en el móvil, las herramientas van a la izquierda. */
export function hueco(w: number, h: number): { x: number; y: number; w: number; h: number } {
 const [iz, de, ar, ab] = h <= 480 ? [150, 112, 8, 36] : w < 700 ? [-12, 62, 70, 200] : [84, 120, 40, 104];
 return { x: iz, y: ar, w: Math.max(80, w - iz - de), h: Math.max(80, h - ar - ab) };
}

/** Lo que se echa atrás la mirada respecto a la vertical del papel (rad): lo justo para que se vea que es un cuaderno. */
export const LADEO = 0.24;
/** Con espiral, tapa y algo de aire. */
const OCUPA = [0.47, 0.375] as const;
/** Desde dónde mirarlo: a qué distancia y cuánto se corre la cámara a la derecha y hacia arriba para que caiga en su hueco (m). `fov`: el vertical (rad). */
export function ojos(w: number, h: number, fov: number): { distancia: number; d: number; a: number } {
 const u = hueco(w, h), px = Math.min(u.w / OCUPA[0], u.h / OCUPA[1]);
 return { distancia: h / (2 * Math.tan(fov / 2) * px), d: (w / 2 - (u.x + u.w / 2)) / px, a: (u.y + u.h / 2 - h / 2) / px };
}

const suave = (t: number) => { const u = Math.max(0, Math.min(1, t)); return u * u * (3 - 2 * u); };
/**
 * Una hoja pasándose: `t`, de 0 (en su sitio) a 1 (detrás del taco, tras dar la vuelta por la espiral). Manda la esquina de abajo a la derecha, de donde
 * se tira, y el resto la sigue; el papel ni se estira ni se encoge. Devuelve, por filas de abajo arriba, `d`, lo que se separa del taco y `a` de cada punto.
 */
export function doblarHoja(t: number, columnas: number, filas: number): Float32Array {
 const r = new Float32Array((columnas + 1) * (filas + 1) * 3), paso = W / columnas, TARDA = 0.5;
 let n = 0;
 for (let f = 0; f <= filas; f++) {
  const v = f / filas;
  let d = -W / 2, y = 0;
  for (let c = 0; c <= columnas; c++) {
   r[n++] = d; r[n++] = y - 0.026 * suave((t - 0.6) / 0.4); r[n++] = (v - 0.5) * H;
   const va = 0.72 * ((c + 0.5) / columnas) + 0.28 * (1 - v), giro = 2 * Math.PI * suave(t * (1 + TARDA) - TARDA * (1 - va));
   d += Math.cos(giro) * paso; y += Math.sin(giro) * paso;
  }
 }
 return r;
}
/** Lo que se levanta la esquina de abajo a la derecha de la hoja de encima, para que se vea que se puede pasar (m). */
export function esquina(d: number, a: number): number {
 const q = (W / 2 - d + (a + H / 2)) / 0.065;
 return q >= 1 ? 0 : 0.034 * (1 - q) ** 2;
}

/** La transformación que lleva el rectángulo de `w` × `h` a esas cuatro esquinas: [a, b, c, d, e, f, g, h, 1], por filas. */
export function encajar(w: number, h: number, [p0, p1, p2, p3]: Cuatro): number[] {
 const sx = p0[0] - p1[0] + p2[0] - p3[0], sy = p0[1] - p1[1] + p2[1] - p3[1], x1 = p1[0] - p2[0], x2 = p3[0] - p2[0], y1 = p1[1] - p2[1], y2 = p3[1] - p2[1];
 const det = x1 * y2 - x2 * y1, g = (sx * y2 - x2 * sy) / det, i = (x1 * sy - sx * y1) / det;
 return [(p1[0] - p0[0] + g * p1[0]) / w, (p3[0] - p0[0] + i * p3[0]) / h, p0[0], (p1[1] - p0[1] + g * p1[1]) / w, (p3[1] - p0[1] + i * p3[1]) / h, p0[1], g / w, i / h, 1];
}
export const aCss = ([a, b, c, d, e, f, g, h, i]: number[]): string => `matrix3d(${[a, d, 0, g, b, e, 0, h, 0, 0, 1, 0, c, f, 0, i].map(v => +v.toFixed(9)).join(',')})`;
/** Del punto de la pantalla al del rectángulo: la vuelta de `encajar`. */
export function desencajar(m: number[], x: number, y: number): [number, number] {
 const [a, b, c, d, e, f, g, h] = m, A = a - g * x, B = b - h * x, C = x - c, D = d - g * y, E = e - h * y, F = y - f, det = A * E - B * D;
 return [(C * E - B * F) / det, (A * F - C * D) / det];
}
