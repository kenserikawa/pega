// Aparte de validar.ts: esto solo lo usa la calle 3D y aquello solo el paquete principal (así no hay un trozo compartido que descargar).
/** El error que lanza Three.js cuando el navegador no da un contexto WebGL 2 (tarjeta gráfica bloqueada o aceleración desactivada). */
export const esFalloDeWebgl = (e: unknown): boolean => e instanceof Error && /WebGL context/.test(e.message);
