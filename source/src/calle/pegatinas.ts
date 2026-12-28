// Las pegatinas de señales, farolas y semáforos: 10 × 10 cm de papel blanco con la firma, dobladas sobre su superficie.
// Todas las cercanas van en una sola malla, con las firmas en las casillas de un atlas. Solo se ven a pie de calle:
// se funden las que están a CERCA m y se rehace al moverse más de MOVERSE, así que hasta 40 m están
// siempre y alguna se ve hasta 60.
import * as THREE from 'three';
import type { Pegable, Punto } from '../../datos/lib/tipos.ts';
import { dosTonos } from './estilo.ts';
import type { Pegatina } from './guardado.ts';
import { FAROLA, POSTE_SENAL, SEGMENTOS, SEMAFORO } from './objetos.ts';
import { TONO_PAPEL } from './posteres.ts';
import { LADO_PEGATINA, type Cilindro, type Plana, type SitioObjeto, type Superficie, esquinas, puntoDe, superficies } from './superficies.ts';
import { LLANO, type Terreno } from './terreno.ts';

/** Una hoja de `lado` px con casillas de 128; `pintar` dibuja la firma en su casilla y llama a `listo` al cargar la imagen. */
export type AtlasFirmas = { textura: THREE.Texture; pintar(casilla: number, firma: string, listo: () => void): void; dispose(): void };
export type FabricaAtlas = (lado: number, tinta: string) => AtlasFirmas;

const CERCA = 50, MOVERSE = 10;
const CASILLA = 128, MARGEN_FIRMA = 12, FILO = 2, MARGEN_FILO = 3;
const LADOS = [512, 1024, 2048], FIRMAS_MAX = (2048 / CASILLA) ** 2;
/** Los postes se dibujan como prismas de SEGMENTOS lados, con una arista en el ángulo 0. */
const ANGULO_LADO = 2 * Math.PI / SEGMENTOS;
const SEPARACION = 0.001, CAPA = 0.0005;
const SOLAPE = 0.13; // girada 15°, la caja de la pegatina mide 12,2 cm: más lejos que esto no se tocan
/** La vista previa: algo transparente, sobre una hoja de tinta que asoma 1 cm. */
const PREVIA = { opacidad: 0.82, marco: 0.01, sobreMarco: 0.001 };

/** Dónde cae una casilla (por filas, desde arriba a la izquierda) en las UV del atlas: u0, v0, u1, v1. */
function uvDe(casilla: number, lado: number): [number, number, number, number] {
 const n = lado / CASILLA, x = casilla % n, y = Math.floor(casilla / n);
 return [x / n, 1 - (y + 1) / n, (x + 1) / n, 1 - y / n];
}

export const atlasDeLienzo: FabricaAtlas = (lado, tinta) => {
 const lienzo = document.createElement('canvas');
 lienzo.width = lienzo.height = lado;
 const c = lienzo.getContext('2d')!, n = lado / CASILLA;
 c.fillStyle = '#ffffff';
 c.fillRect(0, 0, lado, lado);
 const textura = new THREE.CanvasTexture(lienzo);
 textura.colorSpace = THREE.SRGBColorSpace;
 textura.anisotropy = 8;
 const imagenes = new Map<number, HTMLImageElement>();
 const dibujar = (casilla: number, img: HTMLImageElement | null) => {
  const x = (casilla % n) * CASILLA, y = Math.floor(casilla / n) * CASILLA;
  c.fillStyle = '#ffffff';
  c.fillRect(x, y, CASILLA, CASILLA);
  if (img?.naturalWidth && img.naturalHeight) {
   const hueco = CASILLA - 2 * MARGEN_FIRMA, k = Math.min(hueco / img.naturalWidth, hueco / img.naturalHeight);
   const w = img.naturalWidth * k, h = img.naturalHeight * k;
   c.drawImage(img, x + (CASILLA - w) / 2, y + (CASILLA - h) / 2, w, h);
  }
  const d = MARGEN_FILO + FILO / 2;
  c.strokeStyle = tinta;
  c.lineWidth = FILO;
  c.strokeRect(x + d, y + d, CASILLA - 2 * d, CASILLA - 2 * d);
  textura.needsUpdate = true;
 };
 return {
  textura,
  pintar(casilla, firma, listo) {
   const anterior = imagenes.get(casilla);
   if (anterior) anterior.onload = null; // la casilla ya es de otra firma
   const img = new Image();
   imagenes.set(casilla, img);
   img.onload = () => { dibujar(casilla, img); listo(); };
   img.src = firma;
   dibujar(casilla, null);
  },
  dispose() {
   for (const img of imagenes.values()) img.onload = null;
   imagenes.clear();
   textura.dispose();
  },
 };
};

