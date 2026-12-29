# Comisarías, hospitales y racha: plan

> **Para quien lo ejecute:** SUB-SKILL OBLIGATORIA: superpowers:subagent-driven-development (recomendada) o superpowers:executing-plans, tarea a tarea. Los pasos llevan casilla (`- [ ]`).

**Objetivo:** que al pillarte la patrulla, o al matarte un coche, salgas de una comisaría o de un hospital reales del barrio sin latas y con la racha a 0, y con lo pintado intacto.

**Arquitectura:** dos módulos de cuentas puras, `sedes.ts` (sitios, sorteo, pérdidas) y `racha.ts` (cuenta y guardado). `escena.ts` aplica las pérdidas y mueve al jugador; `VistaCalle.tsx` guarda la racha y enseña el cartel. Los rótulos son una malla propia y los mapas ganan una chapa.

**Tecnología:** TypeScript, React, three.js y canvas 2D. Tests con `node --test`. Sin dependencias nuevas.

**Diseño:** `docs/superpowers/specs/2026-12-29-comisarias-hospitales-design.md`

## Para todas las tareas

- Se trabaja en `/home/ken/Desktop/html/urban-sticker-comisarias`, rama `comisarias`. Sin push, sin publicar y sin unir a `main`.
- `source/node_modules` es un enlace al de `urban-sticker`: no ejecutar `npm ci` ni `npm install` en esta carpeta.
- `git commit` va solo en su llamada, sin otras órdenes, y termina con `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`.
- Tests de un fichero, desde `source/`: `node --test --experimental-strip-types --disable-warning=ExperimentalWarning src/test/<fichero>`. Todos: `npm test`.
- Código, nombres y comentarios en español y con el estilo de alrededor. Lo ajustable, en `ajustes.ts`.
- Sin escudos, nombres ni marcas. La cruz es blanca sobre rojo, nunca roja sobre blanco.
- Lo pintado, lo pegado y la obra no se tocan en ningún camino.
- Textos exactos: «No te quedan latas. Busca una por la acera.», «Te han requisado N latas», «Racha perdida: N piezas», «Récord: N», «Lo pintado sigue ahí.»

## Lo que más puede fallar

1. Que las latas se rellenen solas en calma y deshagan el castigo (tarea 3).
2. Que se recupere la racha retocando piezas viejas con un punto (tarea 2).
3. Que se salga dentro de una pared, en la calzada o en un recinto (tarea 1).
4. Que el singular quede mal («1 latas», «1 piezas») o se anuncie una pérdida que no hay (tarea 4).
5. Que un guardado roto, o sin permiso para guardar, rompa la web o la racha (tarea 2).

---

### Tarea 1: los sitios y el sorteo

**Ficheros:** crear `source/src/calle/sedes.ts` y `source/src/test/sedes.test.ts`; modificar `source/src/calle/ajustes.ts`.

**Da:**
- `AJUSTES.sedes = { lejos: 60, latas: { comisaria: 0, hospital: 1 }, cojera: 10, lata: [3, 8], rotulo: { ancho: 2.4, alto: 0.5, y: 3.2 } }`
- `type TipoSede = 'comisaria' | 'hospital'`; `type Sede = { id: string; tipo: TipoSede; p: Punto }`
- `SEDES: readonly Sede[]`: `luna` y `tudescos` (comisaría, `[124, 280]` y `[237, 444]`), `palma` y `universidad` (hospital, `[90, -140]` y `[192, -135]`)
- `sortearSede(desde: Punto, azar: () => number, tipo?: TipoSede): Sede`
- `type Puerta = { sede: Sede; centro: [number, number, number]; normal: Punto; sale: Punto; rumbo: number }`
- `puertaDe(m: Mundo, sede: Sede): Puerta | null`: `centro`, el del rótulo; `sale`, el punto de acera donde apareces; `rumbo`, hacia fuera de la pared
- `rellenarLatas(latas: number, castigado: boolean, calma: boolean, escapa: boolean): { latas: number; castigado: boolean }`

