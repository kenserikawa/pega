# Opiniones sobre el graffiti

**Para qué:** que la obra tenga público. Quien te ve pintar y no llama a la policía se acerca, opina con una frase y un gesto, y sigue su camino. No avisa a nadie ni cambia la dificultad. Diseño aprobado por Ken el 28-12-2026.

**No objetivos:** juzgar el dibujo de verdad (la opinión sale al azar, a partes iguales); opinar de los pósters.

## Decisiones

- De Ken: 10 frases buenas, 10 normales y 10 malas; bien, aplaude; normal, gira la muñeca de lado a lado, con desinterés; mal, escupe al suelo o a la pared, cerca del graffiti. La frase va al aire, en 2D y sin bocadillo, unos 3 s, mientras dura el gesto.
- Aprobado por Ken a propuesta de Claude: se ponen a los lados, a 1,5–2,5 m de la pared si cabe, y como mucho tres; opinan al salir de «Pintar», o a los 12 s; con la patrulla en marcha lo dejan; quien pasa junto a un graffiti ya hecho se para 1 de cada 4 veces; el escupitajo se borra a los 20 s y no toca la obra guardada.
- De Claude: opinan por turnos, para que las frases no se pisen; van solo por la acera y, si no hay camino, pasan de largo.
- De Ken, al ver el avance: sin contorno, con la tipografía de la interfaz y sin azul ni blanco, para que contraste con el fondo. Después: un solo color neutro para todas (casi negro), mayúscula solo al principio y un fundido suave al entrar y al salir.

## Enfoques para la frase

1. **Dentro de la escena**, como los signos «!» y «…»: junto a una pared se cortaría con ella, y los contornos de lo de detrás se dibujarían encima.
2. **HTML encima**: nítida, pero obliga a mover elementos en cada fotograma desde fuera de la escena.
3. **Última pasada en 2D** (elegido): la frase se dibuja en píxeles de pantalla sobre la imagen terminada, siguiendo a la cabeza y sin salirse por los lados; si quien habla está a 9 m o menos pero fuera de la pantalla (al salir de «Pintar» la cámara está muy cerca de la pared), sale en ese borde con una flecha. Si a la persona la tapa un edificio, no se dibuja.
