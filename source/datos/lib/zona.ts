// Monta, valida y dibuja el fichero de zona a partir de las fuentes en crudo.
import { ALTURA_PLANTA } from './compacto.ts';
import type { Crossing } from './cruces.ts';
import type { Calle, Cruce, Edificio, Fuente, Pegable, Punto, Utm, Zona } from './tipos.ts';
import type { FarolaCruda, SenalCruda } from './fuentes.ts';
import { type Osm, callesOsm, limiteBarrio, semaforosOsm } from './osm.ts';
import { edificiosCatastro } from './catastro.ts';
import { aLocal, caja, dentro, distanciaASegmento, lonLatAUtm, r1, simplificar } from './geo.ts';
import { dentroDePoligono, recortarPolilinea } from './plano.ts';
import { calcularAceras } from './aceras.ts';
import { type Rejilla, calcularRelieve } from './relieve.ts';
import { accesosDeGaraje, situarVados } from './vados.ts';
import { colocarSemaforos, farolasEnColumna, senalesEnPostes } from './pegables.ts';

const RELACION = 8815803;
const DECORADO = 60;        // edificios y calles con algún vértice a menos de 60 m del límite
const TOL_EDIFICIO = 0.15;
const TOL_CALLE = 0.5;
const RECORTE_CALLES = 90;  // las calles se cortan a la caja del límite + 90 m (lo que cubre el suelo)
const TIPOS: Pegable['tipo'][] = ['senal', 'farola', 'semaforo'];

/** Edificios con las plantas mal o que dejan un hueco del que no se sale. Tras cambiarla, hay que rehacer malasana.json. */
export const PLANTAS_A_MANO: Record<string, number> = {
 'catastro:0053308VK4705C_part6': 2, // un cuerpo de 1,3 m² encajado en part4: con la suya, un pozo de 3,2 m en su tejado
};

export type Entrada = { osm: Osm; catastro: string[]; senales: SenalCruda[]; farolas: FarolaCruda[]; cruces: Crossing[]; descargado: string; terreno?: Rejilla };

const porId = <T extends { id: string }>(a: T, b: T) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
const enCaja = (p: Punto, [min, max]: [Punto, Punto]) => p[0] >= min[0] && p[0] <= max[0] && p[1] >= min[1] && p[1] <= max[1];

export function montarZona(e: Entrada): Zona {
 const limiteUtm = limiteBarrio(e.osm, RELACION, lonLatAUtm);
 const [minU, maxU] = caja(limiteUtm, 0);
 const origen: Utm = [Math.round((minU[0] + maxU[0]) / 2), Math.round((minU[1] + maxU[1]) / 2)];
 const aL = (u: Utm) => aLocal(u, origen);
 const alPunto = (lon: number, lat: number) => aL(lonLatAUtm(lon, lat));
 const limite = limiteUtm.map(u => aL(u as Utm));
 const decorado = caja(limite, DECORADO);
 const cerca = (p: Punto) => enCaja(p, decorado) && (dentro(p, limite) || limite.some((q, i) => i > 0 && distanciaASegmento(p, limite[i - 1], q) <= DECORADO));
 const cercaUtm = caja(limiteUtm, DECORADO) as [Utm, Utm];
 const enZonaUtm = (u: Utm) => enCaja(u, cercaUtm);

 const vistos = new Set<string>();
 const edificios: Edificio[] = [];
 for (const xml of e.catastro) {
  for (const b of edificiosCatastro(xml)) {
   const id = `catastro:${b.id.replace(/^ES\.SDGC\.BU\./, '')}`;
   if (vistos.has(id)) continue;
   vistos.add(id);
   const planta = simplificar(b.anillo.map(aL), TOL_EDIFICIO);
   if (planta.length < 4 || !planta.some(cerca)) continue;
   const plantas = PLANTAS_A_MANO[id] ?? b.plantas;
   edificios.push({ id, planta, plantas, altura: r1(plantas * ALTURA_PLANTA) });
  }
 }
 edificios.sort(porId);

 const todas = callesOsm(e.osm, alPunto).filter(c => c.eje.some(cerca));
 const nodos = semaforosOsm(e.osm, todas, alPunto);
 const recorte = caja(limite, RECORTE_CALLES);
 // La rampa de un garaje no es una calle: en su sitio sigue la acera, con un vado.
 const accesos = accesosDeGaraje(e.osm, edificios, alPunto);
 const calles: Calle[] = todas
  .filter(c => !accesos.vias.has(c.id))
  .flatMap(c => recortarPolilinea(simplificar(c.eje, TOL_CALLE), recorte).map((eje, i) => ({ ...c, id: i ? `${c.id}#${i + 1}` : c.id, eje })))
  .sort(porId);

 const cruces = e.cruces.map(([id, , nombre, lon, lat]) => ({ id, nombre, p: alPunto(lon, lat) })).filter(c => enCaja(c.p, decorado));
 const crucesZona: Cruce[] = cruces.filter(c => dentro(c.p, limite)).sort((a, b) => a.id - b.id);
 const colocados: Pegable[] = [
  ...senalesEnPostes(e.senales.filter(s => enZonaUtm(s.utm)), todas, aL, limite, edificios),
  ...farolasEnColumna(e.farolas.filter(f => enZonaUtm(f.utm)), edificios, aL, limite),
  ...colocarSemaforos(nodos, cruces, limite),
 ].sort(porId);
 const { aceras, peatonales, pegables } = calcularAceras({ limite, edificios, calles, pegables: colocados });

 const vados = situarVados(accesos.salidas.filter(p => dentro(p, limite)), edificios, calles);

 const fuentes: Fuente[] = [
  { nombre: `Ayuntamiento de Madrid: Señalización vertical, Unidades luminosas (farolas)${e.terreno ? ', Cruces semaforizados y Modelo digital del terreno (MDT) 2019' : ' y Cruces semaforizados'}`, url: 'https://datos.madrid.es', licencia: 'CC BY 4.0', descargado: e.descargado },
  { nombre: '© colaboradores de OpenStreetMap (base de datos derivada, publicada bajo ODbL)', url: 'https://www.openstreetmap.org/copyright', licencia: 'ODbL 1.0', descargado: e.descargado },
  { nombre: 'Dirección General del Catastro', url: 'https://www.sedecatastro.gob.es', licencia: 'CC BY 4.0', descargado: e.descargado },
 ];
 return { version: 1, id: 'malasana', nombre: 'Malasaña', origen, limite, edificios, calles, pegables, cruces: crucesZona, fuentes, aceras, peatonales, vados,
  ...(e.terreno && { relieve: calcularRelieve(e.terreno, origen, limite, edificios) }) };
}

