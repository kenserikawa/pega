// Un localStorage en memoria para los tests, con un límite opcional de caracteres como el del navegador.
export class Memoria implements Storage {
 m = new Map<string, string>();
 limite: number;
 constructor(limite = Infinity) { this.limite = limite; }
 get length() { return this.m.size; }
 key(i: number) { return [...this.m.keys()][i] ?? null; }
 getItem(k: string) { return this.m.get(k) ?? null; }
 setItem(k: string, v: string) {
  const usado = [...this.m].reduce((a, [c, x]) => a + (c === k ? 0 : c.length + x.length), 0);
  if (usado + k.length + String(v).length > this.limite) throw new DOMException('No cabe', 'QuotaExceededError');
  this.m.set(k, String(v));
 }
 removeItem(k: string) { this.m.delete(k); }
 clear() { this.m.clear(); }
}
