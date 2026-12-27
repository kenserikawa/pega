# POC de la patrulla: resultado

Rama local `poc-patrulla`. Sin push ni despliegue. La web publicada no cambia.

## Qué cambia

- **Póster**: al pulsar «Pegar póster» se propone sola la pared más cercana, con tu firma puesta encima. «Pegar aquí» lo pega; tocar otra pared lo cambia de sitio. Si hay que andar, una flecha y los metros que faltan. En San Bernardo con Luna se llega con una pared a mano.
- **Pegar con la mano**: el muñeco va andando a la pared, se pone a un lado y pega el póster con la mano derecha: cola, papel y alisado. En los pósters más altos (por encima de 1,8 m) la mano se queda corta y solo apunta.
- **Teclado**: E pegar, R firma, F pintar, M mapa, Supr quitar, Esc cancelar; pintando, W A S D y Espacio, 1–7 o Q/E color, rueda o Z/X grosor. La firma se sigue dibujando con el ratón.
- **Graffiti**: «Pintar» lleva a la pared, y ahí arrastrar pinta: la cámara mira de frente y no se mueve, y el muñeco sigue el trazo con la mano derecha. Cada trazo se guarda al levantar el dedo. «Seguir pintando» retoma la pieza; tocarla andando permite borrarla.
- **Patrulla** (ficticia): llega a los 15–25 s de estar pintando. Tras 4 s de aviso, el coche para enfrente y dos policías (el muñeco, con gorra y porra) corren a por ti. Son más rápidos que tú durante 10 s y luego se cansan. Te libras si pasan 4 s sin verte o a los 30 s. Si te cogen, el muñeco queda encogido en el suelo mientras le dan con la porra; luego apareces a 15–25 m, lo pintado sigue y en la esquina no se pinta durante 45 s.
- **Spray**: tres boquillas en lugar de grosores: fina, estándar y ancha. El borde se difumina y salpica, más cuanto más ancha; la estándar y la ancha chorrean. Lo guardado no cambia de formato: lo ya pintado se ve ahora como spray.
- **Pintar siguiendo la mano**: el muñeco anda de lado detrás de la trazada, casi transparente (10 %) y con su silueta, para no tapar la pared. Tampoco la tapa la gente que pasa.
- **Transeúntes**: pasa gente por las aceras, más en las calles anchas. Si alguien te ve pintar o pegar se para y te mira: el 80 % sigue su camino, el 19 % llama (la patrulla llega unos 8 s después de verte) y el 1 % es policía secreta y corre a por ti. Sobre la cabeza llevan «?», «!», un auricular o «…», y arriba en la pantalla sale lo mismo con una flecha.
- **Tinta**: solo azul. Se ha quitado la negra, con su selector y `?tinta=`.
- **Cuestas** (el relieve de `main`): el coche se inclina con la calzada; los graffitis, el póster propuesto y la cámara de pintar van a su altura sobre la acera. La patrulla ve igual que en llano: en esta esquina el terreno no tapa a nadie, y un test avisa si deja de ser así. Correr cuesta arriba no cansa ni frena.
- Todo se guarda solo en este navegador, y se dice al guardar lo primero.

## Cómo probarlo

    cd source && node herramientas/servir.mjs .. 8791 --sin-cache

- `http://127.0.0.1:8791/#/3d/1071`
- `http://127.0.0.1:8791/?patrulla=ya#/3d/1071`: la patrulla llega a los 3 s de pintar.
- `http://127.0.0.1:8791/?testigo=llama#/3d/1071` (o `pasa`, o `secreta`): todo el que te vea hace eso. Con el 1 % de verdad, el secreta casi nunca sale.

La dificultad está entera en `source/src/calle/ajustes.ts`; tras cambiarla, `npm run build`.

## Qué se ha comprobado

En Chrome sin ventana, con la gráfica del equipo, a 1280 × 800 con ratón y teclado y a 390 × 844 con toques simulados. **No se ha probado en un móvil de verdad.** Capturas en `capturas-poc/`.

| Prueba | Escritorio | 390 px |
|---|---|---|
| Primer póster sin andar, recargar y verlo en el mismo sitio | sí | sí |
| Lejos de la pared: flecha, metros y «Pegar aquí» apagado | sí | sí |
| Tres trazos, salir, recargar y seguir la misma pieza | sí | sí |
| Quedarse y que te pillen; los trazos siguen | sí | sí |
| Irse corriendo y librarse | sí | sí |
| Paseo, vista aérea, bajar y entrada directa | sí | sí |
| Girar el móvil a mitad de pieza y borrar la pieza | — | sí |
| Memoria llena: avisa y no pierde lo anterior | sí | — |

Tras unir el relieve se han repetido todas menos las dos últimas, y se ha visto el coche en la cuesta.

- Fluidez andando en escritorio, frente a `main`: 33 ms por fotograma en las dos (medido antes de unir el relieve).
- La persecución, con un guion que huye por un camino fijo: en escritorio se libró a los 8 s y en el móvil simulado lo cogieron a los 10 s. No se ha medido la fluidez con los policías en pantalla.
- Transeúntes: los tres casos en escritorio y a 390 px, sin errores. Quieto en la esquina con la gente andando, 60 fotogramas por segundo en los dos tamaños (en este equipo). Simulado: pintando 30 s sin parar te ven de media 3 o 4 personas, así que alguien llama en más o menos la mitad de esas veces.
- Fluidez pintando un trazo largo con la boquilla ancha, frente al trazo liso de antes: misma mediana (50 ms por fotograma en escritorio y 33 a 390 px, sin ventana); los más lentos pasan de 50 a 67 ms.
- De paso se ha arreglado un fallo que ya estaba en `main`: en táctil, tras un trazo soltado de golpe en el editor de firma, el toque siguiente se perdía y «Usar mi firma» no respondía a la primera (5 de 5 veces en Chrome; ahora, ninguna).
- Pósters guardados con `main`: el código que los lee y escribe es el mismo; no se ha abierto uno creado allí.

## Qué queda fuera

Compartir con otros, sonido, y pintar fuera de esta esquina.

## Paso mínimo para que dos navegadores vean la misma marca

Un servidor local en `127.0.0.1`, sin exponer, con dos operaciones: añadir un trazo a una pieza y leer las piezas de la esquina. Cada trazo es independiente, así que basta con enviarlo al terminarlo y consultar cada pocos segundos. Quedarían por resolver autoría, moderación y textos legales.
