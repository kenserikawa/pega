# Estrato 3D · Plan 1 de 4: datos de Malasaña

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Un script reproducible genera `assets/zonas/malasana.json`. Ese fichero describe el barrio Universidad (Malasaña) en metros locales: límite, edificios con altura, calles y todos los objetos pegables (señales, farolas y semáforos) con un id estable.

**Architecture:** Hay dos programas de línea de comandos en TypeScript, que Node ejecuta sin compilar (`--experimental-strip-types`). `descargar.ts` guarda las fuentes en crudo en una carpeta que no se sube al repo. `zona.ts` las transforma con funciones puras de `datos/lib/` y escribe el fichero de zona más una vista previa en SVG. Toda la lógica está en funciones puras con tests de `node:test`, y la red solo se toca en `descargar.ts`.

**Tech Stack:** Node 22.13 (`node:test`, `--experimental-strip-types`) y `proj4` como única dependencia nueva, solo de desarrollo. Las fuentes son: Overpass (OSM), el WFS INSPIRE del Catastro y datos.madrid.es.

**Spec:** `docs/superpowers/specs/2026-12-24-estrato-calle-3d-design.md` (§4, §6.2 y §6.3)

**Hoja de ruta (un plan por parte; cada uno deja algo que funciona y se puede probar):**
1. **Datos de Malasaña** (este plan).
2. Calle 3D en local: escena desde el fichero de zona, estética de viñeta con temas, moverse, vista aérea y calle, pegar en memoria, y el mapa 2D redibujado con Malasaña «en 3D» y los demás distritos «próximamente».
3. Supabase: tablas, RLS, triggers, Storage, denuncias con correo (Resend), votos y la conexión del cliente.
4. Datos curiosos, foto, textos legales y de privacidad, README y publicación.

Los planes 2 a 4 se escriben al terminar el anterior, con lo aprendido.

## Global Constraints

- Coordenadas de origen: ETRS89 / UTM 30N (**EPSG:25830**). El sistema local está en metros, con **x hacia el este, z hacia el sur (el norte es −z) e y hacia arriba**, redondeado a **1 decimal**.
- **Rumbo** es la dirección hacia la que *mira* un objeto, en radianes, con vector `(sin r, cos r)` en (x, z). Es el mismo convenio que `rotation.y` de Three.js usado en la maqueta.
- **Origen** de la zona: el centro del rectángulo envolvente del límite del barrio en UTM, redondeado al metro.
- Barrio: relación OSM **8815803** («Universidad», admin_level 10). Los pegables solo pueden estar **dentro del límite**. Los edificios y las calles (decorado) llegan hasta **60 m** fuera del rectángulo envolvente del límite.
- Altura de edificio = `plantas × 3,2 m`. Las partes con 0 plantas sobre rasante se descartan.
- **No se inventan objetos**: cada pegable sale de una fuente. Las señales y las farolas tienen `posicion: 'real'`; los semáforos, `'aproximada'`.
- Ids estables y deterministas: dos ejecuciones con los mismos datos en crudo dan un fichero idéntico byte a byte. Los arrays van ordenados por `id`.
- `assets/zonas/malasana.json` debe ocupar **1,5 MB o menos** sin comprimir. Es parte del presupuesto de menos de 3 MB de carga inicial.
- Atribución obligatoria en `fuentes`:
  - Ayuntamiento de Madrid, CC BY 4.0 (señales, farolas y cruces).
  - © colaboradores de OpenStreetMap, ODbL 1.0. El fichero de zona es una base de datos derivada y se publica bajo ODbL.
  - Dirección General del Catastro, CC BY 4.0.
- Los datos en crudo van en `source/datos/crudo/`, que **no se sube al repo**. En cambio, el fichero de zona **sí se sube**: es un cambio respecto a la regla actual y el README lo dice.
- `docs/` no se publica en GitHub Pages: va al `exclude` de dirploy.
- Se trabaja en la rama `estrato-3d`, con un commit por tarea.

## Review Focus

- **Codificación**: el CSV de señales viene en ISO-8859-1. «Señales de Código» y «Sentido Obligatorio» deben llegar intactos, sin caracteres rotos. Test en la tarea 2.
- **Coma decimal**: las coordenadas de las farolas usan coma (`445648,48120000000`). Si se leyeran mal, saldrían NaN o objetos a kilómetros. Test en la tarea 2.
- **Fechas de dos dígitos**: `02/07/03` es 2003 y `04/12/19` es 2019. `31/12/99` significa «vigente», no 1999. Test en la tarea 2.
- **Varias placas en el mismo poste**: las filas con las mismas coordenadas son un solo poste con varias placas, no varios objetos con ids que chocan. El id no cambia al regenerar. Test en la tarea 5.
- **Bordes del barrio**: las calles de borde, como Fuencarral o Gran Vía, salen como decorado, pero sus farolas y señales de la acera de fuera no son pegables. Test en las tareas 5 y 6.

