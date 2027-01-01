// Los graffitis en las fachadas: una hoja transparente por pieza, de lo que mida su zona, delante de los trazos de la pared y
// detrás de los pósters. Solo se ven a 150 m o menos de donde se está (o de lo que se mira desde el aire), como los pósters.
// Pueden ser de mucha gente y estar unas encima de otras: las más cercanas van enteras (cada lienzo son de 3 a 6 MB), las
// siguientes en pequeño (16 veces menos) y las demás no se dibujan ni gastan memoria.
import * as THREE from 'three';
import { AJUSTES } from './ajustes.ts';
import { esDelMetro } from './noviciado.ts';
import type { Obra } from './opiniones.ts';
import type { Edificio, Punto } from '../../datos/lib/tipos.ts';
import { subirTrozos, type Tarjeta, type Trozo } from './atlas.ts';
import { dosTonos, LUZ_PINTADA } from './estilo.ts';
import { esAlta, medidas, type Pieza, type Trazo } from './graffiti.ts';
import { enMundo, type Medidas, SEPARACION, type Sitio, type Tramo, tramoDe } from './pared.ts';
import { rociar, type Spray } from './spray.ts';
import { LLANO, type Terreno } from './terreno.ts';
import { CAPA_TRAZOS } from './trazos.ts';

const VISTA = 150;
const SOLTAR = 190;         // más lejos se suelta el lienzo (con margen, para no soltar y preparar en el borde)
export const DETRAS = 0.005;      // por detrás de los pósters
export const PX = 0.512;          // píxeles por milímetro: 2 m son 1024; como mucho (ver pxDe)
const PREPARAR_MS = 4;      // de cada fotograma, lo que se dedica a pintar piezas guardadas
const PREPARAR_COSTE = 1500; // y lo que se le manda a la tarjeta gráfica, que lo pinta después y no sale en el reloj (ver `coste`)
const ENTERAS = 12, PEQUENAS = 24, PEQUENA = 1 / 4; // cuántas van enteras, cuántas en pequeño y a qué escala de lado
const REPARTIR = 5;         // metros que hay que andar para volver a repartirlas
const YA_ENTERA = 0.5, YA_PEQUENA = 0.8; // las que ya tienen hoja cuentan como más cercanas: así ir y venir unos pasos no las rehace
const MISMA_PARED = 0.001;  // m: dos piezas a la misma distancia, una encima de otra
const MOTA = 0.8;           // lo opaco de las salpicaduras

/** Lo que le cuesta un trazo a la tarjeta, en puntos de línea repasados (unos 3 µs cada uno en una Intel); una mota es como un cuarto. */
const coste = (s: Spray) => (s.linea.length / 2) * s.pasadas.length + (s.motas.length + (s.salpicado?.motas.length ?? 0)) / 4;

/** Los píxeles por milímetro de una zona: PX, salvo que así pasara del tope de píxeles de una hoja. Se comparan áreas: las que caben dan PX exacto. */
export const pxDe = ({ ancho, alto }: Medidas): number => {
 const mm2 = ancho * alto * 1e6;
 return mm2 * PX * PX <= AJUSTES.extintor.pixeles ? PX : Math.sqrt(AJUSTES.extintor.pixeles / mm2);
};

/** El lienzo de una zona, en píxeles. Con el tope, hacia abajo: redondeando, los dos lados a la vez se podrían pasar. */
export const lienzoDe = (m: Medidas, escala: number) => {
 const px = pxDe(m), entero = px < PX ? Math.floor : Math.round;
 return { width: entero(m.ancho * 1000 * px * escala), height: entero(m.alto * 1000 * px * escala) };
};

/** Dónde cae en la zona un punto de su pared: mm desde el centro (x a la derecha mirando de frente); null si queda fuera. */
export function aZona(sitio: Sitio, p: THREE.Vector3): [number, number] | null {
 const { centro, normal } = enMundo(sitio.tramo, sitio.s, sitio.y, 0);
 const x = (p.x - centro[0]) * normal[1] - (p.z - centro[2]) * normal[0], y = p.y - centro[1], { ancho, alto } = medidas(sitio);
 return Math.abs(x) <= ancho / 2 && Math.abs(y) <= alto / 2 ? [x * 1000, y * 1000] : null;
}

/** La pintada de ese sitio, para la gente que la mira. */
export function obraDe(sitio: Sitio): Obra {
 const { tramo, s } = sitio, mide = medidas(sitio), { centro, normal } = enMundo(tramo, s, 0, 0);
 return { id: lugar(sitio), p: [centro[0], centro[2]], normal, ancho: mide.ancho, pie: centro[1] };
}

