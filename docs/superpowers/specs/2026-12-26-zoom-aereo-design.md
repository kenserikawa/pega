# Más zoom en la vista aérea, hacia donde apuntas — diseño corto

Pedido por el usuario el 26-12-2026 («deberíamos poder hacer un poco más de zoom en el mapa desde arriba»). Eligió que el zoom vaya hacia donde se apunta.

## Intención

Desde el aire hoy solo se puede acercar al doble que la vista inicial y siempre hacia el centro del barrio. Como la vista inicial depende de la forma de la pantalla, en un móvil en vertical la cámara empieza a 2,5 km y no baja de 1,3 km: el zoom casi no se nota. El usuario quiere poder acercarse de verdad y a cualquier parte de Malasaña.

## Objetivos

- Acercarse hasta unos **150 m** de distancia de la cámara al punto mirado, igual en móvil que en ordenador. Alejarse, como hoy, hasta 1,6 veces la vista inicial.
- La rueda y el pellizco acercan **hacia el punto del suelo bajo el ratón o entre los dos dedos**: ese punto se queda quieto en pantalla mientras el resto se acerca o se aleja.
- Al alejarse, la vista **se recentra sola**: cuanto más lejos, menos puede apartarse el centro de la vista del centro del barrio; desde la vista inicial hacia fuera vuelve a estar centrada. Acercado del todo, se llega a cualquier punto del barrio, nunca fuera de su caja.
- Arrastrar con un dedo sigue girando, ahora alrededor del punto que se está mirando.

## Decisiones mías (a confirmar)

- **«Bajar a la calle» con la vista acercada** baja al cruce más cercano al punto que se está mirando, no al de siempre (el anterior o el central). Con la vista centrada se comporta como hoy.
- **«Vista aérea» desde la calle con la vista acercada** sube encima de donde estás, no al último encuadre aéreo. Con la vista sin acercar, sube a la vista de todo el barrio, como hoy.

## No objetivos

- Desplazar la vista arrastrando (solo se mueve con el zoom). Si hace falta, más adelante.
- Dibujar ventanas u objetos desde el aire: a 150 m los edificios con contorno y sombreado se leen bien (prueba del 26-12).
- Zoom con teclado.

## Antiobjetivos

- Que la vista se pierda fuera del barrio o quede mirando a la nada.
- Saltos bruscos al cambiar de zoom o al girar.
- Empeorar la carga o el giro desde el aire.

## Enfoques

1. **Zoom hacia el punto con recentrado al alejarse (elegido).** Se llega a cualquier sitio solo con la rueda o los dedos, y alejarse siempre devuelve a la vista de todo el barrio.
2. Solo bajar el límite, siempre hacia el centro. Un cambio de una línea, pero las calles del borde quedan fuera. Descartado por el usuario.
3. Zoom hacia el punto más arrastrar para desplazar. Más control, pero cambia el gesto de girar que ya existe. Fuera por ahora.

## Cómo (decidido)

- Estado aéreo: `{ giro, zoom, centro }`, con `centro` el punto del suelo que se mira (empieza en el centro de la caja del barrio). La cámara se coloca como hoy, pero alrededor de `centro`.
- Zoom mínimo = 150 m / distancia de la vista inicial (según la pantalla). Máximo 1,6.
- Al acercar con factor k hacia el punto P del suelo (rayo del puntero contra el plano y = 0): `centro' = P + (centro − P)·k`. Sin punto (rayo al cielo), hacia `centro`.
- Recentrado: `centro` se limita a la caja del barrio encogida por `s = (1 − zoom) / (1 − zoomMínimo)` entre 0 y 1, alrededor del centro de la caja.
- Las cuentas van en funciones puras con tests en Node; `controles.ts` y `escena.ts` solo las usan.

## A criterio de quien lo construya

- Dónde viven las funciones puras y sus nombres.
- El texto del README.
