# Servidor y marcas compartidas (fase 2 del online) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Que los pósters, pegatinas y graffitis de unos los vean otros, en directo y para siempre, con un servidor gratuito de Cloudflare al que solo se entra con clave.

**Architecture:** Un Durable Object con SQLite guarda y reparte las marcas por cuadros de 200 m, por WebSocket. Las reglas (qué es válido, en qué cuadro cae, qué tapa a qué) son módulos comunes que usan igual el servidor y el navegador. El navegador dibuja al momento, apunta lo suyo como pendiente en IndexedDB y lo envía cuando puede. Sin servidor configurado, la web funciona como hoy.

**Tech Stack:** TypeScript, Cloudflare Workers y Durable Objects (WebSocket Hibernation), Wrangler solo para desarrollo, IndexedDB, Three.js 0.188, `node --test` y `node:sqlite` en las pruebas.

**Spec:** `docs/superpowers/specs/2026-12-28-online-design.md`, §5 (menos 5.5), §6, §7.1 y fase 2 de §8.

**Cambios respecto a la spec, por ser mejores al ver el código y la documentación:**
- El contador `n` se reserva en bloques de 100: así no se escribe en cada marca. Puede haber huecos en `n`; no importan.
- En una pieza compartida, `quita` lleva la lista de trazos quitados: una fila, no una por trazo.
- El aviso «lo verá todo el mundo» se adelanta de la fase 4 a esta: sin él, la firma no se puede subir (§6).
- Pósters solapados: se cuenta con su altura sobre la acera (`y`), sin la cuesta, para que servidor y navegador den siempre lo mismo.
- La documentación (leída el 28-12-2026) dice que el 20:1 de los mensajes es «billing-only» y no aclara el cupo gratuito. Se mide en la tarea 10.
- Al pasarse de filas leídas o escritas, el objeto no arranca hasta las 00:00 UTC: el navegador tiene que tratarlo como «sin conexión».

## Global Constraints

- Trabajar en `/home/ken/Desktop/html/urban-sticker-online`, rama `online` (al día con `main`, 15b2184). Sin push ni deploy de la web.
- **Nada se crea en Cloudflare hasta la tarea 10, y solo con el OK de Ken.**
- Comentarios, textos y commits en español, con sangría de un espacio. `git commit` en una llamada aparte; los mensajes acaban con las líneas de atribución de la sesión.
- Sin dependencias en ejecución. Única de desarrollo nueva: `wrangler`, en `servidor/package.json`.
- `source/src/comun/` no importa ni DOM ni Three.js, tampoco a través de otros.
- Cuadro: 200 m (`LADO_TROZO`), según la posición de la marca. Se piden 9: el propio y los 8 de alrededor.
- Límites por autor: 10 pegatinas y pósters por hora, 300 trazos por hora, 5 firmas nuevas por día. Trazo: 8 KB. Firma: WebP o PNG, 256 px de lado y 40 KB como máximo.
- Topes: 300 trazos por pieza, 40 pegatinas por objeto, 10 pósters solapados. Desaparece lo más antiguo por `n`.
- Un cuadro se rehace al acumular 50 filas sueltas, en partes de 1 MB como máximo.
- Nunca se envía a nadie el autor de una marca, ni se guarda la IP ni el secreto (solo su hash).
- Lo que ya había en `localStorage` no se sube nunca.
- Antes de usar un puerto o el móvil: `ccres comprobar` y `ccres reservar`; al acabar, `ccres liberar`.
- `cuerpo.test.ts` («se monta en tareas cortas») mide tiempos y puede fallar con la máquina cargada: repetirla sola antes de darla por rota.

## Review Focus

1. **Se corta la red justo después de enviar y antes del «hecho».** Al volver se reenvía y sale una sola vez (tareas 4 y 6).
2. **El objeto se duerme y pierde la memoria.** Quien sigue conectado conserva su autor y sus cuadros y recibe lo nuevo (tarea 5).
3. **Un PNG de 40 KB que al abrirse mide 20.000 px.** Se rechaza por sus medidas, no solo por su peso (tarea 2).
4. **Dos personas empiezan a pintar a la vez en la misma pared.** Salen dos piezas superpuestas, las dos se ven y ninguna borra a la otra (tarea 8).
5. **Alguien borra un póster mientras otro está sin conexión.** Al volver, el otro deja de verlo, tanto si recibe solo lo nuevo como el cuadro entero (tareas 3, 4 y 6).

## Ficheros

