# Jugadores en directo: plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** ver a los demás jugadores moverse por la calle gastando como mucho 1.800 mensajes por hora y jugador.

**Architecture:** el navegador graba su recorrido (`grabador.ts`) y lo manda cuando dice el servidor. El servidor (`vecinos.ts`, lógica pura) reparte y fija ritmos. El navegador lo reproduce con retraso (`reproductor.ts`) y lo dibuja (`ajenos.ts`).

**Tech Stack:** TypeScript, Three.js, Durable Objects con hibernación, `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-29-jugadores-design.md`

## Global Constraints

- Sin temporizadores en el servidor y sin escribir recorridos en SQLite.
- `source/src/comun/` y `servidor/src/vecinos.ts`, sin DOM ni Three.js.
- Ritmos: 0, 2, 4 y 10 s. Cerca: 300 m. Se ve a 150 m. Máximo 12 muñecos y 50 personas.
- Cortes del cupo: 50.000 y 80.000 mensajes de 100.000 al día, en UTC.
- Sin servidor configurado, el juego no cambia.
- Ni push, ni desplegar, ni unir a `main`.
- Hasta que la sesión de online avise, no tocar `VistaCalle.tsx`, `compartido.ts`, `barrio.ts` ni `assets/`.

## Review Focus

1. El objeto se duerme y despierta: los vecinos y los ritmos se rehacen solo con las fichas (tarea 3).
2. Una ruta hostil (NaN, tiempos hacia atrás, miles de muestras) se rechaza entera (tarea 1).
3. Llegan dos rutas juntas o una tarde: el muñeco no va hacia atrás (tarea 4).
4. La pestaña estuvo congelada: el grabador no manda minutos de golpe ni una línea falsa (tarea 2).
5. Alguien se va a mitad de un tramo: acaba el tramo y desaparece, sin quedarse clavado (tarea 4).

---

### Task 1: Formato de los recorridos y mensajes

**Files:** Create `source/src/comun/recorrido.ts`; Modify `source/src/comun/protocolo.ts`; Test `source/src/test/recorrido.test.ts`

**Interfaces — Produces:**
- `GESTOS = ['pie','agachado','aire','trepa','pinta','pega','bici','suelo'] as const`, `type Gesto`
- `type Muestra = { t: number; x: number; y: number; z: number; rumbo: number; gesto: Gesto }` (ms del reloj de quien manda, metros, radianes)
- `type Tramo = number[]`: seis enteros por muestra (ms, cm, cm, cm, milirradianes de −3142 a 3142, índice del gesto)
- `escribirRuta(m: readonly Muestra[]): Tramo`, `leerRuta(x: unknown): Muestra[] | null`, `MAX_MUESTRAS = 120`
- `DelNavegador` gana `{ t: 'ruta'; tramo: Tramo }`; `DelServidor`, `{ t: 'ritmo'; cada: number }`, `{ t: 'ruta'; quien: number; tramo: Tramo }` y `{ t: 'sefue'; quien: number }`

- [ ] Pruebas: ida y vuelta con error de 1 cm y 1 mrad como mucho; `leerRuta` da null con lista vacía, longitud que no es múltiplo de 6, 121 muestras, `NaN`, decimales, tiempos que no crecen, gesto 8 y |x| mayor de 1.000.000 cm; los tres mensajes nuevos se leen, y con un `cada` que no sea 0, 2, 4 o 10 dan null.
- [ ] Ejecutar y ver que fallan; programar; ejecutar y ver que pasan. `VERSION` no se sube todavía.
- [ ] Commit.

### Task 2: Grabar

**Files:** Create `source/src/calle/red/grabador.ts`; Test `source/src/test/grabador.test.ts`

**Interfaces — Consumes:** tarea 1. **Produces:** `class Grabador { ritmo(cada: number): void; apuntar(m: Muestra): Tramo | null }`; `apuntar` se llama cada 100 ms, con fotogramas o sin ellos (parada, la escena no dibuja), y devuelve lo que hay que mandar ya, o null.

- [ ] Pruebas: con ritmo 0, nunca devuelve nada; al pasar de 0 a 2, la siguiente llamada devuelve una muestra; andando 60 s a ritmo 2 salen 30 o 31 tramos, y a ritmo 4, 15 o 16; en línea recta un tramo lleva 2 muestras; al girar conserva la esquina con 5 cm de error; quieto 60 s, como mucho 1 tramo; cada tramo empieza donde acabó el anterior; tras 60 s sin llamadas, el tramo solo lleva la posición nueva.
- [ ] Ver que fallan, programar, ver que pasan, commit.

### Task 3: Vecinos y ritmos en el servidor

