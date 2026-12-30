// La acera: todo el suelo menos la calzada, que en la web queda hundida. Se calcula aquí, al generar la zona, y no en el
// navegador. Las islas salen solas donde queda hueco entre calzadas, y todo poste que caiga en una recibe la suya.
import C from 'clipper-lib';
import type { Calle, Edificio, Pegable, Poligono, Punto, Rumbo, Semaforo } from './tipos.ts';
import { caja, dentro, distanciaASegmento, r1 } from './plano.ts';

const ESCALA = 1000;          // Clipper trabaja con enteros: milímetros
const SUELO = 90;             // el suelo cubre la caja del límite + 90 m (como geometriaSuelo)
const FRANJA = 0.5;           // acera mínima junto a un edificio
const ESQUIRLA = 0.4;         // se quitan las lenguas de calzada de menos de 0,8 m de ancho
const AGUJA = 0.25;           // ni islas ni puntas de acera de menos de 0,5 m de ancho
const LIMPIEZA = 0.05;
const AREA_MINIMA = 0.5;
const SUELTA = 40;            // m²: un trozo de calzada más pequeño y sin unir a ninguna otra es el resto de un acceso, no una calle
const ISLA = 0.8;             // radio de la isla de un poste
const UNIR = 1.6;             // con el borde más cerca que esto no hay isla: la acera se ensancha hasta el poste
const ENSANCHE = 0.45;        // cuánta acera le queda alrededor en ese caso
const ROCE = 0.15;            // también para un poste de la acera a menos de esto del borde
const SEMAFORO = { paso: 0.1, margen: 0.3, maximo: 15, separacion: 0.6 };

type P = { X: number; Y: number };
type Rutas = P[][];

const ruta = (l: Punto[]): P[] => l.map(([x, z]) => ({ X: Math.round(x * ESCALA), Y: Math.round(z * ESCALA) }));
/** En metros con un decimal, sin los puntos que al redondear repiten el anterior. */
const anillo = (r: P[]): Punto[] =>
 r.map((p): Punto => [r1(p.X / ESCALA), r1(p.Y / ESCALA)]).filter((p, i, l) => { const q = l[(i + 1) % l.length]; return p[0] !== q[0] || p[1] !== q[1]; });
const area = (r: Punto[]) => Math.abs(r.reduce((s, [x, z], i) => { const [u, w] = r[(i + 1) % r.length]; return s + x * w - u * z; }, 0)) / 2;
const vale = (r: Punto[]) => r.length > 2 && area(r) >= AREA_MINIMA;
const { ctUnion: UNION, ctDifference: RESTA, ctIntersection: CORTE } = C.ClipType;
const { etOpenRound: ABIERTA, etClosedPolygon: CERRADA } = C.EndType;

function operar(tipo: number, a: Rutas, b: Rutas = []): Rutas {
 const c = new C.Clipper(), r: Rutas = [];
 c.AddPaths(a, C.PolyType.ptSubject, true);
 if (b.length) c.AddPaths(b, C.PolyType.ptClip, true);
 c.Execute(tipo, r, C.PolyFillType.pftNonZero, C.PolyFillType.pftNonZero);
 return r;
}

function ensanchar(rutas: Rutas, metros: number, fin: number): Rutas {
 const o = new C.ClipperOffset(2, 0.05 * ESCALA), r: Rutas = [];
 o.AddPaths(rutas, C.JoinType.jtRound, fin);
 o.Execute(r, metros * ESCALA);
 return r;
}

const limpiar = (rutas: Rutas): Rutas =>
 (C.Clipper.CleanPolygons(rutas, LIMPIEZA * ESCALA) as Rutas).filter(r => r.length > 2 && Math.abs(C.Clipper.Area(r)) >= AREA_MINIMA * ESCALA ** 2);

/** a − b como polígonos con sus huecos (con el árbol: hay calles dentro de manzanas, y los huecos se anidan). */
function restarEnPoligonos(a: Rutas, b: Rutas): Poligono[] {
 const c = new C.Clipper(), arbol = new C.PolyTree();
 c.AddPaths(a, C.PolyType.ptSubject, true);
 if (b.length) c.AddPaths(b, C.PolyType.ptClip, true);
 c.Execute(RESTA, arbol, C.PolyFillType.pftNonZero, C.PolyFillType.pftNonZero);
 return (C.JS.PolyTreeToExPolygons(arbol) as { outer: P[]; holes: Rutas }[]).map(e => [e.outer, ...e.holes].map(anillo)).filter(p => vale(p[0])).map(p => p.filter(vale));
}

