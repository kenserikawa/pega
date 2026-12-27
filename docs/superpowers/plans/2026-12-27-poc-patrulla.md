# POC de la patrulla: plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Una prueba jugable en San Bernardo con Luna: pegar el primer póster sin atascarse, pintar un graffiti a trazos que se guarda y escapar de una patrulla.

**Architecture:** Las reglas van en módulos puros con tests en Node (`graffiti.ts`, `zonas.ts`, `patrulla.ts`) y los valores en `ajustes.ts`. Encima, tres piezas de navegador (`piezas.ts`, `coche.ts`, `Crear.tsx`) y su conexión en `Escena`, `Controles` y `VistaCalle`. La fase 1 no toca ficheros de la rama `player`; la fase 2 empieza al unirla.

**Tech Stack:** TypeScript con `node --test`, Three.js 0.188, React 19.2.3, esbuild. Sin dependencias nuevas.

**Spec:** docs/superpowers/specs/2026-12-27-poc-patrulla-design.md

## Global Constraints

- Se trabaja en `../urban-sticker-poc`, rama `poc-patrulla`. Sin push, sin deploy, sin servicios de pago. No se toca `../urban-sticker-player` ni la carpeta principal.
- Se añade fichero a fichero, nunca `git add -A`. `git commit` va en una llamada aparte (lo exige un hook) y acaba con `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`.
- Comentarios, textos y mensajes en español. Nunca «online» ni «publicado» para lo guardado aquí.
- La clave y el formato de los pósters guardados (`estrato.v2:<ruta>:pegado`) no cambian.
- Convenio de `mundo.ts`: metros, y hacia arriba; el rumbo `r` mira hacia `(sin r, cos r)`.
- La escena se dibuja bajo demanda. Ninguna tarea nueva de más de 50 ms con la CPU frenada 4 veces.
- Tests: `npm --prefix source test`; hoy, 308 en verde. Al empezar: `npm --prefix source ci`.
- En la fase 2, cada tarea acaba compilando (`npm --prefix source run build`) y con `assets/` en el commit.

## Review Focus

- **El sistema corta el trazo** (llamada, gesto del móvil, `pointercancel`): se guarda lo pintado hasta ahí y no queda un trazo fantasma. Tarea 7.
- **Un toque sin arrastrar**: pinta y guarda un punto. Tareas 1 y 6.
- **El almacenamiento se llena a mitad de la pieza**: el trazo se ve, se avisa de que no se ha guardado y lo anterior sigue intacto. Tareas 1 y 7.
- **La pestaña se oculta durante una alerta** o llega un fotograma de varios segundos: no te pillan de golpe. Tarea 4.
- **Girar el móvil mientras se pinta**: la zona vuelve a caber y los trazos no se mueven de sitio. Tarea 7.

## Ficheros

| Fichero (`source/src/calle/`) | Responsabilidad |
|---|---|
| `ajustes.ts` (nuevo) | Todos los valores de la dificultad y la zona |
| `graffiti.ts` (nuevo) | Datos de las piezas: validar, leer, escribir, simplificar |
| `zonas.ts` (nuevo) | Qué pared toca: para el póster y para pintar |
| `patrulla.ts` (nuevo) | Ruta, vista, escondite y estados de la patrulla |
| `piezas.ts` (nuevo) | Dibuja los graffitis en las fachadas |
| `coche.ts` (nuevo) | El coche y sus luces |
| `Crear.tsx` (nuevo) | Interfaz de pintar y de la alerta |
| `pared.ts`, `posteres.ts`, `escena.ts`, `controles.ts`, `VistaCalle.tsx`, `../style.css` | Se adaptan |

---

# Fase 1: reglas, sin navegador

### Task 1: Guardado del graffiti

**Files:** Create `ajustes.ts`, `graffiti.ts`; Test `source/src/test/graffiti.test.ts`

