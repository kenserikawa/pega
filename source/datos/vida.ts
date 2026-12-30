// Monta la vida de la calle (árboles, mobiliario y locales de OpenStreetMap) sobre la zona ya hecha y la deja en
// assets/zonas/malasana-vida.json, el fichero que la web pide después de enseñar el barrio.
// Uso: npm run datos:vida. Si no está source/datos/crudo/osm-vida.json, lo descarga de Overpass (bórralo para refrescarlo).
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { expandirZona } from './lib/compacto.ts';
import { type ElementoOsm, montarVida, validarVida } from './lib/montarVida.ts';
import { compactarVida } from './lib/vida.ts';
import { BANDAS } from '../src/calle/bandasMalasana.ts';

const CRUDO = fileURLToPath(new URL('./crudo/', import.meta.url)), ZONAS = fileURLToPath(new URL('../../assets/zonas/', import.meta.url));
const BBOX = '40.4193,-3.7170,40.4313,-3.6998'; // la misma caja que descargar.ts
const OVERPASS = 'https://overpass-api.de/api/interpreter';
const CONSULTA = `[out:json][timeout:120];
( node["natural"="tree"](${BBOX});
  nwr["amenity"~"^(bench|waste_basket|bicycle_parking|bicycle_rental|drinking_water|fountain|motorcycle_parking|recycling|post_box|bar|pub|cafe|ice_cream|restaurant|fast_food|pharmacy)$"](${BBOX});
  node["railway"="subway_entrance"](${BBOX}); node["highway"="bus_stop"](${BBOX});
  nwr["shop"](${BBOX}); );
out tags center qt;`;
/** Lo más que puede pesar el fichero con gzip: se baja después del primer fotograma, pero se baja. */
const TOPE = 40_000;

async function main() {
 const crudo = `${CRUDO}osm-vida.json`;
 if (!existsSync(crudo)) {
  console.log('OSM (Overpass)…');
  const r = await fetch(OVERPASS, { method: 'POST', body: new URLSearchParams({ data: CONSULTA }), headers: { 'User-Agent': 'estrato-datos/1.0' }, signal: AbortSignal.timeout(300_000) });
  if (!r.ok) throw new Error(`${r.status} al descargar de Overpass`);
  const texto = await r.text();
  if (!(JSON.parse(texto) as { elements?: unknown[] }).elements?.length) throw new Error('La respuesta de Overpass viene vacía.');
  await mkdir(CRUDO, { recursive: true });
  await writeFile(crudo, texto);
 }
 const osm = JSON.parse(await readFile(crudo, 'utf8')) as { elements: ElementoOsm[] };
 const zona = expandirZona(JSON.parse(await readFile(`${ZONAS}malasana.json`, 'utf8')));
 const { vida, quitados, fuera } = montarVida(osm, zona, BANDAS.map(b => b.contorno));
 const pegas = validarVida(vida, zona);
 if (pegas.length) throw new Error(`La vida montada no vale:\n ${pegas.slice(0, 20).join('\n ')}`);
 const texto = JSON.stringify(compactarVida(vida)) + '\n', peso = gzipSync(texto, { level: 9 }).length;
 for (const [clase, lista] of Object.entries(vida)) if (Array.isArray(lista)) console.log(`${clase.padEnd(10)} ${String(lista.length).padStart(5)}${quitados[clase] ? `   (${quitados[clase]} quitados: no caben o estorban)` : ''}${fuera[clase] ? `   (${fuera[clase]} fuera del barrio)` : ''}`);
 console.log(`${texto.length} bytes, ${peso} con gzip (tope: ${TOPE})`);
 if (peso > TOPE) throw new Error(`El fichero pesa ${peso} bytes con gzip: más del tope.`);
 await writeFile(`${ZONAS}malasana-vida.json`, texto);
}

main().catch(e => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