type Hoja = { pos: number[]; nor: number[]; uv: number[]; indices: number[] };

/** Un punto de la pegatina: `x`, `y` en metros de la cara (en un cilindro, x es el arco), y `a`, `b` de 0 a 1 dentro de ella. */
type Vertice = { x: number; y: number; a: number; b: number };

/** Lo que queda de un polígono convexo a un lado de la vertical x = `corte` (`lado` 1: a la derecha; −1: a la izquierda). */
function recortar(poligono: Vertice[], corte: number, lado: 1 | -1): Vertice[] {
 const r: Vertice[] = [];
 poligono.forEach((p, i) => {
  const q = poligono[(i + 1) % poligono.length], dp = (p.x - corte) * lado, dq = (q.x - corte) * lado;
  if (dp >= 0) r.push(p);
  if (dp * dq >= 0) return;
  const t = dp / (dp - dq), entre = (m: number, n: number) => m + t * (n - m);
  r.push({ x: corte, y: entre(p.y, q.y), a: entre(p.a, q.a), b: entre(p.b, q.b) });
 });
 return r;
}

const areaDe = (poligono: Vertice[]) => poligono.reduce((s, p, i) => { const q = poligono[(i + 1) % poligono.length]; return s + p.x * q.y - q.x * p.y; }, 0) / 2;

/** Corta el cuadrado por las aristas del poste: cada trozo va plano sobre su lado del prisma, así que las capas son paralelas y nunca se cruzan. */
function enCilindro(c: Cilindro, cuadrado: Vertice[], fuera: number): { trozo: Vertice[]; punto: (p: Vertice) => Punto; normal: (p: Vertice) => Punto }[] {
 const ancho = c.r * ANGULO_LADO, xs = cuadrado.map(p => p.x), r = c.r + fuera / Math.cos(ANGULO_LADO / 2);
 const arista = (k: number): Punto => [c.eje[0] + Math.sin(k * ANGULO_LADO) * r, c.eje[1] + Math.cos(k * ANGULO_LADO) * r];
 const trozos = [];
 for (let k = Math.floor(Math.min(...xs) / ancho); k * ancho < Math.max(...xs); k++) {
  const trozo = recortar(recortar(cuadrado, k * ancho, 1), (k + 1) * ancho, -1);
  if (areaDe(trozo) < 1e-10) continue; // solo roza la arista
  const [x0, z0] = arista(k), [x1, z1] = arista(k + 1);
  trozos.push({
   trozo,
   punto: (p: Vertice): Punto => { const t = p.x / ancho - k; return [x0 + t * (x1 - x0), z0 + t * (z1 - z0)]; },
   normal: (p: Vertice): Punto => [Math.sin(p.x / c.r), Math.cos(p.x / c.r)], // como las del poste
  });
 }
 return trozos;
}

/** En una cara plana, el cuadrado entero. La derecha, mirándola de frente, es [nz, −nx]. */
function enPlana(c: Plana, cuadrado: Vertice[], fuera: number): ReturnType<typeof enCilindro> {
 const [nx, nz] = c.normal, [x, , z] = c.centro;
 return [{ trozo: cuadrado, punto: p => [x + nz * p.x + nx * fuera, z - nx * p.x + nz * fuera], normal: () => c.normal }];
}

/**
 * Vértices de una pegatina pegada a lo que se dibuja: a los lados del prisma del poste, o a la cara plana.
 * `pie`: la altura del terreno al pie del objeto. `fuera`: metros por fuera de la superficie. `uv`: u0, v0, u1, v1.
 */