| Fichero | Responsabilidad |
|---|---|
| Crear `source/src/calle/formas.ts` | Lo que hoy está en `caras.ts`, `geometria.ts` y `objetos.ts` y no necesita Three.js |
| Crear `source/src/comun/marcas.ts` | Tipos de las marcas, límites y validación |
| Crear `source/src/comun/cuadros.ts` | En qué cuadro cae algo y cómo cambia un cuadro con cada marca |
| Crear `source/src/comun/sitio.ts` | Dónde está una marca en la zona, o que ahí no puede estar |
| Crear `source/src/comun/protocolo.ts` | Mensajes entre navegador y servidor |
| Crear `servidor/src/barrio.ts` | Toda la lógica del servidor, sin nada de Cloudflare: se prueba con Node |
| Crear `servidor/src/index.ts` | El Worker y el Durable Object: solo conectan `barrio.ts` con Cloudflare |
| Crear `servidor/{package.json,wrangler.jsonc}`, `servidor/test/`, `servidor/herramientas/` | Configuración, pruebas y medidas |
| Crear `source/src/calle/red/almacen.ts` | IndexedDB, o memoria si no hay |
| Crear `source/src/calle/red/conexion.ts` | El socket: conectar, reintentar y cortar |
| Crear `source/src/calle/red/compartido.ts` | Junta almacén, conexión y pendientes; da las listas que se dibujan |
| Crear `source/src/calle/red/useCompartido.ts` | El puente con React |
| Modificar `posteres.ts`, `piezas.ts`, `controles.ts` | Dibujar las marcas de muchos |
| Modificar `VistaCalle.tsx`, `style.css`, `build.mjs`, `README.md`, `dirploy.config.json` | Interfaz, constante del servidor y despliegue |

---

### Task 1: Separar de Three.js las reglas de dónde se pega

**Files:**
- Create: `source/src/calle/formas.ts`
- Modify: `source/src/calle/{caras,geometria,objetos,pared,superficies}.ts`
- Test: `source/src/test/sinThree.test.ts`

**Interfaces:**
- Produces: `formas.ts` exporta, con el mismo nombre y cuerpo que hoy, `Diseno`, `disenoCara`, `contorno` y los colores `ROJO`, `AZUL`, `BLANCO`, `VERDE`, `TINTA_SENAL` (de `caras.ts`); `abierto` y `areaConSigno` (de `geometria.ts`); `SEGMENTOS`, `PLACA`, `POSTE_SENAL`, `FAROLA`, `SEMAFORO`, `COCHES`, `PEATONES`, `PULSADOR` y `disponerPlacas` (de `objetos.ts`). Los ficheros de origen los reexportan, para no tocar a quien ya los importa.

- [ ] **Step 1: Escribir la prueba que falla.** Con `esbuild.build({ bundle: true, write: false, metafile: true, external: ['three', 'three/*'] })`:

```ts
for (const f of ['superficies', 'pared', 'guardado', 'graffiti'])
 test(`${f}.ts no arrastra Three.js`, async () => assert.deepEqual(await importanThree(`src/calle/${f}.ts`), []));
```

`importanThree(ruta: string): Promise<string[]>` devuelve los ficheros del metafile con algún import que empiece por `three`.

- [ ] **Step 2:** `cd source && node --test --experimental-strip-types src/test/sinThree.test.ts`. Expected: fallan `superficies`, `pared` y `guardado`.
- [ ] **Step 3: Mover y reexportar.** `pared.ts` y `superficies.ts` importan de `formas.ts`.
- [ ] **Step 4:** `npm test`. Expected: todo pasa.
- [ ] **Step 5: Commit** — `formas.ts: las medidas y contornos, sin Three.js, para usarlos en el servidor`

---

### Task 2: Qué es una marca válida

**Files:**
- Create: `source/src/comun/marcas.ts`
- Test: `source/src/test/marcas-comun.test.ts`

**Interfaces:**
- Produces:

```ts
export const LIMITES = { pegar: 10, trazos: 300, firmas: 5, trazoBytes: 8192, firmaBytes: 40_960, firmaLado: 256, porPieza: 300, porObjeto: 40, solapados: 10 };
type Pared = { edificio: string; tramo: number; s: number; y: number };
export type MarcaPoster = { tipo: 'poster'; id: string; firma: string; giro: number } & Pared;
export type MarcaPegatina = { tipo: 'pegatina'; id: string; firma: string; objeto: string; parte: string; cara: number; u: number; v: number; giro: number };
/** `pieza`: a qué graffiti pertenece. Lleva el sitio entero de su pieza. */
export type MarcaTrazo = { tipo: 'trazo'; id: string; pieza: string; ancho: number; alto: number; color: string; grosor: number; puntos: number[] } & Pared;
export type Marca = MarcaPoster | MarcaPegatina | MarcaTrazo;

/** Una copia solo con los campos conocidos, o null si no es válida. */
export function leerMarca(x: unknown): Marca | null;
/** Prefijo y 128 bits al azar en base64url: p póster, s pegatina, t trazo, g pieza. */
export function idMarca(prefijo: 'p' | 's' | 't' | 'g'): string;
/** 'f' y el SHA-256 en base64url (44 caracteres). */
export function idFirma(bytes: Uint8Array): Promise<string>;
/** Lado mayor en px leyendo la cabecera de un PNG o WebP (VP8, VP8L y VP8X); null si no es ninguno. */
export function ladoImagen(bytes: Uint8Array): number | null;
```

- Los rangos de `s`, `y`, `giro`, `u`, `v`, `cara`, `parte`, `color`, `grosor`, `puntos` y medidas son los de `guardado.ts` y `graffiti.ts`: exportar de allí sus comprobaciones de campo y usarlas aquí, sin copiarlas.

