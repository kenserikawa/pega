import proj4 from 'proj4';
import type { Punto, Utm } from './tipos.ts';
import { r1 } from './plano.ts';

export { angulo, caja, dentro, distanciaASegmento, mismoAngulo, r1, simplificar } from './plano.ts';

const UTM30 = '+proj=utm +zone=30 +ellps=GRS80 +towgs84=0,0,0,0,0,0,0 +units=m +no_defs';
const EPS = 1e-6;

export function lonLatAUtm(lon: number, lat: number): Utm {
 const [e, n] = proj4('EPSG:4326', UTM30, [lon, lat]);
 return [e, n];
}

export function aLocal(u: Utm, origen: Utm): Punto {
 return [r1(u[0] - origen[0]), r1(-(u[1] - origen[1]))];
}

const igual = (a: Punto, b: Punto) => Math.abs(a[0] - b[0]) < EPS && Math.abs(a[1] - b[1]) < EPS;

/**
 * Une tramos desordenados (alguno puede venir invertido) en un anillo cerrado.
 * Resultado canónico: empieza en el punto menor (x, luego z) y con área con signo positiva en (x, z).
 */
export function anillo(tramos: Punto[][]): Punto[] {
 const pendientes = tramos.filter(t => t.length > 1).map(t => t.slice());
 if (!pendientes.length) throw new Error('El límite del barrio no cierra');
 const r = pendientes.shift()!;
 while (pendientes.length) {
  const fin = r[r.length - 1];
  const i = pendientes.findIndex(t => igual(t[0], fin) || igual(t[t.length - 1], fin));
  if (i < 0) throw new Error('El límite del barrio no cierra');
  const t = pendientes.splice(i, 1)[0];
  if (!igual(t[0], fin)) t.reverse();
  r.push(...t.slice(1));
 }
 if (!igual(r[0], r[r.length - 1]) || r.length < 4) throw new Error('El límite del barrio no cierra');
 r.pop();
 let k = 0;
 for (let i = 1; i < r.length; i++) if (r[i][0] < r[k][0] || (r[i][0] === r[k][0] && r[i][1] < r[k][1])) k = i;
 let a = r.slice(k).concat(r.slice(0, k));
 let area = 0;
 for (let i = 0; i < a.length; i++) { const [x0, z0] = a[i], [x1, z1] = a[(i + 1) % a.length]; area += x0 * z1 - x1 * z0; }
 if (area < 0) a = [a[0], ...a.slice(1).reverse()];
 return [...a, a[0]];
}