export function hoja(s: SitioObjeto, pie: number, fuera: number, uv: [number, number, number, number], lado = LADO_PEGATINA): Hoja {
 const h: Hoja = { pos: [], nor: [], uv: [], indices: [] };
 const p = s.superficie, k = lado / LADO_PEGATINA, x0 = p.tipo === 'cilindro' ? s.u * p.r : s.u, y0 = p.tipo === 'cilindro' ? 0 : p.centro[1];
 const cuadrado = esquinas(s).map(([x, y], i): Vertice => ({ x: x0 + (x - x0) * k, y: s.v + (y - s.v) * k, a: i === 1 || i === 2 ? 1 : 0, b: i >= 2 ? 1 : 0 }));
 for (const { trozo, punto, normal } of p.tipo === 'cilindro' ? enCilindro(p, cuadrado, fuera) : enPlana(p, cuadrado, fuera)) {
  const base = h.pos.length / 3;
  for (const v of trozo) {
   const [x, z] = punto(v), [nx, nz] = normal(v);
   h.pos.push(x, pie + y0 + v.y, z);
   h.nor.push(nx, 0, nz);
   h.uv.push(uv[0] + v.a * (uv[2] - uv[0]), uv[1] + v.b * (uv[3] - uv[1]));
  }
  for (let i = 2; i < trozo.length; i++) h.indices.push(base, base + i - 1, base + i); // antihorario visto desde fuera
 }
 return h;
}

/** Junta varias hojas en una geometría, en el mismo orden. */
function geometriaDe(hojas: Hoja[]): THREE.BufferGeometry {
 const pos: number[] = [], nor: number[] = [], uv: number[] = [], indices: number[] = [];
 for (const h of hojas) {
  const base = pos.length / 3;
  pos.push(...h.pos); nor.push(...h.nor); uv.push(...h.uv);
  for (const i of h.indices) indices.push(base + i);
 }
 const g = new THREE.BufferGeometry();
 g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
 g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
 g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
 g.setIndex(indices);
 return g;
}

/** El radio del cilindro en el que está, o 0 si es una cara plana. */
function radioDe(p: Pegatina): number {
 if (p.parte === 'base') return FAROLA.rBase;
 if (p.parte === 'columna') return FAROLA.rColumna;
 if (p.parte === 'poste') return p.objeto.startsWith('semaforo:') ? SEMAFORO.r : POSTE_SENAL;
 return 0;
}

/** Para cada pegatina, su capa: 0 si no tapa a ninguna anterior de la misma cara; si no, una más que la más alta de las que tapa. */
export function capasPegatinas(lista: Pegatina[]): Map<string, number> {
 const r = new Map<string, number>(), porCara = new Map<string, Pegatina[]>();
 for (const p of lista) {
  const clave = `${p.objeto}|${p.parte}|${p.cara}`, radio = radioDe(p);
  let anteriores = porCara.get(clave);
  if (!anteriores) porCara.set(clave, anteriores = []);
  let capa = 0;
  for (const q of anteriores) {
   const du = p.u - q.u, ancho = radio ? Math.abs(Math.atan2(Math.sin(du), Math.cos(du))) * radio : Math.abs(du);
   if (ancho < SOLAPE && Math.abs(p.v - q.v) < SOLAPE) capa = Math.max(capa, r.get(q.id)! + 1);
  }
  r.set(p.id, capa);
  anteriores.push(p);
 }
 return r;
}

type Puesta = { p: Pegatina; sitio: SitioObjeto; pie: number; centro: Punto; capa: number };
type Vista = { malla: THREE.Mesh; atlas: AtlasFirmas; imagen: string; materiales: THREE.Material[] };

export class Pegatinas {
 private raiz: THREE.Group;
 private tinta: string;
 private fabrica: FabricaAtlas;
 private alCambiar: () => void;
 private terreno: Terreno;
 private porId: Map<string, Pegable>;
 private caras = new Map<string, Superficie[]>();
 private lista: Pegatina[] = [];
 private firmas: Record<string, string> = {};
 private puestas: Puesta[] | null = null; // las de la lista que tienen dónde ir; null: por calcular
 private oculta: string | null = null;
 private desde: Punto | null = null;
 private hechoEn: Punto | null = null;    // desde dónde se eligieron las de la malla; null: hay que rehacerla
 private malla: THREE.Mesh | null = null;
 private tramos: { id: string; hasta: number }[] = []; // hasta qué triángulo de la malla (sin incluirlo) llega cada pegatina
 private material: THREE.MeshToonMaterial | null = null;
 private atlas: AtlasFirmas | null = null;
 private lado = 0;
 private casillas = new Map<string, number>();
 private vista: Vista | null = null;

