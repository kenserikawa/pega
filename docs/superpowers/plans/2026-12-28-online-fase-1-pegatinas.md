# Pegatinas en señales, farolas y semáforos (fase 1, en local) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Pegar la firma como pegatina de 10 cm en señales, farolas y semáforos, con el mismo modo de pegar que los pósters, guardada en el navegador.

**Architecture:** Las superficies pegables se calculan con cuentas puras a partir de las medidas de `objetos.ts` (cilindros y rectángulos), sin lanzar rayos contra mallas. Las pegatinas cercanas se funden en una sola geometría con un atlas de firmas: una llamada de dibujo. Se guardan en la misma clave que los pósters, porque comparten las firmas.

**Tech Stack:** TypeScript sin compilar en las pruebas (`node --test --experimental-strip-types`), Three.js 0.188, React 19, esbuild.

**Spec:** `docs/superpowers/specs/2026-12-28-online-design.md`, §4, §7.1 y fase 1 de §8.

**Cambios respecto a la spec, por ser mejores al ver el código:**
- Una malla fundida en vez de una instanciada por forma (§4 decía unas 5 llamadas).
- El atlas crece (512 → 1024 → 2048) en vez de ocupar 2048 desde el principio.
- En la caja de peatones solo se pega en los dos lados: el frente lo ocupan las luces y por detrás está el poste.

## Global Constraints

- Trabajar en el worktree `/home/ken/Desktop/html/urban-sticker-online`, rama `online`. Sin push ni deploy.
- Comentarios, textos y mensajes de commit en español, al estilo del repo (sangría de un espacio).
- Nada de dependencias nuevas.
- Pegatina: 10 × 10 cm. Centro entre 0,3 y 2,5 m del pie del objeto. Giro al azar de hasta 15° a cada lado. Alcance 4 m (`ALCANCE` de `pared.ts`). Tolerancia al tocar: 24 px.
- 40 pegatinas por objeto; al pasarlas, desaparece la más antigua.
- Se ven a 40 m o menos y solo a pie de calle. Solapadas: 0,5 mm entre capas.
- Nunca sobre las lentes de los semáforos.
- Tocar `escena.ts`, `controles.ts` y `VistaCalle.tsx` lo mínimo: `main` cambia a diario.
- `git commit` siempre en una llamada aparte de las que cambian ficheros (lo exige un hook). Los mensajes acaban con las líneas de atribución de la sesión.
- Antes de usar un puerto: `ccres comprobar puerto:<n>` y `ccres reservar …`; al acabar, `ccres liberar`.

## Review Focus

1. **Una pestaña con la versión anterior limpia las firmas que solo usan las pegatinas.** Al leer se pierden esas pegatinas, nunca los pósters (tarea 2).
2. **Un objeto que ya no existe tras regenerar la zona.** Su pegatina no se dibuja, pero sigue guardada (tarea 3).
3. **Tocar una farola con el cielo detrás.** El rayo no da en ningún edificio y aun así se pega (tarea 4).
4. **Una farola en cuesta.** La pegatina va a la altura del terreno en ese punto, no a la de cota 0 (tarea 3).
5. **Tocar un poste que está detrás de una esquina.** No se pega a través del edificio (tarea 4).

## Ficheros

| Fichero | Responsabilidad |
|---|---|
| Crear `source/src/calle/superficies.ts` | Dónde se puede pegar en cada objeto y dónde cae un toque. Cuentas puras. |
| Crear `source/src/calle/pegatinas.ts` | La clase que dibuja las pegatinas: malla fundida, atlas, vista previa, tocar. |
| Modificar `source/src/calle/objetos.ts` | Exportar las medidas `PLACA`, `POSTE_SENAL`, `FAROLA`, `SEMAFORO`, `PEATONES`, `PULSADOR`. Nada más. |
| Modificar `source/src/calle/guardado.ts` | Tipo `Pegatina`, leerla, añadirla y quitarla. |
| Modificar `controles.ts`, `escena.ts`, `VistaCalle.tsx` | Tocar, el gesto del muñeco y la interfaz. |
| Crear `source/src/test/superficies.test.ts`, `source/src/test/pegatinas.test.ts` | Pruebas. |

