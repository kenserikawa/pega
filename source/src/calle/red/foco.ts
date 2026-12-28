// El foco del teclado al abrir y cerrar un diálogo.

/** El botón que sigue (o el anterior) entre los `n` del diálogo, dando la vuelta. `i`: el que tiene el foco; −1, ninguno. */
export const siguienteFoco = (n: number, i: number, atras: boolean): number => (atras ? (i <= 0 ? n : i) - 1 : (i + 1) % n);

/**
 * Apunta quién tiene el foco y da la función que se lo devuelve. Con el diálogo abierto los botones del juego se quitan, y al
 * cerrarlo salen otros iguales: se busca el que dice lo mismo. Si se pulsó con el ratón o el dedo no se devuelve: el juego le
 * quita siempre el foco, porque si no Espacio lo pulsaría otra vez en vez de saltar.
 */
export function recordarFoco(): () => void {
 const quien = document.activeElement as HTMLElement | null;
 if (!quien?.matches(':focus-visible')) return () => {};
 const { textContent } = quien;
 return () => (quien.isConnected ? quien : [...document.querySelectorAll<HTMLElement>('.calle button')].find(b => b.textContent === textContent))?.focus();
}
