# Zoom aéreo hacia donde se apunta — plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Desde el aire, acercarse hasta ~150 m hacia el punto bajo el ratón o los dedos, con recentrado al alejarse, y que «Bajar a la calle» y «Vista aérea» respeten dónde se está mirando.

**Architecture:** Las cuentas viven en un módulo puro nuevo, `src/calle/aire.ts` (cargable por los tests de Node, como `andar.ts`). `escena.ts` guarda `aireActual = { giro, zoom, centro }` y coloca la cámara alrededor de `centro`; `controles.ts` calcula el punto del suelo bajo el puntero y llama a `acercarHacia`; `VistaCalle.tsx` decide a qué cruce bajar.

**Tech Stack:** TypeScript, Three.js 0.188, React 19, `node --test --experimental-strip-types`.

**Spec:** `docs/superpowers/specs/2026-12-26-zoom-aereo-design.md`

## Global Constraints

- Rama `zoom-aereo`. Tests y build desde `source/`: `npm test`, `node build.mjs` (los `assets/` compilados van en el commit).
- Distancia mínima de la cámara al punto mirado: 150 m. Zoom máximo: 1,6 (relativo a la vista inicial, como hoy).
- `centro` nunca sale de la caja del barrio (`caja(zona.limite, 0)`).
- Arrastrar con un dedo sigue girando (alrededor de `centro`). Sin desplazar arrastrando, sin zoom por teclado.
- `controles.ts`, `escena.ts` y `VistaCalle.tsx` no se pueden cargar en los tests de Node (propiedades de parámetro, JSX, DOM): todo lo que se pruebe va en `aire.ts`.
- Puertos: `ccres comprobar|reservar|liberar puerto:<n>`.

## Review Focus

1. Pellizco con dos dedos: el punto de anclaje es el punto medio entre los dedos, no uno de ellos. → Task 1, Step 3 (`puntoMedio` en controles; comprobación manual en Task 2).
2. Rueda apuntando al cielo o por encima del horizonte (el rayo no corta el suelo): debe acercar hacia `centro`, no saltar. → test en Task 1 (`acercarHacia` con `punto = null`).
3. Pantalla muy pequeña o redimensionada (la vista inicial cambia): el zoom mínimo se recalcula y nunca pasa de 1. → test en Task 1 (`zoomMinimo`).
4. Acercar repetidamente hacia un punto fuera del barrio: `centro` se queda en el borde de la caja. → test en Task 1.
5. «Bajar a la calle» con la vista acercada sobre una zona sin cruces cerca: baja al cruce más cercano aunque esté lejos, nunca a nada. → test en Task 2 (`cruceMasCercano`).

---

### Task 1: Zoom hacia el punto, con límite de 150 m y recentrado

**Files:**
- Create: `source/src/calle/aire.ts`, `source/src/test/aire.test.ts`
- Modify: `source/src/calle/escena.ts` (`aireActual`, `poseAereaActual`, nuevo `distanciaAerea()` y `cajaZona`)
- Modify: `source/src/calle/controles.ts` (fuera `ZOOM`; `acercar(factor, x, y)`; rueda y pellizco)

**Interfaces:**
- Produces (en `aire.ts`):
  - `export const DISTANCIA_MINIMA = 150; export const ZOOM_MAXIMO = 1.6;`
  - `export type Aire = { giro: number; zoom: number; centro: Punto };`
  - `export function zoomMinimo(distanciaInicial: number): number` → `Math.min(1, DISTANCIA_MINIMA / distanciaInicial)`
  - `export function centroDeCaja(c: Caja): Punto`
  - `export function limitarCentro(centro: Punto, zoom: number, zMin: number, c: Caja): Punto` — encoge la caja alrededor de su centro por `s = clamp((1 − zoom) / (1 − zMin), 0, 1)` (si `zMin >= 1`, `s = 0`) y recorta `centro` a ella.
  - `export function acercarHacia(a: Aire, factor: number, punto: Punto | null, c: Caja, distanciaInicial: number): Aire` — `zoom' = clamp(a.zoom·factor, zMin, ZOOM_MAXIMO)`; `k = zoom'/a.zoom`; `centro' = punto ? punto + (a.centro − punto)·k : a.centro`; después `limitarCentro`. `giro` no cambia.
