# Persecuciones a la vista de todos, paso 1: verlas y tirar latas

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** que los demás jugadores vean la policía que persigue a uno y puedan pararla con una lata.

**Architecture:** cada navegador sigue moviendo su propia patrulla y añade sus muestras al mensaje `ruta` que ya manda; el servidor solo lo reparte y sube el ritmo a 0,5 s cuando hay alguien cerca. El que mira la reproduce con el retraso de su dueño. La lata es un mensaje `lata` que el servidor pasa al perseguido, y es su navegador el que aturde al policía.

**Tech Stack:** TypeScript con `node --test`, Three.js 0.188, React 19, Cloudflare Workers con un Durable Object.

**Spec:** `docs/superpowers/specs/2026-12-29-policia-online-design.md`, §3, §4, §6 y §7 (criterios 1–5 y 10). El §5 (el cebo) **no** entra: tendrá su plan cuando Ken haya jugado este.

## Global Constraints

- Worktree `/home/ken/Desktop/html/urban-sticker-policia`, rama `policia-online`. Rutas relativas a él.
- Sin push, sin unir a `main`, sin publicar la web y sin desplegar en Cloudflare: cada cosa necesita el visto bueno de Ken.
- `VERSION` sigue en 1. Los campos nuevos de `ruta` pueden faltar; si no se entienden se descartan ellos y el recorrido vale.
- Sin servidor, o solo, nada cambia: todas las pruebas de antes pasan sin tocarlas, salvo las que comparen tipos ampliados aquí.
- `source/src/comun/` no importa Three.js ni usa el DOM (`sinThree.test.ts`).
- Código, comentarios y textos en español, con sangría de un espacio, como lo que hay. Los valores de juego van en `ajustes.ts`.
- Un `git commit` va en una llamada aparte de lo que cambia ficheros (lo exige un hook), con las líneas de atribución de la sesión.
- Valores: a 50 m se entra al ritmo de 0,5 s y a 70 se sale; margen de llegada, 300 ms; 6 s de cola; policía ajena a 150 m o menos, 6 policías y 3 vehículos (una pareja de motos cuenta como uno); aviso a 60 m; lata, 14 m y 10 s; se descarta si quien la tira está a más de 40 m del policía; las latas no se rellenan hasta 5 s sin persecuciones ajenas a 150 m.
- Textos exactos: «¡Persiguen a alguien! Tírale una lata a la policía», «¡Te han echado una mano!».

**Pruebas:** en `source/`, `npm ci` la primera vez y `npm test`; en `servidor/`, `npm ci` y `npm test`. Un solo fichero: `node --test --experimental-strip-types --disable-warning=ExperimentalWarning src/test/<fichero>.test.ts`.

## Review Focus

1. Acaba la persecución y el perseguido se queda quieto: el coche y los policías tienen que desaparecer en las otras pantallas, no quedarse ahí (tarea 3).
2. Llega una lata para un policía que ya no está, ya está aturdido o vuelve al coche: no hace nada ni sale el aviso (tareas 2 y 6).
3. `policia` malformado o enorme de otro navegador: se ignora, y el muñeco sigue andando (tarea 1).
4. El perseguido se desconecta a mitad de la carrera: sus policías se van con él y no se quedan corriendo en el sitio (tareas 4 y 5).
5. Al volver de 0,5 a 2 s, los muñecos no se quedan parados un instante ni saltan (tareas 3 y 4).

## Ficheros

