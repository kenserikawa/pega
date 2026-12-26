// Cruces semaforizados del Ayuntamiento de Madrid (CC BY 4.0): lectura del CSV del portal de datos abiertos.
// Los usa la preparación de la zona 3D (datos/zona.ts); la web ya no los descarga.
export type Crossing = [id: number, district: number, name: string, lon: number, lat: number];

export const DATA_URL = 'https://datos.madrid.es/dataset/300275-0-cruces-semaforizados/resource/300275-0-cruces-semaforizados-csv/download/300275-0-cruces-semaforizados-csv.csv';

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
