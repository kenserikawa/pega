# Cuaderno de bocetos, etapa 1: plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** en local, dibujar bocetos en un cuaderno, proyectarlos en la pared, saber cuándo la pieza está terminada y retomar las que quedan a medias antes de que las limpien.

**Architecture:** cada boceto que se empieza es una `Pieza` nueva (el *intento*) encima de lo que hubiera: su id sirve para la obra, la racha, retomar y borrar. Las cuentas (acierto, cuaderno, pendientes) son módulos puros probados en Node; la proyección es una malla propia por debajo de la pieza; `VistaCalle` lo une.

**Tech Stack:** TypeScript, React 19, Three.js 0.188, `node:test`. Sin dependencias nuevas.

**Spec:** `docs/superpowers/specs/2026-12-29-cuaderno-design.md`

## Global Constraints

- Rama `cuaderno`, worktree `../urban-sticker-cuaderno`. Rutas desde `source/`. Comentarios y textos en español, con el estilo de sangría de un espacio del repo.
- Solo en local (`!red`). En el online se pinta y se cuenta exactamente como hoy.
- Ajustes nuevos, en `ajustes.ts`: `boceto: { celda: 30, columnas: 67, filas: 50, margen: 2, perdon: 0.1, resta: 0.5, termina: 0.7, metros: 4, ocupa: 0.05, trazos: 120, bytes: 24_576 }`, `cuaderno: { hojas: 4, paraElTiempo: true }`, `pendientes: { caduca: 600, avisa: 120, tope: 20, seVe: 12 }` (s y m).
- Lo jugable, en amarillo con borde oscuro (`AMARILLO`, `paleta.ts`).
- Ningún módulo puro importa Three.js ni toca el DOM.
- Un test: `node --test --experimental-strip-types --disable-warning=ExperimentalWarning src/test/X.test.ts`. La suite, en tres partes a la vez con `--test-concurrency=3`.
- Commits locales en la rama, uno por tarea, en una llamada aparte. Sin unir, push ni publicar.

## Review Focus

1. Recargar o cerrar la pestaña a mitad de una pieza: sigue pendiente, con su boceto y el tiempo que le quedaba (tarea 3).
2. Dos pestañas abiertas: guardar en una no borra las pendientes ni las hojas de la otra (tareas 2 y 3).
3. La pieza se borra con «Borrar» estando pendiente: desaparece la marca, y no se avisa después de que la han limpiado (tarea 6).
4. Te pillan o te atropellan justo pintando: queda pendiente y empieza su cuenta; no se queda sin caducar (tarea 6).
5. Un toque suelto, sin arrastrar, en la hoja o en la pared: es un trazo de un punto y no rompe el cálculo (tarea 1).

## Ficheros

| Fichero | De qué se encarga |
|---|---|
| `src/calle/boceto.ts` (nuevo) | La rejilla, el acierto y si una hoja vale |
| `src/calle/cuaderno.ts` (nuevo) | Las hojas y su guardado |
| `src/calle/pendientes.ts` (nuevo) | Las piezas a medias: tiempo, caducidad y guardado |
| `src/calle/proyeccion.ts` (nuevo) | El boceto translúcido en la pared |
| `src/calle/Cuaderno.tsx` (nuevo) | El cuaderno en pantalla |
| `zonas.ts`, `obra.ts`, `racha.ts`, `minimapa.ts`, `MinimapaCalle.tsx`, `Crear.tsx`, `teclado.ts`, `escena.ts`, `VistaCalle.tsx`, `Menu.tsx`, `style.css` | Se amplían |

---

### Task 1: el acierto

**Files:** Create `src/calle/boceto.ts`; Modify `src/calle/ajustes.ts`; Test `src/test/boceto.test.ts`

**Interfaces:**
- Consumes: `Trazo` (`graffiti.ts`), `metrosDePieza` (`obra.ts`).
- Produces: `type Rejilla = { colores: string[]; celdas: Uint8Array }` (0, nada; k, `colores[k-1]`); `rejillaDe(trazos: Trazo[]): Rejilla`; `type Acierto = { valor: number; cubierto: number; fuera: number[]; total: number }` (`valor` de 0 a 1; `fuera`, índices de celda); `acierto(boceto: Rejilla, pintado: Rejilla): Acierto`; `terminada(a: Acierto): boolean`; `faltaEnHoja(trazos: Trazo[]): 'vacia' | 'corta' | 'pequena' | 'larga' | null`; `centroDeCelda(i: number): [number, number]` (mm desde el centro).