**Interfaces:**
- Produces (`ajustes.ts`): `AJUSTES`, un objeto con:
  `zona: { ancho: 2, alto: 1.5, abajo: 0.5 }`, `esquina: { cruce: 1071, radio: 30 }`, `primera: [15, 25]`, `siguientes: [25, 40]`, `aviso: { margen: 1.5, min: 3, max: 9 }`, `coche: { velocidad: 8, enCruce: 4, radioCruce: 15 }`, `ruta: 120`, `vista: 45`, `pillar: 2`, `vigilada: 45`, `reaparecer: [15, 25]`, `correr: 6`, `maxTrazos: 300`, `grosores: [20, 50, 100]` (mm).
- Produces (`graffiti.ts`):
  - `type Trazo = { color: string; grosor: number; puntos: number[] }`: `puntos` es `[x0, y0, x1, y1…]`, enteros en mm desde el centro de la zona; x hacia la derecha **mirando la pared de frente**, y hacia arriba. Un solo punto vale.
  - `type Pieza = { id: string; edificio: string; tramo: number; s: number; y: number; fecha: string; trazos: Trazo[] }`
  - `type Graffiti = { version: 1; piezas: Pieza[] }`; `SIN_PIEZAS: Graffiti`
  - `leerGraffiti(a: Storage | null, clave: string): { datos: Graffiti; descartadas: number; modo: 'disponible' | 'sin-guardar' }`
  - `cambiarGraffiti(a: Storage | null, clave: string, enMemoria: Graffiti, f: (g: Graffiti) => Graffiti): { datos: Graffiti; resultado: 'guardado' | 'lleno' | 'sin-guardar' }`. Relee el almacén antes de aplicar `f`, así dos pestañas no se pisan. Con `'lleno'` o `'sin-guardar'`, `datos` lleva el cambio aplicado en memoria.
  - `conTrazo(g, sitio: Omit<Pieza, 'trazos' | 'fecha'>, t: Trazo): Graffiti` (crea la pieza si falta; con 300 trazos devuelve `g` igual), `sinPieza(g, id): Graffiti`, `llena(p: Pieza): boolean`
  - `simplificarTrazo(puntos: number[], tolerancia?: number): number[]` (5 mm; usa `simplificar` de `plano.ts` y redondea)

- [ ] **Step 1: Tests que fallan**
  - `'ida y vuelta'`: guardar y leer devuelve lo mismo, con un trazo de un solo punto incluido.
  - `'una pieza rota se descarta y las demás siguen'`: dos piezas, una con `puntos: [1]`; quedan 1 y `descartadas === 1`. Igual con color que no es `#rrggbb`, grosor fuera de `AJUSTES.grosores`, puntos no enteros o fuera de ±1000 × ±750 y 301 trazos.
  - `'JSON ilegible'`: `datos` igual a `SIN_PIEZAS`, `descartadas === 1`.
  - `'dos pestañas no se pisan'`: A y B parten de vacío y añaden un trazo cada una a piezas distintas; en el almacén quedan las 2.
  - `'sin espacio'`: con `setItem` que lanza `QuotaExceededError`, `resultado === 'lleno'`, el almacén no cambia y `datos` tiene el trazo.
  - `'tope de trazos'`: con 300, `conTrazo` devuelve la misma referencia y `llena` es true.
  - `'simplificar'`: 200 puntos en línea recta quedan en 2; los extremos no cambian; un punto solo sigue igual.
- [ ] **Step 2: Ver que fallan** — `npm --prefix source test`; falla porque no existe `graffiti.ts`.
- [ ] **Step 3: Implementar** `ajustes.ts` y `graffiti.ts`.
- [ ] **Step 4: Ver que pasan** — todos en verde, incluidos los 308.
- [ ] **Step 5: Commit** — `graffiti: piezas por trazos, guardadas en el navegador`

### Task 2: Ruta y vista de la patrulla

**Files:** Create `patrulla.ts`; Test `source/src/test/patrulla.test.ts`

