// Lo que se cuenta a los demás del recorrido propio: se graba entero y se manda de tarde en tarde, en un solo mensaje.
import { escribirRuta, MAX_MUESTRAS, type Muestra, type Tramo } from '../../comun/recorrido.ts';

const ERROR = 0.05, ERROR_RUMBO = 0.1; // m y rad que se pueden perder al quitar muestras
const MOVERSE = 0.01, GIRARSE = 0.02;  // por debajo, se está quieto
const CORTE_MS = 1000;                 // sin apuntar nada este rato (pestaña congelada), lo de en medio no se sabe

const giro = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a)));
const igual = (a: Muestra, b: Muestra) =>
 a.gesto === b.gesto && giro(a.rumbo, b.rumbo) < GIRARSE && Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) < MOVERSE;

/** Quita las muestras que se adivinan por las de al lado, con `k` veces el error permitido. */
function resumir(m: readonly Muestra[], k: number): Muestra[] {
 const quedan = new Set([0, m.length - 1]), porVer: [number, number][] = [[0, m.length - 1]];
 for (let par = porVer.pop(); par; par = porVer.pop()) {
  const [i, j] = par, a = m[i], b = m[j];
  let peor = 1, cual = -1;
  for (let n = i + 1; n < j; n++) {
   const q = m[n], u = (q.t - a.t) / (b.t - a.t), vuelta = Math.atan2(Math.sin(b.rumbo - a.rumbo), Math.cos(b.rumbo - a.rumbo));
   if (q.gesto !== a.gesto) { cual = n; break; } // ahí empieza otro gesto
   const e = Math.max(Math.hypot(a.x + (b.x - a.x) * u - q.x, a.y + (b.y - a.y) * u - q.y, a.z + (b.z - a.z) * u - q.z) / (ERROR * k), giro(a.rumbo + vuelta * u, q.rumbo) / (ERROR_RUMBO * k));
   if (e > peor) { peor = e; cual = n; }
  }
  if (cual < 0) continue;
  quedan.add(cual);
  porVer.push([i, cual], [cual, j]);
 }
 return m.filter((_, i) => quedan.has(i));
}

export class Grabador {
 /** Cada cuántos segundos se manda; 0, nunca. */
 private cada = 0;
 /** Hay que decir ya dónde se está, aunque se esté quieto. */
 private avisar = false;
 /** Desde lo último que se mandó o, si se está quieto, solo la de ahora. */
 private hechas: Muestra[] = [];

 ritmo(cada: number): void {
  if (!this.cada && cada) this.avisar = true;
  if (!cada) this.hechas = [];
  this.cada = cada;
 }

 /** Se llama cada 100 ms. Devuelve lo que hay que mandar ya, o null. */
 apuntar(m: Muestra): Tramo | null {
  if (!this.cada) return null;
  const antes = this.hechas.at(-1);
  if (antes && m.t <= antes.t) return null;
  if (antes && m.t - antes.t > CORTE_MS) {
   this.avisar ||= this.hechas.length > 1 || !igual(antes, m);
   this.hechas = [];
  }
  if (this.avisar) {
   this.avisar = false;
   this.hechas = [m];
   return escribirRuta([m]);
  }
  if (this.hechas.length <= 1 && (!antes || igual(antes, m))) {
   // la posición se queda la de antes: así, moviéndose muy despacio, acaba notándose
   this.hechas = [antes ? { ...antes, t: m.t } : m];
   return null;
  }
  this.hechas.push(m);
  if (m.t - this.hechas[0].t < this.cada * 1000) return null;
  let r = resumir(this.hechas, 1);
  for (let k = 2; r.length > MAX_MUESTRAS && k < 1000; k *= 2) r = resumir(this.hechas, k);
  this.hechas = [m];
  return escribirRuta(r.length > MAX_MUESTRAS ? r.slice(-MAX_MUESTRAS) : r);
 }
}
