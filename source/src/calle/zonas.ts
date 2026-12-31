// Qué pared toca: la que se propone para el póster y la zona donde se pinta. Así nadie tiene que adivinar dónde se puede.
import type { Edificio, Punto } from '../../datos/lib/tipos.ts';
import { AJUSTES } from './ajustes.ts';
import { esAlta, seSolapanEnAlto, medidas, type Pieza } from './graffiti.ts';
import { alcanza } from './extintor.ts';
import { conSitioDetras, type Encuadre } from './camara.ts';
import { cabeCamara, clave, cruzaValla, estorbo, libre, type Mundo, pegadoAPoste, puntosDeAcera, RADIO_POSTE, sobreCalzada, vistaLibre } from './mundo.ts';
import { ALCANCE, aLaVistaSinEscaleras, altoDePared, enMundo, franjasDe, MARGEN, type Medidas, pieDe, type Sitio, sitioTocado, susTramos, type Tramo } from './pared.ts';
import { puntoDe, type Rayo, type SitioObjeto } from './superficies.ts';
import { esMuro } from './soportes.ts';
import type { Tam } from './tamano.ts';
import { buscarAndando } from './patrulla.ts';
import { nivelesDe } from './vertical.ts';

const CADA = 0.25;          // cada cuánto se prueba a lo largo de una pared
const ALTURA_POSTER = 1.5;  // sobre la acera: a la altura de los ojos, más o menos
const ANDANDO_MAX = 40;
/** A qué distancia de la pared se está al pintar. */
export const FRENTE = 1.2;
const CELDA_MUNDO = 20;     // la rejilla de mundo.ts

const lejos = (a: Punto, b: Punto) => Math.hypot(a[0] - b[0], a[1] - b[1]);

type Toque = { t: Tramo; s: number; p: Punto; metros: number };

/**
 * Los puntos de pared a 4 m o menos que se tienen delante, sin nada en medio, del más cercano al más lejano. Con `rumbo`,
 * primero los de la pared a la que se mira, desde donde se mira.
 */
function* aMano(m: Mundo, desde: Punto, rumbo?: number): Generator<Toque> {
 const edificios = new Set<Edificio>(), c = (v: number) => Math.floor(v / CELDA_MUNDO);
 for (let i = c(desde[0] - ALCANCE); i <= c(desde[0] + ALCANCE); i++)
  for (let j = c(desde[1] - ALCANCE); j <= c(desde[1] + ALCANCE); j++)
   for (const e of m.celdas.get(clave(i, j))?.edificios ?? []) edificios.add(e);
 const toques: Toque[] = [];
 const ve: Punto | null = rumbo === undefined ? null : [Math.sin(rumbo), Math.cos(rumbo)];
 let mirada: { t: Tramo; p: Punto; d: number } | null = null;
 for (const e of edificios) for (const t of susTramos(e, m.terreno)) {
  const vx = desde[0] - t.a[0], vz = desde[1] - t.a[1];
  const fuera = vx * t.normal[0] + vz * t.normal[1];
  if (fuera <= 0 || fuera > ALCANCE) continue;
  const ux = (t.b[0] - t.a[0]) / t.largo, uz = (t.b[1] - t.a[1]) / t.largo, s0 = vx * ux + vz * uz;
  const de = ve ? -(ve[0] * t.normal[0] + ve[1] * t.normal[1]) : 0;
  if (ve && de > 1e-6) {
   const d = fuera / de, s = s0 + (ve[0] * ux + ve[1] * uz) * d;
   if (s >= 0 && s <= t.largo && (!mirada || d < mirada.d)) mirada = { t, p: [t.a[0] + ux * s, t.a[1] + uz * s], d };
  }
  const medio = Math.sqrt(ALCANCE * ALCANCE - fuera * fuera);
  const probar = (s: number) => { const p: Punto = [t.a[0] + ux * s, t.a[1] + uz * s]; toques.push({ t, s, p, metros: lejos(desde, p) }); };
  if (s0 > 0 && s0 < t.largo) probar(s0);
  for (let k = Math.max(0, Math.ceil((s0 - medio) / CADA)); k * CADA <= Math.min(t.largo, s0 + medio); k++) probar(k * CADA);
 }
 const orden = (x: Toque) => (mirada && x.t === mirada.t ? lejos(x.p, mirada.p) - 1000 : x.metros);
 toques.sort((a, b) => orden(a) - orden(b));
 for (const x of toques) {
  const delante: Punto = [x.p[0] + x.t.normal[0] * 0.1, x.p[1] + x.t.normal[1] * 0.1], d = lejos(desde, delante);
  if (vistaLibre(m, desde, delante, d) === d && !cruzaValla(m, desde, delante)) yield x;
 }
}

