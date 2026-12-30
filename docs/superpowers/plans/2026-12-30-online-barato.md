# Online barato: plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** que se pueda pintar sin parar gastando unas 10 veces menos filas, sin que se note al jugar.

**Architecture:** `Barrio` aplica y reparte cada trazo al momento, y lo guarda con los demás en una fila por cuadro (tabla `lotes`) como mucho 30 s después. El navegador no suelta un trazo suyo hasta que el servidor dice que está en la base. Aparte, el ritmo del movimiento depende de la distancia y del cupo del día.

**Tech Stack:** TypeScript sin compilar en tests (`node --test --experimental-strip-types`), Durable Object con SQLite, sin dependencias nuevas.

**Spec:** `docs/superpowers/specs/2026-12-30-online-barato-design.md` (aprobado por Ken el 30-12-2026, opción A)

## Global Constraints

- Plan gratuito, 0 €. Ninguna dependencia nueva.
- Guardar: a los 30 s del trazo más antiguo sin guardar, con 100 trazos o con 256 KB; y al momento con póster, pegatina, borrado, firma que termina una pieza, cambio en las calles o al irse el último.
- Tope de trazos: 1.500 por hora. Pósters, pegatinas, firmas y piezas, como hoy.
- `VERSION` pasa de 4 a 5, una sola vez.
- Sin push, sin desplegar y sin publicar.
- Estilo del repo: sangría de un espacio, nombres y comentarios en español, sin autores ni IP en los registros.

## Cambios sobre el diseño

- El grupo no son filas nuevas que luego se borran (borrar también cuenta como escribir), sino **una fila por cuadro que se reescribe**, con todos los trazos que aún no están en el cuadro hecho.
- A un mensaje con varios trazos se contesta con un `hecho`, `no` o `cupo` por trazo: lo que manda el servidor no gasta cupo, y no hace falta otro tipo de respuesta.
- El tope de 60 mensajes cada 10 s cuenta mensajes, no trazos: si no, a quien vuelve de un corte con 100 trazos se le echaría. A los trazos los limita su tope por hora.

## Review Focus

- Alguien vio un trazo que se perdió en una caída y su autor no vuelve: al reconectar tiene que dejar de verlo, no quedarse con él para siempre.
- Se corta la red justo después de guardar y antes del aviso: el trazo se reenvía y no sale dos veces.
- Borrar una pieza con trazos sin guardar, y caerse a mitad: no resucita.
- Una base de antes, sin `lotes`: se lee igual, y lo antiguo se puede borrar.
- Un cuadro con trazos sin guardar no se puede soltar de la memoria aunque se pase de 40 MB.

---

### Task 1: medir `main`

**Files:** Create `servidor/herramientas/gasto.ts`; Modify `servidor/package.json` (script `gasto`)

**Interfaces — Produces:** `npm run gasto` escribe una tabla con mensajes recibidos y filas escritas por hora simulada, para: 1 pintando (720 trazos/h, sin tope), 5 pintando en el mismo cuadro, 2 andando a 30, 100 y 400 m, 1 huyendo con otro al lado. Usa `Barrio` sobre `node:sqlite` con reloj simulado, y cuenta filas con `total_changes()`.

- [ ] Enlazar `node_modules` de `source` y `servidor` como en `urban-sticker-crews`; pasar los tests de las dos carpetas y apuntar cuántos son.
- [ ] Escribir `gasto.ts`. Para que valga igual en `main`, el tope de trazos se evita cambiando de autor cuando el servidor conteste `cupo`, y `reloj` se pasa siempre aunque aquí se ignore.
- [ ] Ejecutarlo y guardar la salida para el resultado. Commit: `online barato: medir lo que gasta`.

### Task 2: guardar en grupo

**Files:** Modify `servidor/src/barrio.ts`, `servidor/src/index.ts`, `source/src/comun/protocolo.ts`; Test `servidor/test/barrio.test.ts`, `servidor/test/calles.test.ts`

