# Cuaderno de bocetos

Aprobado por Ken el 29-12-2026, con la caducidad que él pidió. Rama `cuaderno`, desde `main` (`19ddf59`). Lo marcado con **(C)** es propuesta de Claude, a corregir.

## Para qué

Pintar una pared no tiene hoy un final: «nadie sabe cuándo la pieza está completa, ni el juego ni nadie» (Ken, 29-12). El juego da por buena cualquier pieza de 4 m de trazo, aunque sea un garabato. Con el cuaderno, cada pieza parte de un boceto propio y se sabe cuándo está terminada.

## Decidido con Ken

- Un cuaderno por jugador, guardado en el navegador y en Supabase. Cada hoja es una pieza; de momento, dos o cuatro.
- Al pintar, el boceto se proyecta translúcido en la pared y se replica lo mejor posible. El acierto en sitio y color decide si está terminada.
- Al dibujar, el cuaderno pasa a primer plano y el muñeco se sienta donde esté, menos en la carretera.
- También se pinta a mano alzada, sin boceto, para pisar.
- Una pieza a medias **se retoma**, y queda marcada siempre hasta que se termine.
- El acierto se mide comparando por cuadraditos lo que se ve.
- Nada de piezas de relleno: una hoja se reserva para la **pieza de la crew**, que será la que se pinte desde el primer minuto. Cómo son esas piezas se decide más adelante, con las crews.
- Las piezas a medias se borran con el tiempo: el doble, o un poco más, de lo que se tarda en bici de lado a lado del mapa. Medido: 2.150 m por calles a 7,8 m/s son 4 min 40 s; quedan en **10 minutos**.

## Cómo se juega

1. **El cuaderno.** Se abre con una tecla en escritorio y un botón en el móvil, y también desde el menú. El muñeco se sienta en el suelo y el cuaderno sube a primer plano, con sus cuatro hojas.
2. **Dibujar.** Hoja apaisada de 4:3 que equivale a 2 × 1,5 m de pared, con los siete colores y las tres boquillas de «Pintar», para que todo boceto se pueda replicar. Deshacer y borrar todo. Se guarda sola a cada trazo.
3. **Pintar.** «Pintar» entra como hoy, con la última hoja usada ya proyectada. Antes del primer trazo se puede cambiar de hoja o pasar a «Mano alzada». **(C)** No hay un paso más antes de pintar, porque la patrulla ya viene.
4. **Mientras se pinta** se ve el porcentaje, que cambia al levantar el dedo.
5. **Terminada.** Al llegar al 80 % sale «Pieza terminada», el boceto se desvanece y cuenta para la obra y la racha. Se puede seguir pintando.
6. **A medias.** Al salir antes, la pieza queda pendiente: marcada en los mapas y con el boceto en la pared al acercarse. «Pintar» delante de ella dice «Seguir pintando» y la retoma con su boceto.

```
┌ Tu cuaderno ───────────────────────────┐    en la pared
│ [crew: pronto] [2 ✎] [3 +] [4 +]       │    ┌───────────────────┐
│ ┌────────────────────────────────────┐ │    │ ░░░ ██ ░░░        │
│ │            (la hoja)               │ │    │ ░░░ ██ ░░░   62 % │
│ └────────────────────────────────────┘ │    └───────────────────┘
│ ● ● ● ● ● ● ●   fina estándar ancha    │    ░ lo que falta
│ Deshacer   Borrar todo         Cerrar  │    █ lo pintado
└────────────────────────────────────────┘
```

## Reglas

### El acierto

- La hoja se divide en cuadraditos de 3 cm (67 × 50). Cada uno tiene el color del último trazo que pasa por él, a medio grosor de la boquilla como mucho y nunca a menos de 1,5 cm. Las motas y los chorretones no cuentan.
- Cada vez que se empieza un boceto en una pared se abre un **intento**: una pieza nueva, con su identificador, encima de lo que hubiera. Solo suma lo que uno pinta desde entonces: ni lo que ya había en la pared ni lo que pinten otros. Así, repetir el mismo boceto encima de sí mismo obliga a pintarlo otra vez.
- `cubierto`: cuadraditos del boceto en los que se ve pintura del intento, de su color, a 2 cuadraditos o menos. `fuera`: cuadraditos con pintura del intento a la vista y sin boceto de su color a 2 o menos. **(C)** Dos cuadraditos de margen son unos 9 píxeles en un móvil: menos sería frustrante con el dedo.
- **(C)** Salirse se perdona en parte, porque en la pared no hay goma ni deshacer: el primer 10 % (sobre los cuadraditos del boceto) no resta y el resto, la mitad. Y nunca resta menos que la mitad de la parte del hueco libre que se ha manchado (con pintura a 2 cuadraditos o menos, el mismo margen que lo cubierto): sin eso, con un boceto grande de un color bastaría con rellenar la pared. Acierto = `cubierto` − lo mayor de esas dos restas, entre 0 y 100 %.
- Terminada al 80 % (era el 70 %; Ken lo subió el 29-12 tras la primera prueba, para que no se salte una letra). **(C)** Margen, tamaño, perdón y porcentaje van en `ajustes.ts`, para afinarlos jugando.
- Un color equivocado se arregla pintando encima el bueno.
- En el online, lo que otros pinten encima tapa: a una pieza a medias le baja el porcentaje, y nunca se lo sube.
- **Una pieza terminada lo es para siempre**, aunque la pisen. Nunca se pierde lo pintado ni lo que ya contó.
- El cálculo es puro, sin lienzo ni Three.js, para probarlo en Node.