/** Sin los trozos sueltos (con sus islas) de menos de SUELTA m²: serían un boquete en la acera. */
function sinSueltas(calzada: Rutas): Rutas {
 const c = new C.Clipper(), arbol = new C.PolyTree();
 c.AddPaths(calzada, C.PolyType.ptSubject, true);
 c.Execute(UNION, arbol, C.PolyFillType.pftNonZero, C.PolyFillType.pftNonZero);
 const sueltas = (C.JS.PolyTreeToExPolygons(arbol) as { outer: P[]; holes: Rutas }[]).map(e => e.outer).filter(r => Math.abs(C.Clipper.Area(r)) < SUELTA * ESCALA ** 2);
 return sueltas.length ? operar(RESTA, calzada, sueltas) : calzada;
}

const rectangulo = ([[x0, z0], [x1, z1]]: [Punto, Punto]): Rutas => [ruta([[x0, z0], [x1, z0], [x1, z1], [x0, z1]])];
const viario = (calles: Calle[]): Rutas => operar(UNION, calles.flatMap(c => ensanchar([ruta(c.eje)], c.ancho / 2, ABIERTA)));

/** El punto del borde de la calzada más cercano a p, y a qué distancia está. */
function borde(calzada: Punto[][], p: Punto): { q: Punto; d: number } {
 let mejor = { q: p, d: Infinity };
 for (const r of calzada)
  for (let i = 0; i < r.length; i++) {
   const a = r[i], b = r[(i + 1) % r.length];
   const d = distanciaASegmento(p, a, b);
   if (d >= mejor.d) continue;
   const vx = b[0] - a[0], vz = b[1] - a[1], l2 = vx * vx + vz * vz;
   const t = l2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * vx + (p[1] - a[1]) * vz) / l2)) : 0;
   mejor = { q: [a[0] + vx * t, a[1] + vz * t], d };
  }
 return mejor;
}

/**
 * Hacia dónde puede salir de la calzada, a lo largo de su paso. El de peatones solo retrocede (mira a la acera de enfrente,
 * donde está su pareja: acercarse los juntaría en el mismo lado); el de coches, a su derecha y, si ahí no hay sitio, a la izquierda.
 */
const salidas = (s: Semaforo): Rumbo[] => (s.peatones !== null ? [s.peatones + Math.PI] : [(s.coches ?? 0) + Math.PI / 2, (s.coches ?? 0) - Math.PI / 2]);

/** Dentro de la calzada (par-impar sobre sus anillos). */
const enCalzada = (calzada: Punto[][], p: Punto) => calzada.reduce((d, r) => (dentro(p, r) ? !d : d), false);

export function calcularAceras(z: { limite: Punto[]; edificios: Edificio[]; calles: Calle[]; pegables: Pegable[] }): { aceras: Poligono[]; peatonales: Poligono[]; pegables: Pegable[] } {
 const plantas = z.edificios.map(e => { const r = ruta(e.planta.slice(0, -1)); return C.Clipper.Orientation(r) ? r : r.reverse(); });
 const edificios = plantas.length ? ensanchar(operar(UNION, plantas), FRANJA, CERRADA) : [];
 // Un metro menos que el suelo, para que la calzada nunca toque su borde y sea siempre un hueco.
 const recorte = rectangulo(caja(z.limite, SUELO - 1));
 const bruta = operar(CORTE, operar(RESTA, viario(z.calles.filter(c => !c.peatonal)), edificios), recorte);
 const gruesa = ensanchar(ensanchar(bruta, -ESQUIRLA, CERRADA), ESQUIRLA + AGUJA, CERRADA);
 const calles = sinSueltas(limpiar(ensanchar(gruesa, -AGUJA, CERRADA)));
 const contorno = calles.map(anillo);

 // La posición de los semáforos es aproximada: el que cae en la calzada se lleva a la acera o isla más cercana de su paso.
 const ocupa = (p: Punto, yo: Pegable) => pegables.some(o => o !== yo && Math.hypot(o.p[0] - p[0], o.p[1] - p[1]) < SEMAFORO.separacion);
 const enEdificio = (p: Punto) => z.edificios.some(e => dentro(p, e.planta));
 const pegables = z.pegables.slice();
 const colocar = (o: Semaforo): Semaforo => {
  for (const r of salidas(o))
   for (let d = SEMAFORO.paso; d <= SEMAFORO.maximo; d += SEMAFORO.paso) {
    const en = (k: number): Punto => [r1(o.p[0] + Math.sin(r) * k), r1(o.p[1] + Math.cos(r) * k)];
    const p = en(d + SEMAFORO.margen);
    if (!enCalzada(contorno, en(d)) && !enCalzada(contorno, p) && dentro(p, z.limite) && !enEdificio(p) && !ocupa(p, o)) return { ...o, p };
   }
  return o; // sin sitio a mano: se queda y tendrá su isla
 };
 pegables.forEach((o, i) => { if (o.tipo === 'semaforo' && enCalzada(contorno, o.p)) pegables[i] = colocar(o); });

 const huecos = pegables.flatMap((o): Rutas => {
  if (o.tipo === 'senal' && o.soporte === 'pared') return [];
  const { q, d } = borde(contorno, o.p), dentroDe = enCalzada(contorno, o.p);
  if (!dentroDe && d >= ROCE) return [];
  return d < UNIR ? ensanchar([ruta([o.p, q])], ENSANCHE, ABIERTA) : ensanchar([ruta([o.p])], ISLA, ABIERTA);
 });
 const calzada = huecos.length ? limpiar(operar(RESTA, calles, operar(UNION, huecos))) : calles;
 return {
  aceras: restarEnPoligonos(rectangulo(caja(z.limite, SUELO)), calzada),
  peatonales: restarEnPoligonos(operar(CORTE, viario(z.calles.filter(c => c.peatonal)), recorte), calzada),
  pegables,
 };
}

