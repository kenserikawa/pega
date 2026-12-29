# Persecuciones a la vista de todos, paso 2: el cebo

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** que si alguien pinta a la vista de los policías que persiguen a otro, uno de los dos se separe y vaya a por él.

**Architecture:** quien pinta (B) se lo pide al perseguido (A) con `coger`; A, que es quien mueve a ese policía, contesta con `dado` y deja de tenerlo; B empieza con él una persecución normal de uno solo. El servidor solo pasa los dos mensajes. Una pieza nueva, `relevo.ts`, hace que en todas las pantallas se vea a un único policía que cambia de dirección, sin copias ni saltos.

**Tech Stack:** TypeScript con `node --test`, Three.js 0.188, React 19, Cloudflare Workers con un Durable Object.

**Spec:** `docs/superpowers/specs/2026-12-29-policia-online-design.md`, §5, §6 y §7 (criterios 6–10). El paso 1 está hecho y en `main`.

## Global Constraints

- Worktree `/home/ken/Desktop/html/urban-sticker-policia`, rama `policia-online`, desde `main` ec022d1. Rutas relativas a él.
- Sin push, sin unir a `main`, sin publicar la web y sin desplegar en Cloudflare: cada cosa necesita el visto bueno de Ken. Al publicar, primero el servidor.
- El cebo no necesita cambiar `VERSION`. La rama `tamanos` propone subirla a 2, pendiente de Ken: código y pruebas usan la constante, nunca el número. Sin servidor, o solo, nada cambia: pasan las 1.473 pruebas de ahora sin tocarlas.
- Un policía lo mueve un solo navegador en cada momento. A quien le queda uno no se lo quitan.
- Código, comentarios y textos en español, sangría de un espacio. Los valores de juego van en `ajustes.ts`.
- Un `git commit` va en una llamada aparte de lo que cambia ficheros (lo exige un hook), con las líneas de atribución de la sesión.
- Valores, en `ajustes.ts`: `cebo: { ve: 35, retraso: 1000, repite: 2, espera: 5, descansa: 30, puente: 3, ajuste: 0.5, casa: 150, seVa: 30 }` (m, ms, s, s, s, s, s, m, s).
- Textos exactos: «¡Te han visto pintar!», «Uno se va a por otro», y el aviso del paso 1 pasa a «¡Persiguen a alguien! Tírale una lata a la policía o píntales delante».

**Pruebas:** `npm test` en `source/` y en `servidor/`. Un fichero: `node --test --experimental-strip-types --disable-warning=ExperimentalWarning src/test/<fichero>.test.ts`.

## Decisiones de este plan (corrigen el diseño)

1. **El retraso.** El diseño contaba con que, al empezar a huir, el retraso con que se ve a A bajara de golpe; en la práctica tarda unos 7 s. Acortarlo de golpe haría saltar el coche. En vez de eso, B solo pide un policía cuando ya ve a A con 1 s de retraso o menos. Casi siempre es así al bajarse del coche, porque el aviso dura lo bastante; si no, espera un poco.
2. **B sí baja de golpe**, porque estaba quieto: basta con que su primer mensaje con policía ya anuncie 0,5 s (lo cubre la prueba «a quien está quieto se le acorta de golpe»).
3. **Una web vieja no contesta a `coger`.** Tras 5 s sin respuesta no se le vuelve a pedir en 30 s: si no, B estaría siempre «esperando» y su patrulla no saldría nunca.
4. **El servidor pasa `coger` solo si los dos se ven**, para que no pueda haber un sí que no llegue.

## Review Focus

1. A o B se desconectan entre `coger` y el final del cambio: nadie se queda con un policía parado ni duplicado (tareas 3 y 4).
2. El sí llega cuando B ya está en el suelo por un atropello: el policía es suyo, lo deja al momento y se va (tareas 2 y 6).
3. El policía cedido era el primero de los dos y el otro está tumbado en el suelo: el que se queda no cambia de figura ni se levanta de golpe (tarea 6).
4. B acaba y el coche de A ya no está, o hay una pared en medio: el policía se va y se quita, no se queda empujando un muro (tarea 2).
5. Mientras el policía de B se va andando, alguien llama a la patrulla de B: no aparece otra encima ni se pierde el que se iba (tarea 2).

## Ficheros

| Fichero | Qué hace |
|---|---|
| `source/src/comun/protocolo.ts`, `servidor/src/vecinos.ts`, `barrio.ts` | mensajes `coger` y `dado` |
| `source/src/calle/persecucion.ts`, `patrulla.ts` | ceder un policía, recibirlo y que se vaya |
| `source/src/calle/cebo.ts` (nuevo) | cuándo se pide, a quién y qué se espera; sin Three.js |
| `source/src/calle/relevo.ts` (nuevo) | que se vea a uno solo mientras cambia de manos; sin Three.js |
| `source/src/calle/red/grabador.ts`, `directo.ts`, `useCompartido.ts` | mandar y recibir; el primer mensaje, ya a 0,5 s |
| `source/src/calle/escena.ts`, `VistaCalle.tsx`, `ajustes.ts` | unirlo todo y los textos |