function numerosRaros(v: unknown, ruta: string, salida: string[]) {
 if (typeof v === 'number') { if (!Number.isFinite(v)) salida.push(`Número no finito en ${ruta}`); return; }
 if (Array.isArray(v)) { v.forEach((x, i) => numerosRaros(x, `${ruta}[${i}]`, salida)); return; }
 if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) numerosRaros(x, `${ruta}.${k}`, salida);
}

export function validarZona(z: Zona): string[] {
 const problemas: string[] = [];
 const ids = new Set<string>();
 for (const o of [...z.edificios, ...z.calles, ...z.pegables]) {
  if (ids.has(o.id)) problemas.push(`Id repetido: ${o.id}`);
  ids.add(o.id);
 }
 for (const p of z.pegables) if (!dentro(p.p, z.limite)) problemas.push(`Pegable fuera del límite: ${p.id}`);
 for (const p of z.pegables)
  if (!(p.tipo === 'senal' && p.soporte === 'pared') && !z.aceras.some(a => dentroDePoligono(p.p, a))) problemas.push(`Poste en la calzada: ${p.id}`);
 const cruces = new Set<number>();
 for (const c of z.cruces) {
  if (cruces.has(c.id)) problemas.push(`Cruce repetido: ${c.id}`);
  cruces.add(c.id);
  if (!dentro(c.p, z.limite)) problemas.push(`Cruce fuera del límite: ${c.id}`);
 }
 for (const t of TIPOS) if (!z.pegables.some(p => p.tipo === t)) problemas.push(`No hay ningún pegable de tipo ${t}`);
 for (const e of z.edificios) if (new Set(e.planta.map(p => p.join())).size < 3) problemas.push(`Edificio con menos de 3 vértices: ${e.id}`);
 numerosRaros(z, 'zona', problemas);
 return problemas;
}

const COLOR: Record<Pegable['tipo'], string> = { senal: '#d62828', farola: '#e0a800', semaforo: '#2a9d3a' };

/** Vista previa en SVG (1200 px de ancho): edificios en gris, calles, límite discontinuo y pegables por color. */
export function vistaPrevia(z: Zona): string {
 const [min, max] = caja([...z.limite, ...z.edificios.flatMap(e => e.planta)], 10);
 const escala = 1200 / (max[0] - min[0]);
 const alto = Math.round((max[1] - min[1]) * escala);
 const x = (v: number) => ((v - min[0]) * escala).toFixed(1);
 const y = (v: number) => ((v - min[1]) * escala).toFixed(1);
 const puntos = (l: Punto[]) => l.map(p => `${x(p[0])},${y(p[1])}`).join(' ');
 const partes = [
  `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="${alto}" viewBox="0 0 1200 ${alto}">`,
  '<rect width="100%" height="100%" fill="#fbfaf6"/>',
  ...z.calles.map(c => `<polyline points="${puntos(c.eje)}" fill="none" stroke="${c.peatonal ? '#c9c2e8' : '#d9d4c7'}" stroke-width="${(c.ancho * escala).toFixed(1)}" stroke-linecap="round" stroke-linejoin="round"/>`),
  ...z.edificios.map(e => `<polygon points="${puntos(e.planta)}" fill="#b9b9b9" stroke="#8a8a8a" stroke-width="0.5"/>`),
  `<polyline points="${puntos(z.limite)}" fill="none" stroke="#1d3fbb" stroke-width="2" stroke-dasharray="8 6"/>`,
  ...z.pegables.map(p => `<circle cx="${x(p.p[0])}" cy="${y(p.p[1])}" r="2.2" fill="${COLOR[p.tipo]}"/>`),
  '</svg>',
 ];
 return partes.join('\n') + '\n';
}