/** El contorno convexo de unos puntos. */
function envoltura(puntos: Punto[]): Punto[] {
 const l = [...puntos].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
 const media = (lista: Punto[]) => {
  const r: Punto[] = [];
  for (const p of lista) {
   while (r.length > 1) { const a = r[r.length - 2], b = r[r.length - 1]; if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0) break; r.pop(); }
   r.push(p);
  }
  return r.slice(0, -1);
 };
 return [...media(l), ...media(l.reverse())];
}

/** El eje de la calle más cercano a p: la calle, el punto y el sentido de ese tramo. */
export function ejeCercano(calles: Calle[], p: Punto): { calle: Calle; q: Punto; u: Punto; d: number } {
 let mejor: ReturnType<typeof ejeCercano> | null = null;
 for (const calle of calles) for (let i = 0; i + 1 < calle.eje.length; i++) {
  const a = calle.eje[i], b = calle.eje[i + 1], vx = b[0] - a[0], vz = b[1] - a[1], l = Math.hypot(vx, vz);
  if (!l) continue;
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * vx + (p[1] - a[1]) * vz) / (l * l))), q: Punto = [a[0] + vx * t, a[1] + vz * t], d = Math.hypot(p[0] - q[0], p[1] - q[1]);
  if (!mejor || d < mejor.d) mejor = { calle, q, u: [vx / l, vz / l], d };
 }
 if (!mejor) throw new Error('Una zona sin calles');
 return mejor;
}

/**
 * Las aceras sin las bandas de aparcamiento de las calles con tráfico, ni lo que quede entre ellas y la calzada: el ancho de la calzada es una
 * estimación, y la banda dice hasta dónde llega de verdad. Los postes conservan su isla. En las peatonales, de un solo nivel, no se toca nada.
 */
export function abrirBandas(z: { aceras: Poligono[]; peatonales: Poligono[]; calles: Calle[]; pegables: Pegable[] }, bandas: Punto[][]): { aceras: Poligono[]; peatonales: Poligono[] } {
 const centro = (b: Punto[]): Punto => [b.reduce((s, p) => s + p[0], 0) / b.length, b.reduce((s, p) => s + p[1], 0) / b.length];
 const quitar = bandas.flatMap(b => {
  const { calle } = ejeCercano(z.calles, centro(b));
  return calle.peatonal ? [] : [ruta(envoltura([...b, ...b.map(p => ejeCercano([calle], p).q)]))];
 });
 const islas = z.pegables.flatMap(o => (o.tipo === 'senal' && o.soporte === 'pared' ? [] : ensanchar([ruta([o.p])], ISLA, ABIERTA)));
 const derecha = (r: P[]) => (C.Clipper.Orientation(r) ? r : r.reverse());
 const corte = operar(RESTA, operar(UNION, quitar.map(derecha)), operar(UNION, islas));
 const rutas = (l: Poligono[]) => l.flatMap(([fuera, ...huecos]) => [derecha(ruta(fuera)), ...huecos.map(h => derecha(ruta(h)).reverse())]);
 return { aceras: restarEnPoligonos(rutas(z.aceras), corte), peatonales: restarEnPoligonos(rutas(z.peatonales), corte) };
}