- [ ] **Step 1: Escribir las pruebas que fallan**

```ts
test('devuelve solo los campos conocidos', () => assert.deepEqual(leerMarca({ ...poster, autor: 'x', html: '<b>' }), poster));
test('rechaza lo que no vale', () => {
 for (const mala of [null, {}, { ...poster, tipo: 'quita' }, { ...poster, y: 9 }, { ...poster, s: NaN }, { ...poster, firma: 'f1' },
  { ...pegatina, parte: 'lente' }, { ...trazo, color: 'red' }, { ...trazo, puntos: [1] }, { ...trazo, puntos: Array(4000).fill(-5000) }])
  assert.equal(leerMarca(mala), null);
});
test('los ids no se repiten y pasan la validación', () => { /* 1.000 idMarca('p') distintos; leerMarca acepta cada uno */ });
test('la firma se identifica por su contenido', async () => assert.match(await idFirma(png256), /^f[\w-]{43}$/));
test('mide la imagen sin abrirla', () => {
 assert.equal(ladoImagen(png256), 256);
 assert.equal(ladoImagen(pngDe20000), 20000); // solo la cabecera: 24 bytes bastan
 assert.equal(ladoImagen(webp256), 256);      // uno por cada variante de WebP
 assert.equal(ladoImagen(new TextEncoder().encode('<svg/>')), null);
});
```

- [ ] **Step 2:** ejecutar el fichero. Expected: FAIL, falta `marcas.ts`.
- [ ] **Step 3: Escribir `marcas.ts`.** El límite de 8 KB se mide sobre `JSON.stringify` de la marca.
- [ ] **Step 4:** ejecutar el fichero y `sinThree.test.ts` (añadirle `src/comun/marcas.ts`). Expected: PASS.
- [ ] **Step 5: Commit** — `marcas comunes: qué se acepta, igual en el navegador y en el servidor`

---

### Task 3: Cuadros, sitio de cada marca y qué tapa a qué

**Files:**
- Create: `source/src/comun/cuadros.ts`, `source/src/comun/sitio.ts`
- Test: `source/src/test/cuadros.test.ts`

**Interfaces:**
- Consumes: `Marca`, `LIMITES` (tarea 2); `tramoDe`, `colocar`, `enMundo` de `pared.ts`; `superficies`, `encajar`, `puntoDe` de `superficies.ts`.
- Produces:

```ts
// cuadros.ts
export type ConN<T> = T & { n: number };
export type Cuadro = { posters: ConN<MarcaPoster>[]; pegatinas: ConN<MarcaPegatina>[]; trazos: ConN<MarcaTrazo>[] }; // cada lista por n
export type Novedad = { n: number; marca: Marca } | { n: number; quita: string[] };
export const vacio: () => Cuadro;
export function cuadroDe(p: Punto): string;            // "i,j", con i = ⌊x / 200⌋ y j = ⌊z / 200⌋
export function alrededor(p: Punto): string[];         // 9, el propio el primero
/** Cambia el cuadro y devuelve los ids que han dejado de estar por un tope. Repetir una novedad no cambia nada. */
export function aplicar(c: Cuadro, x: Novedad): string[];
/** Los trazos reunidos por pieza, en orden, listos para `Piezas.poner`. */
export function piezasDe(trazos: MarcaTrazo[]): Pieza[];

// sitio.ts
export type Indice = { edificios: Map<string, Edificio>; pegables: Map<string, Pegable> };
export function indiceDe(zona: Pick<Zona, 'edificios' | 'pegables'>): Indice;
/** Dónde está en la zona; null si su pared u objeto no existe o ahí no cabe. */
export function posicionDe(i: Indice, m: Marca): Punto | null;
```

- `Trazo` de `graffiti.ts` gana `id?: string` y `Pieza` gana `compartida?: true`; `piezasDe` los pone. `fecha` de esas piezas: cadena vacía.

- [ ] **Step 1: Escribir las pruebas que fallan**

```ts
test('los cuadros negativos no se mezclan con el 0', () => { assert.equal(cuadroDe([-1, 0]), '-1,0'); assert.equal(cuadroDe([199.9, 200]), '0,1'); });
test('los 9 cuadros cubren 150 m a la redonda', () => { /* 500 puntos al azar p y q con |p−q| ≤ 150: alrededor(p) incluye cuadroDe(q) */ });
test('el trazo 301 se lleva el primero', () => { /* 301 trazos de una pieza: quedan 300, el ultimo aplicar devuelve ['t0']; los de otra pieza siguen */ });
test('la pegatina 41 de un objeto se lleva la primera de ese objeto', () => {});
test('con más de 10 pósters encimados se va el de abajo', () => { /* 11 en el mismo sitio: se va el primero; uno a 3 m sigue */ });
test('quitar quita y repetir no cambia', () => { /* {quita:[id]} dos veces; aplicar dos veces la misma marca: una sola */ });
test('el resultado no depende de recibirlo de golpe o de una en una', () => { /* 500 novedades al azar con semilla: aplicar a vacio() todas === JSON intermedio y seguir */ });
test('una marca sin sitio se rechaza', () => {
 assert.equal(posicionDe(i, { ...poster, edificio: 'no-existe' }), null);
 assert.equal(posicionDe(i, { ...poster, s: 999 }), null);
 assert.equal(posicionDe(i, { ...pegatina, parte: 'placa:9' }), null);
 assert.equal(posicionDe(i, { ...trazo, s: 0.1 }), null); // la pieza se saldría de la pared
});
test('en un edificio largo, el cuadro es el de la marca', () => { /* fachada de 229 m: s = 5 y s = 224 dan cuadros distintos */ });
test('todo lo que la web deja pegar, el servidor lo acepta', () => { /* con malasana.json: encajar en todas las superficies de 300 objetos al azar → posicionDe ≠ null */ });
```