---

### Task 1: Dónde se puede pegar en un objeto

**Files:**
- Create: `source/src/calle/superficies.ts`
- Modify: `source/src/calle/objetos.ts:21-34` (añadir `export` a las medidas)
- Test: `source/src/test/superficies.test.ts`

**Interfaces:**
- Consumes: `disponerPlacas(s: Senal)` y las medidas de `objetos.ts`; `contorno(d: Diseno): [number, number][]` de `caras.ts`.
- Produces:

```ts
export const LADO_PEGATINA = 0.1, GIRO_PEGATINA = 15 * Math.PI / 180, V_MIN = 0.3, V_MAX = 2.5;
type Comun = { objeto: string; parte: string; cara: number };
/** `y0`, `y1`: metros sobre el pie. `tapas`: cajas que ocultan un trozo del poste, hacia `rumbo`. */
export type Cilindro = Comun & { tipo: 'cilindro'; eje: Punto; r: number; y0: number; y1: number; tapas: { rumbo: number; y0: number; y1: number }[] };
/** `centro`: x, metros sobre el pie, z. `borde`: contorno convexo en metros desde el centro. `poste`: medio ancho del poste que asoma por detrás, o 0. */
export type Plana = Comun & { tipo: 'plana'; centro: [number, number, number]; normal: Punto; borde: [number, number][]; poste: number };
export type Superficie = Cilindro | Plana;
/** `u`: en un cilindro, ángulo atan2(x, z) en ejes del mundo; en una plana, metros a la derecha del centro mirándola de frente. `v`: sobre el pie en un cilindro; desde el centro en una plana. */
export type SitioObjeto = { superficie: Superficie; u: number; v: number; giro: number };

export function superficies(o: Pegable): Superficie[];
export function encajar(s: Superficie, u: number, v: number, giro: number): SitioObjeto | null;
/** El centro (con la y sobre el pie, no la del mundo) y la normal, a `fuera` metros de la superficie. */
export function puntoDe(s: SitioObjeto, fuera: number): { centro: [number, number, number]; normal: Punto };
```

- [ ] **Step 1: Poner al día la rama e instalar.** `git merge main` en el worktree; después `cd source && npm ci && npm test`. Expected: todas las pruebas pasan. Si alguna ya falla en `main`, anótalo y sigue.

- [ ] **Step 2: Escribir las pruebas que fallan**

