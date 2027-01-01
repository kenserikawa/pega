// Las posturas del muñeco: ángulos de cada articulación según lo que hace. Sin animaciones grabadas: los pies siguen un
// recorrido calculado y las piernas se doblan para alcanzarlo, así que el paso va siempre al ritmo de la velocidad.
import { AJUSTES } from './ajustes.ts';
import { ANCHO_CADERA, BRAZO, CADERA, MUSLO, PIERNA, TOBILLO } from './cuerpo.ts';
import { type Emote, faseChoque } from './emotes.ts';
import { sinMovimiento } from './movimiento.ts';
import type { Opinion } from './opiniones.ts';
import { HOJA_EN_MANO } from './sentarse.ts';
import type { Clase } from './vehiculos.ts';
import { ANDAR, CORRER, DESPEGUE, ESPRINTAR, type Jugador } from './fisica.ts';

const LADOS = ['I', 'D'] as const;
type Lado = (typeof LADOS)[number];
type DeLado = 'separa' | 'muslo' | 'rodilla' | 'pie' | 'brazo' | 'codo' | 'abre' | 'rota' | 'gira' | 'palma';
/**
 * `cadera`: su altura (m). Lo demás, en radianes: `pelvis` y `torso` giran a los lados, `ladeo` inclina la pelvis a un lado,
 * `tronco` inclina hacia delante, `cabeza` gira. De cada lado: `muslo` y `brazo` hacia delante, `rodilla` (negativo) y `codo`
 * doblan, `pie` es su inclinación respecto al suelo (negativo, de puntillas) y `abre` separa el brazo del cuerpo.
 * `separa` abre la pierna hacia fuera; `gira` tuerce la muñeca sobre el antebrazo y `palma` la dobla hacia fuera; `nuca` echa la cabeza atrás y `oreja` la vence hacia la derecha.
 * `rota` gira el brazo sobre sí mismo, hacia dentro: con el codo doblado, lleva el antebrazo de un lado a otro. `lado` y `avance` mueven la cadera (m) a la derecha
 * y hacia delante sin mover los pies del sitio (quien los use ha de plantarlos), y `hombros` los sube (m).
 */
export type Articulacion = 'cadera' | 'lado' | 'avance' | 'hombros' | 'pelvis' | 'ladeo' | 'tronco' | 'torso' | 'cabeza' | 'nuca' | 'oreja' | `${DeLado}${Lado}`;
export type Pose = Record<Articulacion, number>;

const G = Math.PI / 180, VUELTA = 2 * Math.PI;
const mezcla = (a: number, b: number, t: number) => a + (b - a) * t;
const entre = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));

const base = (): Pose => ({
 cadera: CADERA, lado: 0, avance: 0, hombros: 0, pelvis: 0, ladeo: 0, tronco: 0, torso: 0, cabeza: 0, nuca: 0, oreja: 0,
 separaI: 0, separaD: 0, musloI: 0, rodillaI: 0, pieI: 0, brazoI: 0, codoI: 0, abreI: 0, rotaI: 0, giraI: 0, palmaI: 0, musloD: 0, rodillaD: 0, pieD: 0, brazoD: 0, codoD: 0, abreD: 0, rotaD: 0, giraD: 0, palmaD: 0,
});
/** De pie, recto y con los brazos pegados: de aquí parte la postura de una estatua. */
export const poseRecta = base;
export const mezclarPoses = (a: Pose, b: Pose, t: number): Pose => mezclar(a, b, t);
function mezclar(a: Pose, b: Pose, t: number): Pose {
 if (t <= 0) return a;
 if (t >= 1) return b;
 const r = { ...a };
 for (const k in r) r[k as Articulacion] = mezcla(a[k as Articulacion], b[k as Articulacion], t);
 return r;
}

/** Curva suave por unas claves [t, valor], en orden; las pendientes de los extremos se pueden fijar. */
type Claves = readonly (readonly [number, number])[];
function curva(c: Claves, t: number, pendiente0 = 0, pendiente1 = 0): number {
 let i = 0;
 while (i < c.length - 2 && t > c[i + 1][0]) i++;
 const p = (j: number) => (j === 0 ? pendiente0 : j === c.length - 1 ? pendiente1 : (c[j + 1][1] - c[j - 1][1]) / (c[j + 1][0] - c[j - 1][0]));
 const [t0, a] = c[i], [t1, b] = c[i + 1], h = t1 - t0, u = entre((t - t0) / h), u2 = u * u, u3 = u2 * u;
 return (2 * u3 - 3 * u2 + 1) * a + (u3 - 2 * u2 + u) * h * p(i) + (3 * u2 - 2 * u3) * b + (u3 - u2) * h * p(i + 1);
}

/** Muslo y rodilla para poner el tobillo a x metros por delante de la cadera y a la altura y. */
function pierna(x: number, y: number, cadera: number): { muslo: number; rodilla: number } {
 const dy = cadera - y, d = entre(Math.hypot(x, dy), 0.2, (MUSLO + PIERNA) * 0.998);
 return {
  muslo: Math.atan2(x, dy) + Math.acos(entre((MUSLO ** 2 + d * d - PIERNA ** 2) / (2 * MUSLO * d), -1, 1)),
  rodilla: Math.acos(entre((MUSLO ** 2 + PIERNA ** 2 - d * d) / (2 * MUSLO * PIERNA), -1, 1)) - Math.PI,
 };
}
const alturaTobillo = (p: Pose, l: Lado) => p.cadera - MUSLO * Math.cos(p[`muslo${l}`]) - PIERNA * Math.cos(p[`muslo${l}`] + p[`rodilla${l}`]);

// ---------- andar y correr ----------

/**
 * Un ciclo (dos pasos) dura `ciclo` s. Cada pie apoya la parte `apoyo` del ciclo, de x0 a x1 respecto a la cadera, a la velocidad
 * del suelo; después vuela por las claves de x. `y`: altura del tobillo; `pie`: su inclinación en grados. t = 0 es el contacto.
 */
type Marcha = { ciclo: number; apoyo: number; x0: number; x1: number; x: Claves; y: Claves; pie: Claves; cadera: number; vaiven: number; centro: number };

const MARCHA_ANDAR: Marcha = {
 ciclo: 0.8, apoyo: 0.58, x0: 0.38, x1: 0.38 - ANDAR * 0.8 * 0.58,
 x: [[0.58, 0.38 - ANDAR * 0.8 * 0.58], [0.68, -0.5], [0.8, 0], [0.91, 0.36], [1, 0.38]],
 y: [[0, 0.115], [0.09, 0.07], [0.36, 0.085], [0.58, 0.235], [0.68, 0.27], [0.8, 0.17], [0.91, 0.13], [1, 0.115]],
 pie: [[0, 20], [0.09, 0], [0.36, -6], [0.58, -52], [0.68, -55], [0.8, -14], [0.91, 14], [1, 20]],
 cadera: 0.858, vaiven: -0.014, centro: 0.29,
};
function marchaCorrer(v: number): Marcha {
 const k = entre((v - 3) / 3), q = entre((v - CORRER) / 2); // q: de correr (6 m/s) a esprintar (8)
 const ciclo = mezcla(0.72, 0.6, k) - 0.06 * q, b = mezcla(0.34, 0.23, k) - 0.04 * q, l = v * ciclo * b, x0 = 0.37 * l, x1 = x0 - l, e = mezcla(0.6, 1, k);
 return {
  ciclo, apoyo: b, x0, x1,
  x: [[b, x1], [b + 0.13, x1 - 0.06 * e], [0.56, -0.24 * e], [0.7, 0.17 * e], [0.84, 0.43 * e], [0.93, x0 + 0.06 * e], [1, x0]],
  y: [[0, 0.095], [b * 0.4, 0.07], [b * 0.72, 0.105], [b, 0.25], [b + 0.13, mezcla(0.38, 0.55, k)], [0.56, mezcla(0.38, 0.53, k)], [0.7, mezcla(0.26, 0.38, k)], [0.84, mezcla(0.17, 0.25, k)], [0.93, 0.15], [1, 0.095]],
  pie: [[0, 4], [b * 0.4, 0], [b * 0.72, -16], [b, -48], [b + 0.13, -88], [0.56, -62], [0.7, -28], [0.84, -2], [0.93, 8], [1, 4]],
  cadera: mezcla(0.84, 0.835, k), vaiven: mezcla(0.016, 0.02, k), centro: b / 2,
 };
}
const marchaDe = (v: number) => (v <= ANDAR ? MARCHA_ANDAR : marchaCorrer(v));
/** Segundos de un ciclo a v m/s, y qué parte apoya cada pie. */
export const cicloDe = (v: number): number => marchaDe(v).ciclo;
export const apoyo = (v: number): number => marchaDe(v).apoyo;

const resto = (f: number) => ((f % 1) + 1) % 1;
function piernas(m: Marcha, fase: number, v: number): Pose {
 const p = base();
 // La cadera sube y baja una vez por paso.
 p.cadera = m.cadera - m.vaiven * Math.cos(2 * VUELTA * (fase - m.centro));
 for (const l of LADOS) {
  const f = resto(fase + (l === 'D' ? 0.5 : 0)), suelo = -v * m.ciclo;
  const x = f < m.apoyo ? m.x0 + suelo * f : curva(m.x, f, suelo, suelo);
  const a = pierna(x, curva(m.y, f), p.cadera);
  p[`muslo${l}`] = a.muslo; p[`rodilla${l}`] = a.rodilla; p[`pie${l}`] = curva(m.pie, f) * G;
 }
 return p;
}
/** Los brazos, cada uno al revés que su pierna. En grados. */
function brazos(p: Pose, fase: number, b: { amplitud: number; centro: number; codo: number; extra: number; abre: number }) {
 for (const l of LADOS) {
  const w = (l === 'D' ? 1 : -1) * Math.cos(VUELTA * fase - 0.15);
  p[`brazo${l}`] = (b.centro + b.amplitud * w) * G; p[`codo${l}`] = (b.codo + b.extra * w) * G; p[`abre${l}`] = b.abre * G;
 }
}
export function poseAndar(fase: number): Pose {
 const p = piernas(MARCHA_ANDAR, fase, ANDAR), c = Math.cos(VUELTA * fase);
 p.pelvis = -7 * G * c; p.torso = 8 * G * c; p.ladeo = 3 * G * Math.sin(VUELTA * fase); p.tronco = 4 * G;
 brazos(p, fase, { amplitud: 25, centro: 0, codo: 20, extra: 10, abre: 7 });
 return p;
}
export function poseCorrer(fase: number, v: number): Pose {
 v = entre(v, 3, ESPRINTAR);
 const k = (v - 3) / (CORRER - 3), p = piernas(marchaCorrer(v), fase, v), c = Math.cos(VUELTA * fase);
 p.pelvis = -9 * G * c; p.torso = 14 * G * c; p.ladeo = 4 * G * Math.sin(VUELTA * fase); p.tronco = mezcla(8, 14, k) * G;
 brazos(p, fase, { amplitud: mezcla(34, 48, k), centro: -6, codo: 88, extra: 16, abre: 10 });
 return p;
}