| Fichero | Qué hace |
|---|---|
| `source/src/comun/policia.ts` (nuevo) | tipos y formato de viaje de la policía |
| `source/src/comun/recorrido.ts`, `protocolo.ts` | muestras genéricas; campos y mensajes nuevos |
| `source/src/calle/patrulla.ts`, `persecucion.ts` | número de cada policía; aturdir por número |
| `source/src/calle/red/fotoPolicia.ts` (nuevo) | de la patrulla propia a lo que se cuenta de ella |
| `source/src/calle/red/grabador.ts`, `reproductor.ts`, `directo.ts` | grabar, reproducir y conectar |
| `source/src/calle/ayuda.ts` (nuevo) | cuentas de ayudar: a quién va la lata, el mareo, el relleno y el aviso; sin Three.js |
| `source/src/calle/policiaAjena.ts` (nuevo) | dibujar la policía de otros |
| `servidor/src/vecinos.ts`, `barrio.ts` | ritmo de 0,5 s y reparto de `lata` |

---

### Task 1: Lo que viaja

**Files:** Create `source/src/comun/policia.ts`; Modify `source/src/comun/recorrido.ts`, `source/src/comun/protocolo.ts`; Test `source/src/test/policia-comun.test.ts`, `source/src/test/recorrido.test.ts`

**Interfaces — Produces:**

```ts
// recorrido.ts: lo de ahora, sin cambiar su firma, hecho con estas dos
type Con<N extends string> = { t: number; x: number; y: number; z: number; rumbo: number; gesto: N };
escribirMuestras<N extends string>(m: readonly Con<N>[], nombres: readonly N[]): Tramo
leerMuestras<N extends string>(x: unknown, nombres: readonly N[]): Con<N>[] | null

// policia.ts
FASES = ['aviso', 'persecucion', 'detenido', 'vuelta'] as const            // type Fase
HACE = ['corre', 'porra', 'golpea', 'aturdido', 'tirado', 'trepa', 'moto'] as const   // type Hace
OCUPA = ['con', 'sin'] as const                                            // type Ocupa: con sus policías dentro o encima, o vacío
type Pista<N extends string> = { id: number; muestras: Con<N>[] }
type Vehiculo = Pista<Ocupa> & { clase: 'coche' | 'moto' }                 // id: 0 el coche o la primera moto, 1 la segunda
type Policia = { fase: Fase; secreta: boolean; polis: Pista<Hace>[]; vehiculos: Vehiculo[] }
type PoliciaViaja = { f: number; s: 0 | 1; p: [number, Tramo][]; v: [number, 0 | 1, Tramo][] }  // v: id, clase (0 coche, 1 moto), tramo
escribirPolicia(p: Policia): PoliciaViaja
leerPolicia(x: unknown): Policia | null

// protocolo.ts
// DelNavegador: { t: 'ruta'; tramo: Tramo; cada?: number; policia?: PoliciaViaja } | { t: 'lata'; a: number; poli: number }
// DelServidor:  { t: 'ruta'; quien: number; tramo: Tramo; cada?: number; policia?: PoliciaViaja } | { t: 'lata'; de: number; poli: number }
RITMOS = [0, 0.5, 2, 4, 10]
```

`id` de un policía: entero de 32 bits sin signo. Topes: 2 policías, 2 vehículos y `MAX_MUESTRAS` por pista. Con las dos listas vacías es válido y significa «ya no queda nadie».

- [ ] **Step 1: pruebas que fallan**, en `policia-comun.test.ts`:
  - ida y vuelta: `leerPolicia(JSON.parse(JSON.stringify(escribirPolicia(p))))` es `p` para una persecución con dos policías (`corre`→`porra`, `aturdido`) y el coche `sin`, y para dos motos `con`;
  - listas vacías: se lee igual;
  - `null` con: tres policías, tres vehículos, `f: 4`, dos policías con el mismo `id`, un `id` de `-1`, `1.5` o `2 ** 32`, un tramo vacío o de más de 120 muestras;
  - `leerDelNavegador` de una `ruta` con `policia: { f: 9 }` devuelve la `ruta` **sin** `policia`; con `cada: 3`, sin `cada`; con ambos bien, los dos;
  - lo mismo en `leerDelServidor`, y `ritmo` con `cada: 0.5` se acepta;
  - `lata`: `{ a, poli }` enteros de 32 bits; con uno de texto, `null`;
  - el mensaje más grande posible (5 pistas de 120 muestras con valores máximos) ocupa menos de `MAX_TEXTO` (65.536).