### Los bocetos

- **(C)** Cuatro hojas: la primera, reservada para la pieza de la crew, que no se dibuja ni se borra; las otras tres, en blanco. Hasta que haya crews, la primera sale cerrada, con «Pieza de tu crew: pronto», y quien no tenga ninguna hoja dibujada ve en «Pintar» la invitación a abrir el cuaderno, además de la mano alzada.
- **(C)** Para usarse, una hoja necesita 4 m de trazo (lo que hoy pide la obra) y ocupar el 5 % de los cuadraditos. Como mucho, 120 trazos y 24 KB. Si no llega, el cuaderno dice qué falta.
- La pieza empezada se lleva una copia del boceto: cambiar o borrar la hoja no la toca.
- El boceto va a tamaño real, sin escalar, centrado en la zona. Una pieza nueva con boceto usa una zona de 2 × 1,5 m. En una pared más estrecha (algunos monumentos), solo mano alzada.

### Qué cuenta

- **(C)** La obra y la racha solo suman piezas terminadas con boceto, una vez por intento y en el momento de terminarlo. Una pieza nueva sobre otra que ya contó vuelve a contar para la racha; para la obra, si está en la calle que toca. Lo ya contado antes de este cambio se conserva.
- **(C)** A mano alzada no cuenta para nada: es para pisar. No crea pendientes.
- Si te pillan, la pendiente sigue pendiente; se pierden las latas y la racha, como ahora.

### Pendientes

- Marca amarilla con borde oscuro y un pincel. En el mapa ampliado, todas, con su porcentaje, y con entrada en la leyenda. En el minimapa, las de alrededor y, si no hay ninguna, la más cercana en el borde.
- El boceto translúcido se ve en la pared a 12 m o menos, solo para su dueño.
- «Dejarla» la quita de pendientes y deja lo pintado. Está al elegir la pieza y dentro de «Pintar». Borrar la pieza entera también la quita. **(C)** Hasta 20 a la vez en cada modo; con 20, hay que terminar o dejar una antes de empezar otra.
- Un intento admite 300 trazos, aparte de los que ya hubiera: en local, empezar un boceto sobre una pieza llena se permite. Si se gastan sin terminar, se avisa y deja de estar pendiente. (En el online, las piezas ya sueltan los trazos más antiguos al pasar de 300; no cambia.)
- Delante de una pendiente propia siempre se retoma, con su boceto. Para poner otra hoja o pintar a mano alzada ahí, antes hay que «Dejarla».
- En el online, el navegador solo conoce la pintura de alrededor: de las lejanas, el mapa enseña el último porcentaje que se vio.
- **Caducan a los 10 minutos** de dejarlas (`ajustes.ts`). La cuenta empieza al salir de «Pintar» y vuelve a empezar entera cada vez que se les pinta algo. **(C)** Son minutos de juego: con la pausa, el mapa ampliado que para el tiempo, el cuaderno en local o el juego cerrado no corren, y lo que queda se guarda. Así cerrar la pestaña no cuesta una pieza.
- El mapa ampliado dice cuánto le queda a cada una. En los 2 últimos minutos la marca parpadea; al caducar, un aviso: «Han limpiado tu pieza de la calle X».
- Al caducar se borra de la pared solo lo pintado en ese intento. Lo que hubiera debajo, las piezas terminadas, las de mano alzada y las que se dejaron con «Dejarla» no se borran nunca así.
- Mientras se pinta esa pieza no caduca. En el online la quita el navegador de su dueño mientras juega: si se va y no vuelve, se queda. Que lo haga el servidor solo queda para después.
- Las de local y las del online van por separado: cada modo enseña las suyas.

### La proyección

El boceto se dibuja con el mismo spray, translúcido, por encima de lo que ya había en la pared y **por debajo** de lo que se pinta en el intento: lo que se sigue viendo flojo es lo que falta. Tiene que distinguirse en pared clara y oscura, también el crema. Lo que cuenta como `fuera` se señala con un punteado discreto mientras se pinta.