---

### Task 1: Preparación y geometría

**Files:**
- Modify: `source/package.json` (`"type": "module"`, scripts y `proj4` en devDependencies)
- Modify: `.gitignore` (añadir `source/datos/crudo/`)
- Modify: `dirploy.config.json` (añadir `"docs"` a `exclude`)
- Create: `source/datos/lib/tipos.ts`, `source/datos/lib/geo.ts`
- Test: `source/datos/test/geo.test.ts`

**Interfaces:**
- Produces (`tipos.ts`):
  ```ts
  export type Utm = [e: number, n: number];
  export type Punto = [x: number, z: number];
  export type Rumbo = number;
  export type Edificio = { id: string; planta: Punto[]; plantas: number; altura: number };
  export type Calle = { id: string; nombre: string; eje: Punto[]; ancho: number; sentido: 'doble' | 'unico'; peatonal: boolean };
  export type Placa = { codigo: string; descripcion: string; alta: string };          // alta: 'AAAA-MM-DD'
  export type Senal = { id: string; tipo: 'senal'; p: Punto; rumbo: Rumbo; placas: Placa[]; posicion: 'real' };
  export type Farola = { id: string; tipo: 'farola'; p: Punto; modelo: string; luz: string; posicion: 'real' };
  export type Semaforo = { id: string; tipo: 'semaforo'; p: Punto; coches: Rumbo | null; peatones: Rumbo | null; pulsador: boolean; cruce: number | null; posicion: 'aproximada' };
  export type Pegable = Senal | Farola | Semaforo;
  export type Fuente = { nombre: string; url: string; licencia: string; descargado: string };
  export type Zona = { version: 1; id: string; nombre: string; origen: Utm; limite: Punto[]; edificios: Edificio[]; calles: Calle[]; pegables: Pegable[]; fuentes: Fuente[] };
  ```
- Produces (`geo.ts`):
  - `lonLatAUtm(lon: number, lat: number): Utm`, con proj4 y la definición `+proj=utm +zone=30 +ellps=GRS80 +towgs84=0,0,0,0,0,0,0 +units=m +no_defs`.
  - `aLocal(u: Utm, origen: Utm): Punto`, con `x = e − oe` y `z = −(n − on)`, redondeados a 1 decimal.
  - `dentro(p: Punto, poligono: Punto[]): boolean`.
  - `caja(poligono: Punto[], margen: number): [min: Punto, max: Punto]`.
  - `distanciaASegmento(p: Punto, a: Punto, b: Punto): number`.
  - `anillo(tramos: Punto[][]): Punto[]`: une tramos desordenados (alguno puede venir invertido) en un anillo cerrado. Si no cierra, lanza `Error('El límite del barrio no cierra')`.
  - `simplificar(linea: Punto[], tolerancia: number): Punto[]`: Douglas-Peucker que conserva el primer y el último punto.
  - `angulo(dx: number, dz: number): Rumbo`: `Math.atan2(dx, dz)` normalizado a (−π, π]. Un −π, que JavaScript da con ceros negativos, pasa a π. **Todos los rumbos del plan se calculan con esta función.**
  - `mismoAngulo(a: Rumbo, b: Rumbo): boolean`: `true` si la diferencia, envuelta a (−π, π], es menor que 1e-9. Los tests comparan rumbos con ella.

- [ ] **Step 1: Crear la rama `estrato-3d`, añadir a `source/package.json` `"type": "module"`, los scripts y `proj4`, e instalar**

  Scripts:
  - `"test": "node --test --experimental-strip-types \"datos/test/*.test.ts\""`
  - `"datos:descargar": "node --experimental-strip-types datos/descargar.ts"`
  - `"datos:zona": "node --experimental-strip-types datos/zona.ts"`

  Run: `git switch -c estrato-3d && npm --prefix source install -D proj4 && npm --prefix source run build`
  Expected: la compilación de la web sigue funcionando con `"type": "module"`.