- [ ] **Step 2:** `npm test` en `source/`: fallan solo las nuevas.
- [ ] **Step 3: programar.** `ruta` se rehace campo a campo; un campo opcional que no vale no se incluye (ni como `undefined`: hay pruebas con `deepEqual`).
- [ ] **Step 4:** `npm test` en `source/` y en `servidor/`: todo pasa.
- [ ] **Step 5: commit** «policia online: formato de lo que viaja».

### Task 2: Un número para cada policía

**Files:** Modify `source/src/calle/persecucion.ts`, `source/src/calle/patrulla.ts`; Create `source/src/calle/red/fotoPolicia.ts`; Test `source/src/test/foto-policia.test.ts`

**Interfaces — Consumes:** `Fase`, `Hace`, `Ocupa` (tarea 1). **Produces:**

```ts
// persecucion.ts
type Agente = … & { poli?: number }           // el vigilante no lleva
bajar(coche, camino = [], motos = null, polis: readonly number[] = []): void
desde(j: Jugador, poli?: number): void
// patrulla.ts
EstadoPatrulla.polis: readonly number[]       // los de esta salida: [] si no hay; 2 desde el aviso; 1 con el secreta
Patrulla.numero: () => number                 // público, por defecto un Uint32 de crypto.getRandomValues; las pruebas lo cambian
Patrulla.aturdirA(poli: number, s: number): boolean   // como aturdir, por número
// fotoPolicia.ts
type Quieta<N> = { id: number; x: number; y: number; z: number; rumbo: number; gesto: N }
type Foto = { fase: Fase; secreta: boolean; polis: Quieta<Hace>[]; vehiculos: (Quieta<Ocupa> & { clase: 'coche' | 'moto' })[] }
fotoPolicia(e: EstadoPatrulla, alto: (p: Punto) => number): Foto | null
```

Reglas de `fotoPolicia`:
- `null` si no hay ni coche, ni motos, ni agentes.
- Fase: la de la patrulla y, si es `calma`, `vuelta`.
- Gesto de cada policía, el primero que valga: `tirado`, `aturdido`, `trepa`, `moto` (montado), `golpea` (`golpe > 0`, o fase `detenido` con la porra arriba), `porra` (`porra > 0.5`), `corre`.
- De camino en moto aún no hay agentes: salen dos policías con gesto `moto` y los números de `e.polis`, en el sitio de cada moto. Al irse en moto, igual.
- Coche: `con` si no hay agentes en la calle. Moto: `sin` si está `sola`.
- El filtro de `Persecucion.volver` cambia los índices: el número viaja en el `Agente`, nunca se saca del índice.

- [ ] **Step 1: pruebas que fallan**, con la patrulla de `patrulla-estados.test.ts` (`nueva`, `avisada`, `correr`):
  - en calma y sin coche, `null`; en el aviso, fase `aviso`, 0 policías y un coche `con`; al bajarse, fase `persecucion`, 2 policías con números distintos y el coche `sin`;
  - los mismos dos números durante persecución, detención y vuelta, también cuando solo queda uno por subir al coche;
  - con `conMotos = 1`: en el aviso, 2 policías `moto` y 2 motos `con`, con los mismos números que al bajar;
  - `secreta(...)`: un policía, `secreta: true` y ningún vehículo;
  - `aturdirA(número, 10)` deja a ese y no al otro con `aturdido`; repetido, `false`; con un número que no está, `false`; en la vuelta y en el aviso, `false`;
  - la salida siguiente estrena números.
- [ ] **Step 2:** ver que fallan. **Step 3:** programar. **Step 4:** `npm test` en `source/`, todo pasa.
- [ ] **Step 5: commit** «policia online: cada policía, con su número».

### Task 3: Grabar la policía