Los cuerpos descritos en comentario se escriben con esas mismas cifras.

- [ ] **Step 2:** ejecutar. Expected: FAIL, faltan los módulos.
- [ ] **Step 3: Escribirlos.** Póster: `colocar` no puede correrlo más de 1 cm. Pegatina: `encajar(superficie, u, v, giro)` no puede moverla más de 1 mm. Pieza: entera dentro del tramo. Dos pósters se solapan con la misma cuenta que `capas()` de `posteres.ts` (`ALCANCE_SOLAPE`): pasar esa constante a `pared.ts` y usarla en los dos sitios.
- [ ] **Step 4:** ejecutar, con `sinThree.test.ts` ampliado a los dos módulos. Expected: PASS.
- [ ] **Step 5: Commit** — `cuadros comunes: dónde cae cada marca y cuál se va cuando un sitio se llena`

---

### Task 4: El servidor, sin Cloudflare

**Files:**
- Create: `source/src/comun/protocolo.ts`, `servidor/src/barrio.ts`, `servidor/package.json`
- Test: `servidor/test/barrio.test.ts`
- Modify: `dirploy.config.json` (añadir `"servidor"` a `exclude`), `.gitignore` (`servidor/node_modules`, `servidor/.wrangler`, `servidor/.dev.vars`)

**Interfaces:**
- Consumes: tareas 2 y 3.
- Produces:

```ts
// protocolo.ts — JSON en texto
export type DelNavegador =
 | { t: 'hola'; version: 1; secreto: string; clave: string }        // secreto: 128 bits en base64url
 | { t: 'ver'; cuadros: Record<string, number> }                    // última n que se tiene; sustituye a los de antes; 9 como máximo
 | { t: 'firmas'; ids: string[] }                                   // 100 como máximo
 | { t: 'firma'; id: string; imagen: string }                       // base64, sin «data:»
 | { t: 'marca'; marca: Marca }
 | { t: 'quitar'; id: string; de: string; cuadro: string }          // id: el de la petición; de: póster, pegatina o pieza
 | { t: 'nada' };
export type DelServidor =
 | { t: 'hola' } | { t: 'fuera'; motivo: 'clave' | 'version' | 'lleno' | 'prisa' }
 | { t: 'cuadro'; cuadro: string; n: number; completo: Cuadro | null; novedades: Novedad[] }
 | { t: 'novedad'; cuadro: string; novedad: Novedad }
 | { t: 'firma'; id: string; imagen: string }
 | { t: 'hecho'; id: string; cuadro: string; novedad: Novedad | null }
 | { t: 'cupo'; id: string; espera: number }                        // segundos hasta que haya
 | { t: 'no'; id: string; motivo: string }
 | { t: 'gente'; cuantos: number };
export function leerDelNavegador(texto: string): DelNavegador | null;
export function leerDelServidor(texto: string): DelServidor | null;

// barrio.ts
export interface Sql { exec(sql: string, ...valores: (string | number | Uint8Array | null)[]): Record<string, unknown>[]; transaccion<T>(f: () => T): T }
/** Lo que sobrevive a que el objeto se duerma. */
export type Ficha = { autor: string | null; cuadros: string[]; ip: string };
export interface Conexion { ficha: Ficha; guardarFicha(): void; enviar(m: DelServidor): void; cerrar(): void }
export class Barrio {
 constructor(sql: Sql, zona: Indice, opciones: { clave: string | null; ahora: () => number; conexiones: () => Conexion[] });
 recibir(c: Conexion, texto: string): Promise<void>;
 alCerrar(c: Conexion): void;
}
```

Reglas que las pruebas no fijan por sí solas:
- Tablas de §5.1 menos `denuncias` (fase 4). La fila `quita` guarda `{ quita: string[] }` y vacía (`datos = NULL`) las filas originales; las filas con `datos` nulo no se envían.
- `cuadros.datos` lleva el autor de cada marca; se quita al enviar. En memoria se guardan los cuadros leídos, hasta 40 MB de texto; al pasar, se suelta el que hace más que no se usa.
- Todo lo de una marca (comprobar, reservar `n`, escribir y aplicar) va en una transacción sin ningún `await` dentro.
- `clave: null` significa abierto; una clave vacía o sin configurar rechaza a todos (lo decide `index.ts`).
- El primer mensaje tiene que ser `hola`. Más de 60 mensajes en 10 s de una conexión: `fuera` con `prisa`. `nada` no cuenta.

