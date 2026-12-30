# Online barato: pintar sin parar gastando lo mínimo

Estado: aprobado por Ken el 30-12-2026, opción 1. Los cambios de detalle están al principio del plan. Base: `main` e9ba9c2, con las crews dentro.

## Para qué

Que la gente pinte sin parar, junta y en la misma calle, y que el servidor haga solo lo imprescindible. Si algo ahorra pero se ve peor, llega más tarde o corta a alguien mientras pinta, no vale.

**Límites de Ken:** plan gratuito, 0 €; no se pierde nada pintado; se mantienen la validación, el orden, los topes contra abusos y el borrado; se sigue viendo pintar en directo y la policía online va igual de fluida.

**Fuera de esto:** cambiar de proveedor, el plan de pago, Supabase y lo que falta para abrir al público (denuncias y textos legales).

## Cómo está hoy

Por persona y hora. Lo de pintar supone un trazo cada 5 s; las filas por trazo están medidas en local en la fase 2, antes de las crews.

| | Mensajes | Filas escritas |
|---|---|---|
| Andar con alguien a menos de 300 m | 1.800 | casi 0 |
| Huir con alguien al lado | 7.200 | casi 0 |
| Pintar quieto | 720 | unas 1.500 |

- Cada trazo escribe dos filas: la marca y el contador de su autor.
- El tope de 300 trazos por hora se agota en 25 minutos a ese ritmo.
- Lo que manda el servidor a los navegadores no cuenta para el cupo: solo lo que recibe.

## Enfoques

1. **Repartir al momento y guardar en grupo (recomendado).** El trazo sale para todos como hoy, y la base recibe muchos en una sola fila. No cambia nada de lo que se ve. A cambio, hay una ventana de hasta 30 s en la que lo pintado está en la memoria del servidor y en el navegador de su autor, pero no en la base.
2. **Que el navegador junte los trazos y los mande cada 10 s.** Es más simple y ahorra también mensajes, pero los demás ven pintar a saltos. Se queda solo como último recurso al final del cupo.
3. **Mandar la pieza al terminarla.** Es lo más barato, pero nadie ve pintar a nadie. Descartado.

## Parte 1: guardar en grupo

Es la que más ahorra.

- El servidor valida el trazo, lo aplica en memoria, lo reparte y contesta `hecho`, igual que hoy. Lo apunta como **por guardar**.
- Se guarda todo lo que haya por guardar, en una sola transacción, cuando pasa lo primero de esto:
  - 30 s desde el trazo más antiguo sin guardar;
  - 100 trazos o 256 KB;
  - llega algo que se guarda siempre al momento: póster, pegatina, borrado, firma que termina una pieza, o cualquier cambio en las calles de las crews;
  - se va el último jugador.
- Cada guardado es **una fila por cuadro** con todos sus trazos, cada uno con su `n`, autor y fecha. Las filas de hoy se siguen leyendo.
- Al rehacer un cuadro se borran las filas de grupo que ya están dentro de él, menos la última, que dice por qué `n` va. Así borrar algo propio lo quita de verdad de la base.
- Mensaje nuevo del servidor, `guardado`, con la `n` hasta la que está todo en la base. El navegador **conserva cada trazo suyo hasta recibirlo**, aunque ya tenga el `hecho`, y mientras tanto no lo cuenta como pendiente a la vista.

**Si algo falla:**

- *El objeto se quiere dormir:* un temporizador pendiente lo impide, así que guarda antes.
- *Se cae o se despliega otra versión:* se cortan las conexiones. Al volver, cada navegador reenvía lo suyo sin guardar. El servidor reconoce por el `id` lo que ya tenía y no lo repite. A quien vaya por delante de la base se le manda el cuadro entero, como ya pasa hoy.
- *Falla la escritura:* se tira lo que hay en memoria, no se manda `guardado` y se cortan las conexiones para que reenvíen.
- *Se cae y además el autor no vuelve nunca:* se pierden sus últimos 30 s como mucho. Es el único caso, y pide las dos cosas a la vez.

**Por comprobar al programarlo:** que un trazo reenviado no resucite si entre medias se borró o se tapó.

## Parte 2: pintar sin freno