- [ ] **Paso 1: tests** (con `zonaReal()` y `crearMundo`):
  - `sortearSede`: con azar fijo sembrado y 4000 tiradas desde `[-400, 0]`, cada tipo sale entre el 45 % y el 55 %, y dentro de cada tipo salen los dos sitios.
  - Desde el punto de cada sede, 200 tiradas con su tipo: nunca sale ella. Con `tipo: 'hospital'`, siempre hospital.
  - `puertaDe`, en las cuatro: no es null; `libre(m, sale)`, `!sobreCalzada(m, sale)` y `recintoEn(m, sale) === null`; `sale` a 1–4 m de la pared y a menos de 15 m de `sede.p`; `vistaLibre` del centro a `sale` sin nada en medio.
  - El rótulo cabe entero en su tramo y queda a más de 2 m de cada cartel de `sitiosCarteles` y a más de 2,5 m de cada local de `malasana-vida.json`.
  - `rellenarLatas(0, true, true, false)` → `{ latas: 0, castigado: true }`; `(3, true, true, false)` → `{ 3, false }`; `(1, true, true, true)` → `{ 3, false }`; `(1, false, true, false)` → `{ 3, false }`; `(5, false, true, false)` → `{ 5, false }`; `(0, false, false, false)` → `{ 0, false }`.
- [ ] **Paso 2:** ejecutarlos; fallan porque no existe `sedes.ts`.
- [ ] **Paso 3: implementar.** `puertaDe` parte del tramo de fachada más cercano (`edificiosCerca` y `tramos`), se queda en el trozo a la vista (`aLaVista`) y mueve el rótulo a lo largo de él hasta cumplir los tests. Si el más cercano da a un patio, el siguiente.
- [ ] **Paso 4:** pasan. **Paso 5:** commit `sedes: comisarías y hospitales en su sitio, sorteo y latas que se pierden`.

### Tarea 2: la racha

**Ficheros:** crear `source/src/calle/racha.ts` y `source/src/test/racha.test.ts`; modificar `source/src/calle/castigo.ts` y `source/src/test/castigo.test.ts`.

**Da:**
- `type Racha = { version: 1; cuenta: number; record: number; contadas: string[] }` (`contadas`: ids de las últimas 200 piezas que ya han contado; no se vacía al perderla)
- `rachaNueva(piezas: string[]): Racha`: a 0, con las ya pintadas en `contadas`, para que retocarlas no sume
- `sumarPieza(r: Racha, pieza: { id: string; metros: number }): Racha`: el mismo objeto si no cuenta
- `perderRacha(r: Racha): Racha`: `cuenta` a 0; récord y `contadas`, iguales
- `leerRacha(a: Pick<Storage, 'getItem'> | null, clave: string): Racha | null`; `guardarRacha(a: Pick<Storage, 'setItem'> | null, clave: string, r: Racha): boolean`
- `Castigo.alCargar(): Pendiente & { cogido: boolean }`: `cogido`, si se cerró con la patrulla encima

- [ ] **Paso 1: tests:**
  - 3,9 m no cuenta y 4 m sí (`AJUSTES.obra.metros`); la misma id dos veces cuenta una; el récord sube con la cuenta y no baja al perder.
  - Tras `perderRacha`, retocar una pieza contada no suma y una nueva deja la cuenta en 1. Una pieza de `rachaNueva(['a'])` tampoco suma.
  - Con 250 piezas, `cuenta` es 250 y `contadas.length` es 200.
  - `leerRacha`: null sin nada, con JSON roto, otra versión, cuenta negativa o decimal, récord menor que la cuenta, ids que no son texto o un `getItem` que lanza. Ida y vuelta igual. `guardarRacha` devuelve false si no hay almacén o si `setItem` lanza.
  - `alCargar`: `cogido` es true con alerta viva y false en la segunda carga, con la alerta caducada y con solo zona vigilada.
- [ ] **Paso 2:** fallan. **Paso 3:** implementar, con la forma de `leerObra` y `guardarObra`. **Paso 4:** pasan los dos ficheros.
- [ ] **Paso 5:** commit `racha: piezas seguidas sin que te pillen, con récord`.

### Tarea 3: perder y salir por la puerta

**Ficheros:** modificar `source/src/calle/escena.ts` (`reaparicion`, `avanzarReaparicion`, `avanzarPatrulla`, `avanzarAtropello`), `source/src/calle/latasCalle.ts` y sus tests, y `source/src/test/reproductor.test.ts`.

