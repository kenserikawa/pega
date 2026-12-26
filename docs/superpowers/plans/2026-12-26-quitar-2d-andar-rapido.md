# Quitar el mapa 2D y andar más rápido — plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Que `/pega/` abra directamente Malasaña en 3D, sin rastro del mapa 2D, y que a pie de calle se ande bastante más rápido.

**Architecture:** `App` deja de elegir entre dos vistas: siempre monta `VistaCalle` con `React.lazy` (el mismo trozo aparte `estrato-VistaCalle.js` que hoy se carga en `#/3d`), así la carga se comporta como la medida de `#/3d`. Se borran el código, los tests y los estilos del 2D. Las velocidades viven en `controles.ts` como constantes exportadas y una función pura para el viaje al tocar el suelo.

**Tech Stack:** TypeScript, React 19 (desde esm.sh), Three.js 0.188, esbuild, `node --test --experimental-strip-types`.

**Spec:** `docs/superpowers/specs/2026-12-26-quitar-2d-andar-rapido-design.md`

## Global Constraints

- Todo se hace en la rama `quitar-2d`. Comandos de test y build desde `source/`: `npm test` y `node build.mjs` (escribe `../assets/`). Los `assets/` compilados van en el repo: tras tocar código, recompila y añade `assets/` al commit.
- Velocidades: andar 4 m/s, con Mayúsculas 10 m/s; al tocar el suelo, velocidad del viaje = máx(4, distancia / 2 s), calculada en el momento de tocar.
- `#/3d` y `#/3d/<cruce>` funcionan como hoy; cualquier otro hash lleva a la vista aérea (sin cruce).
- `source/datos/` no se toca (genera la zona y usa el CSV de cruces del portal).
- La carga no puede empeorar respecto a `#/3d` en `main` (antiobjetivo del diseño).
- Textos de la web y del README en español, con el tono de los existentes.
- Antes de usar un puerto: `ccres comprobar puerto:<n>`, `ccres reservar puerto:<n> --hasta 1h --motivo "…"` y al terminar `ccres liberar puerto:<n>`.

## Review Focus

1. Enlaces viejos del 2D (`#/`, `#`, `#/mapa`, sin hash): deben abrir la vista aérea, no una pantalla vacía. → test en Task 2 (`ruta`).
2. Sin WebGL o con la carga fallida: el mensaje no puede remitir a un mapa que ya no existe. → test en Task 2 (ningún `href="#/"` ni «Volver al mapa» en el código).
3. Un toque muy lejano (cientos de metros por una calle recta): el viaje dura unos 2 s y se para en la primera pared, sin atravesarla (`mover` parte en pasos de 0,5 m). → test en Task 1 (`velocidadIr` para 300 m).
4. Un toque muy cerca (a 1-2 m): no debe salir disparado; va a 4 m/s. → test en Task 1.
5. Cambiar el hash estando en la 3D (de `#/3d/1071` a `#/`): no debe desmontar la escena ni volver a cargar la zona; solo deja de haber cruce pedido. → comprobación manual en Task 3 (captura y consola).

---

### Task 1: Andar más rápido

**Files:**
- Modify: `source/src/calle/controles.ts` (constantes de la línea 10; `toque`; `paso`)
- Create: `source/src/test/controles.test.ts`
- Modify: `README.md` (línea «**En la calle**» de la sección «Calle 3D»)

**Interfaces:**
- Produces: `export const ANDAR = 4`, `export const CORRER = 10` (m/s), `export const IR_SEGUNDOS = 2`, `export function velocidadIr(distancia: number): number` en `controles.ts`.

- [ ] **Step 1: Escribe el test que falla** en `source/src/test/controles.test.ts`:

```ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ANDAR, CORRER, IR_SEGUNDOS, velocidadIr } from '../calle/controles.ts';

test('andar a 4 m/s y correr a 10 m/s', () => { assert.equal(ANDAR, 4); assert.equal(CORRER, 10); });
test('al tocar el suelo se llega en unos 2 s', () => {
 assert.equal(IR_SEGUNDOS, 2);
 assert.equal(velocidadIr(30), 15);
 assert.equal(velocidadIr(300), 150);
});
test('al tocar muy cerca no sale disparado: 4 m/s como mínimo', () => {
 for (const d of [0, 1.5, 8]) assert.equal(velocidadIr(d), 4, String(d));
});
```

- [ ] **Step 2: Comprueba que falla** — `npm test` → FAIL: `controles.ts` no exporta `ANDAR`/`velocidadIr`.