// ---------- cada cual anda a su manera ----------

/**
 * Cómo anda alguien: `zancada`, el largo de su paso respecto al normal; `brazos`, `codo` y `abre`, el vaivén de los brazos y cómo los lleva (grados);
 * `hombros` y `cadera`, lo que giran al andar (grados); `rebote`, lo que sube y baja (m); `tronco`, lo que se inclina (grados) y `nuca`, la cabeza
 * (negativo, mirando al suelo). `manos`: sueltas, en los bolsillos, a la espalda, mirando el móvil (en la izquierda), cargando una bolsa (en la izquierda) o empujando un carro.
 */
export type Andar = { zancada: number; brazos: number; codo: number; abre: number; hombros: number; cadera: number; rebote: number; tronco: number; nuca: number; manos: 'sueltas' | 'bolsillos' | 'espalda' | 'movil' | 'bolsa' | 'carro' };
/** Entre qué velocidades (m/s, a la medida del cuerpo) se anda con paso de paseo; por debajo, el mismo paso más despacio. */
const PASEO = { min: 0.7, max: 2.3 };

/** El paso de paseo a v m/s: cuanto más despacio, más corto y más pausado (a 1,3 m/s, 1,3 m cada dos pasos, uno por segundo). */
function marchaPaseo(v: number, zancada: number): Marcha {
 // La pierna no da para más de 0,95 m apoyada: quien da zancadas largas, a partir de ahí aprieta el paso en vez de alargarlo.
 const b = 0.63 - 0.025 * v, largo = Math.min(1.6 * Math.pow(v / ANDAR, 0.45) * zancada, 0.95 / b), ciclo = largo / v, tramo = largo * b;
 // Las mismas claves que MARCHA_ANDAR, a escala del tramo que el pie pasa apoyado: con un paso corto el talón se levanta menos.
 const r = tramo / (ANDAR * 0.8 * 0.58), q = Math.min(1, Math.pow(r, 1.3)), x0 = 0.41 * tramo, x1 = x0 - tramo, k = (1 - b) / 0.42;
 const alto = (y: number) => 0.07 + (y - 0.07) * q;
 return {
  ciclo, apoyo: b, x0, x1,
  x: [[b, x1], [b + 0.1 * k, x1 + 0.048 * r], [b + 0.22 * k, 0], [b + 0.33 * k, x0 - 0.02 * r], [1, x0]],
  y: [[0, alto(0.115)], [0.155 * b, 0.07], [0.62 * b, alto(0.085)], [b, alto(0.235)], [b + 0.1 * k, alto(0.27)], [b + 0.22 * k, alto(0.17)], [b + 0.33 * k, alto(0.13)], [1, alto(0.115)]],
  pie: [[0, 20 * q], [0.155 * b, 0], [0.62 * b, -6 * q], [b, -52 * q], [b + 0.1 * k, -55 * q], [b + 0.22 * k, -14 * q], [b + 0.33 * k, 14 * q], [1, 20 * q]],
  cadera: 0.858, vaiven: -0.014, centro: 0.5 * b,
 };
}
const paseo = (v: number) => entre(v, PASEO.min, PASEO.max);
/** Segundos de un ciclo (dos pasos) paseando a v m/s con esa zancada. */
export const cicloPaseo = (v: number, zancada: number): number => marchaPaseo(paseo(v), zancada).ciclo;
export const apoyoPaseo = (v: number, zancada: number): number => marchaPaseo(paseo(v), zancada).apoyo;

/** Andando a v m/s a la manera de `a`. */
export function poseAndarCon(fase: number, v: number, a: Andar): Pose {
 const vm = paseo(v), m = marchaPaseo(vm, a.zancada), p = piernas({ ...m, vaiven: -a.rebote }, fase, vm), c = Math.cos(VUELTA * fase), s = Math.sin(VUELTA * fase);
 p.pelvis = -a.cadera * G * c; p.torso = a.hombros * G * c; p.ladeo = 0.45 * a.cadera * G * s; p.tronco = a.tronco * G; p.nuca = a.nuca * G;
 brazos(p, fase, { amplitud: a.brazos, centro: 0, codo: a.codo, extra: a.codo * 0.4, abre: a.abre });
 return manos(p, a, c);
}
/** Lo que hacen las manos cuando no van sueltas; `c`, el vaivén del paso (de −1 a 1). */
function manos(p: Pose, a: Andar, c: number): Pose {
 if (a.manos === 'bolsillos') for (const l of LADOS) { const w = l === 'D' ? c : -c; p[`brazo${l}`] = (-7 + 3 * w) * G; p[`codo${l}`] = 32 * G; p[`abre${l}`] = 3 * G; p[`gira${l}`] = 0.5; }
 if (a.manos === 'espalda') for (const l of LADOS) { const w = l === 'D' ? c : -c; p[`brazo${l}`] = (-30 + 2 * w) * G; p[`codo${l}`] = 50 * G; p[`abre${l}`] = -7 * G; }
 if (a.manos === 'movil') { p.brazoI = (36 + 2 * c) * G; p.codoI = 104 * G; p.abreI = -3 * G; p.palmaI = -0.3; p.brazoD *= 0.6; p.torso *= 0.5; }
 if (a.manos === 'carro') for (const l of LADOS) { const w = l === 'D' ? c : -c; p[`brazo${l}`] = (22 + 1.5 * w) * G; p[`codo${l}`] = 62 * G; p[`abre${l}`] = 2 * G; p[`gira${l}`] = 0; }
 if (a.manos === 'bolsa') { p.brazoI = -3 * c * G; p.codoI = 5 * G; p.abreI = 9 * G; p.ladeo += 2.5 * G; p.brazoD *= 1.15; p.abreD += 4 * G; }
 return p;
}
/** Parado a la manera de `a`: el peso de una pierna a otra y la cabeza a lo suyo, sin dejar de estar quieto. */
function poseEspera(t: number, a: Andar): Pose {
 const p = poseReposo(Math.min(t, 2)), lento = Math.sin(t * 0.55), c = Math.cos(t * 0.8);
 p.ladeo = 2.2 * G * lento; p.torso = 2 * G * Math.sin(t * 0.37); p.tronco = a.tronco * 0.4 * G; p.nuca = a.nuca * G;
 for (const l of LADOS) { p[`brazo${l}`] = 2 * G; p[`codo${l}`] = Math.max(12, a.codo * 0.7) * G; p[`abre${l}`] = Math.max(5, a.abre) * G; }
 return manos(p, a, 0.3 * c);
}

// ---------- parado y en el aire ----------

const PARADO_S = 3;            // al cabo de estos segundos deja de respirar y no hace falta dibujar más
/** Parado hace t segundos: respira cada vez menos, hasta quedar quieto a los 3 s. */
export function poseReposo(t: number): Pose {
 const p = base(), calma = entre((PARADO_S - t) / 0.8), r = Math.sin(t * 1.9) * calma;
 p.cadera = 0.888 + 0.003 * r;
 for (const [l, x] of [['I', 0.015], ['D', -0.02]] as const) {
  const a = pierna(x, TOBILLO, p.cadera);
  p[`muslo${l}`] = a.muslo; p[`rodilla${l}`] = a.rodilla;
  p[`brazo${l}`] = (2 + r) * G; p[`codo${l}`] = 14 * G; p[`abre${l}`] = (6 + 0.7 * r) * G;
 }
 p.tronco = (1 + 0.8 * r) * G;
 return p;
}
/** Agachado con los pies en el suelo: `cadera` m de alto y los brazos en grados (atrás al coger impulso, delante al caer). */
function poseAgachado(cadera: number, brazo: number, tronco: number): Pose {
 const p = base();
 p.cadera = cadera; p.tronco = tronco * G;
 for (const [l, x] of [['I', 0.03], ['D', -0.01]] as const) {
  const a = pierna(x, TOBILLO, cadera);
  p[`muslo${l}`] = a.muslo; p[`rodilla${l}`] = a.rodilla; p[`brazo${l}`] = brazo * G; p[`codo${l}`] = 30 * G; p[`abre${l}`] = 10 * G;
 }
 return p;
}
/** En el aire. `u` va de 0 al despegar a 1 al caer (0,5 arriba del todo). En carrera, `delante` es la pierna que abre la zancada. */
export function poseSalto(u: number, enCarrera: boolean, delante: Lado = 'I'): Pose {
 const p = base(), arriba = Math.sin(Math.PI * u);
 for (const l of LADOS) {
  const d = l === delante;
  if (enCarrera) {
   p[`muslo${l}`] = (d ? mezcla(48, 34, u) + 18 * arriba : mezcla(-26, -8, u) - 8 * arriba) * G;
   p[`rodilla${l}`] = -(d ? mezcla(70, 14, u) : mezcla(28, 62, u) + 22 * arriba) * G;
   p[`pie${l}`] = (d ? mezcla(-20, 4, u) : -62) * G;
   p[`brazo${l}`] = (d ? -40 + 10 * arriba : 46 + 14 * arriba) * G;
   p[`codo${l}`] = (d ? 72 : 88) * G; p[`abre${l}`] = (12 + 20 * arriba) * G;
  } else {
   const a = pierna((d ? 0.02 : -0.02) + (d ? 0.15 : -0.08) * arriba, curva([[0, 0.17], [0.5, 0.33], [1, 0.1]], u) + (d ? 0.04 : -0.03) * arriba, 0.87);
   p[`muslo${l}`] = a.muslo; p[`rodilla${l}`] = a.rodilla; p[`pie${l}`] = curva([[0, -50], [0.5, d ? -16 : -34], [1, -10]], u) * G;
   p[`brazo${l}`] = (curva([[0, 15], [0.35, 80], [1, 32]], u) - (d ? 18 * arriba : 0)) * G; p[`codo${l}`] = mezcla(52, 38, u) * G; p[`abre${l}`] = (8 + 22 * arriba) * G;
  }
 }
 p.cadera = 0.87; p.tronco = (enCarrera ? 12 : 9) * G;
 return p;
}

