// Los pictogramas de las banderolas de los locales y las rayas de los toldos, en una sola textura de 4 × 4 celdas que se dibuja al
// arrancar (no se descarga ninguna imagen). Las cuentas sirven también en Node; dibujar, solo en el navegador.
import { TIPOS_LOCAL, type TipoLocal, TOLDO } from '../../datos/lib/vida.ts';
import { BLANCO, CANTO, TINTA } from './paleta.ts';

/** 256 × 256 píxeles. Una celda por tipo de local, en el orden de TIPOS_LOCAL; después, la de las rayas; la última, blanca. */
export const ATLAS_PICTOS = { columnas: 4, filas: 4, celda: 64 };
const RAYAS = TIPOS_LOCAL.length, BLANCA = ATLAS_PICTOS.columnas * ATLAS_PICTOS.filas - 1;
/** Las rayas de un toldo: cuántas caben en la celda (y en un toldo de TOLDO.ancho) y lo que se deja en blanco arriba y abajo, en píxeles. */
const N_RAYAS = 8, MARGEN_RAYAS = 3;

type Caja = [u0: number, v0: number, u1: number, v1: number];
const celda = (i: number): Caja => {
 const { columnas, filas } = ATLAS_PICTOS, col = i % columnas, fila = Math.floor(i / columnas);
 return [col / columnas, 1 - (fila + 1) / filas, (col + 1) / columnas, 1 - fila / filas];
};

/** Dónde está en la textura el dibujo de un tipo de local; con `null`, la celda blanca (lo que no lleva dibujo apunta a su centro). */
export function uvPictograma(tipo: TipoLocal | null): Caja {
 return celda(tipo === null ? BLANCA : TIPOS_LOCAL.indexOf(tipo));
}

/**
 * El trozo de la celda de rayas que le toca a un toldo de `ancho` metros: las rayas miden siempre lo mismo, así que uno estrecho
 * lleva menos. Va de lado a lado por el centro de la celda (v0 = v1): las rayas son verticales.
 */
export function uvRayas(ancho: number): Caja {
 const [u0, v0, u1, v1] = celda(RAYAS), pixel = 1 / (ATLAS_PICTOS.columnas * ATLAS_PICTOS.celda), v = (v0 + v1) / 2;
 return [u0 + pixel / 2, v - pixel, u0 + pixel / 2 + (u1 - u0 - pixel) * Math.min(1, ancho / TOLDO.ancho), v + pixel];
}

const SIRVE: Record<string, TipoLocal> = { bar: 'bar', pub: 'bar', cafe: 'cafe', ice_cream: 'cafe', restaurant: 'restaurante', fast_food: 'restaurante', food_court: 'restaurante', pharmacy: 'farmacia' };
const VENDE: Record<string, TipoLocal> = {};
for (const s of ['bakery', 'pastry', 'confectionery', 'chocolate', 'convenience', 'supermarket', 'greengrocer', 'butcher', 'seafood', 'deli', 'cheese', 'dairy', 'food', 'health_food', 'alcohol', 'wine',
 'beverages', 'coffee', 'tea', 'frozen_food', 'spices', 'farm', 'ice_cream', 'nuts']) VENDE[s] = 'alimentacion';
for (const s of ['clothes', 'shoes', 'fashion_accessories', 'boutique', 'bag', 'fashion', 'tailor']) VENDE[s] = 'ropa';
for (const s of ['books', 'stationery', 'newsagent']) VENDE[s] = 'libros';
VENDE.hairdresser = 'peluqueria';
/** Lo que no es un comercio abierto aunque lleve la etiqueta `shop`. */
const CERRADO = new Set(['vacant', 'no']);

/** De las etiquetas de un elemento de OpenStreetMap al tipo de local; null si no es un local (o está vacío). */
export function tipoDeLocal(tags: Record<string, string>): TipoLocal | null {
 const sirve = tags.amenity === undefined ? undefined : SIRVE[tags.amenity];
 if (sirve) return sirve;
 if (tags.shop === undefined || CERRADO.has(tags.shop)) return null;
 return VENDE[tags.shop] ?? 'tienda';
}