```ts
// senal(), farola y semaforo() como en objetos.test.ts: senal en [10, 0] con rumbo 0 y placas R-101 y Caj;
// farola en [0, 10]; semaforo en [5, 5] con coches −π/2, peatones π y pulsador.
const claves = (o: Pegable) => superficies(o).map(s => `${s.parte}/${s.cara}`);
const parte = (o: Pegable, p: string, cara = 0) => superficies(o).find(s => s.parte === p && s.cara === cara)!;
const cerca = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-6, `${a} ≠ ${b}`);

test('superficies: las partes pegables de cada objeto', () => {
 assert.deepEqual(claves(farola), ['base/0', 'columna/0']);
 assert.deepEqual(claves(senal()), ['poste/0', 'placa:0/0', 'placa:0/1', 'placa:1/0', 'placa:1/1']);
 assert.deepEqual(claves(senal('pared')), ['placa:0/0', 'placa:1/0']); // detrás está la fachada
 assert.deepEqual(claves(semaforo()), ['poste/0', 'peatones/1', 'peatones/2', 'pulsador/0']); // sin coches ni frente con lentes
});
test('superficies: el poste de una señal acaba donde empieza la placa más baja', () => {
 const p = parte(senal(), 'poste') as Cilindro, placas = disponerPlacas(senal()), baja = placas[placas.length - 1];
 cerca(p.y1, baja.y - baja.diseno.alto / 2);
});
test('encajar: en una columna, entre 0,3 y 2,5 m y sin salirse por abajo', () => {
 const c = parte(farola, 'columna');
 cerca(encajar(c, 1, 9, 0)!.v, 2.5);
 cerca(encajar(c, 1, 0, 0)!.v, 0.55 + 0.05);
 cerca(encajar(parte(farola, 'base'), 1, 0, 0)!.v, 0.3);
});
test('encajar: en una placa se corre hacia el centro hasta caber con su giro', () => {
 const placa = parte(senal(), 'placa:0') as Plana, s = encajar(placa, 5, 0, GIRO_PEGATINA)!;
 assert.ok(s.u > 0.1 && s.u < 0.3);
 for (const [x, y] of esquinas(s)) assert.ok(dentroDe(placa.borde, x, y));
});
test('encajar: por detrás de la placa no pisa el poste', () => {
 const s = encajar(parte(senal(), 'placa:0', 1), 0.01, 0, 0)!;
 assert.ok(Math.abs(s.u) >= 0.038 + 0.05 - 1e-9);
});
test('encajar: en el poste del semáforo, frente a la caja, baja o sube hasta librarla', () => {
 const p = parte(semaforo(), 'poste') as Cilindro, v = encajar(p, Math.PI, 1.9, 0)!.v;
 assert.ok(v <= 2.15 - 0.31 - 0.05 + 1e-9 && v >= 1.1 + 0.11 + 0.05 - 1e-9);
 cerca(encajar(p, 0, 1.9, 0)!.v, 1.9); // por el otro lado nada la tapa
});
test('encajar: en el pulsador cabe con el giro máximo', () => {
 assert.ok(encajar(parte(semaforo(), 'pulsador'), 0, 0, GIRO_PEGATINA));
});
test('puntoDe: en el cilindro y en la placa, hacia fuera', () => {
 const c = puntoDe(encajar(parte(farola, 'columna'), Math.PI / 2, 1.5, 0)!, 0.01);
 cerca(c.centro[0], 0.08); cerca(c.centro[1], 1.5); cerca(c.centro[2], 10); cerca(c.normal[0], 1);
 const p = puntoDe(encajar(parte(senal(), 'placa:0'), 0.1, 0, 0)!, 0);
 cerca(p.centro[0], 10.1); cerca(p.centro[2], 0.052); cerca(p.normal[1], 1);
});
```

`esquinas(s)` (las 4 esquinas giradas, en metros de la cara) y `dentroDe(borde, x, y)` se exportan también desde `superficies.ts`.

- [ ] **Step 3: Comprobar que fallan.** `node --test --experimental-strip-types src/test/superficies.test.ts` → FAIL, no existe el módulo.

- [ ] **Step 4: Implementar.** Lo que las pruebas no fijan:
 - Eje horizontal de una cara plana con normal `[nx, nz]`: `[nz, −nx]`. La cara 1 de una placa tiene la normal opuesta y está a `PLACA.separacion` del eje del poste; la 0, a `PLACA.cara`.
 - Caras de una caja: 0 frente, 1 derecha, 2 izquierda. Borde rectangular de las medidas de la caja.
 - Medio alto con giro: `0.05 * (cos|giro| + sin|giro|)`; es lo que se deja a los extremos de un cilindro.
 - Corrimiento en una cara plana: si no cabe donde se toca, bisección sobre el segmento hacia el centro (20 pasos); si ni en el centro cabe, `null`. Por detrás de una placa con poste, primero se lleva `u` a `±(poste + medio ancho)` y se corre solo en `v` y hacia fuera de esa franja.
 - Tapas de un poste: estorban si el ángulo entre `u` y su `rumbo` es menor que `1,2 + 0,05 / r` y las alturas se cruzan. Se prueba justo debajo y justo encima de cada tapa y se elige lo más cercano que quede libre y dentro de los límites.