- El tope de trazos sube de 300 a **1.500 por hora**: 25 por minuto durante una hora seguida. Siguen los 60 mensajes cada 10 s y los 300 trazos por pieza.
- Su contador se lleva en memoria y en la ficha de la conexión, que sobrevive a dormirse sin escribir en la base. Se escribe una vez, al irse, para que reconectar no estrene cupo.
- Pósters, pegatinas, firmas y piezas terminadas siguen como hoy: son pocos.

## Parte 3: juntar lo que espera

Hoy los trazos salen de uno en uno, esperando respuesta. Si mientras tanto se acumulan (red lenta, reconexión, volver tras un corte), salen **todos en un mensaje**, 50 o 64 KB como mucho, y vuelven en una respuesta. Con buena red no cambia nada: cada trazo sale al momento.

Las comprobaciones se hacen trazo a trazo. Si uno no vale, los demás entran igual. El límite de prisa cuenta también los trazos que van dentro.

## Parte 4: moverse más barato

| Persona más cercana | Hoy | Nuevo |
|---|---|---|
| A 60 m o menos | 2 s | 2 s |
| De 60 a 300 m | 2 s | 4 s |
| A más de 300 m | 10 s | 10 s |
| Huyendo con alguien a 50 m | 0,5 s | 0,5 s |

- A más de 60 m, el ritmo de 4 s solo se nota en que se ve a la persona 2 s más por detrás. El recorrido es igual de suave, porque viaja entero.
- Se pasa a 4 s a los 80 m y se vuelve a 2 s a los 60, para no ir cambiando.
- Mirar además si hay edificios en medio ahorraría más, pero obliga al servidor a calcular con cada mensaje. Se deja para después, si las medidas lo piden.

## Parte 5: al acercarse al cupo

| Mensajes del día | Qué pasa |
|---|---|
| Hasta 50.000 | Todo normal |
| 50.000 | Quien tiene a la gente a más de 60 m manda cada 10 s; huir pasa a 2 s, como hoy |
| 65.000 | De cerca, cada 4 s |
| 80.000 | Se dejan de ver los muñecos, como hoy |
| 90.000 | Los trazos salen juntos cada 10 s |

Pintar no se corta antes del límite de Cloudflare. Si se llega, lo pintado se queda en el navegador y sale solo al día siguiente. La parada al 80 % de filas escritas se mantiene, pero no debería alcanzarse.

## Qué se espera

Cálculo, por confirmar con las medidas:

| | Hoy | Después |
|---|---|---|
| Filas por hora de una persona pintando | unas 1.500 | unas 150 |
| Filas por hora de cinco en el mismo cuadro | unas 7.500 | unas 200 |
| Mensajes por hora andando a 60–300 m | 1.800 | 900 |
| Mensajes por hora andando juntos | 1.800 | 1.800 |

El límite pasa de las filas (unas 53 horas de pintura al día entre todos) a los mensajes (unas 110, menos lo que se gaste andando). Andar juntos no baja: hacerlo se notaría.

## Etapas

1. Partes 1 y 2, juntas: cambian lo mismo y son las que más ahorran.
2. Partes 3 y 5: juntan trazos con el mismo mensaje.
3. Parte 4, sola: se ve, y hay que mirarla en pantalla.

`VERSION` sube una sola vez, y las tres se publican juntas: primero el servidor y después la web. Quien tenga la web antigua abierta tendrá que recargar.

## Cómo se comprueba

- **Antes de tocar nada**, medir `main` en local: mensajes y filas por hora pintando, andando y huyendo. `muchos.mjs` aprende a pintar. La misma medida, después de cada etapa.
- **Tests del servidor:** cada motivo para guardar; caída con trazos sin guardar y reenvío sin repetir; escritura que falla; borrar y tapar algo sin guardar; dormir y despertar; leer una base de antes; calles de las crews iguales que hoy.
- **Tests del navegador:** no suelta un trazo sin `guardado`, tampoco al recargar la página; reenvía juntos los que faltan.
- **En pantalla:** dos navegadores pintando y andando a 30, 100 y 200 m, y una persecución. En las mismas condiciones que `main`.
- El descuento 20:1 no se da por hecho.

## A cargo de quien lo programe

Nombres, formato exacto de la fila de grupo, cómo se reparte el código entre ficheros y los números de 30 s, 100 trazos y 256 KB, si las medidas aconsejan otros.
