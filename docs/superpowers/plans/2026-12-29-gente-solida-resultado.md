# Gente sólida y latas contra testigos: resultado

Rama `mochila`, 29-12-2026. Diseño: `docs/superpowers/specs/2026-12-29-gente-solida-design.md`. Las reglas están en el README y los valores, en `topar`, `gente.llamar` y `latas` de `ajustes.ts`.

## Comprobado

- Suite: 1089 pruebas. «Se monta en tareas cortas» (`cuerpo.test.ts`) mide tiempos y falla a veces con la máquina cargada; suelta, pasa.
- Jugado con script: andando no se atraviesa (0,47 m de mínimo); corriendo, confuso y luego como si nada; lata a quien llama, se le corta la llamada; segunda lata, inconsciente y se levanta; en bici a más de 7 m/s, atropello; otro que lo ve se para; lata a quien ya no está, «Has fallado»; con «reducir movimiento», sin física.
- Dos cuerpos cayendo a la vez: unos 0,4–0,7 ms por fotograma en el portátil.
- `estrato-VistaCalle.js` con gzip: 169.168 → 172.665 B (+3,5 KB). Ningún programa gráfico nuevo jugando.

- Policía (pedido por Ken después): corriendo contra uno aturdido, 0,50 m de mínimo; en bici cae, está 14 s fuera y vuelve a por ti; vigilantes y motos paran, comprobado solo con pruebas.

## Arreglado de paso

Un fotograma de 0 ms dejaba con velocidad no válida (`NaN`) a la gente que hubiera, y su figura ya no se volvía a ver. Venía de antes. Y si se acababa la persecución con un policía aturdido, volvía al coche andando con la postura de mareado: ahora espera a que se le pase.

## Límites

- Los coches no atropellan a la gente ni a la policía.
- Tumbar policías en bici puede hacer la huida más fácil: falta jugarlo.
- Por encima de quien está en el suelo se pasa.
- Sin probar en móvil ni en Safari, y sin ajustar la dificultad jugando.
