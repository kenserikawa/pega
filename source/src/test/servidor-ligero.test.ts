import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

test('el servidor no arrastra nada que dibuje: con Three.js no se puede desplegar', async () => {
 const raiz = fileURLToPath(new URL('../../../', import.meta.url));
 const r = await build({ entryPoints: [`${raiz}servidor/src/index.ts`], bundle: true, write: false, metafile: true, format: 'esm', external: ['three', 'three/*', 'cloudflare:*'], logLevel: 'error', absWorkingDir: raiz });
 const culpables = Object.entries(r.metafile.inputs).filter(([, x]) => x.imports.some(i => i.path.startsWith('three'))).map(([f]) => f);
 assert.deepEqual(culpables, []);
});
