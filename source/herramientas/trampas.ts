// Busca dónde se queda encerrado el jugador: sitios a los que se llega jugando y de los que no se sale. Desde source/:
//   node --experimental-strip-types herramientas/trampas.ts
// Calle: a trozos de medio metro, qué queda separado de la calle de siempre (las rejas se trepan) y si se puede bajar o salir ahí.
// Tejados: desde lo alto de las ocho escaleras, andando, trepando bordes, por los aleros y dejándose caer o saltando a la carrera con el movimiento de verdad.
import { readFileSync } from 'node:fs';
import type { Edificio, Punto } from '../datos/lib/tipos.ts';
import { expandirVida } from '../datos/lib/vida.ts';
import { AJUSTES } from '../src/calle/ajustes.ts';
import { FUENTES } from '../src/calle/fuentes.ts';
import { type Jugador, pasoJugador } from '../src/calle/fisica.ts';
import { obstaculosVida } from '../src/calle/mobiliario.ts';
import { ESTACIONES, llegadaA, obstaculosBocas } from '../src/calle/metro.ts';
import { MONUMENTOS, obstaculosMonumentos } from '../src/calle/monumentos.ts';
import { alturaPiso, alturaSuelo, clave, crearMundo, edificioBajo, enTejado, libre, moverCuerpo, ponerObstaculos, puntosDeAcera, recintoEn, sobreLaCalle } from '../src/calle/mundo.ts';
import { tramos } from '../src/calle/pared.ts';
import { RECINTOS, VALLAS } from '../src/calle/recintosMalasana.ts';
import { puertaDe, SEDES } from '../src/calle/sedes.ts';
import { MUROS } from '../src/calle/soportes.ts';
import { anclajeAMano, bordeDelante, conSalida, desatascar, escalerasA, metrosCaidos, mortal, ponerAleros, ponerEscaleras, moverEnAlto } from '../src/calle/vertical.ts';
import { zonaReal } from '../src/test/zonaReal.ts';

const V = AJUSTES.vertical, Z = zonaReal(), M = crearMundo(Z, VALLAS, RECINTOS, MUROS), C = 0.5;
ponerObstaculos(M, [...obstaculosMonumentos([...MONUMENTOS, ...FUENTES]), ...obstaculosBocas(), ...obstaculosVida(expandirVida(JSON.parse(readFileSync('../assets/zonas/malasana-vida.json', 'utf8'))))]);
const suyos = Z.edificios.filter(e => [...V.escaleras, ...V.aleros].some(x => x.edificio === e.id)).flatMap(e => tramos(e, M.terreno));
ponerEscaleras(M, suyos); ponerAleros(M, suyos);
const redondo = (p: readonly number[]) => p.map(v => Math.round(v * 100) / 100), t0 = Date.now();
const CRUCE = Z.cruces.find(c => c.id === AJUSTES.esquina.cruce)!.p;
const cercano = (p: Punto) => { let d = Infinity, r: Edificio | null = null; for (const e of Z.edificios) for (const q of e.planta) { const x = Math.hypot(q[0] - p[0], q[1] - p[1]); if (x < d) { d = x; r = e; } } return r?.id; };