**Interfaces:**
- Produces:
  - `type Ruta = { puntos: Punto[]; largo: number; cruce: number }` (`cruce`: distancia desde el inicio hasta el punto más cercano al cruce)
  - `rutaPatrulla(zona: Zona, idCruce?: number): Ruta`: une por sus extremos los ejes de «Calle de San Bernardo» y recorta `AJUSTES.ruta` metros a cada lado del cruce. `alReves(r: Ruta): Ruta`
  - `enRuta(r: Ruta, d: number): { p: Punto; rumbo: number }`
  - `ve(m: Mundo, coche: Punto, p: Punto): boolean`: a 45 m o menos y `vistaLibre` hasta 0,5 m de `p`
  - `primerAvistamiento(m: Mundo, r: Ruta, p: Punto): number | null`: primera distancia, de metro en metro, desde la que se ve `p`
  - `pasosEscondite(m: Mundo, r: Ruta, desde: Punto): Generator<void, number>`: segundos corriendo hasta el punto libre más cercano que no se ve desde **ningún** metro de la ruta: camino / 6 + 0,25. Rejilla de 0,5 m con 8 vecinos y montículo; memoriza la vista por celda y cede cada 200 celdas. Más de 80 m de camino: `Infinity`.
  - `reaparicion(m: Mundo, r: Ruta, coche: Punto, desde: Punto): Punto`: acera libre a 15–25 m que el coche no ve; si no hay, la más lejana de ese anillo; si tampoco, `desde`

- [ ] **Step 1: Tests que fallan**, con `zonaReal()` y también una zona de prueba con un edificio de 10 × 10 m:
  - `'ruta real'`: `largo` entre 230 y 241, puntos seguidos sin huecos de más de 0,1 m entre tramos unidos, `cruce` a menos de 8 m del cruce 1071.
  - `'enRuta'`: en 0 y en `largo` da los extremos, y al revés el rumbo cambia π.
  - `'ve'`: detrás del edificio, false; al lado, true; a 46 m, false.
  - `'escondite real'`: desde `[87, 239.1]` menos de 3 s; desde `[62, 247.8]`, entre 5 y 8 s. (Medido en el diseño: 1,8 y 6,2.)
  - `'reaparicion real'`: libre, a 15–25 m y sin que la vea un coche en el cruce.
- [ ] **Step 2: Ver que fallan** — no existe `patrulla.ts`.
- [ ] **Step 3: Implementar.**
- [ ] **Step 4: Ver que pasan**; los tests de este fichero, en menos de 10 s.
- [ ] **Step 5: Commit** — `patrulla: ruta, vista y escondites`

### Task 3: Elegir pared

**Files:** Create `zonas.ts`; Modify `pared.ts` (exportar `aLaVista(m, t, s, hasta)`, con `hasta` como parámetro); Test `source/src/test/zonas.test.ts`

**Interfaces:**
- Consumes: `Pieza` (tarea 1); `Ruta`, `ve`, `enRuta` (tarea 2); `Sitio`, `tramos`, `ALCANCE`, `MARGEN` de `pared.ts`
- Produces:
  - `paredParaPoster(m: Mundo, desde: Punto): { sitio: Sitio; metros: number; camino: Punto[] | null } | null`. A 4 m o menos: la más cercana, con `camino: null`. Más lejos: la primera a la que se llega andando, hasta 40 m, y `camino` lleva hasta un punto a 4 m o menos de ella. Altura del centro, 1,5 m.
  - `type NoPintar = 'fuera' | 'lejos' | 'no-cabe' | 'sin-patrulla'`
  - `zonaParaPintar(m: Mundo, r: Ruta, cruce: Punto, desde: Punto, piezas: Pieza[]): { sitio: Sitio; pieza: Pieza | null } | NoPintar`. Centro a 1,25 m del suelo; 2 m más `MARGEN` por lado a la vista. Si hay una pieza a 4 m o menos, o la zona pisaría una, devuelve esa pieza y su sitio.

