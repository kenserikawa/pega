# Edificios con carácter y calle con vida: plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** que cada casa de Malasaña se lea como una casa distinta y que en la calle haya árboles, mobiliario, comercios, terrazas, balcones con cosas y palomas, sin más triángulos por fotograma ni más carga hasta ver el barrio.

**Architecture:** las fachadas se recomponen solo con tinta: `casas.ts` decide el estilo de cada parcela y sus vanos, y `trazos.ts` los dibuja con menos trazos que hoy. Lo demás sale de OpenStreetMap, preparado fuera de la web en `assets/zonas/malasana-vida.json`, que la web pide tras el primer fotograma y dibuja con una malla por trozo de 200 m y un solo material. Las palomas son lógica pura más una malla instanciada.

**Tech Stack:** TypeScript sin compilar para Node (`node --test --experimental-strip-types`), Three.js 0.188, esbuild. Sin dependencias nuevas.

**Spec:** `docs/superpowers/specs/2026-12-28-edificios-vida-design.md`

## Global Constraints

- Rama `edificios`, carpeta `/home/ken/Desktop/html/urban-sticker-edificios`. Sin push ni deploy. Un commit por asunto, en español y en minúscula.
- Sin dependencias nuevas y sin ficheros de imagen. Colores solo de `paleta.ts`: `BLANCO`, `SOMBRA`, `CANTO`, `CALZADA`, `TINTA`. Nunca `AMARILLO`.
- `geometriaEdificios` y `construirObjetos` no se tocan: sus pruebas contra `src/test/referencia/` siguen pasando.
- Presupuesto de tinta del barrio entero (zona real): trazos ≤ 798.866 en llano y ≤ 803.096 con relieve; cristales ≤ 124.533 en llano y ≤ 125.238 con relieve. Meta: 10 % menos de trazos.
- Topes por fotograma en los siete sitios de `ver.mjs`: triángulos ≤ antes; dibujos ≤ antes + 12.
- `escena.ts`: solo constructor, `unTrabajoDeFondo`, `pasoDeCalentar`, `listoEn`, `actualizarVisibles`, una línea en `fotograma` y una en `destruir`. `camara.ts` no se toca. `ajustes.ts`: un bloque `vida` al final.
- Nada de `Math.random` ni fechas en fachadas ni en el fichero de vida: todo sale de semillas.
- Lo guardado no cambia: claves `estrato.v2:<ruta>:pegado|graffiti|patrulla`.
- Cada tarea se cierra con `npm --prefix source test` en verde, `npm --prefix source run build` y commit (el commit, en una llamada aparte de las que cambian ficheros).
- Se importa de forma estática: un trozo aparte para el código de la vida obligaría a esbuild a sacar un trozo compartido con la calle, que hoy no existe. Se informa de los bytes que suma.

## Herramientas de medida (fuera del repositorio)

En `/tmp/claude-1000/s/955778592725/scratchpad/`: `ver.mjs` (capturas y cuentas en siete sitios), `poses.json`, `antes/` (copia servible de b2d80ff en el puerto 8842) y `cap/antes-*.png|json`. La rama se sirve en el 8841: `node source/herramientas/servir.mjs . 8841 --sin-cache`. Puertos 8841, 8842 y 9341 reservados con `ccres`.

- Cuentas y capturas: `node ver.mjs --puerto 8841 --etiqueta <parte>` y lo mismo con `--movil`.
- Carga: `PUERTO=8841 PUERTO_CDP=9341 node herramientas/medir.mjs '/index.html' --cpu 4 --visitas 2` desde `source/`, y con `--red lenta`.

## Review Focus

1. El fichero de vida no llega (404, JSON roto, descarga colgada): el juego sigue sin vida y la bajada no espera más de 2,5 s. Test en la tarea 6.
2. Fachadas raras de la zona real (un solo vano, una planta, cuesta fuerte, parcela con cientos de metros): ningún trazo ni cristal fuera de su pared, ningún número no finito. Test en la tarea 2.
3. La vida llega con el jugador o un peatón dentro de un obstáculo: sale empujado y no se queda atascado. Test en la tarea 5.
4. Alguien cambia las fachadas y no regenera el fichero: los locales ya no caen en vanos comerciales. Test en la tarea 7 contra el fichero publicado.
5. «Reducir movimiento»: sin palomas, y la vida no mantiene despierto el bucle de dibujo. Test en la tarea 8.

---

### Task 1: La casa y sus vanos (`casas.ts`)

**Files:**
- Create: `source/src/calle/casas.ts`
- Test: `source/src/test/casas.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export type Hueco = 'balcon' | 'corrido' | 'ventana' | 'mixto';
  export type Alta = 'ventanal' | 'franja';
  export type Bajo = 'portal' | 'escaparate' | 'persiana' | 'reja';
  export type Casa = { semilla: number; vano: number; hueco: Hueco; alta: Alta; comercial: boolean; cornisa: 1 | 2; arco: boolean };
  export type Vano = { centro: number; ancho: number; bajo: Bajo };   // metros desde `a`
  export const PLANTAS_ALTA = 10, METROS_POR_PORTAL = 35;
  export function hash(texto: string): number;              // el FNV de trazos.ts, movido aquí
  export function azar(semilla: number): () => number;      // el mulberry de trazos.ts, movido aquí
  export function parcela(id: string): string;              // quita `_partN`
  export function casaDe(parcela: string): Casa;
  export function repartirPortales(largos: number[]): number[];
  export function vanosDe(f: { a: Punto; b: Punto; semilla: number; casa: Casa; portales: number }): Vano[];
  ```

