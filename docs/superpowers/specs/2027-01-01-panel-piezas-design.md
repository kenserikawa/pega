# Ver las piezas en el panel

**Para qué:** que quien modera decida mirando el graffiti, como ya hace con las pegatinas. Aprobado por Ken el 01-01-2027.

**Qué cambia**
- En la ficha de cada cuenta y en «Lo último pintado» sale la imagen de todo: graffitis, pósters y pegatinas.
- Al tocarla se ve en grande, con «Quitar» y «Vetar al autor», que preguntan antes.
- De un graffiti se ve solo lo de ese autor: lo mismo que se borra al quitarlo. Quitarlo no impide volver a pintarlo.

**Cómo**
- El navegador pinta los trazos con `calle/pintarTrazo.ts`, el mismo código del juego, sacado de `piezas.ts` para no arrastrar Three.js.
- `/moderacion?autor=` lleva ya los trazos (los leía para contarlos). Los de «Calle» se piden aparte, de una vez: `/moderacion?ver=…&firmas=…`.
- Tope de 2 millones de letras y 12 cuadros por respuesta. Lo que no cabe o no está entero va a `null`, y se pide al tocarlo.
- No se escribe nada ni cambia el protocolo del juego. Lo pedido se recuerda mientras la página esté abierta.

**Descartado:** guardar una foto al pintar (escrituras, y no vale para lo ya pintado) y dibujar en el servidor (se paga el cálculo).
