// Dónde se propone pegar mientras se apunta: lo tocado, el objeto o la pared que se tienen a mano, o una pared a la que ir.
import type { Punto } from '../../datos/lib/tipos.ts';
import { cruzaValla, type Mundo } from './mundo.ts';
import { ALCANCE, enMundo, type Sitio, sitioTocado } from './pared.ts';
import { aLaVista, encajar, type Objeto, objetoAMano, puntoDe, trasReja, type SitioObjeto } from './superficies.ts';
import type { Tam } from './tamano.ts';
import { paredParaPoster, posterAMano } from './zonas.ts';

export type Blanco = { tipo: 'pared'; sitio: Sitio } | { tipo: 'objeto'; sitio: SitioObjeto };
/** `metros`: lo que falta por andar, por `camino`; null si ya está a mano. `desde`, `rumbo`: dónde se estaba al elegirlo. */
export type Propuesta = { blanco: Blanco; metros: number; camino: Punto[] | null; desde: Punto; rumbo: number };

const MOVERSE = 0.5, GIRARSE = 0.35; // m y rad
/** Algo más que lo que pide objetoAMano para proponer un objeto (2 m y 35°): así no va y viene en el límite. */
const SEGUIR = { metros: 2.5, angulo: Math.PI / 3 };

/** A cuántos metros queda, en horizontal. */
export function metrosA(b: Blanco, p: Punto): number {
 const { centro: c } = b.tipo === 'pared' ? enMundo(b.sitio.tramo, b.sitio.s, b.sitio.y, 0) : puntoDe(b.sitio, 0);
 return Math.hypot(c[0] - p[0], c[2] - p[1]);
}

/** Si se puede pegar desde `p`: a ALCANCE o menos y, si es un objeto, sin un edificio en medio; nunca con una reja en medio. */
function alcanza(m: Mundo, b: Blanco, p: Punto): boolean {
 if (metrosA(b, p) > ALCANCE) return false;
 if (b.tipo === 'objeto') return aLaVista(m, p, b.sitio) && !trasReja(m, p, b.sitio);
 const { centro } = enMundo(b.sitio.tramo, b.sitio.s, b.sitio.y, 0.02);
 return !cruzaValla(m, p, [centro[0], centro[2]]);
}

/** Sin contar lo tocado: el objeto que se tiene delante, la pared a mano, un objeto a mano aunque no se mire y, si no, la pared a la que se llega andando. */
export function elegirBlanco(m: Mundo, pegables: readonly Objeto[], desde: Punto, rumbo: number, giro: number, tam?: Tam): Propuesta | null {
 const aqui = { metros: 0, camino: null, desde: [desde[0], desde[1]] as Punto, rumbo };
 const mirado = objetoAMano(m, pegables, desde, rumbo, giro, tam);
 if (mirado) return { ...aqui, blanco: { tipo: 'objeto', sitio: mirado } };
 const pared = posterAMano(m, desde, tam);
 if (pared) return { ...aqui, blanco: { tipo: 'pared', sitio: pared.sitio } };
 const objeto = objetoAMano(m, pegables, desde, null, giro, tam);
 if (objeto) return { ...aqui, blanco: { tipo: 'objeto', sitio: objeto } };
 const lejos = paredParaPoster(m, desde, tam);
 return lejos && { ...aqui, blanco: { tipo: 'pared', sitio: lejos.sitio }, metros: lejos.metros, camino: lejos.camino };
}

/**
 * Lo que se propone ahora, con lo propuesto `antes`. Lo tocado vale mientras siga a ALCANCE y a la vista. Lo demás solo se vuelve a elegir
 * al andar más de MOVERSE o al quedar fuera de alcance; girarse solo sirve para proponer un objeto al que se mira (si no,
 * al buscar otro sitio con la vista la cámara volvería sola al de antes). Un objeto no se cambia por una pared mientras siga
 * delante. Si no cambia, `blanco` es el mismo.
 */
export function proponer(m: Mundo, pegables: readonly Objeto[], desde: Punto, rumbo: number, giro: number, tocado: Blanco | null, antes: Propuesta | null, tam?: Tam): Propuesta | null {
 if (tocado && alcanza(m, tocado, desde)) return { blanco: tocado, metros: 0, camino: null, desde: [desde[0], desde[1]], rumbo };
 if (!antes) return elegirBlanco(m, pegables, desde, rumbo, giro, tam);
 const aMano = !antes.camino && alcanza(m, antes.blanco, desde);
 if ((aMano || antes.camino) && Math.hypot(desde[0] - antes.desde[0], desde[1] - antes.desde[1]) <= MOVERSE) {
  const da = rumbo - antes.rumbo;
  if (Math.abs(Math.atan2(Math.sin(da), Math.cos(da))) <= GIRARSE) return antes;
  const mirado = objetoAMano(m, pegables, desde, rumbo, giro, tam), { blanco } = antes;
  if (!mirado || (blanco.tipo === 'objeto' && blanco.sitio.superficie.objeto === mirado.superficie.objeto)) return { ...antes, rumbo };
  return { blanco: { tipo: 'objeto', sitio: mirado }, metros: 0, camino: null, desde: [desde[0], desde[1]], rumbo };
 }
 const nueva = elegirBlanco(m, pegables, desde, rumbo, giro, tam);
 // una pared a mano no se corre por andar: se cambia al dejarla atrás
 if (nueva && aMano && antes.blanco.tipo === 'pared' && nueva.blanco.tipo === 'pared') return { ...nueva, blanco: antes.blanco, metros: 0, camino: null };
 // y al pasar junto a un objeto no se alterna con la pared: se deja cuando queda a más de SEGUIR.metros o a un lado
 if (nueva?.blanco.tipo === 'pared' && aMano && antes.blanco.tipo === 'objeto') {
  const { objeto } = antes.blanco.sitio.superficie, o = pegables.find(x => x.id === objeto)!, dx = o.p[0] - desde[0], dz = o.p[1] - desde[1], da = Math.atan2(dx, dz) - rumbo;
  const sitio = Math.hypot(dx, dz) - (o.tipo === 'escultura' ? o.r : 0) <= SEGUIR.metros && Math.abs(Math.atan2(Math.sin(da), Math.cos(da))) <= SEGUIR.angulo && objetoAMano(m, [o], desde, null, giro, tam);
  if (sitio) return { ...nueva, blanco: { tipo: 'objeto', sitio }, metros: 0, camino: null };
 }
 return nueva;
}

/** Lo mismo en otro tamaño, sin moverlo de donde está más que lo justo para que quepa; null si ahí no cabe. */
export function cambiarTamano(m: Mundo, b: Blanco, desde: Punto, tam: Tam): Blanco | null {
 let r: Blanco | null = null;
 if (b.tipo === 'pared') {
  const { tramo, s, y } = b.sitio, sitio = sitioTocado(m, desde, enMundo(tramo, s, y, 0).centro, tramo.normal, tam);
  if (sitio && typeof sitio !== 'string') r = { tipo: 'pared', sitio };
 } else {
  const { superficie, u, v, giro } = b.sitio, sitio = encajar(superficie, u, v, giro, tam);
  if (sitio) r = { tipo: 'objeto', sitio };
 }
 return r && alcanza(m, r, desde) ? r : null;
}