**Interfaces — Produces:**
- `Opciones.reloj: { poner(f: () => void, ms: number): unknown; quitar(id: unknown): void }`, obligatorio.
- `Barrio.guardar(): void`: guarda ya lo que haya. No lanza.
- Protocolo: `hecho` lleva `pronto?: number`, la `n` del trazo si aún no está en la base. Nuevo `{ t: 'guardado'; hasta: number }`, solo a los autores de lo guardado.
- Tabla `lotes (cuadro TEXT PRIMARY KEY, n INTEGER, datos TEXT)`; `datos` es `[{ n, autor, fecha, marca }]`.

**Decisiones:**
- `porGuardar` es un `Set` de cuadros con trazos sin guardar; `Abierto` gana `lote: Fila[]` (lo suyo desde el último cuadro hecho). Guardar reescribe la fila de cada cuadro. Si sus `sueltas` llegan a 50, se rehace el cuadro y el lote queda vacío con su `n`.
- Póster, pegatina, `quitar`, `hacerSitio`, `fin` y calles tocadas guardan dentro de la misma transacción.
- `guardado` sale tras la transacción y antes de contestar a quien la provocó.
- `ver`: está al día solo quien trae `n` igual a `hasta` o a la de una suelta; cualquier otra `n`, el cuadro entero.
- `ultima(k)`: la mayor entre la de `marcas` y la de `lotes`.
- Si una transacción falla con trazos sin guardar: se tiran los cuadros en memoria, se cancela el temporizador y se cierran todas las conexiones sin motivo.
- `aligerar` no suelta cuadros de `porGuardar`.
- Un trazo reenviado cuyo id está en `tapadas` se contesta `hecho` sin ponerlo.

- [ ] Tests que fallan, en `barrio.test.ts` (con un reloj simulado en `Mundo`, y `despertar()` guardando antes, porque un temporizador pendiente impide dormirse):
  - `un trazo llega ya a los demás y no escribe nada hasta los 30 s`: 0 filas en `lotes`, `hecho.pronto` con su `n`; a los 30 s, 1 fila y `guardado` solo a su autor.
  - `con 100 trazos, o con 256 KB, se guarda sin esperar`.
  - `un póster, un borrado o irse el último guardan lo que hubiera`.
  - `si se cae, lo guardado sigue y lo demás vuelve al reenviarlo, una sola vez`.
  - `quien vio un trazo perdido deja de verlo al volver`: vuelve con su `n` y recibe `completo`.
  - `si falla al guardar, se corta a todos y no se dice guardado`.
  - `borrar una pieza quita sus trazos del lote`: ningún texto de la base contiene su id.
  - `una base de antes, sin lotes, se lee y se borra igual`.
  - `un cuadro sin guardar no se suelta de la memoria`.
- [ ] Verlos fallar, programar, pasar todos los de `servidor`, y cambiar solo los tests antiguos que cuentan filas por trazo. Commit: `servidor: los trazos se guardan en grupo`.

### Task 3: el navegador no suelta lo suyo hasta que está guardado

**Files:** Modify `source/src/calle/red/compartido.ts`, `source/src/comun/protocolo.ts` (`VERSION = 5`); Test `source/src/test/compartido.test.ts`

**Interfaces — Consumes:** `hecho.pronto`, `guardado`. **Produces:** `private porAsegurar: Map<string, { e: EnCola; n: number }>`.

- Con `pronto`, sale de la cola como hoy pero sigue en el almacén. Con `guardado`, se sueltan las de `n <= hasta`. Al cortarse la conexión, lo de `porAsegurar` vuelve a la cola, por orden y como enviado.

- [ ] Tests: `un trazo hecho sigue en el almacén hasta «guardado»`; `si el servidor se cae antes de guardar, se reenvía y nadie lo ve dos veces`; `recargar antes de «guardado» no lo pierde`; `cortado entre guardar y avisar, no se duplica`; `borrar una pieza sin guardar y caerse a mitad: no vuelve`. En los cinco, `pendientes` de la vista es 0 tras el `hecho`.
- [ ] Verlos fallar, programar, pasar todos los de `source`. Commit.

### Task 4: tope de 1.500 sin escribir por trazo

**Files:** Modify `source/src/comun/marcas.ts` (`LIMITES.trazos`), `servidor/src/barrio.ts`; Test `servidor/test/barrio.test.ts`

**Interfaces — Produces:** `Ficha.trazos?: { hora: number; van: number }`.

- Se lee de `autores` con el primer trazo de la conexión. Cada trazo suma en todas las conexiones de ese autor. Al cerrar, se escribe el mayor entre lo que hay y lo suyo.