/** ¿Hay una reja entre `desde` y la pared, ahí? */
function tras(m: Mundo, desde: Punto, sitio: Sitio): boolean {
 const { centro } = enMundo(sitio.tramo, sitio.s, sitio.y, 0.02);
 return cruzaValla(m, desde, [centro[0], centro[2]]);
}

export function posterAMano(m: Mundo, desde: Punto, tam?: Tam): { sitio: Sitio; metros: number } | null {
 for (const x of aMano(m, desde)) {
  const sitio = sitioTocado(m, desde, [x.p[0], (x.t.terreno ?? m.terreno).cota(...x.p) + ALTURA_POSTER, x.p[1]], x.t.normal, tam);
  if (!sitio || typeof sitio === 'string') continue;
  // Al no caber donde se tocó, se corre a lo largo de la pared: que siga estando a mano.
  const { a, b, largo } = sitio.tramo, k = sitio.s / largo;
  const metros = lejos(desde, [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]);
  if (metros <= ALCANCE && !tras(m, desde, sitio)) return { sitio, metros };
 }
 return null;
}

/**
 * Dónde pegar el póster: la pared más cercana a 4 m o menos (`camino` null) o la primera a la que se llega andando, con el
 * camino hasta tenerla a mano; `metros`, lo que falta. null si no hay ninguna a 40 m.
 */
export function paredParaPoster(m: Mundo, desde: Punto, tam?: Tam): { sitio: Sitio; metros: number; camino: Punto[] | null } | null {
 const aqui = posterAMano(m, desde, tam);
 if (aqui) return { ...aqui, camino: null };
 let hallada: { sitio: Sitio } | null = null;
 const g = buscarAndando(m, desde, ANDANDO_MAX, p => !!(hallada = posterAMano(m, p, tam)));
 let paso = g.next();
 while (!paso.done) paso = g.next();
 return paso.value && hallada ? { sitio: (hallada as { sitio: Sitio }).sitio, metros: paso.value.metros, camino: paso.value.camino } : null;
}

/** La pose de llegada, corrida lo justo para tener una pared a mano y sitio para la cámara; si no hay dónde, la misma. */
export function conParedAMano(m: Mundo, pose: { p: Punto; rumbo: number }, e: Encuadre): { p: Punto; rumbo: number } {
 const fin = paredParaPoster(m, pose.p)?.camino?.at(-1);
 const sitios = function* () { yield pose.p; if (fin) yield fin; yield* puntosDeAcera(m, pose.p, 12); };
 for (const p of sitios()) {
  if (!posterAMano(m, p)) continue;
  const q = conSitioDetras(m, { p, rumbo: pose.rumbo }, e);
  if (posterAMano(m, q.p)) return q;
 }
 return pose;
}

/** A cuántos metros de la pared se planta la cámara: a `distancia` o, si ahí hay otro edificio, lo más lejos que quepa; null si no cabe ni a FRENTE. */
function sitioCamara(m: Mundo, sitio: Sitio, distancia: number): number | null {
 const { centro, normal: n } = enMundo(sitio.tramo, sitio.s, sitio.y, 0);
 for (let d = distancia; d > FRENTE; d -= 0.1) if (cabeCamara(m, [centro[0] + n[0] * d, centro[2] + n[1] * d], centro[1], 0.2)) return d;
 const d = Math.min(FRENTE, distancia);
 return cabeCamara(m, [centro[0] + n[0] * d, centro[2] + n[1] * d], centro[1], 0.2) ? d : null;
}

/** Un número de metros, al centímetro por debajo. */
const alCm = (x: number) => Math.floor(x * 100 + 1e-6) / 100;

export type NoPintar = 'lejos' | 'no-cabe' | 'sin-hueco';

/** ¿Pisa la pieza `p` algo de `ancho` × `alto` con el centro en (`s`, `y`)? Tocarse no es pisarse. */
const pisaPieza = (p: Pieza, s: number, y: number, ancho: number, alto: number) =>
 Math.abs(p.s - s) < (ancho + medidas(p).ancho) / 2 - 1e-6 && seSolapanEnAlto(p, y, alto - 2e-6);

/**
 * La zona donde se pintaría desde aquí (de 2 × 1,5 m a 3 × 1,9 m, lo que dé la pared y la cámara vea entero), o por qué no
 * se puede: sin pared a mano, sin sitio en ella o sin hueco delante para la cámara. `pide` dice a cuántos metros se planta
 * esta para cada tamaño. Con `rumbo`, manda la pared a la que se mira. Si pisaría una pieza, se retoma esa.
 * Una pieza alta, la del extintor, ni se retoma ni se pisa.
 * `fija`: siempre la mínima. `nivel`: cuántas plantas por encima de la calle; lo de los demás niveles ni se retoma ni estorba.
 */
