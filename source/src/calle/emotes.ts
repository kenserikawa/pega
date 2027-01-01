// Los gestos que pone el jugador desde la rueda y se mantienen hasta que se mueve. Solo sociales: no cambian nada del juego.
// Aquí, la lista, la rueda, a dónde va la mano y quién choca con quién. Sin DOM ni Three.js: la lista la lee también el servidor.

/** En el orden en que van al protocolo (detrás de los gestos de siempre) y a la rueda, desde arriba y en sentido horario. Los nuevos, siempre al final. */
export const EMOTES = ['hola', 'choque', 'baile', 'senala', 'piensa', 'disimula', 'aplaude', 'risa'] as const;
export type Emote = (typeof EMOTES)[number];
export const NOMBRE_EMOTE: Record<Emote, string> = { hola: 'Hola', choque: 'Choca', baile: 'Baila', senala: 'Señala', piensa: 'Piensa', disimula: 'Disimula', aplaude: 'Aplaude', risa: 'Ríe' };
export const esEmote = (g: string): g is Emote => (EMOTES as readonly string[]).includes(g);

export type Vec3 = [number, number, number];
const VUELTA = 2 * Math.PI, G = Math.PI / 180;
const entre = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const suave = (t: number) => t * t * (3 - 2 * t);
const corto = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

// ---------- cuándo se quita ----------

/** Lo que hace el cuerpo en un fotograma: cualquiera de estas cosas quita el gesto. */
export type Haciendo = {
 /** Pide andar o correr. */ mueve: boolean; salta: boolean; /** No tiene los pies en el suelo. */ enAire: boolean; agachado: boolean;
 pinta: boolean; pega: boolean; /** Montado, o subiéndose o bajándose. */ bici: boolean; /** Reja, escalera o borde. */ trepa: boolean; cuelga: boolean;
 /** Atropellado, cogido o levantándose. */ caido: boolean; /** Saca, agita o tira una lata. */ lata: boolean; /** Monta o carga el extintor. */ labor: boolean; sentado: boolean;
};
export const QUIETO_DEL_TODO: Haciendo = { mueve: false, salta: false, enAire: false, agachado: false, pinta: false, pega: false, bici: false, trepa: false, cuelga: false, caido: false, lata: false, labor: false, sentado: false };
/** El gesto sigue mientras no se haga nada más. */
export const sigueEmote = (h: Haciendo): boolean => !Object.values(h).some(x => x);

// ---------- la rueda ----------

/** De 0 a 1 del radio, lo que ocupa el centro («Quitar»). */
export const CENTRO_RUEDA = 0.36;
/**
 * La rodaja que hay a (dx, dy) del centro de la rueda, en píxeles de pantalla (y hacia abajo): la 0 arriba y las demás en sentido horario.
 * 'centro' dentro del botón de quitar; null fuera de la rueda.
 */
export function rodajaDe(dx: number, dy: number, radio: number): number | 'centro' | null {
 const d = Math.hypot(dx, dy);
 if (d > radio) return null;
 if (d <= radio * CENTRO_RUEDA) return 'centro';
 const n = EMOTES.length, a = Math.atan2(dx, -dy); // 0 arriba, crece hacia la derecha
 return Math.round(((a + VUELTA) % VUELTA) / (VUELTA / n)) % n;
}

/** Lo que hace una tecla con la rueda abierta. `elige`: un gesto, o null para quitarlo. Nada de ello: la tecla se pierde, que no llegue al juego. */
export type DeRueda = { elige?: Emote | null; marca?: number; cierra?: true };
export function teclaRueda(tecla: string, marcada: number | null): DeRueda {
 const n = EMOTES.length, k = tecla.length === 1 ? tecla.toLowerCase() : tecla;
 if (/^[1-8]$/.test(k)) return { elige: EMOTES[+k - 1] };
 if (k === 'Escape' || k === 'v') return { cierra: true };
 if (k === 'Enter' || k === ' ') return marcada === null ? {} : { elige: EMOTES[marcada] };
 if (k === '0' || k === 'Backspace' || k === 'Delete') return { elige: null };
 if (k === 'ArrowRight' || k === 'ArrowDown') return { marca: marcada === null ? 0 : (marcada + 1) % n };
 if (k === 'ArrowLeft' || k === 'ArrowUp') return { marca: marcada === null ? n - 1 : (marcada + n - 1) % n };
 return {};
}

// ---------- señalar ----------

/** A cuántos metros está el punto que se señala, y de qué altura sale (la del hombro). */
export const SENALA = { lejos: 6, alto: 1.42, deLado: 50 * G };
const MAX_MRAD = 3142;
/** Lo que viaja: [giro, alto] en milirradianes. El giro, desde el rumbo del cuerpo hasta donde mira la cámara; el alto, su cabeceo. */
export const escribirMira = (rumbo: number, rumboCamara: number, cabeceo: number): [number, number] =>
 [Math.round(corto(rumboCamara - rumbo) * 1000) + 0, entre(Math.round(cabeceo * 1000), -MAX_MRAD, MAX_MRAD) + 0];
