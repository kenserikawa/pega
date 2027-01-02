// Al entrar en #/3d: la zona empieza a bajar a la vez que el código 3D, y Three.js se precarga con su integrity.
// Va en el paquete principal (sin Three.js), para empezar antes de que llegue el trozo de la calle.
import { expandirZona } from '../../datos/lib/compacto.ts';
import type { Zona } from '../../datos/lib/tipos.ts';
import { textosCarga } from '../comun/textosCarga.ts';
import { esZona } from './validar.ts';

export type Modulo = { href: string; integrity: string };

/** Los módulos finales de Three.js (núcleo, renderizador y addons) que lista el import map, con su integrity. */
export function modulosDeThree(mapa: unknown): Modulo[] {
 const integrity = (mapa as { integrity?: unknown } | null)?.integrity;
 if (!integrity || typeof integrity !== 'object') return [];
 return Object.entries(integrity as Record<string, unknown>).flatMap(([href, i]) =>
  /^https:\/\/esm\.sh\/three@[^/]+\/es2022\/.+\.mjs$/.test(href) && typeof i === 'string' ? [{ href, integrity: i }] : []);
}

type Documento = { createElement(tag: 'link'): object; head: { append(nodo: never): void } };
const puestos = new WeakMap<object, Set<string>>();

/** Un <link rel="modulepreload"> con integrity por módulo; los que ya se pusieron en este documento no se repiten. */
export function precargarModulos(doc: Documento, modulos: Modulo[]): void {
 const ya = puestos.get(doc) ?? new Set<string>();
 puestos.set(doc, ya);
 for (const { href, integrity } of modulos) {
  if (ya.has(href)) continue;
  ya.add(href);
  doc.head.append(Object.assign(doc.createElement('link'), { rel: 'modulepreload', href, integrity }) as never);
 }
}

/**
 * Descarga, valida y expande la zona. La primera llamada empieza la descarga y las siguientes reciben la misma;
 * si falla, la siguiente llamada descarga otra vez (es lo que hace «Reintentar»).
 */
export function crearCargaDeZona(descargar: () => Promise<Response>): () => Promise<Zona> {
 let actual: Promise<Zona> | null = null;
 return () => {
  if (actual) return actual;
  const p = descargar()
   .then(r => { if (!r.ok) throw new Error(textosCarga().servidor(r.status)); return r.json(); })
   .then(j => { if (!esZona(j)) throw new Error(textosCarga().zonaRota); return expandirZona(j); });
  actual = p;
  p.catch(() => { if (actual === p) actual = null; });
  return p;
 };
}

/** La zona de Malasaña de la web. */
export const cargarZona = crearCargaDeZona(() => fetch(new URL('assets/zonas/malasana.json', document.baseURI)));

/** Al entrar en #/3d: empieza la descarga de la zona y precarga Three.js (lee las URL y la integrity del import map). */
export function precargarCalle(): void {
 cargarZona().catch(() => {}); // el error lo muestra la vista de la calle al pedirla
 let mapa: unknown = null;
 try { mapa = JSON.parse(document.querySelector('script[type="importmap"]')?.textContent ?? 'null'); } catch { /* sin precarga */ }
 precargarModulos(document, modulosDeThree(mapa));
}