**Usa:** todo lo de la tarea 1.

**Da:**
- `LatasCalle.dejar(m: Mundo, p: Punto, rumbo: number): boolean`: una lata de pie en la acera, a `AJUSTES.sedes.lata` metros y delante de quien mira a `rumbo`
- `type Salida = { tipo: TipoSede; latas: number }` (`latas`: las que has perdido)
- `Escena.alPerder: ((s: Salida) => void) | null`: al cogerte o morir, antes de moverte
- `Escena.alSalir: (() => void) | null`: ya en la puerta y con dos fotogramas dibujados
- `Escena.sedeDePrueba: TipoSede | null`

- [ ] **Paso 1: tests:**
  - `dejar`, desde la puerta de las dos comisarías: la lata está libre, en acera, fuera de recintos, entre 3 y 8 m, a la vista (`vistaLibre`) y a menos de 60° del rumbo; andando hasta ella se coge.
  - Reproductor: un salto de 400 m entre dos tramos no da ninguna posición intermedia.
- [ ] **Paso 2:** ejecutarlos: falla `dejar`; el del reproductor puede pasar ya, y se queda como guardia.
- [ ] **Paso 3: implementar:**
  - Con `'pillado'` o al morir: se sortea la sede (al morir, `'hospital'`; si no, `sedeDePrueba` o el sorteo). En ese momento las latas pasan a `AJUSTES.sedes.latas[tipo]`, `castigado` a true, y se avisa con `alLatas` y `alPerder`. Las perdidas son `max(0, antes - ahora)`.
  - `reaparicion` gana `puerta: Puerta | null`. Con puerta no se busca acera: cumplido `FUNDIDO_S` se llama a `calle(conSitioDetras(...))` con `sale` y `rumbo`. Después, porque `ponerJugador` lo borra: en el hospital, `cojera = AJUSTES.sedes.cojera`; en comisaría, `latasCalle.dejar`.
  - Si `puertaDe` da null, `pasosReaparicion` como hasta ahora, con las mismas pérdidas.
  - La línea que rellena las latas en calma pasa a `rellenarLatas`, con `sucesos.includes('escapas')`.
  - El camino del vigilante (`'echado'`) no cambia.
- [ ] **Paso 4:** pasa `npm test`. **Paso 5:** commit `al pillarte sales de la comisaría o del hospital, con las latas perdidas`.

### Tarea 4: lo que se ve en pantalla

**Ficheros:** crear `source/src/calle/Salida.tsx`, `source/src/calle/salida.ts` y `source/src/test/salida.test.ts`; modificar `VistaCalle.tsx`, `Obra.tsx` y `source/src/style.css`.

**Usa:** `alPerder`, `alSalir`, `sedeDePrueba`, la racha y `cogido`.

**Da:**
- `lineasSalida(x: { tipo: TipoSede; latas: number; racha: number; record: number }): { titulo: string; lineas: string[] }`
- `CartelSalida(props: { titulo: string; lineas: string[]; fuera: boolean })`
- `ObraEnCalle` gana `racha: number`; `ObraEnMenu`, `racha: number` y `record: number`

- [ ] **Paso 1: tests** de `lineasSalida`:
  - Comisaría, 5 latas, racha 9, récord 12 → `COMISARÍA` y `['Te han requisado 5 latas', 'Racha perdida: 9 piezas', 'Récord: 12', 'Lo pintado sigue ahí.']`.
  - Con 1 y 1: «1 lata» y «1 pieza». Con 0 latas, 0 de racha y récord 0, solo la última línea.
  - Hospital, 2 latas → `HOSPITAL` y «Has perdido 2 latas»; en el hospital se añade «Cojeas 10 s» antes de la última.