export const esMira = (x: unknown): x is [number, number] => Array.isArray(x) && x.length === 2 && x.every(v => Number.isSafeInteger(v) && Math.abs(v) <= MAX_MRAD);
/** El punto del mundo que se señala, con los pies en `pies` y el cuerpo hacia `rumbo`; `giro` y `alto`, en radianes. */
export function puntoSenalado(pies: Vec3, rumbo: number, giro: number, alto: number): Vec3 {
 const r = rumbo + giro, h = Math.cos(alto) * SENALA.lejos;
 return [pies[0] + Math.sin(r) * h, pies[1] + SENALA.alto + Math.sin(alto) * SENALA.lejos, pies[2] + Math.cos(r) * h];
}

// ---------- el choque de manos ----------

/** Hasta dónde se chocan (m, en el suelo y de alto), lo que puede faltar para estar de frente, los toques y lo que duran. */
export const CHOQUE = { cerca: 1.5, alto: 1, cono: 60 * G, toques: 3, dura: 1.2, mano: 1.4 };
/** Alguien con lo que hace; `quien`, su número en el barrio. */
export type Cuerpo = { quien: number; x: number; y: number; z: number; rumbo: number; gesto: string };
/** El número de uno mismo en `parejasDe`: los demás van de 0 en adelante. */
export const YO = -1;

const mira = (a: Cuerpo, b: Cuerpo) => { const dx = b.x - a.x, dz = b.z - a.z; return Math.hypot(dx, dz) < 0.05 || Math.abs(corto(Math.atan2(dx, dz) - a.rumbo)) <= CHOQUE.cono; };
const lejos = (a: Cuerpo, b: Cuerpo) => Math.hypot(b.x - a.x, b.z - a.z);
const pueden = (a: Cuerpo, b: Cuerpo) => lejos(a, b) <= CHOQUE.cerca && Math.abs(b.y - a.y) < CHOQUE.alto && mira(a, b) && mira(b, a);

/**
 * Quién choca la mano con quién: cada uno que tenga puesto `choque`, con el otro `choque` más cercano que tenga delante y a mano, si para ese
 * otro el más cercano es él. En empate, el de número más bajo. `yo` va con el número YO. Cada pareja sale dos veces: a → b y b → a.
 */
export function parejasDe(yo: Omit<Cuerpo, 'quien'> | null, vistos: readonly Cuerpo[]): Map<number, number> {
 const todos = [...(yo ? [{ ...yo, quien: YO }] : []), ...vistos].filter(c => c.gesto === 'choque');
 const elDe = (a: Cuerpo) => todos.filter(b => b.quien !== a.quien && pueden(a, b)).sort((b, c) => lejos(a, b) - lejos(a, c) || b.quien - c.quien)[0];
 const r = new Map<number, number>();
 for (const a of todos) { const b = elDe(a); if (b && elDe(b)?.quien === a.quien) r.set(a.quien, b.quien); }
 return r;
}

/** Por dónde va el choque a los `t` segundos de verse la pareja: lo que la mano se ha echado `atras` (de 0 a 1), el `golpe` de cada toque, que se apaga, y si ya están `juntas`. */
export function faseChoque(t: number, quieto = false): { atras: number; golpe: number; juntas: boolean } {
 const cada = CHOQUE.dura / CHOQUE.toques;
 if (quieto || t >= CHOQUE.dura) return { atras: 0, golpe: quieto ? 0 : Math.exp(-(t - CHOQUE.dura) / 0.09), juntas: true };
 const n = Math.floor(t / cada), u = t / cada - n;
 // Se echa atrás con calma y sale disparada: el toque es el final de cada tramo.
 return { atras: u < 0.55 ? suave(u / 0.55) : 1 - ((u - 0.55) / 0.45) ** 2, golpe: n ? Math.exp(-(u * cada) / 0.09) : 0, juntas: false };
}

/** Lo que se dobla la muñeca hacia atrás para dar la palma (rad), y de la muñeca al centro de la palma (m). */
export const PALMA = { dobla: 52 * G, centro: 0.045 };
/**
 * A dónde va la mano derecha de quien tiene puesto `choque`: sola, extendida delante, ofreciéndola; con `socio` (sus pies), a juntarse con la suya
 * a medio camino. `t`: segundos con el gesto; `juntos`: segundos desde que se vio la pareja; `une`, de 0 (sola) a 1 (con el otro).
 */
export function manoChoque(pies: Vec3, rumbo: number, socio: Vec3 | null, t: number, juntos: number, une: number, quieto = false): Vec3 {
 const s = Math.sin(rumbo), c = Math.cos(rumbo), late = quieto ? 0 : 0.012 * Math.sin(t * 2.6);
 // Sola: delante del hombro derecho (la derecha es (−cos, sin)), con un leve vaivén que invita.
 const sola: Vec3 = [pies[0] + s * 0.47 - c * 0.14, pies[1] + CHOQUE.mano + late, pies[2] + c * 0.47 + s * 0.14];
 if (!socio || une <= 0) return sola;
 const dx = socio[0] - pies[0], dz = socio[2] - pies[2], d = Math.hypot(dx, dz) || 1, f = faseChoque(juntos, quieto), fuera = PALMA.centro * 0.2 + 0.2 * f.atras;
 const junta: Vec3 = [pies[0] + dx / 2 - (dx / d) * fuera, (pies[1] + socio[1]) / 2 + CHOQUE.mano + 0.035 * f.atras, pies[2] + dz / 2 - (dz / d) * fuera];
 return [0, 1, 2].map(i => sola[i] + (junta[i] - sola[i]) * suave(entre(une))) as Vec3;
}
