# Edificios con carácter y calle con vida

28 de diciembre de 2026. Rama `edificios` (carpeta `../urban-sticker-edificios`), desde `main` b2d80ff, que es lo publicado.

## Qué se quiere y por qué

Ken: «mejorar los edificios sin perder calidad en la experiencia ni el rendimiento actual» y «darle algo más de vida a las calles».

Hoy cada edificio es una caja blanca con tejado plano. Todas las ventanas son iguales y cada vano de 3,2 m lleva al azar una puerta o un escaparate, así que hay puertas por todas partes y no se distingue dónde acaba una casa y empieza la siguiente. En la calle solo hay señales, farolas y semáforos.

Se quiere que cada casa se lea como una casa distinta y que en la calle haya lo que hay en Malasaña: árboles, bancos, comercios con toldo, terrazas, balcones con cosas y palomas.

La gente, los coches, las latas, el sonido y la patrulla los lleva otra sesión (rama `autor`). Aquí no se tocan.

## Decidido por Ken

1. **Fachadas: recomponer solo con tinta.** Sin volumen nuevo en las paredes. Muros y tejados no cambian.
2. **En la calle, las cuatro cosas:** árboles y mobiliario, comercios y terrazas, palomas, y balcones con vida.
3. **Datos reales de OpenStreetMap** para lo que va en el suelo y para los locales, en un fichero aparte que baja después de verse el barrio.

## Metas

- Una casa (parcela del Catastro) tiene un portal, su tipo de hueco y su cornisa, iguales en todas sus fachadas y distintos de los de la casa de al lado.
- Árboles, bancos, papeleras, bocas de metro, paradas de autobús, aparcabicis y fuentes están donde dice OpenStreetMap.
- Los locales que hay en OpenStreetMap llevan toldo y banderola; los que tienen terraza, mesas y sillas.
- Algunos balcones llevan macetas, ropa tendida, toldo o aparato de aire.
- Hay palomas que picotean y echan a volar al acercarse.
- La primera carga no se alarga y la calle no pierde fluidez.

## Fuera de alcance

- Gente, coches, latas, sonido y patrulla (rama `autor`).
- Objetos en la vista aérea: es otro encargo escrito y sin unir. Lo nuevo se dibuja solo a pie de calle, como las señales y las farolas.
- Nombres de los locales. Las banderolas llevan un pictograma por tipo de local, sin texto.
- Volumen en las fachadas (balcones o cornisas que sobresalen).
- Pegar pegatinas en lo nuevo.

## Lo que haría de esto un fracaso

- Menos fotogramas por segundo, o más tiempo hasta ver el barrio.
- Una calle sucia: tanta línea que se pierde la tinta limpia de hoy.
- Colores fuera de `paleta.ts`, o amarillo, que está reservado para lo que informa del juego.
- Que lo guardado deje de leerse (`estrato.v2:<ruta>:pegado|graffiti|patrulla`) o que un póster ya pegado quede tapado sin remedio.
- Un objeto inventado en el suelo.

## Restricciones

- Sin dependencias nuevas y sin ficheros de imagen. Lo que lleve dibujo sale de un lienzo, como las caras de las señales.
- La geometría de edificios (muros y tejados) y de objetos sigue igual, bit a bit, que la referencia de `source/src/test/referencia/`.
- Los trazos de fachada cambian a propósito. Las pruebas que fijan el dibujo de hoy se reescriben para el nuevo: «trazos idénticos a la referencia» de `rapida.test.ts`, las de `trazos.test.ts` (cuentas de segmentos, medidas de ventanas y escaparates) y «fachadas en cuesta» de `terreno.test.ts`. La referencia de trazos no tiene cristales ni cuestas, así que el presupuesto se fija con dos constantes medidas en b2d80ff (ver «Presupuesto»).
- Tests verdes antes y después, y `assets/` recompilado.
- Sin push ni deploy. Un commit por asunto, en español y en minúscula.
- En `escena.ts` solo se toca el constructor, el montaje (`unTrabajoDeFondo`, `pasoDeCalentar`, `listoEn`), `actualizarVisibles`, una línea en `fotograma` y una en `destruir`. Acordado con la sesión de `autor`, que trabaja en el resto del fichero. `camara.ts` no se toca.
- Los valores nuevos van en `ajustes.ts`, en un bloque `vida` aparte al final.
- La máquina de desarrollo no tiene tarjeta gráfica y va cargada con otras sesiones: los fotogramas por segundo medidos aquí son ruidosos. Se comparan sobre todo cuentas exactas: dibujos por fotograma, triángulos, trazos y bytes.