---

### Task 1: Pedir y contestar

**Files:** Modify `source/src/comun/protocolo.ts`, `servidor/src/vecinos.ts`, `servidor/src/barrio.ts`; Test `source/src/test/policia-comun.test.ts`, `servidor/test/vecinos.test.ts`, `servidor/test/barrio.test.ts`

**Interfaces — Produces:**

```ts
// DelNavegador: { t: 'coger'; a: number; poli: number } | { t: 'dado'; a: number; poli: number; si: boolean }
// DelServidor:  { t: 'coger'; de: number; poli: number } | { t: 'dado'; de: number; poli: number; si: boolean }
// vecinos.ts
coger(todos: readonly Presente[], yo: Presente, a: number, poli: number): Envio[]
dado(todos: readonly Presente[], yo: Presente, a: number, poli: number, si: boolean): Envio[]
```

- [ ] **Pruebas que fallan:** los dos mensajes van y vuelven por `leerDelNavegador`; con `a` o `poli` que no son números de 32 bits, o `si` que no es booleano, `null`. `coger` llega solo a `a`, con `de` = quien lo manda, si cada uno está en el `ve` del otro; si falta cualquiera de los dos sentidos, `[]`. `dado` llega solo a `a` si `yo` lo ve. En `barrio.test.ts`: tres conectados, B pide a A y C no recibe nada; ni `coger` ni `dado` escriben en la base; los dos cuentan para el cupo.
- [ ] Verlas fallar. Programarlo: `lata`, `coger` y `dado` comparten la función que pasa un mensaje a su destinatario.
- [ ] Verlas pasar. **Commit** «policia online: pedir un policía y contestar».

### Task 2: Ceder, recibir e irse

**Files:** Modify `source/src/calle/persecucion.ts`, `source/src/calle/patrulla.ts`, `source/src/calle/ajustes.ts`; Test `source/src/test/prestado.test.ts` (nuevo)

**Interfaces — Produces:**

```ts
// Persecucion
quitar(poli: number): Agente | null          // lo saca de los que persiguen
irse(camino: Punto[] | null): void           // por ese camino hasta el final; null: se aleja
// Patrulla
ceder(poli: number): Agente | null           // null: que no
prestar(j: Jugador, poli: number): boolean   // empieza una persecución de uno, de uniforme; false si no se está en calma del todo
casa: Punto | null                           // dónde está el coche al que vuelve el prestado; lo pone la escena en cada fotograma
esperandoPrestado: boolean                   // mientras sea true no sale la patrulla ni persigue un secreta
get libreDelTodo(): boolean                  // calma, sin coche, sin motos y sin nadie volviendo
```

- `ceder` dice que no (`null`) si la fase no es `persecucion`, si quedan menos de dos, si es secreta o si ese policía está aturdido, tirado, trepando o tiene moto. `estado.polis` conserva los dos números en su orden.
- `prestar` usa `Persecucion.desde` (arranca a los 0,8 s) y deja `secreta: false`. `estado.coche` y `estado.motos` son `null`; `fotoPolicia` no necesita cambios.
- Al acabar (`escapas`, `pillado` o `abandonar`), el prestado busca con `buscarAndando`, repartido en turnos como en el aviso, un camino de `cebo.casa` metros como mucho hasta `casa`, y al llegar se quita. Si no hay `casa` o camino, va al primer punto libre a 60 m o más que no se vea desde el jugador. Se quita al llegar, cuando el jugador deja de verlo si se está alejando, o a los `cebo.seVa` segundos.
- **Ojo:** en calma, `paso` sale con `if (c) return;` y luego mira `llamada` y `espera`. Sin coche, seguiría adelante y `salir` pisaría la persecución: con un prestado yéndose hay que volver antes.

- [ ] **Pruebas que fallan**, con la zona real y los ayudantes de `patrulla-estados.test.ts`:
  - ceder uno de dos: queda el otro, sigue la persecución y puede detener; ceder otra vez, `null`;
  - ceder uno aturdido, uno tumbado, uno en moto, un secreta y estando detenido: `null` en los cinco, y nada cambia;
  - prestado a 20 m y a la vista: no se mueve hasta 0,8 s, luego llega y detiene; `vigilada` queda puesta;
  - prestado y el jugador se esconde: `escapas`, y vuelve a `casa` y desaparece; lo mismo con `casa: null`, y con `casa` al otro lado de una manzana a más de 150 m de camino: en los dos casos se quita en 30 s o menos;
  - con el prestado yéndose, `llamar` y pintar 60 s: ningún `aviso` hasta que se ha quitado, y después sí;
  - `esperandoPrestado`: ni sale la patrulla ni hace efecto `secreta`; al quitarlo, la cuenta sigue donde estaba;
  - `prestar` y `abandonar` en el mismo fotograma: se va, y la fase es `calma`.