export function zonaParaPintar(m: Mundo, desde: Punto, piezas: Pieza[], pide: (zona: Medidas) => number = () => FRENTE, rumbo?: number, fija = false, nivel = 0): { sitio: Sitio; pieza: Pieza | null } | NoPintar {
 const { alto, anchoMax, altoMax } = AJUSTES.zona, abajo = AJUSTES.zona.abajo + nivel * AJUSTES.vertical.planta, y = abajo + alto / 2;
 const cabeEn = (t: Tramo, s: number) => !nivel || nivel < nivelesDe(t, s);
 let motivo: NoPintar = 'lejos';
 sitios: for (const x of aMano(m, desde, rumbo)) {
  if (motivo === 'lejos') motivo = 'no-cabe';
  // La base de un monumento es más estrecha que una fachada: vale entera.
  const ancho = esMuro(x.t.edificio) && !fija ? Math.min(AJUSTES.zona.ancho, alCm(x.t.largo - 2 * MARGEN - 0.005)) : AJUSTES.zona.ancho, hueco = ancho / 2 + MARGEN;
  if (x.t.largo < 2 * hueco || (!nivel && x.t.altura < abajo + alto)) continue;
  // El trozo de fachada de una escalera de incendios no se pinta: la zona se queda a un lado.
  const franjas = franjasDe(m, x.t), pisa = (q: number, mide: number) => franjas.some(([a, b]) => q + mide / 2 > a + 1e-9 && q - mide / 2 < b - 1e-9);
  const vista = aLaVistaSinEscaleras(m, x.t, x.s, anchoMax + 2 * MARGEN);
  if (!vista) continue;
  if (vista[1] - vista[0] < 2 * hueco - 1e-9) continue;
  const s = Math.min(vista[1] - hueco, Math.max(vista[0] + hueco, x.s));
  if (!cabeEn(x.t, s)) continue;
  if (sitioCamara(m, { tramo: x.t, s, y }, FRENTE) === null) { motivo = 'sin-hueco'; continue; }
  // Una pieza anterior a la escalera que la pisa no se retoma ni quita sitio: lo nuevo va encima.
  const deAqui = piezas.filter(p => p.edificio === x.t.edificio && p.tramo === x.t.indice && !pisa(p.s, medidas(p).ancho));
  const altas = deAqui.filter(esAlta), suyas = deAqui.filter(p => !esAlta(p) && seSolapanEnAlto(p, y));
  let pieza: Pieza | null = null;
  for (const p of suyas) {
   if (Math.abs(p.s - s) >= (ancho + medidas(p).ancho) / 2) continue;
   if (!pieza || Math.abs(p.s - s) <= Math.abs(pieza.s - s)) pieza = p; // en el mismo sitio, la de encima
  }
  // Encima de una alta no se pinta, ni retomando lo que quedó debajo: se prueba más allá.
  const toca = pieza ? { s: pieza.s, y: pieza.y, ...medidas(pieza) } : { s, y, ancho, alto };
  if (altas.some(p => pisaPieza(p, toca.s, toca.y, toca.ancho, toca.alto))) { motivo = 'sin-hueco'; continue; }
  if (pieza) return { sitio: { tramo: x.t, ...toca }, pieza };
  if (fija) return { sitio: { tramo: x.t, s, y, ancho, alto }, pieza: null };
  // La mínima cabe: crece hasta la máxima sin salirse de lo que se ve de la pared ni pisar las piezas de al lado.
  let [izq, der] = vista;
  for (const p of [...suyas, ...altas.filter(a => seSolapanEnAlto(a, y))]) {
   const medio = medidas(p).ancho / 2 - MARGEN;
   if (p.s < s) izq = Math.max(izq, p.s + medio); else der = Math.min(der, p.s - medio);
  }
  const suyo = Math.max(ancho, Math.min(anchoMax, alCm(der - izq - 2 * MARGEN)));
  // Y sin que la cámara, para verla entera, tenga que ponerse donde no cabe: si no, encoge hacia la mínima.
  for (let k = 10; ; k--) {
   const suAncho = alCm(ancho + ((suyo - ancho) * k) / 10), medio = suAncho / 2 + MARGEN, donde = Math.min(der - medio, Math.max(izq + medio, x.s));
   // En cuesta, correrse a un lado puede dejar el tejado más cerca.
   if (!cabeEn(x.t, donde)) { if (k) continue; continue sitios; }
   // Una alta que empiece por encima le pone techo.
   const encima = altas.filter(p => Math.abs(p.s - donde) < (suAncho + medidas(p).ancho) / 2 - 1e-6).map(p => p.y - medidas(p).alto / 2).filter(base => base >= abajo + alto - 1e-6);
   const suAlto = Math.max(alto, Math.min(altoMax, alCm(Math.min(nivel ? altoDePared(x.t, donde) : x.t.altura, ...encima) - abajo)));
   const mide = { ancho: suAncho, alto: alCm(alto + ((suAlto - alto) * k) / 10) }, sitio: Sitio = { tramo: x.t, s: donde, y: abajo + mide.alto / 2, ...mide };
   if (!k || sitioCamara(m, sitio, pide(mide)) === pide(mide)) return { sitio, pieza: null };
  }
 }
 return motivo;
}