- Produces (en `escena.ts`): `aireActual: Aire` (empieza con `centro = centroDeCaja(cajaZona)`), `readonly cajaZona: Caja`, `distanciaAerea(): number` (distancia de la vista inicial para el aspecto actual, de `poseAerea`).
- `Caja` es el tipo de `datos/lib/plano.ts` (`[[x0, z0], [x1, z1]]`).

- [ ] **Step 1: Tests que fallan** en `aire.test.ts` (caja `C = [[-500, -500], [500, 500]]`, `D = 1000` → `zMin = 0.15`):
  - `zoomMinimo`: `zoomMinimo(1000) === 0.15`; `zoomMinimo(2500) === 0.06`; `zoomMinimo(100) === 1`.
  - `'acercar sin punto: hacia el centro, entre el mínimo y 1,6'`: desde `{ giro: 0.3, zoom: 1, centro: [0, 0] }`, factor 0.01 → `zoom === 0.15`, `centro` `[0, 0]`, `giro === 0.3`; factor 100 → `zoom === 1.6`.
  - `'acercar hacia un punto: ese punto se queda quieto'`: desde `zoom 1, centro [0, 0]`, factor 0.5 hacia `[200, 100]` → `zoom 0.5`, `centro` ≈ `[100, 50]`.
  - `'alejarse recentra: desde la vista inicial hacia fuera, centrado'`: desde `zoom 0.2, centro [400, 0]`, factor 5 hacia `[400, 0]` → `zoom 1`, `centro` `[0, 0]`.
  - `'a medio camino, el centro puede apartarse en proporción'`: desde `zoom 0.15, centro [480, 0]`, factor 2 sin punto → `zoom 0.3`, `centro[0]` ≈ `500·0.7/0.85` (411,76), `centro[1] === 0`.
  - `'hacia un punto fuera del barrio no sale de la caja'`: diez veces factor 0.8 hacia `[2000, 0]` desde `zoom 1, centro [0, 0]` → `centro[0] <= 500`, `zoom >= 0.15`.
  - `'con zoom mínimo 1 (pantalla diminuta) siempre centrado'`: `limitarCentro([300, 300], 1, 1, C)` → `[0, 0]`.
- [ ] **Step 2: Comprueba que fallan** — `node --test --experimental-strip-types src/test/aire.test.ts` → FAIL (no existe `aire.ts`).
- [ ] **Step 3: Implementa.**
  - `aire.ts` según Interfaces; comentario de cabecera en el estilo de `andar.ts`.
  - `escena.ts`: `aireActual: Aire`; en el constructor, `cajaZona = caja(zona.limite, 0)` y `centro = centroDeCaja(cajaZona)`. `poseAereaActual`: `mira = (centro.x, 0, centro.z)`; el desplazamiento de la cámara es el de `poseAerea` (`posicion − mira` de su resultado) × `zoom`, girado `giro`. `distanciaAerea()` = longitud de ese desplazamiento sin zoom.
  - `controles.ts`: borra `ZOOM`. `acercar(factor, x, y)`: calcula el punto del suelo con `this.rayo` (desde la cámara, como `impacto`) contra `new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)`; si no corta o queda detrás, `null`. Luego `escena.aireActual = acercarHacia(aireActual, factor, punto, escena.cajaZona, escena.distanciaAerea())` y `escena.aerea()`. La rueda pasa `e.clientX, e.clientY`; el pellizco, el punto medio de los dos punteros.