- [ ] **Step 2: Escribir los tests de `geo.test.ts`**

  ```ts
  test('Sol cae en UTM 30N donde toca', () => { const [e, n] = lonLatAUtm(-3.70379, 40.416775); assert.ok(e > 440000 && e < 440600 && n > 4474000 && n < 4474500); });
  test('aLocal: norte es −z y redondea a 1 decimal', () => assert.deepEqual(aLocal([100.04, 210], [90, 200]), [10, -10]));
  test('dentro / fuera de un cuadrado', () => { const q: Punto[] = [[0,0],[10,0],[10,10],[0,10]]; assert.equal(dentro([5,5], q), true); assert.equal(dentro([11,5], q), false); });
  test('anillo une tramos desordenados e invertidos', () => assert.deepEqual(anillo([[[10,0],[10,10]], [[0,0],[10,0]], [[0,10],[10,10]], [[0,10],[0,0]]]), [[0,0],[10,0],[10,10],[0,10],[0,0]]));
  test('anillo que no cierra lanza error', () => assert.throws(() => anillo([[[0,0],[1,0]], [[5,5],[6,6]]]), /no cierra/));
  test('simplificar quita puntos alineados', () => assert.deepEqual(simplificar([[0,0],[1,0.01],[2,0],[2,2]], 0.1), [[0,0],[2,0],[2,2]]));
  test('distanciaASegmento', () => assert.equal(distanciaASegmento([5,3], [0,0], [10,0]), 3));
  test('angulo: el −π de ceros negativos pasa a π', () => { assert.equal(angulo(-0, -1), Math.PI); assert.ok(mismoAngulo(angulo(-1, -0), -Math.PI / 2)); assert.ok(mismoAngulo(3 * Math.PI / 2, -Math.PI / 2)); });
  ```

- [ ] **Step 3: Ejecutar y comprobar que fallan.** Run: `npm --prefix source test`. Expected: FAIL (no existe `geo.ts`).
- [ ] **Step 4: Implementar `tipos.ts` y `geo.ts`.**
- [ ] **Step 5: Ejecutar y comprobar que pasan.** Run: `npm --prefix source test`. Expected: 8 tests PASS.
- [ ] **Step 6: Añadir `source/datos/crudo/` a `.gitignore` y `"docs"` al `exclude` de `dirploy.config.json`. Comprobar.** Run: `npm run deploy:dry`. Expected: la lista de ficheros a publicar no incluye nada de `docs/`.
- [ ] **Step 7: Commit.** `git add -A source/package.json source/package-lock.json source/datos .gitignore dirploy.config.json && git commit -m "datos: geometría y preparación del script de zona"`

### Task 2: Lectura de señales y farolas

**Files:**
- Modify: `source/src/crossings.ts` (exportar `parseCsv`; sin cambios de comportamiento)
- Create: `source/datos/lib/fuentes.ts`
- Test: `source/datos/test/fuentes.test.ts`

**Interfaces:**
- Consumes: `parseCsv(text: string, separator?: string): string[][]` de `source/src/crossings.ts`, importado como `../../src/crossings.ts`.
- Produces:
  - `type SenalCruda = { utm: Utm; alta: string; vigente: boolean; codigo: string; descripcion: string }`
  - `type FarolaCruda = { utm: Utm; modelo: string; luz: string }`
  - `leerLatin1(bytes: Uint8Array): string`
  - `fecha(ddmmaa: string): string`: de `'02/07/03 00:00'` a `'2003-07-02'`. Si `aa < 50` es `20aa`; si no, `19aa`.
  - `parseSenales(texto: string): SenalCruda[]`. Columnas `Gis_X`, `Gis_Y`, `Fecha de Alta`, `Fecha de Baja`, `Código` y `Descripción`. Es vigente si la baja empieza por `31/12/99`.
  - `parseFarolas(texto: string): FarolaCruda[]`. El nombre de cada columna es lo que va antes de la primera coma de la cabecera (`X_UTM,N,19,11` → `X_UTM`). Columnas `X_UTM`, `Y_UTM`, `tipo_bloqu` y `TIPOL`. La coma decimal se convierte a punto. Las filas con coordenadas no numéricas se descartan.

