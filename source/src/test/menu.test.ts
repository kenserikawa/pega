// El menú, el armario y la pantalla de carga: «Jugar» baja a un cruce que existe y la carga enseña la imagen del juego antes de que llegue el programa.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { AJUSTES } from '../calle/ajustes.ts';
import { ruta } from '../calle/ruta.ts';
import { zonaReal } from './zonaReal.ts';

const raiz = new URL('../../../', import.meta.url);

test('«Jugar» baja a un cruce del barrio, por la misma ruta que un enlace', () => {
 const id = AJUSTES.menu.cruce;
 assert.equal(ruta(`#/3d/${id}`).cruce, id);
 assert.ok(zonaReal().cruces.some(c => c.id === id), `el cruce ${id} no está en la zona`);
});

test('la pantalla de carga va escrita en index.html, con la imagen del juego, y el programa pinta la misma', () => {
 const html = readFileSync(new URL('index.html', raiz), 'utf8'), carga = readFileSync(new URL('source/src/calle/Carga.tsx', raiz), 'utf8');
 assert.match(html, /<div id="root"><div class="calle calle-aire"><div class="calle-carga"><img src="\.\/assets\/og\.png" alt="" width="1200" height="630"><p class="calle-mensaje" role="status">Cargando Malasaña…<\/p>/);
 assert.match(carga, /src="\.\/assets\/og\.png"/);
 assert.ok(existsSync(new URL('assets/og.png', raiz)));
});

test('el menú, la carga y el armario no se animan: ni transición ni animación en sus estilos', () => {
 const css = readFileSync(new URL('source/src/style.css', raiz), 'utf8');
 const reglas = css.split('\n').filter(l => /^\.calle-(menu|carga|armario|ropa)/.test(l));
 assert.ok(reglas.length >= 8);
 assert.ok(reglas.some(l => l.startsWith('.calle-armario')), 'el armario estrena bloque');
 assert.doesNotMatch(css, /calle-menu-aspecto|calle-menu-pestanas/, 'la pestaña «Aspecto» ya no está');
 for (const r of reglas) assert.doesNotMatch(r, /animation|transition/, r);
});
