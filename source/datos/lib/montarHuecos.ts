// Monta lo que escribe datos/huecos.ts: los huecos del barrio con sus tapas, las escaleras de mano que hacen falta y las cuentas.
// Las reglas son las del juego (vertical.ts): se trepa un borde de `vertical.borde` metros, una caída de `vertical.caidaMortal` mata,
// y la cuerda se echa donde hay fachada para colgarse y calle con salida al pie.
import { BORDILLO, caja, dentro, distanciaASegmento } from './plano.ts';
import { alcanzables, areaDe, centroDe, claveDe, contornos, conVuelta, escalerasDeMano, type Juego, type Paso, PIE, rejillaDe, type Rejilla, tejadosDe, type Tejados } from './huecos.ts';
import type { Recinto, Valla } from './recintos.ts';
import type { Edificio, Punto, Zona } from './tipos.ts';
import { AJUSTES } from '../../src/calle/ajustes.ts';
import { type Excepcion, type Hueco, type Mano, claveHueco, esTapa, tapar, tapasDe } from '../../src/calle/huecos.ts';
import { altoAlero, alturaPiso, alturaSuelo, crearMundo, edificioBajo, edificiosCerca, FUERA_LIMITE, libre, type Mundo, recintoEn } from '../../src/calle/mundo.ts';
import { lados, MARGEN, susTramos, type Tramo, tramos } from '../../src/calle/pared.ts';
import { terrenoDe } from '../../src/calle/terreno.ts';
import { PEGADO } from '../../src/calle/trepar.ts';
import { enTramo, metrosCaidos, mortal, nivelesDe, PIE_ESCALERA, ponerAleros } from '../../src/calle/vertical.ts';

const V = AJUSTES.vertical;
/** Lo que se marca a mano en el mapa (`?huecos=1`) y se pega en datos/huecos.json. A un hueco, por su casilla: `dejar` abierto o `tapar`. A un tejado, por su edificio: `dejar` sin salida o darle `salida`. */
export type { Excepcion };
export type Opciones = {
 excepciones?: Record<string, Excepcion>;
 /** Un sitio de una calle de verdad, de donde sale el relleno. */
 calle: Punto;
 vallas?: Valla[]; recintos?: Recinto[]; muros?: readonly Edificio[];
 /** Por dónde se sube: los edificios con escalera de incendios. Y los aleros. Por defecto, los de los ajustes. */
 escaleras?: readonly { edificio: string }[];
 aleros?: typeof V.aleros;
};
/** Las cuentas. `antes`: lo que hay sin arreglar nada. `quedan`: lo que el detector sigue viendo después; tiene que ser todo ceros. */
export type Informe = {
 antes: { huecos: number; m2: number; mayores: { c: Punto; m2: number }[]; falsos: number; juntos: number; tejados: number; alcanzables: number; sinVuelta: number };
 tapados: number; m2Tapados: number; dejados: number; manos: number; sinVecinoConVuelta: number;
 despues: { alcanzables: number };
 quedan: { huecos: number; m2: number; tejados: string[]; sinSitio: string[] };
};
/** `sinVuelta`: los tejados a los que se llega y de los que no se volvía antes de poner las escaleras de mano. `excepciones`: las que se han aplicado. */
export type Montado = { huecos: Hueco[]; manos: Mano[]; sinVuelta: { id: string; alto: number }[]; excepciones: Record<string, Excepcion>; informe: Informe; zona: Zona };

/** Lo que el detector le pregunta al juego en un barrio. `suelto`: sin rejas ni muros, que es como se mira dónde cabe el cuerpo. */
function juegoDe(m: Mundo, suelto: Mundo): Juego {
 const ancho = AJUSTES.zona.ancho + 2 * MARGEN;
 return {
  cabe: p => libre(suelto, p, false),
  tejado: e => m.terreno.base(e) + e.altura,
  baja: (e, k, s, pie) => {
   // Dejándose caer: lo que no mata. La calzada queda un bordillo por debajo de la cota: solo se mira si hace falta.
   const cae = m.terreno.base(e) + e.altura - m.terreno.cota(pie[0], pie[1]);
   if (cae < V.caidaMortal - BORDILLO || (cae < V.caidaMortal && !mortal(metrosCaidos(m.terreno.base(e) + e.altura, alturaSuelo(m, pie))))) return true;
   // Por la cuerda, como anclajeAMano: una fachada con sitio para un nivel de pintar, y el pie libre y fuera de un recinto.
   const t = susTramos(e, m.terreno).find(x => x.indice === k);
   return !!t && !esTapa(e.id) && t.largo >= ancho && s >= PIE && s <= t.largo - PIE && nivelesDe(t, s) > 0 && libre(m, pie) && recintoEn(m, pie) === null;
  },
 };
}
/** Fuera del barrio no se cabe: a más de FUERA_LIMITE del límite, y con margen. Para no preguntarlo casilla a casilla. */
const lejosDe = (limite: Punto[]) => (p: Punto, radio: number): boolean => {
 if (dentro(p, limite)) return false;
 for (let i = 0; i + 1 < limite.length; i++) if (distanciaASegmento(p, limite[i], limite[i + 1]) <= FUERA_LIMITE + radio) return false;
 return true;
};

