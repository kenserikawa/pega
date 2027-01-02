// El expediente: la ficha policial del día, para verla y para compartirla. Se dibuja una sola vez en un lienzo de 1080 × 1350, que es el
// que se ve en pantalla y del que sale el PNG. Nada de esto toca la red.
import { crewActiva } from '../comun/crews.ts';
import { AJUSTES } from './ajustes.ts';
import { diaDeMadrid, horaDeSalida } from './calabozo.ts';
import type { Pieza } from './graffiti.ts';
import { textos } from './idioma.ts';
import { AMARILLO, BLANCO, CANTO, NEGRO, PAPEL, SOMBRA, TINTA } from './paleta.ts';

/** `crew`: su id. `ahora`: cuándo se hace. `hasta`: cuándo se sale del calabozo; null si no se está dentro. `sueltan`: en local, te acaban de fichar y sales. */
export type Datos = { apodo: string | null; crew: string | null; piezas: number; detenciones: number; racha: number; record: number; ahora: number; hasta: number | null; sueltan?: boolean };

export const FICHA = { ancho: 1080, alto: 1350 };
/** La foto dentro de la ficha, en píxeles, y lo que se ve de alto, en metros desde el suelo. */
export const FOTO = { x: 84, y: 222, ancho: 470, alto: 800, desde: 0.76, hasta: 2.06 };

const DATOS = { x: 596, ancho: 400 }, LETRA = 'ui-monospace, SFMono-Regular, Consolas, monospace';
export const FICHERO = 'expediente.png';

export function piezasDeHoy(piezas: readonly Pick<Pieza, 'fecha'>[], ahora: number): number {
 const hoy = diaDeMadrid(ahora);
 return piezas.filter(p => { const t = Date.parse(p.fecha); return !Number.isNaN(t) && diaDeMadrid(t) === hoy; }).length;
}

export const renglones = (d: Datos): [string, string][] => {
 const E = textos().expediente;
 return [
  [E.piezas, String(d.piezas)], [E.detenciones, E.de(d.detenciones, AJUSTES.calabozo.detenciones)],
  [E.racha, String(d.racha)], [E.record, String(d.record)], [E.multa, E.euros(AJUSTES.expediente.multa)],
 ];
};
const quien = (d: Datos) => d.apodo ?? textos().expediente.sinIdentificar;
const pie = (d: Datos) => { const [ano, mes, dia] = diaDeMadrid(d.ahora).split('-'); return textos().expediente.pie(ano, mes, dia); };
const salida = (d: Datos) => { const E = textos().expediente; return d.hasta !== null ? E.hasta(horaDeSalida(d.hasta)) : d.sueltan ? E.conCargos : E.libre; };

/** Lo mismo que se lee en la imagen, para quien no la ve. */
export const resumen = (d: Datos): string => [textos().expediente.titulo, quien(d), ...(crewActiva(d.crew) ? [crewActiva(d.crew)!.siglas] : []), ...renglones(d).map(([a, b]) => `${a}: ${b}`), salida(d), pie(d)].join('. ') + '.';

