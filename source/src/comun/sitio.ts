// Dónde está una marca en la zona, y si ahí cabe: con las mismas cuentas que la web al pegar, así que lo que esta deja
// poner, el servidor lo acepta. Sin DOM ni Three.js.
import type { Edificio, Punto, Zona } from '../../datos/lib/tipos.ts';
import { crearNoviciado, esDelMetro } from '../calle/noviciado.ts';
import { altoDePared, colocar, enMundo, tramoDe } from '../calle/pared.ts';
import { ESCULTURAS, MUROS } from '../calle/soportes.ts';
import { encajar, type Objeto, superficies } from '../calle/superficies.ts';
import { ladoPoster } from '../calle/tamano.ts';
import { LLANO, type Terreno, terrenoDe } from '../calle/terreno.ts';
import type { Marca, MarcaTrazo } from './marcas.ts';

/** Cuánto habría que correr, como mucho, un póster o una pegatina para que quepa. */
const HOLGURA_POSTER = 0.01, HOLGURA_PEGATINA = 0.001;
const REDONDEO = 1e-6;

/** `terreno`: las cuestas (llano donde no las hay), que solo hacen falta para lo más alto de una pared; se calculan la primera vez que se piden. */
export type Indice = { edificios: Map<string, Edificio>; pegables: Map<string, Objeto>; terreno: () => Terreno };

/**
 * Con los monumentos y los muros de Noviciado, que solo los hay en Malasaña: la única zona compartida. Los del metro, sin cuestas:
 * cambian lo hondo que está cada suelo, pero no la planta ni lo que mide cada muro, que es lo que se mira aquí.
 */
export function indiceDe(zona: Pick<Zona, 'edificios' | 'pegables' | 'relieve'>): Indice {
 return { terreno: () => terrenoDe(zona), edificios: new Map([...zona.edificios, ...MUROS, ...crearNoviciado(LLANO).paredes].map(e => [e.id, e])), pegables: new Map([...zona.pegables, ...ESCULTURAS].map(o => [o.id, o])) };
}

/** Lo que hay de la acera al tejado donde está la pieza: con la acera más baja que lo más alto que pisa el edificio, más que la altura de la pared. */
function altoEnCuesta(i: Indice, m: MarcaTrazo): number {
 const t = !esDelMetro(m.edificio) ? tramoDe(i.edificios, m.edificio, m.tramo, i.terreno()) : null;
 return t ? altoDePared(t, m.s) : 0;
}

/** Dónde está en la zona; null si su pared u objeto no existe o ahí no cabe. */
export function posicionDe(i: Indice, m: Marca): Punto | null {
 if (m.tipo === 'pegatina') {
  const o = i.pegables.get(m.objeto), cara = o && superficies(o).find(s => s.parte === m.parte && s.cara === m.cara);
  const sitio = cara && encajar(cara, m.u, m.v, m.giro, m.tam);
  if (!o || !cara || !sitio) return null;
  // en un cilindro, u es un ángulo
  const du = (sitio.u - m.u) * (cara.tipo === 'cilindro' ? cara.r : 1);
  // el pie del objeto y no la cara: así un objeto en el borde de dos cuadros no tiene un tope en cada uno
  return Math.hypot(du, sitio.v - m.v) <= HOLGURA_PEGATINA ? o.p : null;
 }
 const t = tramoDe(i.edificios, m.edificio, m.tramo);
 if (!t) return null;
 if (m.tipo === 'poster') {
  const c = colocar(t, m.s, m.y, ladoPoster(m));
  if (!c || Math.abs(c.s - m.s) > HOLGURA_POSTER || Math.abs(c.y - m.y) > HOLGURA_POSTER) return null;
 } else {
  // la pieza, entera dentro de la pared (a lo largo, como la dibuja piezas.ts)
  if (m.s < m.ancho / 2 || m.s > t.largo - m.ancho / 2) return null;
  const cabe = (alto: number) => m.y <= alto - m.alto / 2 + REDONDEO;
  if (m.y < m.alto / 2 - REDONDEO || !(cabe(t.altura) || cabe(altoEnCuesta(i, m)))) return null;
 }
 const { centro } = enMundo(t, m.s, 0, 0);
 return [centro[0], centro[2]];
}
