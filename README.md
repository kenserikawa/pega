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

Los cruces **no están en este repositorio**: la web descarga el CSV del portal de datos abiertos cada vez que se abre (el portal permite peticiones desde otros orígenes) y usa identificadores, distritos, nombres y coordenadas (`source/src/crossings.ts`). Si el portal no responde, la web lo dice y ofrece reintentar. Las líneas esquemáticas del mapa (`source/src/roads.ts`) se generaron a partir de los datos del 10 de diciembre de 2026 y no se actualizan solas.

### Zona en 3D: Malasaña

`assets/zonas/malasana.json` describe el barrio de Universidad (Malasaña) para la futura calle en 3D. Contiene el límite del barrio, los edificios con su altura, las calles y los objetos donde se podrá pegar: señales, farolas de columna y semáforos. Las coordenadas están en metros locales. **Este fichero sí está en el repositorio**, a diferencia de los cruces del mapa 2D, porque prepararlo lleva varios minutos y unos 170 MB de descargas. Se genera con datos de:

- **Ayuntamiento de Madrid**: [Señalización vertical](https://datos.madrid.es/dataset/300273-0-senales-verticales), [Unidades luminosas (farolas)](https://datos.madrid.es/dataset/300573-0-unidades-luminosas-farolas) y [Cruces semaforizados](https://datos.madrid.es/dataset/300275-0-cruces-semaforizados). Licencia [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- **© colaboradores de [OpenStreetMap](https://www.openstreetmap.org/copyright)**: calles, sentidos de circulación, semáforos y límite del barrio. El fichero de zona es una base de datos derivada de OpenStreetMap y se publica bajo la licencia [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/).
- **Dirección General del Catastro**: huella y número de plantas de cada parte de edificio, del servicio INSPIRE. Licencia CC BY 4.0. La altura es plantas × 3,2 m.

Las señales y las farolas están donde dice el Ayuntamiento. Los semáforos están en una posición aproximada, calculada a partir de los nodos de OpenStreetMap y del ancho de la calle. No hay objetos inventados.

Para regenerarlo: `npm --prefix source run datos:descargar && npm --prefix source run datos:zona`. Los datos en crudo se guardan en `source/datos/crudo/`, que no se sube al repositorio, y el segundo comando deja allí una vista previa en `malasana.svg`. El CSV de señales cambia de nombre cada semestre: si la descarga da 404, copia la URL nueva desde la ficha del portal a `source/datos/descargar.ts`. Los tests de este código se ejecutan con `npm --prefix source test`.

`index.html` y `assets/` contienen la web lista para servir. `source/` contiene el código editable. Solo si cambias código y quieres regenerar el sitio, ejecuta `npm run build` en la raíz (equivale a `npm ci` y `npm run build` dentro de `source/`). React y React DOM (19.2.3) no van en el bundle: `index.html` los carga desde [esm.sh](https://esm.sh) con un import map, así que la web necesita un navegador con import maps (Safari 16.4, Chrome 89, Firefox 108 o posteriores). El import map fija el hash SHA-384 (`integrity`) de cada módulo que se descarga de esm.sh y lleva a su versión exacta (0.27.0) el rango de versiones de `scheduler`. La CSP solo permite scripts propios, de esm.sh y el import map, identificado por su hash. Si cambias la versión de React en `source/package.json`, actualiza también en `index.html` las URL, los hashes de todos los módulos y el hash de la CSP; si no, la web no arrancará en los navegadores que comprueban la integridad. `third-party/` contiene las licencias de esas dependencias.
