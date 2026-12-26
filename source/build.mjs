import { copyFile, mkdir } from 'node:fs/promises';
import { build } from 'esbuild';

// React, React DOM y Three.js no se incluyen en el bundle: los carga el import map de index.html
// desde esm.sh, con las mismas versiones fijadas en package.json (herramientas/mapa-importaciones.mjs).
await mkdir('../assets', { recursive: true });
await build({ entryPoints: ['src/main.tsx'], bundle: true, minify: true, format: 'esm',
  external: ['react', 'react-dom/client', 'three', 'three/addons/*'],
  legalComments: 'eof', define: { 'process.env.NODE_ENV': '"production"' },
  // Import maps: Safari 16.4, Chrome 89 y Firefox 108 en adelante.
  target: ['safari16.4', 'chrome100', 'firefox108'], // La calle 3D va en su propio trozo (import dinámico): nombres fijos, sin hash, para que cada build los sobrescriba.
  splitting: true, outdir: '../assets', entryNames: 'estrato', chunkNames: 'estrato-[name]' });
await copyFile('src/style.css', '../assets/estrato.css');
