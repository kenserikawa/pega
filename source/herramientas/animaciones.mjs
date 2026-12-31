// La página para ver en movimiento las animaciones de montar y cargar el extintor, con el muñeco y las posturas del juego. No va en la web.
// Uso (desde source/): node herramientas/animaciones.mjs [salida.html]   → un solo fichero, con todo dentro, que se abre con doble clic
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { build } from 'esbuild';
const aqui = p => new URL(`./animaciones/${p}`, import.meta.url).pathname, salida = resolve(process.argv[2] ?? aqui('.salida/animaciones.html'));
const { outputFiles } = await build({ entryPoints: [aqui('animaciones.ts')], bundle: true, minify: true, write: false, format: 'iife', charset: 'utf8', define: { 'process.env.NODE_ENV': '"production"' } });
const js = outputFiles[0].text.replaceAll('</script', '<\\/script'), html = await readFile(aqui('animaciones.html'), 'utf8');
await mkdir(dirname(salida), { recursive: true });
await writeFile(salida, html.replace('<!--GUION-->', () => `<script>${js}</script>`));
console.log(salida);