- [ ] **Step 1: Escribir los tests** con estos fixtures copiados de las fuentes reales (26-12-2026):

  ```ts
  const SENALES = 'Gis_X;Gis_Y;Fecha de Alta;Fecha de Baja;Distrito;Barrio;Calle;N Finca;Tipo de Señalización;Código;Descripción\r\n'
    + '439606.2300000000;4473549.7300000000;07/10/16 00:00;31/12/99 00:00;1 Centro;11 Palacio;AGUAS, CALLE, DE LAS;1;Señales de Código;R-101;Entrada prohibida\r\n'
    + '439559.8700000000;4473613.9500000000;02/07/03 00:00;17/07/13 00:00;1 Centro;11 Palacio;AGUAS, CALLE, DE LAS;10;Señales de Código;S-17;Estacionamiento\r\n';
  const FAROLAS = '\uFEFFtipo_bloqu,C,50;TIPOL,C,254;VIA_CLASE,C,254;VIA_PAR,C,254;VIA_NOMBRE,C,254;CLASE_APP,C,254;NUMERO,N,10,0;COD_NDP,N,10,0;DISTRITO,N,10,0;BARRIO,N,10,0;X_UTM,N,19,11;Y_UTM,N,19,11\r\n'
    + 'LBE002;DESCARGA;CALLE;DE LAS;ERAS;NUMERO;3;20040016;16;4;445648,48120000000;4480670,67020000000\r\n';
  test('latin-1: la ñ y las tildes llegan intactas', () => assert.equal(leerLatin1(Uint8Array.from([0x53,0x65,0xF1,0x61,0x6C,0x20,0x43,0xF3,0x64])), 'Señal Cód'));
  test('fecha con dos dígitos', () => { assert.equal(fecha('02/07/03 00:00'), '2003-07-02'); assert.equal(fecha('04/12/19 00:00'), '2019-12-04'); assert.equal(fecha('15/05/87 00:00'), '1987-05-15'); });
  test('señales: vigente y retirada', () => { const [a, b] = parseSenales(SENALES); assert.deepEqual(a, { utm: [439606.23, 4473549.73], alta: '2016-10-07', vigente: true, codigo: 'R-101', descripcion: 'Entrada prohibida' }); assert.equal(b.vigente, false); });
  test('farolas: coma decimal y cabecera con tipos', () => assert.deepEqual(parseFarolas(FAROLAS), [{ utm: [445648.4812, 4480670.6702], modelo: 'LBE002', luz: 'DESCARGA' }]));
  ```

- [ ] **Step 2: Ejecutar y comprobar que fallan.** Run: `npm --prefix source test`. Expected: FAIL.
- [ ] **Step 3: Exportar `parseCsv` en `crossings.ts` e implementar `fuentes.ts`.**
- [ ] **Step 4: Ejecutar y comprobar que pasan.** Run: `npm --prefix source test && npm --prefix source run build`. Expected: PASS y la web compila.
- [ ] **Step 5: Commit.** `git commit -am "datos: lectura de señales (latin-1) y farolas (coma decimal)"`, añadiendo los ficheros nuevos.

### Task 3: Edificios del Catastro

**Files:**
- Create: `source/datos/lib/catastro.ts`
- Test: `source/datos/test/catastro.test.ts`

**Interfaces:**
- Produces:
  - `type EdificioCrudo = { id: string; anillo: Utm[]; plantas: number }`
  - `edificiosCatastro(xml: string): EdificioCrudo[]`. Recorre cada bloque `<bu-ext2d:BuildingPart gml:id="…">`. Toma el **primer** `gml:posList` dentro de `<gml:exterior>`, que es una lista de pares *este norte*, y `bu-ext2d:numberOfFloorsAboveGround`. Descarta las partes con 0 plantas. Usa expresiones regulares, sin librería XML.
  - `teselas(min: Utm, max: Utm, lado: number): [Utm, Utm][]`: cuadrícula de rectángulos que cubre `[min, max]`.

- [ ] **Step 1: Escribir los tests** con un fixture de dos partes, una de 5 plantas y otra de 0, con la estructura real del WFS:

  ```ts
  const parte = (id: string, plantas: number) => `<bu-ext2d:BuildingPart gml:id="${id}"><bu-ext2d:geometry><gml:Surface><gml:patches><gml:PolygonPatch><gml:exterior><gml:LinearRing><gml:posList srsDimension="2" count="5"> 440280.1 4475580.1 440290.1 4475580.1 440290.1 4475590.1 440280.1 4475590.1 440280.1 4475580.1</gml:posList></gml:LinearRing></gml:exterior><gml:interior><gml:LinearRing><gml:posList srsDimension="2" count="4">1 1 2 2 3 3 1 1</gml:posList></gml:LinearRing></gml:interior></gml:PolygonPatch></gml:patches></gml:Surface></bu-ext2d:geometry><bu-ext2d:numberOfFloorsAboveGround>${plantas}</bu-ext2d:numberOfFloorsAboveGround></bu-ext2d:BuildingPart>`;
  test('parte con plantas: anillo exterior en este-norte', () => { const [e] = edificiosCatastro(parte('ES.SDGC.BU.0358709VK4705G_part1', 5) + parte('X_part2', 0)); assert.equal(e.id, 'ES.SDGC.BU.0358709VK4705G_part1'); assert.equal(e.plantas, 5); assert.equal(e.anillo.length, 5); assert.deepEqual(e.anillo[0], [440280.1, 4475580.1]); });
  test('descarta las partes con 0 plantas', () => assert.equal(edificiosCatastro(parte('X_part2', 0)).length, 0));
  test('teselas cubren la caja', () => assert.equal(teselas([0, 0], [600, 260], 250).length, 6));
  ```

