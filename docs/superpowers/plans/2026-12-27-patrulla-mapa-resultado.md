# Patrulla en todo el mapa: resultado

Rama local `patrulla-mapa`. Sin push ni despliegue: la web publicada no cambia.

## Qué cambia

- **Pintar** en la pared a la que miras, a 4 m o menos. Si la cámara no cabe a su distancia, se acerca. En 3.470 puntos de pared se niega en el 0,2 %; en el 12 % la pared es estrecha (menos de 2,1 m) o está tapada, y se pinta en la de al lado.
- **Coche**: llega por las calles reales, también las peatonales (5 m/s), dobla las esquinas, para a 4 m o más de ti y sale marcha atrás de los callejones.
- **Gente** en todo el barrio, de 2 a 9 según el ancho de la calle.
- **Si te cogen**: 45 s sin pintar a 60 m a la redonda. Más allá se puede, y allí la patrulla y los testigos actúan como siempre.
- **Solo lo que se ve**: no se dibuja a quien está tapado o fuera de la pantalla, y los graffitis se preparan de uno en uno a menos de 150 m y se sueltan a más de 190.

## Dificultad

Huidas simuladas (un corredor que se aleja como puede; 32 por tipo de calle, 24 en la esquina). El tiempo cuenta desde el aviso.

| Te cogen | Esquina de siempre | Ancha | Estrecha | Peatonal |
|---|---|---|---|---|
| Reaccionando a los 2 s | 88 % | 84 % | 88 % | 81 % |

Los 4 m salen de probar: sin mínimo, en una peatonal el coche paraba a 2–3 m y te cogían en 0–0,3 s; con 8 m, allí solo cogían al 9 %. Es `AJUSTES.coche.para`.

## Cómo probarlo

    cd source && node herramientas/servir.mjs .. 8791 --sin-cache

`http://127.0.0.1:8791/` y bajar en cualquier calle. Con `?patrulla=ya` la patrulla llega a los 3 s de pintar.

## Qué se ha comprobado

En Chrome sin ventana, a 1280 × 800 con ratón (calle de Manuel) y a 390 × 844 con toques simulados (calle de la Madera, peatonal), las dos lejos de San Bernardo: pintar, que llegue el coche, que te cojan, zona vigilada, pintar a más de 60 m, recargar y ver la pieza, subir y bajar. Sin errores de consola. Capturas en `capturas-mapa/`. **No se ha probado en un móvil de verdad.**

## Pendiente, menor

- En Ruiz falta un trozo de calle en los datos: el coche aparece y se va a 18 m de ti.
- En unas 23 de cada 1.054 visitas simuladas el coche desaparece a la vista a menos de 60 m.
- Si escapas, subes al aire y bajas lejos, pasan 33–43 s sin patrulla ni testigos.

## Qué queda fuera

Compartir con otros y sonido. Si hay un poste entre la cámara y la pared, tapa parte de lo que se pinta.