// ---------- tras un atropello ----------

/**
 * Cojeando de la derecha: la pisa poco y casi sin doblarla, y al cargar sobre ella el cuerpo se hunde y se vence; la mano va al muslo.
 * `fase`, la del paso; `anda`, de 0 (parado, con el peso en la buena) a 1; `k`, cuánto cojea.
 */
export function poseCojear(p: Pose, fase: number, anda: number, k: number): Pose {
 if (k <= 0) return p;
 // La pierna mala apoya hacia la mitad del ciclo.
 const carga = Math.max(0, Math.cos(VUELTA * (fase - 0.72))) * anda, o: Pose = { ...p };
 o.cadera = p.cadera - 0.05 * carga - 0.012;
 o.tronco = p.tronco + (9 + 9 * carga) * G; o.ladeo = p.ladeo - (3 + 7 * carga) * G; o.torso = p.torso + 6 * G * carga;
 o.musloD = p.musloD * 0.6 + 5 * G; o.rodillaD = p.rodillaD * 0.45 - 9 * G; o.pieD = p.pieD * 0.5 - 6 * G * (1 - carga);
 const izquierda = pierna(MUSLO * Math.sin(p.musloI) + PIERNA * Math.sin(p.musloI + p.rodillaI), alturaTobillo(p, 'I'), o.cadera);
 o.musloI = izquierda.muslo; o.rodillaI = izquierda.rodilla;
 o.brazoD = 20 * G + 0.5 * o.musloD; o.codoD = 26 * G; o.abreD = 4 * G;
 o.brazoI = p.brazoI * 0.8 - 6 * G * carga; o.abreI = p.abreI + (8 + 14 * carga) * G; o.codoI = p.codoI + 14 * G;
 return mezclar(p, o, k);
}
/** De rodillas, a medio levantarse: una rodilla en el suelo y la mano apoyada en la otra. */
export function poseRodilla(): Pose {
 const p = base();
 p.cadera = 0.47; p.tronco = 34 * G;
 p.musloI = 82 * G; p.rodillaI = -88 * G; p.pieI = 0;
 p.musloD = -6 * G; p.rodillaD = -82 * G; p.pieD = -80 * G;
 p.brazoI = 42 * G; p.codoI = 52 * G; p.abreI = 6 * G; p.brazoD = 18 * G; p.codoD = 22 * G; p.abreD = 14 * G;
 return p;
}
/** Levantándose: de k = 0 (hecho un ovillo) a 1 (en `p`), pasando por una rodilla en el suelo. */
export const poseLevantarse = (p: Pose, k: number): Pose => (k < 0.5 ? mezclar(poseEncogido(p, 1, 0), poseRodilla(), suave(k * 2)) : mezclar(poseRodilla(), p, suave(k * 2 - 1)));
const suave = (t: number) => t * t * (3 - 2 * t);

// ---------- sigilo ----------

/** Manos y pies a los barrotes o a los peldaños: `w`, de −1 a 1, qué lado va por delante. */
function agarrado(w: number): Pose {
 const sube: Pose = { ...base(), tronco: 6 * G, nuca: 18 * G };
 for (const l of LADOS) {
  const s = l === 'D' ? w : -w;
  sube[`muslo${l}`] = (46 + 34 * s) * G; sube[`rodilla${l}`] = -(78 + 26 * s) * G; sube[`pie${l}`] = -24 * G;
  sube[`brazo${l}`] = (138 - 22 * s) * G; sube[`codo${l}`] = (38 + 30 * s) * G; sube[`abre${l}`] = 12 * G;
 }
 return sube;
}

const ZANCADA = 0.8, PELDANOS = 1.28; // m que se suben con un pie y con el otro: por una vertical y por unos peldaños
/** Por una escalera vertical, a `alto` metros del pie; `peso`: cuánto está ya agarrado a ella, de 0 a 1. */
export const poseEscalera = (p: Pose, alto: number, peso: number): Pose => mezclar(p, agarrado(Math.sin((alto / ZANCADA) * VUELTA)), peso);

/** Peldaños arriba (o abajo) andando deprisa, de dos en dos, a `alto` metros del pie: una pierna sube al siguiente mientras la otra empuja. */
export function poseEscalones(p: Pose, alto: number, peso: number): Pose {
 const w = Math.sin((alto / PELDANOS) * VUELTA), sube: Pose = { ...base(), tronco: 14 * G, nuca: -6 * G };
 for (const l of LADOS) {
  const s = l === 'D' ? w : -w;
  sube[`muslo${l}`] = (28 + 36 * s) * G; sube[`rodilla${l}`] = -(40 + 34 * s) * G; sube[`pie${l}`] = -4 * G;
  sube[`brazo${l}`] = (8 - 30 * s) * G; sube[`codo${l}`] = (58 - 12 * s) * G; sube[`abre${l}`] = 7 * G;
 }
 return mezclar(p, sube, peso);
}
/** Por una escalera, según de qué tipo sea. */
export const poseSubida = (p: Pose, { tipo, alto, agarra }: { tipo: 'zigzag' | 'vertical'; alto: number; agarra: number }): Pose => (tipo === 'zigzag' ? poseEscalones : poseEscalera)(p, alto, agarra);

/** Colgado de una cuerda, de cara a la pared: los pies apoyados en ella y las manos en la cuerda. `alto`: la altura a la que va, que mueve las piernas; `peso`, de 0 a 1. */
export function poseColgado(p: Pose, alto: number, peso: number): Pose {
 const w = Math.sin((alto / ZANCADA) * VUELTA), o: Pose = { ...base(), tronco: -12 * G, nuca: 14 * G };
 for (const l of LADOS) {
  const s = l === 'D' ? w : -w;
  o[`muslo${l}`] = (62 + 16 * s) * G; o[`rodilla${l}`] = -(58 + 12 * s) * G; o[`pie${l}`] = -30 * G;
  o[`brazo${l}`] = (l === 'D' ? 128 : 152) * G; o[`codo${l}`] = (l === 'D' ? 46 : 26) * G; o[`abre${l}`] = 4 * G; o[`separa${l}`] = 7 * G;
 }
 return mezclar(p, o, peso);
}

/**
 * `p` (colgado), pero pintando: los pies contra la pared, que queda a `pared` metros, y la izquierda arriba, que lleva a la cuerda Muneco.agarrarCabo.
 * De `alcance` (la que da el brazo que pinta) salen la altura del cuerpo, que se desliza por la cuerda en vez de agacharse, y el giro del tronco.
 */
export function posePintarColgado(p: Pose, alcance: Pose, pared: number, peso: number): Pose {
 const o: Pose = { ...alcance, tronco: alcance.tronco - 8 * G * (1 - entre(alcance.tronco / (15 * G))), nuca: 6 * G, brazoI: 165 * G, codoI: 20 * G, abreI: 6 * G };
 for (const l of LADOS) {
  const a = pierna(pared - PLANTA, o.cadera - (l === 'D' ? 0.34 : 0.5), o.cadera);
  o[`muslo${l}`] = a.muslo; o[`rodilla${l}`] = a.rodilla; o[`pie${l}`] = 72 * G; o[`separa${l}`] = 11 * G;
 }
 return mezclar(p, o, peso);
}
const PLANTA = 0.1; // m del tobillo a la pared, con la suela en ella

const CADERA_AGACHADO = 0.6;
/** `p`, pero agachado: los pies hacen lo mismo con la cadera más baja, el tronco se echa adelante y la cabeza mira al frente. `k`, de 0 a 1. */
export function poseSigilo(p: Pose, k: number): Pose {
 if (k <= 0) return p;
 const o: Pose = { ...p, cadera: CADERA_AGACHADO + (p.cadera - CADERA), tronco: p.tronco + 40 * G, nuca: 30 * G, ladeo: p.ladeo * 0.5 };
 for (const l of LADOS) {
  const x = MUSLO * Math.sin(p[`muslo${l}`]) + PIERNA * Math.sin(p[`muslo${l}`] + p[`rodilla${l}`]), a = pierna(x + (l === 'I' ? 0.08 : -0.08), alturaTobillo(p, l), o.cadera);
  o[`muslo${l}`] = a.muslo; o[`rodilla${l}`] = a.rodilla;
  o[`brazo${l}`] = p[`brazo${l}`] * 0.5 + 34 * G; o[`codo${l}`] = 62 * G; o[`abre${l}`] = 14 * G;
 }
 return mezclar(p, o, k);
}
/** Trepando una reja: se agarra arriba y sube a pulso, pasa por encima encogido y se deja caer. `k`, de 0 a 1; empieza y acaba en `p`. */
export function poseTrepar(p: Pose, k: number): Pose {
 const sube = agarrado(Math.sin(((k - 0.12) / 0.36) * 2 * Math.PI));
 const pasa: Pose = { ...base(), tronco: 52 * G, nuca: 24 * G };
 for (const l of LADOS) {
  const d = l === 'D' ? 12 : 0;
  pasa[`muslo${l}`] = (104 - d) * G; pasa[`rodilla${l}`] = -(112 - d) * G; pasa[`pie${l}`] = -20 * G;
  pasa[`brazo${l}`] = (34 + d) * G; pasa[`codo${l}`] = 16 * G; pasa[`abre${l}`] = 18 * G;
 }
 const cae = poseSalto(entre((k - 0.7) / 0.2), false), t = (a: number, b: number) => suave(entre((k - a) / (b - a)));
 return mezclar(mezclar(mezclar(mezclar(p, sube, t(0, 0.14)), pasa, t(0.4, 0.52)), cae, t(0.68, 0.8)), p, t(0.88, 1));
}

