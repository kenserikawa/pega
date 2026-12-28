// El suelo de los recintos, con su contorno exacto (hasta la valla y las fachadas), para pintarlo de otro color. Se calcula
// una vez, al generar (datos/recintos.ts): las casillas de Recinto dejarían el borde dentado.
import C from 'clipper-lib';
import { r1 } from './plano.ts';
import { CASILLA, type Recinto, type Valla, recintoDe } from './recintos.ts';
import type { Edificio, Poligono, Punto } from './tipos.ts';

/** `acera`: a ras de acera; `calzada`: lo que pisa una calzada, que va hundido. */
export type SueloPrivado = { acera: Poligono[]; calzada: Poligono[] };

const ESCALA = 1000;     // Clipper trabaja con enteros: milímetros
const GRUESO = 0.02;     // m de lo que corta cada valla
const ALARGO = 0.6;      // m que se alarga por cada punta, para que llegue a la pared
const CIERRE = 0.03;     // m: borra las rendijas que dejan las puntas alargadas
const CUERPO = 0.38;     // m: por donde no cabe alguien (0,4 m a cada lado) no se pasa
const AREA_MINIMA = 0.5; // m²

type P = { X: number; Y: number };
type Rutas = P[][];
const ruta = (l: Punto[]): P[] => l.map(([x, z]) => ({ X: Math.round(x * ESCALA), Y: Math.round(z * ESCALA) }));
const derecha = (r: P[]): P[] => (C.Clipper.Orientation(r) ? r : r.reverse());
const { ctDifference: RESTA, ctIntersection: CORTE } = C.ClipType, { pftNonZero: LLENO } = C.PolyFillType;

function operar(tipo: number, a: Rutas, b: Rutas): { outer: P[]; holes: Rutas }[] {
 const c = new C.Clipper(), arbol = new C.PolyTree();
 c.AddPaths(a, C.PolyType.ptSubject, true);
 if (b.length) c.AddPaths(b, C.PolyType.ptClip, true);
 c.Execute(tipo, arbol, LLENO, LLENO);
 return C.JS.PolyTreeToExPolygons(arbol);
}

function ensanchar(rutas: Rutas, metros: number, juntas: number, fin: number): Rutas {
 const o = new C.ClipperOffset(2, 0.05 * ESCALA), r: Rutas = [];
 o.AddPaths(rutas, juntas, fin);
 o.Execute(r, metros * ESCALA);
 return r;
}

const anillo = (r: P[]): Punto[] =>
 r.map((p): Punto => [r1(p.X / ESCALA), r1(p.Y / ESCALA)]).filter((p, i, l) => { const q = l[(i + 1) % l.length]; return p[0] !== q[0] || p[1] !== q[1]; });
const area = (r: Punto[]) => Math.abs(r.reduce((s, [x, z], i) => { const [u, w] = r[(i + 1) % r.length]; return s + x * w - u * z; }, 0)) / 2;
const enMetros = (l: { outer: P[]; holes: Rutas }[]): Poligono[] => l.map(e => [e.outer, ...e.holes].map(anillo).filter((r, i) => !i || (r.length > 2 && area(r) >= AREA_MINIMA)))
 .filter(p => p[0].length > 2 && area(p[0]) >= AREA_MINIMA);

/** `dentro`: por cada recinto, un sitio pisable de él. `fuera`: los m que se puede pisar más allá del límite. */
export function calcularPrivado(z: { limite: Punto[]; edificios: Pick<Edificio, 'planta'>[]; aceras: Poligono[] }, vallas: Valla[], dentro: Punto[], fuera: number): SueloPrivado {
 const { jtMiter: PICO, jtSquare: CUADRADA } = C.JoinType, { etClosedPolygon: CERRADA, etOpenButt: ABIERTA } = C.EndType;
 const cortes = vallas.map(([a, b]) => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l * ALARGO, uz = (b[1] - a[1]) / l * ALARGO;
  return ruta([[a[0] - ux, a[1] - uz], [b[0] + ux, b[1] + uz]]);
 });
 const macizo = [...z.edificios.map(e => derecha(ruta(e.planta))), ...ensanchar(cortes, GRUESO / 2, CUADRADA, ABIERTA)];
 const en = (p: Punto, r: P[]) => C.Clipper.PointInPolygon(ruta([p])[0], r) !== 0;
 const libre = operar(RESTA, ensanchar([derecha(ruta(z.limite))], fuera, C.JoinType.jtRound, CERRADA), macizo).flatMap(e => [e.outer, ...e.holes]);
 // Encogido, para que no se escape por rendijas en las que nadie cabe; luego se le devuelve lo quitado.
 const suyos = operar(RESTA, ensanchar(libre, -CUERPO, PICO, CERRADA), []).filter(e => dentro.some(p => en(p, e.outer) && !e.holes.some(h => en(p, h))));
 const entero = operar(CORTE, ensanchar(suyos.flatMap(e => [e.outer, ...e.holes]), CUERPO, PICO, CERRADA), libre);
 const suelo = ensanchar(ensanchar(entero.flatMap(e => [e.outer, ...e.holes]), CIERRE, PICO, CERRADA), -CIERRE, PICO, CERRADA);
 const aceras = z.aceras.flatMap(([c, ...huecos]) => [derecha(ruta(c)), ...huecos.map(h => derecha(ruta(h)).reverse())]);
 return { acera: enMetros(aceras.length ? operar(CORTE, suelo, aceras) : operar(RESTA, suelo, [])), calzada: aceras.length ? enMetros(operar(RESTA, suelo, aceras)) : [] };
}

/** Un sitio de cada recinto que se pueda pisar: el del tramo más ancho. */
export function sitiosDe(rs: Recinto[], pisable: (p: Punto) => boolean): Punto[] {
 return rs.map((r, k) => {
  const tramos = r.filas.flatMap((f, j) => { let x = r.x0; const l: { n: number; p: Punto }[] = []; for (let i = 0; i < f.length; i += 2) { x += f[i]; l.push({ n: f[i + 1], p: [Math.floor(x + f[i + 1] / 2) * CASILLA, (r.z0 + j) * CASILLA] }); x += f[i + 1]; } return l; });
  const t = tramos.sort((a, b) => b.n - a.n).find(t => pisable(t.p) && recintoDe(rs, t.p) === k);
  if (!t) throw new Error(`El recinto ${k} no tiene dónde pisar`);
  return t.p;
 });
}
