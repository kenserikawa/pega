// Desde dónde se ve al pintar con el extintor. No se va a la pared: se pinta desde donde se está, y la cámara depende del sitio que haya
// detrás. Con sitio, se aleja por detrás y por encima hasta ver al muñeco entero y toda la pieza que quepa; sin él, se pinta por sus ojos, que
// retroceden lo que deje el hueco: a él no se le ve, y pegado a la pared solo se verían unos centímetros.
// En los dos casos la cámara se queda quieta y, si la pieza no cabe, gira. Las cuentas van en metros de la pared: [a la derecha del centro
// de la pieza, sobre su acera, hacia fuera].
import type { Punto } from '../../datos/lib/tipos.ts';
import { AJUSTES } from './ajustes.ts';
import { medidas } from './graffiti.ts';
import { cabeCamara, cruzaValla, estorbo, type Mundo, vistaLibre } from './mundo.ts';
import { enMundo, type Medidas, type Sitio } from './pared.ts';

export type Modo = 'lejos' | 'ojos';
export type Pantalla = { aspecto: number; fov: number };
type Vec = [number, number, number];
/** Adónde mira: `u`, metros a la derecha del centro de la pieza, y `v`, a qué altura sobre la acera. */
export type Vista = { u: number; v: number };
/** El puesto (la cámara, a qué mira, y el muñeco donde está), a qué punto de la pieza da la vista y cuánto de ella se ve a la vez. */
export type PuestoChorro = { camara: Vec; mira: Vec; rumbo: number; pies: Punto; vista: Vista; cabe: Medidas };

const C = AJUSTES.extintor.camara, RAD = Math.PI / 180;
/** Los grados desde la perpendicular a la pared en que se prueba la cámara, primero a su derecha: la mano que pinta no queda detrás del cuerpo. */
const LADOS = [0, 1, -1, 2, -2, 3, -3].map(k => (k * C.deLado * RAD) / 3);
const PASO = 0.25, MARGEN = 0.22, HOMBROS = 0.35, ALTO = 1.9, CUADROS = 8;

/**
 * Con ese hueco detrás y esos metros hasta la pared, ¿desde dónde se ve? Se decide al empezar y dura hasta salir. Los dos juntos son el ancho libre de la
 * calle: en una estrecha es siempre por sus ojos, porque arrimarse a la pared deja más hueco detrás y, solo con eso, un paso cambiaría el modo.
 */
export const modoPara = (hueco: number, pared: number): Modo => (hueco >= C.hueco && hueco + pared >= C.calle ? 'lejos' : 'ojos');

/** Dónde cae `p` en la pantalla (de −1 a 1) con la cámara en `ojo`, girada `yaw` a la derecha y `pitch` hacia arriba; null si queda detrás. */
export function aLaPantalla(ojo: Vec, yaw: number, pitch: number, p: Vec, { aspecto, fov }: Pantalla): [number, number] | null {
 const x = p[0] - ojo[0], y = p[1] - ojo[1], z = p[2] - ojo[2], sy = Math.sin(yaw), cy = Math.cos(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch);
 const f = x * sy * cp + y * sp - z * cy * cp, t = Math.tan((fov * RAD) / 2);
 return f <= 0.05 ? null : [(x * cy + z * sy) / (f * t * aspecto), (-x * sy * sp + y * cp + z * cy * sp) / (f * t)];
}

type Caja = [number, number, number, number]; // izquierda, derecha, abajo y arriba
const cajaDe = (l: ([number, number] | null)[]): Caja => {
 const r: Caja = [Infinity, -Infinity, Infinity, -Infinity];
 for (const q of l) { const [x, y] = q ?? [9, 9]; r[0] = Math.min(r[0], x); r[1] = Math.max(r[1], x); r[2] = Math.min(r[2], y); r[3] = Math.max(r[3], y); }
 return r;
};
/** Lo que hay que correr el centro para que [a, b] quede centrado en [de, hasta] sin que se salga [m, n], que manda. */
const correr = (a: number, b: number, m: number, n: number, de: number, hasta: number) => {
 const min = n - hasta, max = m - de, x = (a + b - de - hasta) / 2;
 return min > max ? (min + max) / 2 : Math.max(min, Math.min(max, x));
};

