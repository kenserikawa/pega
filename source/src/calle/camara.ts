// La cámara de detrás del jugador: dónde va, cuánto se acerca si hay una fachada y dónde ponerse para que quepa.
import type { Punto } from '../../datos/lib/tipos.ts';
import { AJUSTES } from './ajustes.ts';
import { aleroBajo, alturaPiso, alturaSuelo, cabeCamara, enTejado, libre, type Mundo, pegadoAPoste, puntosDeAcera, vistaLibre } from './mundo.ts';
import type { Escalera } from './vertical.ts';

/** `lado`: metros a la derecha del jugador, que así queda a la izquierda. `altura`: desde sus pies. `fuera`: lo que se aparta además, en metros del mapa y sin depender de hacia dónde se mira. `tras`: una pared a la que no se acerca a menos de esos metros. */
export type Encuadre = { distancia: number; lado: number; altura: number; fuera?: Punto; tras?: { a: Punto; normal: Punto; metros: number } };
export const DETRAS: Encuadre = { distancia: 3, lado: 0.5, altura: 1.6 };
export const DETRAS_VERTICAL: Encuadre = { distancia: 4, lado: 0.2, altura: 1.5 };
export const encuadrePara = (aspecto: number): Encuadre => (aspecto < 1 ? DETRAS_VERTICAL : DETRAS);

const GRADO = Math.PI / 180;
export const CABECEO = { min: -70 * GRADO, max: 60 * GRADO };
/** El plano cercano de la cámara de la calle: sus esquinas llegan a unos 0,19 m en una pantalla 21:9. */
export const CERCA = 0.1;
const MARGEN = 0.22;                  // de la cámara a una pared
const HOLGURA = 0.1;                  // y de ese margen al hombro, por fuera de una escalera
const PASO = 0.1, SOBRE_SUELO = 0.2;
const ALEJARSE = 4;                   // m/s al volver a su sitio
const ACERCARSE_S = 0.05;             // lo que tarda en acercarse cuando ve venir una pared
const ABANICO = 40 * GRADO, CADA = 5 * GRADO; // hasta dónde mira a los lados por si viene una pared, y cada cuánto
const ANTES = 12 * GRADO;             // cuánto antes de llegar a la pared está ya la cámara en su sitio
/** Todo lo que puede tocar la cámara de detrás queda a menos de esto del jugador. */
export const RADIO_CAMARA = 6;
/** Lo mismo con un encuadre que se aleja más, como al colgarse: la distancia, el lado y lo que se separa de la fachada. */
export const radioCamara = (e: Encuadre): number => Math.max(RADIO_CAMARA, e.distancia + Math.abs(e.lado) + 1.5);
const LADOS = 5;                      // a los lados se prueban 5 sitios
const POR_CAMBIAR = 0.8;              // cada metro que se aparta de su lado cuenta como 0,8 m menos de distancia
export const SITIO_DETRAS = 1.5;      // al bajar, al menos esto libre detrás
const DELANTE = 8, RUMBOS = 72, RADIO = 8;

type Vec = [number, number, number];

/** El suelo bajo p: exacto, o (`rapido`) como si todo fuera acera, que es lo más alto que puede estar y se calcula mucho antes. */
const sueloEn = (m: Mundo, p: Punto, rapido: boolean) => (rapido ? m.terreno.cota(p[0], p[1]) : alturaSuelo(m, p));

