// El modelo digital del terreno del Ayuntamiento de Madrid (vuelo de 2019, malla de 1 m, CC BY 4.0), leído de su WMS.
// El WMS da cada ventana como una imagen gris de 8 bits: 1 es su punto más bajo y 255 el más alto. Con ventanas pequeñas cada
// nivel son unos centímetros, y la escala se ajusta con alturas exactas pedidas punto a punto (GetFeatureInfo).
export const LADO = 200;                              // m (y píxeles) de cada ventana
const NIVELES = [1, 40, 90, 140, 190, 255];           // dónde se piden alturas exactas
const PEOR = 1.6;                                     // niveles de gris: medio de redondeo y algo de margen; más es que la imagen no es lineal

export type Bajar = (url: string) => Promise<Uint8Array>;

const WMS = 'https://servpub.madrid.es/georaster/ELEVACIONES/MDT2019_COG/ows?service=WMS&version=1.3.0&layers=MDT2019_COG&styles=&crs=EPSG:25830';
const ventana = (e: number, n: number) => `&bbox=${e},${n},${e + LADO},${n + LADO}&width=${LADO}&height=${LADO}`;

/** Los píxeles de un GeoTIFF gris de 8 bits sin comprimir, por filas de norte a sur. */
export function leerGris(b: Uint8Array, lado: number): Uint8Array {
 const v = new DataView(b.buffer, b.byteOffset, b.byteLength), marca = b.length > 8 ? v.getUint16(0) : 0, le = marca === 0x4949;
 if (!le && marca !== 0x4d4d) throw new Error('El WMS del terreno no devolvió un TIFF.');
 const campos = new Map<number, number[]>(), ifd = v.getUint32(4, le);
 for (let k = 0; k < v.getUint16(ifd, le); k++) {
  const p = ifd + 2 + 12 * k, tipo = v.getUint16(p + 2, le), n = v.getUint32(p + 4, le), bytes = tipo === 3 ? 2 : tipo === 4 ? 4 : 0;
  if (!bytes) continue;
  const q = n * bytes > 4 ? v.getUint32(p + 8, le) : p + 8;
  campos.set(v.getUint16(p, le), Array.from({ length: n }, (_, i) => (bytes === 2 ? v.getUint16(q + 2 * i, le) : v.getUint32(q + 4 * i, le))));
 }
 const uno = (t: number, si: number) => (campos.get(t) ?? [si])[0];
 if (uno(256, 0) !== lado || uno(257, 0) !== lado || uno(258, 0) !== 8 || uno(259, 1) !== 1 || uno(277, 1) !== 1) throw new Error('El TIFF del terreno no es gris de 8 bits sin comprimir.');
 const r = new Uint8Array(lado * lado), largos = campos.get(279) ?? [];
 let n = 0;
 (campos.get(273) ?? []).forEach((o, i) => { const t = b.subarray(o, o + Math.min(largos[i], r.length - n)); r.set(t, n); n += t.length; });
 if (n !== r.length) throw new Error('El TIFF del terreno está incompleto.');
 return r;
}

/** La recta altura = a + b · nivel que mejor pasa por los pares [nivel, altura]. Falla si algún par se aparta de ella. */
export function ajustar(pares: [number, number][]): [a: number, b: number] {
 const n = pares.length, mx = pares.reduce((s, p) => s + p[0], 0) / n, my = pares.reduce((s, p) => s + p[1], 0) / n;
 const vx = pares.reduce((s, p) => s + (p[0] - mx) ** 2, 0), b = vx ? pares.reduce((s, p) => s + (p[0] - mx) * (p[1] - my), 0) / vx : 0, a = my - b * mx;
 if (pares.some(([x, y]) => Math.abs(y - a - b * x) > PEOR * Math.abs(b) + 0.01)) throw new Error('Los grises del WMS del terreno no son proporcionales a la altura.');
 return [a, b];
}

/** Baja la caja (múltiplo de LADO) y la devuelve como rejilla ASC de 2 m: la media de cada cuatro celdas, en centímetros. */
export async function bajarMdt([e0, n0]: number[], [e1, n1]: number[], bajar: Bajar): Promise<string> {
 const ancho = e1 - e0, alto = n1 - n0, h = new Float64Array(ancho * alto);
 for (let n = n0; n < n1; n += LADO) for (let e = e0; e < e1; e += LADO) {
  const gris = leerGris(await bajar(`${WMS}&request=GetMap&format=image/geotiff${ventana(e, n)}`), LADO), pares: [number, number][] = [];
  for (const nivel of NIVELES) {
   let k = 0;
   for (let i = 1; i < gris.length; i++) if (Math.abs(gris[i] - nivel) < Math.abs(gris[k] - nivel)) k = i;
   const r = JSON.parse(new TextDecoder().decode(await bajar(`${WMS}&request=GetFeatureInfo&query_layers=MDT2019_COG&info_format=application/json&i=${k % LADO}&j=${Math.floor(k / LADO)}${ventana(e, n)}`)));
   const altura = r.features?.[0]?.properties?.ALTITUD;
   if (typeof altura !== 'number') throw new Error('El WMS del terreno no dio la altura de un punto.');
   pares.push([gris[k], altura]);
  }
  const [a, b] = ajustar(pares);
  for (let k = 0; k < gris.length; k++) h[(n1 - n - LADO + Math.floor(k / LADO)) * ancho + e - e0 + (k % LADO)] = a + b * gris[k];
 }
 const filas: string[] = [];
 for (let j = 0; j < alto; j += 2) {
  const f: string[] = [];
  for (let i = 0; i < ancho; i += 2) { const k = j * ancho + i; f.push(((h[k] + h[k + 1] + h[k + ancho] + h[k + ancho + 1]) / 4).toFixed(2)); }
  filas.push(f.join(' '));
 }
 return [`ncols ${ancho / 2}`, `nrows ${alto / 2}`, `xllcorner ${e0}`, `yllcorner ${n0}`, 'cellsize 2', ...filas, ''].join('\n');
}