Una celda toma el color del último trazo cuya línea pasa a `max(grosor / 2, celda / 2)` mm o menos de su centro. «Cerca» es a `margen` celdas o menos en cada eje. Con `T` = celdas del boceto y `L` = celdas a más de `margen` de cualquier celda del boceto: `resta = max(max(0, fuera/T − perdon) · resta, min(1, fuera/L) · resta)` (0 si `L` es 0 en la segunda) y `valor = clamp(cubierto/T − resta, 0, 1)`; con `T` = 0, `valor` 0.

- [ ] **Step 1: tests** en `boceto.test.ts`, con una ayuda `t(color, grosor, ...puntos)`:
  - el mismo boceto da `valor` 1 y `fuera` vacío
  - corrido 50 mm en x, `valor` ≥ 0.95; corrido 400 mm, no `terminada`
  - mismo dibujo en otro color, `valor` 0; pintado después encima con el bueno, 1
  - un cuadrado relleno en horizontal, replicado relleno en vertical, `valor` ≥ 0.9
  - toda la zona rellena de un color no está `terminada` con un boceto de una línea, ni con uno que ocupa la mitad de la hoja en ese mismo color
  - la mitad de una línea larga da entre 0.45 y 0.6
  - un trazo de un punto marca al menos una celda y no da `NaN`; sin trazos, `valor` 0
  - `faltaEnHoja`: `[]` → `'vacia'`; 3 m → `'corta'`; 4 m repasados sobre 10 cm → `'pequena'`; 121 trazos → `'larga'`; 5 m con la estándar repartidos → `null`
  - 120 trazos de 100 puntos se comparan en menos de 50 ms
- [ ] **Step 2:** correrlo; falla porque no existe `boceto.ts`.
- [ ] **Step 3:** ajustes e implementación.
- [ ] **Step 4:** correrlo; pasa. `sinThree.test.ts` también, con `boceto.ts` añadido si lleva lista.
- [ ] **Step 5:** commit `cuaderno: el acierto por cuadraditos`.

### Task 2: las hojas

**Files:** Create `src/calle/cuaderno.ts`; Test `src/test/cuaderno.test.ts`

**Interfaces:**
- Consumes: `esTrazo`, `Trazo`, `claveLocal(pathname, 'cuaderno')`, `faltaEnHoja`.
- Produces: `type Hoja = { trazos: Trazo[]; cambiada: number }`; `type Cuaderno = { version: 1; hojas: Hoja[]; ultima: number | null }` (4 hojas; la 0 es la de la crew, siempre vacía aquí); `CREW = 0`; `CUADERNO_NUEVO`; `leerCuaderno(a, clave): Cuaderno`; `cambiarHoja(a, clave, enMemoria: Cuaderno, n: number, trazos: Trazo[], ahora: number): { datos: Cuaderno; guardado: boolean }`; `elegirHoja(c, n | null): Cuaderno`; `usables(c): number[]`.

- [ ] **Step 1: tests:**
  - sin nada guardado: 4 hojas vacías, `usables` → `[]`
  - guardar la hoja 1 y leer devuelve lo mismo
  - dos copias en memoria que guardan hojas distintas: se conservan las dos (se relee antes de escribir)
  - JSON roto → nuevo; una hoja con un trazo inválido → esa vacía, las demás intactas
  - `cambiarHoja` sobre `CREW` no cambia nada; más de 120 trazos o de 24 KB se rechaza y deja lo anterior
  - almacén que lanza al escribir: `guardado` false y `datos` con el cambio
  - `elegirHoja` de una hoja no usable → `ultima` null
- [ ] **Step 2:** falla. **Step 3:** implementar. **Step 4:** pasa.
- [ ] **Step 5:** commit `cuaderno: las hojas y su guardado`.

### Task 3: las piezas a medias

**Files:** Create `src/calle/pendientes.ts`; Test `src/test/pendientes.test.ts`

