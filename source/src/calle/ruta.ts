// Rutas de la calle 3D: #/3d (vista aérea) y #/3d/<id de cruce>. Cualquier otra es el mapa de siempre.
export type Ruta = { vista: 'mapa' } | { vista: '3d'; cruce: number | null };

export function ruta(hash: string): Ruta {
 const m = /^#\/3d(?:\/(.*))?$/.exec(hash);
 if (!m) return { vista: 'mapa' };
 const cruce = m[1] ?? '';
 return { vista: '3d', cruce: /^\d+$/.test(cruce) ? Number(cruce) : null };
}
