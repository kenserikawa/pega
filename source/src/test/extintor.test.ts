import test from 'node:test';
import assert from 'node:assert/strict';
import { alcanza, alDetenerte, type Aparato, avance, avanzarLabor, cabe, coger, cobrar, cogerAparato, colgar, chorrear, daParaEmpezar, dejar, equipar, espacios, gastar, hacer, huecoParaLatas, labor, largo, type Llevas, loLlevas, NADA, paraPintar, paso, puedeCogerOtro, queda, recoger, seTermina } from '../calle/extintor.ts';
import { metrosDePieza as metrosDe } from '../calle/obra.ts';

const aparato: Aparato = { estado: 'suelto', montado: false, metros: 0, en: [1, 2] };
const con = (a: Partial<Aparato> = {}, resto: Partial<Llevas> = {}): Llevas => ({ ...NADA, ...resto, aparato: { estado: 'cargado', montado: false, metros: 0, en: null, ...a } });

test('espacios: válvula 1, bote 2, lata 1', () => {
 assert.equal(espacios(1, { valvulas: 1, botes: 1, aparato: null }), 4);
});

test('con 6 no cabe uno más', () => {
 assert.equal(cabe(4, { ...NADA, botes: 1 }, 'lata'), false);
 assert.equal(cabe(4, NADA, 'bote'), true);
 assert.equal(cabe(5, NADA, 'bote'), false);
 assert.equal(huecoParaLatas({ ...NADA, valvulas: 1, botes: 2 }), 1);
 assert.deepEqual(coger(4, NADA, 'bote'), { valvulas: 0, botes: 1, aparato: null });
 assert.deepEqual(coger(0, NADA, 'valvula'), { valvulas: 1, botes: 0, aparato: null });
 assert.equal(coger(5, NADA, 'bote'), NADA, 'si no cabe, el mismo');
 assert.deepEqual(NADA, { valvulas: 0, botes: 0, aparato: null }, 'no se toca');
});

test('el aparato no ocupa', () => {
 assert.equal(espacios(6, { ...NADA, aparato }), 6);
});

test('tres estados', () => {
 const l = cogerAparato(NADA, aparato);
 assert.deepEqual(l.aparato, { estado: 'cargado', montado: false, metros: 0, en: null });
 assert.equal(cogerAparato(l, aparato), l, 'ya llevas uno');
 assert.equal(aparato.estado, 'suelto', 'no se toca');
 const e = equipar(l);
 assert.equal(e.aparato?.estado, 'equipado');
 assert.equal(colgar(e).aparato?.estado, 'cargado');
 assert.equal(l.aparato?.estado, 'cargado', 'no se toca');
 for (const x of [l, e]) {
  const s = dejar(x, [3, 4]);
  assert.equal(s.aparato?.estado, 'suelto');
  assert.deepEqual(s.aparato?.en, [3, 4]);
  assert.equal(loLlevas(x), true);
  assert.equal(loLlevas(s), false);
  assert.equal(dejar(s, [5, 6]), s);
  assert.equal(equipar(s), s);
  assert.equal(colgar(s), s);
 }
 assert.equal(loLlevas(NADA), false);
 assert.equal(dejar(NADA, [3, 4]), NADA);
});

test('llevarlo quita el sprint y anda al 85 %', () => {
 for (const l of [con(), equipar(con())]) assert.deepEqual(paso(l), { sprint: false, factor: 0.85 });
 for (const l of [dejar(con(), [0, 0]), NADA]) assert.deepEqual(paso(l), { sprint: true, factor: 1 });
});

test('el montaje consume la válvula', () => {
 const l = con({}, { valvulas: 1 });
 assert.equal(labor(l), 'montar');
 const m = hacer(l, 'montar');
 assert.equal(m.valvulas, 0);
 assert.equal(m.aparato?.montado, true);
 assert.equal(m.aparato?.metros, 0);
 assert.equal(l.valvulas, 1, 'no se toca');
 assert.equal(labor(con()), null);
 assert.equal(labor(NADA), null);
 assert.equal(labor(dejar(l, [0, 0])), null, 'en el suelo no se monta');
 assert.equal(hacer(l, 'recargar'), l);
});

