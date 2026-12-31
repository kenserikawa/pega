// El movimiento del jugador a pie de calle: acelerar, frenar, saltar y caer, con el suelo y los choques de mundo.ts.
import type { Punto } from '../../datos/lib/tipos.ts';
import { AJUSTES } from './ajustes.ts';
import { aleroBajo, alturaPiso, alturaSuelo, enTejado, type Mundo, sitioDePie, sobreLaCalle } from './mundo.ts';
import { metrosCaidos, moverEnAlto, porCaida } from './vertical.ts';

export const ANDAR = 2, CORRER = 6, ESPRINTAR = AJUSTES.stamina.velocidad; // m/s
export const GRAVEDAD = 9.8, ALTURA_SALTO = 0.5;
export const DESPEGUE = Math.sqrt(2 * GRAVEDAD * ALTURA_SALTO); // m/s hacia arriba: 0,64 s en el aire
const ACELERAR = 12, FRENAR = 20, EN_EL_AIRE = 3;        // m/s²
const IMPULSO = 0.1;                  // s agachado antes de saltar en parado
const BUFER = 0.1;                    // s que se recuerda haber pulsado saltar antes de aterrizar
const GIRAR = 10;                     // rad/s: lo que tarda el cuerpo en volverse
const PASO = 1 / 120, DT_MAX = 0.1;   // pasos fijos; un fotograma largo (pestaña congelada) no lleva lejos
const CUERPO = 1.8;                   // m de los pies a la coronilla, con un poco de aire
const DESPACIO = 1;                   // m/s: por debajo, se salta como en parado
const DE_TEJADO = 2;                  // m: más de lo que cae un salto a la carrera cuesta abajo

/** Lo que pide el visitante en un fotograma: hacia dónde (unitario, o [0, 0]), si corre y si acaba de pulsar saltar. `velocidad`: otra que la de andar o correr (el sprint, los policías). */
export type Orden = { dir: Punto; corre: boolean; saltar: boolean; velocidad?: number };
export const QUIETO: Orden = { dir: [0, 0], corre: false, saltar: false };
/** Cojo: ni corre ni salta. */
export const cojear = (o: Orden): Orden => ({ ...o, corre: false, saltar: false, velocidad: AJUSTES.atropello.cojeando });
/** Con peso encima: a `factor` veces el paso que llevaría. */
export const conPeso = (o: Orden, factor: number): Orden => (factor === 1 ? o : { ...o, velocidad: (o.velocidad ?? (o.corre ? CORRER : ANDAR)) * factor });

/** `y`: altura de los pies. `t`: segundos en el estado. `bufer`: segundos que aún vale el salto pulsado. `cima`: lo más alto del vuelo. `caida`: los metros caídos, solo en el paso en que aterriza. `deAlto`: el último vuelo empezó por encima de la calle. */
export type Jugador = { p: Punto; y: number; v: Punto; vy: number; rumbo: number; estado: 'suelo' | 'impulso' | 'aire'; t: number; bufer: number; cima?: number; caida?: number; deAlto?: boolean };

export const crearJugador = (m: Mundo, p: Punto, rumbo: number): Jugador =>
 ({ p: [p[0], p[1]], y: alturaSuelo(m, p), v: [0, 0], vy: 0, rumbo, estado: 'suelo', t: 0, bufer: 0 });

export const parado = (j: Jugador): boolean => j.estado === 'suelo' && Math.hypot(j.v[0], j.v[1]) < 0.01;

export function pasoJugador(m: Mundo, j: Jugador, o: Orden, dt: number): Jugador {
 const r: Jugador = { ...j };
 if (r.caida !== undefined) r.caida = undefined; // sin borrarla: hay quien copia el resultado encima del anterior
 if (o.saltar) r.bufer = BUFER;
 const total = Math.min(DT_MAX, Math.max(0, dt)), n = Math.ceil(total / PASO - 1e-9);
 for (let i = 0; i < n; i++) avanzar(m, r, o, total / n);
 return r;
}