/** Hasta dónde se llega desde `de` en la dirección `d` (unitaria), como mucho `max`, sin meterse en una pared ni en el suelo. `tejado`: la altura de los pies, si pisan uno. */
function recorrido(m: Mundo, de: Vec, d: Vec, max: number, rapido: boolean, tejado: number | null): number {
 let l = max;
 if (d[1] < 0 && m.terreno.llano && tejado === null) {
  const suelo = sueloEn(m, [de[0], de[2]], rapido) + SOBRE_SUELO;
  l = Math.min(l, Math.max(0, (de[1] - suelo) / -d[1]));
 }
 const cabe = (t: number) => cabeCamara(m, [de[0] + d[0] * t, de[2] + d[2] * t], de[1] + d[1] * t, MARGEN);
 // En cuesta, el suelo de detrás puede subir: se para donde la cámara quedaría a menos de SOBRE_SUELO de él.
 const { cota, llano } = m.terreno, pie = llano || tejado !== null ? 0 : sueloEn(m, [de[0], de[2]], rapido) + SOBRE_SUELO - cota(de[0], de[2]);
 // En un tejado se mira lo que se pisaría en cada sitio: es plano aunque el terreno no lo sea, y por fuera del borde se puede bajar.
 const aire = (t: number) => de[1] + d[1] * t - (tejado === null ? pie + cota(de[0] + d[0] * t, de[2] + d[2] * t) : SOBRE_SUELO + alturaPiso(m, [de[0] + d[0] * t, de[2] + d[2] * t], tejado));
 for (let s = PASO; ; s += PASO) {
  let t = Math.min(s, l);
  if ((!llano || tejado !== null) && aire(t) < 0) {
   const t0 = Math.max(0, s - PASO), antes = aire(t0);
   l = t = antes <= 0 ? t0 : t0 + ((t - t0) * antes) / (antes - aire(t));
  }
  if (cabe(t)) { if (t >= l) return l; continue; }
  // El límite exacto (a menos de 1 mm), por mitades: a saltos de 10 cm, la cámara temblaría al moverse.
  let si = s - PASO, no = t;
  for (let k = 0; k < 7; k++) { const medio = (si + no) / 2; if (cabe(medio)) si = medio; else no = medio; }
  return si;
 }
}

/**
 * Detrás del jugador y a su derecha, mirando en paralelo a (rumbo, cabeceo). Primero se aparta a un lado lo que pueda y
 * después retrocede hasta topar. `maximo` recorta la distancia (la que se lleva ya suavizada).
 */
export function camaraDetras(m: Mundo, pies: Vec, rumbo: number, cabeceo: number, e: Encuadre, maximo = Infinity, rapido = false): { posicion: Vec; distancia: number } {
 const s = Math.sin(rumbo), c = Math.cos(rumbo), signo = Math.sign(e.lado) || 1;
 const cabeza: Vec = [pies[0], Math.min(pies[1] + e.altura, (m.techo?.([pies[0], pies[2]]) ?? Infinity) - MARGEN - 1e-3), pies[2]], derecha: Vec = [-c * signo, 0, s * signo];
 const tejado = enTejado(m, [pies[0], pies[2]], pies[1]) ? pies[1] : null;
 const lado = recorrido(m, cabeza, derecha, Math.abs(e.lado), rapido, tejado);
 const hombro: Vec = [cabeza[0] + derecha[0] * lado, cabeza[1], cabeza[2] + derecha[2] * lado];
 // Sin mirar el camino: arrimado a una pared, la cabeza ya está dentro del margen y de ahí no saldría.
 if (e.fuera && cabeCamara(m, [hombro[0] + e.fuera[0], hombro[2] + e.fuera[1]], hombro[1], MARGEN)) { hombro[0] += e.fuera[0]; hombro[2] += e.fuera[1]; }
 const atras: Vec = [-s * Math.cos(cabeceo), -Math.sin(cabeceo), -c * Math.cos(cabeceo)];
 let max = Math.min(e.distancia, maximo);
 if (e.tras) {
  const { a, normal: n, metros } = e.tras, va = atras[0] * n[0] + atras[2] * n[1], arrima = Math.min(0, (derecha[0] * n[0] + derecha[2] * n[1]) * lado);
  hombro[0] -= n[0] * arrima; hombro[2] -= n[1] * arrima; // al apartarse a un lado tampoco
  if (va < -1e-6) max = Math.min(max, Math.max(0, ((hombro[0] - a[0]) * n[0] + (hombro[2] - a[1]) * n[1] - metros) / -va));
 }
 const distancia = recorrido(m, hombro, atras, max, rapido, tejado);
 return { posicion: [hombro[0] + atras[0] * distancia, hombro[1] + atras[1] * distancia, hombro[2] + atras[2] * distancia], distancia };
}

