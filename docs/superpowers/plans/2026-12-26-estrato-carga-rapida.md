# Estrato · carga rápida Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** que el mapa 2D y la calle 3D de Malasaña carguen mucho antes en un móvil medio, sin cambiar nada de lo que se ve.

**Architecture:** el mismo trabajo, más rápido y solo cuando hace falta: geometría escrita directamente en arrays tipados (comprobada bit a bit contra la implementación anterior, que se conserva en los tests), objetos y todo lo que la vista aérea no muestra montado después o al acercarse, fichero de zona compacto (versión 2), descargas en paralelo y caché de los cruces del 2D.

**Tech Stack:** TypeScript, React 19.2.3, Three.js 0.188.0 (esm.sh + import map con integrity), esbuild, Node 22 `--experimental-strip-types` + `node:test`, Chrome sin ventana (CDP) para medir.

**Spec:** `docs/superpowers/specs/2026-12-26-estrato-carga-rapida-design.md` (y, para todo lo demás, `docs/superpowers/specs/2026-12-24-estrato-calle-3d-design.md`).

## Global Constraints

- Nada visible cambia: ni geometría, ni colores, ni contornos, ni sombras, ni niebla, ni detalle. Toda geometría nueva se compara con la anterior en un test.
- Los 142 tests actuales siguen pasando (se adaptan solo los que leen el fichero de zona, para que lo expandan).
- Medir siempre con `source/herramientas/medir.mjs` a 390 × 844 a 2x, CPU 1× y 4×, con el puerto reservado con `ccres`.
- Objetivos (CPU 4×): vista aérea de `#/3d` en < 2,5 s; ninguna tarea > 0,7 s al cargar; ninguna > 0,3 s al aterrizar; `malasana.json` < 310 KB con gzip.
- El mapa 2D no descarga Three.js (lo comprueba `medir.mjs`).
- Nombres de trozos de esbuild fijos y sin trozo compartido entre `estrato.js` y `estrato-VistaCalle.js`.
- Textos en español; commits con los trailers de la sesión; `git commit` en una llamada aparte.

## Review Focus

- **Un trozo de objetos que no llega a montarse** (o se monta y queda invisible) al aterrizar o al cruzar el borde de un trozo andando: señales, farolas o semáforos que faltan. Test en la tarea 4.
- **Caché mezclada tras publicar**: código nuevo con `malasana.json` viejo (versión 1) o al revés durante los 10 minutos de caché de GitHub Pages. La web acepta las dos versiones. Test en la tarea 5.
- **Integrity de las precargas**: un `modulepreload` con una huella distinta de la del import map deja la página en blanco. Test en la tarea 6.
- **Caché de cruces rota** (JSON corrupto, almacenamiento lleno o bloqueado): debe caer a la red sin romper el 2D. Test en la tarea 7.
- **Geometría casi igual pero no igual** (orden de vértices, redondeo a float32, grupos o tramos desplazados): rompería el pegado del paso 3. Tests bit a bit en las tareas 2 y 3.

---

### Task 1: Medir de forma reproducible

**Files:**
- Create: `source/herramientas/medir.mjs`
- Modify: `source/herramientas/foto.sh`

- [ ] **Step 1:** `medir.mjs <ruta> [--cpu 1|4] [--visitas 1|2] [--salida f.json]`: lanza Chrome sin ventana con `--remote-debugging-port` (`PUERTO_CDP`, por defecto 9223) y perfil temporal, emula 390 × 844 a 2x y móvil, aplica el ritmo de CPU y navega a `http://127.0.0.1:${PUERTO:-8765}<ruta>`. Anota bytes por petición (`encodedDataLength`), tareas largas (`PerformanceObserver('longtask')`), cuándo aparece el botón «Bajar a la calle»/«Vista aérea» y si se pidió algún módulo de `three@`. Escribe un resumen legible y el JSON.
- [ ] **Step 2:** `foto.sh`: añade `--incognito` para que ninguna captura use la caché de la anterior.
- [ ] **Step 3:** Medir la línea de base con el código actual: `#/3d` a CPU 1× y 4×, `#/3d/1071` a 4× (tareas largas del aterrizaje) y `/index.html` a 1× y 4×. Expected: cifras del spec (±20 %). Anotarlas en el ledger. Capturas de referencia: `#/3d`, `#/3d/1071`, `?tinta=negro#/3d/1071`, `#/3d/414` en `scratchpad/fotos/antes/`.
- [ ] **Step 4: Commit.** `herramientas: medir la carga con Chrome sin ventana`

