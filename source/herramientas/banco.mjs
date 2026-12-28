// El banco de figuras: una página aparte, que no va en la web, para ver de cerca a la gente, los coches y la lata, y capturar sus animaciones.
// Uso (desde source/): node herramientas/banco.mjs        → compila herramientas/banco/.salida/banco.js (con Three.js dentro)
// Se abre, con la web servida (herramientas/servir.mjs), en /source/herramientas/banco/banco.html?modo=gente|coches|lata&t=1.5&vista=lado|tres|frente
// window.banco.ver({ modo, t, vista }) dibuja el instante t (s) de la animación, siempre igual: para sacar tiras de fotogramas.
import { build } from 'esbuild';
await build({ entryPoints: [new URL('./banco/banco.ts', import.meta.url).pathname], bundle: true, format: 'esm', outfile: new URL('./banco/.salida/banco.js', import.meta.url).pathname, define: { 'process.env.NODE_ENV': '"development"' } });
console.log('herramientas/banco/.salida/banco.js');
