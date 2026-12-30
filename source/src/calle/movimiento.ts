// Reducir movimiento, preguntado en un solo sitio: lo pide el sistema o el interruptor del cuaderno. El interruptor se suma; nunca lo apaga.
let sistema: MediaQueryList | null = null, propio = false; // se pregunta varias veces por fotograma: la consulta se hace una vez y su resultado está siempre al día

/** Si lo pide el sistema. Sin navegador (en las pruebas), no. */
export const loPideElSistema = (): boolean => !!(sistema ??= typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null)?.matches;
export const sinMovimiento = (): boolean => propio || loPideElSistema();
/** El interruptor de los ajustes. Vale desde ya. */
export const ponerQuieto = (si: boolean): void => { propio = si; };
