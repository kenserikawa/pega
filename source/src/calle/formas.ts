// Medidas y contornos de lo que se ve en la calle: señales, farolas, semáforos y plantas de edificios.
// Sin Three.js ni DOM, para que el servidor valide con las mismas cuentas. De aquí solo se importan tipos.
import type { Punto, Senal } from '../../datos/lib/tipos.ts';

// ---------- caras de las señales ----------

export type Diseno = {
 forma: 'circulo' | 'triangulo' | 'trianguloInv' | 'octogono' | 'rect';
 ancho: number; alto: number;
 fondo: string; borde: string | null;
 simbolo: 'ninguno' | 'barra' | 'aspa' | 'diagonal' | 'flecha' | 'peaton' | 'texto';
 texto: string; colorSimbolo: string;
};

export const ROJO = '#d42a2f', AZUL = '#2a63c4', BLANCO = '#ffffff', VERDE = '#2a8a4a', TINTA_SENAL = '#16161a';

const disco = (fondo: string, borde: string, simbolo: Diseno['simbolo'] = 'ninguno', colorSimbolo = BLANCO): Diseno =>
 ({ forma: 'circulo', ancho: 0.6, alto: 0.6, fondo, borde, simbolo, texto: '', colorSimbolo });
const rect = (ancho: number, alto: number, fondo: string, borde: string, simbolo: Diseno['simbolo'] = 'ninguno', texto = ''): Diseno =>
 ({ forma: 'rect', ancho, alto, fondo, borde, simbolo, texto, colorSimbolo: BLANCO });

/** Diseño de la cara según el código de la señal: se aplica la primera regla que encaja. */
export function disenoCara(codigo: string, _descripcion: string): Diseno {
 const c = codigo.trim();
 if (/^R-1(?!\d)/.test(c)) return { forma: 'trianguloInv', ancho: 0.7, alto: 0.6, fondo: BLANCO, borde: ROJO, simbolo: 'ninguno', texto: '', colorSimbolo: BLANCO };
 if (/^R-2(?!\d)/.test(c)) return { forma: 'octogono', ancho: 0.6, alto: 0.6, fondo: ROJO, borde: BLANCO, simbolo: 'texto', texto: 'STOP', colorSimbolo: BLANCO };
 if (/^R-101(?!\d)/.test(c)) return disco(ROJO, BLANCO, 'barra');
 if (c.startsWith('R-307')) return disco(AZUL, ROJO, 'aspa', ROJO);
 if (c.startsWith('R-308')) return disco(AZUL, ROJO, 'diagonal', ROJO);
 if (c.startsWith('R-4')) return disco(AZUL, BLANCO, 'flecha');
 if (c.startsWith('R-5')) return disco(BLANCO, TINTA_SENAL, 'diagonal', TINTA_SENAL);
 if (c.startsWith('R-')) return disco(BLANCO, ROJO);
 if (c.startsWith('P-')) return { forma: 'triangulo', ancho: 0.7, alto: 0.6, fondo: BLANCO, borde: ROJO, simbolo: 'ninguno', texto: '', colorSimbolo: BLANCO };
 if (c.startsWith('S-13')) return rect(0.6, 0.6, AZUL, BLANCO, 'peaton');
 if (c.startsWith('S-')) return rect(0.6, 0.6, AZUL, BLANCO);
 if (c.startsWith('CYD')) return rect(0.6, 0.4, AZUL, BLANCO, 'texto', 'C/D');
 if (c.startsWith('Motos')) return rect(0.6, 0.4, AZUL, BLANCO, 'texto', 'MOTOS');
 if (c.startsWith('CLimpia')) return rect(0.5, 0.35, VERDE, BLANCO);
 if (c === '') return rect(1.0, 0.3, BLANCO, TINTA_SENAL);
 return rect(0.6, 0.2, BLANCO, TINTA_SENAL);
}

/** Puntos del contorno en metros, centrados en (0, 0), con y hacia arriba. */
export function contorno(d: Diseno): [number, number][] {
 const w = d.ancho / 2, h = d.alto / 2;
 const poligono = (n: number, giro: number) => Array.from({ length: n }, (_, i): [number, number] => {
  const a = giro + (i / n) * 2 * Math.PI;
  return [Math.cos(a) * w, Math.sin(a) * h];
 });
 switch (d.forma) {
  case 'circulo': return poligono(24, 0);
  case 'octogono': return poligono(8, Math.PI / 8);
  case 'triangulo': return [[-w, -h], [w, -h], [0, h]];
  case 'trianguloInv': return [[-w, h], [0, -h], [w, h]];
  case 'rect': return [[-w, -h], [w, -h], [w, h], [-w, h]];
 }
}

// ---------- plantas ----------

/** Quita el vértice que repite el primero (las plantas vienen cerradas). */
export function abierto(planta: Punto[]): Punto[] {
 const n = planta.length;
 return n > 1 && planta[0][0] === planta[n - 1][0] && planta[0][1] === planta[n - 1][1] ? planta.slice(0, -1) : planta.slice();
}

export function areaConSigno(anillo: Punto[]): number {
 let a = 0;
 for (let i = 0; i < anillo.length; i++) {
  const [x0, z0] = anillo[i], [x1, z1] = anillo[(i + 1) % anillo.length];
  a += x0 * z1 - x1 * z0;
 }
 return a / 2;
}

// ---------- objetos ----------

// Medidas (maqueta v2)
export const SEGMENTOS = 12;
export const PLACA = { arriba: 2.45, hueco: 0.05, grueso: 0.03, separacion: 0.02, cara: 0.052, sueloMinimo: 0.9 };
export const POSTE_SENAL = 0.038;
export const FAROLA = { rBase: 0.15, base: 0.55, rColumna: 0.07, columna: 3.7, farol: [0.3, 0.45, 0.3], yFarol: 3.95, rRemate: 0.3, remate: 0.28, yRemate: 4.31 };
export const SEMAFORO = { r: 0.055, alto: 3.45 };
export const COCHES = { caja: [0.3, 0.92, 0.24], y: 2.95, fuera: 0.17, brazo: [0.06, 0.06, 0.14], rLente: 0.095, lente: 0.122, visera: [0.25, 0.025, 0.13], fueraVisera: 0.18, subeVisera: 0.115 };
export const PEATONES = { caja: [0.3, 0.62, 0.2], y: 2.15, fuera: 0.14, muneco: 0.22, dy: 0.14, delante: 0.102 };
export const PULSADOR = { caja: [0.13, 0.22, 0.1], y: 1.1, fuera: 0.1 };

/** Placas de arriba abajo: la primera con el borde superior a 2,45 m y 5 cm entre ellas; si la pila bajaría de 0,9 m, sube entera. */
export function disponerPlacas(s: Senal): { y: number; diseno: Diseno }[] {
 const disenos = s.placas.map(p => disenoCara(p.codigo, p.descripcion));
 const total = disenos.reduce((a, d) => a + d.alto, 0) + PLACA.hueco * Math.max(0, disenos.length - 1);
 let arriba = Math.max(PLACA.arriba, PLACA.sueloMinimo + total);
 return disenos.map(diseno => {
  const y = arriba - diseno.alto / 2;
  arriba -= diseno.alto + PLACA.hueco;
  return { y, diseno };
 });
}