/** El lado que deja la cámara más lejos: el del encuadre si cabe; junto a una pared, se corre hacia el otro. */
export function ladoLibre(m: Mundo, pies: Vec, rumbo: number, cabeceo: number, e: Encuadre): number {
 let mejor = e.lado, nota = -Infinity;
 for (let k = 0; k < LADOS; k++) {
  const lado = e.lado * (1 - (2 * k) / (LADOS - 1));
  const { distancia } = camaraDetras(m, pies, rumbo, cabeceo, { ...e, lado });
  if (k === 0 && distancia >= e.distancia) return lado;
  const n = distancia - POR_CAMBIAR * Math.abs(lado - e.lado);
  if (n > nota + 1e-9) { mejor = lado; nota = n; }
 }
 return mejor;
}

/** `posible`: hasta dónde cabe la cámara. `comoda`: menos, si girando un poco toparía con una pared. */
export type Alcance = { posible: number; comoda: number };

/**
 * Lo que puede alejarse la cámara, viendo venir las paredes: cada una cuenta más cuanto menos falta para girar hasta ella,
 * y así se acerca poco a poco en vez de saltar. Se mira en ángulos fijos (no relativos al rumbo) para que no tiemble.
 */
export function alcance(m: Mundo, pies: Vec, rumbo: number, cabeceo: number, e: Encuadre): Alcance {
 const { distancia: posible } = camaraDetras(m, pies, rumbo, cabeceo, e);
 let comoda = posible;
 // Ya apartada de una fachada lisa, al girar se le acerca poco a poco: preverlo solo la pegaría al cuerpo.
 if (e.fuera) return { posible, comoda };
 for (let k = Math.ceil((rumbo - ABANICO) / CADA); k * CADA < rumbo + ABANICO; k++) {
  const holgura = (e.distancia * Math.max(0, Math.abs(k * CADA - rumbo) - ANTES)) / (ABANICO - ANTES), tope = comoda - holgura;
  if (tope > 0) comoda = Math.min(comoda, camaraDetras(m, pies, k * CADA, cabeceo, e, tope, true).distancia + holgura);
 }
 return { posible, comoda };
}

/** Va hacia la distancia cómoda: se acerca deprisa pero sin saltos, y se aleja poco a poco. Nunca pasa de lo posible: no se ve una pared por dentro. */
export function acercar(actual: number, { posible, comoda }: Alcance, dt: number): number {
 if (comoda >= actual) return Math.min(comoda, actual + ALEJARSE * dt);
 const x = comoda + (actual - comoda) * Math.exp(-dt / ACERCARSE_S);
 return Math.min(posible, x - comoda < 1e-3 ? comoda : x);
}

/** Cuánto se ve el muñeco con la cámara a `distancia`: entero desde 1 m, nada a medio metro. */
export const opacidad = (distancia: number): number => Math.max(0, Math.min(1, (distancia - 0.5) / 0.5));

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const mezclarEncuadre = (a: Encuadre, b: Encuadre, t: number): Encuadre =>
 ({ distancia: lerp(a.distancia, b.distancia, t), lado: lerp(a.lado, b.lado, t), altura: lerp(a.altura, b.altura, t) });

const giro = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

/**
 * Desde dónde se mira al bajar a p mirando a `rumbo`. null si detrás no cabe la cámara o si un poste (a menos de 1 m del
 * punto que queda un metro por delante de ella) taparía media vista.
 */