/** ¿Empieza en el nivel de la calle? La gente solo se para a mirar esas. Cuenta el borde de abajo: el centro de una alta pasa de la primera planta. */
export const aPieDeCalle = (sitio: Sitio): boolean => sitio.y - medidas(sitio).alto / 2 < AJUSTES.vertical.planta;

/** Al revés que aZona: el punto de la pared que está a (x, y) mm del centro de la zona. */
export function deZona(sitio: Sitio, x: number, y: number): THREE.Vector3 {
 const { centro, normal } = enMundo(sitio.tramo, sitio.s, sitio.y, SEPARACION);
 return new THREE.Vector3(centro[0] + (normal[1] * x) / 1000, centro[1] + y / 1000, centro[2] - (normal[0] * x) / 1000);
}

/** ¿Es `t` un chorro cortado que sigue al anterior? Mismo color y empieza donde aquel acabó (el que se está pintando, aún sin redondear). */
export const continua = (antes: Trazo | null | undefined, t: Trazo): boolean => {
 const g = AJUSTES.extintor.grosor;
 return !!antes && t.grosor === g && antes.grosor === g && antes.color === t.color && Math.abs(antes.puntos.at(-2)! - t.puntos[0]) <= 1 && Math.abs(antes.puntos.at(-1)! - t.puntos[1]) <= 1;
};

const juntar = (a: Trozo, b: Trozo): Trozo => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])];

/**
 * Todo lo que puede tocar un trazo al pintarlo, con dos píxeles de más por el suavizado del borde. Con `antes`, el mismo trazo
 * un momento antes: solo donde los dos difieren (al alargarlo, la punta). null si no hay nada. `px`: el pxDe de su zona.
 */
export function trozoDe(spray: Spray, lienzo: { width: number; height: number }, antes?: Spray, escala = 1, px = PX): Trozo | null {
 let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; // mm, con y hacia arriba
 const punto = (x: number, y: number, r: number) => { x0 = Math.min(x0, x - r); x1 = Math.max(x1, x + r); y0 = Math.min(y0, y - r); y1 = Math.max(y1, y + r); };
 let l = 0, m = 0, n = 0; // desde dónde difieren el recorrido, las motas y las manchas del borde
 const iguales = (a: Spray['motas'], b: Spray['motas']) => { let i = 0; while (i < a.length && i < b.length && a[i].every((v, k) => v === b[i][k])) i++; return i; };
 if (antes) {
  const a = antes.linea, b = spray.linea;
  while (l < a.length && l < b.length && a[l] === b[l]) l++;
  l = a.length === b.length && l === a.length ? l : Math.max(0, l - (l % 2) - 2); // el tramo que llega al primer punto distinto
  m = iguales(antes.motas, spray.motas);
  n = iguales(antes.salpicado?.motas ?? [], spray.salpicado?.motas ?? []);
 }
 for (const [q, otro] of [[spray, antes], [antes, spray]] as const) {
  if (!q) continue;
  const radio = Math.max(...q.pasadas.map(p => p.ancho)) / 2;
  for (let i = l; i < q.linea.length; i += 2) punto(q.linea[i], q.linea[i + 1], radio);
  for (let i = m; i < q.motas.length; i++) punto(...q.motas[i]);
  for (let i = n; i < (q.salpicado?.motas.length ?? 0); i++) punto(...q.salpicado!.motas[i]);
  q.chorretones.forEach((c, i) => {
   if (otro?.chorretones[i]?.every((v, k) => v === c[k])) return;
   const [x, y, largo, ancho] = c;
   punto(x, y, ancho); punto(x, y - largo, ancho);
  });
 }
 if (x0 > x1) return null;
 const en = (v: number, max: number) => Math.max(0, Math.min(max, v)), { width: w, height: h } = lienzo, k = px * escala;
 return [en(Math.floor(w / 2 + x0 * k) - 2, w), en(Math.floor(h / 2 - y1 * k) - 2, h), en(Math.ceil(w / 2 + x1 * k) + 2, w), en(Math.ceil(h / 2 - y0 * k) + 2, h)];
}