- [ ] **Step 1: tests que fallan**, en `casas.test.ts`:
  - `parcela('catastro:0049801VK4704G_part10') === 'catastro:0049801VK4704G'`; un id sin `_part` queda igual.
  - `casaDe` es determinista y `vano ∈ {2.8, 3.2, 3.7}`.
  - Sobre 2.000 parcelas sintéticas (`'p' + i`): comerciales entre 65 % y 75 %; cada `Hueco` aparece; `arco` entre 20 % y 30 %.
  - `repartirPortales([33])` → `[1]`; `[10, 20]` → `[0, 1]`; `[40, 40]` → `[1, 1]`; `[300]` → `[9]`; la suma es siempre `max(1, round(total / 35))`; `[]` → `[]`.
  - `vanosDe`: los centros caen dentro de `[0, L]`, `ancho × n === L`, hay exactamente `portales` vanos `'portal'` (o `n` si `portales > n`), una casa no comercial solo da `'portal'` y `'reja'`, y una comercial nunca da `'reja'`.
- [ ] **Step 2:** `cd source && node --test --experimental-strip-types src/test/casas.test.ts` → falla (no existe el módulo).
- [ ] **Step 3: implementar `casas.ts`.** Proporciones del spec. `repartirPortales`: reparto proporcional (el siguiente portal va a la fachada con mayor `largo / (portales + 1)`; empate, la primera). `vanosDe`: `n = max(1, round(L / casa.vano))`; los portales, en `floor((k + 0.5) · n / portales)`, con un vano de corrimiento por semilla si `portales === 1` y `n ≥ 4`; el resto, por `azar(f.semilla)`: en casa comercial 75 % `'escaparate'` y 25 % `'persiana'`; si no, `'reja'`.
- [ ] **Step 4:** el mismo comando → pasa.
- [ ] **Step 5:** commit `fachadas: cada parcela es una casa, con su estilo y sus vanos`.

### Task 2: Fachadas recompuestas (`trazos.ts`)

**Files:**
- Modify: `source/src/calle/trazos.ts` (`Fachada`, `fachadasACalle`, `escribirTrazos`)
- Modify: `source/src/test/trazos.test.ts`, `source/src/test/rapida.test.ts` (test «trazos idénticos a la referencia»), `source/src/test/terreno.test.ts` (test «fachadas en cuesta»)
- Create: `source/src/test/tinta.test.ts`

**Interfaces:**
- Consumes: todo lo de la tarea 1.
- Produces: `Fachada` gana `casa: Casa` y `portales: number`. `fachadasACalle`, `trazosFachada`, `cristalesFachada`, `crearTrazos`, `crearCristales`, `CAPA_TRAZOS`, `FUERA`, `FUERA_CRISTAL`, `ANCHO_TRAZO` y `Cristal` no cambian de firma. `bajo: true` solo en `'escaparate'`.

Medidas de partida (m; `h`, la acera en el vano; `y0`, el suelo de la planta; `c`, el centro del vano):
- portal: `c ± 0,75`, de `h` a `h + 2,8`; montante a `h + 2,25`; línea central de `h` a `h + 2,25`; con `arco`, el dintel son tres tramos que suben de `h + 2,45` a `h + 2,8`.
- escaparate: `c ± min(1,1, ancho/2 − 0,25)`, de `h + 0,15` a `h + 2,6`, con una línea a `h + 2,15`. Su cristal, el rectángulo entero.
- persiana echada: el mismo rectángulo con tres líneas horizontales; sin cristal.
- reja: `c ± 0,55`, de `h + 1,0` a `h + 2,4`, con dos barrotes; cristal no `bajo`; zócalo a `h + 0,9` a lo ancho del vano.
- balcón: como hoy (hueco `c ± 0,5` de `y0 + 0,45` a `y0 + 2,6`; barandilla a `y0 + 1,05` y losa a `y0 + 0,08`, `c ± 0,72`).
- corrido: los huecos del balcón; barandilla y losa, una vez por planta, del primer vano al último.
- ventana: `c ± 0,5` de `y0 + 1,0` a `y0 + 2,5`; alféizar `c ± 0,62` a `y0 + 0,95`.
- mixto: balcón, salvo la última planta, que es ventana.
- con `f.plantas ≥ PLANTAS_ALTA`: `'ventanal'` (`c ± (ancho/2 − 0,45)` de `y0 + 0,9` a `y0 + 2,5`, con parteluz) o `'franja'` (dos líneas por planta de `0,3` a `L − 0,3`, a `y0 + 0,95` y `y0 + 2,45`, un montante por borde de vano y un solo cristal por planta).
- persiana a medio bajar (15 %): una línea entre el 30 % y el 60 % del hueco desde arriba, y el cristal acaba en ella. Bajada del todo (5 %): dos líneas, sin cristal. No en `'franja'`.
- cornisa: a 0,2 m bajo el tejado, de `0` a `L`; con `cornisa === 2`, otra a 0,45.
- imposta: con dos plantas o más y la acera a menos de 0,3 m de desnivel a lo largo de la fachada, a `base + 3,08`, de `0` a `L`.