// ---------- en bici y en moto ----------

/** Medidas (m) desde el suelo y desde la vertical de la cadera, hacia delante: las comparten el dibujo y la postura. `eje`: el de los pedales. */
export const BICI = { radio: 0.34, delante: 0.74, detras: 0.36, sillin: 0.98, eje: [0.14, 0.29], biela: 0.165, manillar: [0.5, 1.04], direccion: { en: [0.5, 0.95], cae: 0.3 } } as const;
/** `tabla`: la altura a la que se pisa. En los dos, `direccion`: un punto del eje en que gira el manillar, y lo que ese eje cae hacia atrás. */
export const PATINETE = { radio: 0.11, delante: 0.55, detras: 0.5, tabla: 0.17, manillar: [0.36, 1.15], direccion: { en: [0.47, 0.2], cae: 0.117 } } as const;
export const MOTO = { radio: 0.31, delante: 0.86, detras: 0.6, sillin: 0.82, estribo: [0.08, 0.32], manillar: [0.46, 1.04] } as const;
const PALMA = 0.3;                    // del codo al hueco de la mano
/** Un tobillo: lo que está por delante de la cadera, su altura, lo que se inclina el pie y cuánto se abre hacia fuera (m). */
type Pisada = { x: number; y: number; punta: number; fuera?: number };
/** Con la cadera a `cadera` m, las manos en `mano` y cada tobillo donde diga `pie`. */
function poseSentado(cadera: number, tronco: number, mano: readonly [number, number] | ((l: Lado) => readonly [number, number]), pie: (l: Lado) => Pisada, abre: number): Pose {
 const p = base();
 p.cadera = cadera; p.tronco = tronco; p.nuca = tronco * 0.15;
 for (const l of LADOS) { const f = pie(l), baja = cadera - f.y, a = pierna(f.x, cadera - Math.hypot(baja, f.fuera ?? 0), cadera); p[`separa${l}`] = Math.atan2(f.fuera ?? 0, Math.max(0.2, baja)); p[`muslo${l}`] = a.muslo; p[`rodilla${l}`] = a.rodilla; p[`pie${l}`] = f.punta; }
 // El hombro, según se reparte la inclinación por la espalda (Muneco.poner).
 const x = 0.14 * Math.sin(tronco * 0.25) + 0.16 * Math.sin(tronco * 0.6) + 0.185 * Math.sin(tronco), y = cadera + 0.14 * Math.cos(tronco * 0.25) + 0.16 * Math.cos(tronco * 0.6) + 0.185 * Math.cos(tronco);
 for (const l of LADOS) {
  const m = typeof mano === 'function' ? mano(l) : mano, dx = m[0] - x, dy = y - m[1], d = entre(Math.hypot(dx, dy), 0.1, (BRAZO + PALMA) * 0.998);
  p[`brazo${l}`] = Math.atan2(dx, dy) - Math.acos(entre((BRAZO ** 2 + d * d - PALMA ** 2) / (2 * BRAZO * d), -1, 1));
  p[`codo${l}`] = Math.PI - Math.acos(entre((BRAZO ** 2 + PALMA ** 2 - d * d) / (2 * BRAZO * PALMA), -1, 1));
  p[`abre${l}`] = abre;
 }
 return p;
}
/** Los puños con el manillar girado `giro` rad (positivo, a la izquierda): el de dentro viene hacia atrás. */
const punos = ([x, y]: readonly [number, number], giro: number) => (l: Lado) => [x - (l === 'I' ? 0.23 : -0.23) * Math.sin(giro), y] as const;
/** La vista y algo el tronco van hacia donde se gira. */
const mirando = (p: Pose, giro: number): Pose => ({ ...p, torso: giro * 0.12, cabeza: giro * 0.6 });
/** Pedaleando: `vuelta`, rad que llevan los pedales; `aprieta`, de 0 a 1, lo que se echa adelante al esprintar; `giro`, el del manillar. */
export function poseBici(vuelta: number, aprieta: number, giro = 0): Pose {
 return mirando(poseSentado(BICI.sillin + 0.02, mezcla(0.5, 0.72, aprieta), punos(BICI.manillar, giro), l => {
  // La biela izquierda (+x del dibujo) empieza hacia delante; la rueda gira hacia abajo por delante.
  const a = vuelta + (l === 'I' ? 0 : Math.PI);
  return { x: BICI.eje[0] + BICI.biela * Math.cos(a) - 0.08, y: BICI.eje[1] - BICI.biela * Math.sin(a) + 0.1, punta: (-10 - 8 * Math.sin(a)) * G };
 }, 0.12), giro);
}
const EN_TABLA: Record<Lado, Pisada> = { D: { x: 0.14, y: PATINETE.tabla + TOBILLO, punta: 0, fuera: -0.03 }, I: { x: -0.18, y: PATINETE.tabla + TOBILLO, punta: 0, fuera: -0.03 } };
/** De pie en la tabla, un pie delante del otro y las rodillas sueltas. `v`, de 0 a 1: lo que se agacha con la velocidad. */
export function posePatinete(giro: number, v = 0): Pose {
 return mirando(poseSentado(PATINETE.tabla + CADERA - 0.05 - 0.04 * v, 0.1 + 0.1 * v, punos(PATINETE.manillar, giro), l => EN_TABLA[l], 0.16), giro);
}
/**
 * Subiéndose desde `lado` (1: por la izquierda): de `p`, de pie al lado (`k` = 0), a `fin`, ya encima (`k` = 1). Agarra el manillar, mete la pierna de
 * dentro por delante del sillín (por encima de la barra, si la hay) o pone el pie en la tabla, pasa el peso y sube la otra. Al revés, se baja.
 */
export function poseSubir(p: Pose, fin: Pose, clase: Clase, k: number, lado: 1 | -1): Pose {
 if (k <= 0) return p;
 if (k >= 1) return fin;
 const t = (a: number, b: number) => suave(entre((k - a) / (b - a))), tabla = clase === 'banana' || clase === 'pina', dentro: Lado = lado === 1 ? 'D' : 'I', pasa = t(0.25, 0.75);
 const alza = tabla ? 0.2 : clase === 'reparto' ? 0.62 : 0.42, va = t(0.08, 0.6), arco = Math.sin(Math.PI * va), pisa = tabla ? EN_TABLA.D : { x: 0.12, y: 0.3, punta: 0 };
 const medio = poseSentado(mezcla(CADERA - 0.03, fin.cadera, tabla ? t(0.3, 0.8) : t(0.55, 0.95)), 0.24, tabla ? PATINETE.manillar : BICI.manillar, l => l === dentro
  // La de dentro llega antes que el cuerpo; la otra se queda en el suelo hasta el final.
  ? { x: pisa.x * va + (tabla ? 0 : 0.16) * arco, y: mezcla(TOBILLO, pisa.y, va) + alza * arco, punta: -14 * G * arco, fuera: 0.24 * va * (1 - pasa) }
  : { x: tabla ? -0.18 - 0.12 * t(0.45, 0.7) * (1 - t(0.7, 0.95)) : 0, y: TOBILLO + 0.1 * t(0.65, 0.9), punta: -22 * G * t(0.5, 0.8), fuera: 0.22 * pasa }, 0.2);
 return mezclar(mezclar(p, medio, t(0, 0.22)), fin, t(0.68, 1));
}
export const poseMoto = (): Pose => poseSentado(MOTO.sillin + 0.07, 0.3, MOTO.manillar, () => ({ x: MOTO.estribo[0] - 0.04, y: MOTO.estribo[1] + 0.09, punta: 0 }), 0.3);

// ---------- sentado a dibujar ----------

/** En el suelo con las rodillas arriba, el cuaderno sobre los muslos, las dos manos en él y la cabeza baja. */
export function poseDibujo(): Pose {
 const [x, y] = HOJA_EN_MANO.p, p = poseSentado(0.13, 14 * G, [x, y], l => ({ x: l === 'I' ? 0.5 : 0.45, y: TOBILLO, punta: 0 }), 6 * G);
 return { ...p, nuca: -26 * G };
}

// ---------- la detención ----------

/** Hecho un ovillo: las rodillas al pecho y las manos cubriendo la cabeza. `k`, de 0 (p tal cual) a 1; `golpe`, de 0 a 1, lo encoge más. */
export function poseEncogido(p: Pose, k: number, golpe: number): Pose {
 const o = base();
 o.cadera = 0.3; o.tronco = (62 + 8 * golpe) * G;
 for (const l of LADOS) {
  const d = l === 'D' ? 0 : 7;
  o[`muslo${l}`] = (112 + d + 6 * golpe) * G; o[`rodilla${l}`] = -(128 + d) * G; o[`pie${l}`] = -(46 - 6 * golpe) * G;
  o[`brazo${l}`] = (92 + d) * G; o[`codo${l}`] = 128 * G; o[`abre${l}`] = 4 * G;
 }
 return mezclar(p, o, k);
}
/** Al teléfono: la mano derecha en la oreja. `k`, de 0 a 1. */
export function poseTelefono(p: Pose, k: number): Pose {
 return mezclar(p, { ...p, brazoD: 32 * G, codoD: 142 * G, abreD: 34 * G }, k);
}
/**
 * El brazo derecho con la lata: a la mochila por encima del hombro (`saca`), agitándola delante del pecho (`agita`, de −1 a 1), y lo que
 * pesa todo ello sobre la postura que traía (`peso`).
 */
