# Quitar el mapa 2D y andar más rápido — diseño corto

Aprobado por el usuario el 26-12-2026.

## Intención

La calle 3D de Malasaña ya es la base del proyecto y el usuario quiere que sea la web: `/pega/` debe abrir la 3D, no el mapa 2D. Al moverse a pie, la velocidad actual (la de una persona real) se hace lenta para explorar el barrio.

## Objetivos

- `/pega/` abre directamente la vista aérea de Malasaña en 3D.
- Se borra del todo el mapa 2D: código, tests, estilos, la descarga de cruces del portal y su mención en el README.
- Los enlaces `#/3d` y `#/3d/<cruce>` siguen funcionando igual. Cualquier otra dirección (enlaces viejos del 2D) lleva a la vista aérea.
- Andar más rápido: 4 m/s andando (antes 1,4), 10 m/s con Mayúsculas (antes 3). Al tocar el suelo se llega en unos 2 segundos, esté cerca o lejos (como mínimo a 4 m/s).

## No objetivos

- Pegar pegatinas en 3D (paso 3). Mientras tanto la web no permite pegar.
- Cubrir más barrios que Malasaña.
- Recuperar ahora el Paint de la firma: si sirve en el paso 3, se saca del historial de git.

## Antiobjetivos

- Que la carga de la 3D empeore respecto a lo medido el 26-12 (`#/3d`).
- Que un fallo (sin WebGL, sin conexión) deje la página en blanco o remita a un mapa que ya no existe.
- Atravesar paredes al ir más rápido (`mover` ya avanza en pasos cortos: se mantiene).

## Consecuencias asumidas

- La web pasa de todo Madrid (2.512 cruces) a solo Malasaña.
- Las pegatinas guardadas en el navegador de cada visitante dejan de verse (solo eran locales; las de ejemplo eran ficticias).

## Enfoques

1. **Borrar el 2D y dejar la 3D como única vista, manteniendo su trozo aparte (elegido).** `App` siempre monta `VistaCalle` con `React.lazy`, como hoy en `#/3d`. Cambio mínimo: la carga se comporta exactamente como la medida de `#/3d`, el aviso «Cargando Malasaña…» sale enseguida y el paquete principal adelgaza al perder el 2D.
2. Meter la 3D en el paquete principal (sin trozo aparte). Ahorra una petición, pero Three.js pasaría a bloquear el primer pintado y la zona empezaría a bajar más tarde; habría que rehacer las precargas y volver a medir. Descartado por riesgo frente a lo ganado.
3. Ocultar el 2D sin borrarlo. Descartado: el usuario pidió borrarlo y el historial de git ya lo conserva.

## Cómo (decidido)

- `App.tsx`: fuera `Mapa2D` y todo lo suyo; solo el límite de error, la precarga y `VistaCalle`.
- `ruta.ts`: `ruta(hash)` devuelve siempre la 3D; el cruce sale de `#/3d/<id>`.
- Fuera `crossings.ts`, `roads.ts`, `local.ts`, sus tests y `test/memoria.ts`, y las reglas `.pega-*` de `style.css`.
- `index.html`: fuera el `preconnect` a datos.madrid.es; título, descripción, `theme-color` y `<noscript>` hablan de la calle 3D.
- `VistaCalle`: fuera «← Mapa»; el mensaje sin WebGL ya no ofrece volver al mapa. `LimiteDeError`: solo «Reintentar».
- `controles.ts`: `ANDAR = 4`, `CORRER = 10`; al tocar el suelo, velocidad del viaje = máx(4, distancia / 2 s), calculada al tocar.
- README: fuera las secciones del 2D; la calle 3D pasa a ser la web y se actualizan velocidades y cifras.
- `datos/` no cambia: genera la zona de Malasaña y sigue usando el CSV de cruces del portal.

## A criterio de quien lo construya

- Cómo se reparte el código que queda y qué tests nuevos cubren rutas y velocidades.
- El texto exacto de los mensajes nuevos.
- Medir la carga antes y después con `herramientas/medir.mjs` para comprobar el antiobjetivo.