## Caminos considerados

**Fachadas.**
- *Recomponer con tinta* (elegido): se redibujan puertas, ventanas y balcones con el mismo número de trazos que hoy. Mismo coste, cambio grande.
- *Tinta y volumen*: balcones y cornisas que sobresalen. Más rico, pero más triángulos en tres pasadas por fotograma y nuevos choques con pósters y cámara.
- *Solo añadir encima*: cornisa y toldos sin tocar las ventanas. No arregla lo que más se nota: una puerta en cada vano y todas las casas iguales.

**De dónde sale lo de la calle.**
- *OpenStreetMap* (elegido): ya es una fuente del proyecto y mantiene la regla de «no hay objetos inventados».
- *Colocado por código*: cero bytes, pero inventado.
- *Mezcla*: descartada por Ken.

**Dónde va ese dato.**
- *Fichero aparte tras el primer fotograma* (elegido): la portada carga lo mismo que hoy.
- *Dentro de `malasana.json`*: más simple, pero suma peso a lo que se espera para ver el barrio.

**Cómo se dibuja lo nuevo.**
- *Una malla por trozo de 200 m con color por vértice* (elegido): un dibujo por trozo y pasada (los objetos de hoy gastan hasta cuatro).
- *Una malla instanciada por tipo de objeto*: más dibujos por fotograma, uno por tipo.
- *Fundirlo en la malla de señales y farolas*: cero dibujos más, pero rompe su prueba bit a bit y los tramos donde la rama `online` pega pegatinas.

## Diseño

### 1. Fachadas (`trazos.ts` y un fichero nuevo, `casas.ts`)

**La casa.** Es la parcela: el id del edificio sin `_partN` (1.848 parcelas, 1.783 con fachada a la calle, 33 m de fachada de mediana). De la parcela sale una semilla y de ella un estilo, igual en todas sus fachadas:

- ancho de vano: 2,8, 3,2 o 3,7 m (la media sigue en 3,2);
- tipo de hueco de las plantas altas (abajo);
- planta baja comercial o de viviendas;
- cornisa de una o de dos líneas.

`casas.ts` da, para cada fachada, sus vanos: dónde está cada uno y qué es (portal, escaparate, persiana, ventana con reja). Lo usan los trazos y también el guion del fichero de vida, para que los locales caigan en vanos comerciales.

**Portales.** Uno por casa, y uno más por cada 30 m de fachada a la calle. Se reparten entre las fachadas de la casa en proporción a su largo, empezando por la más larga, y dentro de cada fachada, espaciados. El portal es más alto que una puerta de hoy (hasta 2,8 m), con montante y dos hojas; en una de cada cuatro casas, con arco.

**Resto de la planta baja.**
- Comercial: escaparate con cristal (como hoy, y sigue reflejando) o persiana echada, sin cristal.
- Viviendas: ventana con reja y una línea de zócalo.

**Plantas altas**, según la casa:
- balcón: el hueco baja hasta la losa, con su barandilla (un trazo menos que el de antes; ver «Cambios al construir»);
- balcón corrido: los huecos, y la barandilla y la losa de lado a lado de la fachada;
- ventana con alféizar, más corta;
- mixto: balcones abajo y ventanas en la última planta;
- en las partes de 10 plantas o más (se mira la parte del edificio, no la parcela: casi todas las parcelas mezclan alturas): ventanal ancho con parteluz, o franja corrida por planta con un solo cristal, según la casa.

**En toda fachada:** cornisa bajo el borde del tejado y, con dos plantas o más, imposta entre la planta baja y la primera, a 3,0 m de la base.

**Persianas.** En parte de las ventanas, a medio bajar: una línea y el cristal más corto, así que arriba queda blanco. En unas pocas, bajada del todo: sin cristal.

**Balcones con vida** (mismo fichero, solo tinta): en una parte pequeña de los huecos, macetas en la barandilla, ropa tendida hasta el hueco de al lado, toldo sobre la ventana o aparato de aire debajo.

**Lo que se conserva.** `fachadasACalle`, `trazosFachada`, `cristalesFachada`, `crearTrazos` y `crearCristales` siguen llamándose igual y con la misma forma de entrada y de salida. A `Fachada` se le añaden campos (la casa y sus portales); los que tiene no cambian. `bajo: true` sigue siendo solo el escaparate, que es lo que usan los reflejos. El trato de las cuestas (la puerta a la altura de la acera, la primera planta que cabe) no cambia. Todo sale de la semilla: misma zona, mismos trazos.