export function dibujar(g: CanvasRenderingContext2D, d: Datos, foto: CanvasImageSource | null): void {
 const { ancho: W, alto: H } = FICHA, F = FOTO, crew = crewActiva(d.crew);
 /** `cabe`: el ancho en que tiene que caber; si no, mengua. */
 const texto = (t: string, x: number, y: number, px: number, color: string, { peso = 800, cabe = Infinity, al = 'left' as CanvasTextAlign } = {}) => {
  g.font = `${peso} ${px}px ${LETRA}`;
  const w = g.measureText(t).width;
  if (w > cabe) g.font = `${peso} ${Math.floor((px * cabe) / w)}px ${LETRA}`;
  g.fillStyle = color; g.textAlign = al; g.textBaseline = 'alphabetic';
  g.fillText(t, x, y);
 };
 const caja = (x: number, y: number, w: number, h: number, fondo: string, borde: string, grueso: number) => {
  g.fillStyle = fondo; g.fillRect(x, y, w, h);
  g.strokeStyle = borde; g.lineWidth = grueso; g.strokeRect(x, y, w, h);
 };
 g.fillStyle = PAPEL; g.fillRect(0, 0, W, H);
 g.strokeStyle = TINTA; g.lineWidth = 6; g.strokeRect(39, 39, W - 78, H - 78);
 g.fillStyle = TINTA; g.fillRect(39, 39, W - 78, 139);
 texto(textos().expediente.enLaFicha, 84, 140, 88, PAPEL);

 // La foto: las líneas de medir, cada 10 cm, y encima el muñeco.
 caja(F.x, F.y, F.ancho, F.alto, BLANCO, TINTA, 6);
 for (let cm = Math.ceil(F.desde * 10) * 10; cm / 100 < F.hasta; cm += 10) {
  const y = F.y + F.alto * (1 - (cm / 100 - F.desde) / (F.hasta - F.desde)), entero = cm % 50 === 0;
  g.fillStyle = entero ? CANTO : SOMBRA; g.fillRect(F.x + 3, y - (entero ? 2 : 1), F.ancho - 6, entero ? 4 : 2);
  if (y > F.y + 36) texto(String(cm), F.x + 14, y - 6, 20, TINTA, { peso: entero ? 800 : 500 });
 }
 if (foto) g.drawImage(foto, F.x, F.y, F.ancho, F.alto);
 g.strokeStyle = TINTA; g.lineWidth = 6; g.strokeRect(F.x, F.y, F.ancho, F.alto);

 const { x, ancho } = DATOS;
 texto(quien(d), x, 276, 64, NEGRO, { cabe: ancho });
 if (crew) {
  g.font = `800 40px ${LETRA}`;
  caja(x + 5, 306, g.measureText(crew.siglas).width + 32, 62, BLANCO, crew.color, 10);
  texto(crew.siglas, x + 21, 352, 40, NEGRO);
 }
 const l = renglones(d), y0 = 402, paso = (F.y + F.alto - y0) / l.length;
 for (const [i, [que, cuanto]] of l.entries()) {
  const y = y0 + i * paso, multa = i === l.length - 1;
  if (multa) caja(x, y, ancho, paso, AMARILLO, NEGRO, 6);
  else { g.fillStyle = TINTA; g.fillRect(x, y, ancho, 3); }
  texto(que, x + (multa ? 18 : 0), y + 38, 26, NEGRO, { peso: 500 });
  texto(cuanto, x + (multa ? 18 : 0), y + 102, 62, NEGRO, { cabe: ancho - 36 });
 }
 const dentro = d.hasta !== null || !!d.sueltan; // lo que se destaca
 caja(F.x, 1064, x + ancho - F.x, 118, dentro ? AMARILLO : PAPEL, dentro ? NEGRO : TINTA, 6);
 texto(salida(d), W / 2, 1142, 56, dentro ? NEGRO : TINTA, { al: 'center', cabe: x + ancho - F.x - 48 });
 texto(pie(d), W / 2, 1254, 34, TINTA, { peso: 700, al: 'center', cabe: x + ancho - F.x });
}

/** `lienzo`: el que se ve. `png`: lo que se comparte, sacado de ese mismo lienzo. `foto`, para volver a hacerla en otro idioma. */
export type Ficha = { lienzo: HTMLCanvasElement; png: Promise<Blob>; datos: Datos; foto: CanvasImageSource | null };
export function hacerFicha(datos: Datos, foto: CanvasImageSource | null, crear = () => document.createElement('canvas')): Ficha {
 const lienzo = crear();
 lienzo.width = FICHA.ancho; lienzo.height = FICHA.alto;
 dibujar(lienzo.getContext('2d')!, datos, foto);
 const png = new Promise<Blob>((si, no) => lienzo.toBlob(b => (b ? si(b) : no(new Error('sin imagen'))), 'image/png'));
 png.catch(() => {}); // lo dirá al compartir
 return { lienzo, png, datos, foto };
}

function descargar(f: File): void {
 const url = URL.createObjectURL(f), a = Object.assign(document.createElement('a'), { href: url, download: f.name });
 a.click();
 setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
/** Con el menú de compartir del aparato o, si no lo hay para ficheros, descargándola. */
export async function compartir(png: Blob, nav: Navigator = navigator, bajar = descargar): Promise<'compartida' | 'descargada' | 'cancelada'> {
 const f = new File([png], FICHERO, { type: 'image/png' });
 if (nav.canShare?.({ files: [f] })) {
  try { await nav.share({ files: [f] }); return 'compartida'; } catch (e) { if ((e as Error).name === 'AbortError') return 'cancelada'; }
 }
 bajar(f);
 return 'descargada';
}

const deHex = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
/**
 * Quita el papel de alrededor del muñeco. `color`: la foto sobre papel, con sus contornos. `mascara`: el muñeco solo, sobre nada. Las dos
 * como las da la tarjeta, con la fila de abajo primero; sale del derecho.
 */
export function recortar(color: Uint8Array, mascara: Uint8Array, ancho: number, alto: number): Uint8ClampedArray<ArrayBuffer> {
 const r = new Uint8ClampedArray(ancho * alto * 4), papel = deHex(PAPEL), tinta = deHex(TINTA);
 for (let y = 0; y < alto; y++) for (let x = 0; x < ancho; x++) {
  const de = ((alto - 1 - y) * ancho + x) * 4, a = (y * ancho + x) * 4, dentro = mascara[de + 3];
  if (dentro) { r.set([color[de], color[de + 1], color[de + 2], 255], a); continue; }
  // Fuera solo hay papel y la mitad de fuera del contorno, que es papel con algo de tinta.
  r.set([...tinta, (255 * (papel[0] - color[de])) / (papel[0] - tinta[0])], a);
 }
 return r;
}
