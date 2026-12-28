# El relieve real de Malasaña

Pedido el 27-12-2026: que las calles tengan las cuestas de verdad, en un worktree aparte (rama `relieve`, sobre `player`),
adaptando el relieve **solo donde sea seguro poder hacerlo**. Sin push ni deploy.

## Qué se hace

- **Datos.** Modelo digital del terreno del Ayuntamiento de Madrid (vuelo de 2019, 1 m, CC BY 4.0), en `relieve` del fichero de
  zona: un punto cada 10 m, en centímetros (ver «Relieve fiel»). La altura 0 es la media del barrio.
- **Una sola verdad.** Esos puntos son los vértices de caras triangulares de 10 m, y `terreno.ts` los usa tal cual. Todo el suelo (calzada, acera, bordillos,
  cebras y peatonales) se corta por esas caras, y los pies usan la misma función: coincide exactamente, sin huecos.
- **Edificios.** Las partes del Catastro de una misma referencia comparten base: el punto más alto del suelo que pisan. La
  parte que queda más de una planta por debajo baja plantas enteras. Los tejados siguen planos. Cada pared baja lo justo
  para que no asome un hueco donde la cuesta se hunde (en Malasaña, hasta 1,6 m en las más largas).
- **Fachadas.** Puertas y escaparates, a la altura de la acera en su vano; las ventanas, por plantas desde la base. Donde
  la cuesta deja sitio para otra planta entre la puerta y las ventanas, se añade una fila de ventanas.
- **Señales, farolas y semáforos**, a la altura del suelo en su punto; los postes siguen 12 cm bajo tierra para no dejar hueco en su lado bajo.
- **Coches**, inclinados con la cuesta; 14 cm bajo la acera en la calzada y a ras en las calles peatonales (`hondoEn`).
- **Pósters.** `y` sigue siendo la altura sobre la acera, así que los guardados valen sin convertir nada.
- **Cámara, sol, sombras y zoom aéreo**, respecto al suelo de donde se está.

## Qué no se hace (no hay datos o no es seguro)

- Escaleras, muros de contención, rampas y sótanos: con caras de 10 m no caben.
- El muñeco no inclina los pies ni cambia de velocidad en las cuestas.

## Enfoques descartados

- Mover los vértices en el shader: los toques, las sombras y los contornos usan la geometría sin mover.
- Subir cada manzana en bloque: deja escalones en las calles, que es justo lo que se quiere ver.

## Compatibilidad

Sin `relieve` en el fichero (el que puede quedar en la caché) todo sale plano, bit a bit como antes. El JS anterior ignora el campo.

Los ficheros con un punto cada 20 m (los de antes del 28-12) también valen: `terreno.ts` los suaviza con la B-spline de siempre.

## Relieve fiel (28-12-2026)

Ken: «el relieve de la ciudad no está del todo acentuado, y a veces no se reproduce correctamente». Medido cada 5 m a lo largo de
las 421 calles, contra el modelo de 1 m (sin contar la diferencia media de 32 cm entre las dos fuentes):

| | Antes | Ahora |
|---|---|---|
| Error de altura (medio cuadrático / p95 / máximo) | 0,52 / 1,00 / 4,0 m | 0,12 / 0,23 / 1,9 m |
| Pendiente conservada | 80 % | 95 % |
| Dos de Mayo (fuente: 12,3 %) | 5,9 % | 9,5 % |
| Colón (fuente: 7,9 %) | 2,7 % | 7,4 % |

De dónde venía el error: la fuente (el IGN en metros enteros, también en sus otros servicios de 5 m), 0,43 m; el suavizado de 20 m que
hacía falta para tapar esos escalones, 0,40 m; los puntos cada 20 m, la B-spline y las caras, juntos, 0,08 m.

Cómo se hace ahora:

- **Descarga** (`datos/lib/mdt.ts`, `npm run datos:descargar -- --solo-terreno`). El WMS municipal da cada ventana de 200 m en 254 grises, de su
  punto más bajo al más alto, y las alturas exactas punto a punto. Con seis alturas por ventana se ajusta la escala: 2–6 cm de error.
- **Ajuste** (`datos/lib/relieve.ts`). Los vértices de las caras salen por mínimos cuadrados de las celdas de calle. No se toma la altura en el
  vértice porque casi todos caen bajo un edificio, donde la fuente solo une con triángulos lo que hay alrededor.
- **Fallos de la fuente.** Los hoyos cerrados y pequeños (bocas de metro) se rellenan: el de Fuencarral hundía 1,5 m la acera.
- **Peso.** Alturas de 5 en 5 cm, y de 20 en 20 donde no se puede andar: el fichero sigue por debajo de 310 KB con gzip.

`REALCE`, en `terreno.ts`, es la exageración vertical: 1, el relieve real. Lo decide Ken. Cambiarlo es tocar esa línea y recompilar, pero
cuanto más alto, más puertas quedan con un escalón de más de 30 cm (de 26.172): 36 con 1, 572 con 1,5 y 2.556 con 2.

Fuentes descartadas: el MDT de 2 m del IGN (su descarga pide un reCAPTCHA) y el mismo MDT de 5 m por la API de coberturas (son decimales, pero
del mismo dato redondeado a metros).
