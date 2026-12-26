// Cruces semaforizados del Ayuntamiento de Madrid (CC BY 4.0).
// No se incluyen en el repositorio: se descargan en directo del portal de datos abiertos,
// que permite peticiones desde otros orígenes (Access-Control-Allow-Origin: *).
export type Crossing = [id: number, district: number, name: string, lon: number, lat: number];

export const DATA_URL = 'https://datos.madrid.es/dataset/300275-0-cruces-semaforizados/resource/300275-0-cruces-semaforizados-csv/download/300275-0-cruces-semaforizados-csv.csv';
const TIMEOUT_MS = 20000;

// CSV separado por «;» con campos opcionalmente entre comillas («""» escapa una comilla).
export function parseCsv(text: string, separator = ';'): string[][] {
 const rows: string[][] = [];
 let row: string[] = [], field = '', quoted = false;
 for (let i = 0; i < text.length; i++) {
  const c = text[i];
  if (quoted) {
   if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else quoted = false; }
   else field += c;
  } else if (c === '"') quoted = true;
  else if (c === separator) { row.push(field); field = ''; }
  else if (c === '\n' || c === '\r') {
   if (c === '\r' && text[i + 1] === '\n') i++;
   row.push(field); field = '';
   if (row.some(Boolean)) rows.push(row);
   row = [];
  } else field += c;
 }
 row.push(field);
 if (row.some(Boolean)) rows.push(row);
 return rows;
}

export function toCrossings(text: string): Crossing[] {
 const [header, ...rows] = parseCsv(text.replace(/^\uFEFF/, ''));
 if (!header) throw new Error('El CSV está vacío.');
 const col = (name: string) => {
  const i = header.findIndex(h => h.trim().toLowerCase() === name);
  if (i < 0) throw new Error(`Falta la columna «${name}» en el CSV.`);
  return i;
 };
 const [id, district, name, lon, lat] = ['id', 'distrito', 'descripcion', 'longitud', 'latitud'].map(col);
 const seen = new Set<number>();
 const list: Crossing[] = [];
 for (const r of rows) {
  const p: Crossing = [Number(r[id]), Number(r[district]), (r[name] ?? '').trim(), Number(r[lon]), Number(r[lat])];
  if (!Number.isInteger(p[0]) || seen.has(p[0]) || !Number.isInteger(p[1]) || !p[2] || !Number.isFinite(p[3]) || !Number.isFinite(p[4])) continue;
  seen.add(p[0]);
  list.push(p);
 }
 if (!list.length) throw new Error('El CSV no contiene cruces válidos.');
 return list;
}

/** La copia de la lista en este navegador: `{ fecha, lista }`. Si las pegatinas no caben, local.ts la borra. */
export const CLAVE_CRUCES = 'estrato.v1:cruces';
const UN_DIA = 24 * 60 * 60 * 1000;

const esCruce = (c: unknown): c is Crossing => Array.isArray(c) && c.length === 5 && Number.isInteger(c[0]) && Number.isInteger(c[1])
 && typeof c[2] === 'string' && c[2] !== '' && Number.isFinite(c[3]) && Number.isFinite(c[4]);

function leerCopia(almacen: Storage | null): { fecha: number; lista: Crossing[] } | null {
 try {
  const c = JSON.parse(almacen?.getItem(CLAVE_CRUCES) ?? 'null') as { fecha?: unknown; lista?: unknown } | null;
  if (c && typeof c.fecha === 'number' && Array.isArray(c.lista) && c.lista.length && c.lista.every(esCruce)) return { fecha: c.fecha, lista: c.lista };
 } catch { /* copia ilegible o almacén no disponible: como si no hubiera */ }
 return null;
}

function localStorageSiSePuede(): Storage | null {
 try { return globalThis.localStorage ?? null; } catch { return null; }
}

async function descargarCruces(descargar: typeof fetch): Promise<Crossing[]> {
 const controller = new AbortController();
 const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
 try {
  const response = await descargar(DATA_URL, { signal: controller.signal });
  if (!response.ok) throw new Error(`El portal respondió ${response.status}.`);
  return toCrossings(await response.text());
 } finally {
  clearTimeout(timer);
 }
}

/**
 * Los cruces, como mucho una descarga al día: el portal responde no-store, así que se guarda una copia en el navegador.
 * Si la descarga falla se usa la copia aunque sea vieja; sin copia, el error de siempre.
 */
export async function loadCrossings(opciones: { almacen?: Storage | null; ahora?: () => number; descargar?: typeof fetch } = {}): Promise<Crossing[]> {
 const almacen = opciones.almacen === undefined ? localStorageSiSePuede() : opciones.almacen;
 const ahora = (opciones.ahora ?? Date.now)();
 const copia = leerCopia(almacen);
 if (copia && copia.fecha <= ahora && ahora - copia.fecha < UN_DIA) return copia.lista;
 let lista: Crossing[];
 try {
  lista = await descargarCruces(opciones.descargar ?? ((u, o) => fetch(u, o)));
 } catch (e) {
  if (copia) return copia.lista;
  throw e;
 }
 try { almacen?.setItem(CLAVE_CRUCES, JSON.stringify({ fecha: ahora, lista })); } catch { /* lleno o no disponible: sin copia */ }
 return lista;
}