/**
 * La zona alta, la del extintor, con el chorro cayendo a `impacto` metros sobre la acera: de 2 a 6 m de ancho y de 2,4 a 6 de
 * alto, bajo el alero y el alcance, a la altura del chorro. No tapa ni una pieza de lata (va al hueco libre, debajo o encima, o se
 * estrecha) ni otra alta; si el chorro da en una alta, se retoma esa. No mira la cámara. `'alto'`: el chorro no llega.
 */
export function zonaParaExtintor(m: Mundo, desde: Punto, piezas: Pieza[], impacto: number, rumbo?: number): { sitio: Sitio; pieza: Pieza | null } | NoPintar | 'alto' {
 const { abajo: ABAJO, ancho: ANCHO } = AJUSTES.zona, { alcance, altoMin, altoMax, anchoMax } = AJUSTES.extintor;
 let motivo: NoPintar = 'lejos';
 for (const x of aMano(m, desde, rumbo)) {
  if (!alcanza(impacto)) return 'alto';
  if (motivo === 'lejos') motivo = 'no-cabe';
  const ancho = esMuro(x.t.edificio) ? Math.min(ANCHO, alCm(x.t.largo - 2 * MARGEN - 0.005)) : ANCHO, hueco = ancho / 2 + MARGEN;
  if (x.t.largo < 2 * hueco) continue;
  const franjas = franjasDe(m, x.t), pisa = (q: number, mide: number) => franjas.some(([a, b]) => q + mide / 2 > a + 1e-9 && q - mide / 2 < b - 1e-9);
  const vista = aLaVistaSinEscaleras(m, x.t, x.s, anchoMax + 2 * MARGEN);
  if (!vista || vista[1] - vista[0] < 2 * hueco - 1e-9) continue;
  const s = Math.min(vista[1] - hueco, Math.max(vista[0] + hueco, x.s));
  const deAqui = piezas.filter(p => p.edificio === x.t.edificio && p.tramo === x.t.indice && !pisa(p.s, medidas(p).ancho));
  const altas = deAqui.filter(esAlta), bajas = deAqui.filter(p => !esAlta(p));
  let pieza: Pieza | null = null;
  for (const p of altas) {
   if (Math.abs(p.s - s) >= (ancho + medidas(p).ancho) / 2 || Math.abs(p.y - impacto) > medidas(p).alto / 2 + 1e-6) continue;
   if (!pieza || Math.abs(p.s - s) <= Math.abs(pieza.s - s)) pieza = p;
  }
  if (pieza) return { sitio: { tramo: x.t, s: pieza.s, y: pieza.y, ...medidas(pieza) }, pieza };
  // De la más ancha a la mínima, en diez pasos como la de la lata: la primera que cabe de alto sin pisar nada.
  const suyo = Math.max(ancho, Math.min(anchoMax, alCm(vista[1] - vista[0] - 2 * MARGEN)));
  for (let k = 10; k >= 0; k--) {
   const suAncho = alCm(ancho + ((suyo - ancho) * k) / 10), medio = suAncho / 2 + MARGEN, donde = Math.min(vista[1] - medio, Math.max(vista[0] + medio, x.s));
   const pared = altoDePared(x.t, donde), techo = Math.min(pared, alcance);
   // Cada pieza de lata de esta franja ocupa su trozo de altura: de los huecos que dejan y dan para la mínima, el del chorro o el más cercano.
   const ocupado = bajas.filter(p => Math.abs(p.s - donde) < (suAncho + medidas(p).ancho) / 2 - 1e-6)
    .map(p => [p.y - medidas(p).alto / 2, p.y + medidas(p).alto / 2]).sort((a, b) => a[0] - b[0]);
   let libre: [number, number] | null = null, falta = Infinity, desdeAqui = ABAJO;
   for (const [de, a] of [...ocupado, [techo, techo]]) {
    const hasta = Math.min(de, techo), lejosDe = Math.max(0, desdeAqui - impacto, impacto - hasta);
    if (alCm(hasta - desdeAqui) >= altoMin && lejosDe < falta - 1e-6) { libre = [desdeAqui, hasta]; falta = lejosDe; } // en empate, el de abajo
    desdeAqui = Math.max(desdeAqui, a);
   }
   if (!libre) { if (techo - ABAJO >= altoMin - 1e-6) motivo = 'sin-hueco'; continue; }
   const alto = alCm(Math.min(altoMax, libre[1] - libre[0]));
   const y = Math.min(libre[1] - alto, Math.max(libre[0], impacto - alto / 2)) + alto / 2;
   if (altas.some(p => pisaPieza(p, donde, y, suAncho, alto))) { motivo = 'sin-hueco'; continue; }
   return { sitio: { tramo: x.t, s: donde, y, ancho: suAncho, alto }, pieza: null };
  }
 }
 return motivo;
}

