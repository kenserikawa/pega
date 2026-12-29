// Quien cae inconsciente: el cuerpo sin fuerzas (trapo.ts), lo que se queda en el suelo y cómo se levanta. Vale para la gente y para la policía.
import type { Punto } from '../../datos/lib/tipos.ts';
import type { Foto, Muneco } from './muneco.ts';
import { type Pose, poseEncogido, poseLevantarse } from './poses.ts';
import { type Alrededor, ejes, Trapo } from './trapo.ts';

const CAE_MAXIMO = 4.5, SUBE = 1.2;    // s que se calcula la caída como mucho, y m/s hacia arriba con los que sale
const TUMBARSE_S = 0.35, FUNDE = 0.4;  // s en caer sin física; parte de levantarse en la que se deja la postura del suelo
const suave = (t: number) => t * t * (3 - 2 * t);

/** `empujon`: la velocidad del golpe (m/s). `levanta`: de 0 a 1, lo que lleva de ponerse en pie. */
export type Cae = { p: Punto; y: number; rumbo: number; empujon?: Punto; levanta?: number };

export class Tumbado {
 private activo = false;
 /** null: cae sin física. */
 private trapo: Trapo | null = null;
 /** Lo echado que está, sin física. */
 private echado = 0;
 /** Cómo estaba al empezar a levantarse. */
 private foto: Foto | null = null;

 /** Ya está de pie, o es otro. */
 soltar(): void { this.activo = false; this.trapo = this.foto = null; this.echado = 0; }

 /** Dónde está el cuerpo mientras cae con física o ya en el suelo, y hacia dónde mirará al levantarse. */
 get cuerpo(): { p: Punto; rumbo: number; moviendose: boolean } | null {
  const t = this.trapo;
  if (!t) return null;
  // Echado sobre el lado derecho, la cabeza queda a la derecha de hacia donde mira.
  const [x, , z] = t.centro, { arriba } = ejes(t.puntos);
  return { p: [x, z], rumbo: Math.atan2(arriba[2], -arriba[0]), moviendose: this.seMueve };
 }
 private get seMueve(): boolean { return !!this.trapo && !this.foto && !this.trapo.quieto && this.trapo.t < CAE_MAXIMO; }

 /** Un fotograma en el suelo. `pose`: cómo estaría de pie. `con`: lo que hay alrededor para caer con física; sin ello, se echa sin más. */
 poner(m: Muneco, a: Cae, pose: Pose, dt: number, con?: Alrededor): void {
  const pies: [number, number, number] = [a.p[0], a.y, a.p[1]];
  if (!this.activo) {
   this.soltar(); this.activo = true;
   m.poner(pose); m.colocar(pies, a.rumbo);
   const v = a.empujon ?? [0, 0];
   this.trapo = con ? new Trapo(m.puntos(), [v[0], SUBE, v[1]]) : null;
  }
  if (a.levanta === undefined) {
   if (!this.trapo) { this.echado = Math.min(1, this.echado + dt / TUMBARSE_S); m.poner(poseEncogido(pose, this.echado, 0)); m.colocar(pies, a.rumbo, suave(this.echado)); }
   else if (con && this.seMueve) { this.trapo.avanzar(dt, con); m.trapo(this.trapo.puntos); }
   return;
  }
  if (this.trapo) this.foto ??= m.foto();
  m.poner(poseLevantarse(pose, a.levanta));
  m.colocar(pies, a.rumbo, 1 - suave(Math.min(1, a.levanta / 0.5)));
  if (this.foto) m.mezclar(this.foto, suave(Math.min(1, a.levanta / FUNDE)));
 }
}
