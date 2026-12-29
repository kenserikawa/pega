// El metro: las estaciones y sus bocas, cuál se tiene a mano y dónde se aparece al llegar. Cuentas puras, sin escena.
// El sitio y el giro son los de las escaleras de OpenStreetMap (29-12-2026; su punto es el pie de la escalera, y la boca va hacia
// donde sube). San Bernardo, Bilbao y Santo Domingo caen fuera del límite del barrio y van en la primera acera ancha de dentro, a 43,
// 28 y 19 m; la segunda de Noviciado, en la de enfrente: en la suya no cabe. De Ventura Rodríguez no consta el giro: va a lo largo de la acera.
import type { Punto } from '../../datos/lib/tipos.ts';
import type { DatosVida } from '../../datos/lib/vida.ts';
import { dentro } from '../../datos/lib/plano.ts';
import { estorbo, libre, type Mundo, type Obstaculo, recintoEn, sobreCalzada, vistaLibre } from './mundo.ts';

/** Una boca: su centro, hacia dónde se sale (radianes; 0 es +z), y lo que ocupa. En sus medidas, +z es la salida. */
export type Boca = { p: Punto; rumbo: number; ancho: number; largo: number };
/** `bocas`: a la primera se llega; desde cualquiera se sale. */
export type Estacion = { id: string; nombre: string; bocas: readonly Boca[] };

const boca = (x: number, z: number, grados: number, ancho = 3.2, largo = 6): Boca => ({ p: [x, z], rumbo: (grados * Math.PI) / 180, ancho, largo });

export const ESTACIONES: readonly Estacion[] = [
 { id: 'arguelles', nombre: 'Argüelles', bocas: [boca(-633.5, -567.1, 27)] },
 { id: 'ventura', nombre: 'Ventura Rodríguez', bocas: [boca(-436.3, -207.8, 29)] },
 { id: 'espana', nombre: 'Plaza de España', bocas: [boca(-198.4, 180.8, 123), boca(-217.9, 179.9, -129), boca(-184.5, 216.2, 50)] },
 { id: 'noviciado', nombre: 'Noviciado', bocas: [boca(79.8, -21.6, 166), boca(87.9, 113.9, -4, 2.6, 5)] },
 { id: 'sanbernardo', nombre: 'San Bernardo', bocas: [boca(181.2, -468.5, 102)] },
 { id: 'bilbao', nombre: 'Bilbao', bocas: [boca(515.8, -371.7, -67)] },
 { id: 'tribunal', nombre: 'Tribunal', bocas: [boca(618.3, -36.8, -163)] },
 { id: 'granvia', nombre: 'Gran Vía', bocas: [boca(546.1, 575.9, 85)] },
 { id: 'callao', nombre: 'Callao', bocas: [boca(192.7, 535.1, -134)] },
 { id: 'santodomingo', nombre: 'Santo Domingo', bocas: [boca(54.5, 424.4, 50)] },
];

export const BOCAS: readonly Boca[] = ESTACIONES.flatMap(e => e.bocas);

/** De las medidas de una boca al barrio. */
export function enBoca({ p, rumbo }: Boca, [x, z]: Punto): Punto {
 const s = Math.sin(rumbo), c = Math.cos(rumbo);
 return [p[0] + x * c + z * s, p[1] - x * s + z * c];
}

/** Las bocas se dibujan aparte (bocas.ts): el fichero del barrio solo sabe su punto, y cuenta también los ascensores. */
export const sinBocas = (d: DatosVida): DatosVida => ({ ...d, metros: [] });

/** Lo que ocupa el escalón de la entrada, a ras de acera: por ahí sí se pisa. */
export const REBORDE = 0.9;

const MURO = { r: 0.36, cada: 0.4 }; // m: los círculos con los que se choca, por todo el borde

