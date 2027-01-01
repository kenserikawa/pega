// Las teclas de cada momento y el pincel que se lleva con ellas. Andar, correr, saltar y girar van en entrada.ts.
import type { Medidas } from './pared.ts';

export type Momento = 'aire' | 'calle' | 'apuntar' | 'crear';
export type Accion = 'mapa' | 'pegar' | 'pintar' | 'quitar' | 'pegar-aqui' | 'firma' | 'tamano' | 'cancelar' | 'color-antes' | 'color-despues' | 'fino' | 'grueso' | 'agacharse' | 'lanzar' | 'bici' | 'plano' | 'hoja' | 'dejar' | 'cuaderno' | 'metro' | 'extintor' | 'soltar-extintor' | 'gestos' | 'hablar' | { color: number };

/**
 * Desde la calle, ¿se puede subir a la vista aérea (botón «Vista aérea» y tecla M)? Quitado por ahora mientras se
 * juega; la vista aérea y su código siguen ahí: con true vuelven el botón y la tecla.
 * Mientras tanto, M abre el mapa ampliado («plano»).
 */
export const AEREA_DESDE_LA_CALLE = false;

const COLORES = 8;
const TECLAS: Record<Momento, Record<string, Accion>> = {
 aire: { m: 'mapa' },
 calle: { e: 'pegar', f: 'pintar', c: 'agacharse', q: 'lanzar', b: 'bici', x: 'dejar', l: 'cuaderno', t: 'metro', r: 'extintor', g: 'soltar-extintor', v: 'gestos', h: 'hablar', m: AEREA_DESDE_LA_CALLE ? 'mapa' : 'plano', Delete: 'quitar', Escape: 'cancelar' },
 apuntar: { e: 'pegar-aqui', Enter: 'pegar-aqui', r: 'firma', t: 'tamano', Escape: 'cancelar' },
 crear: { q: 'color-antes', e: 'color-despues', z: 'fino', x: 'grueso', h: 'hoja', f: 'cancelar', Escape: 'cancelar' },
};

export const normal = (k: string) => (k.length === 1 ? k.toLowerCase() : k);

export function accionDe(tecla: string, momento: Momento): Accion | null {
 const k = normal(tecla);
 if (momento === 'crear' && /^[1-9]$/.test(k) && +k <= COLORES) return { color: +k - 1 };
 return TECLAS[momento][k] ?? null;
}

/** Las teclas que se dibujan encendidas: las pulsadas y las que hacen lo mismo que ellas. Andando, ← y → giran la cámara: no son A y D. Con el `chorro` del extintor las letras mueven la vista y las flechas, el pincel. */
export function encendidas(pulsadas: Iterable<string>, momento: Momento, chorro = false): Set<string> {
 const r = new Set<string>();
 if (chorro) return new Set(pulsadas);
 for (const k of pulsadas) {
  r.add(k);
  if (k === 'ArrowUp') r.add('w');
  if (k === 'ArrowDown') r.add('s');
  if (momento === 'crear' && k === 'ArrowLeft') r.add('a');
  if (momento === 'crear' && k === 'ArrowRight') r.add('d');
  if (momento === 'apuntar' && k === 'Enter') r.add('e');
 }
 return r;
}

const RATON: Record<Momento, string> = { aire: 'Girar', calle: 'Mirar', apuntar: 'Elegir sitio', crear: 'Pintar' };

/** Lo que se está haciendo con el ratón según lo pulsado; en reposo, lo que hace el botón izquierdo. */
export function nombreRaton(pulsadas: ReadonlySet<string>, momento: Momento): string {
 if (momento === 'aire') {
  if (pulsadas.has('central')) return 'Mover';
  if (pulsadas.has('acerca')) return 'Acercar';
  if (pulsadas.has('aleja')) return 'Alejar';
 }
 if (momento === 'crear' && (pulsadas.has('acerca') || pulsadas.has('aleja'))) return 'Grosor';
 return RATON[momento];
}

const VELOCIDAD = 800;      // mm/s; con Mayúsculas, el doble
const HACIA: Record<string, [number, number]> = {
 w: [0, 1], ArrowUp: [0, 1], s: [0, -1], ArrowDown: [0, -1], a: [-1, 0], ArrowLeft: [-1, 0], d: [1, 0], ArrowRight: [1, 0],
};

/** Un punto de la zona, en mm desde su centro, que se mueve con WASD o las flechas y pinta con Espacio. */
export class Pincel {
 x = 0;
 y = 0;
 pinta = false;
 private pulsadas = new Set<string>();
 private deprisa = false;

 /** Devuelve si la tecla es suya. */
 tecla(tecla: string, abajo: boolean, mayusculas: boolean): boolean {
  const k = normal(tecla);
  this.deprisa = mayusculas;
  if (k === ' ') { this.pinta = abajo; return true; }
  if (!(k in HACIA)) return false;
  if (abajo) this.pulsadas.add(k); else this.pulsadas.delete(k);
  return true;
 }

 soltar(): void { this.pulsadas.clear(); this.pinta = this.deprisa = false; }

 /** Se mueve sin salirse de la zona. Devuelve si se ha movido. */
 avanzar(dt: number, zona: Medidas): boolean {
  let dx = 0, dy = 0;
  for (const k of this.pulsadas) { dx += HACIA[k][0]; dy += HACIA[k][1]; }
  const l = Math.hypot(dx, dy);
  if (!l) return false;
  const paso = (VELOCIDAD * (this.deprisa ? 2 : 1) * dt) / l, { x, y } = this, xMax = zona.ancho * 500 - 1, yMax = zona.alto * 500 - 1;
  this.x = Math.max(-xMax, Math.min(xMax, x + dx * paso));
  this.y = Math.max(-yMax, Math.min(yMax, y + dy * paso));
  return this.x !== x || this.y !== y;
 }
}