export function ojoDetras(m: Mundo, p: Punto, rumbo: number, e: Encuadre): Punto | null {
 const pies: Vec = [p[0], alturaSuelo(m, p), p[1]];
 const { posicion: [x, , z], distancia } = camaraDetras(m, pies, rumbo, 0, { ...e, lado: ladoLibre(m, pies, rumbo, 0, e) });
 return distancia < SITIO_DETRAS || pegadoAPoste(m, [x + Math.sin(rumbo), z + Math.cos(rumbo)], 1) ? null : [x, z];
}

function* primero(p: Punto, resto: Iterable<Punto>): Generator<Punto> { yield p; yield* resto; }

/** ¿Cabe la cámara detrás de quien esté en p mirando a `rumbo`? */
export function haySitioDetras(m: Mundo, p: Punto, rumbo: number, e: Encuadre = DETRAS): boolean {
 const pies: Vec = [p[0], alturaSuelo(m, p), p[1]];
 return camaraDetras(m, pies, rumbo, 0, { ...e, lado: ladoLibre(m, pies, rumbo, 0, e) }).distancia >= SITIO_DETRAS;
}

/**
 * La pose dada si detrás cabe la cámara. Si no, girado en el mismo sitio lo menos posible (con 8 m de vista delante) y,
 * si tampoco, en la acera más cercana donde quepa, a 8 m como mucho. Sin nada mejor, la pose dada.
 */
export function conSitioDetras(m: Mundo, pose: { p: Punto; rumbo: number }, e: Encuadre = DETRAS): { p: Punto; rumbo: number } {
 if (haySitioDetras(m, pose.p, pose.rumbo, e)) return pose;
 for (const p of primero(pose.p, puntosDeAcera(m, pose.p, RADIO))) {
  const rumbos = Array.from({ length: RUMBOS }, (_, k) => (k / RUMBOS) * 2 * Math.PI).sort((a, b) => giro(a, pose.rumbo) - giro(b, pose.rumbo));
  for (const r of rumbos)
   if (vistaLibre(m, p, [p[0] + Math.sin(r), p[1] + Math.cos(r)], DELANTE) >= DELANTE && haySitioDetras(m, p, r, e)) return { p: [p[0], p[1]], rumbo: r };
 }
 return pose;
}

/**
 * En un alero, lo que se aparta la cámara de la fachada, hacia la calle: queda siempre a `hombro` metros de ella. Por un alero se va a
 * menos de 0,4 m de la pared: con la cámara a la derecha, si la pared está a la derecha no puede retroceder y se mete en la cabeza. null fuera de los aleros.
 */
export function hombroAlero(m: Mundo, pies: Vec): Punto | null {
 const p: Punto = [pies[0], pies[2]], x = aleroBajo(m, p, pies[1]);
 // Muy por encima (cayendo desde el tejado) no cuenta: la cámara daba un tirón al pasar.
 if (!x || pies[1] - x.alto > AJUSTES.vertical.sobreAlero || x.alto !== alturaPiso(m, p, pies[1])) return null;
 const { a, normal: n } = x.alero.tramo, falta = AJUSTES.vertical.hombro - (p[0] - a[0]) * n[0] - (p[1] - a[1]) * n[1];
 return [n[0] * falta, n[1] * falta];
}