El trato de las cuestas de hoy (`h` de la puerta, `primera`) se mantiene tal cual.

- [ ] **Step 1: tests que fallan.**
  - `tinta.test.ts`, con `zonaReal()`, en llano y con `terrenoDe(zona)`:
    - `trazos ≤ 798866` (llano) y `≤ 803096` (relieve); `cristales ≤ 124533` y `≤ 125238`. Imprime las cifras y el tanto por ciento respecto a hoy.
    - cada casa (parcela) con fachada a la calle tiene al menos un portal entre todas sus fachadas.
    - todo trazo y todo cristal es finito y queda dentro de su pared: `−0,01 ≤ s ≤ L + 0,01` y `y` entre la cota más baja de la fachada `− 0,05` y el tejado (Review Focus 2).
    - `fachadasACalle` dos veces da trazos idénticos.
    - `crearTrazos(g)` lleva exactamente `trazosFachada` de cada fachada, en orden, y `crearCristales(g)` tantos rectángulos como `cristalesFachada` (sustituye a la comparación con la referencia en `rapida.test.ts`, que se borra junto con su `import`).
  - `trazos.test.ts`: se reescriben «3 vanos…» y «un cristal por ventana…» con una fachada de 9,6 m y casa fijada a mano (`{ ...casaDe('x'), vano: 3.2, hueco: 'balcon', comercial: true, cornisa: 1, arco: false }`, `portales: 1`): 3 vanos, 1 portal, 2 bajos comerciales, 6 huecos; los escaparates son los únicos `bajo`; con `hueco: 'ventana'` los cristales miden 1 × 1,5 m; con `'corrido'` hay 2 líneas de `c0 − 0,72` a `c2 + 0,72` por planta. El resto de tests del fichero no cambia.
  - `terreno.test.ts` «fachadas en cuesta»: mismas comprobaciones de altura (nada bajo la acera, fila de ventanas en el lado bajo por encima de `suelo + 2,8`), con `bajos ≥ 15` en vez de 19 y la línea que identifica la planta según el estilo de la casa de esa prueba.
- [ ] **Step 2:** `cd source && node --test --experimental-strip-types src/test/tinta.test.ts src/test/trazos.test.ts src/test/terreno.test.ts src/test/rapida.test.ts` → fallan los nuevos.
- [ ] **Step 3: implementar.** `fachadasACalle` agrupa las fachadas por `parcela(e.id)`, llama a `repartirPortales` con sus largos y rellena `casa` y `portales`; el orden de salida no cambia. `escribirTrazos` recorre `vanosDe(f)`. `hash` y `azar` se importan de `casas.ts`. Si el presupuesto no cuadra, se bajan los porcentajes de balcón, no las cornisas.
- [ ] **Step 4:** `npm --prefix source test` → todo verde. Apuntar trazos y cristales.
- [ ] **Step 5:** `npm --prefix source run build`; `node ver.mjs --puerto 8841 --etiqueta fachadas` y con `--movil`; mirar las siete capturas junto a las de `antes`; ajustar medidas y proporciones hasta que las casas se distingan y la calle no se ensucie; comprobar los topes.
- [ ] **Step 6:** commit `fachadas: un portal por casa, huecos por estilo, cornisa, imposta y persianas, con menos trazos`.

### Task 3: Balcones con vida (`trazos.ts`)

**Files:**
- Modify: `source/src/calle/trazos.ts`, `source/src/test/trazos.test.ts`, `source/src/test/tinta.test.ts`

**Interfaces:**
- Consumes: tareas 1 y 2.
- Produces: `export type Adorno = 'macetas' | 'aire' | 'toldo' | 'ropa'` y `export function adornoDe(rnd: number, hueco: Hueco | Alta, ultimoVano: boolean): Adorno | null` en `casas.ts`, pura, para poder probarla.

Proporciones de partida: macetas 6 % (solo con barandilla: `'balcon'`, `'corrido'` y las plantas con balcón de `'mixto'`), aire 3 % (junto al hueco, 0,7 × 0,45 m), toldo 4 % (el cristal acaba donde empieza el toldo), ropa 2 % (de este hueco al del vano siguiente; nunca en el último vano ni en `'franja'` o `'ventanal'`).

