// Una sola pestaña juega: la misma persona con dos sería dos muñecos. La primera que baja a la calle se queda el turno, y otra se lo puede quitar.

const NOMBRE = 'paint-and-run:jugador';
/** `libre`: sin pedir. */
export type DeQuien = 'libre' | 'mio' | 'otra';

export class Turno {
 alCambiar: (d: DeQuien) => void = () => {};
 private candados: Pick<LockManager, 'request'> | undefined;
 private pedido = 0;
 private soltarlo: (() => void) | null = null;
 private estado: DeQuien = 'libre';
 /** Hasta que se suelta de verdad el candado anterior: si no, el siguiente lo encontraría cogido por esta misma pestaña. */
 private suelto: Promise<unknown> = Promise.resolve();

 /** Sin candados (navegadores antiguos), juegan todas. */
 constructor(candados: Pick<LockManager, 'request'> | undefined = globalThis.navigator?.locks) { this.candados = candados; }

 pedir(): void { this.tomar({ ifAvailable: true }); }
 /** Se lo quita a la pestaña que lo tenga. */
 quitar(): void { this.tomar({ steal: true }); }

 soltar(): void {
  this.pedido++;
  this.soltarlo?.();
  this.soltarlo = null;
  this.poner('libre');
 }

 private tomar(como: LockOptions) {
  const { candados } = this;
  if (!candados) return this.poner('mio');
  this.soltarlo?.();
  this.soltarlo = null;
  const n = ++this.pedido;
  this.suelto = this.suelto.then(() => (n !== this.pedido ? undefined : candados.request(NOMBRE, como, l => {
   if (n !== this.pedido) return;
   this.poner(l ? 'mio' : 'otra');
   if (l) return new Promise<void>(r => { this.soltarlo = r; });
  }))).catch(() => { if (n === this.pedido) this.poner('otra'); }); // se lo han quitado
 }

 private poner(d: DeQuien) {
  if (d === this.estado) return;
  this.estado = d;
  this.alCambiar(d);
 }
}