/** Colgado de una fachada: lo mismo que en un alero, y algo más lejos y más abajo, para ver la cuerda y la pared del nivel. */
export const hombroPared = ({ a, normal: n }: { a: Punto; normal: Punto }, p: Punto): Punto => {
 const falta = AJUSTES.vertical.hombro - (p[0] - a[0]) * n[0] - (p[1] - a[1]) * n[1];
 return falta > 0 ? [n[0] * falta, n[1] * falta] : [0, 0];
};
/** Subiendo en zigzag, la cámara va por fuera de los rellanos y no vuelve a meterse entre ellos y la pared; null en una vertical, que no los tiene. */
export function hombroEscalera({ tipo, tramo: { a, normal } }: Escalera, p: Punto): { fuera: Punto; tras: NonNullable<Encuadre['tras']> } | null {
 if (tipo !== 'zigzag') return null;
 const metros = AJUSTES.vertical.rellano.fondo + MARGEN, falta = metros + HOLGURA - (p[0] - a[0]) * normal[0] - (p[1] - a[1]) * normal[1];
 return { fuera: [normal[0] * falta, normal[1] * falta], tras: { a, normal, metros } };
}
/** `alto`: los metros de la acera a los pies. Cuanto más arriba, más se abre. */
export const encuadreColgado = (aspecto: number, alto: number): Encuadre => {
 const e = encuadrePara(aspecto), { lejos, porMetro, tope } = AJUSTES.vertical.colgado;
 return { ...e, distancia: e.distancia + lejos + Math.min(tope, Math.max(0, alto) * porMetro), lado: e.lado * 1.6 };
};
/** Cuánto baja la vista el que cuelga a `alto` metros de la acera para que se vea el suelo de debajo: lo menos posible, y nada a pie de calle. `fov`, en grados. */
export function cabeceoColgado(aspecto: number, fov: number, alto: number): number {
 const { distancia, altura } = encuadreColgado(aspecto, alto), c = AJUSTES.vertical.colgado;
 const bajo = Math.atan(Math.max(c.alto, c.bajo - c.sube * alto) * Math.tan((fov * GRADO) / 2));
 // La cámara gira alrededor del que cuelga: al bajar la vista, sube y se arrima a la pared.
 const seVe = (x: number) => Math.atan2(alto + altura + distancia * Math.sin(x), AJUSTES.vertical.hombro + distancia * Math.cos(x) - c.suelo) <= x + bajo;
 let no = 0, si = c.cabeceo * GRADO;
 if (seVe(no)) return 0;
 for (let k = 0; k < 20; k++) { const medio = (no + si) / 2; if (seVe(medio)) si = medio; else no = medio; }
 return -si;
}

/** Hacia dónde girar la cámara de detrás para que `meta` quede en el centro de la pantalla. */
export function mirarDesdeDetras(m: Mundo, pies: Vec, meta: Vec, e: Encuadre): { rumbo: number; cabeceo: number } {
 let rumbo = Math.atan2(meta[0] - pies[0], meta[2] - pies[2]), cabeceo = 0;
 // La cámara va corrida a un lado y se mueve al girar: se afina en unas pocas vueltas.
 for (let k = 0; k < 12; k++) {
  const { posicion: c } = camaraDetras(m, pies, rumbo, cabeceo, e);
  const dx = meta[0] - c[0], dz = meta[2] - c[2];
  rumbo = Math.atan2(dx, dz);
  cabeceo = Math.max(CABECEO.min, Math.min(CABECEO.max, Math.atan2(meta[1] - c[1], Math.hypot(dx, dz))));
 }
 return { rumbo, cabeceo };
}

/** El encuadre para ver una pared con el muñeco a un lado, sin que la tape. */
export const encuadrePared = (aspecto: number): Encuadre => ({ distancia: aspecto < 1 ? 3 : 2.6, lado: 0.85, altura: 1.6 });

/**
 * El encuadre para ver una pegatina a `metros` del muñeco: más cerca que el de una pared, que solo mide 10 cm. Se aparta a un
 * lado lo que da esa distancia: con más, la cámara tendría que girar hasta verla de canto, o no verla. En vertical, lo que deja
 * al muñeco dentro de la pantalla.
 */
export const encuadreObjeto = (aspecto: number, metros: number): Encuadre =>
 ({ distancia: aspecto < 1 ? 1.8 : 1.5, lado: Math.min(aspecto < 1 ? 0.45 : 0.85, 0.6 * metros), altura: 1.6 });