/**
 * A qué altura sobre la acera daría el chorro: donde corta la mirada de la cámara (`ojo`) el plano de la pared que se tiene a mano. Si mira
 * más abajo que la zona, o no la mira, al pie de ella.
 */
export function impactoDe(m: Mundo, desde: Punto, { origen: o, dir: d }: Rayo, rumbo?: number): number {
 const { abajo } = AJUSTES.zona, x = aMano(m, desde, rumbo).next().value as Toque | undefined;
 if (!x) return abajo;
 const { a, b, normal: n, largo } = x.t, va = -(d[0] * n[0] + d[2] * n[1]), k = ((o[0] - a[0]) * n[0] + (o[2] - a[1]) * n[1]) / va;
 if (va <= 1e-6 || k <= 0) return abajo;
 const s = ((o[0] + d[0] * k - a[0]) * (b[0] - a[0]) + (o[2] + d[2] * k - a[1]) * (b[1] - a[1])) / largo;
 return Math.max(abajo, o[1] + d[1] * k - pieDe(x.t, Math.max(0, Math.min(largo, s))));
}

/** Dónde se proyectaría un boceto: 2 × 1,5 m justos, porque va a su tamaño. `aMedias`: las piezas empezadas; si pisaría una, se retoma. Lo demás que haya en la pared se queda debajo. */
export const zonaParaBoceto = (m: Mundo, desde: Punto, aMedias: Pieza[], pide?: (zona: Medidas) => number, rumbo?: number, nivel = 0) => zonaParaPintar(m, desde, aMedias, pide, rumbo, true, nivel);

// ---------- la cámara de pintar ----------

/** Dónde se planta el muñeco: a un lado de la zona (metros desde su borde, en los ajustes), para no taparla, y a un paso de la pared. */
const A_UN_LADO = AJUSTES.pintar.aparte, A_UN_PASO = 0.65, MEDIO_CUERPO = 0.25;
/** Hasta dónde llega la zona en la pantalla (de 0, el centro, a 1, el borde): arriba van los avisos y abajo los colores. */
const OCUPA = AJUSTES.pintar;
const RAD = Math.PI / 180;

/** Dónde queda la cámara respecto al centro de la zona, a `d` metros de él: [a la derecha, arriba, hacia fuera de la pared]. `lado`: 1, a la derecha; −1, a la izquierda; 0, de frente. */
export function camaraPintar(d: number, lado: number): [number, number, number] {
 const a = OCUPA.deLado * RAD * lado, b = OCUPA.deArriba * RAD * Math.abs(lado);
 return [d * Math.sin(a) * Math.cos(b), d * Math.sin(b), d * Math.cos(a) * Math.cos(b)];
}

/** Hasta dónde llegan en la pantalla las esquinas de la zona vista desde `camaraPintar(d, lado)` mirando a su centro: [a lo ancho, a lo alto], de 0 (el centro) a 1 (el borde). */
export function ocupaPintar(aspecto: number, fov: number, zona: Medidas, d: number, lado = 1): [number, number] {
 const c = camaraPintar(d, lado), alto = Math.tan((fov * Math.PI) / 360), ancho = alto * aspecto;
 // Los ejes de la cámara: hacia delante (al centro), a su derecha y arriba.
 const f = [-c[0] / d, -c[1] / d, -c[2] / d], lr = Math.hypot(f[2], f[0]), r = [-f[2] / lr, 0, f[0] / lr];
 const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
 let x = 0, y = 0;
 for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
  const v = [(sx * zona.ancho) / 2 - c[0], (sy * zona.alto) / 2 - c[1], -c[2]], z = v[0] * f[0] + v[1] * f[1] + v[2] * f[2];
  x = Math.max(x, Math.abs(v[0] * r[0] + v[1] * r[1] + v[2] * r[2]) / (z * ancho));
  y = Math.max(y, Math.abs(v[0] * u[0] + v[1] * u[1] + v[2] * u[2]) / (z * alto));
 }
 return [x, y];
}

