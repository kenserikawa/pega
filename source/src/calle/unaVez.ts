/** Los avisos que cansan si se repiten: cada `clave` se dice la primera vez y ya no más en esa partida. */
export function unaVez(decir: (texto: string) => void): (clave: string, texto: string) => void {
 const dichos = new Set<string>();
 return (clave, texto) => { if (dichos.has(clave)) return; dichos.add(clave); decir(texto); };
}