/** Pinta en `lienzo` un trazo de spray entero de una vez: así el borde flojo no se acumula y se ve igual al pintarlo que al recargar. `escala`: la del lienzo; `porMm`: el pxDe de su zona. */
export function pintarTrazo(c: CanvasRenderingContext2D, t: Trazo, lienzo: { width: number; height: number }, spray = rociar(t), escala = 1, porMm = PX): void {
 const k = porMm * escala, px = (x: number) => lienzo.width / 2 + x * k, py = (y: number) => lienzo.height / 2 - y * k;
 const { linea, pasadas, motas, chorretones, salpicado } = spray, punto = linea.length === 2;
 c.fillStyle = c.strokeStyle = t.color;
 c.lineCap = c.lineJoin = 'round';
 c.beginPath();
 if (!punto) c.moveTo(px(linea[0]), py(linea[1]));
 for (let i = 2; i < linea.length; i += 2) c.lineTo(px(linea[i]), py(linea[i + 1]));
 for (const { ancho, alfa } of pasadas) {
  c.globalAlpha = alfa;
  if (punto) { c.beginPath(); c.arc(px(linea[0]), py(linea[1]), (ancho * k) / 2, 0, Math.PI * 2); c.fill(); continue; }
  c.lineWidth = ancho * k;
  c.stroke();
 }
 const salpicar = (manchas: Spray['motas'], alfa: number) => {
  c.globalAlpha = alfa;
  c.beginPath();
  for (const [x, y, r] of manchas) {
   const X = px(x), Y = py(y), R = r * k;
   if (R < 1.4) { c.rect(X - R * 0.9, Y - R * 0.9, R * 1.8, R * 1.8); continue; } // tan pequeñas no se distinguen y cuestan mucho menos
   c.moveTo(X + R, Y); c.arc(X, Y, R, 0, Math.PI * 2);
  }
  c.fill();
 };
 salpicar(motas, MOTA);
 if (salpicado) salpicar(salpicado.motas, salpicado.alfa);
 c.globalAlpha = 1;
 for (const [x, y, largo, ancho] of chorretones) {
  const r = (ancho * k) / 2, X = px(x), Y = py(y), fin = py(y - largo);
  c.beginPath();
  c.moveTo(X - r * 0.7, Y); c.lineTo(X + r * 0.7, Y); c.lineTo(X + r * 0.6, fin); c.lineTo(X - r * 0.6, fin);
  c.moveTo(X + r, fin); c.arc(X, fin, r, 0, Math.PI * 2); // la gota
  c.fill();
 }
}

/** El que no cupo en el último fotograma, ya calculado. */
type Espera = { trazo: Trazo; spray: Spray };
/** Un lienzo que se está pintando, aparte del que se ve: de `trazos`, los `hechos` primeros. */
type Taller = { lienzo: HTMLCanvasElement; escala: number; trazos: Trazo[]; hechos: number; espera?: Espera };
/** Lo que queda por gastar de una vez, entre todas las piezas: hasta la hora `fin`, y de `coste`. El primer trazo cabe siempre. */
type Cupo = { fin: number; coste: number; van: number };
const cupoNuevo = (): Cupo => ({ fin: performance.now() + PREPARAR_MS, coste: PREPARAR_COSTE, van: 0 });
const lleno = (c: Cupo, mas = 0) => c.van > 0 && (c.van + mas > c.coste || performance.now() >= c.fin);
type Hoja = {
 id: string; sitio: Sitio; malla: THREE.Mesh; textura: THREE.CanvasTexture;
 /** Lo que se ve, a qué escala está y los trazos que tiene. */
 lienzo: HTMLCanvasElement; escala: number; pintados: string[];
 /** Todavía no ha estado entera nunca: no se ve. */
 aMedias: boolean;
 /** Lo que se ve tiene algún trazo que ya no está, o está ampliado de una pequeña: hay que pintarla otra vez. */
 sobra: boolean; borrosa: boolean;
 /** Le faltan trazos del final de la lista, que preparar() va pintando sobre lo que se ve. */
 atrasada: boolean; espera?: Espera;
 taller: Taller | null;
 /** Con un trazo en curso: lo terminado, para volver a pintarlo debajo en cada movimiento. */
 base: HTMLCanvasElement | null;
 /** El trazo en curso, tal como está pintado, y lo que ha cambiado en el lienzo desde que se subió a la tarjeta. */
 trazo: Trazo | null; curso: Spray | null; sucio: Trozo | null;
};

const firmas = new WeakMap<Trazo, string>();
/** Lo que distingue un trazo de otro. Los compartidos no cambian: basta su id. */
function firma(t: Trazo): string {
 if (t.id) return t.id;
 let f = firmas.get(t);
 if (!f) firmas.set(t, f = `${t.color}|${t.grosor}|${t.puntos.join()}`);
 return f;
}
const lugar = ({ tramo, s, y, ...mide }: Sitio) => { const { ancho, alto } = medidas(mide); return `${tramo.edificio}:${tramo.indice}:${s}:${y}:${ancho}x${alto}`; };
const mismoSitio = (p: Pieza, x: Sitio): boolean => {
 const a = medidas(p), b = medidas(x);
 return p.edificio === x.tramo.edificio && p.tramo === x.tramo.indice && p.s === x.s && p.y === x.y && a.ancho === b.ancho && a.alto === b.alto;
};
const lienzoNuevo = () => document.createElement('canvas');