/** El encuadre de la detención: bajo, para ver a quien está en el suelo y a los dos de pie. */
export const encuadreSuelo = (aspecto: number): Encuadre & { cabeceo: number } => ({ distancia: aspecto < 1 ? 4.6 : 3.4, lado: 0, altura: 0.75, cabeceo: -24 * GRADO });


/** Desde qué rumbo mirar a `pies` para que ni una pared ni `estorban` se pongan por medio, girando lo menos posible. */
export function rumboDespejado(m: Mundo, pies: Vec, rumbo: number, estorban: readonly (readonly [number, number])[], e: Encuadre, cabeceo: number): number {
 let mejor = rumbo, nota = -Infinity;
 for (let k = 0; k < 24; k++) {
  const giro = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 15 * GRADO, r = rumbo + giro;
  // La cámara queda hacia r + 180°: cuanto más lejos de esa línea esté cada uno, mejor (a partir de 60° ya no tapa).
  const hueco = Math.min(1.05, ...estorban.map(q => { const a = Math.atan2(q[0] - pies[0], q[1] - pies[2]) - r - Math.PI; return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); }));
  const n = camaraDetras(m, pies, r, cabeceo, e).distancia * 1.5 + hueco * 4 - Math.abs(giro) * 0.3;
  if (n > nota) { nota = n; mejor = r; }
 }
 return mejor;
}

const TRES_CUARTOS = 45 * GRADO;

/**
 * Hacia dónde mira la cámara al centrarse sola: hacia el `frente` del muñeco. Con la espalda tan pegada a una pared que detrás no
 * cabe, en tres cuartos, y más de lado solo si así tampoco. Entre los dos lados, el que gira menos y, si dan igual, el más cercano a `ahora`.
 */
export function rumboDeFrente(m: Mundo, pies: Vec, frente: number, ahora: number, e: Encuadre): number {
 const sitio = (r: number) => camaraDetras(m, pies, r, 0, { ...e, lado: ladoLibre(m, pies, r, 0, e) }).distancia;
 let mejor = frente, d = sitio(frente);
 if (d >= SITIO_DETRAS) return frente;
 const lados = giro(frente + TRES_CUARTOS, ahora) <= giro(frente - TRES_CUARTOS, ahora) ? [1, -1] : [-1, 1];
 for (let g = TRES_CUARTOS; g <= Math.PI / 2 + 1e-9; g += CADA) for (const l of lados) {
  const r = frente + l * g, suyo = sitio(r);
  if (suyo >= SITIO_DETRAS) return r;
  if (suyo > d + 1e-6) { mejor = r; d = suyo; }
 }
 return mejor;
}

const PASO_LIBRE = 12;       // m despejados con los que ya da para huir por ahí
const CIEGO = 6;             // m: con menos, por ahí no hay salida
const DE_LADO = [90, 105, 120, 135, 150, 165, 180]; // grados desde la pared: de a lo largo de ella a darle la espalda

/** Al salir de pintar con la patrulla encima: a lo largo de la pared (a la que se mira en `pared`), alejándose de `viene`; si por ahí no hay salida, hacia fuera. */
export function rumboDeHuida(m: Mundo, pies: Punto, pared: number, viene: Punto): number {
 let mejor = pared, nota = -Infinity;
 DE_LADO.forEach((g, k) => { for (const signo of [-1, 1]) {
  const r = pared + signo * g * GRADO, u: Punto = [Math.sin(r), Math.cos(r)];
  let hueco = 0;
  while (hueco < PASO_LIBRE && libre(m, [pies[0] + u[0] * (hueco + 0.3), pies[1] + u[1] * (hueco + 0.3)])) hueco += 0.3;
  const hacia = u[0] * (viene[0] - pies[0]) + u[1] * (viene[1] - pies[1]) > 0;
  // Mejor a lo largo de la pared, aunque sea hacia ellos, que cruzarse por delante.
  const n = Math.min(PASO_LIBRE, hueco) - (hueco < CIEGO ? 20 : 0) - (hacia ? 4 : 0) - k * 1.5;
  if (n > nota) { nota = n; mejor = r; }
 } });
 return Math.atan2(Math.sin(mejor), Math.cos(mejor));
}

