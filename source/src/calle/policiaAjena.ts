// La policía que persigue a otros jugadores: se dibuja con las mismas figuras que la propia, donde dice el recorrido de cada uno.
// Solo se ve: ni choca, ni coge a nadie de aquí, ni la notan el tráfico o la gente.
import * as THREE from 'three';
import type { Punto } from '../../datos/lib/tipos.ts';
import { fueraDeSi, type Hace } from '../comun/policia.ts';
import type { Mirada } from './ajenos.ts';
import { AJUSTES } from './ajustes.ts';
import type { Coche } from './coche.ts';
import { Moto } from './moto.ts';
import type { Muneco } from './muneco.ts';
import { Peaton } from './peaton.ts';
import type { Agente } from './persecucion.ts';
import { Policia } from './policia.ts';
import type { PistaVista, Visto } from './red/reproductor.ts';

const { lejos: LEJOS, policias: POLICIAS, vehiculos: VEHICULOS } = AJUSTES.ayuda;
const DESVANECE = 0.3, TREPAR_S = 1.6, GOLPE_S = 0.75;  // s: en irse, en saltar una reja y en cada porrazo
const APARTE = 2 ** 32;                                 // en el visor, los policías van por encima de los jugadores

type PoliVisto = PistaVista<Hace> & { quien: number; secreta: boolean };

/** A quién se dibuja, de cerca a lejos. `vehiculos`: los perseguidos cuyos vehículos se dibujan. */
export function elegirPolicia(vistos: readonly Visto[], yo: Punto): { polis: PoliVisto[]; vehiculos: Visto[] } {
 const d = (x: { x: number; z: number }) => Math.hypot(x.x - yo[0], x.z - yo[1]);
 const cerca = (v: Visto) => Math.min(...v.policia!.vehiculos.map(d));
 return {
  polis: vistos.flatMap(v => v.policia?.polis.map(p => ({ ...p, quien: v.quien, secreta: v.policia!.secreta })) ?? []).filter(p => d(p) <= LEJOS).sort((a, b) => d(a) - d(b)).slice(0, POLICIAS),
  vehiculos: vistos.filter(v => v.policia?.vehiculos.length && cerca(v) <= LEJOS).sort((a, b) => cerca(a) - cerca(b)).slice(0, VEHICULOS),
 };
}

/** Un policía como los de aquí, con los segundos que lleva haciendo lo que hace. */
type Visible = Agente & { gesto: Hace; va: number };

/** El policía que se ve en `v`. `mareado`: le has dado y aún no se sabe si se para. */
export function comoAgente(v: PistaVista<Hace>, dt: number, antes: Visible | null, mareado: boolean): Visible {
 const { gesto } = v, va = antes?.gesto === gesto ? antes.va + dt : 0, enAlto = gesto === 'porra' || gesto === 'golpea';
 const u = (va / GOLPE_S) % 1, golpe = gesto !== 'golpea' ? Math.max(0, (antes?.golpe ?? 0) - 4 * dt) : u < 0.15 ? u / 0.15 : u < 0.3 ? 1 : Math.max(0, 1 - (u - 0.3) / 0.45);
 return {
  gesto, va, p: [v.x, v.z], y: v.y, rumbo: v.rumbo, v: [Math.sin(v.rumbo) * v.velocidad, Math.cos(v.rumbo) * v.velocidad], vy: 0, estado: 'suelo', t: 0, bufer: 0,
  porra: Math.max(0, Math.min(1, (antes?.porra ?? 0) + (enAlto ? 5 : -4) * dt)), golpe,
  aturdido: fueraDeSi(gesto) || mareado ? 1 : undefined,
  tirado: gesto === 'tirado' || gesto === 'levanta' || undefined,
  levanta: gesto === 'levanta' ? Math.min(1, va / AJUSTES.topar.levanta) : undefined,
  trepa: gesto === 'trepa' ? Math.min(1, va / TREPAR_S) : undefined,
  moto: gesto === 'moto' ? { p: [v.x, v.z], rumbo: v.rumbo, montada: true } : undefined,
 };
}

/** `queda`: lo que le falta para desvanecerse; null mientras esté. */
type Puesto = { figura: Policia | Peaton; a: Visible; queda: number | null };

export class PoliciaAjena {
 readonly grupo = new THREE.Group();
 private jugador: Muneco;
 private alto: (p: Punto) => number;
 private crearCoche: () => Coche;
 private puestos = new Map<number, Puesto>();
 private polis: Policia[] = [];      // los que no usa nadie
 private secretas: Peaton[] = [];
 private coches = new Map<string, Coche>();
 private motos = new Map<string, Moto>();
 private cochesLibres: Coche[] = [];
 private motosLibres: Moto[] = [];

 constructor(jugador: Muneco, alto: (p: Punto) => number, coche: () => Coche) { this.jugador = jugador; this.alto = alto; this.crearCoche = coche; }