- [ ] **Step 4: Comprueba** — `npm test` → todos PASS.
- [ ] **Step 5: Guarda** — `node build.mjs`; `git add source/src/calle/aire.ts source/src/test/aire.test.ts source/src/calle/escena.ts source/src/calle/controles.ts assets/ && git commit` («aire: acercar hasta 150 m hacia donde se apunta, con recentrado al alejarse»).

### Task 2: Bajar y subir donde se está mirando, README y prueba en el navegador

**Files:**
- Modify: `source/src/calle/aire.ts`, `source/src/test/aire.test.ts`
- Modify: `source/src/calle/VistaCalle.tsx` (`bajar`; `cruceCentral` pasa a usar `cruceMasCercano`)
- Modify: `source/src/calle/escena.ts` (`subir`)
- Modify: `README.md` (viñeta «En el aire»)

**Interfaces:**
- Consumes: `Aire`, `limitarCentro`, `zoomMinimo`, `centroDeCaja` (Task 1); `escena.cajaZona`, `escena.distanciaAerea()`.
- Produces (en `aire.ts`): `export function cruceMasCercano<T extends { p: Punto }>(cruces: T[], p: Punto): T | null`; `export function vistaMovida(a: Aire, c: Caja): boolean` → `true` si `centro` está a más de 1 m de `centroDeCaja(c)`.

- [ ] **Step 1: Tests que fallan** en `aire.test.ts`:
  - `'cruceMasCercano'`: con `[{ id: 1, p: [0, 0] }, { id: 2, p: [100, 0] }]`, para `[80, 10]` → id 2; con `[]` → `null`; con un solo cruce a 900 m → ese.
  - `'vistaMovida'`: `centro [0, 0]` → false; `[0.5, 0]` → false; `[30, 0]` → true.
- [ ] **Step 2: Comprueba que fallan** — `node --test --experimental-strip-types src/test/aire.test.ts` → FAIL (no exportan).
- [ ] **Step 3: Implementa.**
  - `aire.ts`: las dos funciones.
  - `VistaCalle.tsx`: `cruceCentral(zona)` = `cruceMasCercano(zona.cruces, centroDeCaja(caja(zona.limite, 0)))`. En `bajar`, primero: si `vistaMovida(e.aireActual, e.cajaZona)`, baja al `cruceMasCercano(zona.cruces, e.aireActual.centro)`; si no, lo de hoy (última calle, cruce de la dirección o el central).
  - `escena.ts` `subir`: si `aireActual.zoom < 1`, antes de calcular la pose, `aireActual.centro = limitarCentro(calleActual.p, zoom, zoomMinimo(distanciaAerea()), cajaZona)`.
- [ ] **Step 4: Comprueba** — `npm test` → todos PASS.
- [ ] **Step 5: README** — «En el aire»: rueda o pellizco para acercar hasta unos 150 m, hacia donde apuntas; al alejarte la vista se recentra. Y que con la vista acercada, «Bajar a la calle» baja al cruce más cercano a lo que miras y «Vista aérea» sube encima de donde estás.
- [ ] **Step 6: Prueba en el navegador.** `node build.mjs`; sirve la raíz (`node herramientas/servir.mjs`, puerto reservado). Si el Chrome de depuración (MCP chrome-devtools) está libre: abre `/index.html`, simula ruedas (`WheelEvent` con `deltaY` negativo y `clientX/clientY` en una esquina del lienzo) hasta el mínimo, captura; comprueba que la esquina apuntada sigue bajo el puntero, que la cámara está a ~150 m (`escena` no es accesible: basta con la captura) y que alejar del todo vuelve a la vista inicial. Si no está libre, `herramientas/foto.sh '/index.html' …` y `'/index.html#/3d/1071'` para comprobar que nada se ha roto, y anótalo en el registro.
- [ ] **Step 7: Guarda** — `git add` lo tocado + `assets/` y commit («calle: bajar y subir donde se está mirando con la vista acercada»).