// ---------- la calle ----------
const xs = Z.limite.map(p => p[0]), zs = Z.limite.map(p => p[1]), i0 = Math.floor((Math.min(...xs) - 26) / C), i1 = Math.ceil((Math.max(...xs) + 26) / C), j0 = Math.floor((Math.min(...zs) - 26) / C), j1 = Math.ceil((Math.max(...zs) + 26) / C);
const ancho = i1 - i0 + 1, alto = j1 - j0 + 1, grupo = new Int32Array(ancho * alto).fill(-1); // −1, sin mirar; −2, no se cabe
const punto = (k: number): Punto => [(i0 + (k % ancho)) * C, (j0 + Math.floor(k / ancho)) * C];
/** ¿Se queda ahí el cuerpo? De una pared, un poste, un árbol o una fuente, el juego lo aparta. */
const cabe = (p: Punto): boolean => { if (!libre(M, p, false)) return false; const q = moverCuerpo(M, p, [0, 0]); return Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.15; };
for (let k = 0; k < grupo.length; k++) if (!cabe(punto(k))) grupo[k] = -2;
/** Los pasos estrechos no los ve una rejilla de medio metro: desde p, a pasos de 12 cm, ¿se llega a la calle de siempre sin alejarse de 12 m? */
function aFino(p: Punto): boolean {
 const D = 0.12, vistos = new Set<string>(['0,0']), l: Punto[] = [[0, 0]];
 for (const [i, j] of l) {
  const q: Punto = [p[0] + i * D, p[1] + j * D], n = (Math.round(q[1] / C) - j0) * ancho + Math.round(q[0] / C) - i0;
  if (grupo[n] === CALLE && Math.hypot(punto(n)[0] - q[0], punto(n)[1] - q[1]) < 0.2 && cabe(q)) return true;
  for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = `${i + a},${j + b}`; if (vistos.has(k) || Math.hypot(i + a, j + b) * D > 12) continue; vistos.add(k); if (cabe([p[0] + (i + a) * D, p[1] + (j + b) * D])) l.push([i + a, j + b]); }
 }
 return false;
}
const grupos: number[][] = [];
for (let k = 0; k < grupo.length; k++) if (grupo[k] === -1) {
 const g = grupos.length, l = [k]; grupo[k] = g;
 for (const q of l) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
  const x = (q % ancho) + a, z = Math.floor(q / ancho) + b, n = z * ancho + x;
  if (x >= 0 && z >= 0 && x < ancho && z < alto && grupo[n] === -1) { grupo[n] = g; l.push(n); }
 }
 grupos.push(l);
}
const grupoDe = (p: Punto): number => { let d = Infinity, g = -3; const x = Math.round(p[0] / C) - i0, z = Math.round(p[1] / C) - j0; for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const n = (z + b) * ancho + x + a, q = grupo[n]; if (q >= 0) { const e = Math.hypot(...([punto(n)[0] - p[0], punto(n)[1] - p[1]] as Punto)); if (e < d) { d = e; g = q; } } } return g; };
// La calle de siempre es el trozo más grande.
const CALLE = grupos.reduce((m, l, g) => (l.length > grupos[m].length ? g : m), 0);
console.log('calle', { trozos: grupos.length, mayor: grupos[CALLE].length * C * C, cruce: grupoDe(CRUCE) === CALLE });
/** Y por donde el cuerpo pasa resbalando, moviéndolo de verdad. */
function resbala(p: Punto): boolean {
 const vistos = new Map<string, Punto>([['', p]]);
 for (const a of vistos.values()) for (let k = 0; k < 16; k++) {
  const q = moverCuerpo(M, a, [Math.sin((k * Math.PI) / 8) * C, Math.cos((k * Math.PI) / 8) * C]), n = `${Math.round(q[0] * 4)},${Math.round(q[1] * 4)}`;
  if (vistos.has(n) || Math.hypot(q[0] - p[0], q[1] - p[1]) > 8) continue;
  if (grupoDe(q) === CALLE) return true;
  vistos.set(n, q);
 }
 return false;
}
const enCalle = (p: Punto) => grupoDe(p) === CALLE || aFino(p) || resbala(p);
// Entre muebles, árboles y paredes: trozos de sitio libre a los que no se llega andando, pero sí cayendo. Los patios ya los da por cerrados conSalida.
const rincones = grupos.flatMap((l, g) => (g !== CALLE && l.some(k => conSalida(M, punto(k))) && !enCalle(punto(l[0])) ? [l] : []));
console.log('  rincones de calle separados por muebles o postes:', rincones.length, 'm²', rincones.reduce((n, l) => n + l.length * C * C, 0));
for (const l of rincones.slice(0, 40)) console.log('   ', redondo(punto(l[0])), l.length * C * C, 'm²', cercano(punto(l[0])));
const bajan = grupos.map((l, g) => ({ g, l, acera: g === CALLE ? null : l.map(punto).find(p => !puntosDeAcera(M, p, 0).next().done) })).filter(x => x.acera && !enCalle(x.acera));
for (const { l, acera } of bajan) console.log('  se puede bajar desde el aire y no se sale:', redondo(acera!), l.length * C * C, 'm²', cercano(acera!));
for (const e of ESTACIONES) for (const b of e.bocas) { const x = llegadaA(M, b); if (!x || !enCalle(x.p)) console.log('  boca encerrada:', e.id, x && redondo(x.p)); }
for (const s of SEDES) { const x = puertaDe(M, s); if (!x || !enCalle(x.sale)) console.log('  sede encerrada:', s, x && redondo(x.sale)); }
let mudos = 0; const ejemplo: Punto[] = [];
for (const k of grupos[CALLE]) { const p = punto(k); if (libre(M, p) && !conSalida(M, p)) { mudos++; if (ejemplo.length < 5) ejemplo.push(p); } }
console.log('  puntos de la calle de siempre que conSalida da por encerrados:', mudos, JSON.stringify(ejemplo.map(redondo)));
for (const [k, r] of M.recintos.entries()) { const fuera = r.salidas.filter(p => !enCalle(p)); if (fuera.length === r.salidas.length) console.log('  recinto sin salida:', k, redondo(r.salidas[0] ?? [NaN, NaN])); }