test('montar tarda 2,5 s quieto', () => {
 assert.equal(avanzarLabor({ que: 'montar', t: 2.4 }, 0.2, true), 'hecho');
 assert.deepEqual(avanzarLabor({ que: 'montar', t: 2.4 }, 0.2, false), { que: 'montar', t: 0 });
 assert.deepEqual(avanzarLabor({ que: 'montar', t: 1 }, 0.5, true), { que: 'montar', t: 1.5 });
 assert.deepEqual(avanzarLabor({ que: 'recargar', t: 3 }, 0.5, true), { que: 'recargar', t: 3.5 });
 assert.equal(avanzarLabor({ que: 'recargar', t: 3.9 }, 0.2, true), 'hecho');
});

test('un bote da 40 m y el tercero se niega', () => {
 const l = con({ montado: true }, { botes: 1 });
 assert.equal(labor(l), 'recargar');
 const uno = hacer(l, 'recargar');
 assert.equal(uno.aparato?.metros, 40);
 assert.equal(uno.botes, 0);
 assert.equal(labor(uno), null, 'sin bote');
 assert.equal(hacer({ ...uno, botes: 1 }, 'recargar').aparato?.metros, 80);
 for (const metros of [80, 41]) {
  const lleno = con({ montado: true, metros }, { botes: 1 });
  assert.equal(labor(lleno), null);
  assert.equal(hacer(lleno, 'recargar'), lleno);
 }
});

test('gastar', () => {
 assert.equal(largo([0, 0, 3000, 4000]), 5000);
 assert.equal(largo([0, 0, 3000, 4000, 3000, 5000]), 6000);
 assert.equal(largo([7, 7]), 0);
 const l = con({ montado: true, metros: 40 });
 assert.equal(queda(l), 40_000);
 assert.equal(gastar(l, 5000).aparato?.metros, 35);
 assert.equal(gastar(l, 50_000).aparato?.metros, 0);
 assert.equal(l.aparato?.metros, 40, 'no se toca');
 assert.equal(gastar(l, 0), l);
 assert.equal(gastar(NADA, 5000), NADA);
 assert.equal(queda(NADA), 0);
});

test('paraPintar', () => {
 assert.equal(paraPintar(con()), 'sin-valvula');
 assert.equal(paraPintar(con({ montado: true })), 'vacio');
 assert.equal(paraPintar(con({ montado: true, metros: 1 })), true);
});

test('alcance a 8 m y no a 9', () => {
 assert.equal(alcanza(8), true);
 assert.equal(alcanza(9), false);
});

test('gastar no deja residuo: de 80 m, 400 gastos de 10 cm son 40 m justos, y ya cabe un bote', () => {
 let l = con({ montado: true, metros: 80 }, { botes: 1 });
 for (let i = 0; i < 400; i++) l = gastar(l, 100);
 assert.equal(l.aparato?.metros, 40);
 assert.equal(labor(l), 'recargar');
 for (const metros of [80, 37.1234, 0.0001]) {
  const seco = gastar(con({ montado: true, metros }), queda(con({ montado: true, metros })));
  assert.equal(seco.aparato?.metros, 0);
  assert.equal(paraPintar(seco), 'vacio');
 }
});

test('un resto que no da ni para un toque (menos de 24 cm) se va: queda vacío, y caben los dos botes', () => {
 const l = con({ montado: true, metros: 40 }, { botes: 2 });
 assert.equal(gastar(l, 39_760).aparato?.metros, 0.24, 'con 24 cm justos aún se da un toque');
 assert.equal(paraPintar(gastar(l, 39_760)), true);
 const r = gastar(l, 39_900);
 assert.equal(r.aparato?.metros, 0);
 assert.equal(paraPintar(r), 'vacio');
 const lleno = hacer(hacer(r, 'recargar'), 'recargar');
 assert.deepEqual([lleno.aparato?.metros, lleno.botes], [80, 0]);
});