- [ ] **Step 1: tests que fallan:** `adornoDe` nunca da `'ropa'` con `ultimoVano`, ni `'macetas'` con `'ventana'`, ni nada con `'franja'`; sobre 10.000 tiradas con `'balcon'` cada adorno sale dentro de ±1,5 puntos de su proporción. `tinta.test.ts` sigue dentro del presupuesto y ningún trazo sale de su pared.
- [ ] **Step 2:** ejecutar los dos ficheros → falla `adornoDe`.
- [ ] **Step 3: implementar** `adornoDe` y su dibujo en `escribirTrazos`: macetas, dos abanicos de tres trazos sobre la barandilla; aire, caja con una línea; toldo, dos lados inclinados y el borde; ropa, cuerda en dos tramos con tres prendas en U.
- [ ] **Step 4:** `npm --prefix source test` → verde.
- [ ] **Step 5:** build, `ver.mjs --etiqueta balcones` (escritorio y móvil), mirar y ajustar; topes.
- [ ] **Step 6:** commit `fachadas: macetas, ropa tendida, toldos y aparatos de aire en algunos balcones`.

### Task 4: El fichero de vida (datos)

**Files:**
- Create: `source/datos/lib/vida.ts` (tipos y formato compacto; lo importa también la web), `source/datos/lib/montarVida.ts` (de OSM a vida; solo Node), `source/datos/vida.ts` (guion), `source/datos/test/vida.test.ts`, `assets/zonas/malasana-vida.json`
- Modify: `source/package.json` (script `datos:vida`)

**Interfaces:**
- Consumes: `vanosDe`, `Fachada`, `fachadasACalle` (los locales van en la tarea 7; aquí `locales` y `mesas` salen vacíos).
- Produces, en `datos/lib/vida.ts`:
  ```ts
  export const TIPOS_LOCAL = ['bar', 'cafe', 'restaurante', 'tienda', 'alimentacion', 'ropa', 'libros', 'farmacia', 'peluqueria'] as const;
  export type TipoLocal = (typeof TIPOS_LOCAL)[number];
  export type Orientado = { p: Punto; rumbo: number };      // rumbo en radianes, múltiplo exacto de un grado
  export type Local = Orientado & { tipo: TipoLocal; terraza: boolean };
  export type DatosVida = { version: 1; arboles: Punto[]; bancos: Orientado[]; papeleras: Punto[]; metros: Punto[]; buses: Punto[]; bicis: Orientado[]; fuentes: Punto[]; locales: Local[]; mesas: Orientado[] };
  export type VidaCompacta = { version: 1; arboles: number[]; bancos: number[]; papeleras: number[]; metros: number[]; buses: number[]; bicis: number[]; fuentes: number[]; locales: number[]; mesas: number[] };
  export function compactarVida(v: DatosVida): VidaCompacta;   // decímetros enteros, cada punto como diferencia con el anterior; rumbo en grados enteros; local: [dx, dz, grados, tipo + 16·terraza]
  export function expandirVida(x: unknown): DatosVida;         // lanza si no es una VidaCompacta
  export const gradosARumbo = (g: number): number => (g * Math.PI) / 180;
  ```
  y en `datos/lib/montarVida.ts`:
  ```ts
  export type ElementoOsm = { type: string; id: number; lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Record<string, string> };
  export const REGLAS = { aLaAcera: 1.5, pared: 1.0, poste: 0.8, ejePeatonal: 1.5, vano: 12 };
  export function montarVida(osm: { elements: ElementoOsm[] }, zona: Zona): { vida: DatosVida; quitados: Record<string, number> };
  export function validarVida(v: DatosVida, zona: Zona): string[];
  ```

- [ ] **Step 1: tests que fallan** (`datos/test/vida.test.ts`, con una zona pequeña hecha a mano: un edificio, una calle con calzada, una peatonal y sus aceras):
  - `expandirVida(compactarVida(v))` es `deepEqual` a `v`; `expandirVida({})`, `expandirVida(null)` y una lista con un número de menos lanzan.
  - un árbol dentro del edificio se quita; uno fuera del límite se quita; uno en la calzada a 1 m de la acera se lleva a la acera; uno a 3 m se quita; uno a 0,5 m de una pared se quita o se aparta hasta 1 m; uno a 1 m del eje de la peatonal se quita. `quitados.arboles` cuenta los quitados.
  - dos árboles en el mismo punto dejan uno; un árbol a 0,3 m de un pegable de la zona se quita.
  - un banco con `direction=90` mira al este (`rumbo === gradosARumbo(90)`); sin etiqueta, mira al eje de la calle más cercana.
  - `validarVida` da problemas con un punto fuera del límite o dentro de un edificio, y ninguno con la salida de `montarVida`.
  - el orden de salida no depende del orden de entrada (se ordena por `x`, luego `z`).