- [ ] **Step 2: Ejecutar y comprobar que fallan.** Run: `npm --prefix source test`. Expected: FAIL.
- [ ] **Step 3: Implementar `catastro.ts`.**
- [ ] **Step 4: Ejecutar y comprobar que pasan.** Run: `npm --prefix source test`. Expected: PASS.
- [ ] **Step 5: Commit.** `git commit -m "datos: edificios y plantas del Catastro"`, añadiendo los ficheros.

### Task 4: Calles, límite y nodos de semáforo de OSM

**Files:**
- Create: `source/datos/lib/osm.ts`
- Test: `source/datos/test/osm.test.ts`

**Interfaces:**
- Consumes: `Punto`, `Calle` y `anillo` de las tareas anteriores.
- Produces:
  - `type Osm = { elements: ({ type: 'node'; id: number; lat: number; lon: number; tags?: Record<string, string> } | { type: 'way'; id: number; nodes: number[]; tags?: Record<string, string> } | { type: 'relation'; id: number; members: { type: string; ref: number; role: string }[]; tags?: Record<string, string> })[] }`
  - `type AlPunto = (lon: number, lat: number) => Punto`
  - `limiteBarrio(osm: Osm, rel: number, a: AlPunto): Punto[]`: anillo con los miembros `outer` de la relación.
  - `callesOsm(osm: Osm, a: AlPunto): Calle[]`:
    - Se conservan los `highway` de tipo primary, secondary, tertiary, unclassified, residential, living_street, pedestrian y service.
    - `ancho` = la etiqueta `width` si es numérica; si no, según el tipo: primary 12, secondary 10, tertiary 8, unclassified 6, residential 6, living_street 5, pedestrian 6 y service 4.
    - `oneway=yes` da `'unico'`. `oneway=-1` da `'unico'` con el eje invertido. Lo demás, `'doble'`.
    - `peatonal` = `highway` es pedestrian o living_street.
    - `id` = `osm:<way id>`.
  - `type NodoSemaforo = { nodo: number; p: Punto; clase: 'coches' | 'peatones'; t: Punto; ancho: number; sentido: 'doble' | 'unico' }`
  - `semaforosOsm(osm: Osm, calles: Calle[], a: AlPunto): NodoSemaforo[]`:
    - `highway=traffic_signals` da `'coches'` y `crossing=traffic_signals` da `'peatones'`. Si un nodo tiene las dos etiquetas, genera dos entradas.
    - El nodo tiene que ser vértice de una calle conservada; si no, se descarta.
    - `t` es la dirección unitaria del segmento que sale de ese vértice en el sentido del eje ya corregido. Si es el último vértice, se usa el segmento que entra.

- [ ] **Step 1: Escribir los tests** con un `Osm` de juguete y `a = (lon, lat) => [lon, -lat]`:
  - Una calle `residential` con `oneway=-1` y nodos (0,0)→(10,0). Debe salir `'unico'`, con el eje invertido `[[10,0],[0,0]]` y `ancho` 6.
  - Una `footway`. Se descarta.
  - Un nodo de vértice con `highway=traffic_signals` y `crossing=traffic_signals`. Da dos `NodoSemaforo` con `t` = `[-1, 0]`.
  - Un nodo con `crossing=traffic_signals` que no pertenece a ninguna calle conservada. Se descarta.
  - Una relación con tres miembros `outer` desordenados. `limiteBarrio` devuelve un anillo cerrado.
- [ ] **Step 2: Ejecutar y comprobar que fallan.** Run: `npm --prefix source test`. Expected: FAIL.
- [ ] **Step 3: Implementar `osm.ts`.**
- [ ] **Step 4: Ejecutar y comprobar que pasan.** Run: `npm --prefix source test`. Expected: PASS.
- [ ] **Step 5: Commit.** `git commit -m "datos: calles, límite y semáforos de OSM"`, añadiendo los ficheros.

### Task 5: Señales y farolas como pegables

**Files:**
- Create: `source/datos/lib/pegables.ts`
- Test: `source/datos/test/pegables.test.ts`

