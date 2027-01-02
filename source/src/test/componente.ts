// Los componentes van en .tsx, que Node no lee: se compilan aquí para poder probar lo que pintan.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

/** Lo que exporta `src/<ruta>`, con `pintar(nombre, props)` para ver su HTML y `conectarIdioma` para pintarlo en inglés. */
export async function componente(ruta: string): Promise<Record<string, any> & { pintar: (nombre: string, props: object) => string }> {
 const raiz = fileURLToPath(new URL('..', import.meta.url));
 const { outputFiles } = await esbuild.build({
  stdin: { contents: `export * from './${ruta}'; import * as M from './${ruta}'; export { conectarIdioma } from './calle/idioma.ts'; import { createElement } from 'react'; import { renderToStaticMarkup } from 'react-dom/server'; export const pintar = (n, p) => renderToStaticMarkup(createElement(M[n], p));`, resolveDir: raiz, loader: 'js' },
  bundle: true, write: false, format: 'cjs', platform: 'node', logLevel: 'silent',
 });
 const m = { exports: {} as any };
 new Function('require', 'module', 'exports', outputFiles[0].text)(createRequire(import.meta.url), m, m.exports);
 return m.exports;
}