- [ ] Verlas fallar. Programarlo. Verlas pasar, con todas las de `patrulla*`, `persecucion` y `simular-patrulla.ts` igual que antes.
- [ ] **Commit** «policia online: ceder un policía y recibirlo».

### Task 3: Cuándo se pide

**Files:** Create `source/src/calle/cebo.ts`; Test `source/src/test/cebo.test.ts`

**Interfaces — Produces:**

```ts
type Pide = { quien: number; poli: number };
/** El más cercano que me ve pintar y se puede pedir. */
quienMeVe(yo: Punto, vistos: readonly Visto[], ve: (p: Punto) => boolean, retrasoDe: (quien: number) => number, vetado: (quien: number) => boolean): Pide | null
class Cebo {
 /** `puedo`: pintando y libre del todo. Devuelve a quién pedírselo ahora, o null. */
 avanzar(dt: number, puedo: boolean, meVe: () => Pide | null): Pide | null
 get esperando(): boolean
 /** 'mio': empieza la persecución. 'tarde': el sí llegó cuando ya no se esperaba. null: que no, o no era lo pedido. */
 contesta(de: number, poli: number, si: boolean): 'mio' | 'tarde' | null
 vetado(quien: number): boolean
 vaciar(): void                              // se ha cortado la conexión
}
```

`quienMeVe` exige: fase `persecucion`, no secreta, dos policías en la lista, ningún vehículo de clase `moto`, gesto `corre`, `porra` o `golpea`, a `cebo.ve` metros o menos, `ve(p)` y `retrasoDe(quien) <= cebo.retraso`.

- [ ] **Pruebas que fallan:** un caso por cada condición de `quienMeVe`, cambiando solo esa; de dos que valen, el más cercano. `Cebo`: pide una vez y no repite mientras espera; con un no, vuelve a pedir a los 2 s y no antes; sin respuesta, a los 5 s deja de esperar y a ese no se le pide en 30 s, pero a otro sí; un sí a los 6 s es `'tarde'`; un sí de quien no se ha pedido, `null`; con `puedo` en falso no pide, pero si estaba esperando el sí sigue siendo `'mio'`.
- [ ] Verlas fallar, programarlo, verlas pasar. **Commit** «policia online: cuándo se separa un policía».

### Task 4: Que se vea a uno solo

**Files:** Create `source/src/calle/relevo.ts`; Test `source/src/test/relevo.test.ts`

**Interfaces — Produces:**

```ts
class Relevo {
 /** Acabo de ceder a `poli`, que está en `a`: se le dibuja corriendo hacia `quien` hasta que se le vea en su recorrido. */
 cedido(quien: number, poli: number, a: PistaVista<Hace>): void
 /** Los mismos `vistos` con cada policía una sola vez. `mios`: los que persiguen a este jugador. `pisable`: si se puede ir por ahí. */
 unir(vistos: readonly Visto[], mios: readonly number[], dt: number, pisable: (p: Punto) => boolean): Visto[]
}
```

- Un `poli` en `mios` no sale en `vistos`.
- En dos recorridos a la vez, manda el último dueño que lo ha tenido.
- Al cambiar de dueño, o al pasar de lo dibujado aquí a su recorrido, la diferencia de sitio y de rumbo se reparte en `cebo.ajuste` segundos.
- Si desaparece de uno y aún no ha llegado al otro, se queda como estaba 0,4 s como mucho, y solo si a su dueño le queda otro policía.
- El cedido corre a 7,2 m/s en línea recta hacia donde se ve a `quien`, sin pasar por donde no es `pisable` y parando a 2 m. Si en `cebo.puente` segundos no ha aparecido en su recorrido, o `quien` ya no está, se quita.

- [ ] **Pruebas que fallan:** sin relevos devuelve lo mismo que recibe (los mismos objetos); con el mismo `poli` en A y en B, sale solo en B; de A a B a 6 m, ningún fotograma de 1/60 s lo mueve más de 0,4 m y a los 0,5 s está donde dice B; hueco de 0,2 s entre los dos: sale en todos los fotogramas; `mios` se quita; cedido: se acerca a B, se funde con su recorrido y, si B se va, desaparece; nunca hay dos con el mismo número, comprobado en cada fotograma de todas las pruebas.
- [ ] Verlas fallar, programarlo, verlas pasar. **Commit** «policia online: un policía cambia de manos sin saltos».

### Task 5: Por la red

**Files:** Modify `source/src/calle/red/grabador.ts`, `source/src/calle/red/directo.ts`; Test `source/src/test/grabador.test.ts`, `source/src/test/compartido.test.ts`

