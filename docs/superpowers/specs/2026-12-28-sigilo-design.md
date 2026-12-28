# Colarse: vallas, vigilante y ojo de sigilo

Pedido por Ken el 28-12-2026. Rama `sigilo`, desde main. Sin push ni deploy.

## Qué se quiere y por qué

Que colarse en un sitio privado ya sea un riesgo, sin necesidad de pintar. Un mecanismo sencillo como el de Skyrim: un ojo cerrado
que se abre según quién te mira y si se ha dado cuenta.

**Sería un fracaso** que el ojo mintiera (abierto sin nadie que mire, o cerrado cuando te pillan), que no hubiera forma de salir de un
recinto, o que entrar fuera gratis: con la stamina escapar es más fácil.

## Cómo se juega

Los puntos 1 a 5 son lo que Ken aprobó en la conversación; las cifras que no se hablaron son propuestas.

1. **Trepar.** Rejas de unos 2 m. Espacio junto a una (o «Saltar» en el móvil) la trepa en 1,5 s. La reja para el cuerpo, no la vista.
2. **Agacharse.** C lo pone y lo quita; en el móvil, un botón. Se anda a 1,2 m/s y te ven a la mitad de distancia. Correr te levanta.
3. **El ojo.** Solo dentro de un recinto, al trepar o mientras alguien sospecha. Amarillo con borde oscuro.
   Cerrado: nadie te ve. A medio abrir: lo que lleva de darse cuenta quien más lleve. Abierto del todo: te han descubierto.
4. **El vigilante** hace ronda y se para a mirar. Si te ve del todo, corre a por ti. Si te coge, apareces en la calle y el recinto queda
   vigilado 45 s. Si sales, no te sigue, pero llama a la patrulla. Si te pierde, vuelve a la ronda.
5. **La gente de la calle** que te ve trepar o dentro se da cuenta igual que si pintaras, y decide lo mismo que hoy (el 19 % llama).

## Alcance

Ken ha dibujado 77 vallas. Medido con un relleno del suelo pisable:

- **68 cierran 21 recintos**, del patio de Amaniel (5.246 m², vallas 0 y 1) al mayor, junto a Duque de Liria y Conde Duque (25.010 m²).
- **Las 54, 55, 56, 71, 72 y 73 no cierran nada** (se pueden rodear): se ponen y se trepan, pero al otro lado no hay riesgo.
- **La 69** queda en el borde del mapa y solo cierra 9 m²: se pone, sin contar como recinto.
- **La 53 y la 70** quedan fuera de lo pisable: se descartan.

Propuesta: **todas las rejas y los 21 recintos desde el principio**, con el ojo y la gente. **El vigilante, primero solo en el patio de
Amaniel**, como se acordó; con la ronda probada, los demás.

## Enfoques

- **Fichero de recintos hecho a mano (elegido por Ken).** Justo donde él quiere; cada ronda hay que escribirla.
- **Vallas de OpenStreetMap.** Serviría para todo el barrio, pero depende de cómo estén dibujadas y no trae rondas.
- **Editor dentro del juego.** Excesivo. El editor temporal ha bastado para las vallas.

## Cómo encaja

- **Datos.** `source/datos/vallas.json`: las vallas tal como las dibujó Ken. Al compilar se calculan los contornos de los recintos; la
  ronda va a mano, por puntos. En su propio fichero, para no regenerar la zona.
- **Mundo.** Las vallas son una lista aparte de las paredes: chocan con cuerpos (jugador, gente, policías y vigilante) y con las búsquedas
  de camino, pero `vistaLibre` y la cámara no las cuentan.
- **Coches.** Donde una valla corta un camino, no pasan (decidido por Ken). Son la 0 y la 4, en dos caminos de servicio sin nombre: esos
  tramos salen de la red de tráfico y de la patrulla.
- **Gente y bajadas.** Dentro de un recinto no aparece gente, ni se baja desde el aire, ni se reaparece.
- **Darse cuenta.** Ya existe por transeúnte (`nota`, de 0 a 1). «Delinquir» pasa a incluir trepar y estar dentro. El vigilante usa la misma
  cuenta: el ojo es la mayor de todas, así que no puede mentir.
- **Perseguir.** `Persecucion` ya admite uno solo a pie (el policía secreta). Se añade que no salga del recinto.
- **La patrulla** no trepa: si te metes en un recinto huyendo, te busca desde fuera y se rinde como cuando te pierde de vista.
- **Dibujo.** Barrotes finos en una sola malla por tramo, siguiendo el suelo con `cota()`: así vale también con el relieve nuevo, que va
  en la rama `relieve-fiel`.

## Dificultad

Con el sprint de 3 s que había al diseñarlo (8 m/s) solo se sacaban 2,4 m a quien corre a 7,2; desde que dura 15 s, 12 m. El freno de verdad es la reja: 1,5 s trepando
son unos 10 m de ventaja perdidos. El vigilante corre tanto como tú esprintando: lo que decide es la ventaja con que te ve. Valores de partida, todos en `ajustes.ts`:

| | |
|---|---|
| Corre / ronda | 8 / 1,2 m/s (de partida, 6,5; con el sprint de 15 s de main se escapaba casi siempre) |
| Ve | 18 m, 60° a cada lado (9 m si vas agachado) |
| Tarda en darse cuenta | 1,2 s de lejos, 0,4 s a menos de 5 m |
| Se rinde | 6 s sin verte |

Se ajustan con una simulación, como la de la patrulla: si te descubre a menos de 10 m, lo normal es que te coja; a más de 20 m, que escapes.

## Qué no entra

Vida, ruido de pasos, distraer al vigilante, cámaras, perros, puertas o llaves, premio por pintar dentro.

## Comprobaciones

- Tests: ningún recinto se puede pisar sin trepar, y de todos se sale; la reja no tapa la vista; el ojo coincide siempre con quien más
  sospecha; la gente y los coches no cruzan vallas; el vigilante no sale.
- Jugado en el navegador, en escritorio y en tamaño de móvil, con teclado y con dedos.
- Fotogramas y carga, antes y después.

## A criterio de quien lo haga

El dibujo de la reja, la pose de trepar, el del ojo y el sitio exacto del botón de agacharse, sin tapar la barra de stamina.