 constructor(raiz: THREE.Group, pegables: Pegable[], tinta: string, fabrica: FabricaAtlas, alCambiar: () => void, terreno: Terreno = LLANO) {
  this.raiz = raiz; this.tinta = tinta; this.fabrica = fabrica; this.alCambiar = alCambiar; this.terreno = terreno;
  this.porId = new Map(pegables.map(o => [o.id, o]));
 }

 /** Las pegatinas que tiene que haber. Las de un objeto, parte o cara que ya no existe no se dibujan. */
 poner(lista: Pegatina[], firmas: Record<string, string>): void {
  this.lista = lista.slice();
  this.firmas = { ...firmas };
  this.puestas = null;
  this.cambiar();
 }

 /** Mientras se pega: esa pegatina no se dibuja hasta `mostrar()`. */
 ocultar(id: string): void { this.oculta = id; this.cambiar(); }
 mostrar(): void { this.oculta = null; this.cambiar(); }

 /** Dónde quedaría, antes de pegarla (no se puede tocar); null la quita. */
 previa(v: { sitio: SitioObjeto; firma: string; imagen: string } | null): void {
  const objeto = v && this.porId.get(v.sitio.superficie.objeto);
  if (!v || !objeto) this.quitarPrevia();
  else {
   const { sitio } = v, { objeto: id, parte, cara } = sitio.superficie;
   const capa = capasPegatinas([...this.lista, { id: '', firma: v.firma, objeto: id, parte, cara, u: sitio.u, v: sitio.v, giro: sitio.giro, fecha: '' }]).get('')!;
   const pie = this.terreno.cota(...objeto.p), fuera = SEPARACION + CAPA * capa;
   const marco = hoja(sitio, pie, fuera, [0, 0, 1, 1], LADO_PEGATINA + 2 * PREVIA.marco);
   const papel = hoja(sitio, pie, fuera + PREVIA.sobreMarco, [0, 0, 1, 1]);
   const geometria = geometriaDe([marco, papel]);
   geometria.addGroup(0, marco.indices.length, 0);
   geometria.addGroup(marco.indices.length, papel.indices.length, 1);
   if (this.vista?.imagen !== v.imagen) { this.quitarPrevia(); this.vista = this.crearVista(v.imagen); }
   const { malla } = this.vista!;
   malla.geometry.dispose();
   malla.geometry = geometria;
  }
  this.alCambiar();
 }

 /** null: desde el aire, todo oculto. Un punto: están todas las que quedan a 40 m o menos, y puede que alguna hasta 60. */
 ver(desde: Punto | null): void {
  this.desde = desde ? [desde[0], desde[1]] : null;
  if (!desde) this.quitarPrevia();
  else if (!this.hechoEn || Math.hypot(desde[0] - this.hechoEn[0], desde[1] - this.hechoEn[1]) > MOVERSE) this.reconstruir(desde);
  if (this.malla) this.malla.visible = !!desde;
 }

 /** La pegatina visible más cercana que corta el rayo. */
 tocada(rayo: THREE.Raycaster): { id: string; distancia: number } | null {
  if (!this.malla?.visible) return null;
  const [x] = rayo.intersectObject(this.malla, false);
  return x ? { id: this.tramos.find(t => x.faceIndex! < t.hasta)!.id, distancia: x.distance } : null;
 }

 destruir(): void {
  this.quitarPrevia();
  this.quitarMalla();
  this.quitarAtlas();
  this.material?.dispose();
  this.material = null;
 }

 /** Con otra lista u otra oculta, la malla se rehace: ya si se está en la calle, o al bajar. */
 private cambiar() {
  this.hechoEn = null;
  if (this.desde) this.reconstruir(this.desde);
  this.alCambiar();
 }

 private crearVista(imagen: string): Vista {
  const atlas = this.fabrica(CASILLA, this.tinta);
  atlas.pintar(0, imagen, () => { if (this.vista?.atlas === atlas) this.alCambiar(); });
  const materiales = [
   new THREE.MeshBasicMaterial({ color: this.tinta }),
   new THREE.MeshToonMaterial({ map: atlas.textura, gradientMap: dosTonos(), color: TONO_PAPEL, transparent: true, opacity: PREVIA.opacidad }),
  ];
  const malla = new THREE.Mesh(new THREE.BufferGeometry(), materiales);
  malla.name = 'previa';
  // la geometría cambia al moverla y va en coordenadas del mundo
  malla.matrixAutoUpdate = false;
  this.raiz.add(malla);
  return { malla, atlas, imagen, materiales };
 }