**Files:** Modify `source/src/calle/red/grabador.ts`; Test `source/src/test/grabador.test.ts`

**Interfaces — Consumes:** `Foto` (2), `Policia`, `escribirPolicia` (1). **Produces:**

```ts
type Recorrido = { tramo: Tramo; cada: number; policia?: PoliciaViaja };
Grabador.apuntar(m: Muestra, foto?: Foto | null): Recorrido | null   // antes devolvía Tramo | null
```

- `cada` es el ritmo que se anuncia: el del servidor, también durante la cola.
- Cola: al pasar de 0,5 a otro ritmo mayor que 0 se sigue mandando cada 0,5 s durante 6 s, anunciando ya el nuevo.
- Con `foto` se manda a cada ritmo aunque el jugador esté quieto. Las pistas usan los tiempos del jugador y se resumen igual (`resumir`, hecho genérico).
- Una pista que aparece a mitad empieza donde aparece; una que acaba, acaba ahí.
- Cuando deja de haber `foto` tras haberla mandado, el siguiente mensaje lleva `policia` con las dos listas vacías y fase `vuelta`, **una vez y al momento**, aunque el jugador esté quieto.
- Con ritmo 0 no se guarda ni se manda nada. Al salir de 0 con la policía encima, el primer mensaje, el inmediato, ya la lleva.

- [ ] **Step 1: pruebas que fallan** (y adaptar `grabar` para que lea `.tramo`):
  - a 0,5 s y corriendo 60 s con policía: 119–121 mensajes; `cada` es 0,5 en todos;
  - quieto con policía a ritmo 2, 10 s: 5 mensajes más el inmediato, todos con `policia`; quieto y sin policía, solo el inmediato;
  - al quitar la foto estando quieto: un mensaje más, con listas vacías, y luego ninguno en 60 s;
  - de 0,5 a 2 en marcha: durante 6 s, mensajes cada 0,5 s con `cada: 2`; después, cada 2 s;
  - de 0,5 a 0: nada, tampoco en la cola;
  - un policía que corre en línea recta 2 s sale con 2 muestras; uno que gira, a menos de 5 cm de su camino en todo momento;
  - a ritmo 10 con dos policías y dos motos zigzagueando, `leerPolicia` acepta lo que sale.
- [ ] **Step 2:** ver que fallan. **Step 3:** programar; `directo.ts` pasa a mandar `{ t: 'ruta', ...recorrido }`. **Step 4:** `npm test` en `source/`.
- [ ] **Step 5: commit** «policia online: se graba con el recorrido».

### Task 4: Reproducirla, y el retraso de cada uno

**Files:** Modify `source/src/calle/red/reproductor.ts`, `source/src/calle/red/directo.ts`; Test `source/src/test/reproductor.test.ts`

**Interfaces — Consumes:** `Policia`, `Recorrido`. **Produces:**

```ts
type PistaVista<N extends string> = { id: number; x: number; y: number; z: number; rumbo: number; gesto: N; velocidad: number };
type PoliciaVista = { fase: Fase; secreta: boolean; polis: PistaVista<Hace>[]; vehiculos: (PistaVista<Ocupa> & { clase: 'coche' | 'moto' })[] };
type Visto = Muestra & { quien: number; velocidad: number; policia?: PoliciaVista };
Reproductor.recibir(quien: number, m: readonly Muestra[], ahora: number, mas?: { cada?: number; policia?: Policia }): void
Reproductor.retraso: number      // ms; ahora solo el de quien no dice `cada`
Reproductor.retrasoDe(quien: number): number   // el que lleva ahora
Directo.apuntar(yo: Omit<Muestra, 't'> | null, foto?: Foto | null): void
Directo.tirar(a: number, poli: number): void                       // manda `lata`
Directo.alLata: ((de: number, poli: number) => void) | null
type DeDirecto = Extract<DelServidor, { t: 'ritmo' | 'ruta' | 'sefue' | 'lata' }>
```