**Files:** Create `servidor/src/vecinos.ts`; Test `servidor/test/vecinos.test.ts`. Después del aviso, Modify `servidor/src/barrio.ts` e `index.ts`.

**Interfaces — Consumes:** tarea 1. **Produces:**
- `type Presente = { quien: number; cuadros: string[]; donde: Tramo | null; cada: number; ve: number[] }` (va dentro de la ficha del socket)
- `ritmoDe(yo: Presente, otros: readonly Presente[], gastado: number): number`
- `type Envio = { a: number; m: DelServidor }` (`a`: el `quien` de quien lo recibe)
- `repartir(todos: readonly Presente[], gastado: number): Envio[]`: tras cualquier cambio, los `ritmo`, `ruta` y `sefue` que faltan por mandar; actualiza `cada`, `ve` y, a ritmo 0, `donde`
- `mover(todos: readonly Presente[], yo: Presente, tramo: Tramo, gastado: number): Envio[]`: al llegar una ruta

- [ ] Pruebas: solo, 0; dos vecinos sin posición, 2; a 301 m, 10; a 299 m, 2; con 50.000 gastados, 4; con 80.000, 0 y `sefue` a todos; quien llega recibe la última posición; al alejarse, `sefue` a los dos; repetir `repartir` sin cambios no manda nada; con las fichas pasadas por JSON sale lo mismo.
- [ ] Ver que fallan, programar, ver que pasan, commit.
- [ ] Tras el aviso: conectarlo en `barrio.ts` (`ver`, `ruta`, `alCerrar`, 51.ª persona) con pruebas en `barrio.test.ts`; commit.

### Task 4: Reproducir

**Files:** Create `source/src/calle/red/reproductor.ts`; Test `source/src/test/reproductor.test.ts`

**Interfaces — Consumes:** tarea 1. **Produces:** `type Visto = Muestra & { quien: number; velocidad: number }`; `class Reproductor { retraso: number; recibir(quien: number, m: readonly Muestra[], ahora: number): void; sefue(quien: number): void; vaciar(): void; en(ahora: number): Visto[] }` (`ahora` y `retraso`, en ms)

- [ ] Pruebas: interpola posición, y el rumbo por el lado corto; no se mueve hacia atrás con un tramo que llega 1 s tarde ni con dos juntos; sin tramo nuevo se queda quieto con velocidad 0; un tramo que empieza a más de 1 m de donde acabó el anterior no se camina; al cambiar `retraso` no salta; `sefue` lo quita al acabar su tramo; no guarda muestras ya pasadas.
- [ ] Ver que fallan, programar, ver que pasan, commit.

### Task 5: Dibujar los muñecos

**Files:** Create `source/src/calle/ajenos.ts`; Modify `figuras.ts`, `escena.ts`; Test `source/src/test/ajenos.test.ts`

**Interfaces — Consumes:** `Visto`. **Produces:** `elegir(vistos: readonly Visto[], yo: Punto): Visto[]`; `class Ajenos { poner(vistos: readonly Visto[], dt: number, camara: THREE.Camera): void; dispose(): void }`; `Escena.alMoverse: ((m: Omit<Muestra, 't'>) => void) | null`; `Escena.ajenos(vistos: readonly Visto[]): void`

- [ ] Pruebas: `elegir` da como mucho 12, los más cercanos y a 150 m o menos; el color sale de `quien` y es siempre el mismo; al irse alguien, su muñeco se reutiliza.
- [ ] Programar sobre `escena.ts` ya unido con `main`; commit.

### Task 6: Conectarlo

**Files:** Modify `useCompartido.ts`, `conexion.ts`, `VistaCalle.tsx`, la parte de `compartido.ts` que decide qué se enseña; Create `source/src/calle/red/pestana.ts`; Test junto a cada uno

**Interfaces — Consumes:** todo lo anterior.

- [ ] Pruebas: una marca ajena no sale en la vista hasta pasado el retraso, la propia sale al momento y una ajena con `n` menor que una propia ya confirmada no se pierde; la segunda pestaña queda en pausa y «Jugar aquí» le pasa el turno.
- [ ] Programar, subir `VERSION` a 2 y poner `paraElTiempo` a falso con servidor; commit.

### Task 7: Medir

**Files:** Create `servidor/herramientas/muchos.mjs`, `docs/superpowers/plans/2026-12-29-jugadores-resultado.md`

- [ ] 50 clientes contra `wrangler dev` durante 10 minutos: 0 errores y mensajes por cliente dentro de lo previsto.
- [ ] Dos ventanas en el portátil: los seis criterios del §7 menos el móvil, que queda para Ken.
- [ ] Compilar la web sin servidor, revisar la rama entera y commit.
