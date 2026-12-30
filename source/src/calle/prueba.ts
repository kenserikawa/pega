// Marcas inventadas, para medir lo que cuestan muchas: pegatinas (?pegatinas=2000), y pósters y pintadas (?multitud=1). No se guardan.
import type { Pegable, Punto, Zona } from '../../datos/lib/tipos.ts';
import { AJUSTES } from './ajustes.ts';
import { LIMITES } from '../comun/marcas.ts';
import { seSolapanEnAlto, medidas, type Pieza } from './graffiti.ts';
import { ALCANCE_SOLAPE, GIRO_MAX, GIRO_PEGATINA, type Pegatina, type Poster } from './guardado.ts';
import { crearMundo, edificiosAlrededor, libre } from './mundo.ts';
import { ABAJO, ARRIBA, sitioTocado, type Tramo, tramos } from './pared.ts';
import { encajar, superficies, V_MAX, V_MIN } from './superficies.ts';
import { zonaParaPintar } from './zonas.ts';

const FIRMAS = 20, RADIO = 60; // m
/** De 0 a 1, repartido por igual y siempre lo mismo: así dos medidas en el mismo sitio dibujan lo mismo. */
const azar = (n: number) => { const x = Math.sin(n * 12.9898) * 43758.5453; return x - Math.floor(x); };

/** Un número y una flecha, para ver si alguna sale del revés. */
const firma = (n: number, de = FIRMAS) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128"><g fill="none" stroke="hsl(${n * 360 / de} 80% 40%)" stroke-width="10"><path d="M16 104H108M86 84l22 20-22 20"/></g><text x="64" y="72" font-family="sans-serif" font-size="68" font-weight="bold" text-anchor="middle" fill="hsl(${n * 360 / de} 80% 30%)">R${n}</text></svg>`)}`;

/** `cuantas` pegatinas con FIRMAS firmas, a partes iguales entre los objetos a menos de RADIO de `desde`. */
export function pegatinasDePrueba(pegables: Pegable[], desde: Punto, cuantas: number): { pegatinas: Pegatina[]; firmas: Record<string, string> } {
 const firmas = Object.fromEntries(Array.from({ length: FIRMAS }, (_, n) => [`fprueba${n}`, firma(n)])), pegatinas: Pegatina[] = [];
 const cerca = pegables.filter(o => Math.hypot(o.p[0] - desde[0], o.p[1] - desde[1]) < RADIO).map(o => ({ id: o.id, caras: superficies(o) }));
 // Las que no caben donde les toca se saltan: el tope de vueltas es por si en ningún objeto cabe ninguna.
 for (let i = 0; cerca.length && pegatinas.length < cuantas && i < cuantas * 10; i++) {
  const { id, caras } = cerca[i % cerca.length], s = caras[Math.floor(azar(i + 0.1) * caras.length)];
  if (!s) continue;
  const giro = (azar(i + 0.2) * 2 - 1) * GIRO_PEGATINA, a = azar(i + 0.3), b = azar(i + 0.4);
  const sitio = s.tipo === 'cilindro' ? encajar(s, (a * 2 - 1) * Math.PI, V_MIN + b * (V_MAX - V_MIN), giro) : encajar(s, a - 0.5, b - 0.5, giro);
  if (sitio) pegatinas.push({ id: `sprueba${i}`, firma: `fprueba${i % FIRMAS}`, objeto: id, parte: s.parte, cara: s.cara, u: sitio.u, v: sitio.v, giro, fecha: '2026-12-28T00:00:00.000Z' });
 }
 return { pegatinas, firmas };
}

// ---------- la calle llena (?multitud=1) ----------
const ALREDEDOR = 150, CADA = 1, DELANTE = 1; // m
const COLORES = ['#e0245e', '#1a3fd6', '#2fa84f', '#f28c28', '#1f1f24'], GROSORES = [20, 50, 110], TRAZOS = 30, PUNTOS = 24;

/**
 * Los pósters y las pintadas de mucha gente en las paredes de alrededor de `desde`, cada uno de un autor (cada póster, con su
 * firma): donde el juego dejaría ponerlos a quien se plantara delante. Las pintadas llenan las paredes más cercanas y los
 * pósters van repartidos entre ellas, también encima. No se guardan ni se mandan.
 */