- Retraso de cada cual: `cada * 1000 + 300` con 0,5, 2 y 4; con 10, el de 2. Cambia a 0,25 s por segundo, como hoy; **de golpe si está quieto** (ya se ha enseñado su última muestra y el mensaje nuevo empieza a menos de 1 m) y solo hacia menos retraso.
- La interpolación, el no ir hacia atrás y el corte por salto (1 m, 15 m/s) son los de ahora, sacados a una función que usan el jugador y cada pista de la policía. Todas van con el reloj de su dueño.
- Una pista no se ve antes de su primera muestra. Se quita al acabar la suya si un mensaje posterior de su dueño ya no la trae. `policia` falta en `Visto` cuando no queda ninguna.
- La fase es la del mensaje por el que va el reloj, no la del último recibido.
- `sefue` y `vaciar` se llevan también a su policía.
- `compartido.ts` pasa `lata` a `alMoverse`, junto a `ritmo`, `ruta` y `sefue`.

- [ ] **Step 1: pruebas que fallan:**
  - con `cada: 0.5` y mensajes cada 0,5 s, a los 10 s se le ve 0,8 s por detrás (±0,05 s); otro con `cada: 2` a la vez, 2,3 s;
  - quieto a 2,3 s y llega un mensaje con `cada: 0.5`: `retrasoDe` es 800 en la primera llamada a `en`;
  - en marcha, de 2,3 a 0,8 s: tarda unos 6 s y la `x` nunca baja;
  - de 0,5 a 2 con la cola de la tarea 3 (usar un `Grabador` de verdad): en ningún momento del cambio la velocidad vista es 0;
  - un policía se ve con el mismo retraso que su dueño, a su velocidad y con su gesto;
  - una `ruta` con listas vacías lo quita cuando el reloj llega ahí, no antes; `sefue` a mitad, igual que al jugador;
  - la fase pasa de `aviso` a `persecucion` 0,8 s después de mandarse;
  - sin `cada` (navegador de antes), 2,3 s.
- [ ] **Step 2:** ver que fallan. **Step 3:** programar. **Step 4:** `npm test` en `source/`, con `compartido.test.ts` pasando sin cambios.
- [ ] **Step 5: commit** «policia online: se reproduce con el retraso de su dueño».

### Task 5: El servidor

**Files:** Modify `servidor/src/vecinos.ts`, `servidor/src/barrio.ts`; Test `servidor/test/vecinos.test.ts`, `servidor/test/barrio.test.ts`

**Interfaces — Consumes:** tarea 1. **Produces:**

```ts
type Presente = … & { huye?: boolean };       // opcional: las fichas guardadas antes no lo tienen
type Mas = { cada?: number; policia?: PoliciaViaja };
mover(todos: readonly Presente[], yo: Presente, tramo: Tramo, gastado: number, mas?: Mas): Envio[]
lata(todos: readonly Presente[], yo: Presente, a: number, poli: number): Envio[]   // uno o ninguno
```

- `huye`: el último mensaje traía `policia` con fase `aviso`, `persecucion` o `detenido` y alguna pista. Un mensaje sin `policia` lo quita.
- `ritmoDe`: si huye y tiene un vecino a 50 m o menos (70 si `yo.cada` ya es 0,5), 0,5 con menos de 50.000 gastados y 2 hasta 80.000. Un vecino sin posición conocida no cuenta para esto. Lo demás, como ahora.
- `mover` reparte `cada` y `policia` tal cual si vienen, y no los añade si no.
- `lata` sale solo si `yo.ve` incluye `a`; con 80.000 gastados `ve` está vacío, así que no sale nada.