 private quitarPrevia() {
  const v = this.vista;
  if (!v) return;
  this.vista = null;
  this.raiz.remove(v.malla);
  v.malla.geometry.dispose();
  for (const m of v.materiales) m.dispose();
  v.atlas.dispose();
 }

 private quitarMalla() {
  if (!this.malla) return;
  this.raiz.remove(this.malla);
  this.malla.geometry.dispose();
  this.malla = null;
  this.tramos = [];
 }

 private quitarAtlas() {
  this.atlas?.dispose();
  this.atlas = null;
  this.lado = 0;
  this.casillas.clear();
 }

 /** Cada pegatina en su superficie, tal como se guardó. */
 private colocar(): Puesta[] {
  const capas = capasPegatinas(this.lista), puestas: Puesta[] = [];
  for (const p of this.lista) {
   const o = this.porId.get(p.objeto);
   if (!o) continue;
   let caras = this.caras.get(o.id);
   if (!caras) this.caras.set(o.id, caras = superficies(o));
   const superficie = caras.find(s => s.parte === p.parte && s.cara === p.cara);
   if (!superficie) continue;
   const sitio = { superficie, u: p.u, v: p.v, giro: p.giro }, { centro } = puntoDe(sitio, 0);
   puestas.push({ p, sitio, pie: this.terreno.cota(...o.p), centro: [centro[0], centro[2]], capa: capas.get(p.id)! });
  }
  return puestas;
 }

 /** Funde en una malla las que están a CERCA m, y deja en el atlas solo sus firmas (las de las más cercanas si no caben todas). */
 private reconstruir(desde: Punto) {
  this.hechoEn = [desde[0], desde[1]];
  this.quitarMalla();
  this.puestas ??= this.colocar();
  const lejos = (x: Puesta) => Math.hypot(x.centro[0] - desde[0], x.centro[1] - desde[1]);
  const cercanas = this.puestas.filter(x => x.p.id !== this.oculta && this.firmas[x.p.firma] && lejos(x) <= CERCA).sort((a, b) => lejos(a) - lejos(b));
  if (!cercanas.length) { this.quitarAtlas(); return; }
  const firmas = new Set<string>();
  for (const { p } of cercanas) if (firmas.size < FIRMAS_MAX) firmas.add(p.firma);
  this.repartir(firmas);
  // Las de encima, después: a partir de unos 29 m la profundidad ya no distingue dos capas, y a igual profundidad gana la última.
  const dibujadas = cercanas.filter(x => firmas.has(x.p.firma)).sort((a, b) => a.capa - b.capa);
  const hojas = dibujadas.map(x => hoja(x.sitio, x.pie, SEPARACION + CAPA * x.capa, uvDe(this.casillas.get(x.p.firma)!, this.lado)));
  let hasta = 0;
  this.tramos = dibujadas.map((x, i) => ({ id: x.p.id, hasta: hasta += hojas[i].indices.length / 3 }));
  this.malla = new THREE.Mesh(geometriaDe(hojas), this.material!);
  this.malla.name = 'pegatinas';
  this.malla.receiveShadow = true;
  this.malla.matrixAutoUpdate = false;
  this.raiz.add(this.malla);
 }

 /** Da casilla a cada firma. Si no caben en el atlas se hace uno mayor; si caben, solo se pintan las nuevas. */
 private repartir(firmas: Set<string>) {
  const lado = LADOS.find(l => (l / CASILLA) ** 2 >= firmas.size)!;
  if (!this.atlas || lado > this.lado) {
   this.quitarAtlas();
   this.atlas = this.fabrica(lado, this.tinta);
   this.lado = lado;
   this.material ??= new THREE.MeshToonMaterial({ gradientMap: dosTonos(), color: TONO_PAPEL, map: this.atlas.textura });
   this.material.map = this.atlas.textura;
  }
  const atlas = this.atlas;
  for (const f of this.casillas.keys()) if (!firmas.has(f)) this.casillas.delete(f);
  const usadas = new Set(this.casillas.values());
  let libre = 0;
  for (const f of firmas) {
   if (this.casillas.has(f)) continue;
   while (usadas.has(libre)) libre++;
   this.casillas.set(f, libre);
   atlas.pintar(libre++, this.firmas[f], () => { if (this.atlas === atlas) this.alCambiar(); });
  }
 }
}