/** Los tejados que une cada alero por sus puntas, como pasos de ida y vuelta. */
function pasosDeAleros(m: Mundo, t: Tejados, aleros: Opciones['aleros']): Paso[] {
 const numero = new Map(t.e.map((e, n) => [e, n])), suyos = t.e.filter(e => aleros!.some(x => x.edificio === e.id)).flatMap(e => tramos(e, m.terreno));
 ponerAleros(m, suyos, aleros);
 return (m.aleros ?? []).flatMap(x => {
  const [a, b] = [x.s0, x.s1].map(s => edificioBajo(m, enTramo(x.tramo, s, -PEGADO), altoAlero(m, x, s) + V.borde - V.apoyo));
  return a && b && a !== b ? [{ de: numero.get(a)!, a: numero.get(b)!, vuelve: true }] : [];
 });
}

/** Dónde se apoya la escalera de mano que sube del tejado `de` al `a`: en el lado de `a` que da a `de`, en medio del trecho más largo en que cabe, con sitio para estar de pie abajo y arriba. */
function sitioDeMano(m: Mundo, de: Edificio, a: Edificio): Mano | null {
 const yDe = m.terreno.base(de) + de.altura, yA = m.terreno.base(a) + a.altura, medio = V.anchoEscalera.vertical / 2;
 let mejor: { t: Tramo; s0: number; s1: number } | null = null;
 for (const t of lados(a, m.terreno)) {
  const vale = (s: number) => {
   const pie = enTramo(t, s, PIE_ESCALERA), arriba = enTramo(t, s, -PIE_ESCALERA);
   return [-medio, 0, medio].every(d => edificioBajo(m, enTramo(t, s + d, PEGADO), yDe) === de) && libre(m, pie, true, yDe) && Math.abs(alturaPiso(m, pie, yDe) - yDe) <= V.apoyo
    && libre(m, arriba, true, yA) && edificioBajo(m, arriba, yA) === a;
  };
  let s0 = NaN;
  for (let s = medio; s <= t.largo - medio + 1e-9; s += 0.1) {
   if (vale(s)) { if (Number.isNaN(s0)) s0 = s; if (!mejor || s - s0 > mejor.s1 - mejor.s0) mejor = { t, s0, s1: s }; }
   else s0 = NaN;
  }
 }
 return mejor && { edificio: a.id, tramo: mejor.t.indice, s: Math.round(((mejor.s0 + mejor.s1) / 2) * 10) / 10 };
}

const m2De = (r: Rejilla, n: number) => r.huecos[n].length * 0.25;

const LUZ = { minimo: 1.2, maximo: 6 }; // m de lado del cristal
/**
 * La claraboya de un patio tapado: un cristal cuadrado donde más sitio hay, girado como su pared más larga, para que desde el aire se siga leyendo que ahí había un patio.
 * [x, z, lado, giro (rad), en qué trozo de la tapa cae]; null si no cabe uno de `LUZ.minimo`.
 */