export class Piezas {
 private raiz: THREE.Group;
 private porId: Map<string, Edificio>;
 private alCambiar: () => void;
 private crearLienzo: () => HTMLCanvasElement;
 /** Las que tiene que haber, por id y en orden: la última, encima. */
 private lista = new Map<string, { p: Pieza; orden: number }>();
 /** Dónde va cada una; null si su pared ya no existe o ahí no cabe. */
 private sitios = new Map<string, Sitio | null>();
 /** Lo que ve la gente: una por lugar, aunque haya varias piezas encima. */
 private obras = new Map<string, Obra>();
 private hojas = new Map<string, Hoja>();
 private desde: Punto | null = null;
 /** A qué escala va cada pieza que se dibuja, de la más cercana a la más lejana, y dónde se estaba al repartirlas. */
 private reparto = new Map<string, number>();
 private repartidoEn: Punto | null = null;
 /** La última en la que se ha pintado: va siempre entera, hasta que uno se aleje. */
 private pintada: string | null = null;
 private terreno: Terreno;

 constructor(raiz: THREE.Group, edificios: Edificio[], alCambiar: () => void, lienzo: () => HTMLCanvasElement = lienzoNuevo, terreno: Terreno = LLANO) {
  this.terreno = terreno;
  this.raiz = raiz; this.alCambiar = alCambiar; this.crearLienzo = lienzo;
  this.porId = new Map(edificios.map(e => [e.id, e]));
 }

 /** Las piezas que tiene que haber, la última encima. Las de una pared que ya no existe, o donde ya no caben, no se muestran. */
 poner(lista: Pieza[]): void {
  this.lista = new Map(lista.map((p, orden) => [p.id, { p, orden }]));
  this.actualizar();
  this.alCambiar();
 }

 /** Se ha pintado algo desde la última vez que se miró (lo apaga quien lo mira). */
 pintando = false;

 /** El trazo que se está pintando en la pieza `id` (sin guardar); null lo quita. Si la pieza aún no está en la lista, se ve hasta entonces. */
 enCurso(id: string, sitio: Sitio, t: Trazo | null): void {
  if (t) this.pintando = true;
  let h = this.hojas.get(id);
  if (!t) {
   if (h?.base) { this.componer(h, null); h.base = null; }
   if (h && !this.lista.has(id)) this.quitar(h);
   this.alCambiar();
   return;
  }
  const p = this.lista.get(id)?.p;
  if (h?.aMedias && h.escala !== 1) { this.quitar(h); h = undefined; }
  if (!h) {
   h = this.crear(id, sitio, 1);
   h.aMedias = !!p;
  } else if (h.escala !== 1) this.escalar(h, 1);
  if (h.aMedias && p) this.trabajar(h, p, Infinity, Infinity);
  if (!h.base) {
   h.base = this.nuevoLienzo(h.sitio, 1);
   this.ctx(h.base).drawImage(h.lienzo, 0, 0);
   this.pintada = id;
   this.repartir();
  }
  this.componer(h, t);
  this.alCambiar();
 }

 /** Las pintadas terminadas a `radio` metros o menos de p. */
 cerca(p: Punto, radio: number): Obra[] {
  return [...this.obras.values()].filter(o => Math.hypot(o.p[0] - p[0], o.p[1] - p[1]) <= radio);
 }

 /** Qué se enseña: lo de la calle, lo del metro o, en la escalera, los dos. */
 nivel = { calle: true, metro: false };

 ver(desde: Punto | null, nivel = this.nivel): void {
  if (nivel.calle !== this.nivel.calle || nivel.metro !== this.nivel.metro) { this.nivel = nivel; this.repartidoEn = null; }
  this.desde = desde ? [desde[0], desde[1]] : null;
  const r = this.repartidoEn;
  if (desde && (!r || Math.hypot(desde[0] - r[0], desde[1] - r[1]) > REPARTIR)) {
   if (this.pintada && !this.hojas.get(this.pintada)?.base) this.pintada = null;
   this.repartir();
  }
  for (const h of this.hojas.values()) h.malla.visible = this.seVe(h);
 }