- [ ] **Step 1: pruebas que fallan:**
  - `ritmoDe` huyendo: vecino a 49 m, 0,5; a 51, 2; a 69 con `cada: 0.5`, 0,5; a 71, 2; con 50.000 gastados y a 49 m, 2; con 80.000, 0; sin huir y a 49 m, 2; solo, 0;
  - el vecino de quien huye sigue a 2;
  - fase `vuelta` o listas vacías: `huye` es falso y el ritmo vuelve a 2;
  - `mover` con `mas` lo entrega entero, y sin `mas` el envío es exactamente el de ahora;
  - `lata` a quien veo: un envío `{ t: 'lata', de: yo.quien, poli }` solo para él; a quien no veo, a mí mismo o a uno que no existe: ninguno;
  - en `barrio.test.ts`: lo mismo por conexiones, tras pasar las fichas por JSON (el objeto se ha dormido), y una `lata` antes de `hola` cierra como cualquier otro mensaje;
  - 20 mensajes cada 10 s durante 60 s no echan a nadie por `prisa`.
- [ ] **Step 2:** `npm test` en `servidor/`, fallan. **Step 3:** programar. **Step 4:** pasa todo.
- [ ] **Step 5: commit** «servidor: persecuciones a 0,5 s y latas para otro».

### Task 6: Las cuentas de ayudar

**Files:** Create `source/src/calle/ayuda.ts`; Modify `source/src/calle/ajustes.ts`; Test `source/src/test/ayuda.test.ts`

**Interfaces — Consumes:** `Visto`, `PoliciaVista` (4). **Produces:**

```ts
// ajustes.ts
ayuda: { lejos: 150, policias: 6, vehiculos: 3, aviso: 60, tirador: 40, rellena: 5, mareo: 1 }
// ayuda.ts
type Blanco = { quien: number; poli: number; p: Punto; y: number };
blancoAjeno(yo: Punto, vistos: readonly Visto[], ve: (p: Punto) => boolean): Blanco | null
class Ayuda {
 avanzar(dt: number, yo: Punto, vistos: readonly Visto[], ve: (p: Punto) => boolean): { avisa: boolean }
 tirada(): void                                   // le has tirado una a la policía de otro
 get rellena(): boolean                           // si las latas pueden volver a las de siempre
 acertar(poli: number, retraso: number): void     // retraso en ms: el de su dueño
 mareado(poli: number): boolean
}
valeLata(tirador: Punto | null, poli: Punto): boolean
```

- `blancoAjeno`: el policía más cercano con fase `persecucion`, a `AJUSTES.latas.alcance` o menos, que `ve`, y que no esté `aturdido` ni `tirado`. El secreta también vale.
- `avisa`: verdadero una sola vez por persecución (por sus números de policía), con uno en `persecucion` a 60 m o menos y a la vista.
- `rellena`: verdadero hasta `tirada()`; después, falso hasta que pasen 5 s seguidos sin ninguna `policia` ajena en fase `aviso`, `persecucion` o `detenido` a 150 m o menos, **se vea o no**.
- `mareado`: desde `acertar` hasta que su recorrido lo enseña `aturdido`, o como mucho `retraso + 1 s`.
- `valeLata`: `tirador` a 40 m o menos; con `null` (no se le ve), falso.

- [ ] **Step 1: pruebas que fallan**, una por regla, más: con dos a tiro, el cercano; a 14,1 m, ninguno; tras un muro (`ve` falso), ninguno; en fase `vuelta`, ninguno; el mareado no vuelve a ser blanco; doblar la esquina 10 s con la persecución a 100 m **no** rellena; dos persecuciones distintas avisan dos veces; la misma que se aleja y vuelve, una.
- [ ] **Step 2:** ver que fallan. **Step 3:** programar. **Step 4:** `npm test` en `source/`.
- [ ] **Step 5: commit** «policia online: a quién se ayuda y con cuántas latas».

### Task 7: Dibujarla

**Files:** Create `source/src/calle/policiaAjena.ts`; Modify `source/src/calle/escena.ts` (`ponerAjenos`, línea 1231; `dispose`), `source/src/calle/ajenos.ts` (exportar `Mirada`, ya lo hace); Test `source/src/test/policia-ajena.test.ts`

