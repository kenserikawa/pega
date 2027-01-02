/** Los avisos que cansan si se repiten: cada `clave` se dice la primera vez y ya no más en esa partida. */
export function unaVez<X = string>(decir: (texto: X) => void): (clave: string, texto: X) => void {
 const dichos = new Set<string>();
 return (clave, texto) => { if (dichos.has(clave)) return; dichos.add(clave); decir(texto); };
}