**Interfaces:**
- Consumes: `Trazo`, `esTrazo`, `claveLocal(pathname, 'pendientes')`.
- Produces: `type Pendiente = { id: string; boceto: Trazo[]; valor: number; queda: number; p: Punto; calle: string }` (`id`, el de su pieza; `queda`, segundos; `p`, su sitio en el mapa); `type Pendientes = { version: 1; lista: Pendiente[]; cerradas: string[] }`; `leerPendientes(a, clave)`; `guardarPendientes(a, clave, x): Pendientes` (junta con lo guardado); `conPendiente(x, p)`; `alPintar(x, id, valor)` (pone `queda` a 600); `cerrar(x, id)`; `pasar(x, dt, pintando: string | null): { x: Pendientes; caducan: Pendiente[] }`; `conPiezas(x, ids: Set<string>)` (cierra las que ya no tienen pieza); `apunto(p): boolean` (`queda` ≤ 120).

- [ ] **Step 1: tests:**
  - `pasar` 599 s no caduca; 1 s más, sí, y sale en `caducan` y en `cerradas`
  - `alPintar` a los 500 s la devuelve a 600
  - la que se está pintando (`pintando`) no pierde tiempo
  - guardar y leer conserva `queda` y `boceto`
  - juntar: la añadida en otra pestaña sigue; la cerrada en una no vuelve desde la otra; en las dos, gana el `queda` menor salvo que aquí se haya pintado después
  - la número 21 no entra: `conPendiente` devuelve la misma `x`
  - `conPiezas` cierra la que se quedó sin pieza, sin ponerla en `caducan`
  - lo roto se descarta de una en una
- [ ] **Step 2:** falla. **Step 3:** implementar; `cerradas`, las 200 últimas. **Step 4:** pasa.
- [ ] **Step 5:** commit `cuaderno: las piezas a medias y su caducidad`.

### Task 4: dónde se proyecta, y qué cuenta

**Files:** Modify `src/calle/zonas.ts:131`, `src/calle/obra.ts:113`, `src/calle/racha.ts:13`, `src/calle/VistaCalle.tsx:812-826`; Test `src/test/zonas.test.ts`, `obra.test.ts`, `racha.test.ts`

**Interfaces:**
- Produces: `zonaParaBoceto(m, desde, pendientes: Pieza[], pide?, rumbo?): { sitio: Sitio; pieza: Pieza | null } | NoPintar` (siempre 2 × 1,5 m, `y` = 1,25; solo mira las piezas de `pendientes`: si la zona pisaría una, esa); `sumarPieza(r, { id, vale: boolean })`; `avanzarObra(o, total, { id, vale: boolean, lejos })`.

- [ ] **Step 1: tests:** en la pared de `zonaPrueba`, `zonaParaBoceto` da 2 × 1,5 aunque quepa 3 × 1,9; con una pieza cualquiera debajo devuelve `pieza: null`; con una pendiente que pisa, esa; en una base de monumento más estrecha, `'no-cabe'`. `zonaParaPintar` con dos piezas en el mismo sitio devuelve la última de la lista, que es la de encima. Obra y racha: `vale: false` no cuenta y `vale: true` cuenta una vez por id.
- [ ] **Step 2:** falla. **Step 3:** implementar, compartiendo la búsqueda de pared con `zonaParaPintar`. En `VistaCalle`, de momento, `vale: metros >= AJUSTES.obra.metros` para no cambiar nada.
- [ ] **Step 4:** pasan esos tres ficheros. **Step 5:** commit `cuaderno: la zona del boceto, y la obra y la racha miran si vale`.

### Task 5: la proyección

**Files:** Create `src/calle/proyeccion.ts`; Modify `src/calle/piezas.ts` (exportar `lienzoDe`), `src/calle/escena.ts` (junto a `this.piezas`); Test `src/test/proyeccion.test.ts`

**Interfaces:**
- Consumes: `pintarTrazo`, `lienzoDe`, `enMundo`, `centroDeCelda`, `Pendiente`.
- Produces: `class Proyecciones { constructor(raiz: THREE.Group, lienzo?: () => HTMLCanvasElement); poner(l: { id: string; sitio: Sitio; boceto: Trazo[] }[]): void; fallos(id: string | null, celdas: number[]): void; ver(desde: Punto | null, siempre: string | null): void; destruir(): void }`; en `Escena`: `proyectar(l)`, `marcarFallos(id, celdas)`.

La malla va entre las piezas que ya había y la del intento: mismo sitio, `renderOrder` y separación justo por debajo de los de esa pieza. Opacidad 0,35 y un contorno de `TINTA` de 1 px a 0,35 en cada trazo, para que el crema se vea en pared clara y el negro en la oscura. Los fallos, puntos de 8 mm, solo mientras se pinta.

