// Las firmas de muchos en una sola textura: un lienzo con casillas iguales, cada una con su papel, su filo de tinta y una firma.
// Lo usan los pósters y las pegatinas. Al cambiar una casilla se sube a la tarjeta solo esa.
import * as THREE from 'three';

/** Cómo es el papel de una casilla, en píxeles: `margen` hasta la firma, `filo` de ancho y a `margenFilo` del borde. */
export type Papel = { fondo: string; tinta: string; margen: number; filo: number; margenFilo: number };
/** Lo que hace falta de Three.js para subir solo un trozo de una textura. */
export type Tarjeta = Pick<THREE.WebGLRenderer, 'getContext' | 'properties' | 'state'>;
/** Un trozo de un lienzo, en píxeles enteros: x0, y0, x1, y1 (con y hacia abajo). */
export type Trozo = [number, number, number, number];
/**
 * Una hoja de `lado` px con casillas de `casilla`. `pintar` deja en blanco la casilla, dibuja en ella la firma al cargar su imagen
 * y llama a `listo`; si la imagen falla, se queda en blanco. `subir`, antes de cada dibujo, lleva a la tarjeta lo que ha cambiado.
 */
export type AtlasFirmas = { textura: THREE.Texture; pintar(casilla: number, firma: string, listo: () => void): void; subir(t: Tarjeta): void; dispose(): void };
export type FabricaAtlas = (lado: number, casilla: number, papel: Papel) => AtlasFirmas;

/**
 * Sube a la tarjeta unos trozos de un lienzo, sin volver a subirlo entero. No hace nada si la textura todavía no está en la
 * tarjeta o va a subirse entera. `retal`: un lienzo cualquiera para recortarlos. No se usa copyTextureToTexture de Three.js:
 * pregunta su estado a la tarjeta en cada llamada, y eso obliga a esperarla.
 */
export function subirTrozos(tarjeta: Tarjeta, textura: THREE.Texture, lienzo: HTMLCanvasElement, trozos: Trozo[], retal: HTMLCanvasElement): void {
 const { __webglTexture: suya, __version: version } = tarjeta.properties.get(textura) as { __webglTexture?: WebGLTexture; __version?: number };
 if (!suya || version !== textura.version || !trozos.length) return;
 const gl = tarjeta.getContext() as WebGL2RenderingContext, { state } = tarjeta, c = retal.getContext('2d')!;
 state.bindTexture(gl.TEXTURE_2D, suya);
 state.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, textura.flipY);
 state.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, textura.premultiplyAlpha);
 state.pixelStorei(gl.UNPACK_ALIGNMENT, textura.unpackAlignment);
 state.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
 for (const [x, y, x1, y1] of trozos) {
  const w = x1 - x, a = y1 - y;
  Object.assign(retal, { width: w, height: a }); // cambiar el tamaño lo borra
  c.drawImage(lienzo, x, y, w, a, 0, 0, w, a);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, x, lienzo.height - y1, gl.RGBA, gl.UNSIGNED_BYTE, retal); // las texturas empiezan por abajo
 }
 gl.generateMipmap(gl.TEXTURE_2D);
 state.unbindTexture();
}