**Proporciones de partida** (se afinan mirando capturas, sin salirse del presupuesto): casas comerciales, 70 %; en ellas, tres de cada cuatro vanos con escaparate y uno con persiana echada. Plantas altas: balcón 40 %, balcón corrido 22 %, ventana 23 %, mixto 15 %; en partes altas, mitad ventanal y mitad franja. Persiana a medio bajar, 15 % de las ventanas; bajada del todo, 5 %. Macetas 6 %, aire 3 %, toldo de balcón 4 %, ropa tendida 2 %. (Construido: bajada del todo, 7 %; macetas 2,5 %, aire 1 %, toldo 3 %, ropa 0,8 %.)

**Presupuesto.** Hoy son 798.866 trazos y 124.533 cristales en el barrio (contados en b2d80ff con la zona real, en llano). Cada trazo son 4 triángulos, y los trazos a la vista son cerca de la mitad de los triángulos de un fotograma: aquí es donde se gana o se pierde rendimiento. El balcón corrido, la ventana con alféizar y la franja gastan menos que el balcón de hoy; con lo ahorrado se pagan cornisas, impostas, persianas y balcones con vida, y debe sobrar. Meta: un 10 % menos de trazos que hoy. Un test cuenta el barrio entero, en llano y con el relieve, y falla si se pasa de la cifra de hoy en trazos o en cristales; las dos cifras van como constantes en el test.

### 2. El fichero de vida (`source/datos/vida.ts`, `source/datos/lib/vida.ts`)

`npm --prefix source run datos:vida` descarga de Overpass, con la misma caja que el resto, y escribe `assets/zonas/malasana-vida.json`. Solo necesita esa descarga (`crudo/osm-vida.json`) y el `malasana.json` del repositorio: no regenera la zona.

Lleva, en decímetros locales y compacto como la zona:

- **árboles** (`natural=tree`): dentro del límite, fuera de los edificios y sobre acera o calle peatonal. El que cae en la calzada se lleva a la acera si está a menos de 1,5 m; si no, se quita. Se apartan de paredes y postes.
- **mobiliario**: bancos (con su orientación, o mirando a la calle), papeleras, bocas de metro, paradas de autobús, aparcabicis y fuentes. Mismas reglas.
- **locales** (`shop=*`, bares, cafés, restaurantes, farmacias): cada uno llevado al vano comercial libre más cercano (escaparate o persiana, según `casas.ts`), a 12 m como mucho; un local por vano, y el que no encuentra vano se quita. Se guarda el centro del vano en la pared, hacia dónde mira, el tipo (unos nueve) y si tiene terraza (`outdoor_seating`). Sin nombre. Un test comprueba que cada local del fichero publicado cae en el centro de un vano comercial: si alguien cambia las fachadas sin regenerar el fichero, falla.
- **mesas** de cada terraza, ya colocadas: junto a la fachada, sobre acera o peatonal, lejos de postes y dejando paso hasta el bordillo. Si no caben, no hay.

**Para no estorbar** a los peatones ni al coche patrulla (que son de la rama `autor`): nada con choque queda a menos de 1,5 m del eje de una calle peatonal, por donde pasa el coche; y todo deja al menos 1 m libre hasta la pared, que es lo que necesita un peatón para pasar. Lo que no cumple se corre hacia el bordillo si cabe y, si no, se quita. El guion dice cuántos ha quitado de cada clase.

En la caja hay unos 2.700 árboles, 300 bancos, 270 papeleras, 40 bocas de metro, 90 paradas, 2.400 locales y 66 terrazas; dentro del barrio serán menos. El guion valida el resultado y falla si pasa de 40 KB comprimido.

El fichero es una base de datos derivada de OpenStreetMap: se publica bajo ODbL, como la zona, y el README lo dice.

### 3. Vida en la web (`vida.ts`, `mobiliario.ts`, `comercios.ts`)

**Carga.** Después del primer fotograma de la vista aérea, en el trabajo de segundo plano, se piden el fichero y el código de lo nuevo. Preferido: el código en su propio trozo (`import()` dinámico), para que el de la calle no engorde; si el empaquetado lo complica, dentro del trozo de la calle y se informa del peso. Si la descarga falla, el juego sigue sin vida y lo dice en la consola.