- [ ] **Step 1: tests** (con el lienzo falso de `piezas.test.ts`): a 11 m visible, a 13 m no; con `siempre` = su id, visible a cualquier distancia; desde el aire (`null`), no; al quitarla de `poner`, se liberan textura y geometría; el `renderOrder` queda por encima del de la pieza vieja y por debajo del de la suya; `Raycaster` de `tocada` no la elige.
- [ ] **Step 2:** falla. **Step 3:** implementar. **Step 4:** pasa, y `piezas.test.ts` también. **Step 5:** commit `cuaderno: el boceto, translúcido en la pared`.

### Task 6: pintar con boceto

**Files:** Modify `src/calle/VistaCalle.tsx` (`empezarACrear`, `alTrazo`, `alDejarPieza`, `despegar`, `acciones`), `src/calle/Crear.tsx`, `src/calle/teclado.ts`; Create `src/calle/intento.ts`; Test `src/test/intento.test.ts`, `crear.test.ts`, `teclado.test.ts`

**Interfaces:**
- Produces: `intento.ts`: `trasTrazo(boceto: Trazo[], pintados: Trazo[]): { valor: number; fuera: number[]; pasa: 'sigue' | 'terminada' | 'gastada' }` (`'gastada'` con `AJUSTES.maxTrazos` sin llegar); `Crear` recibe `hoja: { nombre: string; cambiar: (() => void) | null; valor: number | null; dejar: (() => void) | null } | null`; acción `'hoja'` en `teclado.ts`, tecla `h`, solo en `crear`.

Comportamiento, solo con `!red`:
- Con una pendiente al alcance, se retoma. Si no, con `ultima` usable, `zonaParaBoceto` y pieza nueva. Si no, mano alzada, como hoy.
- `h`, o tocar el nombre de la hoja, pasa por las hojas usables y «Mano alzada»; solo antes del primer trazo. Al cambiar a mano alzada se rehace la zona con `zonaParaPintar`.
- La pendiente nace con el primer trazo. Tras cada trazo: `trasTrazo`, `alPintar`, porcentaje y fallos.
- `'terminada'`: `cerrar`, se quita la proyección, «Pieza terminada», y entonces cuentan la racha y la obra con `vale: true`. Al salir ya no se cuenta en local. Se puede seguir pintando.
- `'gastada'`: `cerrar` y «Te has quedado sin trazos: esta pieza se queda como está.»
- «Dejarla» en `Crear` y, con la pieza elegida, junto a «Borrar». `despegar` una pieza cierra su pendiente.
- Botón y tecla F: «Seguir pintando» solo ante una pendiente. Con 20 pendientes: «Tienes 20 piezas a medias: termina o deja alguna.»
- Sin hojas usables, al entrar: «Dibuja un boceto en tu cuaderno (L) para que la pieza cuente.»

- [ ] **Step 1: tests:** `trasTrazo` (sigue, terminada, gastada); `Crear` pinta el 62 % y el botón «Dejarla» solo con `dejar`; `accionDe('h', 'crear')` → `'hoja'` y en `'calle'` → null.
- [ ] **Step 2:** falla. **Step 3:** implementar. **Step 4:** pasan. **Step 5:** commit `cuaderno: pintar con boceto, terminar y retomar`.

### Task 7: el tiempo y los mapas

**Files:** Modify `src/calle/VistaCalle.tsx`, `src/calle/minimapa.ts`, `src/calle/MinimapaCalle.tsx`, `src/calle/escena.ts` (`enMapa`); Test `src/test/minimapa.test.ts`

**Interfaces:**
- Produces: `EnMapa` gana `aMedias: { p: Punto; valor: number; queda: number }[]`; `aMediasEnMinimapa(p: Punto, l: EnMapa['aMedias']): { p: Punto; borde: boolean }[]` (las de menos de `ALCANCE`; si no hay, la más cercana, en el borde); `textoAMedias({ valor, queda }): string` → `'62 % · 7:40'`.