**Interfaces:**
- Consumes: `SenalCruda` y `FarolaCruda` (tarea 2), `Calle` y `Edificio` (tarea 1), y `dentro` y `distanciaASegmento` (tarea 1).
- Produces:
  - `senalesEnPostes(crudas: SenalCruda[], calles: Calle[], a: (u: Utm) => Punto, limite: Punto[]): Senal[]`.
  - `farolasEnColumna(crudas: FarolaCruda[], edificios: Edificio[], a: (u: Utm) => Punto, limite: Punto[]): Farola[]`.

Reglas que el implementador no puede deducir solo:
- **Un poste por coordenada.** Se toman solo las señales vigentes y se agrupan por `Math.round(e*10)` y `Math.round(n*10)`. El id es `senal:<E10>-<N10>`, y las `placas` van en el orden del fichero.
- **Rumbo de la señal: la placa mira al conductor que se acerca y la tiene a su derecha.**
  - Se toma la calle más cercana, en un radio de 25 m. Si no hay ninguna, el rumbo es 0.
  - Para cada sentido de circulación posible (uno si es `'unico'`, el del eje; dos si es `'doble'`), con `t` la dirección del segmento más cercano, la derecha es `r = (−t.z, t.x)`.
  - Se elige el `t` para el que `dot(p − proyección, r) > 0`. En calles de sentido único se usa siempre el `t` del eje.
  - El rumbo es `angulo(−t.x, −t.z)`.
- **Farola de fachada:** si está a menos de 0,8 m del borde de algún edificio, se descarta, porque no tiene poste donde pegar. El id es `farola:<E10>-<N10>` y los duplicados se quitan.
- **Solo dentro del límite.**

- [ ] **Step 1: Escribir los tests**:
  - Dos filas vigentes con las mismas coordenadas (R-101 y R-400e). Dan una sola `Senal` con dos placas y el id `senal:4396062-44735497`. Una tercera fila retirada no aparece.
  - Una calle de sentido único hacia el este, `eje [[-20,0],[20,0]]`, y una señal en `[0, 4]`, a la derecha. Rumbo `−π/2`, comparado con `mismoAngulo`.
  - Una calle de doble sentido con el mismo eje y una señal en `[0, -4]`. Rumbo `π/2`, comparado con `mismoAngulo`.
  - Una señal fuera del límite. No aparece.
  - Una farola a 0,5 m de un edificio. Se descarta. Otra a 3 m. Se conserva.
  - Determinismo: dos llamadas con las mismas entradas dan resultados iguales con `deepEqual`.
- [ ] **Step 2: Ejecutar y comprobar que fallan.** Run: `npm --prefix source test`. Expected: FAIL.
- [ ] **Step 3: Implementar `pegables.ts`.**
- [ ] **Step 4: Ejecutar y comprobar que pasan.** Run: `npm --prefix source test`. Expected: PASS.
- [ ] **Step 5: Commit.** `git commit -m "datos: señales por poste con rumbo y farolas de columna"`, añadiendo los ficheros.

### Task 6: Colocación de semáforos de coches y de peatones

**Files:**
- Modify: `source/datos/lib/pegables.ts`
- Test: `source/datos/test/semaforos.test.ts`

**Interfaces:**
- Consumes: `NodoSemaforo` (tarea 4) y `dentro` (tarea 1).
- Produces: `colocarSemaforos(nodos: NodoSemaforo[], cruces: { id: number; p: Punto }[], limite: Punto[]): Semaforo[]`.

Reglas (posición aproximada, según la spec §4.1 y §6.2):
- **Peatones** (`clase 'peatones'` en `p` con dirección `t`): con `n = (−t.z, t.x)` y `d = ancho/2 + 0,4`, hay dos postes, en `p + n·d` y en `p − n·d`.
  - Cada uno mira al extremo opuesto: el de `+n` tiene `peatones = angulo(−n.x, −n.z)` y el de `−n`, `angulo(n.x, n.z)`.
  - Los dos tienen `pulsador: true`.
- **Coches** (`clase 'coches'`): un poste por cada sentido que llega, `t` y además `−t` si la calle es `'doble'`. Para cada sentido `s`, el poste va en `p − s·1,0 + r·d`, con `r = (−s.z, s.x)`, y su rumbo es `coches = angulo(−s.x, −s.z)`.
- **Fusión:** si un poste de coches cae a menos de 1,5 m de uno de peatones, queda un solo poste, en la posición del de peatones y con los dos rumbos. Dos postes de la misma clase a menos de 1,5 m: se queda el primero.
- **`cruce`:** el id del cruce del Ayuntamiento más cercano en un radio de 40 m; si no hay, `null`.
- **id:** `semaforo:osm<nodo>-<k>`, con `k` el orden de creación para ese nodo. Un poste fusionado se queda con el id del de peatones.
- Al final se conservan solo los postes dentro del límite.

