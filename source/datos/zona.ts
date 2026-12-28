// Genera assets/zonas/malasana.json (y crudo/malasana.svg para revisarlo) desde source/datos/crudo/.
// Uso: npm --prefix source run datos:zona
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { toCrossings } from './lib/cruces.ts';
import { leerLatin1, parseFarolas, parseSenales } from './lib/fuentes.ts';
import { compactarZona, redondearAngulos } from './lib/compacto.ts';
import { leerAsc } from './lib/relieve.ts';
import { montarZona, validarZona, vistaPrevia } from './lib/zona.ts';

const CRUDO = fileURLToPath(new URL('./crudo/', import.meta.url));
const SALIDA = fileURLToPath(new URL('../../assets/zonas/', import.meta.url));
// Presupuesto (spec §4.2: carga inicial < 3 MB). GitHub Pages sirve el JSON comprimido.
const MAXIMO = 3_000_000;          // bytes sin comprimir
const MAXIMO_GZIP = 1_000_000;     // bytes con gzip

async function main() {
 const leer = (f: string) => readFile(CRUDO + f, 'utf8');
 const teselas = (await readdir(`${CRUDO}catastro`)).filter(f => f.endsWith('.xml')).sort();
 const zona = redondearAngulos(montarZona({
  osm: JSON.parse(await leer('osm.json')),
  catastro: await Promise.all(teselas.map(async f => leerLatin1(await readFile(`${CRUDO}catastro/${f}`)))),
  senales: parseSenales(leerLatin1(await readFile(`${CRUDO}senales.csv`))),
  farolas: parseFarolas(await leer('farolas.csv')),
  cruces: toCrossings(await leer('cruces.csv')),
  terreno: leerAsc(await leer('terreno-2m.asc')),
  descargado: JSON.parse(await leer('descarga.json')).fecha,
 }));

 // Se escribe compacta (versión 2, sin pérdidas): ver lib/compacto.ts.
 const json = JSON.stringify(compactarZona(zona));
 const bytes = Buffer.byteLength(json);
 const gzip = gzipSync(json, { level: 9 }).length;
 await writeFile(`${CRUDO}malasana.svg`, vistaPrevia(zona));

 const cuenta = (t: string) => zona.pegables.filter(p => p.tipo === t).length;
 console.log(`edificios ${zona.edificios.length} · calles ${zona.calles.length} · señales ${cuenta('senal')} · farolas ${cuenta('farola')} · semáforos ${cuenta('semaforo')}`);
 console.log(`malasana.json: ${(bytes / 1e6).toFixed(2)} MB (${(gzip / 1e6).toFixed(2)} MB con gzip) · vista previa en datos/crudo/malasana.svg`);

 const problemas = validarZona(zona);
 if (bytes > MAXIMO) problemas.push(`El fichero ocupa ${bytes} bytes; el máximo es ${MAXIMO}.`);
 if (gzip > MAXIMO_GZIP) problemas.push(`Comprimido ocupa ${gzip} bytes; el máximo es ${MAXIMO_GZIP}.`);
 if (problemas.length) {
  console.error(`No se escribe malasana.json: ${problemas.length} problemas.\n` + problemas.slice(0, 20).join('\n'));
  process.exit(1);
 }
 await mkdir(SALIDA, { recursive: true });
 await writeFile(`${SALIDA}malasana.json`, json);
}

main().catch(e => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