function avanzar(m: Mundo, r: Jugador, o: Orden, dt: number) {
 r.t += dt;
 // Un vuelo cortado sin aterrizar (un atropello) no cuenta en el siguiente.
 if (r.estado !== 'aire' && r.cima !== undefined) r.cima = undefined;
 // Por un alero se va despacio, se venga como se venga, y sin saltar.
 const alero = aleroBajo(m, r.p, r.y), pisa = !!alero && r.estado !== 'aire' && alturaPiso(m, r.p, r.y) === alero.alto, tope = pisa ? AJUSTES.sigilo.agachado : Infinity;
 if (pisa) { r.bufer = 0; if (r.estado === 'impulso') r.estado = 'suelo'; frenar(r, tope); }
 // La velocidad se acerca a la pedida; en el aire, casi nada: se conserva la inercia. Al descolgarse a un alero, nada.
 const quiere = Math.hypot(o.dir[0], o.dir[1]) > 0 && !(r.estado === 'aire' && cercaDebajo(alero, r.y)), v = Math.min(tope, o.velocidad ?? (o.corre ? CORRER : ANDAR));
 const dx = o.dir[0] * v - r.v[0], dz = o.dir[1] * v - r.v[1], falta = Math.hypot(dx, dz);
 const masDeprisa = quiere && Math.hypot(r.v[0], r.v[1]) < v;
 const a = r.estado === 'aire' ? (quiere ? EN_EL_AIRE : 0) : masDeprisa ? ACELERAR : FRENAR;
 const k = falta > 0 ? Math.min(1, (a * dt) / falta) : 0;
 r.v = [r.v[0] + dx * k, r.v[1] + dz * k];

 const p = moverEnAlto(m, r.p, [r.v[0] * dt, r.v[1] * dt], r.y);
 // Contra una pared o un poste, la velocidad pasa a ser la que de verdad se lleva (nunca más que antes: el empujón no lanza).
 const real: Punto = [(p[0] - r.p[0]) / dt, (p[1] - r.p[1]) / dt], habia = Math.hypot(r.v[0], r.v[1]), hay = Math.hypot(real[0], real[1]);
 if (Math.hypot(real[0] - r.v[0], real[1] - r.v[1]) > 1e-3) r.v = hay > habia ? [(real[0] / hay) * habia, (real[1] / hay) * habia] : real;
 r.p = p;

 if (quiere) {
  const giro = Math.atan2(o.dir[0], o.dir[1]) - r.rumbo, corto = Math.atan2(Math.sin(giro), Math.cos(giro));
  r.rumbo += Math.max(-GIRAR * dt, Math.min(GIRAR * dt, corto));
 }

 const suelo = alturaPiso(m, r.p, r.y);
 if (r.estado === 'aire') {
  if (!m.techo) r.cima = Math.max(r.cima ?? r.y, r.y);
  r.y += r.vy * dt - (GRAVEDAD * dt * dt) / 2;
  r.vy -= GRAVEDAD * dt;
  // Bajo techo el salto va con la escalera: bajando no se despega de ella más de lo que salta.
  if (m.techo) r.y = Math.min(r.y, suelo + ALTURA_SALTO, Math.max(suelo, m.techo(r.p) - CUERPO));
  // Escaleras arriba el suelo puede alcanzarlo mientras aún sube.
  if (r.y <= suelo) { r.y = suelo; r.vy = 0; r.estado = 'suelo'; r.t = 0; aterrizar(m, r); }
 } else if (!m.techo && suelo < r.y - AJUSTES.vertical.apoyo) { r.estado = 'aire'; r.t = 0; r.vy = 0; r.cima = r.y; r.deAlto = sobreLaCalle(m, r.p, r.y); if (cercaDebajo(aleroBajo(m, r.p, r.y), r.y)) r.v = [0, 0]; }
 else r.y = suelo;

 if (r.estado === 'suelo' && r.bufer > 0) {
  r.bufer = 0;
  if (Math.hypot(r.v[0], r.v[1]) < DESPACIO) { r.estado = 'impulso'; r.t = 0; } else despegar(m, r);
 } else if (r.estado === 'impulso' && r.t >= IMPULSO) despegar(m, r);
 r.bufer = Math.max(0, r.bufer - dt);
}

/** ¿Está ese alero justo debajo, a la altura de un borde? Quien sale andando del tejado hacia él baja a plomo: con la inercia se pasaría de largo. */
const cercaDebajo = (x: ReturnType<typeof aleroBajo>, y: number): boolean => !!x && y - x.alto <= AJUSTES.vertical.borde;
function frenar(r: Jugador, tope: number) { const v = Math.hypot(r.v[0], r.v[1]); if (v > tope) r.v = [(r.v[0] / v) * tope, (r.v[1] / v) * tope]; }

function aterrizar(m: Mundo, r: Jugador) {
 if (r.cima === undefined) return;
 if (!m.techo) r.caida = metrosCaidos(r.cima, r.y);
 r.cima = undefined;
 // Cayendo para cojear o matarse no vale el salto pulsado antes de tiempo: volvería a despegar y `deAlto` sería ya el del salto nuevo.
 if (porCaida(r)) r.bufer = 0;
 // Al caer de un tejado se puede acabar entre la pared y un poste, o en una rendija: donde no se cabe ni se sale andando.
 if (!m.techo && (r.caida! > DE_TEJADO || enTejado(m, r.p, r.y))) { r.p = sitioDePie(m, r.p, r.y); r.y = alturaPiso(m, r.p, r.y); }
}
function despegar(m: Mundo, r: Jugador) { r.estado = 'aire'; r.t = 0; r.vy = DESPEGUE; r.deAlto = sobreLaCalle(m, r.p, r.y); }