- Un reloj de 1 s en `VistaCalle` llama a `pasar` solo en la calle, sin `congelar` y con la página visible, con el tiempo real desde el tic anterior y 2 s como mucho. Se guarda cada 10 s, en cada cambio y en `pagehide`. Al empezar, `conPiezas`.
- Al caducar: `sinPieza`, `ponerPiezas`, y «Han limpiado tu pieza de {calle}.»
- Chapa amarilla con un pincel, borde `NEGRO`; con `apunto`, parpadea a 2 Hz (con `prefers-reduced-motion`, fija y con borde rojo). En el mapa ampliado, `textoAMedias` debajo, y «Pieza a medias» en la leyenda.

- [ ] **Step 1: tests:** `aMediasEnMinimapa` (dos cerca y una lejos → las dos; solo una a 300 m → esa, `borde`); `textoAMedias` con 460 s y con 5 s → `'62 % · 0:05'`.
- [ ] **Step 2:** falla. **Step 3:** implementar. **Step 4:** pasa. **Step 5:** commit `cuaderno: las piezas a medias, en los mapas y con su tiempo`.

### Task 8: el cuaderno en pantalla

**Files:** Create `src/calle/Cuaderno.tsx`; Modify `src/calle/VistaCalle.tsx` (fase `'cuaderno'`, `congelar`, `conDialogo`), `src/calle/Menu.tsx`, `src/calle/teclado.ts` (`l: 'cuaderno'` en `calle`), `src/style.css`; Test `src/test/cuadernoVista.test.ts`, `menu.test.ts`

**Interfaces:**
- Consumes: `cambiarHoja`, `faltaEnHoja`, `pintarTrazo`, `simplificarTrazo`, `COLORES`, `AJUSTES.boquillas`.
- Produces: `Cuaderno({ cuaderno, alCambiar, alCerrar }: { cuaderno: Cuaderno; alCambiar: (n: number, trazos: Trazo[]) => void; alCerrar: (n: number) => void })`; `aHoja(x: number, y: number, caja: { left; top; width; height }): [number, number]` (mm desde el centro, y hacia arriba, dentro de ±1000 × ±750).

- Cuatro pestañas; la 0, cerrada, con «Pieza de tu crew: pronto». Se abre en la 1 o en la última usada. Lienzo de 4:3, siete colores, tres boquillas, «Deshacer» y «Borrar todo», que pide confirmar.
- Se guarda al levantar el dedo. Un segundo dedo se ignora. El toque no desplaza la página (como en `Paint.tsx`). Con 120 trazos o 24 KB: «Esta hoja está llena.»
- Debajo, lo que falta: `vacia` «Dibuja tu pieza.», `corta` «Le falta trazo.», `pequena` «Hazla más grande.»; lista, «Lista para pintar.» Al cerrar con la hoja lista, queda como `ultima`.
- Se abre con L, con un botón en el móvil y desde el menú. En la calle, no con alerta, trepando, en bici, cayendo ni sobre la calzada (`sobreCalzada`): «En la carretera no: súbete a la acera.» El tiempo se para. Escape cierra.

- [ ] **Step 1: tests:** `aHoja` en el centro → `[0, 0]`, en las esquinas → `[±1000, ±750]`, fuera → recortado; la vista pintada con `renderToStaticMarkup` lleva la crew deshabilitada y el texto de lo que falta; `accionDe('l', 'calle')` → `'cuaderno'`; el menú lleva «Cuaderno».
- [ ] **Step 2:** falla. **Step 3:** implementar. **Step 4:** pasa. **Step 5:** commit `cuaderno: dibujar los bocetos`.

### Task 9: comprobarlo jugando

**Files:** Modify `README.md`, `assets/*` (compilar); Create `docs/superpowers/plans/2026-12-29-cuaderno-etapa-1-resultado.md`

- [ ] **Step 1:** la suite entera pasa; `node build.mjs`.
- [ ] **Step 2:** en Chrome, a 1280 × 720 y a 390 × 844 táctil, con la web compilada: dibujar una hoja, empezarla, huir, encontrarla en el mapa, recargar, retomarla y terminarla; dejar caducar otra bajando `caduca` en la escena; borrar una pendiente. Consola sin errores.
- [ ] **Step 3:** repasar una hoja con 3 cm de temblor la termina; rellenar la pared, no. Apuntar los porcentajes en el resultado.
- [ ] **Step 4:** fps y tiempo por fotograma al pintar, en `main` y en la rama, en el mismo sitio. Diferencia de la mediana, menos de 1 ms.
- [ ] **Step 5:** README, resultado y capturas; commit `cuaderno: readme y resultado de la etapa 1; web recompilada`.
