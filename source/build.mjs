import { copyFile, mkdir } from 'node:fs/promises';
import { build } from 'esbuild';

// React, React DOM y Three.js no se incluyen en el bundle: los carga el import map de index.html
// desde esm.sh, con las mismas versiones fijadas en package.json (herramientas/mapa-importaciones.mjs).
// SERVIDOR: con quién se comparte la calle; vacía (SERVIDOR=), todo se queda en cada navegador. SALIDA: otra carpeta, para probar.
// SUPABASE_URL y SUPABASE_CLAVE (la publicable, que es pública): el proyecto de las cuentas. Con las dos, el online se elige en el menú y pide
// sesión; vacías (SUPABASE_URL=), no hay cuentas, y el online va con ?online=1 y la clave. Por defecto, el proyecto de verdad.
const CUENTAS = { url: 'https://fcmefcaiiseyymcvdkqa.supabase.co', publicable: 'sb_publishable_U14EYa5_fLL7Czi4w-le8g_yFMSIYF2' };
const SALIDA = process.env.SALIDA || '../assets';
const DEFINE = { 'process.env.NODE_ENV': '"production"', 'process.env.SUPABASE_URL': JSON.stringify(process.env.SUPABASE_URL ?? CUENTAS.url), 'process.env.SUPABASE_CLAVE': JSON.stringify(process.env.SUPABASE_CLAVE ?? CUENTAS.publicable), 'process.env.SERVIDOR': JSON.stringify(process.env.SERVIDOR ?? 'wss://paint-and-run.paint-and-run-servidor.workers.dev/malasana') };
await mkdir(SALIDA, { recursive: true });
await build({ entryPoints: ['src/main.tsx'], bundle: true, minify: true, format: 'esm',
  external: ['react', 'react-dom/client', 'three', 'three/addons/*'],
  legalComments: 'eof', define: DEFINE,
  // Import maps: Safari 16.4, Chrome 89 y Firefox 108 en adelante.
  target: ['safari16.4', 'chrome100', 'firefox108'], // La calle 3D va en su propio trozo (import dinámico): nombres fijos, sin hash, para que cada build los sobrescriba.
  splitting: true, outdir: SALIDA, entryNames: 'estrato', chunkNames: 'estrato-[name]' });
await copyFile('src/style.css', `${SALIDA}/estrato.css`);
// Las páginas de gastos y de moderación van aparte, cada una entera en un fichero; al probar en otra carpeta (SALIDA) no se tocan
if (!process.env.SALIDA) for (const [pagina, outfile] of [['gastos', '../metrics/metricas.js'], ['moderacion', '../moderacion/moderacion.js']])
  await build({ entryPoints: [`src/${pagina}/pagina.js`], bundle: true, minify: true, format: 'esm', define: DEFINE, target: ['safari16.4', 'chrome100', 'firefox108'], outfile });