### Sentarse

- Se puede en acera, plaza, peatonal o recinto; no en la calzada, ni trepando, en bici, cayendo o con alguien detrás. Si no se puede, se dice por qué.
- Desde el menú, en la vista aérea, el cuaderno se abre sin muñeco.
- **(C)** En local, el tiempo se para, como con el mapa ampliado. En el online, no. Si entonces te atropellan o empiezan a perseguirte, el cuaderno se cierra solo, con todo guardado.
- **(C)** En el online, los demás te ven de pie: enseñar la postura cambia el protocolo y queda para después.

### Guardado

- En el navegador, dos claves propias, como las demás (`estrato.v2:<ruta>:…`): el cuaderno y las pendientes. Lo roto se descarta sin perder el resto. Sin sitio para guardar, funciona hasta recargar y se avisa.
- En Supabase, dos tablas nuevas: el cuaderno, una fila por cuenta (128 KB como mucho), y las pendientes del online, una fila por intento (32 KB como mucho y 20 abiertas por cuenta). Cada cual lee y escribe solo lo suyo (RLS); los topes los comprueba la base.
- Un intento terminado o dejado se guarda como cerrado, sin su boceto, durante 90 días. **Cerrado gana siempre a abierto**: lo terminado en el móvil no reaparece en el ordenador ni cuenta dos veces.
- El cuaderno es el mismo en local y en online. Con sesión se junta hoja a hoja: gana la cambiada más tarde. Si el cuaderno del navegador es de otra cuenta, manda el de la cuenta que entra. Sin sesión o sin red, el juego sigue con lo del navegador y lo sube después.
- El servidor de Cloudflare no cambia, ni la `VERSION` del protocolo: quitar una pieza caducada es quitar la pieza del intento, que ya se puede.

## Enfoques

1. **Por cuadraditos, elegido por Ken.** Cuenta lo que se ve: da igual el orden y la boquilla, un error se tapa y pisar baja el porcentaje. A cambio, hay que afinar el margen.
2. Trazo con trazo. Más sencillo y bueno con letras, pero falla con los rellenos y un error no se puede tapar.
3. Los trazos en el mismo orden: descartado, sería copiar movimientos y no pintar.

## Lo que hay que cuidar

- Se pinta con el dedo y con la patrulla de camino: comparar y proyectar no puede dar tirones. El cálculo va al levantar el dedo.
- `zonaParaPintar` ya retoma la pieza que haya en la pared. Hay que respetarlo: delante de una pendiente propia, se retoma; delante de otra pieza, se pinta encima con el boceto o a mano alzada.
- «Seguir pintando» sale hoy delante de cualquier pieza; pasa a salir solo ante una pendiente propia.
- La racha y la obra rechazan hoy una pieza que ya contó, por su id: pasan a mirar el del intento.
- Hoy la obra y la racha cuentan al salir de «Pintar» (`alDejarPieza`); pasan a contar al terminar la pieza.
- Cambia el aviso de la obra que pide «una pieza más grande».

## Orden

1. Dibujar en el cuaderno, el acierto, la proyección, retomar, las marcas y la caducidad, en local. Ya se puede jugar y afinar.
2. Sentarse, con el cuaderno en primer plano.
3. El online: Supabase, lo que pintan otros encima y borrar lo caducado. Hasta entonces, en el online se pinta como hoy, sin bocetos, y cuenta como hoy.

La pieza de la crew entra con las crews, en su propio diseño.

## Fuera

Las crews y sus piezas (aquí solo se reserva la hoja), Escalar o girar bocetos, goma, compartir o enseñar cuadernos, importar imágenes, premios por acertar más, dueños de pared y crews, y que los demás te vean sentado.

## A elección de quien lo haga

La tecla, el dibujo de los iconos, lo opaco de la proyección, la postura, los nombres de los ficheros y cómo se recuerda qué había en la pared al empezar.

## Se da por bueno si

- Los tests cubren el acierto (exacto, corrido, color cambiado, relleno en otra dirección, garabato por toda la pared, pisada, pintura anterior debajo), retomar, caducar, lo guardado, la mezcla entre navegador y cuenta, y la obra y la racha.
- Repasar con cuidado una hoja la termina, y rellenar toda la pared de un color no.
- Jugando en Chrome, a 1280 × 720 y a 390 × 844: dibujar una hoja, empezarla, huir, encontrarla en el mapa y terminarla. Recargar a medias no pierde nada.
- No bajan los fps al pintar respecto a `main`.
- Ken lo juega en el móvil. Aplicar la tabla en Supabase, unir a `main` y publicar esperan a su permiso.