/**
 * A cuántos metros del centro de la zona se pone la cámara para que quepa entera, con pared alrededor, vista algo de lado;
 * en una pantalla ancha, también el muñeco.
 */
export function distanciaPintar(aspecto: number, fov: number, zona: Medidas): number {
 const alto = Math.tan((fov * Math.PI) / 360), ancho = alto * aspecto;
 let d = Math.max(zona.ancho / 2 / (ancho * OCUPA.ancho), zona.alto / 2 / (alto * OCUPA.alto));
 // De lado, el borde cercano se ve más grande: se aleja lo justo (al centímetro) para que siga cabiendo.
 for (let k = 0; k < 400; k++) { const [x, y] = ocupaPintar(aspecto, fov, zona, d); if (x <= OCUPA.ancho && y <= OCUPA.alto) break; d += 0.01; }
 d = Math.ceil(d * 100 - 1e-6) / 100;
 return aspecto > 1.2 ? Math.max(d, A_UN_PASO + (zona.ancho / 2 + A_UN_LADO + MEDIO_CUERPO) / ancho) : d;
}

/** El primer sitio en que cabe el muñeco, mejor si no es dentro de un banco o un árbol; si ninguno, donde está. */
function dondeQuepa(m: Mundo, desde: Punto, sitios: Punto[], y?: number): Punto {
 const l = sitios.filter(p => libre(m, p, true, y) && !cruzaValla(m, desde, p));
 return l.find(p => !estorbo(m, p, 0.05)) ?? l[0] ?? [desde[0], desde[1]];
}

/** La cámara, a dónde mira (el centro de la zona) y dónde se planta el muñeco. `rumbo`: de frente a la pared, hacia donde mira él. */
export type Puesto = { camara: [number, number, number]; mira: [number, number, number]; rumbo: number; pies: Punto };

/**
 * Desde dónde se pinta: la cámara, mirando al centro de la zona desde su derecha y algo por encima (la mano que pinta no queda detrás
 * del cuerpo); si ahí no cabe, desde la izquierda, y si tampoco, de frente y tan lejos como quepa. El muñeco, a la izquierda si cabe (pinta con la derecha).
 * `y`: la altura de sus pies, si está colgado: entonces no se sale de su pared.
 */
export function puestoParaPintar(m: Mundo, sitio: Sitio, desde: Punto, distancia: number, y?: number): Puesto {
 const { centro, normal: n } = enMundo(sitio.tramo, sitio.s, sitio.y, 0);
 const en = (x: number, z: number): Punto => [centro[0] + n[1] * x + n[0] * z, centro[2] - n[0] * x + n[1] * z];
 const borde = medidas(sitio).ancho / 2, l = borde + A_UN_LADO, z = A_UN_PASO;
 const sitios = [en(-l, z), en(-l, 1), en(-borde, z), en(l, z), en(l, 1), en(borde, z), en(0, 0.8)];
 const { a, largo } = sitio.tramo, enS = (p: Punto) => Math.abs((p[0] - a[0]) * n[1] - (p[1] - a[1]) * n[0]), enSuPared = (p: Punto) => enS(p) > MEDIO_CUERPO && enS(p) < largo - MEDIO_CUERPO;
 // Entre los hierros de una escalera, no: en la calle, solo si no hay otro sitio.
 const franjas = franjasDe(m, sitio.tramo), entreHierros = (p: Punto) => franjas.some(([de, hasta]) => enS(p) > de - MEDIO_CUERPO && enS(p) < hasta + MEDIO_CUERPO), fuera = sitios.filter(p => !entreHierros(p));
 const pies = dondeQuepa(m, desde, y === undefined ? [...fuera, ...sitios.filter(entreHierros)] : fuera.filter(enSuPared), y);
 const rumbo = Math.atan2(-n[0], -n[1]), mira: [number, number, number] = [centro[0], centro[1], centro[2]];
 for (const lado of [1, -1]) {
  const [x, y, z] = camaraPintar(distancia, lado), c = en(x, z);
  // Con sitio para ella y sin una esquina de por medio: se ve el centro de la zona.
  if (cabeCamara(m, c, centro[1] + y, 0.2) && sitioCamara(m, sitio, z) === z && vistaLibre(m, c, en(0, 0.1), Math.hypot(x, z - 0.1)) === Math.hypot(x, z - 0.1)) return { camara: [c[0], centro[1] + y, c[1]], mira, rumbo, pies };
 }
 const c = en(0, sitioCamara(m, sitio, distancia) ?? Math.min(FRENTE, distancia));
 return { camara: [c[0], centro[1], c[1]], mira, rumbo, pies };
}