- [ ] **Step 3: Implementa** en `controles.ts`: sustituye `const ANDAR = 1.4, CORRER = 3, IR = 1.6` por las exportaciones del bloque Interfaces; `velocidadIr(d) = Math.max(ANDAR, d / IR_SEGUNDOS)`. Añade un campo privado `velocidad = ANDAR`; en `toque`, al fijar `this.destino`, calcula `this.velocidad = velocidadIr(distancia desde this.escena.calleActual.p hasta punto)`; en `paso`, usa `this.velocidad` donde hoy está `IR`.

- [ ] **Step 4: Comprueba que pasa** — `npm test` → todos PASS.

- [ ] **Step 5: README** — en «**En la calle**», di que se anda deprisa (4 m/s, 10 m/s con Mayúsculas) y que al tocar el suelo se llega en unos 2 segundos.

- [ ] **Step 6: Compila y guarda** — `node build.mjs`; `git add source/src/calle/controles.ts source/src/test/controles.test.ts README.md assets/ && git commit -m "calle: andar a 4 m/s, correr a 10 y llegar en 2 s al tocar el suelo"`.

### Task 2: La 3D como única vista

**Files:**
- Modify: `source/src/App.tsx` (queda solo `App`; fuera `Mapa2D` y todo lo suyo)
- Modify: `source/src/calle/ruta.ts`, `source/src/test/ruta.test.ts`
- Modify: `source/src/calle/VistaCalle.tsx:128` (fuera «← Mapa») y `:139` (mensaje sin WebGL sin enlace)
- Modify: `source/src/LimiteDeError.ts` (solo «Reintentar»), `source/src/test/carga.test.ts`
- Modify: `source/src/style.css` (fuera reglas `.pega-*` y lo que solo servía al 2D)
- Delete: `source/src/crossings.ts`, `source/src/roads.ts`, `source/src/local.ts`, `source/src/test/crossings.test.ts`, `source/src/test/local.test.ts`, `source/src/test/memoria.ts`
- Modify: `source/src/test/indice.test.ts` (dos descripciones)

**Interfaces:**
- Produces: `export function ruta(hash: string): { cruce: number | null }` en `ruta.ts` (desaparece el tipo con `vista`).

- [ ] **Step 1: Escribe los tests que fallan.**
  - `ruta.test.ts`: los tres tests de `#/3d` pasan a esperar `{ cruce: … }` sin `vista`; el último se llama `'cualquier otra cosa (enlaces viejos del 2D): vista aérea'` y espera `{ cruce: null }` para `['', '#', '#/', '#/3dx', '#/mapa', '#/1071']`.
  - `carga.test.ts`: el test de `LimiteDeError` con fallo se llama `'… con Reintentar'` y afirma que hay 1 botón «Reintentar» y **0** elementos `a`. Test nuevo `'nada remite al mapa 2D'`: lee `../calle/VistaCalle.tsx` y `../LimiteDeError.ts` y afirma que ninguno contiene `'#/'` como `href` ni el texto `Volver al mapa` ni `← Mapa`.

- [ ] **Step 2: Comprueba que fallan** — `npm test` → FAIL en `ruta` y `carga`.

- [ ] **Step 3: Implementa.**
  - `ruta.ts`: el cruce sale de `#/3d/<dígitos>`; todo lo demás, `null`. Ajusta el comentario de cabecera.
  - `App.tsx`: deja los imports de React, `ruta`, `LimiteDeError`, `cargarZona`, `precargarCalle`; `App` escucha `hashchange`, llama a `precargarCalle()` y devuelve siempre `LimiteDeError > Suspense (fallback «Cargando Malasaña…», el de hoy) > VistaCalle cruce={ruta(hash).cruce} cargar={cargarZona}`. Ajusta el comentario sobre la carga aparte (ya no hay «mapa de siempre»).
  - `VistaCalle.tsx`: quita el enlace «← Mapa» de la barra; el mensaje sin WebGL queda solo como texto: «Tu navegador no puede mostrar la calle en 3D (necesita WebGL2).».
  - `LimiteDeError.ts`: quita el enlace «Volver al mapa» (y el `' '` que lo separaba).
  - Borra los seis ficheros de la lista.
  - `style.css`: quita las líneas de `.pega-*` (1–14 salvo la regla de `html,body,#root`, 16–28). Deja `html,body,#root{margin:0;min-height:100%}` y pon `html{background:#fcfcfa;color-scheme:light}` (el fondo de `.calle`), todo lo `.calle*` intacto.
  - `indice.test.ts`: cambia las descripciones que hablan del mapa 2D: la de «ningún modulepreload estático de three» pasa a «… : Three.js lo precarga la web al arrancar» y la del paquete principal a «… : la calle 3D va en su propio trozo». Sus afirmaciones no cambian.