export const atlasDeLienzo: FabricaAtlas = (lado, casilla, { fondo, tinta, margen, filo, margenFilo }) => {
 const lienzo = document.createElement('canvas');
 lienzo.width = lienzo.height = lado;
 const c = lienzo.getContext('2d')!, n = lado / casilla;
 c.fillStyle = fondo;
 c.fillRect(0, 0, lado, lado);
 const textura = new THREE.CanvasTexture(lienzo);
 textura.colorSpace = THREE.SRGBColorSpace;
 textura.anisotropy = 8;
 const imagenes = new Map<number, HTMLImageElement>(), sucias = new Set<number>();
 let retal: HTMLCanvasElement | null = null;
 const esquina = (k: number): [number, number] => [(k % n) * casilla, Math.floor(k / n) * casilla];
 const dibujar = (k: number, img: HTMLImageElement | null) => {
  const [x, y] = esquina(k);
  c.fillStyle = fondo;
  c.fillRect(x, y, casilla, casilla);
  if (img?.naturalWidth && img.naturalHeight) {
   const hueco = casilla - 2 * margen, escala = Math.min(hueco / img.naturalWidth, hueco / img.naturalHeight);
   const w = img.naturalWidth * escala, h = img.naturalHeight * escala;
   c.drawImage(img, x + (casilla - w) / 2, y + (casilla - h) / 2, w, h);
  }
  const d = margenFilo + filo / 2;
  c.strokeStyle = tinta;
  c.lineWidth = filo;
  c.strokeRect(x + d, y + d, casilla - 2 * d, casilla - 2 * d);
  sucias.add(k);
 };
 return {
  textura,
  pintar(k, firma, listo) {
   const anterior = imagenes.get(k);
   if (anterior) anterior.onload = null; // la casilla ya es de otra firma
   const img = new Image();
   imagenes.set(k, img);
   img.onload = () => { dibujar(k, img); listo(); };
   img.src = firma;
   dibujar(k, null);
  },
  subir(tarjeta) {
   if (!sucias.size) return;
   const trozos = [...sucias].map((k): Trozo => { const [x, y] = esquina(k); return [x, y, x + casilla, y + casilla]; });
   sucias.clear();
   subirTrozos(tarjeta, textura, lienzo, trozos, retal ??= document.createElement('canvas'));
  },
  dispose() {
   for (const img of imagenes.values()) img.onload = null;
   imagenes.clear();
   textura.dispose();
  },
 };
};

/** Qué casilla del atlas tiene cada firma. El atlas se hace al repartir la primera vez. */
export class Casillas {
 private lados: number[];
 private casilla: number;
 private papel: Papel;
 private fabrica: FabricaAtlas;
 private alCambiar: () => void;
 private atlas: AtlasFirmas | null = null;
 private lado = 0;
 private suyas = new Map<string, number>();

 /** `lados`: los tamaños que puede tener el atlas, de menor a mayor. */
 constructor(lados: number[], casilla: number, papel: Papel, fabrica: FabricaAtlas, alCambiar: () => void) {
  this.lados = lados; this.casilla = casilla; this.papel = papel; this.fabrica = fabrica; this.alCambiar = alCambiar;
 }

 /** Cuántas firmas caben en el mayor. */
 get tope(): number { return (this.lados.at(-1)! / this.casilla) ** 2; }
 get textura(): THREE.Texture | null { return this.atlas?.textura ?? null; }
 de(firma: string): number | undefined { return this.suyas.get(firma); }

 /** Dónde cae la casilla de una firma (por filas, desde arriba a la izquierda) en las UV del atlas: u0, v0, u1, v1. */
 uv(firma: string): [number, number, number, number] {
  const k = this.suyas.get(firma)!, n = this.lado / this.casilla, x = k % n, y = Math.floor(k / n);
  return [x / n, 1 - (y + 1) / n, (x + 1) / n, 1 - y / n];
 }

 /** Da casilla a cada firma (`tope` como mucho) y se la quita a las demás. Si no caben en el atlas se hace uno mayor; si caben, solo se pintan las nuevas. */
 repartir(firmas: Set<string>, imagenes: Record<string, string>): void {
  const lado = this.lados.find(l => (l / this.casilla) ** 2 >= firmas.size)!;
  if (!this.atlas || lado > this.lado) {
   this.soltar();
   this.atlas = this.fabrica(lado, this.casilla, this.papel);
   this.lado = lado;
  }
  const atlas = this.atlas;
  for (const f of this.suyas.keys()) if (!firmas.has(f)) this.suyas.delete(f);
  const usadas = new Set(this.suyas.values());
  let libre = 0;
  for (const f of firmas) {
   if (this.suyas.has(f)) continue;
   while (usadas.has(libre)) libre++;
   this.suyas.set(f, libre);
   atlas.pintar(libre++, imagenes[f], () => { if (this.atlas === atlas) this.alCambiar(); });
  }
 }

 subir(tarjeta: Tarjeta): void { this.atlas?.subir(tarjeta); }

 /** Libera el atlas; al volver a repartir se hace otro. */
 soltar(): void {
  this.atlas?.dispose();
  this.atlas = null;
  this.lado = 0;
  this.suyas.clear();
 }
}