- [ ] **Step 1: Tests que fallan**
  - `'póster: la más cercana a mano'`: a 2 m del edificio de prueba, `camino === null` y `metros` ≈ 2.
  - `'póster: lejos, con camino'`: a 12 m, todos los puntos del camino están `libre` y el último queda a 4 m o menos del sitio.
  - `'póster: rodeado sin salida o sin paredes en 40 m'`: `null`.
  - `'la firma cabe siempre'`: en 60 puntos de acera alrededor del cruce real, el sitio devuelto a mano lo acepta `sitioTocado` con la misma `s` y altura.
  - `'pintar'`: los cuatro motivos, uno por caso; en `[81.7, 225.3]` devuelve un sitio.
  - `'pintar: retoma la pieza'`: con una pieza a 1 m a lo largo de la misma pared, la devuelve; con una a 3 m y fuera de alcance, una zona nueva que no la pisa.
- [ ] **Step 2: Ver que fallan** — no existe `zonas.ts`.
- [ ] **Step 3: Implementar.** El camino usa la misma búsqueda en rejilla que `pasosEscondite`: se saca a una función común en `patrulla.ts`, no se copia.
- [ ] **Step 4: Ver que pasan.**
- [ ] **Step 5: Commit** — `zonas: qué pared toca para pegar y para pintar`

### Task 4: Estados de la patrulla

**Files:** Modify `patrulla.ts`; Test `source/src/test/patrulla-estados.test.ts`

**Interfaces:**
- Consumes: lo de la tarea 2 y `AJUSTES`
- Produces:
  - `type FasePatrulla = 'calma' | 'aviso' | 'pasada' | 'vigilada'`
  - `type EstadoPatrulla = { fase: FasePatrulla; cuenta: number; origen: Punto | null; coche: { p: Punto; rumbo: number; velocidad: number } | null; viendo: number }`: `cuenta` son los segundos que quedan en `aviso` y `vigilada`; `origen`, el extremo por el que viene; `viendo`, de 0 a 1.
  - `type Suceso = 'aviso' | 'llega' | 'escapas' | 'pillado'`
  - `class Patrulla { constructor(m: Mundo, ruta: Ruta, azar?: () => number, primera?: [number, number]); readonly estado: EstadoPatrulla; readonly alerta: boolean; avanzar(dt: number, j: { p: Punto; creando: boolean; escondite: number }): Suceso[] }`

Reglas que la firma no dice:
- La espera solo baja con `creando` en `calma`, y salir no la reinicia.
- Aviso = `escondite + 1,5`, limitado a 3–9 s. El coche sale de modo que llegue a `primerAvistamiento` cuando acaba la cuenta; si no hay ruta bastante, espera parado en el extremo.
- `alerta` es true en `aviso` y `pasada`. En las dos te puede ver.
- `viendo` sube en 2 s y baja en 1 s. Mientras te ve, el coche frena a 4 m/s² hasta pararse; después sigue.
- Al pillarte pasa a `vigilada` (45 s); el coche acaba su ruta sin buscarte. En `vigilada`, la espera no corre.
- `dt` se parte en pasos de 0,05 s y se descarta lo que pase de 0,1 s.

- [ ] **Step 1: Tests que fallan**, con `azar` fijo:
  - `'pasear no la atrae'`: 300 s con `creando: false`, siempre `calma` y sin coche.
  - `'la espera se acumula'`: con `azar = () => 0`, 10 s creando, 60 fuera y 5,1 creando dan `'aviso'`.
  - `'el aviso se ajusta'`: `escondite` 0,3 → 3 s; 4 → 5,5; `Infinity` → 9.
  - `'no te ve antes de tiempo'`: quieto en `[81.7, 225.3]`, `viendo === 0` durante todo el aviso.
  - `'quedarse: pillado'`: hay `'llega'` y luego `'pillado'`, una sola vez y 2 s o más después; sigue `vigilada` 45 s y vuelve a `calma`.
  - `'esconderse: escapas'`: el jugador salta a un punto oculto al sonar el aviso; `'escapas'` llega cuando el coche sale y `fase` es `calma`.
  - `'asomarse un segundo no basta para pillarte'`: visto 1 s y oculto después, `viendo` vuelve a 0 y el coche arranca otra vez.
  - `'un fotograma de 10 s no te pilla'`: `avanzar(10, …)` durante la pasada sube `viendo` 0,05 como mucho.
