// Rutas de la calle 3D: cualquier dirección abre la vista aérea; #/3d/<id de cruce> baja sola a ese cruce.
// Los enlaces viejos del mapa 2D (#/, #/mapa…) también llevan a la vista aérea.
export function ruta(hash: string): { cruce: number | null } {
 const m = /^#\/3d\/(\d+)$/.exec(hash);
 return { cruce: m ? Number(m[1]) : null };
}