function claraboya(r: Rejilla, casillas: number[], anillos: Punto[][]): Hueco['luz'] | null {
 // A cuántas casillas queda cada una del borde del hueco, contando también en diagonal: dentro de ese cuadro cabe el círculo.
 const suyas = new Set(casillas), lejos = new Map<number, number>(), VECINAS = [1, -1, r.ancho, -r.ancho, r.ancho + 1, r.ancho - 1, -r.ancho + 1, -r.ancho - 1];
 let borde = casillas.filter(k => VECINAS.some(d => !suyas.has(k + d))), n = 1, ultimo = borde[0];
 for (const k of borde) lejos.set(k, 1);
 while (borde.length) { ultimo = borde[0]; n++; const sig: number[] = []; for (const k of borde) for (const d of VECINAS) if (suyas.has(k + d) && !lejos.has(k + d)) { lejos.set(k + d, n); sig.push(k + d); } borde = sig; }
 const radio = (lejos.get(ultimo)! - 1) * 0.5 + 0.4, lado = Math.min(LUZ.maximo, Math.round(radio * Math.SQRT2 * 10) / 10);
 if (lado < LUZ.minimo) return null;
 const p = centroDe(r, ultimo), trozo = anillos.findIndex(a => dentro(p, a));
 let largo = 0, giro = 0;
 for (const a of anillos) for (let i = 0; i + 1 < a.length; i++) { const dx = a[i + 1][0] - a[i][0], dz = a[i + 1][1] - a[i][1], l = Math.hypot(dx, dz); if (l > largo) { largo = l; giro = Math.atan2(dx, dz); } }
 // Un cuadrado es el mismo cada cuarto de vuelta.
 giro = Math.round((((giro % (Math.PI / 2)) + Math.PI / 2) % (Math.PI / 2)) * 100) / 100;
 return trozo < 0 ? null : [p[0], p[1], lado, giro, trozo];
}

