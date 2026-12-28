// Descarga las fuentes en crudo de la zona de Malasaña en source/datos/crudo/ (no se sube al repo).
// Uso: npm --prefix source run datos:descargar  (con «-- --solo-terreno», solo el relieve; el resto se queda como está)
import { mkdir, readFile, readdir, stat, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { DATA_URL } from './lib/cruces.ts';
import type { Osm } from './lib/osm.ts';
import { limiteBarrio } from './lib/osm.ts';
import { lonLatAUtm, caja } from './lib/geo.ts';
import { leerAsc } from './lib/relieve.ts';
import { LADO, bajarMdt } from './lib/mdt.ts';
import { teselas } from './lib/catastro.ts';

const CRUDO = fileURLToPath(new URL('./crudo/', import.meta.url));
const AGENTE = { 'User-Agent': 'descarga-datos/1.0' };
const RELACION = 8815803; // Universidad (Malasaña), admin_level 10
const BBOX = '40.4193,-3.7170,40.4313,-3.6998';

const OVERPASS = 'https://overpass-api.de/api/interpreter';
// La caja va en cada consulta y no como [bbox:] global, para que las calles que cruzan el borde lleguen con todos sus nodos.
const CONSULTA = `[out:json][timeout:180];
( rel(${RELACION}); way["highway"](${BBOX}); node["highway"="traffic_signals"](${BBOX}); node["crossing"="traffic_signals"](${BBOX}); );
(._;>;);
out body qt;`;
const SENALES = 'https://datos.madrid.es/dataset/300273-0-senales-verticales/resource/300273-1-senales-verticales-csv/download/senalizacion-vertical-10-07-2026.csv';
const FAROLAS = 'https://datos.madrid.es/dataset/300573-0-unidades-luminosas-farolas/resource/300573-0-unidades-luminosas-farolas-csv/download/300573-0-unidades-luminosas-farolas-csv.csv';
const CATASTRO = (e0: number, n0: number, e1: number, n1: number) => `http://ovc.catastro.meh.es/INSPIRE/wfsBU.aspx?service=wfs&version=2&request=getfeature&TYPENAMES=BU:BUILDINGPART&SRSNAME=EPSG::25830&BBOX=${e0},${n0},${e1},${n1}`;

const esperar = (ms: number) => new Promise(r => setTimeout(r, ms));

async function bajar(url: string, init: RequestInit = {}): Promise<Uint8Array> {
 const r = await fetch(url, { ...init, headers: { ...AGENTE, ...(init.headers ?? {}) }, signal: AbortSignal.timeout(300_000) });
 if (!r.ok) throw new Error(`${r.status} al descargar ${url}`);
 return new Uint8Array(await r.arrayBuffer());
}

/** El terreno, con sitio de sobra alrededor del límite para suavizar los bordes. Unas 600 peticiones: despacio, un par de minutos. */
async function terreno(osm: Osm) {
 console.log('Terreno (Ayuntamiento de Madrid)…');
 const [min, max] = caja(limiteBarrio(osm, RELACION, lonLatAUtm), 200);
 const asc = await bajarMdt(min.map(v => Math.floor(v / LADO) * LADO), max.map(v => Math.ceil(v / LADO) * LADO), async url => { await esperar(150); return bajar(url); });
 leerAsc(asc);
 await writeFile(`${CRUDO}terreno-2m.asc`, asc);
}

async function main() {
 await mkdir(`${CRUDO}catastro`, { recursive: true });
 if (process.argv.includes('--solo-terreno')) return terreno(JSON.parse(await readFile(`${CRUDO}osm.json`, 'utf8')) as Osm);

 console.log('OSM (Overpass)…');
 const osmBytes = await bajar(OVERPASS, { method: 'POST', body: new URLSearchParams({ data: CONSULTA }) });
 const osm = JSON.parse(new TextDecoder().decode(osmBytes)) as Osm;
 if (!osm.elements.some(e => e.type === 'relation' && e.id === RELACION)) throw new Error(`La respuesta de Overpass no trae la relación ${RELACION}.`);
 await writeFile(`${CRUDO}osm.json`, osmBytes);

 console.log('Señalización vertical…');
 let senales: Uint8Array;
 try { senales = await bajar(SENALES); } catch (e) {
  throw new Error(`${(e as Error).message}\nEl fichero es semestral y su nombre lleva la fecha: copia la URL nueva del CSV desde la ficha «Señalización vertical» de datos.madrid.es y actualiza SENALES en este script.`);
 }
 const cabecera = new TextDecoder('latin1').decode(senales.subarray(0, 200));
 if (!cabecera.startsWith('Gis_X;Gis_Y;Fecha de Alta')) throw new Error(`El CSV de señales no empieza como se esperaba: «${cabecera.slice(0, 60)}»`);
 await writeFile(`${CRUDO}senales.csv`, senales);

 console.log('Farolas…');
 await writeFile(`${CRUDO}farolas.csv`, await bajar(FAROLAS));
 console.log('Cruces semaforizados…');
 await writeFile(`${CRUDO}cruces.csv`, await bajar(DATA_URL));

 const limite = limiteBarrio(osm, RELACION, lonLatAUtm);
 await terreno(osm);

 const [min, max] = caja(limite, 60);
 const lista = teselas([Math.floor(min[0]), Math.floor(min[1])], [Math.ceil(max[0]), Math.ceil(max[1])], 250);
 console.log(`Catastro: ${lista.length} teselas…`);
 for (const [[e0, n0], [e1, n1]] of lista) {
  const fichero = `${CRUDO}catastro/${e0}_${n0}.xml`;
  if (existsSync(fichero)) continue;
  const xml = await bajar(CATASTRO(e0, n0, e1, n1));
  if (new TextDecoder('latin1').decode(xml.subarray(0, 400)).includes('ExceptionReport')) throw new Error(`El Catastro devolvió un error para la tesela ${e0},${n0}.`);
  await writeFile(fichero, xml);
  await esperar(1000);
 }

 await writeFile(`${CRUDO}descarga.json`, JSON.stringify({ fecha: new Date().toISOString().slice(0, 10) }) + '\n');

 for (const f of ['osm.json', 'senales.csv', 'farolas.csv', 'cruces.csv', 'terreno-2m.asc', 'descarga.json']) console.log(`${f}: ${((await stat(CRUDO + f)).size / 1e6).toFixed(2)} MB`);
 const teselasEnDisco = await readdir(`${CRUDO}catastro`);
 let total = 0;
 for (const f of teselasEnDisco) total += (await stat(`${CRUDO}catastro/${f}`)).size;
 console.log(`catastro/: ${teselasEnDisco.length} teselas, ${(total / 1e6).toFixed(2)} MB`);
}

main().catch(e => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