export function marcasDePrueba(zona: Zona, desde: Punto, posters: number, piezas: number): { posters: Poster[]; piezas: Pieza[]; firmas: Record<string, string> } {
 const m = crearMundo(zona), fecha = '2026-12-28T00:00:00.000Z', lejos = (p: Punto) => Math.hypot(p[0] - desde[0], p[1] - desde[1]);
 // Los puntos de pared de alrededor con sitio para estar de pie delante, del más cercano al más lejano.
 const sitios: { t: Tramo; s: number; p: Punto; pies: Punto; d: number }[] = [];
 for (const e of edificiosAlrededor(m, desde, ALREDEDOR)) for (const t of tramos(e, m.terreno))
  for (let s = CADA / 2; s < t.largo; s += CADA) {
   const p: Punto = [t.a[0] + ((t.b[0] - t.a[0]) / t.largo) * s, t.a[1] + ((t.b[1] - t.a[1]) / t.largo) * s], pies: Punto = [p[0] + t.normal[0] * DELANTE, p[1] + t.normal[1] * DELANTE];
   if (lejos(p) <= ALREDEDOR && libre(m, pies)) sitios.push({ t, s, p, pies, d: lejos(p) });
  }
 sitios.sort((a, b) => a.d - b.d);

 const pintadas: Pieza[] = [], aPieDeCalle = AJUSTES.zona.abajo + AJUSTES.zona.alto / 2;
 let hasta = 0; // cuántos sitios quedan a la distancia de las pintadas
 for (; hasta < sitios.length && pintadas.length < piezas; hasta++) {
  const { t, s, pies } = sitios[hasta];
  if (pintadas.some(q => q.edificio === t.edificio && q.tramo === t.indice && seSolapanEnAlto(q, aPieDeCalle) && Math.abs(q.s - s) < medidas(q).ancho / 2)) continue;
  const z = zonaParaPintar(m, pies, pintadas, undefined, Math.atan2(-t.normal[0], -t.normal[1]));
  if (typeof z === 'string' || z.pieza) continue;
  const n = pintadas.length, { tramo, s: centro, y } = z.sitio, mide = medidas(z.sitio), medioAlto = mide.alto * 500;
  const trazos = Array.from({ length: TRAZOS }, (_, k) => {
   const color = Math.floor(azar(n + k / 7) * COLORES.length), alto = (azar(n + k / 11) - 0.5) * medioAlto;
   return { color: COLORES[color], grosor: GROSORES[k % 3], puntos: Array.from({ length: PUNTOS * 2 }, (_, i) => Math.round(i % 2 ? alto + Math.sin(i / 3 + k + n) * medioAlto / 2 : (i / PUNTOS - 1) * mide.ancho * 400)) };
  });
  pintadas.push({ id: `gprueba${n}`, edificio: tramo.edificio, tramo: tramo.indice, s: centro, y, ...mide, fecha, trazos });
 }
 if (!piezas) hasta = sitios.length;

 const pegados: Poster[] = [];
 for (let i = 0; hasta && pegados.length < posters && i < posters * 20; i++) {
  const { p, pies, t } = sitios[Math.floor(azar(i + 0.5) * hasta)], alto = m.terreno.cota(...p) + ABAJO + azar(i + 0.6) * (ARRIBA - ABAJO);
  const sitio = sitioTocado(m, pies, [p[0], alto, p[1]], t.normal);
  if (!sitio || typeof sitio === 'string') continue;
  const n = pegados.length, { tramo, s, y } = sitio;
  if (pegados.filter(q => q.edificio === tramo.edificio && q.tramo === tramo.indice && Math.abs(q.s - s) < ALCANCE_SOLAPE && Math.abs(q.y - y) < ALCANCE_SOLAPE).length >= LIMITES.solapados) continue;
  pegados.push({ id: `pprueba${n}`, firma: `fmultitud${n}`, edificio: tramo.edificio, tramo: tramo.indice, s, y, giro: (azar(i + 0.7) * 2 - 1) * GIRO_MAX, fecha });
 }
 return { posters: pegados, piezas: pintadas, firmas: Object.fromEntries(pegados.map((p, n) => [p.firma, firma(n, posters)])) };
}