export function poseLata(p: Pose, g: { peso: number; saca: number; agita: number }): Pose {
 if (g.peso <= 0) return p;
 // Delante del pecho, con el codo doblado: de ahí sale hacia la mochila y ahí se agita, con el antebrazo arriba y abajo.
 const o: Pose = { ...p, brazoD: 0.6, codoD: 1.75 + 0.42 * g.agita, abreD: 0.22, torso: p.torso - 0.05 * g.agita };
 const atras: Pose = { ...o, brazoD: 2.95, codoD: 2.45, abreD: 0.3, torso: p.torso - 0.22, tronco: p.tronco + 0.05 };
 return mezclar(p, mezclar(o, atras, g.saca), g.peso);
}
/** Aturdido por un latazo: doblado, con las manos en la cabeza y tambaleándose. `t`, segundos, para el vaivén. */
export function poseAturdido(p: Pose, t: number): Pose {
 const v = Math.sin(t * 3.1), o: Pose = { ...p, tronco: 0.42 + 0.06 * v, nuca: -0.3, ladeo: 0.07 * Math.sin(t * 1.9), torso: 0.1 * v, cadera: p.cadera - 0.05 };
 for (const l of LADOS) { o[`brazo${l}`] = 2.25; o[`codo${l}`] = 2.3; o[`abre${l}`] = 0.5; }
 return o;
}
/** Con la porra en alto (`alto`) y dando el golpe hacia el suelo (`golpe`), los dos de 0 a 1. */
export function posePorra(p: Pose, alto: number, golpe: number): Pose {
 if (alto <= 0) return p;
 const o: Pose = { ...p, brazoD: mezcla(2.5, 0.75, golpe), codoD: mezcla(0.9, 0.1, golpe), abreD: 0.2, torso: p.torso + mezcla(-0.25, 0.25, golpe) };
 if (golpe > 0) {
  o.tronco = p.tronco + 0.8 * golpe; o.cadera = p.cadera - 0.12 * golpe;
  for (const l of LADOS) {
   const a = pierna(l === 'D' ? -0.14 : 0.16, TOBILLO, o.cadera);
   o[`muslo${l}`] = mezcla(p[`muslo${l}`], a.muslo, golpe); o[`rodilla${l}`] = mezcla(p[`rodilla${l}`], a.rodilla, golpe);
  }
 }
 return mezclar(p, o, alto);
}

// ---------- montar y cargar el extintor ----------

const { entra: ENTRA, sale: SALE, saca: SACA, montar: MONTAR, recargar: RECARGAR } = AJUSTES.extintor.animacion;
/** De 0 a 1, lo que va de `a` a `b` de la labor. */
const tramo = (k: number, a: number, b: number) => suave(entre((k - a) / (b - a)));
/** Cuánto está ya en ello, con `k` hecho: entra y sale poco a poco de la postura que traía. */
export const pesoLabor = (k: number): number => tramo(k, 0, ENTRA) * (1 - tramo(k, 1 - SALE, 1));
const { fases: { pone: PONE, gira: GIRA, rosca: ROSCA, suelta: SUELTA, aprieta: APRIETA, afloja: AFLOJA } } = MONTAR, { vuelca: VUELCA, vierte: VIERTE, endereza: ENDEREZA } = RECARGAR.fases;
/** Lo que lleva en la mano: sale de la mochila y vuelve. */
const fuera = (k: number) => tramo(k, SACA[0], ENTRA) * (1 - tramo(k, 1 - SALE, SACA[1]));
/** Por dónde va al montar: la válvula `fuera` de la mochila, `puesta` en la boca, el `angulo` que se lleva girado (0 a mitad de camino), lo `enroscada` que está y el apretón final. */
export function faseMontar(k: number): { fuera: number; puesta: number; angulo: number; enroscada: number; aprieta: number } {
 const enroscada = entre((k - ROSCA[0]) / (ROSCA[1] - ROSCA[0]));
 return { fuera: fuera(k), puesta: tramo(k, PONE[0], PONE[1]), angulo: VUELTA * MONTAR.vueltas * (enroscada - 0.5), enroscada, aprieta: tramo(k, APRIETA[0], APRIETA[1]) * (1 - tramo(k, AFLOJA, 1 - SALE)) };
}
/** Por dónde va al cargar: el bote `fuera`, cuánto se `vuelca`, el `vaiven` mientras cae la pintura (de −1 a 1; 0 a mitad de camino) y, de 0 a 1 entre las dos bocas, por dónde van la punta y la cola del `chorro`. */
export function faseRecargar(k: number): { fuera: number; vuelca: number; vaiven: number; chorro: { punta: number; cola: number } } {
 const u = entre((k - VIERTE[0]) / (VIERTE[1] - VIERTE[0]));
 return { fuera: fuera(k), vuelca: tramo(k, VUELCA, VIERTE[0]) * (1 - tramo(k, VIERTE[1], ENDEREZA)), vaiven: Math.sin(VUELTA * RECARGAR.veces * (u - 0.5)) * Math.sin(Math.PI * u), chorro: { punta: tramo(k, VIERTE[0], VIERTE[0] + RECARGAR.cae), cola: tramo(k, VIERTE[1] - RECARGAR.cae, VIERTE[1]) } };
}
/** La misma postura con la izquierda y la derecha cambiadas. */
function espejo(p: Pose): Pose {
 const o: Pose = { ...p, lado: -p.lado, pelvis: -p.pelvis, ladeo: -p.ladeo, torso: -p.torso, cabeza: -p.cabeza, oreja: -p.oreja };
 for (const n of ['separa', 'muslo', 'rodilla', 'pie', 'brazo', 'codo', 'abre', 'rota', 'palma'] as const) { o[`${n}I`] = p[`${n}D`]; o[`${n}D`] = p[`${n}I`]; }
 o.giraI = -p.giraD; o.giraD = -p.giraI;
 return o;
}
/** Montando o cargando, de `lado`: con 1 trabaja la derecha; con -1, la izquierda, y todo va al revés. */
export function poseLabor(p: Pose, que: 'montar' | 'recargar', k: number, lado: 1 | -1 = 1): Pose {
 const pose = que === 'montar' ? poseMontar : poseRecargar;
 return lado === 1 || pesoLabor(k) <= 0 ? pose(p, k) : espejo(pose(espejo(p), k));
}
/** Como `mezclarPoses`, sin que los pies bajen del suelo al agacharse y al levantarse: se sube la cadera lo que falte. */
export function mezclarDePie(a: Pose, b: Pose, t: number): Pose {
 if (t <= 0) return a;
 if (t >= 1) return b;
 const r = mezclar(a, b, t), pie = (x: Pose) => Math.min(alturaTobillo(x, 'I'), alturaTobillo(x, 'D'));
 return { ...r, cadera: r.cadera + Math.max(0, mezcla(pie(a), pie(b), t) - pie(r)) };
}
/** Pone un brazo: [brazo, codo, abre], en grados. */
function brazo(p: Pose, l: Lado, [b, c, a]: readonly number[]) { p[`brazo${l}`] = b * G; p[`codo${l}`] = c * G; p[`abre${l}`] = a * G; }
/** Rodilla en tierra con el extintor de pie delante: la izquierda lo sujeta y la derecha lleva la válvula a la boca, la enrosca y da un apretón. `k`, de 0 a 1; empieza y acaba en `p`. */
export function poseMontar(p: Pose, k: number): Pose {
 const peso = pesoLabor(k);
 if (peso <= 0) return p;
 const f = faseMontar(k), gira = tramo(k, GIRA[0], GIRA[1]) * (1 - tramo(k, SUELTA[0], SUELTA[1])), s = gira * Math.sin(f.angulo), c = gira * Math.cos(f.angulo), a = f.aprieta;
 const o: Pose = { ...poseRodilla(), tronco: (MONTAR.tronco + MONTAR.aprieta * a) * G, nuca: MONTAR.nuca * G, torso: (4 * s - MONTAR.aprieta * a) * G };
 brazo(o, 'I', MONTAR.sujeta);
 // La mano da vueltas alrededor de la válvula, como a una manivela.
 brazo(o, 'D', MONTAR.boca.map((x, i) => mezcla(MONTAR.arriba[i], x, f.puesta) + c * MONTAR.radioX[i] + s * MONTAR.radioZ[i]));
 o.giraD = (MONTAR.muneca * s - 2 * MONTAR.muneca * a) * G;
 return mezclarDePie(p, o, peso);
}
/** De pie, con el extintor delante en la izquierda: la derecha levanta el bote, lo vuelca en la boca con un leve vaivén y lo baja. `k`, de 0 a 1; empieza y acaba en `p`. */
export function poseRecargar(p: Pose, k: number): Pose {
 const peso = pesoLabor(k);
 if (peso <= 0) return p;
 const f = faseRecargar(k), o: Pose = { ...p, tronco: RECARGAR.tronco * G, nuca: RECARGAR.nuca * G, torso: 0, cabeza: 0 };
 brazo(o, 'I', RECARGAR.sujeta);
 brazo(o, 'D', RECARGAR.vierte.map((x, i) => mezcla(RECARGAR.alto[i], x, f.vuelca) + f.vaiven * RECARGAR.vaiven[i]));
 return mezclar(p, o, peso);
}

// ---------- opinar de un graffiti ----------