 /**
  * Decide a qué escala va cada pieza: la que se está pintando y las más cercanas, enteras; las siguientes, en pequeño; el resto,
  * sin hoja. Las que se quedan pequeñas encogen ya; las que crecen se siguen viendo como estaban hasta que preparar() las acabe.
  */
 private repartir() {
  const { desde } = this;
  if (!desde) { this.repartidoEn = null; return; } // al volver a mirar
  this.repartidoEn = desde;
  const van: { id: string; d: number; orden: number; donde: string }[] = [], ventaja = new Map<string, number>();
  let enteras = ENTERAS, pequenas = PEQUENAS;
  const peso = (s: Sitio) => (esAlta(s) ? 2 : 1); // una alta cuenta como dos: su lienzo llega al tope
  for (const [id, { orden }] of this.lista) {
   const sitio = this.sitios.get(id);
   if (!sitio) continue;
   const d = this.aDistancia(sitio);
   const h = this.hojas.get(id);
   if (d > (h ? SOLTAR : VISTA)) continue;
   // La ventaja es del lugar, no de la pieza: donde hay varias, manda siempre la de encima. A las que ya no se ven no les toca.
   const donde = lugar(sitio);
   if (h && d <= VISTA) ventaja.set(donde, Math.min(ventaja.get(donde) ?? 1, h.escala === 1 ? YA_ENTERA : YA_PEQUENA));
   van.push({ id, d: id === this.pintada ? -1 : d, orden, donde });
  }
  for (const x of van) if (x.d > 0) x.d *= ventaja.get(x.donde) ?? 1;
  for (const h of this.hojas.values()) if (h.base && !this.lista.has(h.id)) enteras -= peso(h.sitio); // recién empezada: aún no está en la lista
  van.sort((a, b) => a.d - b.d || b.orden - a.orden); // en el mismo lugar, antes la de encima
  this.reparto = new Map();
  for (const { id } of van) {
   const n = peso(this.sitios.get(id)!);
   if (n <= enteras) { enteras -= n; this.reparto.set(id, 1); continue; }
   enteras = 0; // en cuanto una no cabe entera, ninguna de más lejos va entera
   if (n > pequenas) break;
   pequenas -= n;
   this.reparto.set(id, PEQUENA);
  }
  for (const h of this.hojas.values()) {
   if (h.base) continue; // se está pintando: ya va entera
   const escala = this.reparto.get(h.id);
   if (!escala || (h.aMedias && h.escala !== escala)) { this.quitar(h); continue; }
   if (h.escala > escala) this.escalar(h, escala); // si crece, la rehace preparar()
   if (h.taller && h.taller.escala !== escala) h.taller = null;
  }
 }

 /**
  * Prepara la pieza a la vista más cercana que falte o haya que rehacer, trazo a trazo y como mucho PREPARAR_MS por fotograma:
  * una muy pintada tarda más que un fotograma entero. Se ve cuando está acabada; hasta entonces, lo que hubiera. Devuelve si
  * queda algo por hacer.
  */
 preparar(): boolean {
  if (!this.desde) return false;
  let toca: string | null = null, faltan = 0;
  for (const id of this.reparto.keys()) {
   const h = this.hojas.get(id);
   if (h && !this.falta(h) || this.aDistancia(this.sitios.get(id)!) > VISTA) continue;
   faltan++;
   toca ??= id;
  }
  if (toca === null) return false;
  const { p } = this.lista.get(toca)!;
  let h = this.hojas.get(toca);
  if (!h) { h = this.crear(toca, this.sitios.get(toca)!, this.reparto.get(toca)!); h.aMedias = true; h.malla.visible = false; }
  if (h.atrasada && !this.rehacer(h)) this.ponerAlDia(h, p.trazos, cupoNuevo());
  else if (!this.trabajar(h, p, PREPARAR_MS, PREPARAR_COSTE)) return true;
  return faltan > 1 || this.falta(h);
 }

 /** Le queda trabajo a preparar(): no está acabada, o lo que se ve no es lo que toca. */
 private falta(h: Hoja): boolean {
  return h.atrasada || this.rehacer(h);
 }

 /** Hay que pintarla entera en otro lienzo: no basta con añadirle lo que le falte. */
 private rehacer(h: Hoja): boolean {
  return h.aMedias || h.sobra || h.borrosa || h.escala < (this.reparto.get(h.id) ?? h.escala);
 }

 /** La pieza visible más cercana que corta el rayo, de frente; si hay varias en la misma pared, la de encima. */
 tocada(rayo: THREE.Raycaster): { id: string; distancia: number } | null {
  let mejor: { id: string; distancia: number; orden: number } | null = null;
  for (const h of this.hojas.values()) {
   const suya = this.lista.get(h.id);
   if (!suya || !h.malla.visible) continue;
   const n = h.sitio.tramo.normal, normal = new THREE.Vector3(n[0], 0, n[1]);
   if (rayo.ray.direction.dot(normal) >= 0) continue;
   const p = rayo.ray.intersectPlane(new THREE.Plane().setFromNormalAndCoplanarPoint(normal, h.malla.position), new THREE.Vector3());
   if (!p || !aZona(h.sitio, p)) continue;
   const distancia = p.distanceTo(rayo.ray.origin), { orden } = suya, d = mejor ? distancia - mejor.distancia : -Infinity;
   if (d < -MISMA_PARED || (d <= MISMA_PARED && orden > mejor!.orden)) mejor = { id: h.id, distancia, orden };
  }
  return mejor && { id: mejor.id, distancia: mejor.distancia };
 }

