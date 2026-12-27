// Una zona pequeña para los tests: una manzana de 10 × 10 m (x y z de 50 a 60) y una calle de 8 m a lo largo de z = 0.
import type { Edificio, Pegable, Punto, Zona } from '../../datos/lib/tipos.ts';

export const caja4 = (x0: number, z0: number, x1: number, z1: number): Punto[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1], [x0, z0]];
export const edificio = (id: string, planta: Punto[], altura = 9.6): Edificio => ({ id, planta, plantas: 3, altura });
export const farola = (p: Punto, id = 'f'): Pegable => ({ id, tipo: 'farola', p, modelo: '', luz: '', posicion: 'real' });

export const ZONA_PRUEBA: Zona = {
 version: 1, id: 'prueba', nombre: 'Prueba', origen: [0, 0],
 limite: caja4(0, 0, 200, 200),
 edificios: [edificio('e', caja4(50, 50, 60, 60))],
 calles: [{ id: 'c', nombre: 'Prueba', eje: [[-50, 0], [250, 0]], ancho: 8, sentido: 'doble', peatonal: false }],
 pegables: [], cruces: [], fuentes: [], peatonales: [],
 aceras: [[[[-90, 4], [290, 4], [290, 290], [-90, 290]]], [[[-90, -90], [290, -90], [290, -4], [-90, -4]]]],
};