- [ ] Tests: `1.500 trazos por hora, y el siguiente espera a la próxima`; `el tope sobrevive a dormirse y a reconectar`; `con dos conexiones del mismo autor, el tope es uno`; `100 trazos no escriben en autores hasta irse`.
- [ ] Programar, pasar y commit.

### Task 5: varios trazos en un mensaje

**Files:** Modify `source/src/comun/protocolo.ts`, `source/src/calle/red/{compartido,conexion}.ts`, `servidor/src/barrio.ts`; Test `source/src/test/{compartido,protocolo}.test.ts`, `servidor/test/barrio.test.ts`

**Interfaces — Produces:** `{ t: 'marcas'; marcas: Marca[]; malas?: string[] }`, de 1 a 50 trazos y 60.000 caracteres; `malas` la pone quien lee, con los ids de los que no se entienden, y se contestan `no` con motivo `formato`.

- Un trazo solo sigue saliendo como `marca`. Lo de una misma pieza va en orden, y un borrado detrás espera a que se contesten. `enVuelo` pasa a `Map<Clase, Set<string>>`. `Conexion` espera una respuesta por trazo.

- [ ] Tests: `lo pintado sin conexión sale junto y en orden` (120 trazos, 3 mensajes); `con buena red cada trazo sale solo y al momento`; `si uno no vale, los demás entran`; `un borrado no adelanta a los trazos que lleva delante`; `volver con 200 trazos no es ir con prisa`.
- [ ] Programar, pasar y commit.

### Task 6: moverse más barato y recortar poco a poco

**Files:** Modify `servidor/src/vecinos.ts`, `servidor/src/barrio.ts`, `source/src/comun/protocolo.ts`, `source/src/calle/red/{reproductor,directo,compartido}.ts`; Test `servidor/test/vecinos.test.ts`, `source/src/test/{reproductor,compartido}.test.ts`

**Interfaces — Produces:** `DESPACIO = 50_000`, `MAS_DESPACIO = 65_000`, `APAGADO = 80_000`, `JUNTOS = 90_000`; `{ t: 'ahorro'; segundos: number }` del servidor (10 o 0).

| Gastado | A 60 m o menos | Hasta 300 m | Más lejos | Huyendo con alguien a 50 m |
|---|---|---|---|---|
| menos de 50.000 | 2 | 4 | 10 | 0,5 |
| desde 50.000 | 2 | 10 | 10 | 2 |
| desde 65.000 | 4 | 10 | 10 | 2 |
| desde 80.000 | 0 | 0 | 0 | 0 |

- Quien va a 2 s pasa al siguiente a los 80 m; quien va a 4 o 10, vuelve a los 60. Sin saber la distancia, cuenta como cerca.
- `retrasoDe(10)` pasa a 10 s: ahora sí puede verse a quien va así, y con 2 s se le vería a tirones.
- `ahorro` se manda al entrar si toca y al cruzar 90.000 en cualquier sentido; con 10, los trazos salen juntos cada 10 s.

- [ ] Tests: la tabla entera; `entre 60 y 80 m no cambia de ritmo`; `a quien manda cada 10 s se le ve seguido, 10 s por detrás`; `con ahorro los trazos salen juntos cada 10 s, y al día siguiente vuelven a salir solos`.
- [ ] Programar, pasar y commit.

### Task 7: comprobar y contar el resultado

**Files:** Modify `servidor/herramientas/muchos.mjs` (`--pintan n`, versión 5), `README.md`; Create `docs/superpowers/plans/2026-12-30-online-barato-resultado.md`; recompilar la web

- [ ] `npm run gasto` otra vez, y la tabla de antes y después.
- [ ] Con `wrangler dev` en local (puerto reservado con `ccres`): 50 jugadores, 10 pintando, 60 s, sin errores; matar el servidor a mitad y ver que lo pintado vuelve.
- [ ] Dos navegadores contra ese servidor: pintar viéndose, y andar a 30, 100 y 200 m; una persecución. Sin errores de consola.
- [ ] README (topes, cómo se guarda), resultado y web recompilada. Commit.
- [ ] Revisión de la rama entera por un agente nuevo, y arreglar lo que salga.
