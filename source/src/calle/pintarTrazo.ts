// Un trazo de spray en un lienzo 2D: lo usan las fachadas (piezas.ts), el cuaderno y el panel de administración, que no lleva Three.js.
import { AJUSTES } from './ajustes.ts';
import type { Trazo } from './graffiti.ts';
import type { Medidas } from './pared.ts';
import { rociar, type Spray } from './spray.ts';

export const PX = 0.512;          // píxeles por milímetro: 2 m son 1024; como mucho (ver pxDe)
const MOTA = 0.8;           // lo opaco de las salpicaduras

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

/** ¿Es `t` un chorro cortado que sigue al anterior? Mismo color y empieza donde aquel acabó (el que se está pintando, aún sin redondear). */
export const continua = (antes: Trazo | null | undefined, t: Trazo): boolean => {
 const g = AJUSTES.extintor.grosor;
 return !!antes && t.grosor === g && antes.grosor === g && antes.color === t.color && Math.abs(antes.puntos.at(-2)! - t.puntos[0]) <= 1 && Math.abs(antes.puntos.at(-1)! - t.puntos[1]) <= 1;
};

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