/** El encuadre de un atropello: centrado en el cuerpo y a unos metros, para que se vea entero mientras vuela. */
export const encuadreCaida = (aspecto: number): Encuadre => ({ distancia: aspecto < 1 ? 7.5 : 6, lado: 0, altura: 1.1 });

const PICADOS = [-20 * GRADO, -42 * GRADO, -66 * GRADO]; // desde dónde mira: de lado, desde arriba y casi a plomo
const VUELTA = 16;                    // rumbos que se prueban
const CAMBIAR = 1;                    // m que tiene que ganar un sitio para dejar el que lleva
type Mirada = { rumbo: number; cabeceo: number };

const TANTEO = 0.4;                   // m entre dos comprobaciones al tantear: el sitio exacto ya lo mira camaraDetras
export const TURNOS = 4;              // en cuántas veces se reparte la búsqueda

/** Cuánto sitio tiene la cámara mirando así, más o menos: de sobra para elegir y mucho más barato que camaraDetras. */
function tantear(m: Mundo, pies: Vec, { rumbo, cabeceo }: Mirada, e: Encuadre): number {
 const h = -Math.cos(cabeceo), dx = Math.sin(rumbo) * h, dz = Math.cos(rumbo) * h, dy = -Math.sin(cabeceo);
 for (let t = TANTEO; t < e.distancia; t += TANTEO) if (!cabeCamara(m, [pies[0] + dx * t, pies[2] + dz * t], pies[1] + e.altura + dy * t, MARGEN)) return t - TANTEO;
 return e.distancia;
}

/**
 * Hacia dónde mirar a un cuerpo que cae, en `pies` ahora y en `luego` dentro de un momento: donde la cámara tenga más sitio
 * en los dos, girando poco y sin subir si no hace falta. Junto a una pared o al doblar una esquina, mira desde arriba.
 * Cada `turno` prueba una parte de los rumbos; null los prueba todos.
 */
export function miradaCaida(m: Mundo, pies: Vec, luego: Vec, ahora: Mirada, meta: Mirada, e: Encuadre, turno: number | null = null): Mirada {
 const sitio = (x: Mirada) => { const a = tantear(m, pies, x, e); return Math.min(a, tantear(m, luego, x, { ...e, distancia: a })); };
 const coste = (x: Mirada) => giro(x.rumbo, ahora.rumbo) * 0.8 + (PICADOS[0] - x.cabeceo) * 1.2;
 const tiene = sitio(meta);
 if (tiene >= e.distancia) return meta;
 let mejor = meta, n = tiene - coste(meta) + CAMBIAR;
 for (let k = turno ?? 0; k < VUELTA; k += turno === null ? 1 : TURNOS) for (const cabeceo of PICADOS) {
  const x = { rumbo: ahora.rumbo + (k * 2 * Math.PI) / VUELTA, cabeceo }, c = coste(x);
  if (e.distancia - c <= n) continue; // ni con todo el sitio ganaría
  const suya = sitio(x) - c;
  if (suya > n) { mejor = x; n = suya; }
 }
 return mejor;
}

/** ¿Está `p` (en planta) a menos de `margen` metros de la línea que va de la cámara a lo que mira? */
export function entreMedias(camara: { x: number; z: number }, mira: { x: number; z: number }, p: Punto, margen: number): boolean {
 const dx = mira.x - camara.x, dz = mira.z - camara.z, t = ((p[0] - camara.x) * dx + (p[1] - camara.z) * dz) / (dx * dx + dz * dz || 1);
 return t > 0 && t < 1 && Math.hypot(camara.x + dx * t - p[0], camara.z + dz * t - p[1]) < margen;
}