// ---------- el encuadre del extintor ----------
// Su pieza no cabe en la pantalla: la cámara se queda al pie de la pared, a la altura de los ojos, y mira a un trozo que se mueve por ella.

const OJOS = 1.6; // m sobre la acera
/** Adónde mira: `u`, metros a la derecha del centro de la pieza, y `v`, a qué altura sobre la acera. */
export type Vista = { u: number; v: number };

/** Lo que se encuadra de una zona. */
export const encuadreDe = (zona: Medidas): Medidas => ({ ancho: Math.min(zona.ancho, AJUSTES.extintor.encuadre.ancho), alto: Math.min(zona.alto, AJUSTES.extintor.encuadre.alto) });
/** La altura del encuadre tras subir `dy` metros, sin salirse de la pieza. */
export function subirEncuadre(v: number, sitio: Sitio, dy: number): number {
 const mide = medidas(sitio), sobra = (mide.alto - encuadreDe(mide).alto) / 2;
 return Math.max(sitio.y - sobra, Math.min(sitio.y + sobra, v + dy));
}
/** Lo mismo a los lados: en vertical, en el móvil, una pieza ancha tampoco cabe. */
export function correrEncuadre(u: number, sitio: Sitio, dx: number): number {
 const mide = medidas(sitio), sobra = (mide.ancho - encuadreDe(mide).ancho) / 2;
 return Math.max(-sobra, Math.min(sobra, u + dx));
}
/** Metros a la derecha del centro de la zona, mirando la pared de frente. */
function aLaDerecha(sitio: Sitio, p: Punto): number {
 const { centro, normal: n } = enMundo(sitio.tramo, sitio.s, sitio.y, 0);
 return (p[0] - centro[0]) * n[1] - (p[1] - centro[2]) * n[0];
}
/** Empieza donde da el chorro y delante de quien pinta. */
export const vistaInicial = (sitio: Sitio, desde: Punto, impacto: number): Vista => ({ u: correrEncuadre(aLaDerecha(sitio, desde), sitio, 0), v: subirEncuadre(impacto, sitio, 0) });
/** Hacia dónde se corre el encuadre con el puntero en (`x`, `y`) de la pantalla, de 0 a 1 desde arriba a la izquierda: [a la derecha, arriba]. */
export function enElBorde(x: number, y: number): [number, number] {
 const { borde } = AJUSTES.extintor, lado = (v: number) => (v < borde ? -1 : v > 1 - borde ? 1 : 0);
 return [lado(x), 0 - lado(y)];
}

/** Hasta qué altura de la pantalla (px desde arriba) se ve la pared en la columna `x`, con esos `paneles` por delante. */
export const libreHasta = (x: number, alto: number, paneles: { left: number; right: number; top: number }[]): number => Math.min(alto, ...paneles.filter(p => x >= p.left && x <= p.right).map(p => p.top));

const mirando = (sitio: Sitio, { u, v }: Vista): [number, number, number] => {
 const { centro: c, normal: n } = enMundo(sitio.tramo, sitio.s, v, 0);
 return [c[0] + n[1] * u, c[1], c[2] - n[0] * u];
};
/** Desde dónde se pinta con el extintor: como con la lata ante una zona del tamaño del encuadre y a la altura de los ojos, pero mirando a `vista`. */
export function puestoConChorro(m: Mundo, sitio: Sitio, desde: Punto, distancia: number, vista: Vista): Puesto {
 const { a, b, largo } = sitio.tramo, p = mirando(sitio, vista), s = ((p[0] - a[0]) * (b[0] - a[0]) + (p[2] - a[1]) * (b[1] - a[1])) / largo;
 return { ...puestoParaPintar(m, { tramo: sitio.tramo, s, y: OJOS, ...encuadreDe(medidas(sitio)) }, desde, distancia), mira: p };
}
const ANDA = 0.1; // m: cada cuánto se mira si la cámara cabe al ir de lado
/**
 * El puesto para mirar a `a`, a partir de `base`, el que se calculó para `desde`: arriba y abajo solo se mira; a los lados la cámara va con
 * el encuadre hasta donde quepa. Siempre desde la base, para que al volver quede donde estaba aunque haya chocado.
 */