**Interfaces — Consumes:** `Visto`, `Mirada`, `Ayuda.mareado`, `Policia`, `Coche`, `Moto`, `Peaton`. **Produces:**

```ts
elegirPolicia(vistos: readonly Visto[], yo: Punto): { polis: (PistaVista<Hace> & { secreta: boolean })[]; vehiculos: Visto[] }  // vehiculos: los dueños cuyos vehículos se dibujan
comoAgente(v: PistaVista<Hace>, dt: number, antes: Agente | null, mareado: boolean): Agente
class PoliciaAjena {
 readonly grupo: THREE.Group;
 constructor(jugador: Muneco, alto: (p: Punto) => number, coche: () => Coche)
 poner(vistos: readonly Visto[], yo: Punto, dt: number, ahora: number, mirada: Mirada, mareado: (poli: number) => boolean, camara: THREE.Camera): void
 esconder(): void
 dispose(): void
}
```

- Se reutilizan las figuras, y se crea **una como mucho por fotograma**, como en `Ajenos`.
- `comoAgente`: velocidad y rumbo de la pista; la porra y el golpe suben y bajan a la velocidad de `persecucion.ts` (5 y 4 por segundo; un porrazo cada 0,75 s en `golpea`); `aturdido: 1` con ese gesto o si está mareado, sin dejar de moverse; `tirado` sin física; `trepa` de 0 a 1 en 1,6 s; `moto` montada.
- El secreta se dibuja con `Peaton`, vestido según su número. Los demás, con `Policia`.
- En el visor llevan números que no chocan con los de nadie: `-1 - 2 ** 32 - poli`.
- Al desaparecer se desvanecen en 0,3 s con `opacidad`; los vehículos se quitan sin más.
- Ni chocan, ni entran en `abrirsePaso`, el tráfico, la gente o el minimapa.

- [ ] **Step 1: pruebas que fallan**, con el muñeco y la `Mirada` de `ajenos.test.ts`:
  - `elegirPolicia`: como mucho 6 policías y los vehículos de 3 dueños, los más cercanos y a 150 m o menos; dos motos cuentan como un dueño;
  - `comoAgente`: la velocidad sale del rumbo; con `porra`, a los 0,2 s la porra está a 1; mareado y corriendo, `aturdido` y la velocidad de la pista;
  - `poner` con dos policías y un coche: en tres fotogramas están los tres; en el siguiente sin ellos, a los 0,3 s no se ve ninguno, y al volver otra persecución no se crean figuras nuevas;
  - `dispose` libera las geometrías de sus coches y motos.
- [ ] **Step 2:** ver que fallan. **Step 3:** programar y llamarlo desde `ponerAjenos`; en la vista aérea se esconde donde hoy se esconden los `ajenos` (línea 1929) y sus muñecos entran en la lista de la 2112. **Step 4:** `npm test` en `source/`.
- [ ] **Step 5: commit** «policia online: se ve la de los demás».

### Task 8: Tirar la lata y recibirla

**Files:** Modify `source/src/calle/escena.ts` (`lanzarLata`, `avanzarTiro`, `buscarBlanco`, `avanzarPatrulla`, junto a `deMi`), `source/src/calle/VistaCalle.tsx`, `source/src/calle/red/useCompartido.ts`; Test `source/src/test/compartido.test.ts`

**Interfaces — Consumes:** todo lo anterior. **Produces:**

```ts
Escena.miPolicia: Foto | null                                     // getter; null fuera de la calle
Escena.alTirarA: ((quien: number, poli: number) => void) | null   // al lanzar a la policía de otro
Escena.recibirLata(de: number, poli: number): void
Escena.alAyuda: ((que: 'persiguen' | 'te-ayudan') => void) | null
Escena.alBlanco: ((b: 'testigo' | 'gente' | 'ajeno' | null) => void) | null
useCompartido(zona, modo, donde, deMi, miPolicia: () => Foto | null)
```