### Task 2: Edificios, calles, cebras y suelo con arrays tipados

**Files:**
- Modify: `source/src/calle/geometria.ts`
- Create: `source/src/test/referencia/geometria.ts` (copia literal de la versión actual, solo para los tests)
- Test: `source/src/test/rapida.test.ts`

**Interfaces:** las funciones públicas de `geometria.ts` no cambian de firma.

- [ ] **Step 1:** Copiar `geometria.ts` actual a `test/referencia/geometria.ts` (ajustando rutas). Test «geometría idéntica a la anterior»: para cada trozo de 200 m del fichero real, `geometriaEdificios`, `geometriaCalles` (calzada y peatonal), `geometriaCebras` y `geometriaSuelo` dan `position` y `normal` iguales (`deepEqual` de los `Float32Array`) a la referencia.
- [ ] **Step 2:** Ejecutar. Expected: PASS (la copia es idéntica: el test aún no prueba nada nuevo, pero fija la referencia).
- [ ] **Step 3:** Reescribir `Malla` con `Float32Array` que crecen al doble y escritura por índice (sin arrays temporales ni `push(...)`), con el mismo orden de vértices y el mismo criterio de giro. Ejecutar. Expected: PASS y `geometriaEdificios` de todo el fichero ≥ 3× más rápida (medir en el test con `performance.now()` e imprimirlo; no se afirma tiempo).
- [ ] **Step 4: Commit.** `calle: geometría de edificios y calles con arrays tipados`

### Task 3: Objetos desde plantillas

**Files:**
- Modify: `source/src/calle/objetos.ts`
- Create: `source/src/test/referencia/objetos.ts` (copia literal de la versión actual)
- Test: `source/src/test/rapida.test.ts`

**Interfaces:** `construirObjetos(pegables, atlas): TrozoObjetos` y `disponerPlacas` no cambian.

- [ ] **Step 1:** Test «objetos idénticos a los anteriores»: para cada trozo del fichero real, con un atlas de prueba que da celdas distintas por diseño, `cuerpo`, `caras` y `luces` tienen los mismos atributos (`position`, `normal`, `uv`, `canal`) bit a bit, los mismos `groups` y los mismos `tramosCuerpo` y `tramosCaras` que la referencia.
- [ ] **Step 2:** Ejecutar. Expected: PASS con la copia.
- [ ] **Step 3:** Reescribir: cada geometría base (cilindro lateral y tapa, caja, cono, círculo, plano, placa extruida y cara por diseño, luces por canal) se crea una vez, sin índice y con sus UV ya ajustadas, y se guarda en una caché por medidas. Cada pieza se copia en `Float32Array` crecientes aplicando su matriz con los mismos métodos de `Vector3` que usa Three (`applyMatrix4` y `applyNormalMatrix`), para que el redondeo sea el mismo. Sin `mergeGeometries` ni geometrías intermedias. Ejecutar. Expected: PASS y `construirObjetos` de todo el fichero ≥ 4× más rápida (impreso).
- [ ] **Step 4: Commit.** `calle: objetos desde plantillas`

### Task 4: Lo que la vista aérea no muestra, después

**Files:**
- Modify: `source/src/calle/grafico.ts`, `source/src/calle/escena.ts`, `source/src/calle/VistaCalle.tsx`, `source/src/calle/estilo.ts` (si el atlas pasa a ser diferido)
- Test: `source/src/test/grafico.test.ts`

