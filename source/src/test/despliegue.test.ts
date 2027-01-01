// dirploy publica la raíz del repositorio menos lo que diga «exclude»: solo deben salir index.html, metrics/, moderacion/, privacy/, service/, assets/ y third-party/.
// Un fichero local nuevo en la raíz (cachés de herramientas, notas…) haría fallar este test antes de publicarlo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

const RAIZ = new URL('../../../', import.meta.url);
const PUBLICADOS = ['index.html', 'metrics', 'moderacion', 'panel', 'privacy', 'service', 'assets', 'third-party'];

test('dirploy solo publica la web: todo lo demás de la raíz está en exclude', () => {
 const { exclude } = JSON.parse(readFileSync(new URL('dirploy.config.json', RAIZ), 'utf8')) as { exclude: string[] };
 const sobran = readdirSync(RAIZ).filter(n => !PUBLICADOS.includes(n) && !exclude.includes(n));
 assert.deepEqual(sobran, []);
});