- [ ] **Step 2: Ver que fallan** — `Patrulla` no existe.
- [ ] **Step 3: Implementar.**
- [ ] **Step 4: Ver que pasan.**
- [ ] **Step 5: Simulación de dificultad.** Script en el scratchpad, no en el repo: en cada pared pintable, jugador que corre al escondite a los 0,5, 2 y 4 s del aviso. Apuntar en el informe cuántas veces escapa. Si con 0,5 s no escapa en alguna, o con 4 s escapa en todas, se avisa al usuario con los datos antes de cambiar los valores.
- [ ] **Step 6: Commit** — `patrulla: aviso, pasada, escapar y que te pillen`

---

# Fase 2: en el navegador

**Puerta:** la rama `player` está terminada y el usuario ha dado el visto bueno a unirla. Antes de la tarea 5: `git merge player` (sin push), tests en verde y releer `escena.ts`, `controles.ts` y `VistaCalle.tsx`. Si alguna interfaz de `player` no es la de su plan, se corrige este plan primero.

### Task 5: Pegar el primer póster

**Files:** Modify `posteres.ts`, `pared.ts`, `escena.ts`, `controles.ts`, `VistaCalle.tsx`, `../style.css`; Test `posteres.test.ts`, `pared.test.ts`, `mundo.test.ts`

**Interfaces:**
- Consumes: `paredParaPoster` (tarea 3)
- Produces: `Posteres.previa(v: { sitio: Sitio; firma: string; imagen: string } | null): void`; `Escena.mirarA(p: Punto, ms?: number): void` (gira por el lado corto; al instante con «reducir movimiento»); `sitioTocado` devuelve además `'tapada'` cuando la pared está cubierta por otro edificio; `Controles.alElegirPared: ((s: Sitio) => void) | null` sustituye a `alPegar`.

- [ ] **Step 1: Tests que fallan**
  - `'la llegada a 1071 tiene pared a mano'`: con la pose de llegada para 1280 × 800 y 390 × 844, `paredParaPoster` da `camino === null`.
  - `'previa'`: se ve sin entrar en la lista, no la elige `tocado` y `previa(null)` la quita.
  - `'tapada'` y `'no-cabe'`: un caso de cada.
- [ ] **Step 2: Ver que fallan.**
- [ ] **Step 3: Implementar.** Si la llegada no cumple el primer test, se ajusta la pose solo para ese cruce.
- [ ] **Step 4: Interfaz.** Fase `apuntar`: vista previa y botones «Pegar aquí», «Cambiar firma» y «Cancelar». Con `camino`, texto «Acércate a la pared marcada: N m» y flecha hacia el siguiente punto; se recalcula cada medio metro. Avisos: «Estás a N m: acércate a 4 m o menos.», «Aquí no cabe el póster.», «Esa pared la tapa otro edificio.»
- [ ] **Step 5: Comprobar en el navegador**, a 1280 × 800 y en 390 × 844 táctil: `#/3d/1071` → Pegar póster → dibujar → Pegar aquí, sin andar; recargar y verlo igual. Y desde el centro de la calzada, siguiendo la flecha.
- [ ] **Step 6: Commit** — `póster: la pared se propone sola, con la firma puesta antes de pegar`

### Task 6: El graffiti en la fachada

**Files:** Create `piezas.ts`; Modify `escena.ts`; Test `source/src/test/piezas.test.ts`