- [ ] **Step 5: Comprobar que pasan**, también `objetos.test.ts`. Expected: PASS.

- [ ] **Step 6: Commit** — `pegatinas: dónde se puede pegar en señales, farolas y semáforos`

---

### Task 2: Guardarlas

**Files:**
- Modify: `source/src/calle/guardado.ts`
- Test: `source/src/test/guardado.test.ts`

**Interfaces:**
- Produces:

```ts
export type Pegatina = { id: string; firma: string; objeto: string; parte: string; cara: number; u: number; v: number; giro: number; fecha: string };
export type Pegado = { version: 1; actual: string; firmas: Record<string, string>; posters: Poster[]; pegatinas: Pegatina[] };
export const MAX_POR_OBJETO = 40;
export const conPegatina: (d: Pegado, p: Pegatina) => Pegado;
export const sinPegatina: (d: Pegado, id: string) => Pegado;
export function nuevoId(prefijo: 'p' | 'f' | 'g' | 's'): string;
```

- [ ] **Step 1: Escribir las pruebas que fallan**

```ts
const PEG: Pegatina = { id: 's1', firma: 'f1', objeto: 'farola:1', parte: 'columna', cara: 0, u: 1, v: 1.5, giro: 0.1, fecha: '2026-12-28T10:00:00.000Z' };
// `base`: un Pegado válido con la firma f1 y un póster; `almacen(x)`: un Storage de prueba con x en la clave (usa los que ya haya en el fichero).
test('leer: lo guardado antes de las pegatinas vale y sale sin ninguna', () => {
 const { pegatinas: _, ...vieja } = base;
 const r = leer(almacen(vieja), CLAVE);
 assert.equal(r.modo, 'disponible'); assert.deepEqual(r.datos.pegatinas, []); assert.equal(r.datos.posters.length, 1);
});
test('leer: una pegatina rota o sin firma se descarta sin perder lo demás', () => {
 const malas = [{ ...PEG, id: 's2', firma: 'fX' }, { ...PEG, id: 's3', u: 'x' }, { ...PEG, id: 's4', v: 99 }, { ...PEG, id: 's5', giro: 1 }, { ...PEG }];
 const r = leer(almacen({ ...base, pegatinas: [PEG, ...malas] }), CLAVE);
 assert.equal(r.modo, 'disponible'); assert.deepEqual(r.datos.pegatinas, [PEG]); assert.equal(r.datos.posters.length, 1);
});
test('conPegatina: con la 41 de un objeto se va la más antigua, y las de otros siguen', () => {
 let d = conPegatina(base, { ...PEG, id: 'sotra', objeto: 'farola:2' });
 for (let i = 0; i < 41; i++) d = conPegatina(d, { ...PEG, id: `s${i}` });
 assert.equal(d.pegatinas.length, 41);
 assert.ok(!d.pegatinas.some(p => p.id === 's0') && d.pegatinas.some(p => p.id === 's1') && d.pegatinas.some(p => p.id === 'sotra'));
});
test('limpiar: una firma que solo usa una pegatina se queda', () => {
 const d = conPegatina({ ...base, posters: [], actual: '' }, PEG);
 assert.ok('f1' in d.firmas); assert.ok(!('f1' in sinPegatina(d, 's1').firmas));
});
```

- [ ] **Step 2: Comprobar que fallan.** Expected: FAIL, `conPegatina` no se exporta.
- [ ] **Step 3: Implementar.** `leer` filtra las pegatinas una a una (también los ids repetidos); `esPegado` no las mira. Validación: id `/^s[\w-]{1,40}$/`, `objeto` de 1 a 80 caracteres, `parte` `/^(poste|base|columna|peatones|pulsador|placa:\d{1,2})$/`, `cara` 0–2, `|u|` ≤ 2π, `|v|` ≤ 2,5, `|giro|` ≤ 15° (+1e-9). Añade `pegatinas` a `VACIO`.
- [ ] **Step 4: Comprobar que pasan** con `npm test`. Expected: PASS (ajusta las pruebas que comparen un `Pegado` entero).
- [ ] **Step 5: Commit** — `pegatinas: se guardan junto a los pósters, 40 por objeto`