**Interfaces — Produces:**

```ts
Grabador.deprisa(): void                      // el próximo mensaje sale ya y anuncia 0,5 s; dura hasta que llegue otro ritmo o no quede policía
Directo.pedir(a: number, poli: number): void
Directo.contestar(a: number, poli: number, si: boolean): void
Directo.alPedir: ((de: number, poli: number) => boolean) | null    // lo que devuelve es la contestación, que se manda en el acto
Directo.alContestar: ((de: number, poli: number, si: boolean) => void) | null
Directo.deprisa(): void
```

- [ ] **Pruebas que fallan:** con ritmo 2 y tras `deprisa()`, el siguiente `apuntar` con foto devuelve un mensaje con `cada: 0.5`; sin nadie a 50 m, al acabar la persecución vuelve al ritmo del servidor. En `compartido.test.ts`, contra el `Barrio` de verdad y con `Patrulla` de verdad en los dos lados:
  - A perseguido, B pinta delante: B recibe el policía; A se queda con uno; en la pantalla de un tercero, C, hay siempre dos policías y nunca dos con el mismo número;
  - B y C piden a la vez al mismo: uno recibe sí y el otro no;
  - A se desconecta antes de contestar: B deja de esperar a los 5 s; B se desconecta tras el sí: A sigue con uno y C deja de ver al otro.
- [ ] Verlas fallar, programarlo, verlas pasar. **Commit** «policia online: el cambio de manos por la red».

### Task 6: En la calle

**Files:** Modify `source/src/calle/escena.ts`, `source/src/calle/VistaCalle.tsx`; Test: a mano, con dos navegadores

- [ ] Figuras por número: `policias[k]` pasa a dibujar al agente cuyo `poli` es `estado.polis[k]`, y lo mismo en `yace`, `dejarCuerpo` y el visor. Así, al irse uno, el otro sigue en su figura.
- [ ] `ponerAjenos`: `vistos` pasa por `Relevo.unir` antes de guardarse en `this.vistos`, para que latas, aviso y dibujo vean lo mismo. `mios` son los de `estado.agentes`. `patrulla.casa` es el coche del perseguido que lo cedió, mientras se vea; si no, `null`.
- [ ] Pedir: `puedo` es estar en la calle con `creacion.entra`, sin atropello ni detención, y `patrulla.libreDelTodo`. `ve` es `seVe(mundo, yo, p, cebo.ve)`. `patrulla.esperandoPrestado = cebo.esperando`.
- [ ] `alPedir`: `patrulla.ceder(poli)`; si lo da, `relevo.cedido(…)`, `alAyuda('se-va')` y `true`.
- [ ] `alContestar`: con `'mio'`, `prestar` desde donde se ve al policía en ese momento, `directo.deprisa()`, se deja de pintar como cuando empieza a seguirte un secreta y `alAyuda('te-han-visto')`; si estás atropellado o muerto, `prestar` y `abandonar`. Con `'tarde'`, nada: se desvanece solo.
- [ ] Subir a la vista aérea o cortarse la conexión: `cebo.vaciar()`.
- [ ] Comprobar los tipos contra `main`, como en el paso 1.
- [ ] **A mano**, con `wrangler dev` y dos navegadores (`ccres` para los puertos): A con `?patrulla=ya`, B pinta a 15 m. Comprobar y apuntar: tiempo desde que lo ve hasta que se gira (menos de 1 s), salto en la pantalla de A (6 m o menos, repartido), que A queda con uno, que a B lo detienen y puede escapar, que el policía de B vuelve al coche o se va, y los dos textos. Repetir cerrando B a mitad y cerrando A a mitad.
- [ ] **Commit** «policia online: píntales delante y uno va a por ti».

### Task 7: Medir y dejarlo listo para Ken

**Files:** Modify `README.md`, `docs/superpowers/specs/2026-12-29-policia-online-design.md`; Create `docs/superpowers/plans/2026-12-29-policia-online-paso-2-resultado.md`

- [ ] `simular-patrulla.ts`: cuántas veces escapa un jugador con un policía frente a con dos, para que Ken decida la dificultad con números.
- [ ] Corregir el diseño: §4.2 (el retraso baja poco a poco al empezar la huida), §4.4 (la lata que no vale no se dibuja) y §5.1 (pedir solo con 1 s de retraso o menos).
- [ ] README: el cebo, en «Los demás jugadores». `npm run build` sin `SERVIDOR`. Las dos baterías.
- [ ] Resultado: los criterios 6–10, uno a uno, con lo medido y lo que quede sin probar.
- [ ] Revisión final de la rama por un subagente nuevo, una pasada de arreglos y **commit** «policia online: el cebo, medido, y web recompilada».
- [ ] Enseñárselo a Ken.