**Interfaces:**
- Consumes: `Pieza`, `Trazo` (tarea 1); `enMundo`, `SEPARACION`
- Produces:
  - `pintarTrazo(c: CanvasRenderingContext2D, t: Trazo, desde?: number): void`: trazo redondo con borde algo difuso; un solo punto es un círculo.
  - `class Piezas { constructor(raiz: THREE.Group, edificios: Edificio[], alCambiar: () => void, lienzo?: () => HTMLCanvasElement); poner(l: Pieza[]): void; enCurso(sitio: Sitio, t: Trazo | null): void; ver(desde: Punto | null): void; tocada(r: THREE.Raycaster): { id: string; distancia: number } | null; destruir(): void }`; `Escena.piezas: Piezas`
  - `aZona(sitio: Sitio, p: THREE.Vector3): [number, number] | null`: punto de la pared → mm desde el centro; null fuera de la zona

Un plano de 2 × 1,5 m por pieza, transparente, con lienzo de 1024 × 768, a `SEPARACION - 0.003` (por fuera de los trazos de la fachada y detrás de los pósters). Se ve como los pósters: a pie de calle y a 150 m o menos. Un trazo nuevo se añade sin repintar los anteriores.

- [ ] **Step 1: Tests que fallan**: `'aZona'` en el centro, las cuatro esquinas y fuera, en paredes con las cuatro orientaciones y en plantas en los dos sentidos de giro (la derecha es siempre la derecha mirando de frente); `'pieza sin pared'` no crea malla ni rompe; `'desde el aire no se ve'`; `'un póster delante gana al tocar'`.
- [ ] **Step 2: Ver que fallan.**
- [ ] **Step 3: Implementar.**
- [ ] **Step 4: Ver que pasan** y comprobar en el navegador una pieza escrita a mano en `localStorage`: legible, sin parpadeo y sin líneas de la fachada por encima, de frente y de lado.
- [ ] **Step 5: Commit** — `graffiti: las piezas se ven en las fachadas`

### Task 7: Crear

**Files:** Create `Crear.tsx`; Modify `escena.ts`, `controles.ts`, `VistaCalle.tsx`, `../style.css`; Test `source/src/test/crear.test.ts`

**Interfaces:**
- Consumes: `zonaParaPintar` (3), `cambiarGraffiti`, `conTrazo`, `simplificarTrazo` (1), `Piezas.enCurso`, `aZona` (6)
- Produces:
  - `encuadreZona(aspecto: number, fov: number): { distancia: number; lado: number }`, pura, en `zonas.ts`: la zona entera cabe con un 5 % de margen; en horizontal ocupa como mucho el 65 % del ancho y queda calle a un lado.
  - `Escena.crear(sitio: Sitio | null, ms?: number): void`; null vuelve a la cámara de detrás.
  - `Controles.modoCrear: { sitio: Sitio; color: string; grosor: number } | null`, `alTrazo: ((t: Trazo) => void) | null`, `soltarTrazo(): void` (descarta el trazo a medias)
  - `Crear({ color, grosor, alColor, alGrosor, alSalir, llena })`

- [ ] **Step 1: Tests que fallan**: `'encuadreZona'` para 390/844, 1 y 16/9; `'el trazo'` (con `Controles` y una escena falsa): soltar guarda uno; `pointercancel` guarda lo pintado; un toque guarda un punto; un segundo dedo no hace nada; `soltarTrazo` no guarda; en Crear ni el arrastre ni las teclas cambian `calleActual`.
- [ ] **Step 2: Ver que fallan.**
- [ ] **Step 3: Implementar.** El brazo derecho sigue el punto con `Muneco.hueso('manoD')`; el muñeco se aparta a un lado y el rayo lo atraviesa. Al redimensionar se recalcula el encuadre.
- [ ] **Step 4: Interfaz.** Botón «Pintar» o «Seguir pintando»; desactivado, con su motivo: «Solo se pinta en San Bernardo con Luna.», «Acércate a una pared.», «Esta pared es demasiado estrecha.», «Por aquí no pasa la patrulla.». En Crear: rótulo «Creando», colores de `Paint`, tres grosores y «Salir» (también Esc). Tocar una pieza andando: «Borrar pieza», con confirmación. Primer trazo: «Guardado en este navegador. Los demás todavía no lo ven.». Lleno: «No queda espacio: este trazo se perderá al recargar.»
- [ ] **Step 5: Comprobar en el navegador**, en los dos tamaños: tres trazos, salir, recargar, seguir pintando la misma pieza; girar el móvil a mitad.
- [ ] **Step 6: Commit** — `crear: pintar en la pared, trazo a trazo`