- [ ] **Step 1: Escribir las pruebas que fallan**, con `node:sqlite` en memoria (`DatabaseSync(':memory:')`) y conexiones falsas que apuntan lo recibido. La zona de prueba, dos edificios y dos farolas en cuadros distintos.

```ts
test('lo que pega uno le llega al que mira ese cuadro y no al que mira otro', …);   // {t:'novedad'}; el autor recibe 'hecho'
test('nadie recibe nunca un autor', …);               // ningún JSON enviado contiene la clave "autor" ni el hash
test('sin clave no se entra', …);                     // 'fuera' 'clave' y cierra; antes de 'hola', cualquier otro mensaje cierra
test('reenviar la misma marca no la repite', …);      // dos 'hecho', una fila, y no gasta cupo dos veces
test('el id de una marca ajena se rechaza', …);       // 'no', y la marca original sigue igual
test('quien vuelve recibe solo lo nuevo', …);         // con n: completo null y 1 novedad
test('quien llevaba mucho sin venir recibe el cuadro entero', …); // tras 60 marcas y con n vieja: completo ≠ null y, aplicadas las novedades, igual que el vivo
test('lo borrado no vuelve', …);                      // quitar; las dos formas de volver (solo lo nuevo y entero) no lo traen, y en ninguna fila queda su contenido
test('cada uno borra solo lo suyo', …);               // pieza de dos autores: se van solo los trazos de quien borra; quitar un póster ajeno → 'no'
test('el póster 11 de la hora espera', …);            // 'cupo' con 0 < espera ≤ 3600; a la hora siguiente, 'hecho'
test('trazos: 300 por hora; firmas: 5 por día', …);
test('una firma que no es lo que dice se rechaza', …); // id que no es su hash, 41 KB, PNG de 20.000 px, SVG
test('una marca con una firma desconocida se rechaza', …);
test('un trazo que cambia el sitio de su pieza se rechaza', …);
test('un cuadro de más de 1 MB se parte y se lee igual', …);
test('al reiniciar sigue todo', …);                   // otro Barrio sobre el mismo sql: mismos cuadros, y la n siguiente es mayor que todas
test('basura no lo tumba', …);                        // '', '{', '[]', '{"t":"ver","cuadros":{"__proto__":1}}', 'x'.repeat(1e6)
test('dice cuánta gente hay al entrar y al salir', …);
```

Cada una afirma lo que dice su comentario.

- [ ] **Step 2:** `cd servidor && node --test --experimental-strip-types "test/*.test.ts"` (es su `npm test`). Expected: FAIL, falta `barrio.ts`.
- [ ] **Step 3: Escribir `protocolo.ts` y `barrio.ts`.** Los cupos van por hora y día naturales (UTC), en una fila por autor.
- [ ] **Step 4:** pruebas de `servidor` y `source/src/test/despliegue.test.ts`. Expected: PASS.
- [ ] **Step 5: Commit** — `servidor: guarda, reparte y borra marcas por cuadros, con cupos`

---

### Task 5: El Durable Object y probarlo en local

**Files:**
- Create: `servidor/src/index.ts`, `servidor/wrangler.jsonc`, `servidor/herramientas/dos-clientes.mjs`
- Modify: `servidor/package.json` (`wrangler` 4.x en `devDependencies`; `dev`: `wrangler dev`)

**Interfaces:**
- Consumes: `Barrio`, `Sql`, `Conexion`, `Ficha` (tarea 4).
- Produces: `wss://<servidor>/malasana`. Variables: `CLAVE` (secreta), `ORIGENES` (lista separada por comas), `ABIERTO` (`"si"` para no pedir clave), `DEPURAR` (`"si"` escribe las filas leídas y escritas de cada mensaje).

- [ ] **Step 1: Escribir `wrangler.jsonc`:** `new_sqlite_classes: ["Zona"]`, sin otros servicios. En `.dev.vars` (sin subir): `CLAVE=local`, `DEPURAR=si`.
- [ ] **Step 2: Escribir `index.ts`.**
  - Worker: solo `/malasana` con `Upgrade: websocket`; `Origin` en `ORIGENES` o `http://localhost:*`; si no, 403. Obtiene el objeto con `env.ZONA.jurisdiction('eu')`.
  - `Zona`: `acceptWebSocket`, `serializeAttachment` para la `Ficha`, `webSocketMessage`, `webSocketClose` y `webSocketError`. La zona sale de importar `assets/zonas/malasana.json` y `expandirZona`, y se abre con el primer mensaje, no al cargar el módulo.
  - `Ficha.ip`: hash de la IP con una sal al azar que se crea al despertar sin nadie conectado y se guarda en las fichas. Más de 20 conexiones con la misma: `lleno`. Desde localhost no se aplica.