/** Una pieza en la pared: lo que mide y la altura de su centro sobre la acera. */
type Pieza = Medidas & { v: number };
/** Cuánto de la pieza se ve desde ahí: la parte (de 0 a 1), descontando lo que tapa el cuerpo, y el trozo que entra en la pantalla. */
function loVisto(ojo: Vec, yaw: number, pitch: number, z: Pieza, cuerpo: Caja | null, p: Pantalla): { parte: number; vista: Vista; cabe: Medidas } {
 let n = 0, u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
 for (let i = 0; i <= CUADROS; i++) for (let j = 0; j <= CUADROS; j++) {
  const u = (i / CUADROS - 0.5) * z.ancho, v = z.v + (j / CUADROS - 0.5) * z.alto, q = aLaPantalla(ojo, yaw, pitch, [u, v, 0], p);
  if (!q || Math.abs(q[0]) > C.lados + 1e-6 || q[1] > C.arriba + 1e-6 || q[1] < -C.abajo - 1e-6) continue;
  u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v);
  if (!cuerpo || q[0] < cuerpo[0] || q[0] > cuerpo[1] || q[1] < cuerpo[2] || q[1] > cuerpo[3]) n++;
 }
 const nada = u0 > u1;
 return { parte: n / (CUADROS + 1) ** 2, vista: nada ? { u: 0, v: z.v } : { u: (u0 + u1) / 2, v: (v0 + v1) / 2 }, cabe: nada ? { ancho: 0.5, alto: 0.5 } : { ancho: Math.max(0.5, u1 - u0), alto: Math.max(0.5, v1 - v0) } };
}

/**
 * La cámara lejana para esa pieza y los `pies` del muñeco: de los sitios que caben (`cabe`: hasta cuántos metros por detrás de él, a ese ángulo) el que
 * enseña más pieza con él entero, y a igualdad el más cercano y de frente. `ve`: la parte de la pieza que no queda tras una esquina.
 */
export function encuadreLejos(z: Pieza, pies: Vec, p: Pantalla, cabe: (angulo: number) => number, ve: (camara: Vec) => number = () => 1): { camara: Vec; yaw: number; pitch: number; vista: Vista; cabe: Medidas; parte: number } {
 const [pu, pv, pw] = pies, esquinas: Vec[] = [-1, 1].flatMap(i => [-1, 1].map((j): Vec => [(i * z.ancho) / 2, z.v + (j * z.alto) / 2, 0]));
 const bulto = (medio: number, alto: number): Vec[] => [-medio, medio].flatMap(x => [0, alto].map((y): Vec => [pu + x, pv + y, pw]));
 const t2 = Math.tan((p.fov * RAD) / 2);
 let mejor: ReturnType<typeof encuadreLejos> | null = null, nota = -Infinity;
 for (const a of LADOS) {
  const hasta = cabe(a);
  for (let d = Math.min(hasta, C.hueco - 0.5); d <= hasta + 1e-9; d += PASO) {
   const camara: Vec = [pu + Math.sin(a) * d, pv + C.ojos + d * C.sube, pw + Math.cos(a) * d];
   let yaw = -a, pitch = 0;
   for (let k = 0; k < 8; k++) {
    const ver = (l: Vec[]) => cajaDe(l.map(q => aLaPantalla(camara, yaw, pitch, q, p))), el = ver(bulto(HOMBROS, ALTO)), todo = ver([...esquinas, ...bulto(HOMBROS, ALTO)]);
    yaw += Math.atan(correr(todo[0], todo[1], el[0], el[1], -C.lados, C.lados) * t2 * p.aspecto);
    pitch += Math.atan(correr(todo[2], todo[3], el[2], el[3], -C.abajo, C.arriba) * t2);
   }
   const el = cajaDe(bulto(HOMBROS, ALTO).map(q => aLaPantalla(camara, yaw, pitch, q, p)));
   const entero = el[0] >= -C.lados - 0.02 && el[1] <= C.lados + 0.02 && el[2] >= -C.abajo - 0.02 && el[3] <= C.arriba + 0.02;
   const visto = loVisto(camara, yaw, pitch, z, el, p), libre = ve(camara), parte = visto.parte * libre;
   const n = parte - (entero ? 0 : 0.5) - (1 - libre) - 0.012 * d - 0.05 * Math.abs(a);
   if (n > nota + 1e-6) { nota = n; mejor = { camara, yaw, pitch, ...visto, parte }; }
  }
 }
 return mejor!;
}

