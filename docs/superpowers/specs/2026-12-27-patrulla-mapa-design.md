# Graffiti, gente y patrulla en todo el mapa

Aprobado por Ken el 27-12-2026. Amplía `2026-12-27-poc-patrulla-design.md`; lo que no se dice aquí sigue igual.

## Qué y por qué

Pintar, los transeúntes y la patrulla dejan de estar atados a San Bernardo con Luna (30 m, 70 m y 240 m de calle) y funcionan en todo el barrio [usuario]. Además, solo se dibuja o se carga lo que hace falta, para que ampliarlo no cueste fluidez ni memoria [usuario].

## Qué cambia

- **Pintar:** en cualquier pared a mano donde quepan los 2 × 1,5 m. Desaparecen los motivos «Solo se pinta en San Bernardo con Luna» y «Por aquí no pasa la patrulla».
- **Coche:** al salir el aviso se calcula una ruta por las calles reales hasta lo más cerca posible de ti. Entra en las peatonales, más despacio. Si la calle es demasiado estrecha para el coche, para lo más cerca posible y los policías siguen a pie. Como hasta ahora, a los 4 s está parado y salen los dos.
- **Gente:** acompaña al jugador por todo el mapa, con la regla actual (de 2 a 9 según el ancho de la calle).
- **Si te pillan:** 45 s sin pintar a 60 m a la redonda de donde te cogieron. Más allá se puede, y allí la patrulla y los testigos actúan como siempre.
- **Graffitis guardados:** mismo formato y misma clave.
- **Dificultad:** mismos valores en `ajustes.ts`. Se repite la simulación de huidas en calles anchas, estrechas y peatonales; si alguna se desvía mucho, se le cuenta a Ken antes de tocarla.

A criterio de quien construye: 5 m/s en peatonales (8 en las demás); no se respetan los sentidos únicos (es una patrulla); de un callejón sin salida, el coche se va marcha atrás.

## Solo lo que se ve

- **Gente y policías:** no se dibuja a quien está fuera de la pantalla o tapado por un edificio. Siguen andando y viendo. Con margen, para que nadie aparezca de golpe ni pierda su sombra.
- **Graffitis:** se preparan los que están a menos de 150 m, de uno en uno y del más cercano al más lejano, y se sueltan los lejanos (con margen, para no cargar y soltar en el borde).
- **Edificios y objetos:** como están. El descarte perfecto ahorraría como mucho un 5–30 %, sin contar lo que cuesta calcularlo.

## Qué se midió (27-12, gráfica del equipo, sin móvil de verdad)

Dibujar solo a la gente visible: 10–29 % menos por fotograma con 9 personas. Con 300 graffitis repartidos, cargar solo los cercanos: unos 400 MB menos, y prepararlos baja de 1,8 a 0,2 s.

## Alternativas descartadas

- Una ruta fija por cruce: solo hay 13 y quedarían muchas calles fuera.
- Un coche siempre dando vueltas: gasta más y casi nunca se vería.

## Fuera

Compartir con otros, sonido, afinar la dificultad, publicar. Push y despliegue, solo con permiso expreso de Ken.

## Cómo se comprueba

Tests de las reglas en puntos repartidos por el barrio, incluidas peatonales y calles estrechas; la simulación de huidas; y en Chrome, a 1280 × 800 y a 390 × 844 táctil: pintar lejos de San Bernardo, que llegue la patrulla, que te pillen, pintar a más de 60 m, recargar y ver la pieza. La esquina de siempre sigue funcionando.
