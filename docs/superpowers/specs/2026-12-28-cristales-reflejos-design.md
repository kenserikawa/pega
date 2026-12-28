# Cristales oscuros y reflejos en los escaparates

**Para qué:** que las ventanas de la ciudad no sean solo un marco de tinta sobre la pared blanca, sino un cristal oscuro, apenas reflectante; y que en los escaparates de la planta baja se vea al menos la silueta de quien pasa, sin que el juego vaya más lento.

**Objetivos:** cristal oscuro en ventanas y escaparates; silueta reflejada de quien esté cerca. **No objetivos:** reflejar la ciudad, los coches o los objetos; cristales vistos desde el aire. **Anti-objetivo:** que cueste un render más de la escena (ya se dibuja tres veces por fotograma: sombras, color y normales).

## Enfoques

1. **Reflejo de verdad** (Reflector de three.js por plano de escaparate): un render de la escena por cada plano. Descartado: demasiado caro en el móvil.
2. **Solo la gente, espejada** (elegido): cada persona cercana se dibuja otra vez, simétrica respecto a la fachada que tiene al lado, en un tono claro translúcido. El sombreador corta la mirada con el plano de la fachada, descarta lo que cae fuera de sus escaparates y escribe la profundidad del cristal, así que lo que haya delante lo tapa. Cuesta un dibujo más por malla de cada persona cercana.
3. **Solo el jugador**, con el mismo método: más barato, pero Ken eligió reflejar a todos (tú, transeúntes y policías), por ver venir a la patrulla en el cristal.

## Decisiones

- Quién se refleja: a 10 m o menos del jugador (se apaga en los 2 últimos) y con una fachada con escaparates a 6 m o menos delante (Ken: «a unos 10 m»; el resto, de Claude). Valores en `REFLEJO` de `source/src/calle/reflejos.ts`.
- Silueta del color `SOMBRA` al 40 %, de un solo tono: stencil para pintar cada píxel una vez (el destino de color de `Contornos` lleva stencil).
- Las puertas no llevan cristal; sí las ventanas y los escaparates (decisión de Claude).
- El cristal va 1,5 cm por fuera de la pared (los trazos, a 3 cm, encima) y en la capa de los trazos: no entra en la pasada de normales ni se ve desde el aire. Solo guarda las esquinas; la normal sale de las derivadas en el sombreador.