/** De metros de la pared al mundo y al revés. */
function ejes(sitio: Sitio) {
 const { centro: c, normal: n } = enMundo(sitio.tramo, sitio.s, sitio.y, 0), pie = c[1] - sitio.y;
 return {
  fuera: ([u, v, w]: Vec): Vec => [c[0] + n[1] * u + n[0] * w, pie + v, c[2] - n[0] * u + n[1] * w],
  dentro: (p: Punto, y: number): Vec => [(p[0] - c[0]) * n[1] - (p[1] - c[2]) * n[0], y - pie, (p[0] - c[0]) * n[0] + (p[1] - c[2]) * n[1]],
  rumbo: Math.atan2(-n[0], -n[1]),
 };
}

/** Hasta cuántos metros por detrás de `pies` cabe la cámara, `tope` como mucho, a `angulo` de la perpendicular a la pared y subiendo `sube` por metro. `limpio`: sin acabar dentro de un árbol, un coche o un banco. */
function hastaDonde(m: Mundo, e: ReturnType<typeof ejes>, pies: Vec, angulo: number, tope = C.aleja, sube = C.sube, limpio = false): number {
 const [u, v, w] = pies, de = e.fuera(pies), en = (d: number) => e.fuera([u + Math.sin(angulo) * d, v + C.ojos + d * sube, w + Math.cos(angulo) * d]);
 let bien = 0;
 for (let d = 0.1; d <= tope + 1e-9; d += 0.1) {
  const q = en(d), suelo = m.terreno.cota(q[0], q[2]);
  if (!cabeCamara(m, [q[0], q[2]], q[1], MARGEN) || q[1] < suelo + 0.4 || cruzaValla(m, [de[0], de[2]], [q[0], q[2]])) break;
  if (!limpio || !estorbo(m, [q[0], q[2]], MARGEN)) bien = d;
 }
 return bien;
}
/** El hueco libre detrás de quien pinta, en metros hacia fuera de la pared, y los que lo separan de ella. */
export function huecoDetras(m: Mundo, sitio: Sitio, pies: Punto, y = m.terreno.cota(...pies)): [hueco: number, pared: number] {
 const e = ejes(sitio), l = e.dentro(pies, y);
 return [Math.max(...LADOS.map(a => hastaDonde(m, e, l, a) * Math.cos(a))), l[2]];
}
/** Los metros que hay de `p` a la pared. */
export const aLaPared = ({ tramo: { a, normal: n } }: Sitio, p: Punto): number => (p[0] - a[0]) * n[0] + (p[1] - a[1]) * n[1];
/** La parte de la pieza (por columnas) que se ve desde `c` sin una esquina en medio. */
export function sinEsquinas(m: Mundo, sitio: Sitio, c: Vec): number {
 const e = ejes(sitio), { ancho } = medidas(sitio), l = [-0.49, -0.25, 0, 0.25, 0.49].map(k => e.fuera([k * ancho, sitio.y, 0.05]));
 return l.filter(q => { const d = Math.hypot(q[0] - c[0], q[2] - c[2]); return vistaLibre(m, [c[0], c[2]], [q[0], q[2]], d) === d; }).length / l.length;
}