 /** `ahora`: en ms, para las luces; sin `anima`, fijas. `mareado`: a quiénes les has dado y aún no se les ve parados. */
 poner(vistos: readonly Visto[], yo: Punto, dt: number, ahora: number, mirada: Mirada, mareado: (poli: number) => boolean, camara: THREE.Camera, anima = true): void {
  const { polis, vehiculos } = elegirPolicia(vistos, yo);
  let nuevos = 1; // de uno en uno, para no parar la imagen
  const usar = <T extends { grupo: THREE.Group }>(libres: T[], crear: () => T): T | null => {
   const x = libres.pop() ?? (nuevos-- > 0 ? crear() : null);
   if (x && !x.grupo.parent) this.grupo.add(x.grupo);
   return x;
  };

  const van = new Set(vehiculos.flatMap(v => v.policia!.vehiculos.map(w => `${v.quien}:${w.id}`)));
  const quitar = <T extends { grupo: THREE.Group }>(puestos: Map<string, T>, libres: T[], clase: 'coche' | 'moto') => {
   for (const [k, x] of puestos) {
    const [quien, id] = k.split(':').map(Number);
    if (van.has(k) && vehiculos.some(v => v.quien === quien && v.policia!.vehiculos.some(w => w.id === id && w.clase === clase))) continue;
    x.grupo.visible = false; puestos.delete(k); libres.push(x);
   }
  };
  quitar(this.coches, this.cochesLibres, 'coche');
  quitar(this.motos, this.motosLibres, 'moto');
  for (const v of vehiculos) for (const w of v.policia!.vehiculos) {
   const k = `${v.quien}:${w.id}`, e = { p: [w.x, w.z] as Punto, rumbo: w.rumbo, velocidad: w.velocidad };
   if (w.clase === 'coche') {
    const x = this.coches.get(k) ?? usar(this.cochesLibres, this.crearCoche);
    if (!x) continue;
    this.coches.set(k, x); x.grupo.visible = true;
    x.poner(e, ahora, anima, w.gesto === 'con');
   } else {
    const x = this.motos.get(k) ?? usar(this.motosLibres, () => new Moto(this.alto));
    if (!x) continue;
    this.motos.set(k, x); x.grupo.visible = true;
    x.poner(e, w.gesto === 'sin', ahora, anima, dt);
   }
  }

  for (const v of polis) {
   let x = this.puestos.get(v.id);
   if (!x) {
    const figura = v.secreta ? usar(this.secretas, () => new Peaton(this.jugador, v.id % 1000)) : usar(this.polis, () => new Policia(this.jugador));
    if (!figura) continue;
    if (figura instanceof Peaton) figura.estrenar(v.id % 1000);
    this.puestos.set(v.id, x = { figura, a: comoAgente(v, 0, null, false), queda: null });
   }
   x.queda = null;
   x.a = comoAgente(v, dt, x.a, mareado(v.id));
   this.dibujar(v.id, x, dt, 1, mirada, camara, anima, v.gesto === 'moto' ? this.suMoto(v, vistos) : null);
  }
  for (const [id, x] of this.puestos) {
   if (polis.some(v => v.id === id)) continue;
   x.queda = (x.queda ?? DESVANECE) - dt;
   if (x.queda > 1e-9) { x.a = { ...x.a, v: [0, 0] }; this.dibujar(id, x, dt, x.queda / DESVANECE, mirada, camara, anima, null); continue; }
   x.figura.grupo.visible = false;
   this.puestos.delete(id);
   if (x.figura instanceof Peaton) this.secretas.push(x.figura); else this.polis.push(x.figura);
   mirada.olvidar(APARTE + id);
  }
 }

 private dibujar(id: number, x: Puesto, dt: number, opaco: number, mirada: Mirada, camara: THREE.Camera, anima: boolean, moto: { ladeo: number; cuesta: number } | null) {
  const { figura, a } = x;
  if (!(figura.grupo.visible = mirada.ve(APARTE + id, a))) return;
  if (figura instanceof Peaton) figura.poner(a, dt, camara, anima); else figura.poner(a, dt, moto);
  figura.opacidad(Math.min(opaco, mirada.opaco(a)));
 }

 /** Lo que se inclina la moto en la que va: la más cercana de las de su perseguido. */
 private suMoto(v: PoliVisto, vistos: readonly Visto[]): Moto['balanceo'] | null {
  const suyas = vistos.find(x => x.quien === v.quien)?.policia?.vehiculos.filter(w => w.clase === 'moto') ?? [], d = (w: { x: number; z: number }) => Math.hypot(w.x - v.x, w.z - v.z);
  const [w] = [...suyas].sort((a, b) => d(a) - d(b));
  return (w && this.motos.get(`${v.quien}:${w.id}`)?.balanceo) ?? null;
 }

 /** Los que se ven, para reflejarlos en los escaparates. */
 get munecos(): Muneco[] { return [...this.puestos.values()].map(x => x.figura.muneco); }
 esconder(): void { for (const x of this.grupo.children) x.visible = false; }
 dispose(): void {
  for (const x of [...[...this.puestos.values()].map(p => p.figura), ...this.polis, ...this.secretas, ...this.coches.values(), ...this.motos.values(), ...this.cochesLibres, ...this.motosLibres]) x.dispose();
 }
}