**Al bajar a la calle** se espera a que la vida de alrededor esté montada o haya fallado, igual que se espera hoy a los objetos y a los trazos, pero como mucho 2,5 s: con la descarga colgada se baja sin ella. Si llega después, aparece cuando llega.

**Mallas.** (Construido de otra manera: dos mallas que siguen a quien anda; ver «Cambios al construir».) Por cada trozo de 200 m, una sola malla con todo (troncos, copas, bancos, papeleras, mesas, sillas, toldos, banderolas con su pictograma…), con un solo material: el sombreado de dos tonos de siempre, con color por vértice y un atlas pequeño dibujado en un lienzo para los pictogramas (el resto de la malla apunta a una celda blanca). Así es un dibujo por trozo y pasada. Da y recibe sombra. Se montan a ratos y se ven a pie de calle a 130 m o menos. Los contornos los pone el postproceso, sin hacer nada.

**Programas.** Ese material y el de las palomas son programas nuevos para la tarjeta. Para que no den un tirón al aparecer, una malla de prueba de cada uno (un triángulo, oculta) está en la escena desde el constructor y entra en los ensayos de `pasoDeCalentar`, con el resto.

**Formas**, todas sencillas y hechas una vez:
- árbol: tronco y copa de dos o tres bultos con normales suaves, para que la tinta marque solo la silueta; tres tallas, por semilla; alcorque en el suelo;
- banco, papelera, aparcabicis y fuente;
- boca de metro: poste con rombo;
- parada: poste con bandera;
- toldo: paño inclinado con faldón, a rayas en hostelería y liso en tiendas, por encima de 2,5 m (de 3,0 m en la pared a 2,68 m en el borde, y el faldón hasta 2,5 m);
- banderola: placa pequeña perpendicular a la fachada, a 3,5 m, sobre el toldo, con el pictograma por las dos caras (jarra, taza, cubiertos, bolsa, cesta, percha, libro, cruz, tijeras). Es lo que se ve al andar por una calle estrecha; un rótulo plano sobre la pared casi no se vería;
- terraza: mesa redonda y dos sillas por cada sitio del fichero.

**Colores:** solo `BLANCO`, `SOMBRA`, `CANTO`, `CALZADA` y `TINTA`. Los árboles son azules y blancos.

**Choques.** Troncos, bancos, papeleras, postes y mesas son obstáculos con su propio radio (un banco, varios en fila). Van en una lista aparte de la de postes en las celdas de `mundo.ts`: una función nueva al final los añade, y `empujar` gana una línea para sacar de ellos al cuerpo, como hace con los postes. Chocan el jugador, los peatones y la policía. No entran en `pegadoAPoste`: las poses de bajada y los sitios por los que elige andar un peatón salen igual con vida que sin ella, llegue cuando llegue el fichero. Quien quede dentro de un obstáculo al aparecer este sale empujado en el fotograma siguiente. Toldos y banderolas quedan por encima de la cabeza y no chocan.

**Cámara.** No se toca. Se resuelve con la forma: las copas empiezan a 3 m del suelo y, como solo se dibujan por fuera, desaparecen si la cámara queda dentro; los toldos salen 0,9 m como mucho. Una copa o un toldo pueden tapar al muñeco un momento, como hoy una farola.

**Con lo que ya hay.** Las banderolas se apartan de las placas de calle y de las señales colgadas. Los pósters y graffitis se pegan como hoy; un toldo no tapa la zona de pintar desde donde se pone la cámara.

### 4. Palomas (`palomas.ts`, lógica, y `bandada.ts`, dibujo)

- Bandadas de 3 a 7, como mucho tres a la vez, a 40 m o menos y donde no se las ve aparecer. Prefieren bancos, fuentes y calles peatonales; si no hay, acera.
- Picotean, dan pasitos y giran. Si te acercas a 3,5 m (a 5 m corriendo), echan a volar: aleteo, arco hacia arriba alejándose de ti, y desaparecen por encima de los tejados. Más tarde sale otra bandada en otro sitio.
- Una sola malla instanciada para todas: cada paloma son cuatro o cinco copias de una misma pieza (cuerpo, cabeza, alas y cola), movidas por código, porque la pasada de contornos no vería una animación hecha en el sombreador.
- No chocan ni cuentan para la patrulla.
- Con «reducir movimiento» no hay palomas.
- Los coches no las espantan en esta pasada.

