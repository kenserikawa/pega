# Tamaños de pósters y pegatinas

Decidido con Ken el 29-12-2026. Programado en la rama `tamanos`, desde `main` (ec022d1).

**Qué:** al pegar se elige entre pequeño, mediano y grande (T en el teclado, «Tamaño» en el móvil). Es solo estético: no cambia lo que se tarda ni lo que hace la policía.

| | Pequeño | Mediano (el de siempre) | Grande |
|---|---|---|---|
| Póster | 30 cm | 60 cm | 1,20 m |
| Pegatina | 6 cm | 10 cm | 16 cm |

**Opciones que se miraron**

1. Un campo más en cada marca, elegido antes de pegar. **Es la elegida:** las mismas 2 filas escritas por marca y la misma imagen para todos los tamaños.
2. Cambiarlo después de pegado: serían 5 o 6 filas por cambio (estimado leyendo el código, sin medir). Para eso se quita y se vuelve a pegar.
3. Una imagen por tamaño: descartada. Cada una sería otra firma, de hasta 40 KB, y gastaría el límite de 5 al día.

**Cómo**

- `tam: 'p' | 'g'` en `Poster`, `Pegatina` y sus marcas. Sin campo es mediano, así que vale todo lo ya pegado. Las medidas están en `calle/tamano.ts`.
- Los solapes (qué tapa a qué y el tope de 10 pósters) cuentan lo que mide cada uno, igual en el navegador y en el servidor.
- El póster pequeño se queda entre las alturas del mediano (el centro, de 0,8 a 2,2 m). Con más margen, una pestaña con la versión anterior daría por roto todo lo guardado en el navegador.
- `VERSION` del protocolo pasa a 2: un servidor de la 1 quitaría el tamaño sin decir nada. Hay que desplegar el servidor y publicar la web seguidos; entre medias, el online no conecta.

**Límites conocidos:** en el online la imagen es de 256 px, y el póster grande se ve algo más blando de cerca.