export function llevarEncuadre(m: Mundo, sitio: Sitio, base: Puesto, desde: Vista, a: Vista): Puesto {
 const n = sitio.tramo.normal, du = a.u - desde.u, [x, y, z] = base.camara;
 const en = (d: number): [number, number, number] => [x + n[1] * d, y, z - n[0] * d], cabe = (d: number) => { const c = en(d); return cabeCamara(m, [c[0], c[2]], y, 0.2); };
 const veces = Math.ceil(Math.abs(du) / ANDA);
 let bien = 0;
 for (let k = 1; k <= veces; k++) {
  let mal = k === veces ? du : Math.sign(du) * k * ANDA;
  if (cabe(mal)) { bien = mal; continue; }
  // Choca: justo hasta ahí, para que la cámara parada no dé saltos.
  for (let i = 0; i < 8; i++) { const medio = (bien + mal) / 2; if (cabe(medio)) bien = medio; else mal = medio; }
  break;
 }
 return { ...base, camara: bien ? en(bien) : base.camara, mira: mirando(sitio, a) };
}

const ROZA = 0.5; // m: con la cámara pegada a una reja, los barrotes también se le meten delante
/** ¿Se ve alguna reja entre la cámara y lo que se mira, `medio` metros a cada lado de `centro`? */
export function rejaDelante(m: Mundo, camara: Punto, centro: Punto, medio: number): boolean {
 const dx = centro[0] - camara[0], dz = centro[1] - camara[1], l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l;
 const c: Punto = [camara[0] - ux * ROZA, camara[1] - uz * ROZA];
 return [-1, -0.5, 0, 0.5, 1].some(k => cruzaValla(m, c, [centro[0] + uz * medio * k, centro[1] - ux * medio * k]));
}

/** Al pintar: la mano le queda cómoda entre estos metros a la derecha del cuerpo, y él se mueve a esa velocidad como mucho. */
const COMODA = [0.05, 0.42], LATERAL = 3.5, LATERAL_S = 0.12;

/** Dónde se pone, a lo largo de la pared, para pintar en `mano` (metros a la derecha del centro, los dos): se mueve solo si no le queda a mano. */
export function pasoLateral(x: number, mano: number, dt: number): number {
 const meta = Math.max(mano - COMODA[1], Math.min(mano - COMODA[0], x)), falta = meta - x;
 if (Math.abs(falta) < 1e-3) return x;
 return x + Math.max(-LATERAL * dt, Math.min(LATERAL * dt, falta * (1 - Math.exp(-dt / LATERAL_S))));
}

/** Dónde se planta para pegar un póster: a un paso de la pared y a su izquierda si cabe, para no taparlo; si no cabe en ningún lado, donde está. */
export function puestoParaPegar(m: Mundo, sitio: Sitio, desde: Punto): Punto {
 const { centro, normal: n } = enMundo(sitio.tramo, sitio.s, sitio.y, 0);
 return dondeQuepa(m, desde, [[-0.5, 0.5], [-0.5, 0.65], [-0.25, 0.5], [0.5, 0.5], [0.5, 0.65], [0, 0.5], [0, 0.7]].map(([x, z]): Punto => [centro[0] + n[1] * x + n[0] * z, centro[2] - n[0] * x + n[1] * z]));
}

const A_UN_PASO_OBJETO = 0.55, VUELTA = Math.PI / 12;
const DE_FRENTE = 4; // vueltas: hasta 60° de la normal la mano llega sin rodear el poste

/**
 * Dónde se planta para pegar en un objeto, a 0,55 m de la superficie: lo más de frente que quepa. Hasta 60° se prefiere la acera
 * a la calzada; más allá ya da igual (de una placa, sin pasar detrás). Si nada vale, donde está.
 */
export function puestoParaObjeto(m: Mundo, s: SitioObjeto, de: Punto): Punto {
 const { centro, normal } = puntoDe(s, 0), p = s.superficie, r = Math.atan2(normal[0], normal[1]);
 const eje: Punto = p.tipo === 'cilindro' ? p.eje : [centro[0], centro[2]], d = A_UN_PASO_OBJETO + (p.tipo === 'cilindro' ? p.r : 0);
 let calzada: Punto | null = null;
 for (let k = 0; k <= (p.tipo === 'cilindro' ? 12 : 6); k++) {
  if (k > DE_FRENTE && calzada) return calzada;
  const lados = [k, -k].map((v): Punto => [eje[0] + Math.sin(r + v * VUELTA) * d, eje[1] + Math.cos(r + v * VUELTA) * d]);
  for (const q of lados.sort((a, b) => lejos(a, de) - lejos(b, de))) {
   if (!libre(m, q) || pegadoAPoste(m, q, RADIO_POSTE) || cruzaValla(m, de, q)) continue;
   if (k > DE_FRENTE || !sobreCalzada(m, q)) return q;
   calzada ??= q;
  }
 }
 return [de[0], de[1]];
}