- [ ] **Step 1: Escribir los tests** con el caso de la maqueta: una calle hacia el este de un solo sentido (`t = [1,0]`, `ancho 6`), un nodo de coches y uno de peatones en `[0,0]`, y un cruce `{ id: 1071, p: [2, 2] }`:
  - Sale un poste fusionado en `[0, 3.4]` con `coches = −π/2`, `peatones = π`, `pulsador: true` y `cruce: 1071`. El poste de coches calculado en `[-1, 3.4]` está a 1 m y se fusiona.
  - Sale otro de peatones en `[0, −3.4]` con `peatones = 0` y `coches: null`.
  - Con la calle de doble sentido, el poste de coches del sentido contrario se calcula en `[1, −3.4]`, se fusiona con el de `[0, −3.4]` y este queda con `peatones = 0` y `coches = π/2`. En total hay 2 postes.
  - Todos los rumbos se comparan con `mismoAngulo`.
  - Un nodo con el cruce más cercano a 50 m da `cruce: null`.
  - Un poste que cae fuera del límite no aparece.
- [ ] **Step 2: Ejecutar y comprobar que fallan.** Run: `npm --prefix source test`. Expected: FAIL.
- [ ] **Step 3: Implementar `colocarSemaforos`.**
- [ ] **Step 4: Ejecutar y comprobar que pasan.** Run: `npm --prefix source test`. Expected: PASS.
- [ ] **Step 5: Commit.** `git commit -m "datos: semáforos de coches y de peatones con pulsador"`, añadiendo los ficheros.

### Task 7: Descarga de las fuentes en crudo

**Files:**
- Create: `source/datos/descargar.ts`

**Interfaces:**
- Consumes: `teselas` (tarea 3), `limiteBarrio` (tarea 4), `lonLatAUtm` (tarea 1) y `DATA_URL` de `source/src/crossings.ts`.
- Produces, en `source/datos/crudo/`: `osm.json`, `senales.csv` (bytes tal cual), `farolas.csv`, `cruces.csv`, `catastro/<e0>_<n0>.xml` y `descarga.json` (`{ "fecha": "AAAA-MM-DD" }`).

Valores fijados (comprobados el 26-12-2026):
- **Overpass** (`https://overpass-api.de/api/interpreter`, `User-Agent: estrato-datos/1.0`):
  ```
  [out:json][timeout:180][bbox:40.4193,-3.7170,40.4313,-3.6998];
  ( rel(8815803); way["highway"]; node["highway"="traffic_signals"]; node["crossing"="traffic_signals"]; );
  (._;>;);
  out body qt;
  ```
- **Señales:** `https://datos.madrid.es/dataset/300273-0-senales-verticales/resource/300273-1-senales-verticales-csv/download/senalizacion-vertical-10-07-2026.csv`. Es semestral y el nombre del fichero lleva la fecha: si responde 404, el error debe decir que se actualice la URL desde la ficha del portal. **No enviar cabecera `Range`**: el portal la rechaza con «Access Denied».
- **Farolas:** `https://datos.madrid.es/dataset/300573-0-unidades-luminosas-farolas/resource/300573-0-unidades-luminosas-farolas-csv/download/300573-0-unidades-luminosas-farolas-csv.csv`
- **Catastro:** `http://ovc.catastro.meh.es/INSPIRE/wfsBU.aspx?service=wfs&version=2&request=getfeature&TYPENAMES=BU:BUILDINGPART&SRSNAME=EPSG::25830&BBOX=<e0>,<n0>,<e1>,<n1>`
  - Las teselas son de 250 m y cubren la caja del límite más 60 m.
  - Se espera 1 s entre peticiones.
  - Si una tesela ya está descargada, se salta.
  - Una respuesta con `ExceptionReport` es un error.

- [ ] **Step 1: Implementar `descargar.ts`.** Se descarga OSM primero, porque el límite fija las teselas del Catastro. Para tener el límite en UTM se llama a `limiteBarrio(osm, 8815803, lonLatAUtm)`. Al final se imprime el tamaño de cada fichero.
- [ ] **Step 2: Ejecutarlo.** Run: `npm --prefix source run datos:descargar`. Expected: los ficheros existen en `crudo/`. `osm.json` contiene la relación 8815803. `senales.csv` empieza por `Gis_X;Gis_Y;Fecha de Alta`. Hay al menos 30 teselas del Catastro. **Si el CSV de señales no trae `Gis_X` y `Gis_Y`, parar y avisar al usuario** (spec §4.2: no se inventan objetos).
- [ ] **Step 3: Ejecutarlo otra vez.** Expected: el Catastro no vuelve a descargarse, porque hay caché.
- [ ] **Step 4: Commit.** `git add source/datos/descargar.ts && git commit -m "datos: descarga de fuentes en crudo"`

