// Caras de las señales: un diseño sencillo por familia de código y un atlas de texturas con todas.
import * as THREE from 'three';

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

export const LADO_ATLAS = 8; // 8 × 8 celdas
const CELDAS = LADO_ATLAS * LADO_ATLAS;

/** Celda de cada diseño distinto (clave: JSON del diseño), en orden de aparición; los que no caben van a la última. */
export function distribuirAtlas(disenos: Diseno[]): Map<string, number> {
 const celdas = new Map<string, number>();
 for (const d of disenos) {
  const k = JSON.stringify(d);
  if (!celdas.has(k)) celdas.set(k, Math.min(celdas.size, CELDAS - 1));
 }
 return celdas;
}

export type Atlas = {
 textura: THREE.Texture | null;
 mascaraLuces: THREE.Texture | null;
 celda(d: Diseno): [u0: number, v0: number, u1: number, v1: number];
};

/** Rectángulo UV de una celda, con 2 px de margen para que no se mezclen las vecinas al alejarse. */
export function uvCelda(celda: number, tamano = 1024): [number, number, number, number] {
 const col = celda % LADO_ATLAS, fila = Math.floor(celda / LADO_ATLAS), m = 2 / tamano;
 return [col / LADO_ATLAS + m, 1 - (fila + 1) / LADO_ATLAS + m, (col + 1) / LADO_ATLAS - m, 1 - fila / LADO_ATLAS - m];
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

// ---------- dibujo (solo navegador) ----------

function lienzo(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
 const c = document.createElement('canvas');
 c.width = w; c.height = h;
 return [c, c.getContext('2d')!];
}

function trazarForma(g: CanvasRenderingContext2D, d: Diseno, W: number, H: number, encoger: number) {
 g.beginPath();
 for (const [i, [x, y]] of contorno(d).entries()) {
  const px = W / 2 + (x / (d.ancho / 2)) * (W / 2 - encoger), py = H / 2 - (y / (d.alto / 2)) * (H / 2 - encoger);
  if (i) g.lineTo(px, py); else g.moveTo(px, py);
 }
 g.closePath();
}

/** Dibuja un diseño en un lienzo con su proporción (256 px por metro de ancho mayor). */
function dibujarDiseno(d: Diseno): HTMLCanvasElement {
 const W = 256, H = Math.round((256 * d.alto) / d.ancho);
 const [c, g] = lienzo(W, H);
 const grueso = Math.min(W, H) * 0.09;
 if (d.borde) { g.fillStyle = d.borde; trazarForma(g, d, W, H, 0); g.fill(); }
 g.fillStyle = d.fondo; trazarForma(g, d, W, H, d.borde ? grueso : 0); g.fill();
 g.strokeStyle = g.fillStyle = d.colorSimbolo;
 g.lineCap = 'round'; g.lineJoin = 'round';
 const cx = W / 2, cy = H / 2, r = Math.min(W, H) / 2 - grueso;
 switch (d.simbolo) {
  case 'barra': g.fillRect(cx - r * 0.75, cy - r * 0.2, r * 1.5, r * 0.4); break;
  case 'aspa': g.lineWidth = r * 0.22; g.beginPath(); g.moveTo(cx - r * 0.7, cy - r * 0.7); g.lineTo(cx + r * 0.7, cy + r * 0.7); g.moveTo(cx + r * 0.7, cy - r * 0.7); g.lineTo(cx - r * 0.7, cy + r * 0.7); g.stroke(); break;
  case 'diagonal': g.lineWidth = r * 0.22; g.beginPath(); g.moveTo(cx - r * 0.7, cy - r * 0.7); g.lineTo(cx + r * 0.7, cy + r * 0.7); g.stroke(); break;
  case 'flecha':
   g.lineWidth = r * 0.24; g.beginPath(); g.moveTo(cx, cy + r * 0.65); g.lineTo(cx, cy - r * 0.2); g.stroke();
   g.beginPath(); g.moveTo(cx, cy - r * 0.7); g.lineTo(cx + r * 0.45, cy - r * 0.1); g.lineTo(cx - r * 0.45, cy - r * 0.1); g.closePath(); g.fill(); break;
  case 'peaton': {
   g.fillStyle = BLANCO; g.beginPath(); g.moveTo(cx, cy - r * 0.8); g.lineTo(cx + r * 0.8, cy + r * 0.65); g.lineTo(cx - r * 0.8, cy + r * 0.65); g.closePath(); g.fill();
   g.fillStyle = g.strokeStyle = TINTA_SENAL; g.lineWidth = r * 0.1;
   g.beginPath(); g.arc(cx, cy - r * 0.25, r * 0.09, 0, 7); g.fill();
   g.beginPath(); g.moveTo(cx - r * 0.02, cy - r * 0.12); g.lineTo(cx - r * 0.08, cy + r * 0.18); g.lineTo(cx - r * 0.25, cy + r * 0.48);
   g.moveTo(cx - r * 0.08, cy + r * 0.18); g.lineTo(cx + r * 0.15, cy + r * 0.48); g.moveTo(cx - r * 0.04, cy - r * 0.04); g.lineTo(cx + r * 0.18, cy + r * 0.12); g.stroke();
   break;
  }
  case 'texto':
   g.font = `900 ${Math.round(H * (d.texto.length > 3 ? 0.42 : 0.5))}px Arial, sans-serif`;
   g.textAlign = 'center'; g.textBaseline = 'middle';
   g.fillText(d.texto, cx, cy + H * 0.03, W * 0.84); break;
  case 'ninguno': break;
 }
 return c;
}

/** Muñecos del semáforo de peatones (como en la maqueta v2), en blanco sobre negro. */
function dibujarMascara(): HTMLCanvasElement {
 const [c, g] = lienzo(384, 128);
 g.fillStyle = '#000'; g.fillRect(0, 0, 384, 128);
 g.fillStyle = g.strokeStyle = '#fff';
 g.fillRect(0, 0, 128, 128); // celda 0: lente entera
 for (const [k, anda] of [[1, false], [2, true]] as const) {
  g.save(); g.translate(k * 128, 0);
  g.lineCap = 'round'; g.lineWidth = 13;
  g.beginPath(); g.arc(64, 26, 11, 0, 7); g.fill();
  g.beginPath();
  if (anda) { g.moveTo(62, 44); g.lineTo(56, 78); g.lineTo(40, 110); g.moveTo(56, 78); g.lineTo(78, 108); g.moveTo(60, 50); g.lineTo(82, 70); g.moveTo(60, 50); g.lineTo(40, 66); }
  else { g.fillRect(50, 40, 28, 44); g.moveTo(56, 84); g.lineTo(56, 112); g.moveTo(72, 84); g.lineTo(72, 112); g.moveTo(50, 46); g.lineTo(44, 80); g.moveTo(78, 46); g.lineTo(84, 80); }
  g.stroke(); g.restore();
 }
 return c;
}

const textura = (c: HTMLCanvasElement, srgb: boolean) => {
 const t = new THREE.CanvasTexture(c);
 if (srgb) t.colorSpace = THREE.SRGBColorSpace;
 t.anisotropy = 4;
 t.needsUpdate = true;
 return t;
};

/** Atlas de 1024 × 1024 (celdas de 128 px) con las caras de los diseños dados, más la máscara de las luces. */
export function crearAtlas(disenos: Diseno[]): Atlas {
 const celdas = distribuirAtlas(disenos);
 const [c, g] = lienzo(1024, 1024);
 for (const [k, celda] of celdas) {
  if (celda === CELDAS - 1 && celdas.size > CELDAS && k !== [...celdas.keys()][CELDAS - 1]) continue;
  g.drawImage(dibujarDiseno(JSON.parse(k) as Diseno), (celda % LADO_ATLAS) * 128, Math.floor(celda / LADO_ATLAS) * 128, 128, 128);
 }
 return {
  textura: textura(c, true),
  mascaraLuces: textura(dibujarMascara(), false),
  celda: d => uvCelda(celdas.get(JSON.stringify(d)) ?? CELDAS - 1),
 };
}
