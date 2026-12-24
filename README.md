# Estrato · Madrid, poste a poste

Mapa de cruces y pegatinas virtuales. La versión lista para subir ya está en el ZIP. No necesitas instalar nada ni compilar.

## Publicarlo en GitHub Pages

1. Descomprime el ZIP y crea un repositorio nuevo solo para Estrato (por ejemplo, `estrato`). Con GitHub Free, usa un repositorio público para activar Pages. El sitio publicado será visible para cualquiera; no subas archivos privados.
2. En la pestaña **Code**, pulsa **Add file → Upload files** y sube el contenido descomprimido a la raíz de `main`. Comprueba que `index.html` y la carpeta `assets` aparecen al abrir el repo, no dentro de una carpeta adicional. Incluye `.nojekyll` si tu gestor de archivos muestra los ocultos. Si GitHub no lo sube, puedes crearlo vacío con **Add file → Create new file** y nombrarlo `.nojekyll`.
3. Ve a **Settings → Pages → Build and deployment → Source → Deploy from a branch**. Elige **main** y **/(root)**, y pulsa **Save**.
4. Cuando termine, abre la URL que muestra **Settings → Pages**. Prueba **Gran Vía → Ver poste → Pegar la mía**.

[Guía oficial de GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).

## Qué hace esta versión

- Busca calles o distritos y guarda una zona de inicio. Dibuja tu firma con Paint, añade una nota y coloca la pegatina en el poste. Si redibujas tu firma, las pegatinas anteriores conservan su dibujo.
- Los ejemplos son ficticios. Tu zona, tus dibujos y tus notas se guardan en el mismo navegador y en la misma URL del sitio: no se sincronizan ni se comparten con otros usuarios. Si borras los datos del sitio, los perderás. Las pruebas hechas en el prototipo anterior no se trasladan.
- Los 2.512 puntos corresponden a cruces reales. Los postes son virtuales y el trazado es un esquema generado a partir de los puntos, no un callejero ni una fuente de tráfico en directo.

## Datos y código

**Origen de los datos: Ayuntamiento de Madrid.** [Tráfico. Cruces semaforizados (CSV)](https://datos.madrid.es/dataset/300275-0-cruces-semaforizados/resource/300275-0-cruces-semaforizados-csv). Actualización: 10 de diciembre de 2026. Cobertura: hasta el 30 de noviembre de 2026. Licencia [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Se seleccionaron identificadores, distritos, nombres y coordenadas; los puntos se proyectaron para dibujar el mapa y se generaron líneas esquemáticas a partir de ellos. Estrato es un prototipo independiente del Ayuntamiento.

`index.html` y `assets/` contienen la web lista para servir. `source/` contiene el código editable. Solo si cambias código y quieres regenerar el sitio: entra en `source/` y ejecuta `npm ci` y `npm run build`. `third-party/` contiene las licencias de las dependencias incluidas.