- [ ] **Step 4: Comprueba que pasa** — `npm test` → todos PASS; `grep -rn "crossings\|roads\|local'\|pega-" src` no encuentra nada.

- [ ] **Step 5: Compila y mira** — `node build.mjs`; reserva un puerto, sirve la raíz con `node herramientas/servir.mjs`, y captura `herramientas/foto.sh '/index.html' $SCRATCH/sin-hash.png` y `'/index.html#/3d/1071'`: la primera muestra la vista aérea, la segunda la acera de San Bernardo con Luna; los `.log` sin errores. Captura también con `CHROME_EXTRA='--disable-3d-apis'`: se ve el mensaje sin WebGL, sin enlace.

- [ ] **Step 6: Guarda** — `git add -A source/src assets/ && git commit -m "web: la calle 3D es la página de inicio; fuera el mapa 2D"`.

### Task 3: Portada, herramienta del import map, README y medida

**Files:**
- Modify: `index.html` (cabecera y `<noscript>`)
- Modify: `source/herramientas/mapa-importaciones.mjs:21` (`PRECONEXIONES = ['https://esm.sh']`)
- Modify: `source/src/test/indice.test.ts` (test de preconnect)
- Modify: `README.md`

- [ ] **Step 1: Test que falla** — en `indice.test.ts`, el test de preconnect pasa a `'hay preconnect a esm.sh, sin credenciales, y ninguno al portal de datos'`: exige el de `https://esm.sh` con `crossorigin` y que ningún `preconnect` apunte a `https://datos.madrid.es`. `npm test` → FAIL.

- [ ] **Step 2: Implementa.** En `mapa-importaciones.mjs`, `PRECONEXIONES = ['https://esm.sh']`. En `index.html`: borra el `preconnect` a datos.madrid.es; `<title>Estrato · Malasaña en 3D</title>`; descripción «Pasea por Malasaña en 3D, a pie de calle, entre edificios, señales, farolas y semáforos reales.»; `theme-color` `#fcfcfa`; `<noscript>` «Estrato necesita JavaScript para mostrar la calle en 3D.». No toques el import map (cambiaría el hash de la CSP). `npm test` → PASS, y `node herramientas/mapa-importaciones.mjs` (necesita red) imprime «sin cambios».

- [ ] **Step 3: README.**
  - Título «Estrato · Malasaña en 3D» y entradilla: la web es la calle 3D de Malasaña.
  - «Qué hace esta versión»: describe la calle 3D (lo que hoy dice «Calle 3D (en pruebas)», sin «en pruebas» ni lo del mapa 2D como inicio); di que todavía no se pueden pegar pegatinas (paso 3).
  - «Datos y código»: fuera el párrafo de los cruces descargados del portal y `roads.ts`; deja la atribución del Ayuntamiento (sus señales, farolas y cruces siguen en la zona) y la sección de la zona de Malasaña.
  - En el párrafo del import map: fuera «y con el portal de datos» del preconnect.
  - «Carga»: la calle ya no es «fichero aparte que solo se descarga al entrar en `#/3d`», sino el trozo que la portada carga al arrancar; las filas de la tabla pasan de `#/3d` a la portada (`/`), fuera las dos filas «Mapa 2D» y añade las cifras de Step 4.

- [ ] **Step 4: Mide antes y después.** `git worktree add $SCRATCH/antes main`. Con puertos reservados, sirve `$SCRATCH/antes` en 8765 y la rama en 8766 (`node herramientas/servir.mjs <carpeta> <puerto>`). Mide, con `PUERTO=…`: antes `'/index.html#/3d'`, después `'/index.html'`, cada uno con `--cpu 4` y con `--cpu 4 --red lenta --visitas 2`. Ahora no debe ser peor que antes (margen de ruido: ±10 %). Comprueba también el punto 5 del Review Focus: abre `#/3d/1071`, cambia el hash a `#/` y mira en la consola que la zona no se vuelve a descargar. Quita el worktree y libera los puertos.

- [ ] **Step 5: Guarda** — `git add index.html source/herramientas/mapa-importaciones.mjs source/src/test/indice.test.ts README.md && git commit -m "portada: título y textos de la calle 3D; fuera el preconnect al portal"`.