- [ ] **Paso 2:** fallan. **Paso 3: implementar:**
  - Racha en `claveLocal(location.pathname, 'racha')`, con un ref como el de la obra. Si `leerRacha` da null, `rachaNueva` con las piezas propias. Si `alCargar().cogido`, `perderRacha`.
  - En `alDejarPieza`, la racha suma antes del corte por `tocaCalle`: cuenta en cualquier calle, también con la obra terminada. Online, solo `misTrazos`.
  - `alPerder`: se guarda la racha perdida al momento, y el cartel usa la cuenta de antes. Sustituye a las notas «Te han pillado…» y «Te ha matado un coche…».
  - El fondo del cartel es blanco opaco desde los 0,4 s hasta `alSalir`, y se va en 0,5 s; el texto sigue hasta los 4 s. `pointer-events: none`, `role="status"`, legible a 320 px y sin animar con «reducir movimiento». El `calle-fundido` de siempre se queda para el vigilante.
  - `empezarACrear` con 0 latas: la nota exacta, y no abre «Pintar». Pegar no se toca.
  - «Racha N» en el chip de la obra a partir de 1. En el menú, «Racha N · Récord N» si el récord es mayor que 0.
  - `?sede=comisaria` o `?sede=hospital` pone `sedeDePrueba`, como los demás parámetros de prueba.
- [ ] **Paso 4:** pasa `npm test`. **Paso 5:** commit `cartel al salir y la racha en la calle y en el menú`.

### Tarea 5: rótulos y mapas

**Ficheros:** crear `source/src/calle/rotulosSedes.ts` y `source/src/test/rotulosSedes.test.ts`; modificar `escena.ts` (junto a `prepararCarteles`, y `enMapa`), `minimapa.ts` y `source/src/test/minimapa.test.ts`.

**Usa:** `SEDES`, `puertaDe`.

**Da:**
- `class RotulosSedes { readonly malla: THREE.Mesh; constructor(puertas: Puerta[], textura: THREE.Texture); dispose(): void }` y `dibujarRotulos(): THREE.Texture`
- `EnMapa` gana `sedes: { p: Punto; tipo: TipoSede }[]`

- [ ] **Paso 1: tests:** la malla de las cuatro puertas es una sola, con un material; cada rótulo queda por fuera de su pared, entre 0,05 y 0,15 m, y la banderola a 2,8 m del suelo o más. En el minimapa, con un lienzo falso como el de sus tests, se dibuja la sede a menos de `ALCANCE` y no la de más lejos.
- [ ] **Paso 2:** fallan. **Paso 3: implementar:**
  - Una sola textura de canvas: «COMISARÍA» en blanco sobre el azul de los carteles con una placa de estrella lisa, y «HOSPITAL» en blanco sobre rojo con cruz blanca. Rótulo de 2,4 × 0,5 m y banderola de 0,6 m por las dos caras. Solo a pie de calle.
  - En el minimapa y en el mapa ampliado, chapa redonda del mismo color y dibujo, debajo de las bicis, la policía y el jugador.
- [ ] **Paso 4:** pasa `npm test`. **Paso 5:** commit `rótulos de comisaría y hospital, también en los mapas`.

### Tarea 6: compilar, jugarlo y contarlo

**Ficheros:** `README.md`, lo compilado en `assets/` y `docs/superpowers/plans/2026-12-29-comisarias-hospitales-resultado.md`.

- [ ] **Paso 1:** `npm test` y `npm run build` en `source/`, sin fallos. `git status` solo con los `assets` que ya estaban en git.
- [ ] **Paso 2: en el navegador**, con un puerto reservado con `ccres`, en escritorio y a 390 × 844:
  - Dejarse coger con `?sede=comisaria`: cartel, puerta a la espalda, 0 latas, «Pintar» lo niega, pegar funciona, la lata se ve y al cogerla ya se pinta. Las latas siguen en 1 pasados 30 s.
  - Lo mismo con `?sede=hospital`: 1 lata y cojera de 10 s.
  - Atropello mortal con el parámetro que ya existe: hospital.
  - Que te eche el vigilante: apareces cerca y no pierdes nada.
  - Recargar en plena persecución: racha a 0 y mismo sitio. Lo pintado y la obra, igual que antes en todos los casos.
  - Las cuatro fachadas y los dos mapas, con captura. Consola sin errores.
- [ ] **Paso 3:** fps delante de cada rótulo con `source/herramientas/medir.mjs`, contra `main` en el mismo sitio y la misma máquina. Si baja más de un 5 %, se arregla antes de seguir.
- [ ] **Paso 4:** README (patrulla, latas, atropellos y mapas) y el resultado, con números, capturas y lo que quede por probar en el móvil.
- [ ] **Paso 5:** commit `comisarías y hospitales: web recompilada, readme y resultado`.
