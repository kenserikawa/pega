# ¡Agua! · Malasaña en 3D

Antes se llamaba Estrato: los ficheros `assets/estrato*` y las claves `estrato.v2:…` de `localStorage` conservan ese nombre (cambiar las claves borraría lo pintado y pegado).

Malasaña a pie de calle, en 3D. La web ya está compilada en la raíz (`index.html` y `assets/`): no hace falta instalar nada ni compilar para servirla.

Publicada en <https://kenserikawa.github.io/pega/>.

## Despliegue

Se publica con [dirploy](https://github.com/rgdlr/dirploy) en la carpeta `pega/` del User Site `kenserikawa.github.io` (ver `dirploy.config.json`). Requiere Node.js 20+ y el clon local `../KenSerikawa.github.io`.

```bash
npm install          # instala dirploy
npm run deploy:dry   # simula sin publicar
npm run deploy       # publica
npm run serve        # prueba en local: http://localhost:8080
```

Solo se publican `index.html`, `assets/` y `third-party/`. Si añades algo en la raíz que no deba publicarse, añádelo a `exclude` en `dirploy.config.json`.

No actives GitHub Pages en este repositorio: su URL sería también `kenserikawa.github.io/pega/` y taparía la versión desplegada con dirploy.

## Instalarla como app

En Android, con Chrome: menú ⋮ → «Instalar aplicación» (o «Añadir a pantalla de inicio»). En iPhone, con Safari: Compartir → «Añadir a pantalla de inicio». Se abre a pantalla propia, sin la barra del navegador, y necesita conexión: no hay service worker. Lo define `assets/agua.webmanifest`. Si cambias `assets/icon.svg`, ejecuta `source/herramientas/iconos.sh` (Chrome e ImageMagick) para regenerar los PNG.

## Qué hace esta versión

Malasaña a pie de calle, con edificios blancos de contorno de cómic, señales, farolas y semáforos. Se pueden pegar pósters con tu firma en las fachadas y pegatinas en señales, farolas y semáforos; de momento, lo pegado solo se ve en este navegador.

- La portada abre la vista aérea del barrio (también `#/3d` y cualquier otra dirección, incluidos los enlaces del antiguo mapa 2D). `#/3d/<cruce>` (por ejemplo `#/3d/1071`, San Bernardo con Luna) baja sola a la acera de ese cruce, mirando a sus semáforos. Un cruce que no está en Malasaña muestra «Ese cruce todavía no está en 3D.».
- **En el aire** el barrio se ve como una maqueta sobre una mesa azul y recortada con su forma (`source/src/calle/maqueta.ts`; a pie de calle no se dibuja). Al entrar sale centrado y girado para llenar la pantalla. Arrastra (o un dedo) para girar; el botón central del ratón o dos dedos lo mueven; rueda o pellizco para acercar hacia donde apuntas, hasta unos 150 m; y toca una calle para bajar a la acera más cercana. La brújula señala el norte y, al tocarla, lo pone arriba. No se puede alejar mucho más que el barrio entero, y la vista nunca se sale de él. Con la vista acercada, «Bajar a la calle» baja a la acera más cercana a lo que miras, mirando a lo largo de la calle. Una vez en la calle, por ahora no se puede volver a subir: el botón «Vista aérea» y la tecla M están quitados mientras se juega, pero la vista aérea sigue en el código y vuelven con `AEREA_DESDE_LA_CALLE` en `source/src/calle/teclado.ts` (subiría encima de donde estás y, al bajar sin tocar nada, volverías al mismo sitio).
- **En la calle** llevas un muñeco en tercera persona, con la cámara detrás. Puedes mirar alrededor en todo momento: parado, andando, corriendo o saltando.
  - Con teclado y ratón: haz clic para capturar el ratón y mirar sin pulsar nada (Esc lo suelta; también puedes arrastrar). W A S D o ↑ ↓ para andar (2 m/s), Mayúsculas para correr (los primeros 15 s, mientras quede stamina, a 8 m/s; luego, a 6), Espacio para saltar (medio metro) y ← → para girar la cámara. E pega el póster en una pared o la pegatina en una señal, una farola o un semáforo (y otra vez E, «Pegar aquí»), R cambia la firma, F pinta, M baja del mapa a la calle, Supr quita lo elegido y Esc cancela. Pintando: arrastra, o mueve el pincel con W A S D o las flechas (Mayúsculas, más deprisa) y mantén Espacio; 1–7 o Q y E para el color, la rueda o Z y X para la boquilla, y Esc o F para salir.
  - En escritorio esas teclas salen dibujadas abajo, con las acciones de cada momento, y se encienden al pulsarlas (`Teclas.tsx`); las de acción también se pueden clicar.
  - En pantalla táctil: joystick abajo a la izquierda (a medio recorrido anda, al borde corre), botones «Saltar», «Graffiti» y «Sticker» abajo a la derecha (los dos últimos, casi transparentes cuando ahí no se puede), y arrastrar en el resto de la pantalla para mirar, también a la vez que andas con el joystick. El hueco entre esos botones deja pasar el dedo, y un arrastre que empieza en «Graffiti» o «Sticker» mira en vez de pulsarlos (un toque sí los pulsa; «Saltar» salta nada más tocarlo).
  - No se atraviesan las paredes ni los postes. Si detrás hay una fachada, la cámara se acerca.
- **Pósters**: a pie de calle, «Pegar» (E) o, en pantalla táctil, «Sticker». La primera vez se abre el Paint para dibujar tu firma (colores, color libre, pincel, goma, deshacer, borrar todo y grosor, en un lienzo de 512 px); el póster es esa firma en grande, de 60 × 60 cm, sobre papel crema con un filo de la tinta. Después se propone la pared más cercana con el póster ya puesto (y una flecha si hay que andar); se puede elegir otra a 4 m o menos (con ratón, la vista previa sigue a donde miras; en pantalla táctil, tocándola), y «Pegar aquí» lo pega, entero entre 0,5 y 2,5 m del suelo y sin salirse de la parte de pared que se ve (junto a una esquina o a un edificio vecino que sale por delante, se corre lo justo), y se ve cómo se pega en unos 2 segundos (la brocha da cola, baja el papel, se alisa y el brillo de mojado se va secando). Con «reducir movimiento» aparece ya pegado. Al tocar una pared más lejana dice a cuántos metros estás; si no cabe entero, «Aquí no cabe el póster.»; si la tapa otro edificio, también lo dice. «Cambiar firma» rehace la firma sin tocar los pósters ya pegados. Toca un póster para que salga «Despegar» (pide confirmación). Los pósters solo se ven a pie de calle, a 150 m o menos, y se guardan solo en este navegador (`localStorage`, clave `estrato.v2:<ruta>:pegado`; con la web abierta en dos pestañas, lo que pegas en una pasa a la otra): todavía no se comparten con nadie.
- **Pegatinas**: con el mismo botón, si lo que tienes delante es una señal, una farola o un semáforo; también se puede tocar el poste, una placa (por delante o por detrás), un lado de la caja de peatones o el pulsador, a 4 m o menos. Miden 10 × 10 cm, salen torcidas hasta 15° y van entre 0,3 y 2,5 m del suelo, nunca sobre las luces. Caben 40 por objeto: al pasarse, desaparece la más antigua. Para quitar una, tócala y «Despegar». Se ven a pie de calle, siempre hasta 40 m. Se guardan con los pósters.
- **Cristales**: ventanas y escaparates llevan un cristal oscuro y apenas reflectante: algo de cielo cuando se miran desde abajo y dos rayas de brillo que se corren al moverte (las puertas, no). En los escaparates de la planta baja se refleja, como una silueta clara, quien esté a 10 m o menos de ti (tú, la gente y los policías) y tenga una fachada con escaparates a 6 m o menos. No se vuelve a dibujar la ciudad: solo se dibuja otra vez a cada una de esas personas, como en un espejo, y el sombreador la recorta al cristal y la pone a su profundidad, así que lo que haya delante la tapa (`source/src/calle/reflejos.ts`; los valores, en `REFLEJO`).
- **Graffiti y patrulla** (prueba, en todo el barrio): «Pintar» deja pintar con el dedo o el ratón en la pared que miras, en una zona de 2 × 1,5 m a 3 × 1,9 m según lo que quepa, con spray y tres boquillas (fina, estándar y ancha, que salpica y chorrea); cada trazo se guarda al terminarlo, solo en este navegador (clave `estrato.v2:<ruta>:graffiti`). Al rato viene una patrulla ficticia, con aviso: el coche llega por las calles reales, también las peatonales, para cerca y dos policías corren a por ti. Te libras si los pierdes de vista; si te cogen, te reducen en el suelo y apareces cerca, con lo pintado a salvo, y durante 45 s no se puede pintar a 60 m a la redonda. Recargar o abrir otra pestaña no lo borra (clave `estrato.v2:<ruta>:patrulla`), y hacerlo con la patrulla encima cuenta como que te cojan. Por las aceras pasa gente, más cuanto más ancha es la calle: si alguien te ve pintar o pegar, se para («!» sobre la cabeza) y decide; el 80 % sigue su camino, el 19 % llama y la patrulla sale enseguida, y el 1 % es policía secreta y corre a por ti. Con `?patrulla=ya` la patrulla llega a los 3 s, y con `?testigo=pasa`, `llama` o `secreta` todo el que te vea hace eso. Los valores están en `source/src/calle/ajustes.ts` y el resultado de la prueba, en `docs/superpowers/plans/2026-12-27-patrulla-mapa-resultado.md`.
- **Opiniones**: quien te ve pintar y no llama se acerca a un lado del graffiti (como mucho tres a la vez) y, al salir de «Pintar» o a los 12 s, opina durante 3 s con una frase al aire y un gesto: aplaude, gira la muñeca de lado a lado o escupe al suelo o a la pared (la mancha se borra a los 20 s y no toca lo pintado). Sale al azar, a partes iguales, con 10 frases de cada tipo; nadie del público llama a la policía, y si llega la patrulla lo dejan. Uno de cada cuatro de los que pasan junto a un graffiti ya hecho también se para. Si quien habla está fuera de la pantalla, la frase sale en ese borde con una flecha. Con `?opinion=bien`, `normal` o `mal` todos opinan eso y se para todo el que pasa. Las frases están en `source/src/calle/opiniones.ts`, y los valores, en `publico` de `ajustes.ts`.
- `?medir=1` muestra en la barra los fotogramas por segundo mientras te mueves y cuántos dibujos hace cada fotograma, para probar la fluidez en un móvil real. Con `?pegatinas=2000` se reparten esas pegatinas, sin guardarlas, por los objetos a menos de 60 m de donde bajas, para medir lo que cuestan.
- Con «reducir movimiento» activado en el sistema, la cámara baja y sube sin animación.
- **Tráfico y atropellos**: hasta 10 coches circulan cerca de ti (aparecen tras una esquina, a 45–110 m, o más lejos si la calle es recta) por las calles no peatonales, en su sentido, a 30 km/h (50 en las anchas). Paran en su semáforo en rojo y detrás de otro coche, nunca por ti: solo se cruza seguro por la cebra y en verde. Un golpe de menos de 10 km/h te empuja; de 10 a 40 te tira y cojeas 10 s, sin correr ni saltar; a más de 40 te mata y reapareces cerca. De refilón cuenta menos. El coche patrulla también atropella. Los valores están en `trafico` y `atropello` de `ajustes.ts`. Para probar: `?atropello=50` lanza un coche a esa velocidad a los 2 s de bajar, y `?trafico=no` quita los coches.
- Los semáforos siguen un ciclo de 40 s: verde 18 s, ámbar 3 s y rojo para los coches; verde 14 s para los peatones.

El mapa 2D de toda la ciudad (buscador de cruces, Paint de la firma y pegatinas guardadas en el navegador) se quitó el 26 de diciembre de 2026; sigue en el historial de git. El Paint volvió el 27 de diciembre para los pósters de la calle.

## Datos y código

**Origen de los datos: Ayuntamiento de Madrid.** [Tráfico. Cruces semaforizados (CSV)](https://datos.madrid.es/dataset/300275-0-cruces-semaforizados/resource/300275-0-cruces-semaforizados-csv). Licencia [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). ¡Agua! es un prototipo independiente del Ayuntamiento.

### Zona en 3D: Malasaña

`assets/zonas/malasana.json` describe el barrio de Universidad (Malasaña) para la calle en 3D. Contiene el límite del barrio, los edificios con su altura, las calles y los objetos donde se puede pegar: señales, farolas de columna y semáforos. Las coordenadas están en metros locales. Va en un formato compacto (versión 2, `source/datos/lib/compacto.ts`): cada edificio es una lista de números en decímetros y los identificadores se guardan por lo que comparten con el anterior; la web lo expande sin pérdidas al formato de siempre (versión 1, que también acepta). **Este fichero está en el repositorio** porque prepararlo lleva varios minutos y unos 170 MB de descargas. Se genera con datos de:

- **Ayuntamiento de Madrid**: [Señalización vertical](https://datos.madrid.es/dataset/300273-0-senales-verticales), [Unidades luminosas (farolas)](https://datos.madrid.es/dataset/300573-0-unidades-luminosas-farolas) y [Cruces semaforizados](https://datos.madrid.es/dataset/300275-0-cruces-semaforizados). Licencia [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- **© colaboradores de [OpenStreetMap](https://www.openstreetmap.org/copyright)**: calles, sentidos de circulación, semáforos y límite del barrio. El fichero de zona es una base de datos derivada de OpenStreetMap y se publica bajo la licencia [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/).
- **Dirección General del Catastro**: huella y número de plantas de cada parte de edificio, del servicio INSPIRE. Licencia CC BY 4.0. La altura es plantas × 3,2 m.
- **Instituto Geográfico Nacional**: modelo digital del terreno de 5 m. Licencia CC BY 4.0. La fuente redondea a metros enteros, así que se suaviza y se guarda un punto cada 20 m: las cuestas son las de verdad, pero sin escaleras, muros ni detalles, y la altura de un punto puede variar en torno a medio metro.

Las señales y las farolas están donde dice el Ayuntamiento. Los semáforos están en una posición aproximada, calculada a partir de los nodos de OpenStreetMap y del ancho de la calle. No hay objetos inventados.

Las aceras y las islas son lo que queda fuera de la calzada, y la calzada sale de los ejes de OpenStreetMap y de un ancho que casi siempre es una estimación por tipo de calle: no son medidas de la realidad. La calzada va 14 cm por debajo de la acera, deja al menos medio metro junto a los edificios y se aparta de los postes: el que cae en medio tiene su propia isla. Los semáforos que caerían en la calzada se llevan a la acera. Todo esto lo calcula `datos:zona` (`source/datos/lib/aceras.ts`, con `clipper-lib`, que no va en la web).

Para regenerarlo: `npm --prefix source run datos:descargar && npm --prefix source run datos:zona`. Los datos en crudo se guardan en `source/datos/crudo/`, que no se sube al repositorio, y el segundo comando deja allí una vista previa en `malasana.svg`. El CSV de señales cambia de nombre cada semestre: si la descarga da 404, copia la URL nueva desde la ficha del portal a `source/datos/descargar.ts`. Los tests de este código se ejecutan con `npm --prefix source test`.

`index.html` y `assets/` contienen la web lista para servir. `source/` contiene el código editable. Solo si cambias código y quieres regenerar el sitio, ejecuta `npm run build` en la raíz (equivale a `npm ci` y `npm run build` dentro de `source/`). React y React DOM (19.2.3) y Three.js (0.188.0) no van en el bundle: `index.html` los carga desde [esm.sh](https://esm.sh) con un import map, así que la web necesita un navegador con import maps (Safari 16.4, Chrome 89, Firefox 108 o posteriores). El import map apunta a los módulos finales de esm.sh (`…/es2022/….mjs`, sin el módulo intermedio que solo los reexporta), fija el hash SHA-384 (`integrity`) de cada uno y lleva a su versión exacta (0.27.0) el rango de versiones de `scheduler`. `index.html` precarga los de React (`modulepreload`, con el mismo hash) y abre antes la conexión con esm.sh; los de Three.js los precarga la web al arrancar. La CSP solo permite scripts propios, de esm.sh y el import map, identificado por su hash. Si cambias la versión de React o de Three.js, cambia las URL en `source/herramientas/mapa-importaciones.mjs` y ejecuta `cd source && node herramientas/mapa-importaciones.mjs`: descarga cada módulo, recalcula sus hashes y escribe en `index.html` el import map, las precargas y el hash de la CSP. Si no, la web no arrancará en los navegadores que comprueban la integridad. `third-party/` contiene las licencias de esas dependencias.

La calle va en su propio trozo (`assets/estrato-VistaCalle.js`), que la portada carga al arrancar: así el aviso «Cargando Malasaña…» sale enseguida, y la zona y Three.js empiezan a bajar a la vez que ese trozo. Al abrir la web se transfieren unos 0,66 MB comprimidos (medido el 26 de diciembre de 2026): 345 KB de módulos de esm.sh (React y Three.js), unos 20 KB de código, estilos e `index.html` propios y 290 KB del fichero de Malasaña. El 27 de diciembre las aceras le sumaron a ese fichero unos 15 KB.

### Carga

Los contornos se hacen de dos maneras. A pie de calle, por postproceso (`Contornos` en `source/src/calle/estilo.ts`): tinta donde salta la profundidad o la normal. Desde el aire esos saltos no se distinguen, así que las aristas de los edificios (base, esquinas y tejado) se dibujan como líneas (`source/src/calle/aristas.ts`), más finas y claras cuanto más lejos.

El muñeco está hecho por código, sin modelos ni animaciones descargadas: `cuerpo.ts` genera la malla y sus huesos, `poses.ts` calcula las posturas según la velocidad y el salto, y `muneco.ts` las aplica. El movimiento (aceleración, inercia, gravedad y choques) está en `fisica.ts`; la cámara de detrás, en `camara.ts`; y las teclas y el joystick, en `entrada.ts`. Con el muñeco quieto, a los 3 segundos se deja de dibujar para no gastar batería.

La ciudad se monta por partes, en tareas cortas, para que la pantalla no se congele: primero la calzada, las aceras, los edificios y las calles peatonales (lo que se ve desde el aire); las señales, farolas y semáforos de cada trozo del barrio, cuando la cámara se acerca o en segundo plano; y el resto (el mapa de choques, los trazos de las fachadas, la preparación de los sombreadores) después del primer fotograma. Al bajar a un cruce, el vuelo espera a que lo de alrededor esté listo. La geometría se escribe directamente en arrays tipados y la de edificios, objetos y fachadas sale igual, bit a bit, que antes (tests contra una copia de la versión anterior en `source/src/test/referencia/`). La zona empieza a bajar a la vez que el código 3D.

Medido el 26 de diciembre de 2026 con Chrome sin ventana a 390 × 844 (2x). «Móvil medio» es la CPU frenada 4 veces; «4G regular», además, 150 ms de latencia y 1,6 Mbit/s. Antes es la versión del 26 de diciembre anterior a estos cambios (commit `8203efd`), servida igual.

| | Antes | Ahora |
|---|---|---|
| Portada, ordenador: hasta ver el barrio | 3,8 s | 1,2 s |
| Portada, móvil medio: hasta ver el barrio | 8,0 s | 2,7 s |
| Portada, móvil medio: pantalla congelada como mucho | 5,7 s | 0,4 s |
| Portada, móvil medio y 4G regular: hasta ver el barrio (primera visita / segunda) | 12,3 s / 6,8 s | 6,0 s / 2,3 s |
| `#/3d/1071`, móvil medio: tarea más larga al aterrizar | 1,4 s | menos de 0,1 s |
| Portada: transferido | 0,84 MB | 0,69 MB |
| `malasana.json` comprimido | 443 KB | 290 KB |

Estas cifras se tomaron en `#/3d`, cuando el mapa 2D era la portada. Al quitarlo, la portada carga igual que entonces `#/3d` (mismo día y mismas condiciones): móvil medio, 2,63 s antes y 2,66 s ahora (mediana de tres medidas); móvil medio y 4G regular, 6,1 s y 5,8 s (una medida) en la primera visita y 2,1 s en la segunda en los dos casos. Se transfieren 32 KB menos de código propio.

Chrome sin ventana dibuja con una tarjeta gráfica simulada (SwiftShader): crear el contexto WebGL le cuesta 0,4-0,6 s y compilar los sombreadores, otro tanto, cosas que una tarjeta de verdad hace mucho más deprisa. Por eso estas cifras son pesimistas para un móvil real; para medir en uno, `?medir=1`.

Para medir: sirve la web con `node source/herramientas/servir.mjs` (comprime y cachea como GitHub Pages; puerto 8765) y ejecuta, desde `source/`, `node herramientas/medir.mjs '/index.html' --cpu 4 [--red lenta] [--visitas 2] [--salida medida.json]`. Imprime cuándo está lista la página, las tareas largas, lo transferido (propio y de fuera), si se ha descargado Three.js y cuánto ha tardado cada fase del montaje.

**Capturas**: con la web servida desde la raíz del repositorio (`python3 -m http.server 8765`), `source/herramientas/foto.sh '/index.html#/3d/1071' salida.png` hace una captura de 390 × 844 a 2x con Chrome sin ventana y guarda la consola de la página en `salida.png.log`. Para probar un navegador sin WebGL: `CHROME_EXTRA='--disable-3d-apis'`.