 destruir(): void {
  for (const h of this.hojas.values()) this.quitar(h);
 }

 private seVe(h: Hoja): boolean {
  return !h.aMedias && this.aDistancia(h.sitio) <= VISTA;
 }

 /** Metros desde donde se está; infinito si no se enseña ninguna. */
 private aDistancia({ tramo, s, y }: Sitio): number {
  const d = this.desde;
  if (!d || !(esDelMetro(tramo.edificio) ? this.nivel.metro : this.nivel.calle)) return Infinity;
  const { centro } = enMundo(tramo, s, y, 0);
  return Math.hypot(centro[0] - d[0], centro[2] - d[1]);
 }

 private ctx(l: HTMLCanvasElement) { return l.getContext('2d')!; }

 private nuevoLienzo(sitio: Sitio, escala: number): HTMLCanvasElement {
  return Object.assign(this.crearLienzo(), lienzoDe(medidas(sitio), escala));
 }

 private texturaDe(lienzo: HTMLCanvasElement): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(lienzo);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
 }

 private crear(id: string, sitio: Sitio, escala: number): Hoja {
  const lienzo = this.nuevoLienzo(sitio, escala), { ancho, alto } = medidas(sitio), textura = this.texturaDe(lienzo);
  const material = new THREE.MeshToonMaterial({ map: textura, gradientMap: dosTonos(), transparent: true, depthWrite: false });
  material.color = LUZ_PINTADA;
  const malla = new THREE.Mesh(new THREE.PlaneGeometry(ancho, alto), material);
  const { centro, normal } = enMundo(sitio.tramo, sitio.s, sitio.y, SEPARACION - DETRAS);
  malla.position.set(...centro);
  malla.rotation.y = Math.atan2(normal[0], normal[1]);
  malla.receiveShadow = true;
  malla.layers.set(CAPA_TRAZOS); // sin contorno de cómic alrededor de la hoja
  malla.name = 'graffiti';
  const h: Hoja = { id, sitio, malla, textura, lienzo, escala, pintados: [], aMedias: false, sobra: false, borrosa: false, atrasada: false, taller: null, base: null, trazo: null, curso: null, sucio: null };
  malla.visible = this.seVe(h);
  this.ordenar(h);
  this.raiz.add(malla);
  this.hojas.set(id, h);
  return h;
 }

 /**
  * Todas están en el mismo plano y no tapan con la profundidad: manda el orden de la lista (la recién empezada, encima). Entre −1
  * y 0: después de los reflejos y de los trazos vistos desde el aire, y antes que lo demás transparente (la cola y la vista
  * previa de los pósters, alguien que se desvanece).
  */
 private ordenar(h: Hoja) { h.malla.renderOrder = this.ordenDe(h.id); }

 /** Su `renderOrder`. Entre dos seguidas caben un boceto (debajo de la suya) y sus fallos (encima): cada paso es de 1 / (piezas + 2). */
 ordenDe(id: string): number {
  const cuantas = this.lista.size;
  return ((this.lista.get(id)?.orden ?? cuantas) + 1) / (cuantas + 2) - 1;
 }

 /** Dónde está esa pieza; null si no hay ninguna con ese id o su pared ya no existe. */
 sitioDe(id: string): Sitio | null { return this.sitios.get(id) ?? null; }

 /** La pared de una pieza, también si no está puesta; null si ya no existe. */
 paredDe(p: Pick<Pieza, 'edificio' | 'tramo'>): Tramo | null { return tramoDe(this.porId, p.edificio, p.tramo, this.terreno); }

 private quitar(h: Hoja) {
  this.raiz.remove(h.malla);
  h.textura.dispose();
  h.malla.geometry.dispose();
  (h.malla.material as THREE.Material).dispose();
  this.hojas.delete(h.id);
 }

 /** Cambia el lienzo que se ve por otro, quizá de otro tamaño (una textura no puede cambiar de tamaño). */
 private cambiarLienzo(h: Hoja, lienzo: HTMLCanvasElement, escala: number) {
  h.textura.dispose();
  h.lienzo = lienzo; h.escala = escala; h.sucio = null;
  h.textura = (h.malla.material as THREE.MeshToonMaterial).map = this.texturaDe(lienzo);
 }

 /** Lo mismo que se ve, a otra escala. Al crecer queda borroso: hay que rehacerla. */
 private escalar(h: Hoja, escala: number) {
  const l = this.nuevoLienzo(h.sitio, escala), c = this.ctx(l);
  c.imageSmoothingQuality = 'high';
  c.drawImage(h.lienzo, 0, 0, l.width, l.height);
  h.borrosa = escala > h.escala;
  h.taller = null;
  this.cambiarLienzo(h, l, escala);
 }

 /** Pinta la pieza entera en un lienzo aparte, como mucho `ms` y `tope` de coste de una vez (pero siempre algún trazo), y al acabar la enseña. Devuelve si ha acabado. */
 private trabajar(h: Hoja, p: Pieza, ms: number, tope: number): boolean {
  const t0 = performance.now();
  // La que aún no se ha visto se pinta en su propio lienzo, y la que tiene un trazo en curso no cambia de tamaño: a la escala que ya tienen.
  const escala = h.base || h.aMedias ? h.escala : this.reparto.get(h.id) ?? h.escala;
  const t = h.taller ??= { lienzo: h.aMedias ? h.lienzo : this.nuevoLienzo(h.sitio, escala), escala, trazos: p.trazos, hechos: 0 }, c = this.ctx(t.lienzo);
  // Los que han llegado mientras tanto, si van detrás, también: así están ya en su sitio cuando se enseñe.
  if (t.trazos.length < p.trazos.length && t.trazos.every((x, i) => firma(x) === firma(p.trazos[i]))) t.trazos = p.trazos;
  for (let van = 0; t.hechos < t.trazos.length;) {
   const x = t.trazos[t.hechos], spray = t.espera?.trazo === x ? t.espera.spray : rociar(x, continua(t.trazos[t.hechos - 1], x)), suyo = coste(spray);
   if (van && van + suyo > tope) { t.espera = { trazo: x, spray }; return false; }
   van += suyo;
   t.espera = undefined;
   t.hechos++;
   pintarTrazo(c, x, t.lienzo, spray, t.escala, pxDe(medidas(h.sitio)));
   if (t.hechos < t.trazos.length && performance.now() - t0 >= ms) return false;
  }
  h.taller = null;
  const seVeian = h.pintados;
  h.pintados = t.trazos.map(firma);
  h.aMedias = h.borrosa = false;
  if (h.base) {
   h.base = t.lienzo;
   this.componer(h, h.trazo, [0, 0, h.lienzo.width, h.lienzo.height]);
  } else if (t.lienzo !== h.lienzo) this.cambiarLienzo(h, t.lienzo, t.escala);
  this.ponerAlDia(h, p.trazos, cupoNuevo(), new Set(seVeian)); // lo que haya llegado mientras tanto
  h.textura.needsUpdate = true;
  h.malla.visible = this.seVe(h);
  return true;
 }

 /** Lo que se ve = lo terminado (`base`) y, encima, el trazo en curso. */
 private componer(h: Hoja, t: Trazo | null, mas: Trozo | null = null) {
  const c = this.ctx(h.lienzo), spray = t && rociar(t, continua(this.lista.get(h.id)?.p.trazos.at(-1), t)), antes = h.curso, px = pxDe(medidas(h.sitio));
  h.trazo = t; h.curso = spray;
  // Solo donde el trazo ha cambiado: lo demás ya está pintado.
  let z = spray ? trozoDe(spray, h.lienzo, antes ?? undefined, 1, px) : antes && trozoDe(antes, h.lienzo, undefined, 1, px);
  if (mas) z = z ? juntar(z, mas) : mas;
  if (!z || z[2] <= z[0] || z[3] <= z[1]) return;
  const [x, y] = z, w = z[2] - x, a = z[3] - y;
  c.clearRect(x, y, w, a);
  c.drawImage(h.base!, x, y, w, a, x, y, w, a);
  if (t) {
   c.save();
   c.beginPath(); c.rect(x, y, w, a); c.clip();
   pintarTrazo(c, t, h.lienzo, spray!, 1, px);
   c.restore();
  }
  this.ensuciar(h, z);
 }

 private ensuciar(h: Hoja, z: Trozo) {
  h.sucio = h.sucio ? juntar(h.sucio, z) : z;
 }

 private retal: HTMLCanvasElement | null = null;

 /**
  * Sube a la tarjeta lo que ha cambiado de cada hoja que se ve, antes de dibujar. Subir la hoja entera (millón y medio de
  * píxeles) en cada movimiento del dedo costaba más que dibujar la calle.
  */
 subir(tarjeta: Tarjeta): void {
  for (const h of this.hojas.values()) {
   if (!h.sucio || !h.malla.visible) continue;
   const z = h.sucio;
   h.sucio = null;
   if (z[2] > z[0] && z[3] > z[1]) subirTrozos(tarjeta, h.textura, h.lienzo, [z], this.retal ??= this.crearLienzo());
  }
 }

 private actualizar() {
  const sitios = new Map<string, Sitio | null>();
  this.obras.clear();
  for (const [id, { p }] of this.lista) {
   let sitio = this.sitios.get(id);
   if (!sitio || !mismoSitio(p, sitio)) {
    const mide = medidas(p), t = tramoDe(this.porId, p.edificio, p.tramo, this.terreno);
    sitio = t && p.s >= mide.ancho / 2 && p.s <= t.largo - mide.ancho / 2 ? { tramo: t, s: p.s, y: p.y, ...mide } : null;
   }
   sitios.set(id, sitio);
   if (sitio && aPieDeCalle(sitio)) { const o = obraDe(sitio); this.obras.set(o.id, o); }
  }
  this.sitios = sitios;
  const cupo = cupoNuevo();
  for (const h of this.hojas.values()) {
   const p = this.lista.get(h.id)?.p;
   this.ordenar(h);
   // La que tiene un trazo en curso se queda hasta que se termine o se descarte, aunque aún no esté en la lista.
   if (!h.base && (!p || !sitios.get(h.id) || !mismoSitio(p, h.sitio))) { this.quitar(h); continue; }
   if (!p) continue;
   if (!h.aMedias) { this.ponerAlDia(h, p.trazos, cupo); continue; }
   // A medio preparar: si lo hecho vale, sigue con la lista nueva; si no, acaba la que tenía y luego se pone al día. Empezando otra
   // vez, una llena en la que no paran de pintar no llegaría a verse.
   const t = h.taller;
   if (t?.trazos.slice(0, t.hechos).every((x, i) => p.trazos[i] && firma(x) === firma(p.trazos[i]))) t.trazos = p.trazos;
  }
  this.repartir();
 }

 /**
  * Pinta sobre lo que se ve los trazos nuevos, que van al final. Si además falta o cambia alguno de los de antes (la pieza está
  * llena y ha desaparecido el primero), hay que rehacerla, y mientras tanto se queda como está. Pinta los que entren en `cupo`; los
  * demás, preparar(), en los fotogramas siguientes. Sin esperar: los que ya se veían (`seVeian`) y, si se está pintando aquí, el
  * último, que es el que se acaba de terminar. Si por eso alguno queda encima de otro que iba después, se rehace.
  */
 private ponerAlDia(h: Hoja, trazos: Trazo[], cupo: Cupo, seVeian?: Set<string>) {
  const van = trazos.map(firma), sigue = h.pintados.every((f, i) => f === van[i]);
  let desde = h.pintados.length;
  if (!sigue) {
   const tiene = new Set(h.pintados);
   for (desde = van.length; desde > 0 && !tiene.has(van[desde - 1]);) desde--;
   if (!desde) desde = van.length; // no queda nada de lo que había: no se mezcla con lo nuevo
  }
  h.sobra = !sigue;
  h.atrasada = false;
  if (desde >= van.length) return;
  const c = this.ctx(h.base ?? h.lienzo), px = pxDe(medidas(h.sitio));
  let z: Trozo | null = null, faltan = false;
  const nuevos: string[] = [];
  for (let i = desde; i < trazos.length; i++) {
   const t = trazos[i], ya = seVeian?.has(van[i]) || (!!h.base && i === trazos.length - 1);
   if (!ya && (faltan || lleno(cupo))) { faltan = true; continue; }
   const spray = h.espera?.trazo === t ? h.espera.spray : rociar(t, continua(trazos[i - 1], t)), cuesta = coste(spray);
   if (!ya && lleno(cupo, cuesta)) { h.espera = { trazo: t, spray }; faltan = true; continue; }
   h.espera = undefined;
   cupo.van += cuesta;
   if (faltan) h.sobra = true;
   nuevos.push(van[i]);
   const suyo = trozoDe(spray, h.lienzo, undefined, h.escala, px);
   pintarTrazo(c, t, h.lienzo, spray, h.escala, px);
   z = z && suyo ? juntar(z, suyo) : suyo ?? z;
  }
  h.pintados = [...h.pintados, ...nuevos];
  h.atrasada = faltan;
  if (h.base) this.componer(h, h.trazo, z); // lo nuevo ya está en la base: se copia de ahí
  else if (z) this.ensuciar(h, z);
 }
}