const PALMAS_S = 0.3;         // lo que tarda cada palmada
/** Cuándo sale el escupitajo, en segundos desde que empieza el gesto. */
export const ESCUPE_S = 0.85;
/** Mirando la obra y, durante `dura` segundos, el gesto de cada opinión a los `t`. */
export function poseOpina(p: Pose, que: Opinion, t: number, dura: number): Pose {
 const k = suave(entre(Math.min(t / 0.3, (dura - t) / 0.35))), o: Pose = { ...p };
 if (que === 'bien') {
  // Las manos se juntan delante del pecho.
  const abiertas = Math.abs(Math.sin((Math.PI * t) / PALMAS_S)), bota = 1 - abiertas;
  for (const l of LADOS) { o[`brazo${l}`] = 38 * G; o[`codo${l}`] = 78 * G; o[`abre${l}`] = mezcla(-8, 16, abiertas) * G; o[`palma${l}`] = 28 * G; }
  o.tronco = p.tronco + (-3 + 2 * bota) * G; o.nuca = 5 * G * bota;
 } else if (que === 'normal') {
  // El peso en la izquierda, la cabeza vencida y la mano, plana, de un lado a otro.
  const w = Math.sin(2 * Math.PI * 1.5 * t);
  o.ladeo = 7 * G; o.torso = p.torso - 6 * G; o.oreja = 13 * G; o.nuca = 4 * G; o.tronco = p.tronco - 4 * G; o.cadera = p.cadera - 0.012;
  o.brazoD = 30 * G; o.codoD = 66 * G; o.abreD = 26 * G; o.giraD = 50 * G * w; o.palmaD = (12 + 30 * w) * G;
  o.brazoI = -4 * G; o.codoI = 10 * G; o.abreI = 5 * G;
  const a = pierna(0.17, TOBILLO, o.cadera), b = pierna(-0.02, TOBILLO, o.cadera);
  o.musloD = a.muslo; o.rodillaD = a.rodilla; o.musloI = b.muslo; o.rodillaI = b.rodilla;
 } else {
  // Coge aire hacia atrás, escupe de golpe hacia delante y se queda negando con la cabeza.
  const x = curva([[0, 0], [0.6, -1], [ESCUPE_S, 1], [1.15, 0.8], [1.6, 0.1], [dura, 0]], t), niega = entre((t - 1.4) / 0.3) * entre((dura - t) / 0.3);
  o.tronco = p.tronco + (x < 0 ? 13 : 27) * G * x; o.nuca = (x < 0 ? -26 : 4) * G * x;
  o.cabeza = p.cabeza + 24 * G * niega * Math.sin(2 * Math.PI * 1.4 * (t - 1.4));
  for (const l of LADOS) { o[`brazo${l}`] = -14 * G * Math.abs(x); o[`codo${l}`] = (18 + 16 * Math.abs(x)) * G; o[`abre${l}`] = 11 * G; }
 }
 return mezclar(p, o, k);
}

// ---------- la gente con un papel ----------

/** Con la cámara en la cara, a los `t` segundos de los `dura`: la sube con las dos manos, dobla un poco las rodillas y la baja. */
export function poseFoto(p: Pose, t: number, dura: number): Pose {
 const k = suave(entre(Math.min(t / 0.4, (dura - t) / 0.4))), o: Pose = { ...p, cadera: p.cadera - 0.02, tronco: p.tronco + 3 * G, nuca: 2 * G, torso: 0 };
 for (const l of LADOS) { o[`brazo${l}`] = 62 * G; o[`codo${l}`] = 112 * G; o[`abre${l}`] = 4 * G; o[`palma${l}`] = 0; o[`gira${l}`] = 0; }
 return mezclar(p, o, k);
}
/** Frotando la pared con el cepillo, a los `t` segundos: de arriba abajo con las dos manos. */
export function poseFrota(p: Pose, t: number): Pose {
 const k = suave(entre(t / 0.4)), w = Math.sin(VUELTA * 1.1 * t), o: Pose = { ...p, tronco: (8 - 5 * w) * G, torso: 6 * w * G, nuca: 4 * G };
 o.brazoD = (72 + 20 * w) * G; o.codoD = (30 - 12 * w) * G; o.abreD = 5 * G; o.palmaD = 0; o.giraD = 0;
 o.brazoI = (58 + 20 * w) * G; o.codoI = (52 - 12 * w) * G; o.abreI = -6 * G; o.palmaI = 0; o.giraI = 0;
 return mezclar(p, o, k);
}

/** Asomado a una barandilla: los codos en ella y el cuerpo vencido hacia delante; `chilla` (0 a 1), con una mano de bocina y el otro puño en alto. */
export function poseAsomado(p: Pose, t: number, chilla: number): Pose {
 const o: Pose = { ...p, tronco: (20 + 1.5 * Math.sin(t * 0.7)) * G, torso: 4 * G * Math.sin(t * 0.31), nuca: 8 * G, cabeza: 16 * G * Math.sin(t * 0.4) };
 for (const l of LADOS) { o[`brazo${l}`] = 38 * G; o[`codo${l}`] = 62 * G; o[`abre${l}`] = 6 * G; o[`gira${l}`] = 0; }
 if (chilla <= 0) return o;
 const w = Math.sin(VUELTA * 2.2 * t), c: Pose = { ...o, tronco: (30 + 3 * w) * G, nuca: 14 * G, cabeza: 0, torso: 0 };
 c.brazoI = 60 * G; c.codoI = 128 * G; c.abreI = 12 * G;
 c.brazoD = (104 + 16 * w) * G; c.codoD = (50 + 14 * w) * G; c.abreD = 12 * G;
 return mezclar(o, c, suave(entre(chilla)));
}

// ---------- los gestos de la rueda ----------

const ENTRA_EMOTE = 0.25;      // s que tarda en ponerse
/** Con el movimiento reducido, el momento del bucle en que se queda cada uno. */
const FIJO: Record<Emote, number> = { hola: 0.42, choque: 1, baile: 0.8, senala: 1, piensa: 2, disimula: 1.2, aplaude: 0.6, risa: 0.3 };
/** Un vaivén de −1 a 1, a `hz` vueltas por segundo; `fase`, en vueltas de retraso. */
const onda = (hz: number, t: number, fase = 0) => Math.sin(VUELTA * (hz * t - fase));
/** De 0 a 1 entre a y b, suave. */
const rampa = (t: number, a: number, b: number) => suave(entre((t - a) / (b - a)));
/** Llega pasándose un poco y vuelve: de 0 a 1. */
const conRebote = (u: number) => { const v = entre(u) - 1; return 1 + 2.6 * v * v * v + 1.6 * v * v; };

/** Dónde pisa cada pie: [delante, alto del tobillo, a la derecha], desde el punto entre los dos. */
type Pisadas = Record<Lado, readonly [number, number, number]>;
const PIES: Pisadas = { I: [0.015, TOBILLO, -ANCHO_CADERA - 0.015], D: [-0.02, TOBILLO, ANCHO_CADERA + 0.015] };
/** Pone las piernas para que cada tobillo esté donde se dice, se mueva como se mueva la cadera (`lado`, `avance`, `ladeo`, `pelvis`): así los pies no patinan. */
function plantar(p: Pose, pies: Pisadas = PIES): Pose {
 const sl = Math.sin(p.ladeo), cl = Math.cos(p.ladeo), sy = Math.sin(p.pelvis), cy = Math.cos(p.pelvis);
 for (const l of LADOS) {
  const s = l === 'D' ? 1 : -1, z0 = s * ANCHO_CADERA, [x, y, z] = pies[l];
  // Con la pelvis ladeada una cadera sube y la otra baja; girada, una se adelanta.
  const alta = p.cadera - z0 * sl, baja = alta - y, fuera = s * (z - p.lado - z0 * cl * cy), a = pierna(x - p.avance - z0 * cl * sy, alta - Math.hypot(baja, fuera), alta);
  p[`separa${l}`] = Math.atan2(fuera, baja); p[`muslo${l}`] = a.muslo; p[`rodilla${l}`] = a.rodilla;
 }
 return p;
}
/** Un brazo entero: [brazo, codo, abre, rota], en grados. */
function brazoCon(p: Pose, l: Lado, [b, c, a, r]: readonly number[]) { p[`brazo${l}`] = b * G; p[`codo${l}`] = c * G; p[`abre${l}`] = a * G; p[`rota${l}`] = r * G; p[`gira${l}`] = 0; p[`palma${l}`] = 0; }
/** El brazo que no hace nada: cuelga suelto y acompaña un poco. `w`, de −1 a 1. */
const suelto = (p: Pose, l: Lado, w = 0) => brazoCon(p, l, [3 + 3 * w, 16 + 4 * w, 7, 0]);

/** Saluda con la derecha en alto: el antebrazo va de un lado a otro y la mano lo sigue con retraso. El peso, en la izquierda. */
function emoteHola(p: Pose, t: number): Pose {
 const w = onda(1.2, t), tarde = onda(1.2, t, 0.2), sube = conRebote(t / 0.42), asiente = 0.5 - 0.5 * Math.cos(VUELTA * 0.6 * t);
 const o: Pose = { ...p, cadera: 0.884 + 0.004 * onda(0.6, t, 0.1), lado: -0.028, avance: 0, hombros: 0.006 * sube, pelvis: 2 * G, ladeo: 3 * G, tronco: -1.5 * G, torso: (-7 + 2.2 * tarde) * G, cabeza: (-5 + 1.5 * w) * G, oreja: (6 + 2.5 * tarde) * G, nuca: (4 - 7 * asiente) * G };
 brazoCon(o, 'D', [mezcla(20, 62, sube), mezcla(30, 104, sube) + 19 * w, mezcla(8, 40, sube) + 3 * tarde, -30 + 6 * w]);
 o.palmaD = (-8 - 16 * tarde) * G; o.giraD = -0.5;
 suelto(o, 'I', -tarde);
 return plantar(o);
}