---

### Task 3: Dibujarlas

**Files:**
- Create: `source/src/calle/pegatinas.ts`
- Modify: `source/src/calle/escena.ts` (crear junto a `posteres`, línea 250; `ver`, 1128-1135 y 1192; `destruir`, 1278)
- Test: `source/src/test/pegatinas.test.ts`

**Interfaces:**
- Consumes: tarea 1 y `Pegatina` de la tarea 2; `Terreno.cota(x, z)`.
- Produces:

```ts
/** Una hoja de `lado` px con casillas de 128; `pintar` dibuja la firma en su casilla y llama a `listo` al cargar la imagen. */
export type AtlasFirmas = { textura: THREE.Texture; pintar(casilla: number, firma: string, listo: () => void): void; dispose(): void };
export type FabricaAtlas = (lado: number, tinta: string) => AtlasFirmas;
export const atlasDeLienzo: FabricaAtlas;
/** Vértices de una pegatina: una rejilla de 8 × 1 que se dobla sobre su superficie. */
export function hoja(s: SitioObjeto, pie: number, fuera: number, uv: [number, number, number, number]): { pos: number[]; nor: number[]; uv: number[]; indices: number[] };
export function capasPegatinas(lista: Pegatina[]): Map<string, number>;
export class Pegatinas {
 constructor(raiz: THREE.Group, pegables: Pegable[], tinta: string, fabrica: FabricaAtlas, alCambiar: () => void, terreno?: Terreno);
 poner(lista: Pegatina[], firmas: Record<string, string>): void;
 /** Mientras se pega: esa pegatina no se dibuja hasta `mostrar()`. */
 ocultar(id: string): void;
 mostrar(): void;
 previa(v: { sitio: SitioObjeto; firma: string; imagen: string } | null): void;
 ver(desde: Punto | null): void;
 tocada(rayo: THREE.Raycaster): { id: string; distancia: number } | null;
 destruir(): void;
}
```
 `Escena` gana `readonly pegatinas: Pegatinas`.

- [ ] **Step 1: Escribir las pruebas que fallan** (atlas falso con `THREE.Texture` que apunta los `lado` y las firmas pedidas; `mallas(raiz)`: las `THREE.Mesh` visibles que no son la vista previa)

```ts
test('hoja: en la columna, todos los puntos a la misma distancia del eje', () => {
 const h = hoja(encajar(columna, 0.5, 1.5, 0.2)!, 3, 0.001, [0, 0, 1, 1]); // farola en [0, 10], pie a 3 m
 for (let i = 0; i < h.pos.length; i += 3) cerca(Math.hypot(h.pos[i], h.pos[i + 2] - 10), 0.071);
 const ys = h.pos.filter((_, i) => i % 3 === 1);
 assert.ok(Math.min(...ys) > 4.4 && Math.max(...ys) < 4.6);
});
test('hoja: las caras miran hacia fuera', () => { /* el producto vectorial de cada triángulo, por su normal, es > 0; en columna y en placa:0 caras 0 y 1 */ });
test('muchas pegatinas de varias firmas son una sola malla', () => {
 // 30 pegatinas de 3 firmas en la farola
 p.poner(treinta, tresFirmas); p.ver([0, 12]);
 assert.equal(mallas(raiz).length, 1); assert.deepEqual(lados, [512]);
});
test('el atlas crece al pasar de 16 firmas y con 300 se quedan las 256 más cercanas', () => { /* 17 firmas → 1024; 300 → 2048 y 256 firmas pintadas */ });
test('a más de 40 m y desde el aire no se ven', () => { p.ver([0, 60]); assert.equal(mallas(raiz).length, 0); p.ver([0, 12]); assert.equal(mallas(raiz).length, 1); p.ver(null); assert.equal(mallas(raiz).length, 0); });
test('la de un objeto que ya no existe no se dibuja ni rompe', () => { p.poner([{ ...PEG, objeto: 'farola:otra' }], firmas); p.ver([0, 12]); assert.equal(mallas(raiz).length, 0); });
test('en cuesta, a la altura del terreno', () => { /* Terreno con cota 7 en [0, 10]: los vértices van de 8,4 a 8,6 */ });
test('capasPegatinas: la solapada va encima; en otra cara, no cuenta', () => { /* igual, a 2 cm, otra cara → 0, 1, 0 */ });
test('tocada: devuelve la de encima; la oculta no se toca ni se ve', () => { /* rayo de [0, 1.5, 13] hacia −z contra dos solapadas → la segunda; tras ocultar(segunda) → la primera */ });
```
 Los comentarios dicen exactamente qué se comprueba: escribe esas aserciones.