- [ ] **Step 2:** `cd source && node --test --experimental-strip-types datos/test/vida.test.ts` → falla.
- [ ] **Step 3: implementar** `vida.ts` y `montarVida.ts`. Coordenadas con `lonLatAUtm` y `aLocal` de `datos/lib/geo.ts`, redondeadas a decímetros. «En acera o peatonal» con `dentroDePoligono` de `plano.ts` sobre `zona.aceras` y `zona.peatonales`.
- [ ] **Step 4: el guion `datos/vida.ts`:** si no existe `datos/crudo/osm-vida.json`, lo descarga de Overpass (`https://overpass-api.de/api/interpreter`, caja `40.4193,-3.7170,40.4313,-3.6998`, `User-Agent: estrato-datos/1.0`; nodos `natural=tree`, `amenity` en `bench|waste_basket|bicycle_parking|drinking_water|fountain|bar|pub|cafe|ice_cream|restaurant|fast_food|pharmacy`, `railway=subway_entrance`, `highway=bus_stop`, `shop=*`; `out tags center qt`). Lee `assets/zonas/malasana.json` con `expandirZona`, monta, valida, escribe `assets/zonas/malasana-vida.json` e imprime cuántos hay y cuántos se han quitado de cada clase, y los bytes con gzip. Falla, sin escribir, con problemas de validación o más de 40.000 bytes con gzip. Script `"datos:vida": "node --experimental-strip-types datos/vida.ts"`.
- [ ] **Step 5:** `npm --prefix source run datos:vida` → escribe el fichero; añadir a `vida.test.ts` un test que lee el fichero publicado, lo expande y lo valida contra `zonaReal()`.
- [ ] **Step 6:** `npm --prefix source test` → verde. Commit `vida: árboles y mobiliario de openstreetmap en un fichero aparte`.

### Task 5: Obstáculos en el mundo (`mundo.ts`)

**Files:**
- Modify: `source/src/calle/mundo.ts` (tipo `Celda`, una línea en `empujar`, función nueva al final)
- Test: `source/src/test/mundo.test.ts` (tests nuevos al final)

**Interfaces:**
- Produces:
  ```ts
  export type Obstaculo = { p: Punto; r: number };   // r: radio del objeto, en metros
  export function ponerObstaculos(m: Mundo, lista: Obstaculo[]): void;
  ```
  El cuerpo se queda a `r + (poste − 0,07)` del centro, donde `poste` es el segundo radio de `empujar` (0,07 es el grosor de un poste de señal).

- [ ] **Step 1: tests que fallan:** con la zona de prueba y un obstáculo de `r = 0,3` en una acera despejada: `moverCuerpo` hacia él se para a `0,3 + 0,28` m o más y, empujando en diagonal, lo rodea y sigue; `moverCuerpo(m, centroDelObstaculo, [0, 0])` devuelve un punto fuera (Review Focus 3); `pegadoAPoste(m, p)` junto al obstáculo sigue siendo `false`; `poseCruce` y `puntoDeAcera` dan lo mismo antes y después de `ponerObstaculos`; `alrededor(m, p, 10)` conserva el obstáculo.
- [ ] **Step 2:** `cd source && node --test --experimental-strip-types src/test/mundo.test.ts` → fallan los nuevos.
- [ ] **Step 3: implementar.** `Celda.obstaculos?: Obstaculo[]`; en `empujar`, tras los postes: `for (const o of c?.obstaculos ?? []) fuera(o.p, o.r + poste - 0.07);`; `ponerObstaculos` los reparte con `enCeldas` en la caja de radio `r + 0,5`.
- [ ] **Step 4:** el fichero entero y `npm --prefix source test` → verde. Sin commit propio: va con la tarea 6.

### Task 6: Árboles y mobiliario en la web

**Files:**
- Create: `source/src/calle/mobiliario.ts`, `source/src/calle/vida.ts`, `source/src/test/mobiliario.test.ts`, `source/src/test/vida.test.ts`
- Modify: `source/src/calle/escena.ts` (los enganches), `source/src/calle/ajustes.ts` (bloque `vida`)

**Interfaces:**
- Consumes: `DatosVida`, `expandirVida`; `Obstaculo`, `ponerObstaculos`; `Grafico`, `LADO_TROZO`, `distanciaACaja`, `masCercanoPendiente` de `grafico.ts`; `agrupar` de `geometria.ts`; `dosTonos` de `estilo.ts`.
- Produces:
  ```ts
  // mobiliario.ts
  export function geometriaVida(d: DatosVida, t: Terreno): THREE.BufferGeometry;   // sin índice: position, normal, color (3) y uv (2); todo lo que no es pictograma apunta a UV_BLANCO
  export const UV_BLANCO: [number, number];
  export function obstaculosVida(d: DatosVida): Obstaculo[];
  // vida.ts
  export const AJUSTES_VIDA = AJUSTES.vida;
  export class Vida {
   readonly raiz: THREE.Group;
   readonly pruebas: THREE.Object3D[];            // mallas de un triángulo, ocultas, con los materiales nuevos
   constructor(g: Grafico, descargar?: () => Promise<Response>, ahora?: () => number);
   trabajar(cerca: Punto, mundo: Mundo | null): boolean;   // un trabajo de fondo; true si hizo algo
   listaEn(p: Punto): boolean;                    // true también si falló o si han pasado AJUSTES.vida.espera segundos desde la primera pregunta
   ver(p: Punto | null): void;                    // null: vista aérea, no se ve nada
   animar(ahora: number, jugador: { p: Punto; v: Punto } | null, camara: THREE.Camera): boolean;   // false hasta la tarea 8
   destruir(): void;
  }
  ```
  `AJUSTES.vida = { vista: 150, espera: 2.5 }` (la tarea 8 le añade `palomas`).