/** Lo que frena a cualquiera: el murete y la entrada de la escalera, por el borde, y lo de dentro, para que nadie aparezca ahí. */
export function obstaculosBocas(): Obstaculo[] {
 return BOCAS.flatMap(b => {
  const { r, cada } = MURO, x = b.ancho / 2 - r, z0 = -b.largo / 2 + r, z1 = b.largo / 2 - REBORDE - r, nx = Math.ceil((2 * x) / cada), nz = Math.ceil((z1 - z0) / cada), o: Obstaculo[] = [];
  for (let i = 0; i <= nx; i++) for (const z of [z0, z1]) o.push({ p: enBoca(b, [-x + (2 * x * i) / nx, z]), r });
  for (let i = 1; i < nz; i++) for (const l of [-x, x]) o.push({ p: enBoca(b, [l, z0 + ((z1 - z0) * i) / nz]), r });
  const R = b.ancho / 2 - 0.3, n = Math.ceil((z1 - z0) / 0.8);
  for (let i = 0; i <= n; i++) o.push({ p: enBoca(b, [0, z0 + R - r + ((z1 - z0 - 2 * (R - r)) * i) / n]), r: R });
  return o;
 });
}

const lejos = (a: Punto, b: Punto) => Math.hypot(a[0] - b[0], a[1] - b[1]);

export const CERCA = 3; // m hasta la entrada para poder bajar

/** La estación de la boca que se tiene a mano: por delante, no por detrás de la barandilla. */
export function estacionCerca(p: Punto): Estacion | null {
 let r: Estacion | null = null, d = CERCA;
 for (const e of ESTACIONES) for (const b of e.bocas) {
  const f = enBoca(b, [0, b.largo / 2]), l = lejos(p, f), delante = (p[0] - f[0]) * Math.sin(b.rumbo) + (p[1] - f[1]) * Math.cos(b.rumbo);
  if (l <= d && delante > -REBORDE) { d = l; r = e; }
 }
 return r;
}

const SALE = [2.8, 2.2, 1.6, 1]; // m delante de la entrada: lo más que se pueda, para que la cámara de detrás pase el arco y no se quede con la placa delante

/** Dónde se aparece: como quien acaba de subir por esa boca. */
export function llegadaA(m: Mundo, b: Boca): { p: Punto; rumbo: number } {
 const en = (d: number) => enBoca(b, [0, b.largo / 2 + d]), cabe = (p: Punto) => libre(m, p) && !estorbo(m, p, 0.4) && !sobreCalzada(m, p) && recintoEn(m, p) === null && dentro(p, m.limite) && vistaLibre(m, p, [p[0] + Math.sin(b.rumbo), p[1] + Math.cos(b.rumbo)], 4) >= 4;
 return { p: SALE.map(en).find(cabe) ?? en(SALE[SALE.length - 1]), rumbo: b.rumbo };
}

/** Por qué ahora no se puede viajar. `ocupado`: a medio hacer otra cosa; no hace falta decirlo. */
export type NoViaja = 'alerta' | 'vigilante' | 'ocupado';
export const porQueNo = (x: Record<NoViaja, boolean>): NoViaja | null => (x.alerta ? 'alerta' : x.vigilante ? 'vigilante' : x.ocupado ? 'ocupado' : null);

const ABANICO = Math.cos(Math.PI / 3); // 60° a cada lado de la flecha

/** A cuál se pasa con una flecha desde `desde`: la más cercana hacia `hacia` (en el mapa, x a la derecha y z hacia abajo). */
export function vecina(desde: Punto, hacia: Punto, lista: readonly { id: string; p: Punto }[]): string | null {
 let r: string | null = null, cerca = Infinity;
 for (const { id, p } of lista) {
  const d = lejos(desde, p), avance = (p[0] - desde[0]) * hacia[0] + (p[1] - desde[1]) * hacia[1];
  if (d > 0 && d < cerca && avance >= d * ABANICO - 1e-9) { cerca = d; r = id; }
 }
 return r;
}

/** Lo que se dice si no se puede viajar. */
export const NO_VIAJA: Record<NoViaja, string> = { alerta: 'Con la policía detrás no puedes coger el metro.', vigilante: 'Con el vigilante detrás no puedes coger el metro.', ocupado: '' };