type Lapiz = CanvasRenderingContext2D;
/** Cada dibujo, en una celda de 64 × 64 con el origen arriba a la izquierda: trazo grueso de tinta sobre blanco. */
const DIBUJOS: Record<TipoLocal, (g: Lapiz) => void> = {
 // Una jarra con su asa.
 bar(g) { g.strokeRect(19, 19, 20, 29); g.moveTo(39, 25); g.bezierCurveTo(51, 25, 51, 42, 39, 42); g.moveTo(19, 27); g.lineTo(39, 27); },
 // Una taza humeante en su plato.
 cafe(g) { g.moveTo(16, 29); g.lineTo(43, 29); g.lineTo(40, 44); g.lineTo(19, 44); g.closePath(); g.moveTo(43, 32); g.bezierCurveTo(52, 32, 52, 41, 41, 41); g.moveTo(14, 50); g.lineTo(46, 50);
  g.moveTo(25, 23); g.lineTo(25, 15); g.moveTo(34, 23); g.lineTo(34, 15); },
 // Tenedor y cuchillo.
 restaurante(g) { g.moveTo(24, 14); g.lineTo(24, 50); g.moveTo(18, 14); g.lineTo(18, 25); g.lineTo(30, 25); g.lineTo(30, 14); g.moveTo(41, 50); g.lineTo(41, 14); g.quadraticCurveTo(49, 22, 41, 33); },
 // Una bolsa con sus asas.
 tienda(g) { g.strokeRect(17, 25, 30, 25); g.moveTo(25, 25); g.bezierCurveTo(25, 10, 39, 10, 39, 25); },
 // Una cesta.
 alimentacion(g) { g.moveTo(13, 29); g.lineTo(51, 29); g.lineTo(46, 49); g.lineTo(18, 49); g.closePath(); g.moveTo(20, 29); g.quadraticCurveTo(32, 5, 44, 29); g.moveTo(26, 29); g.lineTo(27, 49); g.moveTo(38, 29); g.lineTo(37, 49); },
 // Una percha.
 ropa(g) { g.moveTo(28, 17); g.arc(32, 17, 4, Math.PI, Math.PI / 2); g.lineTo(32, 26); g.lineTo(51, 42); g.lineTo(13, 42); g.lineTo(32, 26); },
 // Un libro abierto.
 libros(g) { g.moveTo(32, 21); g.lineTo(13, 16); g.lineTo(13, 44); g.lineTo(32, 49); g.lineTo(51, 44); g.lineTo(51, 16); g.lineTo(32, 21); g.lineTo(32, 49); },
 // La cruz de la farmacia, maciza.
 farmacia(g) { g.moveTo(26, 14); for (const [x, y] of [[38, 14], [38, 26], [50, 26], [50, 38], [38, 38], [38, 50], [26, 50], [26, 38], [14, 38], [14, 26], [26, 26]]) g.lineTo(x, y); g.closePath(); g.fill(); },
 // Unas tijeras.
 peluqueria(g) { g.moveTo(27, 44); g.arc(22, 44, 5, 0, 2 * Math.PI); g.moveTo(47, 44); g.arc(42, 44, 5, 0, 2 * Math.PI); g.moveTo(25, 40); g.lineTo(42, 13); g.moveTo(39, 40); g.lineTo(22, 13); },
};

/**
 * La textura entera, recién dibujada, en píxeles. Solo en el navegador. No se da el lienzo: la textura se sube a la tarjeta más tarde
 * y en el móvil puede haberse vaciado para entonces; como multiplica el color de árboles y muebles, saldrían todos negros.
 */
export function dibujarPictogramas(): ImageData {
 const { columnas, filas, celda: lado } = ATLAS_PICTOS, lienzo = document.createElement('canvas');
 lienzo.width = columnas * lado; lienzo.height = filas * lado;
 const g = lienzo.getContext('2d', { willReadFrequently: true })!; // en memoria, no en la tarjeta
 g.fillStyle = BLANCO;
 g.fillRect(0, 0, lienzo.width, lienzo.height);
 g.strokeStyle = TINTA; g.lineCap = 'round'; g.lineJoin = 'round';
 TIPOS_LOCAL.forEach((tipo, i) => {
  g.save();
  g.translate((i % columnas) * lado, Math.floor(i / columnas) * lado);
  // El marco de la placa y, dentro, su dibujo.
  g.lineWidth = 3;
  g.strokeRect(2.5, 2.5, lado - 5, lado - 5);
  g.lineWidth = 4.5; g.fillStyle = TINTA;
  g.beginPath();
  DIBUJOS[tipo](g);
  g.stroke();
  g.restore();
 });
 // Las rayas: blanca la primera, para no manchar la celda de al lado.
 const x0 = (RAYAS % columnas) * lado, y0 = Math.floor(RAYAS / columnas) * lado, raya = lado / N_RAYAS;
 g.fillStyle = CANTO;
 for (let i = 1; i < N_RAYAS; i += 2) g.fillRect(x0 + i * raya, y0 + MARGEN_RAYAS, raya, lado - 2 * MARGEN_RAYAS);
 return g.getImageData(0, 0, lienzo.width, lienzo.height);
}