- [ ] **Step 3: Escribir `dos-clientes.mjs`** con el `WebSocket` de Node y salida 0 o 1: A y B entran, A sube una firma y pega un póster, B lo recibe en menos de 1 s, A lo borra, B recibe el borrado; B se va y vuelve con su `n`. Con `--dormir`, espera 15 s sin mensajes antes de pegar, para que el objeto se duerma.
- [ ] **Step 4: Probarlo.** Reservar el puerto 8787, `npm run dev` en segundo plano y, en otra llamada, `node herramientas/dos-clientes.mjs ws://localhost:8787/malasana --clave local` y otra vez con `--dormir`. Expected: `todo bien` en las dos.
- [ ] **Step 5: Mirar el registro.** Expected: volver sin novedades lee **12 filas o menos** (§8); pegar escribe 2 (la primera, además, el contador).
- [ ] **Step 6: Peso.** `npx wrangler deploy --dry-run --outdir /tmp/…` (carpeta del scratchpad). Expected: por debajo de 3 MB comprimido, el límite gratuito.
- [ ] **Step 7: Commit** — `servidor: Durable Object de Malasaña, probado en local con dos clientes`

---

### Task 6: El navegador: guardar, enviar y volver a enviar

**Files:**
- Create: `source/src/calle/red/{almacen,conexion,compartido}.ts`
- Test: `source/src/test/compartido.test.ts`

**Interfaces:**
- Consumes: tareas 2 a 4.
- Produces:

```ts
// almacen.ts — base «agua» de IndexedDB: cuadros, firmas, pendientes y mias (ids propios)
export type Pendiente = { orden: number; id: string } & ({ marca: Marca } | { quitar: string; cuadro: string });
export interface Almacen {
 cuadro(k: string): Promise<{ n: number; cuadro: Cuadro } | null>; ponerCuadro(k: string, n: number, c: Cuadro): Promise<void>;
 firma(id: string): Promise<string | null>; ponerFirma(id: string, imagen: string): Promise<void>;  // con más de 20 MB, fuera las menos usadas que no estén en pendientes
 pendientes(): Promise<Pendiente[]>; ponerPendiente(p: Pendiente): Promise<void>; quitarPendiente(id: string): Promise<void>;
 mias(): Promise<Set<string>>; ponerMia(id: string): Promise<void>;
}
export function abrirAlmacen(): Promise<Almacen>;   // en memoria si IndexedDB falta o falla
export function almacenEnMemoria(): Almacen;

// conexion.ts
export type EstadoRed = 'apagada' | 'conectando' | 'conectada' | 'sin-conexion' | 'rechazada';
export class Conexion {
 constructor(url: string, hola: () => DelNavegador, opciones?: { crear?: (url: string) => WebSocket; reloj?: Reloj; azar?: () => number });
 alEstado: (e: EstadoRed) => void; alRecibir: (m: DelServidor) => void;
 encender(): void; apagar(): void; enviar(m: DelNavegador): boolean;
}

// compartido.ts
export type Vista = { posters: Poster[]; pegatinas: Pegatina[]; piezas: Pieza[]; firmas: Record<string, string>; estado: EstadoRed; gente: number; pendientes: number; esperandoCupo: boolean };
export class Compartido {
 constructor(almacen: Almacen, conexion: Conexion, zona: Indice);
 alCambiar: (v: Vista) => void; alAvisar: (texto: string) => void;
 mover(p: Punto | null): void;                         // null: en el aire
 marcar(m: Marca, imagen?: string): Promise<void>;     // imagen: la firma como data URL, si es póster o pegatina
 quitar(id: string): Promise<void>;                    // póster, pegatina o pieza
 esMia(id: string): boolean;                           // en una pieza, si tiene algún trazo mío
}
```

- [ ] **Step 1: Escribir las pruebas que fallan**, con `almacenEnMemoria`, un reloj falso y un servidor falso que es el `Barrio` de la tarea 4 sobre `node:sqlite`:

```ts
test('lo que pego se ve ya, sin esperar al servidor', …);
test('lo pintado sin conexión se envía al volver, una sola vez y en orden', …);
test('si se corta entre enviar y «hecho», no sale dos veces', …);
test('recargar no pierde lo pendiente', …);                    // otro Compartido con el mismo almacén
test('al volver se dibuja lo guardado antes de conectar', …);
test('si el servidor dice que no, se retira y se avisa', …);
test('sin cupo se queda en mi calle y se reintenta pasada la espera', …); // aviso: «se compartirá más tarde»; no bloquea las de otro cupo
test('lo que borra otro mientras no estaba desaparece al volver', …);     // con novedades y con cuadro entero
test('borrar algo que aún no se había enviado no lo envía', …);
test('al cruzar de cuadro solo se piden los nuevos con n 0', …);          // los ya guardados van con su n
test('las firmas que faltan se piden juntas y una vez', …);
test('los reintentos esperan 1, 2, 4… hasta 60 s, con azar', …);          // y tras 'fuera' por clave o versión no se reintenta
test('una respuesta ilegible no rompe nada', …);
```

