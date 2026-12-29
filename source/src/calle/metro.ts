// El metro: las estaciones y sus bocas, cuál se tiene a mano y dónde se aparece al llegar. Cuentas puras, sin escena.
// Las bocas están donde dice OpenStreetMap. Las de San Bernardo, Bilbao y Santo Domingo caen fuera del límite del barrio, y aquí
// van en la acera más cercana de dentro.
import type { Punto } from '../../datos/lib/tipos.ts';
import type { DatosVida } from '../../datos/lib/vida.ts';
import { estorbo, libre, type Mundo, recintoEn, sobreCalzada, vistaLibre } from './mundo.ts';

/** `bocas`: a la primera se llega; desde cualquiera se sale. */
export type Estacion = { id: string; nombre: string; bocas: readonly Punto[] };

/** Las movidas al borde: a 28, 22 y 16 m de la de verdad. */
const SAN_BERNARDO: Punto = [208, -480], BILBAO: Punto = [521, -384], SANTO_DOMINGO: Punto = [52, 425];
export const BOCAS_NUEVAS: readonly Punto[] = [SAN_BERNARDO, BILBAO, SANTO_DOMINGO];

export const ESTACIONES: readonly Estacion[] = [
 { id: 'arguelles', nombre: 'Argüelles', bocas: [[-636.8, -569.3]] },
 { id: 'ventura', nombre: 'Ventura Rodríguez', bocas: [[-436.3, -207.8], [-426.2, -188.5]] },
 { id: 'espana', nombre: 'Plaza de España', bocas: [[-200.1, 183.3], [-215.6, 181.8], [-186.8, 214.3]] },
 // La de (−73, 77) no lleva nombre en OpenStreetMap: se le da el de la estación más cercana.
 { id: 'noviciado', nombre: 'Noviciado', bocas: [[80.4, -19.2], [77, 116.5], [-73, 77.2]] },
 { id: 'sanbernardo', nombre: 'San Bernardo', bocas: [SAN_BERNARDO] },
 { id: 'bilbao', nombre: 'Bilbao', bocas: [BILBAO] },
 { id: 'tribunal', nombre: 'Tribunal', bocas: [[619.2, -33.9]] },
 { id: 'granvia', nombre: 'Gran Vía', bocas: [[543.1, 575.6]] },
 { id: 'callao', nombre: 'Callao', bocas: [[194.9, 537.2], [191.2, 534.3]] },
 { id: 'santodomingo', nombre: 'Santo Domingo', bocas: [SANTO_DOMINGO] },
];

/** Todas, para los mapas. */
export const BOCAS: readonly Punto[] = ESTACIONES.flatMap(e => e.bocas);

/** Las bocas movidas no vienen en el fichero del barrio: se añaden a las suyas, y así se dibujan y se choca con ellas igual. */
export const conBocasNuevas = (d: DatosVida): DatosVida => ({ ...d, metros: [...d.metros, ...BOCAS_NUEVAS] });

const lejos = (a: Punto, b: Punto) => Math.hypot(a[0] - b[0], a[1] - b[1]);

export const CERCA = 3; // m hasta la boca para poder entrar

/** La estación de la boca que se tiene a mano. */
export function estacionCerca(p: Punto): Estacion | null {
 let r: Estacion | null = null, d = CERCA;
 for (const e of ESTACIONES) for (const b of e.bocas) if (lejos(p, b) <= d) { d = lejos(p, b); r = e; }
 return r;
}

const FUERA = [1.5, 2, 1.2, 2.5], RUMBOS = 24, VISTA = 12; // m de la boca al sitio; hacia cuántos lados se prueba, y m a la vista que bastan

const LADO = Math.PI / 3; // lo que se gira de darle la espalda a la boca: justo detrás, su poste taparía al muñeco

/** Dónde se aparece: en la acera junto a su primera boca, con ella detrás y a un lado, y hacia donde más calle hay. null si no cabe nadie. */
export function llegadaA(m: Mundo, e: Estacion): { p: Punto; rumbo: number } | null {
 const [x, z] = e.bocas[0];
 let r: { p: Punto; rumbo: number } | null = null, mejor = -1;
 for (const d of FUERA) for (let k = 0; k < RUMBOS; k++) {
  const a = (k / RUMBOS) * 2 * Math.PI, p: Punto = [x + Math.sin(a) * d, z + Math.cos(a) * d];
  if (!libre(m, p) || estorbo(m, p, 0.4) || sobreCalzada(m, p) || recintoEn(m, p) !== null) continue;
  for (const rumbo of [a + LADO, a - LADO]) {
   const v = vistaLibre(m, p, [p[0] + Math.sin(rumbo), p[1] + Math.cos(rumbo)], VISTA);
   if (v > mejor) { mejor = v; r = { p, rumbo }; }
  }
 }
 return r;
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
