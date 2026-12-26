# Estrato · Madrid, poste a poste

Mapa de cruces y pegatinas virtuales. La web ya está compilada en la raíz (`index.html` y `assets/`): no hace falta instalar nada ni compilar para servirla.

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

## Qué hace esta versión

- Busca calles o distritos y guarda una zona de inicio. Dibuja tu firma con Paint, añade una nota y coloca la pegatina en el poste. Si redibujas tu firma, las pegatinas anteriores conservan su dibujo.
- Los ejemplos son ficticios. Tu zona, tus dibujos y tus notas se guardan en el mismo navegador y en la misma URL del sitio: no se sincronizan ni se comparten con otros usuarios. Si borras los datos del sitio, los perderás. Las pruebas hechas en el prototipo anterior no se trasladan.
- Los puntos son cruces reales (2.512 en diciembre de 2026). Los postes son virtuales y el trazado es un esquema generado a partir de los puntos, no un callejero ni una fuente de tráfico en directo.

## Datos y código

**Origen de los datos: Ayuntamiento de Madrid.** [Tráfico. Cruces semaforizados (CSV)](https://datos.madrid.es/dataset/300275-0-cruces-semaforizados/resource/300275-0-cruces-semaforizados-csv). Licencia [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Estrato es un prototipo independiente del Ayuntamiento.

Los cruces **no están en este repositorio**: la web descarga el CSV del portal de datos abiertos (el portal permite peticiones desde otros orígenes) y usa identificadores, distritos, nombres y coordenadas (`source/src/crossings.ts`). Como el portal responde `no-store`, la web guarda la lista en el navegador (`estrato.v1:cruces`, unos 200 KB) y la descarga como mucho una vez al día. Si el portal no responde, usa esa copia aunque sea más vieja; si no la hay, lo dice y ofrece reintentar. Si una pegatina no cabe en el almacén del navegador, se borra antes la copia de los cruces: las pegatinas van primero. Las líneas esquemáticas del mapa (`source/src/roads.ts`) se generaron a partir de los datos del 10 de diciembre de 2026 y no se actualizan solas.

### Zona en 3D: Malasaña

`assets/zonas/malasana.json` describe el barrio de Universidad (Malasaña) para la futura calle en 3D. Contiene el límite del barrio, los edificios con su altura, las calles y los objetos donde se podrá pegar: señales, farolas de columna y semáforos. Las coordenadas están en metros locales. Va en un formato compacto (versión 2, `source/datos/lib/compacto.ts`): cada edificio es una lista de números en decímetros y los identificadores se guardan por lo que comparten con el anterior; la web lo expande sin pérdidas al formato de siempre (versión 1, que también acepta). **Este fichero sí está en el repositorio**, a diferencia de los cruces del mapa 2D, porque prepararlo lleva varios minutos y unos 170 MB de descargas. Se genera con datos de:

- **Ayuntamiento de Madrid**: [Señalización vertical](https://datos.madrid.es/dataset/300273-0-senales-verticales), [Unidades luminosas (farolas)](https://datos.madrid.es/dataset/300573-0-unidades-luminosas-farolas) y [Cruces semaforizados](https://datos.madrid.es/dataset/300275-0-cruces-semaforizados). Licencia [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- **© colaboradores de [OpenStreetMap](https://www.openstreetmap.org/copyright)**: calles, sentidos de circulación, semáforos y límite del barrio. El fichero de zona es una base de datos derivada de OpenStreetMap y se publica bajo la licencia [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/).
- **Dirección General del Catastro**: huella y número de plantas de cada parte de edificio, del servicio INSPIRE. Licencia CC BY 4.0. La altura es plantas × 3,2 m.

Las señales y las farolas están donde dice el Ayuntamiento. Los semáforos están en una posición aproximada, calculada a partir de los nodos de OpenStreetMap y del ancho de la calle. No hay objetos inventados.

Para regenerarlo: `npm --prefix source run datos:descargar && npm --prefix source run datos:zona`. Los datos en crudo se guardan en `source/datos/crudo/`, que no se sube al repositorio, y el segundo comando deja allí una vista previa en `malasana.svg`. El CSV de señales cambia de nombre cada semestre: si la descarga da 404, copia la URL nueva desde la ficha del portal a `source/datos/descargar.ts`. Los tests de este código se ejecutan con `npm --prefix source test`.

`index.html` y `assets/` contienen la web lista para servir. `source/` contiene el código editable. Solo si cambias código y quieres regenerar el sitio, ejecuta `npm run build` en la raíz (equivale a `npm ci` y `npm run build` dentro de `source/`). React y React DOM (19.2.3) y Three.js (0.188.0) no van en el bundle: `index.html` los carga desde [esm.sh](https://esm.sh) con un import map, así que la web necesita un navegador con import maps (Safari 16.4, Chrome 89, Firefox 108 o posteriores). El import map apunta a los módulos finales de esm.sh (`…/es2022/….mjs`, sin el módulo intermedio que solo los reexporta), fija el hash SHA-384 (`integrity`) de cada uno y lleva a su versión exacta (0.27.0) el rango de versiones de `scheduler`. `index.html` precarga los de React (`modulepreload`, con el mismo hash) y abre antes la conexión con esm.sh y con el portal de datos; los de Three.js los precarga la web al entrar en `#/3d`. La CSP solo permite scripts propios, de esm.sh y el import map, identificado por su hash. Si cambias la versión de React o de Three.js, cambia las URL en `source/herramientas/mapa-importaciones.mjs` y ejecuta `cd source && node herramientas/mapa-importaciones.mjs`: descarga cada módulo, recalcula sus hashes y escribe en `index.html` el import map, las precargas y el hash de la CSP. Si no, la web no arrancará en los navegadores que comprueban la integridad. `third-party/` contiene las licencias de esas dependencias.

## Calle 3D (en pruebas)

Malasaña a pie de calle, con edificios blancos de contorno de cómic, señales, farolas y semáforos. Todavía no se pueden pegar pegatinas, y el mapa 2D sigue siendo la página de inicio sin cambios: la calle 3D sustituirá a la web actual en el paso 3.

- `#/3d` abre la vista aérea del barrio. `#/3d/<cruce>` (por ejemplo `#/3d/1071`, San Bernardo con Luna) baja sola a la acera de ese cruce, mirando a sus semáforos. Un cruce que no está en Malasaña muestra «Ese cruce todavía no está en 3D.».
- **En el aire**: arrastra para girar, rueda o pellizco para acercar, y toca una calle para bajar a la acera más cercana.
- **En la calle**: arrastra para mirar; W y S o ↑ y ↓ para andar, A y D de lado, ← y → para girar. Se anda deprisa, a 4 m/s, y con Mayúsculas a 10 m/s. Toca el suelo para ir hasta allí: llegas en unos 2 segundos, esté cerca o lejos. No se atraviesan las paredes.
- **Tinta**: azul (por defecto) o negra, con el selector de la barra. Se recuerda en el navegador. `?tinta=negro` o `?tinta=azul` en la URL la fija solo para esa visita.
- `?medir=1` muestra en la barra los fotogramas por segundo mientras te mueves y cuántos dibujos hace cada fotograma, para probar la fluidez en un móvil real.
- Con «reducir movimiento» activado en el sistema, la cámara baja y sube sin animación.
- Los semáforos siguen un ciclo de 40 s: verde 18 s, ámbar 3 s y rojo para los coches; verde 14 s para los peatones.

La calle va en un fichero aparte (`assets/estrato-VistaCalle.js`) que solo se descarga al entrar en `#/3d`: el mapa 2D no descarga Three.js. Al entrar en `#/3d` se transfieren unos 0,69 MB comprimidos (medido el 26 de diciembre de 2026): 345 KB de módulos de esm.sh (React y Three.js), unos 55 KB de código, estilos e `index.html` propios y 290 KB del fichero de Malasaña.

### Carga

La ciudad se monta por partes, en tareas cortas, para que la pantalla no se congele: primero el suelo, los edificios y las calles (lo que se ve desde el aire); las señales, farolas y semáforos de cada trozo del barrio, cuando la cámara se acerca o en segundo plano; y el resto (el mapa de choques, los trazos de las fachadas, la preparación de los sombreadores) después del primer fotograma. Al bajar a un cruce, el vuelo espera a que lo de alrededor esté listo. La geometría se escribe directamente en arrays tipados y sale igual, bit a bit, que antes (tests contra una copia de la versión anterior en `source/src/test/referencia/`). La zona empieza a bajar a la vez que el código 3D.

Medido el 26 de diciembre de 2026 con Chrome sin ventana a 390 × 844 (2x). «Móvil medio» es la CPU frenada 4 veces; «4G regular», además, 150 ms de latencia y 1,6 Mbit/s. Antes es la versión del 26 de diciembre anterior a estos cambios (commit `8203efd`), servida igual.

| | Antes | Ahora |
|---|---|---|
| `#/3d`, ordenador: hasta ver el barrio | 3,8 s | 1,2 s |
| `#/3d`, móvil medio: hasta ver el barrio | 8,0 s | 2,7 s |
| `#/3d`, móvil medio: pantalla congelada como mucho | 5,7 s | 0,4 s |
| `#/3d`, móvil medio y 4G regular: hasta ver el barrio (primera visita / segunda) | 12,3 s / 6,8 s | 6,0 s / 2,3 s |
| `#/3d/1071`, móvil medio: tarea más larga al aterrizar | 1,4 s | menos de 0,1 s |
| `#/3d`: transferido | 0,84 MB | 0,69 MB |
| `malasana.json` comprimido | 443 KB | 290 KB |
| Mapa 2D, móvil medio: primera visita / segunda | 1,25 s / 1,17 s | 1,12 s / 0,64 s |
| Mapa 2D, móvil medio y 4G regular: primera visita / segunda | 3,1 s / 1,8 s | 2,7 s / 0,65 s |

Chrome sin ventana dibuja con una tarjeta gráfica simulada (SwiftShader): crear el contexto WebGL le cuesta 0,4-0,6 s y compilar los sombreadores, otro tanto, cosas que una tarjeta de verdad hace mucho más deprisa. Por eso estas cifras son pesimistas para un móvil real; para medir en uno, `?medir=1`.

Para medir: sirve la web con `node source/herramientas/servir.mjs` (comprime y cachea como GitHub Pages; puerto 8765) y ejecuta, desde `source/`, `node herramientas/medir.mjs '/index.html#/3d' --cpu 4 [--red lenta] [--visitas 2] [--salida medida.json]`. Imprime cuándo está lista la página, las tareas largas, lo transferido (propio y de fuera), si se ha descargado Three.js y cuánto ha tardado cada fase del montaje.

**Capturas**: con la web servida desde la raíz del repositorio (`python3 -m http.server 8765`), `source/herramientas/foto.sh '/index.html#/3d/1071' salida.png` hace una captura de 390 × 844 a 2x con Chrome sin ventana y guarda la consola de la página en `salida.png.log`. Para probar un navegador sin WebGL: `CHROME_EXTRA='--disable-3d-apis'`.