- [ ] **Step 2:** ejecutar. Expected: FAIL.
- [ ] **Step 3: Escribir los tres módulos.** Lo que se ve es el cuadro del servidor más los pendientes aplicados encima con `aplicar()` y `n` a partir de `Number.MAX_SAFE_INTEGER / 2`. Una marca pasa de pendiente a cuadro al llegar su `hecho`, en el mismo cambio, para que no parpadee. `alCambiar`, como mucho una vez por fotograma.
- [ ] **Step 4:** ejecutar. Expected: PASS.
- [ ] **Step 5: Commit** — `red: lo compartido se dibuja al momento, espera sin conexión y se envía una sola vez`

---

### Task 7: Conectarlo a la calle

**Files:**
- Create: `source/src/calle/red/useCompartido.ts`, `source/src/calle/red/servidor.ts`
- Modify: `source/src/calle/VistaCalle.tsx`, `source/src/style.css`, `source/build.mjs`, `source/src/calle/Paint.tsx`
- Test: `source/src/test/compartir.test.ts`

**Interfaces:**
- Consumes: `Compartido`, `Vista` (tarea 6).
- Produces:

```ts
// servidor.ts
export const SERVIDOR: string;                 // la pone el build desde la variable de entorno SERVIDOR; vacía por defecto
export function claveDeAcceso(): string;       // de ?clave=…, que se guarda en sessionStorage y se quita de la dirección
export function secretoPropio(a: Storage | null): string; // clave estrato.v2:<ruta>:secreto
// useCompartido.ts — null sin servidor o sin clave
export function useCompartido(zona: Zona | null, modo: Modo, donde: () => Punto): { vista: Vista; red: Compartido } | null;
// Paint.tsx
export function firmaCompartida(imagen: string): Promise<string>; // 256 px; si pasa de 40 KB, 192 y 128
```

- [ ] **Step 1: Escribir las pruebas que fallan:** `secretoPropio` da siempre el mismo y tiene 128 bits; el build sin `SERVIDOR` no contiene `wss://`; con `SERVIDOR=wss://x.example/malasana`, sí.
- [ ] **Step 2: Hacer el build configurable:** `define: { 'process.env.SERVIDOR': JSON.stringify(process.env.SERVIDOR ?? '') }`.
- [ ] **Step 3: Conectar `VistaCalle.tsx`** (lo mínimo):
  - Con red, `alPegar`, `alPegarPegatina` y `alTrazo` llaman a `red.marcar` en vez de guardar en `localStorage`; la firma actual sigue guardándose allí. Sin red, todo como hoy.
  - A la escena van las listas locales y, después, las compartidas (quedan encima).
  - `dondePintar` recibe solo las piezas compartidas cuando hay red. Una pieza compartida nunca está «llena»; una local de antes no se puede continuar.
  - Tocar algo propio ofrece «Despegar» o «Borrar pieza» (en una pieza con trazos ajenos, «Borrar lo mío»). Tocar algo ajeno: nota «Esto lo ha puesto otra persona.».
- [ ] **Step 4: El aviso.** Con red y antes de la primera marca, un diálogo: «Lo que pegues o pintes lo verá todo el mundo, y puede quedarse para siempre. Puedes borrar lo tuyo desde este navegador.» con «Entendido» y «Cancelar». La aceptación se guarda en `estrato.v2:<ruta>:aviso`. Hasta aceptarlo no se envía nada, tampoco la firma.
- [ ] **Step 5: El indicador**, pequeño y solo a pie de calle: «3 en la calle»; «Sin conexión: se guarda aquí y se enviará luego»; «Se compartirá más tarde» si se espera cupo; «Clave incorrecta» si se rechaza.
- [ ] **Step 6: Cuándo se conecta:** a pie de calle. Se corta tras 30 s en el aire o 60 s con la pestaña oculta. `mover` se llama cada segundo.
- [ ] **Step 7: Probar en el navegador** con `wrangler dev` y dos perfiles de Chrome: póster, pegatina y graffiti de uno salen en el otro en menos de 1 s; sin red (DevTools), se pinta y al volver aparece una vez; se borra y desaparece en los dos; recargar no pierde nada. Sin `SERVIDOR`, la web no abre ninguna conexión. Expected: consola sin errores.
- [ ] **Step 8:** `npm test`. Expected: PASS. **Commit** — `calle compartida: pegar, pintar y borrar a través del servidor, con aviso previo`

---

### Task 8: Graffitis de muchos

**Files:**
- Modify: `source/src/calle/piezas.ts`, `source/src/calle/controles.ts:188,214,223`, `source/src/calle/VistaCalle.tsx`
- Test: `source/src/test/piezas.test.ts`

**Interfaces:**
- Produces: `Piezas.enCurso(id: string, sitio: Sitio, t: Trazo | null)`; `modoCrear` de `Controles` gana `id: string`.

- [ ] **Step 1: Escribir las pruebas que fallan**

```ts
test('dos piezas en el mismo sitio se ven las dos, la última encima', …);  // renderOrder creciente según la lista
test('pintar en una no toca la otra', …);
test('12 cercanas enteras, 24 a un cuarto de lado y el resto sin lienzo', …); // 40 piezas: tamaños de lienzo y número de hojas
test('al acercarse a una pequeña se rehace entera sin dejar hueco', …);     // la pequeña se ve hasta que la grande está acabada
test('la que se está pintando siempre va entera', …);
```