### Task 8: La patrulla en la calle

**Files:** Create `coche.ts`; Modify `escena.ts`, `VistaCalle.tsx`, `Crear.tsx`, `../style.css`; Test `source/src/test/coche.test.ts`

**Interfaces:**
- Consumes: `Patrulla`, `rutaPatrulla`, `pasosEscondite`, `reaparicion` (2 y 4); `Controles.soltarTrazo` (7)
- Produces: `class Coche { readonly grupo: THREE.Group; poner(e: { p: Punto; rumbo: number }, ahora: number, parpadea: boolean): void; dispose(): void }`; `Escena.alPatrulla: ((e: EstadoPatrulla, s: Suceso[]) => void) | null`; `Escena.recolocar(p: Punto): void`

- [ ] **Step 1: Tests que fallan**: `'el coche'` va sobre la calzada (−0,14 m), mira hacia su rumbo y no parpadea con `parpadea: false`; `'sin pintar no se crea'`.
- [ ] **Step 2: Ver que fallan.**
- [ ] **Step 3: Implementar.** El coche se crea al entrar por primera vez en Crear. `pasosEscondite` avanza en segundo plano al entrar; hasta que acabe, vale `Infinity`. El tiempo corre con los fotogramas de la escena, que se piden mientras haya Crear, alerta o vigilancia; con la pestaña oculta no hay fotogramas y el tiempo se para.
- [ ] **Step 4: Interfaz.** Alerta: borde parpadeante (fijo con «reducir movimiento»), flecha hacia `origen` respecto a la cámara y «Patrulla en N s»; al verte, «¡Te ven!» y una barra. «Te has librado.» Al pillarte, por orden: `soltarTrazo`, salir de Crear, `recolocar` y «Te han pillado. Lo pintado sigue ahí.»; «Pintar» desactivado con «Esquina vigilada: N s». En alerta, «Vista aérea» y «Pintar» desactivados con «Espera a que pase la patrulla.». Los avisos llevan `role="status"`, sin anunciar cada segundo.
- [ ] **Step 5: Forzarla en las pruebas:** `?patrulla=ya` pone la primera a los 3 s.
- [ ] **Step 6: Comprobar en el navegador**, en los dos tamaños: irse a tiempo, y quedarse hasta que te pille; después de que te pille, lo guardado sigue.
- [ ] **Step 7: Commit** — `patrulla: el coche, el aviso y los dos finales`

### Task 9: Comprobación final

**Files:** Modify `README.md`; Create `docs/superpowers/plans/2026-12-27-poc-patrulla-resultado.md`

- [ ] **Step 1:** Tests completos en verde y compilado al día.
- [ ] **Step 2:** Los cinco puntos de «Cómo se comprueba» del diseño, en Chrome real con GPU, a 1280 × 800 y 390 × 844 táctil, en azul y en negro. Una captura por punto y tamaño, en `docs/superpowers/plans/capturas-poc/`.
- [ ] **Step 3:** Póster guardado con la versión de `main`: sigue en su sitio al abrir la POC.
- [ ] **Step 4:** `medir.mjs` antes y después: quien solo pasea no pierde fluidez, y en `calma` fuera de Crear no se piden fotogramas.
- [ ] **Step 5:** El resultado: qué cambió, cómo probarlo, qué se verificó de verdad, qué quedó fuera y el paso mínimo para dos navegadores (del diseño). README: una sección corta de la POC.
- [ ] **Step 6: Commit** — `docs: resultado de la POC de la patrulla`. Después, el usuario juega y se ajustan los valores de `ajustes.ts`.
