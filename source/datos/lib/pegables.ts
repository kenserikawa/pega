// Objetos pegables: señales (un poste por coordenada), farolas de columna y semáforos.
import type { Calle, Edificio, Farola, Punto, Semaforo, Senal, Utm } from './tipos.ts';
import type { FarolaCruda, SenalCruda } from './fuentes.ts';
import type { NodoSemaforo } from './osm.ts';
import { angulo, dentro, distanciaASegmento, r1 } from './geo.ts';

type AlLocal = (u: Utm) => Punto;

const clave = (u: Utm) => `${Math.round(u[0] * 10)}-${Math.round(u[1] * 10)}`;
const porId = <T extends { id: string }>(a: T, b: T) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

const RADIO_CALLE = 25;

/** Segmento de calle más cercano a p (dentro de RADIO_CALLE), con su dirección unitaria y su proyección. */
function calleCercana(p: Punto, calles: Calle[]) {
 let mejor: { calle: Calle; t: Punto; proy: Punto; d: number } | null = null;
 for (const calle of calles) {
  for (let i = 0; i + 1 < calle.eje.length; i++) {
   const a = calle.eje[i], b = calle.eje[i + 1];
   const d = distanciaASegmento(p, a, b);
   if (d > RADIO_CALLE || (mejor && d >= mejor.d)) continue;
   const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz);
   if (!l) continue;
   const t: Punto = [dx / l, dz / l];
   const k = Math.max(0, Math.min(l, (p[0] - a[0]) * t[0] + (p[1] - a[1]) * t[1]));
   mejor = { calle, t, proy: [a[0] + t[0] * k, a[1] + t[1] * k], d };
  }
 }
 return mejor;
}

/**
 * La placa mira al conductor que se acerca y la tiene a su derecha. Sin calle a menos de 25 m, rumbo 0.
 * Excepción: la «Entrada prohibida» (R-101) en una calle de sentido único está a la salida y mira a quien entraría en contra (+t).
 */
function rumboSenal(p: Punto, calles: Calle[], entradaProhibida: boolean): number {
 const c = calleCercana(p, calles);
 if (!c) return 0;
 let t = c.t;
 if (c.calle.sentido === 'unico' && entradaProhibida) return angulo(t[0], t[1]);
 if (c.calle.sentido === 'doble') {
  const derecha: Punto = [-t[1], t[0]];
  if ((p[0] - c.proy[0]) * derecha[0] + (p[1] - c.proy[1]) * derecha[1] <= 0) t = [-t[0], -t[1]];
 }
 return angulo(-t[0], -t[1]);
}

export function senalesEnPostes(crudas: SenalCruda[], calles: Calle[], a: AlLocal, limite: Punto[]): Senal[] {
 const postes = new Map<string, Senal>();
 for (const s of crudas) {
  if (!s.vigente) continue;
  const k = clave(s.utm);
  let poste = postes.get(k);
  if (!poste) {
   const p = a(s.utm);
   if (!dentro(p, limite)) continue;
   poste = { id: `senal:${k}`, tipo: 'senal', p, rumbo: 0, placas: [], posicion: 'real' };
   postes.set(k, poste);
  }
  poste.placas.push({ codigo: s.codigo, descripcion: s.descripcion, alta: s.alta });
 }
 for (const s of postes.values()) s.rumbo = rumboSenal(s.p, calles, s.placas.some(pl => pl.codigo.startsWith('R-101')));
 return [...postes.values()].sort(porId);
}

// Las farolas de pared caen dentro de la planta del Catastro o a menos de 0,3 m; las de columna, casi siempre más lejos.
const FACHADA = 0.3;

function deFachada(p: Punto, edificios: Edificio[]): boolean {
 for (const e of edificios) {
  if (dentro(p, e.planta)) return true;
  for (let i = 0; i + 1 < e.planta.length; i++) if (distanciaASegmento(p, e.planta[i], e.planta[i + 1]) < FACHADA) return true;
 }
 return false;
}

