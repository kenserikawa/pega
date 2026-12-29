# Velocímetro de BiciMAD y pizza del reparto

Aprobado por Ken el 29-12-2026. Rama `bici-pizza`, desde `main` (`8a20822`).

## Qué pasa

- **Velocímetro**: montado en una BiciMAD, la interfaz enseña la velocidad como la pantallita de la bici de verdad: carcasa negra redondeada, dígitos verdes de siete segmentos y «km/h». Es la velocidad real del juego (28 km/h pedaleando, 38 esprintando). En escritorio va bajo la stamina; en móvil, encima. En la de reparto y a pie no sale.
- **Pizza**: si un coche te tira yendo en la de reparto, de la mochila sale una caja de cartón sin marca. Vuela hacia donde va el golpe, se abre al caer y suelta 3 o 4 trozos, uno o dos mordidos, que rebotan y se quedan en el suelo hasta que te alejas o hay otro atropello.

## Fuera

Que pase al detenerte la policía o al chocar con gente. Coger la pizza, pisarla o chocar con ella. Dependencias, texturas y audio nuevos. Cambiar lo guardado.

## Enfoques

1. **Elegido**: el velocímetro, en la interfaz, y la pizza, con una física sencilla propia, como la de las latas que se caen.
2. El velocímetro en 3D sobre el manillar: desde la cámara no se lee.
3. Un motor de física para la pizza: pesa demasiado para un adorno.

## A decidir al construirlo

Tamaños, colores y velocidades. Con «reducir movimiento», la caja y los trozos aparecen ya en el suelo.