### 5. Medida y cierre

Antes de editar, y después de cada parte, en los mismos siete sitios, sin gente ni coches para que las cuentas sean exactas: captura en escritorio y en móvil, dibujos y triángulos por fotograma. De la carga: `medir.mjs` con `--cpu 4 --visitas 2`, y con `--red lenta`.

Antes (b2d80ff, escritorio 1280 × 800, las tres pasadas juntas):

| Sitio | Dibujos | Triángulos |
|---|---|---|
| San Bernardo con Luna (`#/3d/1071`) | 78 | 1.299.140 |
| Plaza del Dos de Mayo | 96 | 1.563.797 |
| Espíritu Santo | 70 | 1.372.103 |
| Alberto Aguilera | 86 | 1.099.669 |
| Plaza de San Ildefonso | 65 | 1.109.817 |
| La Palma | 74 | 1.154.252 |
| Fuencarral | 99 | 1.368.057 |

**Topes**, en cada uno de esos sitios:
- triángulos por fotograma: ni uno más que antes (lo que añaden árboles, toldos y palomas se paga con los trazos ahorrados);
- dibujos por fotograma: como mucho 12 más que antes;
- trazos y cristales del barrio: no más que hoy;
- hasta ver el barrio y bytes transferidos antes de verlo: igual que antes, dentro del ruido de la medida.

El tiempo de fotograma no sirve de juez en esta máquina: sin tarjeta gráfica y con otras sesiones, un fotograma tarda entre 1,3 y 2,1 s. La fluidez real hay que verla en un móvil.

Cada parte se cierra con tests, build, captura y medida antes de empezar la siguiente. Si una se pasa de un tope o ensucia la calle, se recorta o se quita.

Orden: fachadas; balcones con vida; fichero de vida; árboles y mobiliario; comercios y terrazas; palomas; cierre.

Al acabar: README, este documento con lo que haya cambiado y `docs/superpowers/plans/2026-12-28-edificios-resultado.md` con números y capturas de antes y después, y lo que no se ha podido comprobar (móvil real, Safari).

## Cambios al construir

Lo que se ha hecho distinto de lo escrito arriba, y por qué. Las medidas, en `docs/superpowers/plans/2026-12-28-edificios-resultado.md`.

**Fachadas.**
- El balcón baja hasta la losa (5 trazos en vez de 6) y la ventana usa el alféizar como lado de abajo (4): sin ese ahorro no salía la tinta para cornisas, persianas y adornos.
- La imposta va siempre que hay dos plantas o más, a 3,0 m de la base, también en cuesta.
- Persianas bajadas del todo, 7 % (con 5 % los cristales se pasaban del presupuesto).
- Un portal más por cada 35 m de fachada a la calle, no cada 30.
- Adornos más escasos y más baratos: toldo 3 %, macetas 2,5 %, aire 1 %, ropa 0,8 %. El margen de triángulos que dejaron las fachadas se guardó para los árboles.
- La tinta del barrio queda un 8,5 % por debajo de antes en trazos y un 0,7 % en cristales: la meta del 10 % no se alcanza; el tope (no pasar de antes) sí.

**Fichero de vida.**
- Además de lo que se quita, el guion cuenta aparte lo que OpenStreetMap trae de fuera del barrio (la caja de la descarga es mayor).
- Un árbol o un mueble vale si está «a la vista de una calle», no «junto a una calle»: las plazas son más anchas que ese margen.
- Cada árbol lleva su talla (0, 1 o 2), según el hueco hasta la fachada más cercana: por semilla, las copas de las calles estrechas atravesaban balcones.
- Locales: la pared tiene que dar de verdad a la calle, sin poste dentro del toldo, y dos toldos no se pisan; el vano con un cartel de calle o una señal de pared a menos de 1,2 m se salta; las casas de una planta no llevan locales; un local vacío (`shop=vacant`) no cuenta. Cada local guarda el ancho de su toldo.
- Mesas: solo en bares, cafés y restaurantes; ninguna ante un portal ni más allá del final de su pared. Con el paso de 2,3 m hasta el bordillo quedan 35 en todo el barrio.
- Resultado: 1.526 árboles, 141 bancos, 197 papeleras, 13 bocas de metro, 41 paradas, 46 aparcabicis, 17 fuentes, 1.195 locales y 35 mesas; 14,8 KB comprimido.