Formas de partida: árbol con tronco de 6 caras (radio 0,14, de 2,6 a 3,4 m) en `BLANCO`, copa de dos o tres bultos (icosaedro de detalle 1 con normales radiales) desde 3 m, de 6 a 9 m de alto, en `SOMBRA`, y alcorque de 1 × 1 m en `CALZADA` a 1 cm del suelo; tres tallas y giro por `hash` de la posición. Banco de 1,8 m (asiento, respaldo y dos patas). Papelera: cilindro de 0,25 × 0,8 m sobre un pie. Boca de metro: poste de 3,2 m con un rombo en `TINTA`. Parada: poste de 2,6 m con bandera en `CANTO`. Aparcabicis: tres arcos. Fuente: columna de 1 m. Radios de choque: tronco 0,2; papelera, poste y fuente 0,25; banco, tres de 0,35 en fila; aparcabicis, dos de 0,3.

- [ ] **Step 1: tests que fallan.**
  - `mobiliario.test.ts`: `geometriaVida` de un árbol tiene menos de 400 triángulos, su caja va de la cota del suelo a entre 6 y 9 m, y todos los colores son de la paleta; con datos vacíos, 0 vértices; con relieve, cada objeto apoya en `t.cota` de su punto; misma entrada, mismos bytes; `obstaculosVida` da 1 por árbol y 3 por banco.
  - `vida.test.ts` (con `descargar` y `ahora` de mentira): antes de `trabajar`, `listaEn` es `false`; con una respuesta 404, con JSON roto y con una promesa rechazada, `listaEn` pasa a `true`, `raiz` queda vacía y no se lanza nada (Review Focus 1); con una descarga que no acaba, `listaEn` es `true` cuando `ahora()` avanza 2,5 s; con datos buenos, `trabajar` monta primero el trozo más cercano a `cerca`, un trozo sin objetos no crea malla, y `ver(null)` lo oculta todo; con `mundo`, los obstáculos se ponen una sola vez; `animar` devuelve `false`.
- [ ] **Step 2:** ejecutar los dos ficheros → fallan.
- [ ] **Step 3: implementar `mobiliario.ts` y `vida.ts`.** El material: `MeshToonMaterial({ gradientMap: dosTonos(), vertexColors: true, map })`, con `map` una textura de un píxel blanco hasta la tarea 7. Plantillas de geometría hechas una vez, como en `objetos.ts`. Cada malla da y recibe sombra, con `matrixAutoUpdate = false` y `computeBoundingSphere()` al montar.
- [ ] **Step 4: enganches en `escena.ts`:**
  - constructor: `this.vida = new Vida(this.grafico); this.escena.add(this.vida.raiz, ...this.vida.pruebas);`
  - `unTrabajoDeFondo`: tras los trazos del foco y otra vez antes del `return false` final, `if (this.vida.trabajar(foco ?? this.centro(), this.mundoHecho)) return true;`
  - `pasoDeCalentar`: `this.vida.pruebas` se suman a `ocultos`.
  - `listoEn`: `&& this.vida.listaEn(p)`.
  - `actualizarVisibles`: `this.vida.ver(this.modo === 'calle' ? this.calleActual.p : null);`
  - `fotograma`, junto a `this.posteres.animar(ahora)`: `if (this.vida.animar(ahora, this.modo === 'calle' ? this.jugador : null, this.camara)) this.pedirDibujo();`
  - `destruir`, junto a `this.carteles?.destruir()`: `this.vida.destruir();`
- [ ] **Step 5:** `npm --prefix source test` → verde. Build. `ver.mjs --etiqueta arboles` (escritorio y móvil): mirar sobre todo `dos-de-mayo`, `alberto-aguilera` y `san-ildefonso`; ajustar formas y tonos; topes. Recorrer a pie con `jugar` de teclas (W sostenida) un tramo con árboles para ver que se rodean.
- [ ] **Step 6:** `medir.mjs` de la portada (`--cpu 4 --visitas 2`, y `--red lenta`) contra el 8842: el tiempo hasta ver el barrio y lo transferido antes de verlo, como antes.
- [ ] **Step 7:** commit `vida: árboles, bancos, papeleras, metro, paradas, aparcabicis y fuentes a pie de calle, con choques`.

### Task 7: Comercios y terrazas

**Files:**
- Create: `source/src/calle/pictogramas.ts`, `source/src/test/pictogramas.test.ts`
- Modify: `source/datos/lib/montarVida.ts`, `source/datos/test/vida.test.ts`, `source/src/calle/mobiliario.ts`, `source/src/test/mobiliario.test.ts`, `source/src/calle/vida.ts`, `assets/zonas/malasana-vida.json`