- [ ] **Step 2:** ejecutar. Expected: FAIL.
- [ ] **Step 3: Implementarlo.** Las hojas van por `id` de pieza y no por lugar (`sitios`, también). `pintarTrazo` recibe la escala del lienzo. El reparto se recalcula al andar más de 5 m, no en cada fotograma. `obraDe` no cambia.
- [ ] **Step 4:** `npm test`. Expected: PASS.
- [ ] **Step 5: Medir una pieza llena:** con 300 trazos, cada uno nuevo obliga a repintar los otros 299. Si pasa de 50 ms en el portátil con CPU a 1/4, repartirlo en varios fotogramas con `preparar()`, dejando a la vista lo anterior mientras tanto.
- [ ] **Step 6: Commit** — `graffitis: dos en la misma pared, y menos memoria cuando hay muchos`

---

### Task 9: Pósters de muchos, y medirlo

**Files:**
- Modify: `source/src/calle/posteres.ts`, `source/src/calle/pegatinas.ts` (sacar el atlas), `source/src/calle/prueba.ts`
- Create: `source/src/calle/atlas.ts`
- Test: `source/src/test/posteres.test.ts`, `source/src/test/prueba.test.ts`

**Interfaces:**
- Produces: `atlas.ts`: `FabricaAtlas = (lado: number, casilla: number, papel: Papel) => AtlasFirmas`, y el reparto de casillas que hoy está en `Pegatinas.repartir`, compartido por las dos clases. `prueba.ts`: `marcasDePrueba(zona: Zona, desde: Punto, posters: number, piezas: number)`, para `?multitud=1` (200 pósters y 100 piezas de autores distintos).

- [ ] **Step 1: Escribir las pruebas que fallan**

```ts
test('200 pósters con 60 firmas son una sola malla', …);
test('con 80 firmas se dibujan las 64 más cercanas', …);
test('añadir uno solo escribe su instancia', …);              // las matrices de los demás no cambian y no se crea otra malla
test('tocar devuelve el póster correcto tras quitar otro', …);
```

- [ ] **Step 2:** ejecutar. Expected: FAIL.
- [ ] **Step 3: Implementarlo.** `InstancedMesh` con un atributo por instancia para la casilla y `onBeforeCompile` para leerla en la UV. La vista previa y la animación de pegar siguen con `hojaDeLienzo`.
- [ ] **Step 4:** `npm test`, y comparar una captura de un póster antes y después: papel, filo y firma iguales.
- [ ] **Step 5: Medir** `?multitud=1&medir=1` en el portátil a CPU 1/4, contra la misma vista sin multitud. Expected: 30 fps o más. En el móvil de Ken, en la tarea 10.
- [ ] **Step 6: Commit** — `pósters: una sola malla con atlas, para muchas firmas a la vez`

---

### Task 10: Cloudflare, con clave (necesita a Ken)

**Files:**
- Create: `servidor/herramientas/cupo.mjs`, `docs/superpowers/plans/2026-12-28-online-fase-2-resultado.md`
- Modify: `README.md` (qué es `servidor/`, cómo probarlo y desplegarlo)

- [ ] **Step 1: Pedir a Ken** que entre con `! cd servidor && npx wrangler login` y el OK para crear el Worker en su cuenta. Sin las dos cosas, parar aquí.
- [ ] **Step 2: Desplegar:** `npx wrangler deploy`, y `CLAVE` al azar con `wrangler secret put`. Si `jurisdiction('eu')` falla en el plan gratuito, usar `locationHint: 'weur'` y anotarlo.
- [ ] **Step 3: Comprobar:** `dos-clientes.mjs` contra la dirección real, con clave (`todo bien`), sin clave (rechazado) y con otro `Origin` (403).
- [ ] **Step 4: Probar en el móvil de Ken.** Reservar `movil`, build local con `SERVIDOR=wss://…` y `adb reverse tcp:8765 tcp:8765`. Tiene que ser `localhost`: por la IP de la red local, `http` no da `crypto.subtle`. Ken y el portátil se ven lo pegado; `?multitud=1&medir=1` da 30 fps o más.
- [ ] **Step 5: Medir el 20:1.** Avisar antes a Ken: **puede dejar el servidor parado hasta las 00:00 UTC**. `cupo.mjs` manda 110.000 mensajes `nada`, a unos 2.000 por segundo, y prueba a conectar al acabar y a los 15 minutos. Si sigue respondiendo, el descuento vale para el cupo gratuito; si falla cerca de 100.000, no vale, y la fase 3 hay que replantearla (menos envíos por segundo o plan de pago).
- [ ] **Step 6: Restaurar la web:** build sin `SERVIDOR`, y `git diff --stat assets/` sin direcciones `wss://`.
- [ ] **Step 7: Escribir el resultado** con las medidas de §8, y **commit** — `servidor en Cloudflare con clave: medidas y cómo se usa`

## Lo que queda para después

Muñecos en directo (fase 3). Denuncias, página de revisión, Turnstile, textos legales y apertura al público (fase 4). La web pública sigue sin servidor hasta entonces.
