// Lo que el servidor reutiliza para validar no puede arrastrar Three.js, ni directamente ni a través de otros.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

/** Los ficheros del paquete de `ruta` que importan Three.js. */
async function importanThree(ruta: string): Promise<string[]> {
 const { metafile } = await esbuild.build({
  absWorkingDir: fileURLToPath(new URL('../..', import.meta.url)),
  entryPoints: [ruta], bundle: true, write: false, metafile: true, format: 'esm', external: ['three', 'three/*'], logLevel: 'silent',
 });
 return Object.entries(metafile.inputs).filter(([, f]) => f.imports.some(i => /^three(\/|$)/.test(i.path))).map(([nombre]) => nombre);
}

for (const f of ['calle/superficies', 'calle/pared', 'calle/guardado', 'calle/graffiti', 'calle/boceto', 'comun/marcas', 'comun/cuadros', 'comun/sitio', 'comun/protocolo', 'comun/policia',
 'calle/red/almacen', 'calle/red/conexion', 'calle/red/compartido'])
 test(`${f}.ts no arrastra Three.js`, async () => assert.deepEqual(await importanThree(`src/${f}.ts`), []));