**Interfaces:**
- Consumes: `fachadasACalle` y `vanosDe` (el guion); `TIPOS_LOCAL`.
- Produces:
  ```ts
  // pictogramas.ts
  export const ATLAS_PICTOS = { columnas: 4, filas: 4, celda: 64 };   // 256 × 256; la última celda, blanca
  export function uvPictograma(tipo: TipoLocal | null): [u0: number, v0: number, u1: number, v1: number];   // null: la celda blanca
  export function dibujarPictogramas(): HTMLCanvasElement;            // solo navegador
  export function tipoDeLocal(tags: Record<string, string>): TipoLocal | null;   // pura; la usa el guion
  ```
  `UV_BLANCO` pasa a ser el centro de `uvPictograma(null)`.

Reglas: cada local va al vano `'escaparate'` o `'persiana'` libre más cercano, a 12 m como mucho del nodo; se guarda el centro del vano en la pared y `rumbo` hacia fuera. Mesas: hasta 3 por terraza, a 0,8 m de la pared, cada 1,8 m a lo largo de la fachada desde el local; cada una exige que el punto a 2,3 m de la pared siga en acera o peatonal, y las reglas de la tarea 4. Toldo: 2,4 m de ancho como mucho (o el vano menos 0,3), sale 0,9 m, de 2,65 m en la pared a 2,3 m en el borde, con faldón de 0,18 m; a rayas `CANTO` y `BLANCO` en `bar`, `cafe` y `restaurante`, liso `SOMBRA` en el resto; dos caras. Banderola: placa de 0,5 × 0,5 × 0,04 m, perpendicular a la pared, con el centro a 3,05 m de alto y a 0,45 m de la pared, pictograma por las dos caras; no se pone a menos de 1,2 m de un cartel de calle (`CARTEL.y = 3`) ni de una señal de pared. Mesa: tablero redondo de 0,6 m a 0,72 m de alto y dos sillas; radio de choque 0,35.

- [ ] **Step 1: tests que fallan.**
  - `pictogramas.test.ts`: cada tipo tiene una celda distinta dentro de `[0, 1]`; `uvPictograma(null)` es la última; `tipoDeLocal({ amenity: 'bar' }) === 'bar'`, `{ amenity: 'pub' }` → `'bar'`, `{ amenity: 'ice_cream' }` → `'cafe'`, `{ amenity: 'fast_food' }` → `'restaurante'`, `{ amenity: 'pharmacy' }` → `'farmacia'`, `{ shop: 'bakery' }` → `'alimentacion'`, `{ shop: 'shoes' }` → `'ropa'`, `{ shop: 'books' }` → `'libros'`, `{ shop: 'hairdresser' }` → `'peluqueria'`, `{ shop: 'bicycle' }` → `'tienda'`, `{ amenity: 'bench' }` → `null`.
  - `datos/test/vida.test.ts`: un local a 3 m de una fachada comercial cae en el centro de un vano `'escaparate'` o `'persiana'`; dos locales en el mismo sitio ocupan dos vanos distintos; frente a una casa de viviendas sin vano comercial a 12 m, se quita; una terraza en una acera de 4 m da mesas y en una de 1,5 m, ninguna.
  - contra el fichero publicado y `zonaReal()`: cada local está a menos de 5 cm del centro de un vano comercial de `fachadasACalle` (Review Focus 4).
  - `mobiliario.test.ts`: un local da toldo y banderola; las caras de la banderola llevan las UV de su tipo y el resto de la malla `UV_BLANCO`; nada del toldo baja de 2,1 m sobre la acera.
- [ ] **Step 2:** ejecutar los tres ficheros → fallan.
- [ ] **Step 3: implementar** `pictogramas.ts` (dibujos de trazo grueso en `TINTA` sobre blanco: jarra, taza, cubiertos, bolsa, cesta, percha, libro, cruz y tijeras), los locales y las mesas en `montarVida.ts`, y toldos, banderolas y mesas en `mobiliario.ts`. En `vida.ts`, el `map` del material pasa a ser `new THREE.CanvasTexture(dibujarPictogramas())` cuando hay `document`.
- [ ] **Step 4:** `npm --prefix source run datos:vida`; `npm --prefix source test` → verde.
- [ ] **Step 5:** build; `ver.mjs --etiqueta comercios` (escritorio y móvil): mirar `espiritu-santo`, `la-palma` y `fuencarral`; ajustar; topes. Con el juego, entrar en «Pintar» bajo un toldo y comprobar que la zona se ve entera.
- [ ] **Step 6:** commit `vida: toldos y banderolas en los locales de openstreetmap, y mesas donde hay terraza`.

### Task 8: Palomas

**Files:**
- Create: `source/src/calle/palomas.ts` (lógica pura), `source/src/calle/bandada.ts` (malla), `source/src/test/palomas.test.ts`, `source/src/test/bandada.test.ts`
- Modify: `source/src/calle/vida.ts` (`animar`, `pruebas`, `destruir`), `source/src/test/vida.test.ts`, `source/src/calle/ajustes.ts`

