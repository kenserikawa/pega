// Las comisarías y los hospitales: dónde están, a cuál vas cuando te pillan o te mata un coche, y lo que pierdes. Repartidas por el barrio
// y sin nombres ni escudos. Según OpenStreetMap solo hay dos comisarías (`luna` y `tudescos`): `marcenado` va en una oficina pública y
// `tribunal`, en una fachada cualquiera. De hospital hacen centros de salud y clínicas. Cuentas puras: el dibujo va en rotulosSedes.ts.
import { distanciaASegmento } from '../../datos/lib/plano.ts';
import type { Punto } from '../../datos/lib/tipos.ts';
import { AJUSTES } from './ajustes.ts';
import { edificiosAlrededor, estorbo, libre, type Mundo, recintoEn, sobreCalzada, vistaLibre } from './mundo.ts';
import { aLaVista, enMundo, MARGEN, SEPARACION, tramos } from './pared.ts';

export type TipoSede = 'comisaria' | 'hospital';
export type Sede = { id: string; tipo: TipoSede; p: Punto };
export const SEDES: readonly Sede[] = [
 { id: 'luna', tipo: 'comisaria', p: [124, 280] },
 { id: 'tudescos', tipo: 'comisaria', p: [241, 452] },
 { id: 'marcenado', tipo: 'comisaria', p: [-174, -427] },
 { id: 'tribunal', tipo: 'comisaria', p: [613, -50] },
 { id: 'palma', tipo: 'hospital', p: [90, -140] },
 { id: 'universidad', tipo: 'hospital', p: [192, -135] },
 { id: 'liria', tipo: 'hospital', p: [-320, -74] },
 { id: 'fuencarral', tipo: 'hospital', p: [583, 522] },
 { id: 'carranza', tipo: 'hospital', p: [470, -399] },
];

/** Su color y su dibujo, en blanco (cabe en un radio de 12): una estrella lisa y una cruz. Los usan los rótulos y los mapas. */
export const COLOR_SEDE: Record<TipoSede, string> = { comisaria: '#2039b8', hospital: '#d3122c' };
export const DIBUJO_SEDE: Record<TipoSede, string> = {
 comisaria: 'M0.0 -10.5L2.7 -3.7L10.0 -3.2L4.4 1.4L6.2 8.5L0.0 4.6L-6.2 8.5L-4.4 1.4L-10.0 -3.2L-2.7 -3.7Z',
 hospital: 'M-3 -9H3V-3H9V3H3V9H-3V3H-9V-3H-3Z',
};

const lejos = (a: Punto, b: Punto) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** A dónde vas si te cogen en `desde`: primero, a medias, comisaría u hospital; luego, uno de los que no están en la zona vigilada, de `radio` metros (siempre queda alguno: hay un test). */
export function sortearSede(desde: Punto, azar: () => number, tipo: TipoSede = azar() < 0.5 ? 'comisaria' : 'hospital', radio = 0): Sede {
 const l = SEDES.filter(s => s.tipo === tipo && lejos(s.p, desde) > Math.max(AJUSTES.sedes.lejos, radio));
 return l[Math.min(l.length - 1, Math.floor(azar() * l.length))];
}

/** `centro`, el del rótulo, sobre la puerta. `sale`: el punto de la acera en el que apareces. `rumbo`: hacia fuera, de espaldas a la puerta. */
export type Puerta = { sede: Sede; centro: [number, number, number]; normal: Punto; sale: Punto; rumbo: number };

const BUSCA = 18, PASO = 0.25;            // m alrededor de la sede, y cada cuánto se prueba a lo largo de la pared
const LARGA = 5, DELANTE = 4;             // m de pared, y a la vista delante: ni un entrante ni un rincón
const FUERA = [1.5, 2, 1.2, 2.5, 3];      // m de la pared al sitio en el que apareces

/** La puerta de una sede: en la fachada más cercana con sitio para el rótulo y con acera delante. null si no hay ninguna. */
export function puertaDe(m: Mundo, sede: Sede): Puerta | null {
 const { rotulo: { ancho, alto, y } } = AJUSTES.sedes, p = sede.p, hueco = ancho / 2 + MARGEN;
 const cerca = [...edificiosAlrededor(m, p, BUSCA)].filter(e => e.altura > y + alto + 1).flatMap(e => tramos(e, m.terreno))
  .filter(t => t.largo >= Math.max(LARGA, 2 * hueco)).map(t => ({ t, d: distanciaASegmento(p, t.a, t.b) })).filter(x => x.d < BUSCA).sort((a, b) => a.d - b.d);
 for (const { t } of cerca) {
  const ux = (t.b[0] - t.a[0]) / t.largo, uz = (t.b[1] - t.a[1]) / t.largo, s0 = (p[0] - t.a[0]) * ux + (p[1] - t.a[1]) * uz;
  const sitios: number[] = [];
  for (let s = hueco; s <= t.largo - hueco; s += PASO) sitios.push(s);
  for (const s of sitios.sort((a, b) => Math.abs(a - s0) - Math.abs(b - s0))) {
   const vista = aLaVista(m, t, s, hueco);
   if (!vista || vista[1] - vista[0] < 2 * hueco - 0.05) continue;
   const pared: Punto = [t.a[0] + ux * s, t.a[1] + uz * s], a = (d: number): Punto => [pared[0] + t.normal[0] * d, pared[1] + t.normal[1] * d];
   // La vista se mide cada medio metro.
   const sale = FUERA.map(a).find(q => libre(m, q) && !estorbo(m, q, 0.4) && !sobreCalzada(m, q) && recintoEn(m, q) === null && vistaLibre(m, q, pared) > lejos(q, pared) - 0.55
    && vistaLibre(m, q, [q[0] + t.normal[0], q[1] + t.normal[1]], DELANTE) >= DELANTE);
   if (sale) return { sede, ...enMundo(t, s, y, SEPARACION + 0.02), sale, rumbo: Math.atan2(t.normal[0], t.normal[1]) };
  }
 }
 return null;
}

/** Las latas que llevas pasado el susto: las de siempre, salvo que te las hayan quitado (`castigado`); entonces, hasta que juntes otras tantas o escapes. Recién cogido o muerto, tampoco: se te quitarían latas que no llevabas. Ni `ayudando` a otro a quien persiguen: ayudar tiene que costar algo. `caben`: las que dejan sitio las válvulas y los botes. */
export function rellenarLatas(latas: number, castigado: boolean, fase: string, sucesos: readonly string[], muerto: boolean, ayudando = false, caben: number = AJUSTES.latas.caben): { latas: number; castigado: boolean } {
 const { lleva } = AJUSTES.latas;
 castigado &&= !sucesos.includes('escapas') && latas < lleva;
 return { latas: fase === 'calma' && !castigado && !muerto && !ayudando && !sucesos.includes('pillado') ? Math.max(latas, Math.min(lleva, caben)) : latas, castigado };
}