const PASO = 0.17, BAILE_S = 2; // m que se va a cada lado, y lo que dura la vuelta
/** Burlesco: paso a un lado y junta, paso al otro y junta; la cadera marca cada tiempo y los hombros le llevan la contraria, mientras los brazos suben en dos golpes y bajan. */
function emoteBaile(p: Pose, t: number): Pose {
 const u = resto(t / BAILE_S) * BAILE_S, tiempo = Math.floor(u / 0.5), f = u / 0.5 - tiempo, h = ANCHO_CADERA + 0.02;
 // El pie que se mueve va por el aire, y solo él: 0 y 3, el derecho (va y vuelve); 1 y 2, el izquierdo.
 const va = rampa(f, 0.08, 0.72), aire = Math.sin(Math.PI * entre((f - 0.08) / 0.64)), zD = tiempo === 0 ? va * PASO : tiempo === 3 ? (1 - va) * PASO : tiempo === 1 || tiempo === 2 ? PASO : 0, zI = tiempo === 1 ? va * PASO : tiempo === 2 ? (1 - va) * PASO : 0;
 const enAire = (l: Lado) => ((l === 'D') === (tiempo === 0 || tiempo === 3) ? aire : 0);
 // La cadera, sobre el pie que apoya; llega al otro cuando este pisa.
 const lado = curva([[0, -0.035], [0.5, 0.8 * PASO], [1, PASO + 0.03], [1.5, 0.2 * PASO], [2, -0.035]], u), peso = (lado - PASO / 2) / (PASO / 2 + 0.035);
 const golpe = Math.cos(VUELTA * 2 * u), gira = Math.sin(VUELTA * u);
 const o: Pose = { ...p, cadera: 0.856 - 0.02 * golpe, lado, avance: 0.012 * gira, hombros: 0.008 * Math.max(0, -golpe), pelvis: 9 * G * gira, ladeo: (-7 * peso - 2.5 * Math.sin(VUELTA * 2 * u)) * G, tronco: (3 - 2 * golpe) * G, torso: -10 * G * gira, cabeza: (9 * peso - 6 * gira) * G, oreja: 6 * G * Math.sin(VUELTA * (u - 0.12)), nuca: (3 - 3 * golpe) * G };
 plantar(o, { I: [0.01, TOBILLO + 0.07 * enAire('I'), -h + zI], D: [-0.01, TOBILLO + 0.07 * enAire('D'), h + zD] });
 o.pieI = -26 * G * enAire('I'); o.pieD = -26 * G * enAire('D');
 // Los brazos: 40° → 90° → 140° y abajo otra vez, cada golpe en su tiempo, con un rebote al llegar.
 const ALTOS = [40, 90, 140, 90, 40], alto = mezcla(ALTOS[tiempo], ALTOS[tiempo + 1], conRebote(f / 0.55)), arriba = entre((alto - 40) / 100);
 for (const l of LADOS) {
  const s = l === 'D' ? 1 : -1;
  brazoCon(o, l, [alto + 10 * s * gira, mezcla(86, 52, arriba) + 8 * golpe, mezcla(16, 34, arriba) + 6 * s * peso, mezcla(-8, -26, arriba)]);
  o[`palma${l}`] = (14 * golpe - 8) * G; o[`gira${l}`] = 0.3 * s * gira;
 }
 return o;
}

const PIENSA_S = 5.5, CAMBIA_S = 0.9; // lo que aguanta en cada pierna, y lo que tarda en cambiar
/** El peso en la izquierda, la derecha al mentón y la otra cruzada sujetándole el codo; a ratos levanta la vista y se da unos toques. */
function pensando(p: Pose, t: number): Pose {
 const lento = onda(0.16, t), mira = rampa(t, 1.9, 2.5) * (1 - rampa(t, 3.6, 4.3)), toques = rampa(t, 2.5, 2.7) * (1 - rampa(t, 3.5, 3.7)) * Math.max(0, onda(2.4, t));
 const o: Pose = { ...p, cadera: 0.878 + 0.003 * lento, lado: -0.045 - 0.004 * lento, avance: 0, hombros: 0.004, pelvis: -4 * G, ladeo: 6.5 * G, tronco: (2 - 2 * mira) * G, torso: (5 + 1.5 * lento) * G, cabeza: (7 + 14 * mira) * G, oreja: (8 - 13 * mira) * G, nuca: (-7 + 19 * mira) * G };
 brazoCon(o, 'D', [51 + 2 * mira, 142 - 9 * toques, 17, 30]);
 brazoCon(o, 'I', [10, 69, -28, 41]);
 plantar(o, { I: PIES.I, D: [0.05, TOBILLO, PIES.D[2] + 0.02] });
 return o;
}
function emotePiensa(p: Pose, t: number): Pose {
 const vuelta = resto(t / (2 * PIENSA_S)) * 2 * PIENSA_S, otra = vuelta >= PIENSA_S, u = otra ? vuelta - PIENSA_S : vuelta;
 // Cada mitad, con una mano; al acabarla se pasa a la otra por el camino más corto, soltando las dos.
 const esta = otra ? espejo(pensando(espejo(p), u)) : pensando(p, u), sig = otra ? pensando(p, 0) : espejo(pensando(espejo(p), 0));
 return mezclarDePie(esta, sig, rampa(u, PIENSA_S - CAMBIA_S, PIENSA_S));
}

const DISIMULA_S = 4;
/** Las manos en los bolsillos, los hombros algo subidos, balanceándose de talones a puntas y mirando a un lado y a otro como quien no ha hecho nada; cada 4 s, el móvil a la oreja un momento. */
function emoteDisimula(p: Pose, t: number): Pose {
 const u = resto(t / DISIMULA_S) * DISIMULA_S, movil = rampa(u, 2.55, 2.95) * (1 - rampa(u, 3.55, 3.95));
 // Mira a un lado, se queda, y al otro: despacio, sin cruzar nunca la vista con nadie.
 const mira = curva([[0, 0], [0.5, 1], [1.05, 1], [1.7, -1], [2.3, -1], [2.8, 0], [4, 0]], u), mece = onda(0.5, t), arriba = 0.5 + 0.5 * onda(0.25, t, 0.1);
 const o: Pose = { ...p, cadera: 0.884 + 0.006 * Math.max(0, mece), lado: 0.012 * onda(0.25, t), avance: 0.018 * mece, hombros: 0.022 + 0.004 * mece, pelvis: 0, ladeo: 1.5 * G * onda(0.25, t), tronco: (-3 - 1.5 * mece) * G, torso: 6 * G * mira * (1 - movil), cabeza: 38 * G * mira * (1 - movil) - 6 * G * movil, oreja: 9 * G * movil, nuca: (5 + 5 * arriba) * G * (1 - movil) - 3 * G * movil };
 for (const l of LADOS) { brazoCon(o, l, [-7, 32, 3, 0]); o[`gira${l}`] = 0.5; }
 plantar(o);
 // De talones a puntas: los pies acompañan sin despegarse.
 o.pieI = o.pieD = -5 * G * Math.max(0, mece) + 3 * G * Math.max(0, -mece);
 return poseTelefono(o, movil);
}

/** El aplauso de quien opina bien de una pieza, sin final, y con el cuerpo acompañando cada palmada. */
function emoteAplaude(p: Pose, t: number): Pose {
 const o = poseOpina(p, 'bien', t, Infinity), junta = 1 - Math.abs(Math.sin((Math.PI * t) / PALMAS_S)), lento = onda(0.45, t);
 return plantar({ ...o, cadera: 0.884 - 0.007 * junta, lado: 0.014 * lento, ladeo: -2 * G * lento, hombros: 0.006 * junta, torso: 4 * G * lento, cabeza: -2 * G * lento, oreja: 3 * G * lento });
}

const RISA_S = 1.5;
/** A carcajadas: se echa atrás con la mano en el pecho y los hombros dando botes, y se dobla a coger aire antes de la siguiente. */
function emoteRisa(p: Pose, t: number): Pose {
 const u = resto(t / RISA_S) * RISA_S, atras = curva([[0, 0.85], [0.3, 1], [0.78, 0.9], [1.12, -0.9], [1.3, -0.75], [1.5, 0.85]], u), fuerza = 0.45 + 0.55 * Math.max(0, atras), bote = onda(6, t) * fuerza;
 const dobla = Math.max(0, -atras), echa = Math.max(0, atras), lento = onda(1 / RISA_S, t, 0.2);
 const o: Pose = { ...p, cadera: 0.884 - 0.055 * dobla - 0.004 * bote, lado: 0.012 * lento, avance: -0.03 * echa + 0.02 * dobla, hombros: 0.008 + 0.013 * bote, pelvis: 0, ladeo: 2 * G * lento, tronco: (-12 * echa + 25 * dobla + 1.5 * bote) * G, torso: (4 * lento - 6 * dobla) * G, cabeza: 5 * G * onda(2 / RISA_S, t), oreja: 6 * G * lento, nuca: (22 * echa - 16 * dobla + 3 * bote) * G };
 // La derecha no se despega del pecho; la izquierda cuelga y, al doblarse, va a la rodilla.
 brazoCon(o, 'D', [17 + 12 * dobla, 136 - 6 * dobla + 2 * bote, 27, 38]);
 brazoCon(o, 'I', [mezcla(-12, 30, dobla) + 2 * bote, mezcla(22, 30, dobla), mezcla(13, 6, dobla), 0]);
 return plantar(o, { I: [0.04, TOBILLO, PIES.I[2] - 0.025], D: [-0.04, TOBILLO, PIES.D[2] + 0.025] });
}

/** Lo que cambia el cuerpo de quien señala o choca la mano; el brazo derecho lo lleva después Muneco.alcanzar. */
export type ConEmote = {
 /** Señalando: hacia dónde, desde el rumbo del cuerpo (positivo, a la izquierda), y cuánto hacia arriba (rad). */ giro?: number; alto?: number;
 /** Chocando con alguien: segundos desde que se vio la pareja (sin pareja, null), y cuánto va ya con ella, de 0 a 1. */ juntos?: number | null; une?: number;
 /** Con el movimiento reducido. Por omisión, lo que diga `sinMovimiento()`. */ quieto?: boolean;
};
/** Señala: el tronco gira hasta 20° hacia allí, la cabeza lo mira y el cuerpo se echa atrás si es hacia arriba. */
function emoteSenala(p: Pose, t: number, giro: number, alto: number): Pose {
 const late = onda(0.3, t), a = entre(giro, -1.4, 1.4);
 const o: Pose = { ...p, cadera: 0.884 + 0.003 * late, lado: 0.02, avance: 0.03 - 0.03 * Math.max(0, alto), hombros: 0, pelvis: 0.18 * a, ladeo: -2.5 * G, tronco: (3 - 9 * Math.max(0, alto) + 5 * Math.max(0, -alto)) * G, torso: entre(a, -20 * G, 20 * G), cabeza: entre(a, -75 * G, 75 * G), oreja: 0, nuca: 0.6 * alto };
 brazoCon(o, 'D', [90 + alto / G, 6, 4, 0]);
 brazoCon(o, 'I', [-8, 22, 9, 0]);
 return plantar(o, { I: [-0.07, TOBILLO, PIES.I[2]], D: [0.09, TOBILLO, PIES.D[2]] });
}
/** Ofrece la mano: un pie delante, el cuerpo echado hacia ella y el hombro derecho por delante. Con pareja, acusa cada toque. */
function emoteChoque(p: Pose, t: number, juntos: number | null, une: number, quieto: boolean): Pose {
 const f = juntos === null ? null : faseChoque(juntos, quieto), late = quieto ? 0 : onda(0.42, t), va = f ? suave(entre(une)) : 0, atras = (f?.atras ?? 0) * va, golpe = (f?.golpe ?? 0) * va;
 const o: Pose = { ...p, cadera: 0.874 - 0.012 * golpe + 0.003 * late, lado: 0.015, avance: 0.07 + 0.05 * va - 0.05 * atras + 0.02 * golpe, hombros: 0.004, pelvis: 5 * G, ladeo: -2 * G, tronco: (6 + 5 * va - 4 * atras + 3 * golpe) * G, torso: (13 - 9 * atras + 5 * golpe) * G, cabeza: 0, oreja: -3 * G, nuca: (5 + 2 * golpe) * G };
 brazoCon(o, 'D', [92, 38, 8, -10]);
 brazoCon(o, 'I', [-14 - 6 * golpe, 28, 14 + 6 * golpe, 0]);
 return plantar(o, { I: [-0.11, TOBILLO, PIES.I[2]], D: [0.15, TOBILLO, PIES.D[2]] });
}