**Interfaces:**
- Consumes: `Mundo`, `libre`, `sobreCalzada`, `alturaSuelo`, `vistaLibre`, `puntosDeAcera` de `mundo.ts`; los bancos, fuentes y árboles de `DatosVida` como anclas.
- Produces:
  ```ts
  // palomas.ts
  export type Paloma = { id: number; p: Punto; y: number; rumbo: number; estado: 'pica' | 'anda' | 'vuela'; t: number; fase: number };
  export class Palomas {
   constructor(m: Mundo, anclas: Punto[], azar?: () => number);
   avanzar(dt: number, yo: { p: Punto; v: Punto }, seVe: (p: Punto) => boolean): Paloma[];
   vaciar(): void;
  }
  // bandada.ts
  export const PIEZAS_POR_PALOMA = 5;      // cuerpo, cabeza, dos alas y cola
  export class Bandada {
   readonly malla: THREE.InstancedMesh;    // una sola geometría (octaedro) y el sombreado de dos tonos; capacidad para AJUSTES.vida.palomas.maximo palomas
   poner(palomas: Paloma[]): void;
   destruir(): void;
  }
  ```
  `AJUSTES.vida.palomas = { bandadas: 3, min: 3, max: 7, maximo: 21, lejos: 40, cerca: 12, susto: 3.5, sustoCorriendo: 5, corriendo: 4, vuelo: 2.5, sube: 14, descanso: [8, 20] }`.

- [ ] **Step 1: tests que fallan** (`palomas.test.ts`, con azar de semilla y `seVe` de mentira):
  - con el jugador quieto y lejos, tras 30 s hay entre 1 y 3 bandadas de 3 a 7, todas a entre 12 y 40 m, sobre suelo libre y fuera de la calzada; ninguna nace donde `seVe` da `true`.
  - al acercarse a 3 m andando, toda la bandada pasa a `'vuela'` en menos de 0,5 s; a 4,5 m solo si `|v| ≥ 4`.
  - una paloma que vuela sube de forma monótona, se aleja del jugador y desaparece a los 2,5 s; nunca hay más de 21.
  - picando y andando no atraviesan paredes (`libre` en cada paso) ni se alejan más de 3 m de donde nació la bandada.
  - misma semilla y mismos pasos, mismas palomas.
  - `vida.test.ts`: con `prefers-reduced-motion` (inyectado como función en el constructor de `Vida`) `animar` devuelve siempre `false` y la bandada está vacía; sin palomas vivas, `animar` devuelve `false` (Review Focus 5); con palomas, `true`.
  - `bandada.test.ts`: `poner` con 2 palomas deja `malla.count === 10`; con 0, `malla.visible === false`; las alas de una que vuela cambian con `fase`.
- [ ] **Step 2:** ejecutar → fallan.
- [ ] **Step 3: implementar.** `Vida.animar` crea `Palomas` cuando hay datos y mundo, lleva su propio reloj (`dt` entre llamadas, como mucho 0,1 s) y pasa a `seVe` la prueba de la cámara (frustum y `vistaLibre`). La malla de prueba de la bandada (una pieza, oculta) entra en `pruebas`.
- [ ] **Step 4:** `npm --prefix source test` → verde.
- [ ] **Step 5:** build; con el juego, andar hacia una bandada y capturar tres momentos (picando, despegando, en el aire), en escritorio y en móvil; mirar que el aleteo no es tosco; con `--force-prefers-reduced-motion`, que no hay palomas; topes.
- [ ] **Step 6:** commit `vida: palomas que picotean y echan a volar al acercarse`.

### Task 9: Cierre

**Files:**
- Modify: `README.md`, `docs/superpowers/specs/2026-12-28-edificios-vida-design.md` (lo que haya cambiado al construir)
- Create: `docs/superpowers/plans/2026-12-28-edificios-resultado.md`, `docs/superpowers/plans/capturas-edificios/*.jpg`

- [ ] **Step 1:** medida completa: `ver.mjs` en los siete sitios, escritorio y móvil, de la rama y de `antes`; `medir.mjs` de la portada y de `#/3d/1071` con `--cpu 4 --visitas 2` y con `--red lenta`, tres veces cada una, en tandas alternas; bytes de `estrato-VistaCalle.js` y de los dos JSON, con y sin gzip.
- [ ] **Step 2:** `resultado.md` con la tabla de antes y después (dibujos, triángulos, trazos, cristales, carga, bytes), las capturas emparejadas, lo que se recortó y por qué, y lo que no se ha podido comprobar: móvil real, Safari, fotogramas por segundo.
- [ ] **Step 3:** README: «Qué hace esta versión» (fachadas, vida, palomas), «Datos y código» (el fichero de vida, ODbL, cómo regenerarlo con `datos:vida`) y la frase «No hay objetos inventados», que sigue siendo verdad para lo que va en el suelo.
- [ ] **Step 4:** revisión de la rama entera por un revisor nuevo (superpowers:requesting-code-review) y arreglos.
- [ ] **Step 5:** `npm --prefix source test` y build; commit `edificios: readme y resultado, con medidas y capturas`.