export function montarHuecos(zona: Zona, o: Opciones): Montado {
 const { excepciones = {}, vallas = [], recintos = [], muros = [], escaleras = V.escaleras, aleros = V.aleros } = o;
 const reglas = { sube: V.borde, mata: V.caidaMortal }, cajaZona = caja(zona.limite, FUERA_LIMITE + 1);
 const suelto = crearMundo(zona), m = crearMundo(zona, vallas, recintos, muros);
 const r = rejillaDe(p => libre(suelto, p, false), cajaZona, o.calle, { macizos: zona.edificios.map(e => e.planta), lejos: lejosDe(zona.limite) });
 const suelos = contornos(zona, r, FUERA_LIMITE);
 const cerca = (mundo: Mundo) => (p: Punto) => edificiosCerca(mundo, p);
 const entradasDe = (t: Tejados) => escaleras.flatMap(x => { const n = t.e.findIndex(e => e.id === x.edificio); return n < 0 ? [] : [n]; });

 // Antes de arreglar nada: de qué tejados se vuelve hoy. De ahí sale la altura de cada tapa.
 const t0 = tejadosDe(zona.edificios, cerca(m), juegoDe(m, suelto), r), entradas0 = entradasDe(t0), pasos0 = pasosDeAleros(m, t0, aleros);
 const vuelve0 = conVuelta(t0, reglas, entradas0, pasos0), llega0 = alcanzables(t0, reglas, entradas0, pasos0);
 // Los trozos que van con otro hueco mayor son el mismo patio: sus vecinos y sus metros cuentan para él.
 const amo = suelos.map((s, n) => s.con ?? n), vecinos = suelos.map(() => new Set<number>());
 t0.patio.forEach((l, e) => { for (const g of l) vecinos[amo[g - 1]].add(e); });
 let sinVecinoConVuelta = 0;
 const huecos: Hueco[] = [], reales: number[] = [];
 suelos.forEach((s, n) => {
  if (!s.anillos.length) return;
  reales.push(n);
  const casillas = r.huecos.flatMap((l, k) => (amo[k] === n ? l : [])), clave = claveDe(r, casillas);
  const h: Hueco = { c: clave.split(',').map(Number) as Punto, m2: Math.round(casillas.length * 0.25), tapas: [] };
  if (excepciones[clave] === 'dejar') h.deja = true;
  // A la altura del tejado más bajo de los que lo rodean y del que se vuelve; si de ninguno se vuelve, a la del más bajo. Sin vecinos (lo cierra el borde del barrio), una planta.
  const l = [...vecinos[n]], con = l.filter(e => vuelve0[e]);
  if (!con.length) sinVecinoConVuelta++;
  const alto = l.length ? Math.min(...(con.length ? con : l).map(e => t0.alto[e])) : null;
  h.tapas = s.anillos.map(a => { const x = a.slice(0, -1); return [0, ...x.flatMap((p, i) => [Math.round((p[0] - (i ? x[i - 1][0] : 0)) * 10), Math.round((p[1] - (i ? x[i - 1][1] : 0)) * 10)])]; });
  // La altura se cuenta desde el suelo más alto que pisa cada trozo, como la de cualquier edificio.
  const base = terrenoDe(zona), sinAltura = tapasDe([{ ...h, deja: undefined }]);
  h.tapas.forEach((t, k) => { const b = base.base(sinAltura[k]); t[0] = Math.max(50, Math.round(((alto ?? b + V.planta) - b) * 100)); });
  if (!h.deja) { const luz = claraboya(r, casillas, s.anillos); if (luz) h.luz = luz; }
  huecos.push(h);
 });
 const falsos = suelos.filter(s => s.abierto).length, juntos = suelos.filter(s => s.con !== undefined).length;
 const antes: Informe['antes'] = {
  huecos: reales.length, m2: huecos.reduce((s, h) => s + h.m2, 0), mayores: huecos.slice().sort((a, b) => b.m2 - a.m2).slice(0, 10).map(h => ({ c: h.c, m2: h.m2 })), falsos, juntos,
  tejados: t0.e.length, alcanzables: llega0.reduce((s, x) => s + x, 0), sinVuelta: llega0.reduce((s, x, n) => s + (x && !vuelve0[n] ? 1 : 0), 0),
 };

 // Con los patios tapados: lo que el detector sigue viendo, y las escaleras de mano que faltan.
 const tapada = tapar({ ...zona }, huecos), suelta2 = crearMundo(tapada), m2 = crearMundo(tapada, vallas, recintos, muros);
 const r2 = rejillaDe(p => libre(suelta2, p, false), cajaZona, o.calle, { antes: r });
 // Lo que queda separado de la calle tiene que ser de un hueco que se deja, o de uno que no lo era (tenía un paso que la rejilla no ve).
 const sabido = (k: number) => { const g = r.grupo[k]; if (g <= 0) return false; const s = suelos[amo[g - 1]]; return !!s.abierto || !!suelos[g - 1].abierto || excepciones[claveDe(r, r.huecos.flatMap((l, q) => (amo[q] === amo[g - 1] ? l : [])))] === 'dejar'; };
 const nuevos = r2.huecos.filter(l => !l.every(sabido));
 const t2 = tejadosDe(tapada.edificios, cerca(m2), juegoDe(m2, suelta2), r2), entradas = entradasDe(t2), pasos = pasosDeAleros(m2, t2, aleros);
 const vetados = new Set(t2.e.flatMap((e, n) => (excepciones[e.id] === 'dejar' ? [n] : [])));
 // Un tejado marcado con `salida` se da por abierto: se llega a él, aunque hoy no haya por dónde, y tiene que tener vuelta.
 const llegan = [...entradas, ...t2.e.flatMap((e, n) => (excepciones[e.id] === 'salida' ? [n] : []))];
 const llega0b = alcanzables(t2, reglas, llegan, pasos), vuelve0b = conVuelta(t2, reglas, entradas, pasos);
 const sinVuelta = t2.e.flatMap((e, n) => (llega0b[n] && !vuelve0b[n] ? [{ id: e.id, alto: e.altura }] : []));
 const { manos: subidas, sinArreglo } = escalerasDeMano(t2, reglas, llegan, entradas, pasos, vetados);
 const manos: Mano[] = [], sinSitio: string[] = [];
 for (const x of subidas) { const s = sitioDeMano(m2, t2.e[x.de], t2.e[x.a]); if (s) manos.push(s); else sinSitio.push(t2.e[x.de].id); }
 const llega = alcanzables(t2, reglas, llegan, [...pasos, ...subidas.map(x => ({ de: x.de, a: x.a, vuelve: true }))]);
 const tapados = huecos.filter(h => !h.deja);
 return {
  huecos, manos, sinVuelta, excepciones, zona: tapada,
  informe: {
   antes, tapados: tapados.length, m2Tapados: Math.round(tapados.reduce((s, h) => s + tapasDe([h]).reduce((q, e) => q + areaDe(e.planta.slice(0, -1)), 0), 0)), dejados: huecos.length - tapados.length, manos: manos.length, sinVecinoConVuelta,
   despues: { alcanzables: llega.reduce((s, x) => s + x, 0) },
   quedan: { huecos: nuevos.length, m2: nuevos.reduce((s, l) => s + l.length * 0.25, 0), tejados: sinArreglo.map(n => t2.e[n].id), sinSitio },
  },
 };
}

export { centroDe, claveHueco, m2De };