/**
 * El gesto de la rueda sobre la postura que se trae, a los `t` segundos de ponerlo: en `t` = 0 es `p` tal cual y entra en 0,25 s. Son bucles, sin final.
 * Con el movimiento reducido, una postura fija que se pone de golpe. Ninguno mueve los pies del sitio.
 */
export function poseEmote(p: Pose, cual: Emote, t: number, con: ConEmote = {}): Pose {
 const quieto = con.quieto ?? sinMovimiento(), k = quieto ? 1 : suave(entre(t / ENTRA_EMOTE));
 if (k <= 0) return p;
 if (quieto) t = FIJO[cual];
 const o = cual === 'hola' ? emoteHola(p, t) : cual === 'baile' ? emoteBaile(p, t) : cual === 'piensa' ? emotePiensa(p, t) : cual === 'disimula' ? emoteDisimula(p, t) : cual === 'aplaude' ? emoteAplaude(p, t) : cual === 'risa' ? emoteRisa(p, t)
  : cual === 'senala' ? emoteSenala(p, t, con.giro ?? 0, con.alto ?? 0) : emoteChoque(p, t, con.juntos ?? null, con.une ?? 1, quieto);
 return mezclarDePie(p, o, k);
}

// ---------- alcanzar un punto ----------

/**
 * `p` con el cuerpo puesto para que el brazo derecho llegue a un punto: la cadera a su altura, el tronco inclinado y girado
 * `giro` hacia él, y la cabeza mirándolo. `peso`: de 0 (p tal cual) a 1.
 */
export function poseAlcance(p: Pose, cadera: number, tronco: number, giro: number, peso: number): Pose {
 const r = { ...p }, baja = Math.max(0, p.cadera - cadera), sube = Math.max(0, cadera - 0.888);
 r.cadera = mezcla(p.cadera, cadera, peso);
 r.tronco = mezcla(p.tronco, tronco, peso);
 r.torso = mezcla(p.torso, giro * 0.6, peso);
 r.cabeza = mezcla(p.cabeza, giro, peso);
 for (const l of LADOS) {
  // Agachado, un pie adelante y el otro atrás, con el talón de atrás levantado; estirado, de puntillas.
  const atras = l === 'D', x = atras ? -0.02 - baja * 0.45 : 0.015 + baja * 0.35, talon = (atras ? baja * 0.12 : 0) + sube;
  const a = pierna(x, TOBILLO + talon * peso, r.cadera);
  r[`muslo${l}`] = mezcla(p[`muslo${l}`], a.muslo, peso); r[`rodilla${l}`] = mezcla(p[`rodilla${l}`], a.rodilla, peso);
  r[`pie${l}`] = mezcla(p[`pie${l}`], -talon * 7, peso);
 }
 // El brazo izquierdo acompaña: algo separado y, agachado, hacia la rodilla.
 r.brazoI = mezcla(p.brazoI, baja * 1.2, peso); r.codoI = mezcla(p.codoI, 0.35 + baja, peso); r.abreI = mezcla(p.abreI, 0.16, peso);
 return r;
}

// ---------- pasar de una a otra ----------

const FLEXION = 0.25;          // s que dura el flexionar las piernas al aterrizar
/** Hacia `meta`, sin tirones: a los `s` segundos ha hecho casi dos tercios. */
const hacia = (x: number, meta: number, s: number, dt: number) => { const y = x + (meta - x) * (1 - Math.exp(-dt / s)); return Math.abs(meta - y) < 1e-3 ? meta : y; };

/** Lo que necesita saber del cuerpo: su rapidez (m/s) y cómo va el salto. */
export type Movimiento = { velocidad: number; /** De 0 a 1. */ cojera?: number; agachado?: boolean } & Pick<Jugador, 'vy' | 'estado' | 't'>;

export class Animador {
 private fase = 0;
 private parado = 0;            // s sin moverse
 private aire = 0;              // de 0 (en el suelo) a 1 (postura de salto)
 private impulso = 0;
 private moverse = 0;           // de 0 (parado) a 1 (andando)
 private correr = 0;            // de 0 (andando) a 1 (corriendo)
 private caida = Infinity;      // s desde que aterrizó
 private fuerza = 0;            // cuánto se nota la caída
 private enCarrera = false;
 private agachado = 0;
 private delante: Lado = 'I';
 private anterior: Jugador['estado'] = 'suelo';
 /** Pisadas desde que empezó (una cada medio ciclo, con el pie en el suelo): para que suene cada paso. */
 pisadas = 0;

 private andar: Andar | null;

 /** `andar`: la manera de andar de un transeúnte; sin ella, la del jugador. */
 constructor(andar: Andar | null = null) { this.andar = andar; }

 /** Más de 3 s parado y ya asentado: la postura no cambia y no hace falta dibujar. */
 get quieto(): boolean { return this.parado >= PARADO_S && this.aire === 0 && this.impulso === 0 && this.moverse === 0 && this.caida > FLEXION && (this.agachado === 0 || this.agachado === 1); }

 avanzar(m: Movimiento, dt: number): Pose {
  const v = m.velocidad, enAire = m.estado === 'aire';
  if (enAire && this.anterior !== 'aire') {
   this.enCarrera = v > 2.5;
   // Se salta con la pierna que apoya y se abre la otra.
   this.delante = resto(this.fase) < 0.5 ? 'D' : 'I';
  }
  if (!enAire && this.anterior === 'aire') {
   this.caida = 0; this.fuerza = v > 1 ? 0.35 : 0.9;
   if (this.enCarrera) this.fase = this.delante === 'I' ? 0 : 0.5; // sigue corriendo con el pie que cae
  }
  this.anterior = m.estado;
  this.caida += dt;
  this.parado = v > 0.05 || m.estado !== 'suelo' ? 0 : this.parado + dt;
  this.aire = hacia(this.aire, enAire ? 1 : 0, enAire ? 0.08 : 0.05, dt);
  this.impulso = hacia(this.impulso, m.estado === 'impulso' ? 1 : 0, m.estado === 'impulso' ? 0.06 : 0.07, dt);

  // Se acelera en décimas de segundo: el cuerpo tarda un poco más en cambiar de paso, para que no dé un tirón.
  const a = this.andar, antes = Math.floor(this.fase * 2);
  const moverse = this.moverse = hacia(this.moverse, entre(v / (a ? 0.5 : 1.2)), a ? 0.12 : 0.06, dt), correr = this.correr = hacia(this.correr, entre((v - (a ? PASEO.max : 2.2)) / 0.8), 0.12, dt);
  if (!enAire) this.fase += a
   ? (dt / mezcla(cicloPaseo(v, a.zancada), cicloDe(entre(v, 3, ESPRINTAR)), correr)) * entre(v / PASEO.min)
   : (dt / mezcla(MARCHA_ANDAR.ciclo, cicloDe(entre(v, 3, ESPRINTAR)), correr)) * entre(v / ANDAR, moverse > 0 ? 0.4 : 0, 1);
  if (!enAire && v > 0.3 && Math.floor(this.fase * 2) !== antes) this.pisadas++;
  let p = a
   ? mezclar(poseEspera(this.parado, a), mezclar(poseAndarCon(this.fase, v, a), poseCorrer(this.fase, v), correr), moverse)
   : mezclar(poseReposo(this.parado), mezclar(poseAndar(this.fase), poseCorrer(this.fase, v), correr), moverse);
  this.agachado = hacia(this.agachado, m.agachado && !enAire ? 1 : 0, 0.09, dt);
  p = poseSigilo(p, this.agachado);
  p = mezclar(p, poseAgachado(0.68, -35, 28), this.impulso);
  if (this.caida < FLEXION) p = mezclar(p, poseAgachado(0.68, 14, 24), this.fuerza * Math.sin((Math.PI * this.caida) / FLEXION));
  p = mezclar(p, poseSalto(enAire ? entre((1 - m.vy / DESPEGUE) / 2) : 1, this.enCarrera, this.delante), this.aire);
  if (m.cojera) p = poseCojear(p, this.fase, moverse, m.cojera * (1 - this.aire));
  return this.pisar(p, enAire ? 0 : m.cojera ? 1 : 1 - moverse);
 }

 /** Al mezclar posturas los pies pueden quedar por debajo del suelo: se sube la cadera. Parado (`firme` = 1), también se baja hasta apoyar. */
 private pisar(p: Pose, firme: number): Pose {
  const hueco = Math.min(alturaTobillo(p, 'I'), alturaTobillo(p, 'D')) - TOBILLO;
  return { ...p, cadera: p.cadera - (hueco < 0 ? hueco : hueco * firme * (1 - this.aire)) };
 }
}

