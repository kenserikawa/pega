import { test } from 'node:test';
import assert from 'node:assert/strict';
import { edificiosCatastro, teselas } from '../lib/catastro.ts';

// Misma estructura que el WFS INSPIRE del Catastro (BU:BUILDINGPART), con coordenadas sintéticas.
const parte = (id: string, plantas: number) => `<bu-ext2d:BuildingPart gml:id="${id}"><bu-ext2d:geometry><gml:Surface><gml:patches><gml:PolygonPatch><gml:exterior><gml:LinearRing><gml:posList srsDimension="2" count="5"> 440280.1 4475580.1 440290.1 4475580.1 440290.1 4475590.1 440280.1 4475590.1 440280.1 4475580.1</gml:posList></gml:LinearRing></gml:exterior><gml:interior><gml:LinearRing><gml:posList srsDimension="2" count="4">1 1 2 2 3 3 1 1</gml:posList></gml:LinearRing></gml:interior></gml:PolygonPatch></gml:patches></gml:Surface></bu-ext2d:geometry><bu-ext2d:numberOfFloorsAboveGround>${plantas}</bu-ext2d:numberOfFloorsAboveGround></bu-ext2d:BuildingPart>`;

test('parte con plantas: anillo exterior en este-norte', () => {
 const [e] = edificiosCatastro(parte('ES.SDGC.BU.0358709VK4705G_part1', 5) + parte('X_part2', 0));
 assert.equal(e.id, 'ES.SDGC.BU.0358709VK4705G_part1');
 assert.equal(e.plantas, 5);
 assert.equal(e.anillo.length, 5);
 assert.deepEqual(e.anillo[0], [440280.1, 4475580.1]);
});
test('descarta las partes con 0 plantas', () => assert.equal(edificiosCatastro(parte('X_part2', 0)).length, 0));
test('teselas cubren la caja', () => assert.equal(teselas([0, 0], [600, 260], 250).length, 6));
