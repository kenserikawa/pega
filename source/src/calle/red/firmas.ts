// Las imágenes de las firmas que se ven: las que ya se tienen, las que se buscan en el almacén y las que hay que pedir al servidor.
import { idFirma, ladoImagen, LIMITES } from '../../comun/marcas.ts';
import type { Almacen } from './almacen.ts';

/** La imagen de otro, en base64, como data URL; null si no es la de ese id o no es un PNG o WebP de los que se aceptan. */
export async function urlDeFirma(id: string, imagen: string): Promise<string | null> {
 if (imagen.length > Math.ceil(LIMITES.firmaBytes / 3) * 4) return null;
 let texto: string;
 try { texto = atob(imagen); } catch { return null; }
 if (texto.length > LIMITES.firmaBytes) return null;
 const bytes = Uint8Array.from(texto, c => c.charCodeAt(0)), lado = ladoImagen(bytes);
 if (lado === null || lado > LIMITES.firmaLado || await idFirma(bytes) !== id) return null;
 return `data:image/${bytes[0] === 0x89 ? 'png' : 'webp'};base64,${btoa(texto)}`;
}

export class Firmas {
 private conAlmacen: <T>(f: (a: Almacen) => Promise<T>) => Promise<T>;
 private imagenes = new Map<string, string>();
 /** Las que se están buscando en el almacén, las que no estaban, y las pedidas al servidor en esta conexión. */
 private enBusca = new Set<string>();
 private noGuardadas = new Set<string>();
 private yaPedidas = new Set<string>();
 private enUso = new Set<string>();

 constructor(conAlmacen: <T>(f: (a: Almacen) => Promise<T>) => Promise<T>) { this.conAlmacen = conAlmacen; }

 de(f: string): string | undefined { return this.imagenes.get(f); }
 todas(): Record<string, string> { return Object.fromEntries(this.imagenes); }
 get buscando(): boolean { return this.enBusca.size > 0; }
 /** Se ha buscado y no estaba. */
 noGuardada(f: string): boolean { return this.noGuardadas.has(f); }

 poner(f: string, imagen: string): void {
  this.imagenes.set(f, imagen);
  this.noGuardadas.delete(f);
 }

 /** Las que hacen falta ahora: las demás se sueltan. */
 usar(ids: string[]): void {
  this.enUso = new Set(ids);
  for (const f of this.imagenes.keys()) if (!this.enUso.has(f)) this.imagenes.delete(f);
 }

 /** Busca en el almacén las que faltan. Si no falta ninguna, no llama a `alAcabar`. */
 buscar(alAcabar: () => void): void {
  const faltan = [...this.enUso].filter(f => !this.imagenes.has(f) && !this.enBusca.has(f) && !this.noGuardadas.has(f));
  if (!faltan.length) return;
  for (const f of faltan) this.enBusca.add(f);
  void this.conAlmacen(a => Promise.all(faltan.map(async f => {
   const imagen = await a.firma(f);
   this.enBusca.delete(f);
   if (imagen === null) this.noGuardadas.add(f);
   else if (!this.imagenes.has(f)) this.imagenes.set(f, imagen);
  }))).then(alAcabar);
 }

 /** Las que hay que pedir al servidor. */
 porPedir(): string[] { return [...this.enUso].filter(f => this.noGuardadas.has(f) && !this.imagenes.has(f) && !this.yaPedidas.has(f)); }
 pedidas(ids: string[]): void { for (const f of ids) this.yaPedidas.add(f); }
 otraConexion(): void { this.yaPedidas.clear(); }

 /** Una del servidor. False si no se había pedido, ya se tenía o no vale. */
 async recibir(id: string, imagen: string): Promise<boolean> {
  if (!this.yaPedidas.has(id) || this.imagenes.has(id)) return false;
  const url = await urlDeFirma(id, imagen);
  if (!url) return false;
  this.poner(id, url);
  this.yaPedidas.delete(id);
  void this.conAlmacen(a => a.ponerFirma(id, url));
  return true;
 }
}