**Interfaces:**
- `construirGrafico(zona, m)` ya no monta objetos ni fachadas: `objetos[i] = { caja, pegables, mallas: Mesh[] | null, tramosCuerpo, tramosCaras }` y `trazos` se calcula al pedirlo.
- `montarTrozoObjetos(g: Grafico, i: number, m: Materiales, atlas: Atlas): void` (idempotente).
- `Escena`: el atlas, los trozos de objetos cercanos, las fachadas y el mundo se crean tras el primer fotograma, en pasos de una tarea corta (`setTimeout`), o al hacer falta antes; al empezar un vuelo de bajada monta, uno por fotograma, los trozos a ≤ 150 m del destino; al aterrizar monta de golpe los que falten.
- `Escena.mundo(): Mundo` (perezoso).
- Calentamiento: tras el primer fotograma, `renderer.compileAsync` con `sol.castShadow = true` para tener listos los programas de la calle.

- [ ] **Step 1:** Tests en `grafico.test.ts`: «construirGrafico no monta objetos» (`mallas === null` en todos), «montarTrozoObjetos monta y es idempotente» (mismas mallas al llamarlo dos veces), «el presupuesto se cumple con todos los trozos montados» (el test de presupuesto actual, montando todos), «cada pegable está en exactamente un trozo».
- [ ] **Step 2:** Ejecutar. Expected: FAIL.
- [ ] **Step 3:** Implementar. Ejecutar. Expected: PASS.
- [ ] **Step 4:** Compilar y medir `#/3d` y `#/3d/1071` a 4×. Expected: vista aérea < 2,5 s, ninguna tarea > 0,7 s al cargar ni > 0,3 s al aterrizar. Capturas de `#/3d/1071`, `?tinta=negro#/3d/1071` y `#/3d/414` iguales a las de referencia (comparar con `compare -metric AE -fuzz 2%` y mirarlas; el estado de los semáforos puede variar). Prueba de humo de andar 3 s hacia otro trozo: los objetos del trozo nuevo aparecen.
- [ ] **Step 5: Commit.** `calle: objetos, fachadas y mundo al hacer falta`

### Task 5: Fichero de zona compacto (versión 2)

**Files:**
- Create: `source/datos/lib/compacto.ts`
- Modify: `source/datos/zona.ts` (escribe la versión 2), `source/src/calle/validar.ts`, `source/src/calle/VistaCalle.tsx`, los tests que leen el fichero (vía un ayudante `source/src/test/zonaReal.ts`)
- Test: `source/datos/test/compacto.test.ts`

**Interfaces:**
- `type ZonaCompacta = Omit<Zona, 'version' | 'edificios'> & { version: 2; edificios: number[][] }`, cada edificio `[plantas, x0, z0, dx1, dz1, …]` en decímetros enteros, sin repetir el primer vértice.
- `compactarZona(z: Zona): ZonaCompacta`, `expandirZona(x: Zona | ZonaCompacta): Zona` (la versión 1 pasa tal cual; los edificios expandidos tienen `id = 'edificio:<n>'`, la planta cerrada y `altura = r1(plantas × 3,2)` como en `montarZona`).
- `esZona` acepta versión 1 y 2 (antes de expandir).

- [ ] **Step 1:** Tests: «expandir(compactar(z)) es z salvo los id de edificios» con el fichero real; «la versión 1 pasa tal cual»; «esZona acepta 1 y 2 y rechaza 3»; «el fichero real compacto ocupa < 310 KB con gzip».
- [ ] **Step 2:** Ejecutar. Expected: FAIL.
- [ ] **Step 3:** Implementar; `datos/zona.ts` escribe `compactarZona(zona)` y su presupuesto se mide sobre lo escrito; regenerar con `npm --prefix source run datos:zona` y comprobar en un test de un solo uso (en el scratchpad) que `expandirZona(nuevo)` es el fichero anterior salvo los id. Expected: PASS y `malasana.json` < 310 KB con gzip.
- [ ] **Step 4:** Compilar, capturas iguales a las de referencia, consola limpia.
- [ ] **Step 5: Commit.** `datos: fichero de zona compacto (versión 2)`