test('si te cogen con él donde no hay acera cerca, se pierde, y se puede coger otro; el que ya estaba en la calle no', () => {
 const r = alDetenerte(con({ montado: true, metros: 38 }, { valvulas: 1, botes: 1 }), null);
 assert.deepEqual(r, NADA);
 assert.equal(puedeCogerOtro(r), true);
 assert.deepEqual(alDetenerte({ valvulas: 1, botes: 0, aparato }, null), { valvulas: 0, botes: 0, aparato });
 assert.equal(alDetenerte(NADA, null), NADA);
});

test('si te cogen se pierden válvulas y botes, y el aparato se queda allí con lo que tenía', () => {
 const l = con({ estado: 'equipado', montado: true, metros: 38 }, { valvulas: 1, botes: 2 });
 assert.deepEqual(alDetenerte(l, [3, 4]), { valvulas: 0, botes: 0, aparato: { estado: 'suelto', montado: true, metros: 38, en: [3, 4] } });
 assert.equal(l.botes, 2, 'no se toca');
 const ya: Llevas = { valvulas: 1, botes: 0, aparato };
 assert.deepEqual(alDetenerte(ya, [3, 4]), { valvulas: 0, botes: 0, aparato }, 'el que ya estaba en la calle no se mueve');
 assert.equal(alDetenerte(NADA, [3, 4]), NADA);
});

test('el que se deja no se recoge hasta alejarse, y luego al pasar por encima', () => {
 const l: Llevas = { ...NADA, aparato };
 let r = recoger(l, [1, 2], false, true);
 assert.deepEqual([r.l, r.lejos], [l, false], 'a los pies, recién dejado');
 r = recoger(l, [2.9, 2], r.lejos, true);
 assert.equal(r.lejos, false);
 r = recoger(l, [1.5, 2], r.lejos, true);
 assert.equal(r.l, l, 'volviendo sin haberse alejado');
 r = recoger(l, [3, 2], r.lejos, true);
 assert.deepEqual([r.l, r.lejos], [l, true], 'a los 2 m ya vale');
 assert.equal(recoger(l, [1.5, 2], true, false).l, l, 'sin las manos libres, no');
 assert.equal(recoger(l, [1.8, 2], true, true).l, l, 'a 0,8 m, no');
 assert.deepEqual(recoger(l, [1.7, 2], true, true).l.aparato, { ...aparato, estado: 'cargado', en: null });
 assert.equal(recoger(NADA, [1, 2], true, true).l, NADA);
 const encima = con();
 assert.equal(recoger(encima, [1, 2], true, true).l, encima, 'el que se lleva');
});

test('lo que lleva hecho la labor, de 0 a 1, y lo que le falta', () => {
 assert.deepEqual(avance({ que: 'montar', t: 0 }), { hecho: 0, falta: 2.5 });
 assert.deepEqual(avance({ que: 'recargar', t: 1 }), { hecho: 0.25, falta: 3 });
});

test('uno de la calle solo se coge si no se pierde nada: sin aparato, o con el tuyo suelto y sin montar', () => {
 assert.equal(puedeCogerOtro(NADA), true);
 assert.equal(puedeCogerOtro({ ...NADA, aparato }), true, 'los dos vacíos y sin montar: da igual cuál');
 for (const metros of [0, 80]) assert.equal(puedeCogerOtro({ ...NADA, aparato: { ...aparato, montado: true, metros } }), false, `montado, ${metros} m`);
 for (const estado of ['cargado', 'equipado'] as const) assert.equal(puedeCogerOtro(con({ estado })), false, estado);
});