### Task 8: Montar, validar y escribir la zona

**Files:**
- Create: `source/datos/lib/zona.ts`, `source/datos/zona.ts`, `assets/zonas/malasana.json`
- Modify: `README.md` (sección «Datos y código»)
- Test: `source/datos/test/zona.test.ts`

**Interfaces:**
- Consumes: todo lo anterior.
- Produces:
  - `montarZona(e: { osm: Osm; catastro: string[]; senales: SenalCruda[]; farolas: FarolaCruda[]; cruces: Crossing[]; descargado: string }): Zona`. Usa `id 'malasana'`, `nombre 'Malasaña'` y la relación 8815803.
    - Los edificios se deduplican por id. Se conservan los que tienen algún vértice dentro de la caja del límite más 60 m, con la planta simplificada a 0,15 m.
    - Las calles que tienen algún vértice en esa misma caja se conservan, con el eje simplificado a 0,5 m.
    - Los arrays van ordenados por `id`.
    - `fuentes` lleva las tres atribuciones de Global Constraints, con `descargado`.
  - `validarZona(z: Zona): string[]`: devuelve los problemas encontrados. Detecta ids repetidos, pegables fuera del límite, números no finitos, algún `tipo` de pegable sin ningún objeto y edificios con menos de 3 vértices.
  - `vistaPrevia(z: Zona): string`: SVG de 1200 px de ancho. Lleva los edificios en gris, las calles como líneas, el límite discontinuo y los pegables como puntos: señales en rojo, farolas en amarillo y semáforos en verde.
  - CLI `zona.ts`:
    - Lee `crudo/` y escribe `../assets/zonas/malasana.json` (JSON sin espacios) y `crudo/malasana.svg`.
    - Imprime los recuentos por tipo y el tamaño.
    - Sale con código 1 si `validarZona` devuelve problemas o si el JSON ocupa más de 1,5 MB.

- [ ] **Step 1: Escribir los tests de `zona.test.ts`** con un `montarZona` sobre entradas mínimas: un límite cuadrado de 100 m, dos edificios (uno dentro y otro a 200 m), una calle, dos señales en el mismo poste y una farola fuera.
  - Solo queda el edificio de dentro.
  - Hay un pegable de tipo señal con dos placas.
  - La farola de fuera no aparece.
  - `validarZona` devuelve `[]` salvo por el aviso de los tipos vacíos, que se comprueba aparte.
  - Dos ejecuciones dan el mismo `JSON.stringify`.
  - `validarZona` detecta un id repetido que se añade a mano.
- [ ] **Step 2: Ejecutar y comprobar que fallan.** Run: `npm --prefix source test`. Expected: FAIL.
- [ ] **Step 3: Implementar `lib/zona.ts` y el CLI `zona.ts`.**
- [ ] **Step 4: Ejecutar los tests.** Run: `npm --prefix source test`. Expected: todos PASS.
- [ ] **Step 5: Generar la zona real.** Run: `npm --prefix source run datos:zona`. Expected: salida 0, `malasana.json` de 1,5 MB o menos y recuentos mayores que 0 para edificios, calles, señales, farolas y semáforos.
- [ ] **Step 6: Comprobar el determinismo.** Run: `sha256sum assets/zonas/malasana.json && npm --prefix source run datos:zona && sha256sum assets/zonas/malasana.json`. Expected: el mismo hash.
- [ ] **Step 7: Revisar la vista previa.** Convertir el SVG a PNG con `convert` y enviárselo al usuario con `SendUserFile`. Se comprueba a ojo que la trama de calles es la de Malasaña (Fuencarral al este, Gran Vía al sur, San Bernardo cruzando) y que hay semáforos en los cruces grandes.
- [ ] **Step 8: Actualizar el README.**
  - El fichero de zona va en el repo, con sus fuentes y licencias: ODbL para lo derivado de OSM, CC BY 4.0 para el Ayuntamiento y el Catastro.
  - Cómo regenerarlo: `npm --prefix source run datos:descargar && npm --prefix source run datos:zona`.
  - Los datos en crudo no se suben.
- [ ] **Step 9: Commit.** `git add source/datos assets/zonas README.md && git commit -m "datos: zona de Malasaña generada y validada"`
