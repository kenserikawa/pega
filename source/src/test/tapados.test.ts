// Un nombre importado que se vuelve a declarar dentro de un componente tapa al de fuera, y sin comprobación de tipos nadie avisa: así dejó de
// poderse borrar o despegar nada en la calle.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

const CALLE = new URL('../calle/', import.meta.url);

test('ningún componente de la calle tapa en su primer nivel algo que importa', () => {
 for (const f of readdirSync(CALLE).filter(f => f.endsWith('.tsx'))) {
  const s = readFileSync(new URL(f, CALLE), 'utf8');
  const importados = new Set([...s.matchAll(/^import (?!type)(?:[\w$]+, )?\{([^}]+)\}/gm)].flatMap(m => m[1].split(',').map(x => x.trim()).filter(x => x && !x.startsWith('type ')).map(x => x.split(' as ').at(-1)!)));
  const declarados = [...s.matchAll(/^ (?:const|let) (?:\{([^}=]+)\}|\[([^\]=]+)\]|([\w$]+))/gm)].flatMap(m => (m[1] ?? m[2] ?? m[3]).split(',').map(x => x.split(':').at(-1)!.trim()));
  assert.deepEqual(declarados.filter(x => importados.has(x)), [], f);
 }
});
