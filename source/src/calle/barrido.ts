// El paso del día a la noche: una foto de la calle como estaba se queda encima y se borra de arriba abajo, con el borde difuminado, mientras debajo ya está la otra.
// Solo cambia la calle: el menú de la pausa y los mandos van por encima y no se mueven.
// Así no hay que dibujar la calle dos veces en cada fotograma. Y lo que se decide sin navegador: qué se recuerda.
import { AJUSTES } from './ajustes.ts';

/** La máscara mide la pantalla, el borde y otra vez la pantalla: arriba no se ve nada, abajo se ve todo y el borde pasa de una a otra. */
export function mascara(borde: number): { imagen: string; alto: string } {
 const total = 2 + borde, en = (x: number) => `${((100 * x) / total).toFixed(2)}%`;
 // Con cuatro paradas el borde entra y sale suave; con dos se le ve el principio y el final.
 return { imagen: `linear-gradient(to bottom, transparent ${en(1)}, rgba(0,0,0,.16) ${en(1 + borde * 0.25)}, rgba(0,0,0,.84) ${en(1 + borde * 0.75)}, #000 ${en(1 + borde)})`, alto: `100% ${(100 * total).toFixed(2)}%` };
}

/** Hay que llamarla justo después de dibujar, en la misma tarea: luego el lienzo ya no guarda lo dibujado. Si no se puede, el cambio sale de golpe. */
export function barrer(lienzo: HTMLCanvasElement): void {
 const foto = document.createElement('canvas'), c = foto.getContext('2d'), { ms, borde } = AJUSTES.atmosfera.barrido, { imagen, alto } = mascara(borde);
 if (!c || !foto.animate) return;
 foto.width = lienzo.width;
 foto.height = lienzo.height;
 c.drawImage(lienzo, 0, 0);
 foto.className = 'calle-barrido';
 foto.setAttribute('aria-hidden', 'true');
 for (const p of ['-webkit-mask', 'mask']) { foto.style.setProperty(`${p}-image`, imagen); foto.style.setProperty(`${p}-size`, alto); }
 // Justo encima del lienzo: si había otro barrido a medias, queda debajo de él, y los dos siguen bajando sin saltos.
 lienzo.after(foto);
 const quitar = () => { foto.remove(); foto.width = foto.height = 0; };
 foto.animate([{ maskPosition: '0 100%', webkitMaskPosition: '0 100%' }, { maskPosition: '0 0%', webkitMaskPosition: '0 0%' }] as Keyframe[], { duration: ms, easing: 'ease-in-out', fill: 'forwards' }).finished.then(quitar, quitar);
}

/** Si es de noche: lo que diga la dirección (`?noche=1` o `?noche=0`) y, si no dice nada, lo que se eligió la última vez (estrato.v2:<ruta>:noche). */
export function leerNoche(busca: string, a: Pick<Storage, 'getItem'> | null, clave: string): boolean {
 const x = new URLSearchParams(busca).get('noche');
 if (x === '1' || x === '0') return x === '1';
 try { return (JSON.parse(a?.getItem(clave) ?? 'null') as { noche?: unknown } | null)?.noche === true; } catch { return false; }
}
/** Si no se puede guardar, vale hasta recargar. */
export function guardarNoche(a: Pick<Storage, 'setItem'> | null, clave: string, noche: boolean): void {
 try { a?.setItem(clave, JSON.stringify({ version: 1, noche })); } catch { /* sin sitio o sin permiso */ }
}
