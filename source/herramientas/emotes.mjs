// La página para ver en movimiento los ocho gestos de la rueda, con el muñeco y las posturas del juego. No va en la web.
// Uso (desde source/): node herramientas/emotes.mjs [salida.html]   → un solo fichero, con todo dentro, que se abre con doble clic
// Con #hoja=baile&n=12&de=0&a=2&vista=0 al final de la dirección, una hoja de contactos: n momentos de un gesto, de `de` a `a` segundos.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { build } from 'esbuild';
const aqui = p => new URL(`./emotes/${p}`, import.meta.url).pathname, salida = resolve(process.argv[2] ?? aqui('.salida/emotes.html'));
const { outputFiles } = await build({ entryPoints: [aqui('emotes.ts')], bundle: true, minify: true, write: false, format: 'iife', charset: 'utf8', define: { 'process.env.NODE_ENV': '"production"' } });
const js = outputFiles[0].text.replaceAll('</script', '<\\/script'), html = await readFile(aqui('emotes.html'), 'utf8');
await mkdir(dirname(salida), { recursive: true });
await writeFile(salida, html.replace('<!--GUION-->', () => `<script>${js}</script>`));
console.log(salida);