- [ ] **Step 2: Comprobar que fallan.** Expected: FAIL, no existe el módulo.
- [ ] **Step 3: Implementar.** Decisiones:
 - Se funden las pegatinas a 50 m o menos y se rehace al moverse más de 10 m o al cambiar la lista: así todo lo que está a 40 m está siempre. Nada se construye antes del primer `ver` con un punto.
 - Con más de 256 firmas entran primero las de las pegatinas más cercanas. Al crecer el atlas se tira el anterior.
 - `tocada` lanza el rayo contra la malla fundida y pasa del triángulo a la pegatina (16 triángulos cada una).
 - Material `MeshToonMaterial` con `dosTonos()` y el mismo tono de papel que los pósters. Casilla: fondo blanco, firma a 12 px del borde, filo de tinta de 2 px a 3 px del borde.
 - Capas: misma `objeto`, `parte` y `cara`, y centros a menos de 13 cm (en cilindros, el arco); como `capas()` de `posteres.ts`. Separación de 1 mm más 0,5 mm por capa.
 - La vista previa es una malla aparte con la misma `hoja()`, a 0,82 de opacidad y marco de tinta, por encima de todas las capas.
- [ ] **Step 4: Montarla en la escena** en los puntos indicados y comprobar `npm test`. Expected: PASS.
- [ ] **Step 5: Commit** — `pegatinas: se dibujan todas las cercanas de una vez`

---

### Task 4: Dónde cae un toque y qué se propone

**Files:**
- Modify: `source/src/calle/superficies.ts`
- Modify: `source/src/calle/controles.ts:350-380` (`toque`) y sus avisos (38-43)
- Test: `source/src/test/superficies.test.ts`

**Interfaces:**
- Produces:

```ts
export type Rayo = { origen: [number, number, number]; dir: [number, number, number] }; // dir unitario
export type Impacto = { sitio: SitioObjeto; distancia: number };
/** `radianes`: lo que ocupan 24 px. `tope`: a qué distancia tapa un edificio (Infinity si no hay). */
export function objetoTocado(pegables: Pegable[], terreno: Terreno, rayo: Rayo, radianes: number, tope: number, desde: Punto, giro: number): Impacto | 'lejos' | 'no-cabe' | null;
/** Lo que se propone sin tocar nada: un objeto a 2 m o menos y a 35° o menos de donde se mira; sin `rumbo`, el más cercano a ALCANCE o menos. */
export function objetoAMano(m: Mundo, pegables: Pegable[], desde: Punto, rumbo: number | null, giro: number): SitioObjeto | null;
```
 `Controles` gana `giro = 0`, `alElegirObjeto: ((s: SitioObjeto) => void) | null` y `alTocarPegatina: ((id: string) => void) | null`.

- [ ] **Step 1: Escribir las pruebas que fallan**