/** Dónde se pone la cámara. `y`: la altura de sus pies; `impacto`, a qué altura sobre la acera daba el chorro: ahí se empieza mirando si la pieza no cabe. */
export function puestoDelChorro(m: Mundo, sitio: Sitio, pies: Punto, y: number, modo: Modo, p: Pantalla, impacto: number): PuestoChorro {
 const e = ejes(sitio), l = e.dentro(pies, y), z: Pieza = { ...medidas(sitio), v: sitio.y }, quien = { rumbo: e.rumbo, pies: [pies[0], pies[1]] as Punto };
 if (modo === 'ojos') {
  // Hasta `pared` metros de ella, sin que una esquina tape lo que sus ojos sí ven.
  const en = (d: number) => e.fuera([l[0], l[1] + C.ojos, l[2] + d]);
  let d = hastaDonde(m, e, l, 0, Math.max(0, C.pared - l[2]), 0, true);
  for (const suyo = sinEsquinas(m, sitio, en(0)); d > 0 && sinEsquinas(m, sitio, en(d)) < suyo; ) d = Math.max(0, d - 0.2);
  const w = l[2] + d, t = Math.tan((p.fov * RAD) / 2), cabe = { ancho: Math.min(z.ancho, 2 * w * t * p.aspecto * C.lados), alto: Math.min(z.alto, 2 * w * t * C.abajo) };
  const vista = moverVista({ u: l[0], v: impacto }, sitio, cabe, 0, 0);
  return { ...quien, camara: en(d), mira: e.fuera([vista.u, vista.v, 0]), vista, cabe };
 }
 const r = encuadreLejos(z, l, p, a => hastaDonde(m, e, l, a), c => sinEsquinas(m, sitio, e.fuera(c))), k = r.camara[2] / (Math.cos(r.yaw) * Math.cos(r.pitch));
 const mira: Vec = [r.camara[0] + Math.sin(r.yaw) * Math.cos(r.pitch) * k, r.camara[1] + Math.sin(r.pitch) * k, 0];
 return { ...quien, camara: e.fuera(r.camara), mira: e.fuera(mira), vista: r.vista, cabe: r.cabe };
}

/** La vista tras moverla, sin salirse de la pieza: si cabe entera, no se mueve. */
export function moverVista({ u, v }: Vista, sitio: Sitio, cabe: Medidas, dx: number, dy: number): Vista {
 const { ancho, alto } = medidas(sitio), a = Math.max(0, (ancho - cabe.ancho) / 2), b = Math.max(0, (alto - cabe.alto) / 2);
 return { u: Math.max(-a, Math.min(a, u + dx)), v: Math.max(sitio.y - b, Math.min(sitio.y + b, v + dy)) };
}
/** El puesto para mirar a `a`, desde el `base` que miraba a `desde`: la cámara no se mueve, gira. */
export function llevarVista<P extends { mira: Vec }>(sitio: Sitio, base: P, desde: Vista, a: Vista): P {
 const n = sitio.tramo.normal, u = a.u - desde.u, [x, y, z] = base.mira;
 return { ...base, mira: [x + n[1] * u, y + a.v - desde.v, z - n[0] * u] };
}

/** Un punto a mano en la dirección de `a`: el brazo apunta hacia lo que pinta, que está a metros, sin estirarse para llegar. Con la pared a `pared` metros lo encoge, para que quepa el tubo. */
export function apuntando(pies: Vec, a: Vec, pared = Infinity, normal: Punto = [0, 0]): Vec {
 const r = Math.atan2(a[0] - pies[0], a[2] - pies[2]), hombro: Vec = [pies[0] - Math.cos(r) * 0.165, pies[1] + 1.38, pies[2] + Math.sin(r) * 0.165];
 const v = a.map((x, i) => x - hombro[i]), l = Math.hypot(...v) || 1, va = -(v[0] * normal[0] + v[2] * normal[1]) / l;
 const largo = va > 1e-3 ? Math.max(0.16, Math.min(C.brazo, (pared - 0.3) / va)) : C.brazo;
 return hombro.map((x, i) => x + (v[i] / l) * largo) as Vec;
}