/** Farolas con poste propio: se descartan las de fachada (a menos de 0,3 m de un edificio o dentro de él). */
export function farolasEnColumna(crudas: FarolaCruda[], edificios: Edificio[], a: AlLocal, limite: Punto[]): Farola[] {
 const lista = new Map<string, Farola>();
 for (const f of crudas) {
  const k = clave(f.utm);
  if (lista.has(k)) continue;
  const p = a(f.utm);
  if (!dentro(p, limite) || deFachada(p, edificios)) continue;
  lista.set(k, { id: `farola:${k}`, tipo: 'farola', p, modelo: f.modelo, luz: f.luz, posicion: 'real' });
 }
 return [...lista.values()].sort(porId);
}

const SEPARACION = 0.4; // del bordillo al poste
const RETRASO = 1.0;    // el semáforo de coches queda antes de la línea del paso
const FUSION = 1.5;
const RADIO_CRUCE = 40;

const distancia = (a: Punto, b: Punto) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/** De v y −v, el que apunta al este (o al sur si es norte-sur exacto). */
const canonico = (v: Punto): Punto => ((Math.abs(v[0]) > 1e-9 ? v[0] > 0 : v[1] > 0) ? v : [-v[0], -v[1]]);

/**
 * Postes de semáforo en posición aproximada (spec §6.2):
 * - peatones: uno en cada acera (p ± n·d), mirando a la de enfrente, con pulsador;
 * - coches: uno por sentido que llega, a la derecha y 1 m antes del nodo;
 * - un poste de coches a menos de 1,5 m de uno de peatones se funde con él.
 * Ids por nodo y papel, con un sentido canónico que no depende de cómo esté dibujada la vía en OSM:
 * p1/p2 = acera a un lado u otro de la normal canónica; c1/c2 = sentido canónico o contrario.
 */
export function colocarSemaforos(nodos: NodoSemaforo[], cruces: { id: number; p: Punto }[], limite: Punto[]): Semaforo[] {
 const poste = (id: string, x: number, z: number): Semaforo => ({ id, tipo: 'semaforo', p: [r1(x), r1(z)], coches: null, peatones: null, pulsador: false, cruce: null, posicion: 'aproximada' });
 const peatones: Semaforo[] = [], coches: Semaforo[] = [];
 for (const n of nodos) {
  const [tx, tz] = n.t, [px, pz] = n.p, d = n.ancho / 2 + SEPARACION;
  if (n.clase === 'peatones') {
   const [nx, nz] = canonico([-tz, tx]);
   const a = poste(`semaforo:osm${n.nodo}-p1`, px + nx * d, pz + nz * d);
   const b = poste(`semaforo:osm${n.nodo}-p2`, px - nx * d, pz - nz * d);
   a.peatones = angulo(-nx, -nz); b.peatones = angulo(nx, nz);
   a.pulsador = b.pulsador = n.pulsador;
   peatones.push(a, b);
  } else {
   const sentidos: Punto[] = n.direccion === 'adelante' ? [[tx, tz]] : n.direccion === 'atras' ? [[-tx, -tz]] : n.sentido === 'doble' ? [[tx, tz], [-tx, -tz]] : [[tx, tz]];
   for (const [sx, sz] of sentidos) {
    const s: Punto = [sx, sz];
    const papel = canonico(s) === s ? 'c1' : 'c2';
    const c = poste(`semaforo:osm${n.nodo}-${papel}`, px - sx * RETRASO - sz * d, pz - sz * RETRASO + sx * d);
    c.coches = angulo(-sx, -sz);
    coches.push(c);
   }
  }
 }
 const lista: Semaforo[] = [];
 for (const s of peatones) if (!lista.some(o => distancia(o.p, s.p) < FUSION)) lista.push(s);
 for (const c of coches) {
  let destino: Semaforo | null = null;
  for (const o of lista) if (o.peatones !== null && distancia(o.p, c.p) < FUSION && (!destino || distancia(o.p, c.p) < distancia(destino.p, c.p))) destino = o;
  if (destino) { if (destino.coches === null) destino.coches = c.coches; continue; }
  if (!lista.some(o => distancia(o.p, c.p) < FUSION)) lista.push(c);
 }
 for (const s of lista) {
  let mejor = RADIO_CRUCE;
  for (const c of cruces) { const d = distancia(s.p, c.p); if (d <= mejor) { mejor = d; s.cruce = c.id; } }
 }
 return lista.filter(s => dentro(s.p, limite)).sort(porId);
}