**Vida en la web.**
- El código va dentro del trozo de la calle, no en uno aparte.
- En vez de una malla por trozo fijo, dos mallas que se rehacen alrededor de quien anda cada 15 m: la de cerca (hasta 75 m, da sombra, lo lleva todo) y la de lejos (de 75 a 130 m, sin sombra, solo árboles y con menos detalle). Con trozos fijos, La Palma y Fuencarral se pasaban de triángulos y cuatro sitios de dibujos; así son cinco dibujos más por fotograma. A cambio, la vida se ve hasta 130 m y no 150, y un banco o un toldo aparecen al acercarse a 75 m.
- Árboles de 34 triángulos (los pequeños) y 54 (medianos y grandes), con alcorque redondo.
- Las copas no empiezan todas a 3 m: en los árboles pequeños (los de las calles estrechas), entre 2,3 y 3,0 m; en los medianos, entre 2,5 y 3,3 m; en los grandes, de 2,9 m para arriba. Una copa baja puede tapar desde la cámara la esquina alta de lo que se pinta.
- Las rayas del toldo van en la textura, no en la geometría (8 triángulos por toldo).
- El toldo sube: de 3,0 m en la pared a 2,68 m en el borde, con el faldón hasta 2,5 m. Con el del diseño (faldón a 2,12 m), en móvil tapaba la parte alta de lo que se pinta (hasta 2,4 m) y de los pósters (hasta 2,5 m). La banderola va encima, a 3,5 m.
- Una mesa choca como tres círculos en fila (la mesa y sus dos sillas).
- Las mesas van a 0,8 m de la pared y su choque y el de la pared se pisan: entre la mesa y la pared no se pasa. Para que nadie se colara a través de ella, `moverCuerpo` (en `mundo.ts`) gana una comprobación, además de la línea de `empujar`: el paso de reserva no entra en un obstáculo. Quien ya está dentro de uno (porque le ha llegado encima) sí puede andar para salir.
- «1 m libre hasta la pared» y «1,5 m al eje de una calle peatonal» se miden al centro del árbol o del mueble, no a su borde. Se pasa en todos; en dos sitios (un árbol y una papelera a 1,03 m de la pared) un peatón que elige camino no lo ve holgado.
- En `escena.ts` hay, junto al montaje, un método nuevo (`trabajoDeVida`), que `unTrabajoDeFondo` llama dos veces. Al subir a la vista aérea, la vida se oculta sola (lo hace `Vida.animar` cuando no hay nadie en la calle): `ponerModo` no se toca.
- En `ajustes.ts`, el bloque `vida` va antes de `boquillas`, no al final.
- `transeuntes.ts`, que es de la rama `autor`, cambia una línea: al elegir por dónde andar, un peatón evita también los obstáculos nuevos. Sin ella se quedaba andando contra un banco.

**Palomas.**
- Además de bancos y fuentes (que cuentan triple), se posan junto a los árboles; si no hay nada de eso a mano o no hay sitio, en la acera. Las calles peatonales no tienen trato aparte.
- No dan sombra.
- La cabeza va en el azul claro del cielo (`CIELO`, de `paleta.ts`), que no estaba entre los colores previstos para lo nuevo.
- Solo piden que se siga dibujando cuando alguna está a la vista: fuera de la vista no mantienen despierto el bucle de dibujo.

## Decisiones mías, sin confirmar por Ken

- Las banderolas llevan pictograma y no el nombre del local.
- Todo en azules y blanco: no hay verde para los árboles.
- Las persianas echadas en parte de los bajos comerciales.
- Con «reducir movimiento» no hay palomas.
- Se choca con troncos, bancos y mesas.
- Solo hay terraza donde OpenStreetMap la marca (66 en la caja); el censo de terrazas del Ayuntamiento daría más y queda para otra vez.
- Lo nuevo no sale en la vista aérea.
- Los porcentajes de cada tipo de casa y de cada adorno (arriba, como punto de partida).
- Los topes de la medida: ni un triángulo más y como mucho 12 dibujos más por fotograma.
- Un local real que no encuentra un vano comercial a 12 m no se dibuja.
- Se quitan los árboles y muebles reales que cortarían el paso a peatones o al coche patrulla.
- La cámara no se toca: una copa o un toldo pueden tapar al muñeco un momento.

## Queda para quien lo construya

Las medidas exactas de cada hueco, adorno y objeto, y los tonos dentro de la paleta: se ajustan mirando las capturas. Los nombres internos. Cómo trocear el código de lo nuevo si el empaquetador da guerra.