// ---------- los tejados ----------
type Sitio = { p: Punto; y: number };
const llave = ({ p, y }: Sitio) => `${Math.round(p[0] / C)},${Math.round(p[1] / C)},${Math.round(y * 2)}`, sitios = new Map<string, Sitio>(), atras = new Map<string, string[]>(), salen = new Set<string>(), calles = new Map<string, Sitio & { de: Sitio }>();
const RUMBOS = Array.from({ length: 16 }, (_, k): Punto => [Math.sin((k * Math.PI) / 8), Math.cos((k * Math.PI) / 8)]);
let vuelos = 0, muertes = 0;
const vuela = (s: Sitio, dir: Punto, saltar: boolean): Jugador => {
 let j: Jugador = { p: s.p, y: s.y, v: [dir[0] * 6, dir[1] * 6], vy: 0, rumbo: Math.atan2(dir[0], dir[1]), estado: 'suelo', t: 1, bufer: 0 };
 vuelos++;
 for (let t = 0, aire = false; t < 6; t += 0.05) { j = pasoJugador(M, j, { dir, corre: true, saltar: saltar && t === 0 }, 0.05); if (j.estado === 'aire') aire = true; else if (aire || t > 0.4) break; if (aire && j.y < s.y - 9.7) break; }
 return j;
};
function vecinos(s: Sitio): Sitio[] {
 const r: Sitio[] = [], { p, y } = s; let borde = false;
 for (let k = 0; k < 8; k++) {
  const u = RUMBOS[k * 2], q: Punto = [(Math.round(p[0] / C) + Math.round(u[0] * 1.2)) * C, (Math.round(p[1] / C) + Math.round(u[1] * 1.2)) * C], h = alturaPiso(M, q, y + V.apoyo);
  if (Math.abs(h - y) <= V.apoyo && libre(M, q, true, h)) r.push({ p: q, y: h });
  // Por donde se pasa justo, resbalando por la pared, como el cuerpo de verdad.
  else { const z = moverEnAlto(M, p, [u[0] * C, u[1] * C], y), hz = alturaPiso(M, z, y); if (Math.abs(hz - y) <= V.apoyo) r.push({ p: z, y: hz }); }
  if (Math.abs(alturaPiso(M, [p[0] + u[0], p[1] + u[1]], Infinity) - y) > V.apoyo) borde = true;
 }
 if (borde) for (const u of RUMBOS) {
  const b = bordeDelante(M, p, y, Math.atan2(u[0], u[1]));
  if (b) r.push({ p: b.a, y: alturaPiso(M, b.a, Infinity) });
  if (alturaPiso(M, [p[0] + u[0] * 0.8, p[1] + u[1] * 0.8], Infinity) >= y - V.apoyo) continue;
  for (const salta of [false, true]) {
   const j = vuela(s, u, salta);
   if (Math.abs(j.y - y) <= V.apoyo && !salta) continue;
   if (j.estado !== 'suelo' || mortal(metrosCaidos(y, j.y))) { muertes++; continue; }
   r.push({ p: j.p, y: j.y });
  }
 }
 return r;
}
const cola: string[] = [], anota = (s: Sitio) => { const k = llave(s); if (!sitios.has(k)) { sitios.set(k, s); cola.push(k); } return k; };
for (const e of M.escaleras!) salen.add(anota({ p: e.arriba, y: e.yArriba }));
for (const x of M.aleros!) for (let s = x.s0 + 0.3; s < x.s1; s += C) { const { tramo: t } = x, p: Punto = [t.a[0] + ((t.b[0] - t.a[0]) * s) / t.largo + t.normal[0] * 0.3, t.a[1] + ((t.b[1] - t.a[1]) * s) / t.largo + t.normal[1] * 0.3], y = alturaPiso(M, p, 1e3); if (enTejado(M, p, y) && libre(M, p, true, y)) anota({ p, y }); }
let vistos = 0;
for (const k of cola) {
 if (!(++vistos % 5000)) console.log('  …', vistos, 'de', cola.length, vuelos, 'vuelos', Math.round((Date.now() - t0) / 1000), 's');
 const s = sitios.get(k)!;
 if (RUMBOS.some(u => anclajeAMano(M, s.p, s.y, Math.atan2(u[0], u[1])))) salen.add(k);
 for (const q of vecinos(s)) {
  if (!sobreLaCalle(M, q.p, q.y) && !enTejado(M, q.p, q.y)) { const n = `${Math.round(q.p[0])},${Math.round(q.p[1])}`; if (!calles.has(n)) calles.set(n, { ...q, de: s }); if (enCalle(q.p)) salen.add(k); continue; }
  const n = anota(q); (atras.get(n) ?? atras.set(n, []).get(n)!).push(k);
 }
}
const bien = new Set(salen); for (const k of bien) for (const q of atras.get(k) ?? []) bien.add(q);
const mal = cola.filter(k => !bien.has(k)).map(k => sitios.get(k)!);
console.log('tejados', { sitios: cola.length, vuelos, mortales: muertes, aCalle: calles.size, sinSalida: mal.length, s: Math.round((Date.now() - t0) / 1000) });
const porCasa = new Map<string, Sitio[]>(); for (const s of mal) { const e = edificioBajo(M, s.p, s.y)?.id ?? 'alero'; (porCasa.get(e) ?? porCasa.set(e, []).get(e)!).push(s); }
for (const [e, l] of porCasa) console.log('  tejado sin salida:', e, redondo([...l[0].p, l[0].y]), l.length * C * C, 'm²', 'escaleras según la policía:', escalerasA(M, l[0].p, l[0].y).length);
for (const s of calles.values()) if (!enCalle(s.p)) console.log('  hueco al que se cae y del que no se sale:', redondo([...s.p, s.y]), 'desde', redondo([...s.de.p, s.de.y]), cercano(s.p));
let paredes = 0, malPie = 0; for (const s of sitios.values()) for (const u of RUMBOS) { const a = anclajeAMano(M, s.p, s.y, Math.atan2(u[0], u[1])); if (!a) continue; paredes++; const pie: Punto = [a.tramo.a[0] + ((a.tramo.b[0] - a.tramo.a[0]) * a.s) / a.tramo.largo + a.tramo.normal[0] * 0.45, a.tramo.a[1] + ((a.tramo.b[1] - a.tramo.a[1]) * a.s) / a.tramo.largo + a.tramo.normal[1] * 0.45]; if (!enCalle(pie)) malPie++; }
console.log('cuerdas', { miradas: paredes, pieEncerrado: malPie });

