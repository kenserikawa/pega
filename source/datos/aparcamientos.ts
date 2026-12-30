// Las bandas de aparcamiento que OpenStreetMap dibuja en la calle: las deja en datos/aparcamientos.json, que usa datos/vida.ts para poner los
// coches, y en las calles con tráfico se las quita a la acera de assets/zonas/malasana.json (la calzada de la zona sale de un ancho estimado).
// Uso: npm run datos:aparcamientos, después de datos:zona y antes de datos:vida. Si no está el crudo, lo descarga de Overpass.
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { abrirBandas } from './lib/aceras.ts';
import { compactarZona, expandirZona } from './lib/compacto.ts';
import { aLocal, lonLatAUtm } from './lib/geo.ts';
import { dentro } from './lib/plano.ts';
import type { Punto } from './lib/tipos.ts';
import { validarZona } from './lib/zona.ts';

const de = (f: string) => fileURLToPath(new URL(f, import.meta.url)), CRUDO = de('./crudo/osm-aparcamientos.json'), ZONA = de('../../assets/zonas/malasana.json');
const CONSULTA = '[out:json][timeout:120];way["amenity"="parking"]["parking"="street_side"](40.4193,-3.7170,40.4313,-3.6998);out tags geom qt;';
type Via = { id: number; tags: Record<string, string>; geometry: { lat: number; lon: number }[] };

if (!existsSync(CRUDO)) {
 const r = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', body: new URLSearchParams({ data: CONSULTA }), headers: { 'User-Agent': 'datos/1.0' }, signal: AbortSignal.timeout(300_000) });
 if (!r.ok) throw new Error(`${r.status} al descargar de Overpass`);
 await mkdir(de('./crudo/'), { recursive: true });
 await writeFile(CRUDO, await r.text());
}
const zona = expandirZona(JSON.parse(await readFile(ZONA, 'utf8')));
const vias = (JSON.parse(await readFile(CRUDO, 'utf8')) as { elements: Via[] }).elements.filter(e => e.tags.parking === 'street_side').sort((a, b) => a.id - b.id);
const bandas = vias.map(v => v.geometry.slice(0, -1).map((g): Punto => aLocal(lonLatAUtm(g.lon, g.lat), zona.origen))).filter(b => b.some(p => dentro(p, zona.limite)));
if (!bandas.length) throw new Error('Ninguna banda de aparcamiento en el barrio: ¿ha fallado la descarga?');
const abierta = { ...zona, ...abrirBandas(zona, bandas) }, problemas = validarZona(abierta);
if (problemas.length) throw new Error(`La zona no vale:\n ${problemas.slice(0, 20).join('\n ')}`);
await writeFile(de('./aparcamientos.json'), `[\n${bandas.map(b => ` ${JSON.stringify(b)}`).join(',\n')}\n]\n`);
await writeFile(ZONA, JSON.stringify(compactarZona(abierta)));
console.log(`${bandas.length} bandas de aparcamiento`);
