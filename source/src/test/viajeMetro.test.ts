// Elegir estación: en el móvil el mapa no cabe, así que además de los rombos hay una fila con todas.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ESTACIONES } from '../calle/metro.ts';
import { componente } from './componente.ts';

const V = await componente('calle/ViajeMetro.tsx'), nada = { current: null };

test('la fila lleva las otras nueve estaciones, sin arrastrar el mapa; la tuya, no', () => {
 for (const desde of ESTACIONES) {
  const html: string = V.pintar('ViajeMetro', { desde, aqui: desde.bocas[0].p, alElegir() {}, mapa: nada, colocar: { current: null }, dibujar() {} });
  const fila = /<nav[^>]*>(.*?)<\/nav>/s.exec(html)?.[1] ?? '';
  assert.deepEqual([...fila.matchAll(/<button[^>]*>([^<]*)<\/button>/g)].map(m => m[1]), ESTACIONES.filter(e => e.id !== desde.id).map(e => e.nombre));
 }
});
