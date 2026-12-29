# Viajar en metro

Diseño aprobado por Ken el 29-12-2026.

**Qué es.** Junto a una boca de metro, T abre el mapa; se elige otra estación y se aparece en su entrada. Solo si no te persigue nadie. Sirve para cruzar el barrio sin andarlo.

## Lo decidido
- Diez estaciones: Argüelles, Ventura Rodríguez, Plaza de España, Noviciado, Callao, Gran Vía, Tribunal, San Bernardo, Bilbao y Santo Domingo.
- San Bernardo, Bilbao y Santo Domingo tienen la boca real fuera del límite del mapa: se ponen en la acera más cercana de dentro.
- Cada estación es un destino, aunque tenga varias bocas.
- En escritorio, tecla T; en móvil, un botón. En el mapa se toca la estación o se elige con flechas e Intro. La propia sale como «Estás aquí».
- Gratis e inmediato, con fundido. Se conservan las latas. La bici se queda en la boca de salida.
- Con la patrulla de camino o persiguiéndote, o con un vigilante detrás, no se viaja y se dice por qué. Si empieza con el mapa abierto, se cancela.

## Propuesto al escribirlo (falta que Ken lo vea)
- La stamina y la cojera siguen como estaban: viajar no cura.
- El rombo sale también en el minimapa y en el mapa normal, para saber dónde hay bocas; solo se viaja abriendo el mapa desde una.
- La boca sin nombre de OSM en (−73, 77) cuenta como Noviciado: es la estación más cercana. Sin confirmar.
- Se aparece siempre en la misma boca de cada estación, a entre 1,2 y 2,5 m de ella y de espaldas.

## Fuera
La forma nueva de las bocas y Noviciado por dentro: otra tarea, que leerá la lista de `metro.ts`. Tampoco hay animación de tren, ni precio, ni espera.

## Cómo
- **Elegido:** el mapa ampliado con botones encima. Reutiliza el mapa y enseña a dónde vas.
- **Descartado:** una lista aparte (no enseña dónde está cada una) y ampliar el mapa (mucho dato nuevo por tres bocas).
- Lo nuevo va en ficheros propios. En `VistaCalle.tsx`, pocas líneas: la rama `cuaderno-online` lo está cambiando.