- `lanzarLata` elige por este orden: los que te persiguen, `blancoAjeno`, la gente. Con un blanco ajeno gasta la lata, llama a `ayuda.tirada()` y a `alTirarA` **al lanzar**, y al llegar llama a `acertar`, suena `golpe` y sale «¡Le has dado! Aturdido 10 s.», como con los propios. El vuelo sigue a donde se ve al policía.
- `recibirLata`: si el policía está en `persecucion`, no está aturdido y `valeLata`, vuela una lata desde el muñeco de quien ayuda; al llegar, `aturdirA(poli, 10)` y, solo si devuelve `true`, `alAyuda('te-ayudan')`. Puede haber dos volando a la vez, y no estorban a la propia. Si no vale, no se dibuja nada.
- `avanzarPatrulla`: la línea que rellena las latas pide además `ayuda.rellena`. Quien no tiene patrulla (no ha pintado aún) también las recupera: tras ayudar, el relleno se mira en `ponerAjenos`.
- El botón de la lata sale con `'ajeno'` y resaltado, como con `'testigo'`.
- `VistaCalle` pone los dos avisos con `setNota`, conecta `directo.alLata` con `recibirLata` y `alTirarA` con `directo.tirar`, y los suelta al desmontar.

- [ ] **Step 1: pruebas que fallan** en `compartido.test.ts`, con `conMuneco`, `Patrulla` de verdad y `fotoPolicia`: B ve la policía de A; `b.d.tirar(quienDeA, poli)` hace que a A le llegue `alLata` con el `quien` de B y ese `poli`; tras `aturdirA`, B lo ve `aturdido` antes de 1,5 s, a menos de 0,5 m de donde está en A; una tercera persona que no ve a A no puede.
- [ ] **Step 2:** ver que fallan. **Step 3:** programar. **Step 4:** `npm test` en `source/`.
- [ ] **Step 5: a mano**, con el servidor local. En `servidor/`, `npm run dev` (antes, `ccres comprobar puerto:8787` y reservarlo). En `source/`, `SERVIDOR=ws://localhost:8787/malasana SALIDA=<scratchpad>/web node build.mjs`, servirlo por `localhost` y abrir dos perfiles de navegador con `?clave=local`, uno con `?patrulla=ya`. Comprobar, con capturas: coche, bajada, carrera, detención y vuelta; lata desde el otro; «Tirar lata ×0» a la tercera; la consola, sin errores.
- [ ] **Step 6: commit** «policia online: latas para ayudar a otro».

### Task 9: Medir y dejarlo listo para Ken

**Files:** Modify `servidor/herramientas/muchos.mjs`, `README.md`; Create `docs/superpowers/plans/2026-12-29-policia-online-paso-1-resultado.md`

- [ ] `muchos.mjs --persiguen n`: los `n` primeros mandan dos policías y un coche en fase `persecucion`, respetan el ritmo que les digan, y el resumen da sus mensajes por minuto aparte.
- [ ] 50 jugadores con 5 perseguidos, 10 minutos en local: 0 errores, 120 mensajes por minuto o menos cada perseguido, y apuntar los KB/s de bajada (antes, unos 9).
- [ ] Fotogramas en el portátil con 12 muñecos y 6 policías ajenos, frente a 12 muñecos solos. El móvil, con Ken: `ccres comprobar movil` antes.
- [ ] `npm run build` en `source/` **sin** `SERVIDOR`, para dejar `assets/` como se publica, y `npm test` en los dos sitios.
- [ ] README: el párrafo de «Los demás jugadores» y el de las latas. Resultado: los criterios 1–5 y 10 del §7, uno a uno, con lo medido y lo que quede sin probar.
- [ ] Revisar la rama entera, arreglar lo que salga y **commit** «policia online: medido, y web recompilada».
- [ ] Enseñárselo a Ken. El paso 2 no se empieza hasta que lo juegue.