test('con el tuyo recién dejado y sin montar, el de la calle de al lado no se coge hasta alejarse', () => {
 assert.equal(puedeCogerOtro({ ...NADA, aparato }, false), false);
 assert.equal(puedeCogerOtro({ ...NADA, aparato }, true), true);
 assert.equal(puedeCogerOtro(NADA, false), true, 'sin ninguno dejado, da igual');
});

/** Pinta por esos puntos con `m` metros en el extintor. Devuelve los trozos, lo que queda y si se ha acabado. */
const chorro = (m: number, ...ps: [number, number][]) => {
 let l = con({ montado: true, metros: m }), llevado = 0, trozo: number[] = [...ps[0]], acaba = false;
 const trozos = [trozo];
 for (const a of ps.slice(1)) {
  const r = chorrear(trozo.slice(-2) as [number, number], a, llevado, queda(l));
  for (const x of r.puntos) {
   trozo.push(...x.p); l = gastar(l, x.mm); llevado += x.mm;
   if (x.corta) { trozos.push(trozo = [...x.p]); llevado = 0; }
  }
  if ((acaba = r.acaba)) break;
 }
 return { trozos, queda: queda(l), acaba };
};
test('el chorro se corta antes de los 3 m, aunque el puntero salte de punta a punta, y el siguiente trozo repite el punto', () => {
 const { trozos, queda: q, acaba } = chorro(80, [-2900, 0], [2900, 0], [2900, 2900], [-2900, 2900]);
 assert.ok(trozos.length >= 5 && trozos.every(t => largo(t) <= 3000 && t.length >= 4), String(trozos.map(largo)));
 assert.ok(Math.abs(trozos.reduce((s, t) => s + largo(t), 0) - 14500) < 1e-6);
 trozos.slice(1).forEach((t, i) => assert.deepEqual(t.slice(0, 2), trozos[i].slice(-2)));
 assert.deepEqual([q, acaba], [65500, false]);
});
test('un bote son 40 m justos: el último tramo se queda donde se acaba la pintura', () => {
 const ps: [number, number][] = [[-2500, 0]];
 for (let i = 1; i < 20; i++) ps.push([i % 2 ? 2500 : -2500, 0]);
 const r = chorro(40, ...ps);
 assert.deepEqual([r.queda, r.acaba], [0, true]);
 assert.ok(Math.abs(r.trozos.reduce((s, t) => s + largo(t), 0) - 40000) < 1);
 const corto = chorro(1, [0, 0], [3000, 0]);
 assert.deepEqual([corto.trozos, corto.queda, corto.acaba], [[[0, 0, 1000, 0]], 0, true]);
});
test('sin moverse el puntero no gasta ni añade nada', () => assert.deepEqual(chorrear([5, 5], [5, 5], 0, 1000), { puntos: [], acaba: false }));
test('un trazo se cobra por adelantado a su grosor: gasta eso como poco, y si es más largo, lo que mide', () => {
 assert.deepEqual([daParaEmpezar(239), daParaEmpezar(240)], [false, true]);
 assert.deepEqual(cobrar(100, 240), { gasta: 0, pagado: 140 });
 assert.deepEqual(cobrar(200, 140), { gasta: 60, pagado: 0 });
 assert.deepEqual(cobrar(50, 0), { gasta: 50, pagado: 0 });
});

test('los metros de una pieza son los de todos sus trazos', () => {
 const t = (puntos: number[]) => ({ color: '#000000', grosor: 160, puntos });
 assert.equal(metrosDe({ trazos: [t([0, 0, 3000, 0]), t([3000, 0, 3000, 4000]), t([0, 0, 0, 500])] }), 7.5);
 assert.equal(metrosDe({ trazos: [] }), 0);
});
test('se termina la vez que cruza los 20 m, y solo esa', () => {
 assert.equal(seTermina(19, 21), true);
 assert.equal(seTermina(0, 20), true, 'con 20 justos ya está');
 assert.equal(seTermina(21, 30), false);
 assert.equal(seTermina(20, 30), false);
 assert.equal(seTermina(0, 19), false);
});
