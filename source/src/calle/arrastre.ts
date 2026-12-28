// Un dedo que empieza en un botón de los mandos: si apenas se mueve es un toque (se pulsa el botón); si pasa del
// umbral, lo que se mueve mira, igual que arrastrando por el lienzo, y al soltar el botón no se pulsa.

/** Lo que se puede mover el dedo y seguir siendo un toque (px). El lienzo usa el mismo. */
export const UMBRAL_PX = 8;

export class Arrastre {
 private dedo: { id: number; x: number; y: number; x0: number; y0: number; mira: boolean } | null = null;
 private mirar: (dx: number, dy: number) => void;

 constructor(mirar: (dx: number, dy: number) => void) { this.mirar = mirar; }

 /** Un dedo que baja. Si ya hay uno, este no cuenta. */
 abajo(id: number, x: number, y: number): void {
  if (!this.dedo) this.dedo = { id, x, y, x0: x, y0: y, mira: false };
 }

 mueve(id: number, x: number, y: number): void {
  const d = this.dedo;
  if (!d || d.id !== id) return;
  const dx = x - d.x, dy = y - d.y;
  d.x = x; d.y = y;
  // Como en el lienzo: hasta pasar el umbral no mira, y lo movido antes no cuenta.
  if (!d.mira && Math.hypot(x - d.x0, y - d.y0) < UMBRAL_PX) return;
  d.mira = true;
  this.mirar(dx, dy);
 }

 /** El dedo sube: devuelve si ha mirado (entonces el botón no se pulsa). */
 arriba(id: number): boolean {
  const d = this.dedo;
  if (!d || d.id !== id) return false;
  this.dedo = null;
  return d.mira;
 }

 cancela(id: number): void { if (this.dedo?.id === id) this.dedo = null; }
}
