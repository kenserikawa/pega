import { test } from 'node:test';
import assert from 'node:assert/strict';
import { leerLatin1, fecha, parseSenales, parseFarolas } from '../lib/fuentes.ts';

// Fragmentos copiados de las fuentes reales (26-12-2026).
const SENALES = 'Gis_X;Gis_Y;Fecha de Alta;Fecha de Baja;Distrito;Barrio;Calle;N Finca;Tipo de Señalización;Código;Descripción\r\n'
 + '439606.2300000000;4473549.7300000000;07/10/16 00:00;31/12/99 00:00;1 Centro;11 Palacio;AGUAS, CALLE, DE LAS;1;Señales de Código;R-101;Entrada prohibida\r\n'
 + '439559.8700000000;4473613.9500000000;02/07/03 00:00;17/07/13 00:00;1 Centro;11 Palacio;AGUAS, CALLE, DE LAS;10;Señales de Código;S-17;Estacionamiento\r\n';
const FAROLAS = '\uFEFFtipo_bloqu,C,50;TIPOL,C,254;VIA_CLASE,C,254;VIA_PAR,C,254;VIA_NOMBRE,C,254;CLASE_APP,C,254;NUMERO,N,10,0;COD_NDP,N,10,0;DISTRITO,N,10,0;BARRIO,N,10,0;X_UTM,N,19,11;Y_UTM,N,19,11\r\n'
 + 'LBE002;DESCARGA;CALLE;DE LAS;ERAS;NUMERO;3;20040016;16;4;445648,48120000000;4480670,67020000000\r\n';

test('latin-1: la ñ y las tildes llegan intactas', () => assert.equal(leerLatin1(Uint8Array.from([0x53, 0x65, 0xF1, 0x61, 0x6C, 0x20, 0x43, 0xF3, 0x64])), 'Señal Cód'));
test('fecha con dos dígitos', () => { assert.equal(fecha('02/07/03 00:00'), '2003-07-02'); assert.equal(fecha('04/12/19 00:00'), '2019-12-04'); assert.equal(fecha('15/05/87 00:00'), '1987-05-15'); });
test('señales: vigente y retirada', () => {
 const [a, b] = parseSenales(SENALES);
 assert.deepEqual(a, { utm: [439606.23, 4473549.73], alta: '2016-10-07', vigente: true, codigo: 'R-101', descripcion: 'Entrada prohibida' });
 assert.equal(b.vigente, false);
});
test('farolas: coma decimal y cabecera con tipos', () => assert.deepEqual(parseFarolas(FAROLAS), [{ utm: [445648.4812, 4480670.6702], modelo: 'LBE002', luz: 'DESCARGA' }]));
test('señales sin código: el cartel de orientación se conserva con su tipo como descripción', () => {
 const fila = 'Gis_X;Gis_Y;Fecha de Alta;Fecha de Baja;Distrito;Barrio;Calle;N Finca;Tipo de Señalización;Código;Descripción\r\n'
  + '440000.1;4475000.1;01/01/20 00:00;31/12/99 00:00;1 Centro;15 Universidad;PRUEBA, CALLE, DE LA;1;Carteles de Orientación;;\r\n';
 assert.deepEqual(parseSenales(fila), [{ utm: [440000.1, 4475000.1], alta: '2020-01-01', vigente: true, codigo: '', descripcion: 'Carteles de Orientación' }]);
});