### Task 6: Descargas en paralelo

**Files:**
- Modify: `source/herramientas/mapa-importaciones.mjs`, `index.html` (regenerado), `source/src/App.tsx`, `source/src/calle/VistaCalle.tsx`
- Test: `source/src/test/indice.test.ts`

- [ ] **Step 1:** Tests en `indice.test.ts`: «`three` y `react` apuntan al módulo final, no al que solo reexporta» (`/es2022/…mjs`); «cada `<link rel="modulepreload">` lleva la misma `integrity` que el import map»; «hay `preconnect` a esm.sh y a datos.madrid.es»; «ningún `modulepreload` estático de three» (el 2D no debe bajarlo). Los tests de una sola copia y de la CSP siguen.
- [ ] **Step 2:** Ejecutar. Expected: FAIL.
- [ ] **Step 3:** `mapa-importaciones.mjs` mapea `react`, `react-dom/client`, `three` y los addons a sus módulos finales de esm.sh, escribe `modulepreload` con `integrity` para los módulos de React y los `preconnect`. `App.tsx`: al entrar en `#/3d` empieza la descarga de la zona y añade `modulepreload` (con la `integrity` leída del import map) de los módulos de Three.js; `VistaCalle` recibe la promesa de la zona. Regenerar `index.html`. Ejecutar. Expected: PASS.
- [ ] **Step 4:** Compilar; medir `#/3d` a 4× y `/index.html`: el 2D sigue sin pedir `three@`; capturas sin errores de integridad.
- [ ] **Step 5: Commit.** `web: descargas en paralelo y precarga con integrity`

### Task 7: Cruces del 2D en caché

**Files:**
- Modify: `source/src/crossings.ts`, `source/src/App.tsx`
- Test: `source/src/test/crossings.test.ts` (crear si no existe)

**Interfaces:** `loadCrossings(opciones?: { almacen?: Storage | null; ahora?: () => number; descargar?: typeof fetch }): Promise<Crossing[]>`.

- [ ] **Step 1:** Tests con un almacén en memoria y una descarga falsa: «sin copia descarga y guarda»; «con copia de menos de 24 h no descarga»; «con copia vieja descarga y guarda»; «si la descarga falla usa la copia aunque sea vieja»; «copia corrupta o almacén que lanza: descarga sin romper»; «sin copia y sin red: error como ahora».
- [ ] **Step 2:** Ejecutar. Expected: FAIL.
- [ ] **Step 3:** Implementar con la clave `estrato.v1:cruces` (`{ fecha, lista }`). Ejecutar. Expected: PASS.
- [ ] **Step 4:** Medir `/index.html` dos visitas: la segunda no pide el CSV.
- [ ] **Step 5: Commit.** `mapa: cruces guardados en el navegador durante un día`

### Task 8: Medir otra vez, README y aviso

**Files:**
- Modify: `README.md`

- [ ] **Step 1:** Medir todo como en la tarea 1. Expected: objetivos del spec cumplidos; si alguno no, anotar la cifra y la causa en el ledger.
- [ ] **Step 2:** README: la tabla de antes y después, `medir.mjs`, el formato de zona versión 2, la caché de los cruces (y que el texto «se descarga cada vez» pasa a «como mucho una vez al día»).
- [ ] **Step 3:** `npm --prefix source test && npm --prefix source run build`. Expected: PASS y árbol limpio salvo el README.
- [ ] **Step 4: Commit.** `docs: carga rápida en el README`
- [ ] **Step 5:** Enviar al usuario la tabla de antes y después.