```ts
const R = 0.02;
const hacia = (o: V3, a: V3): Rayo => /* rayo unitario de o hacia a */;
test('objetoTocado: en la columna, donde se toca', () => {
 const x = objetoTocado([farola], LLANO, hacia([0, 1.6, 13], [0, 1.5, 10.07]), R, Infinity, [0, 13], 0) as Impacto;
 cerca(x.sitio.u, 0); cerca(x.sitio.v, 1.5); assert.equal(x.sitio.superficie.parte, 'columna');
});
test('objetoTocado: fallar por poco vale; por mucho, no', () => {
 // a 3 m y 0,02 rad, la tolerancia son 6 cm: la columna (r = 7 cm) se acierta hasta 13 cm del eje
 assert.ok(objetoTocado([farola], LLANO, hacia([0, 1.5, 13], [0.11, 1.5, 10]), R, Infinity, [0, 13], 0));
 assert.equal(objetoTocado([farola], LLANO, hacia([0, 1.5, 13], [0.3, 1.5, 10]), R, Infinity, [0, 13], 0), null);
});
test('objetoTocado: acertar de lleno gana a rozar uno más cercano', () => { /* una farola más cerca, rozada, y otra detrás, de lleno → la de detrás */ });
test('objetoTocado: detrás de un edificio, nada', () => { /* tope 2 → null */ });
test('objetoTocado: a más de 4 m, «lejos»', () => { /* desde [0, 16] → 'lejos' */ });
test('objetoTocado: la caja de coches y las lentes no se pueden tocar, y no se pega en el poste a través de ellas', () => { /* rayo al centro de la caja de peatones de frente → null */ });
test('objetoTocado: en cuesta', () => { /* cota 7: el rayo a y = 8,5 → v = 1,5 */ });
test('objetoAMano: de cara a la farola se propone a 1,5 m, por el lado de quien mira', () => { /* desde [0, 11.5], rumbo π → columna, u ≈ 0, v = 1,5 */ });
test('objetoAMano: de espaldas, solo si no se pide mirar', () => { /* rumbo 0 → null; rumbo null → sitio */ });
test('objetoAMano: con un edificio en medio, no', () => { /* vistaLibre */ });
```
 Como en la tarea 3, los comentarios son las aserciones que hay que escribir.

- [ ] **Step 2: Comprobar que fallan.**
- [ ] **Step 3: Implementar.** Primero los aciertos de lleno, por distancia; si no hay, el que falla por menos ángulo. Una caja no pegable (coches, frente de peatones) que se acierta de lleno tapa lo de detrás. En las planas solo cuentan las que miran hacia el rayo. Para una señal de pared se propone la placa.
- [ ] **Step 4: Los controles.** En `toque`, a pie de calle, `impacto` puede ser `null` (cielo): el `return` temprano pasa a valer solo en el aire. En `modoPegar`, antes de mirar la pared, `objetoTocado` con `tope = i?.distance ?? Infinity` y `radianes = 24 / alto del lienzo en px × fov vertical`; `'lejos'` y `'no-cabe'` se avisan con los textos de la pared, cambiando «Aquí no cabe el póster.» por «Aquí no cabe la pegatina.». Fuera de `modoPegar`, `pegatinas.tocada` se mira antes que los pósters, también con el cielo detrás.
- [ ] **Step 5: `npm test`.** Expected: PASS.
- [ ] **Step 6: Commit** — `pegatinas: tocar un poste o una placa, con margen para el dedo`

---

### Task 5: Pegarlas jugando

**Files:**
- Modify: `source/src/calle/escena.ts` (junto a `pegarPoster`, 1060-1078; `avanzarPegado`, 888; la patrulla, 773-774)
- Modify: `source/src/calle/VistaCalle.tsx`
- Modify: `source/src/calle/zonas.ts` (`puestoParaObjeto`, junto a `puestoParaPegar`, línea 194)
- Test: `source/src/test/zonas.test.ts`

**Interfaces:**
- Consumes: todo lo anterior.
- Produces:

```ts
/** Dónde se pone el muñeco: a 0,55 m de la superficie, delante; si no cabe, lo más cerca posible alrededor; si nada vale, donde está. */
export function puestoParaObjeto(m: Mundo, s: SitioObjeto, de: Punto): Punto;
// Escena:
pegarPegatina(p: Pegatina, sitio: SitioObjeto): number; // ms hasta quedar pegada
```