// ---------- la red de seguridad ----------
const dispara = { calle: 0, recintos: 0, tejados: 0, aleros: 0 }, van = { calle: 0, recintos: 0, tejados: 0, aleros: 0 }, ej: unknown[] = []; let lento = 0, donde: number[] = [];
const mira = (en: keyof typeof van, p: Punto, y: number) => { van[en]++; const t = performance.now(), q = desatascar(M, p, y, CRUCE), d = performance.now() - t; if (d > lento) { lento = d; donde = redondo([...p, y]); } if (q) { dispara[en]++; if (ej.length < 12) ej.push([en, redondo([...p, y]), redondo(q.p)]); } };
for (let n = 0; n < grupos[CALLE].length; n += 1) { const p = punto(grupos[CALLE][n]); if (libre(M, p)) mira(recintoEn(M, p) === null ? 'calle' : 'recintos', p, alturaSuelo(M, p)); }
for (const k of bien) { const s = sitios.get(k)!; mira(edificioBajo(M, s.p, s.y) ? 'tejados' : 'aleros', s.p, s.y); }
console.log('desatascar', { peorMs: Math.round(lento), donde: JSON.stringify(donde), van, dispara, trampasDeTejado: mal.length, saca: mal.filter(s => desatascar(M, s.p, s.y, CRUCE)).length, s: Math.round((Date.now() - t0) / 1000) }, JSON.stringify(ej));
