// Lo que se cuenta a los demás de la patrulla propia.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Punto } from '../../datos/lib/tipos.ts';
import { crearJugador } from '../calle/fisica.ts';
import { alturaSuelo, crearMundo } from '../calle/mundo.ts';
import { Patrulla } from '../calle/patrulla.ts';
import { crearRed, rutaHasta } from '../calle/red.ts';
import { type Foto, fotoPolicia } from '../calle/red/fotoPolicia.ts';
import { zonaReal } from './zonaReal.ts';

const Z = zonaReal(), M = crearMundo(Z), RED = crearRed(Z), PARED: Punto = [81.7, 225.3], DT = 1 / 60;
const nueva = () => { const x = new Patrulla(M, p => rutaHasta(RED, M, p), () => 0); let n = 0; x.numero = () => ++n; return x; };
const foto = (x: Patrulla) => fotoPolicia(x.estado, p => alturaSuelo(M, p));
/** Pinta en PARED y no se mueve, hasta que `parar`; devuelve todo lo que se ha contado. */
function seguir(x: Patrulla, segundos: number, parar: () => boolean, creando = true): Foto[] {
 const r: Foto[] = [];
 for (let t = 0; t < segundos && !parar(); t += DT) { x.avanzar(DT, { p: PARED, v: [0, 0], creando }); const f = foto(x); if (f) r.push(f); }
 assert.ok(parar(), 'no ha llegado a pasar');
 return r;
}
const hasta = (x: Patrulla, fase: string) => seguir(x, 60, () => x.estado.fase === fase);
const ids = (f: Foto | null) => f?.polis.map(p => p.id);

test('en calma no hay nada que contar', () => assert.equal(foto(nueva()), null));

test('en coche: viene lleno, se bajan dos y se queda vacío', () => {
 const x = nueva();
 hasta(x, 'aviso');
 const viene = foto(x)!;
 assert.deepEqual([viene.fase, viene.secreta, viene.polis, viene.vehiculos.map(v => [v.id, v.clase, v.gesto])], ['aviso', false, [], [[0, 'coche', 'con']]]);
 hasta(x, 'persecucion');
 const f = foto(x)!;
 assert.deepEqual([f.fase, ids(f), f.vehiculos[0].gesto], ['persecucion', [1, 2], 'sin']);
 const a = x.estado.agentes[1];
 assert.deepEqual([f.polis[1].x, f.polis[1].y, f.polis[1].z, f.polis[1].rumbo], [a.p[0], a.y, a.p[1], a.rumbo]);
});

test('cada uno conserva su número hasta que se sube al coche, y los siguientes traen otros', () => {
 const x = nueva();
 hasta(x, 'persecucion');
 const vistas = seguir(x, 60, () => !!x.estado.vigilada);
 assert.ok(vistas.every(f => `${ids(f)}` === '1,2'));
 assert.ok(vistas.some(f => f.fase === 'detenido' && f.polis.every(p => p.gesto === 'golpea')));
 assert.ok(vistas.some(f => f.polis.some(p => p.gesto === 'porra')));
 const vuelta = seguir(x, 60, () => !x.estado.coche, false).filter(f => f.fase === 'vuelta');
 assert.ok(vuelta.length > 60);
 for (const f of vuelta) for (const id of ids(f)!) assert.ok(id === 1 || id === 2);
 assert.ok(vuelta.some(f => f.polis.length === 0 && f.vehiculos[0].gesto === 'con'));
 assert.deepEqual([foto(x), x.estado.polis], [null, []]);
 seguir(x, 60, () => !x.estado.vigilada, false);
 hasta(x, 'persecucion');
 assert.deepEqual(ids(foto(x)), [3, 4]);
});

test('en motos: los dos van en ellas, con el número que tendrán al bajarse', () => {
 const x = nueva();
 x.conMotos = 1;
 hasta(x, 'aviso');
 const f = foto(x)!;
 assert.deepEqual([f.polis.map(p => [p.id, p.gesto]), f.vehiculos.map(v => [v.id, v.clase, v.gesto])], [[[1, 'moto'], [2, 'moto']], [[0, 'moto', 'con'], [1, 'moto', 'con']]]);
 assert.deepEqual([f.polis[1].x, f.polis[1].z], [f.vehiculos[1].x, f.vehiculos[1].z]);
 hasta(x, 'persecucion');
 assert.deepEqual(ids(foto(x)), [1, 2]);
 const vistas = seguir(x, 60, () => !!x.estado.vigilada);
 assert.ok(vistas.some(q => q.vehiculos.some(v => v.gesto === 'sin')), 'se bajan de ellas para cogerte');
});

test('el secreta va solo y sin vehículo', () => {
 const x = nueva();
 x.secreta(crearJugador(M, [PARED[0], PARED[1] - 6], 0), PARED);
 const f = foto(x)!;
 assert.deepEqual([f.fase, f.secreta, ids(f), f.vehiculos], ['persecucion', true, [1], []]);
});

test('quien se levanta tras un golpe lo cuenta', () => {
 const x = nueva();
 hasta(x, 'persecucion');
 assert.ok(x.tumbar(0, [3, 0]));
 assert.equal(foto(x)!.polis[0].gesto, 'tirado');
 const a = x.estado.agentes[0];
 a.levanta = 0.2;
 assert.equal(foto(x)!.polis[0].gesto, 'levanta');
});

test('una lata para un policía por su número: solo a ese, una vez y si persigue', () => {
 const x = nueva();
 hasta(x, 'aviso');
 assert.equal(x.aturdirA(1, 10), false);
 hasta(x, 'persecucion');
 assert.equal(x.aturdirA(9, 10), false);
 assert.equal(x.aturdirA(2, 10), true);
 assert.equal(x.aturdirA(2, 10), false);
 assert.deepEqual(foto(x)!.polis.map(p => p.gesto === 'aturdido'), [false, true]);
 seguir(x, 60, () => !!x.estado.vigilada);
 assert.equal(foto(x)!.fase, 'vuelta');
 assert.equal(x.aturdirA(1, 10), false);
});