- [ ] **Step 1: Prueba de `puestoParaObjeto`:** en la acera libre, a 0,55 m (± 1 cm) de la columna y hacia `u`; con un edificio justo delante, un punto con `libre(m, p)`; encerrado, devuelve `de`.
- [ ] **Step 2: Comprobar que falla, implementar y comprobar que pasa.**
- [ ] **Step 3: El gesto en la escena.** El muñeco va al puesto como con un póster, lleva la mano al punto durante 600 ms y la pegatina aparece a los 300. Con «reducir movimiento», aparece ya. `pegando` es verdadero durante el gesto; `delito` y `lugarDelito` se ponen igual que con `posteres.mano`. Si le interrumpen (patrulla, atropello, subir), la pegatina queda pegada.
- [ ] **Step 4: La interfaz.**
 - Lo que se apunta pasa a ser `{ tipo: 'pared'; sitio: Sitio } | { tipo: 'objeto'; sitio: SitioObjeto }`. Orden: lo tocado mientras siga a 4 m; `objetoAMano` con el rumbo; la pared si está a mano; `objetoAMano` sin rumbo; la pared con flecha.
 - El giro se sortea al empezar a apuntar y después de pegar; se pasa a `controles.giro` y es el que se guarda: lo que se ve es lo que queda.
 - `aMano` es verdadero con pared u objeto. En escritorio, el botón «Pegar póster» pasa a «Pegar».
 - `Elegido` admite `pegatina`; se despega con los mismos botones.
 - Textos: pista `Tu pegatina quedará así · toca otro sitio para cambiarla`; sin nada cerca, `Por aquí no hay dónde pegar: acércate a una pared, una farola o una señal.`; sin espacio, `No queda espacio para guardar la pegatina. Lo que ya tenías sigue intacto.`; la primera vez, `Pegada. De momento solo se ve en este navegador: los demás todavía no la ven.`
 - `pegatinas.poner(datos.pegatinas, datos.firmas)` en el mismo efecto que los pósters.
- [ ] **Step 5: `npm test`.** Expected: PASS.
- [ ] **Step 6: Commit** — `pegatinas: se pegan en farolas, señales y semáforos con el mismo botón`

---

### Task 6: Comprobarlo en el navegador y dejarlo compilado

**Files:**
- Modify: `source/src/calle/VistaCalle.tsx` (parámetro de prueba), `README.md:24`, `assets/` (salida del build)

- [ ] **Step 1: Parámetro de prueba `?pegatinas=2000`:** reparte esa cantidad, con 20 firmas inventadas, por los objetos a menos de 60 m de donde se baja. No se guardan. Junto a los demás parámetros de prueba.
- [ ] **Step 2: `npm run build`** y servir con `herramientas/servir.mjs` en un puerto reservado con `ccres`.
- [ ] **Step 3: Mirarlo en Chrome**, en escritorio y emulando un móvil táctil, con una captura de cada caso: columna y base de una farola; poste, placa por delante y por detrás de una señal; señal de pared; poste, caja de peatones y pulsador de un semáforo; una calle en cuesta. En cada uno: queda pegada sin parpadeo ni hueco, derecha (no en espejo) y, al recargar, en el mismo sitio. También: despegar una, y que la patrulla reaccione al pegar.
- [ ] **Step 4: Medir** con `?medir=1&pegatinas=2000` y sin pegatinas, en el mismo sitio. Expected: como mucho 2 dibujos más por pasada y sin caída apreciable de fps. Anota las cifras; los 30 fps en el móvil de Ken los comprueba Ken.
- [ ] **Step 5: README:** la línea 24 dice que ya se puede pegar en señales, farolas y semáforos, solo en este navegador.
- [ ] **Step 6: `npm test`, commit** — `pegatinas: README y web recompilada`. Liberar el puerto.
