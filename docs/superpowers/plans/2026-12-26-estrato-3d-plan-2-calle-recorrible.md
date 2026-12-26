# Estrato 3D · Plan 2: Malasaña en 3D, recorrible

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Abrir `index.html#/3d` muestra Malasaña en 3D desde el aire, y `#/3d/<cruce>` baja a la acera de ese cruce. Allí se puede andar y mirar entre edificios, calles, cebras, señales, farolas y semáforos, con la estética de viñeta en blanco y tinta (tema azul o negro). El mapa 2D actual no cambia.

**Architecture:**
- La lógica va en módulos puros de TypeScript en `source/src/calle/`, con tests de `node:test`. Construyen el grafo de Three.js (geometrías, materiales, trozos) sin WebGL, de modo que se prueban en Node.
- Solo `escena.ts`, `controles.ts` y `VistaCalle.tsx` tocan el navegador (renderer, postproceso de contornos, eventos).
- Three.js 0.188.0 se carga desde esm.sh con el import map y con hash de integridad para cada módulo, como React.
- `App.tsx` solo añade el cambio de ruta: con `#/3d…` monta `VistaCalle` y, si no, sigue la web de siempre.

**Tech Stack:**
- Ya en el proyecto: React 19, esbuild y `node:test` con `--experimental-strip-types`.
- Three.js 0.188.0: en el import map desde esm.sh y en `devDependencies` solo para los tests en Node. No hay paso de `tsc`, así que no hace falta `@types/three`.
- Chrome headless con SwiftShader para las capturas.

**Spec:** `docs/superpowers/specs/2026-12-24-estrato-calle-3d-design.md` (§4.1.6 estética y temas, §4.2 rendimiento y honestidad, §6.1 experiencia, §6.2 semáforos, §6.3 objetos, §6.5 código, §8)

**Hoja de ruta revisada (5 planes):**
1. Datos de Malasaña: hecho.
2. **Malasaña en 3D, recorrible** (este plan). Se entra solo por enlace (`#/3d`) y la web actual sigue igual.
3. Pegar en 3D (pegatinas guardadas en el navegador), fichas de objeto y el mapa 2D redibujado con «en 3D» y «Próximamente». **Este plan sustituye a la web actual.**
4. Supabase: pegatinas públicas, denuncias con correo y votos.
5. Datos curiosos, foto, textos legales y publicación de la versión con pegatinas públicas.

## Global Constraints

**Versiones y módulos**
- `three` **0.188.0** exacto, en el import map (esm.sh, `?target=es2022`) y en `devDependencies`.
- Cada URL de esm.sh que se descarga lleva su `integrity` SHA-384. El hash `sha256` del import map en la CSP se recalcula.
- La web no debe incluir `proj4`. Las funciones planas que usa la web salen de `source/datos/lib/plano.ts`, sin proyección.
- Los módulos puros son `.ts`, importan con extensión `.ts` explícita y usan `import type` para los tipos. Los componentes son `.tsx`. Los tests de la web van en `source/src/test/*.test.ts`.

**Coordenadas y medidas**
- Las coordenadas del fichero de zona pasan tal cual al mundo: x → x y z → z, con y hacia arriba y 1 unidad = 1 m.
- Un objeto con rumbo r tiene `rotation.y = r` y mira hacia (sin r, cos r).
- Las plantas de los edificios vienen cerradas: el último vértice repite el primero.
- Altura de los ojos: **1,65 m**.

**Estética y temas** (spec §4.1.6 y maqueta v2 aprobada)
- Paleta común a los dos temas: papel/fondo `#fcfcfa`, suelo (acera) `#fbfbf8`, edificios y postes `#ffffff`.
- Tema **azul** (por defecto): tinta `#1f3fae`, sombra `#dfe6f6`, calzada `#e9edf6`, calle peatonal `#f2f4fa`.
- Tema **negro**: tinta `#161616`, sombra `#e2e2de`, calzada `#ececea`, calle peatonal `#f3f3f1`.
- Luces: `AmbientLight(sombra, π)` y `DirectionalLight('#ffffff', 0,55·π)`. Sombreado toon de 2 tonos.
- Contornos por postproceso a partir de profundidad y normales (shader en la tarea 5).
- Trazos de fachada con `LineMaterial` de `linewidth: 0.045` en `worldUnits`.
- La tinta del tema se elige en `VistaCalle` y se guarda en `localStorage` con la clave `estrato.v2:<ruta>:tinta`. El parámetro `?tinta=negro|azul` de la URL manda sobre lo guardado y no se guarda.

**Rendimiento** (spec §4.2; recuentos medidos en el fichero real: 206.728 triángulos de edificios, 47 trozos de 200 m con edificios y como mucho 151 objetos por trozo)
- Todo se agrupa en trozos de **200 m**: edificios, calzada, calles peatonales, cebras, objetos y trazos.
- Se dibuja bajo demanda: solo cuando algo cambia (cámara, luces, tamaño o tema).
- **A pie de calle:**
  - Los objetos y los trazos solo se ven si el cuadrado de su trozo está a ≤ 150 m de la cámara.
  - Los trazos de un trozo se crean la primera vez que se ve.
  - Niebla de 150 a 450 m. Cámara con `near` 0,2 y `far` 600.
- **En la vista aérea:** sin objetos, sin trazos y sin niebla. Cámara con `near` 5 y `far` 6.000.
- Presupuesto, comprobado por un test sobre el fichero real. Cuenta como un dibujo cada malla, multiplicada por sus grupos de material.
  - ≤ 300 dibujos sin contar los trazos.
  - ≤ 300.000 triángulos de edificios.
  - ≤ 60.000 triángulos por trozo de objetos.
  - ≤ 60.000 segmentos por trozo de trazos.
- `pixelRatio = min(devicePixelRatio, 2)`.

**Ruta y publicación**
- Rutas: `#/3d` abre la vista aérea y `#/3d/<id de cruce>` baja a ese cruce. Cualquier otra deja la web actual tal cual.
- No se toca la interfaz 2D más allá del cambio de ruta.
- Se trabaja en la rama `estrato-3d`, con un commit por tarea.

## Review Focus

- **Import map, integridad y CSP**: si un hash o el hash de la CSP no cuadran, la página sale en blanco sin explicar nada. Test en la tarea 2 y registro de la consola en cada captura de las tareas 6 y 7.
- **Dos copias de Three.js** (las addons cargando otro núcleo): falla `instanceof` sin avisar y los materiales de líneas se rompen. Test en la tarea 2.
- **Punto de partida en un sitio imposible**: para algún cruce, la cámara podría bajar dentro de un edificio o en mitad de la calzada. Test sobre todos los cruces reales en la tarea 7.
- **Atravesar paredes o salir de la zona**: pasa sobre todo andando en diagonal contra una esquina o tocando una fachada con el suelo detrás. Tests en la tarea 7.
- **Cambiar de tema y que quede tinta del tema anterior** en algún material, en los contornos o en los trazos. Test en la tarea 5.

---

### Task 1: Datos para la calle: cruces, señales de pared y calles recortadas

**Files:**
- Create: `source/datos/lib/plano.ts`. Mueve aquí, sin cambios, `r1`, `dentro`, `caja`, `distanciaASegmento`, `simplificar`, `angulo` y `mismoAngulo`, y `geo.ts` los reexporta.
- Modify: `source/datos/lib/tipos.ts`, `source/datos/lib/pegables.ts`, `source/datos/lib/zona.ts`
- Test: `source/datos/test/plano.test.ts`, `source/datos/test/pegables.test.ts`, `source/datos/test/zona.test.ts`
- Regenerate: `assets/zonas/malasana.json`

**Interfaces:**
- Produces:
  - `export type Cruce = { id: number; nombre: string; p: Punto }`.
  - `Zona` gana `cruces: Cruce[]`: los cruces del Ayuntamiento que caen dentro del límite. El nombre es la columna 2 de `Crossing`, la lista se ordena por id y el fichero sigue en `version: 1`.
  - `Senal` gana `soporte: 'poste' | 'pared'`.
    - **Hoy:** 176 de los 1.268 postes de señal caen a menos de 0,3 m de una fachada o dentro de un edificio.
    - **Regla:** una señal es de pared si cumple ese mismo criterio que ya usa `farolasEnColumna`.
    - **Posición:** su `p` pasa al punto más cercano de la pared más cercana, desplazado 0,05 m hacia fuera.
    - **Rumbo:** la normal exterior de esa pared.
    - **Id:** sigue saliendo de la coordenada original.
  - `senalesEnPostes(crudas, calles, a, limite, edificios: Edificio[])`: el parámetro nuevo va al final, y las llamadas de los tests existentes pasan `[]`.
  - `recortarPolilinea(linea: Punto[], caja: [Punto, Punto]): Punto[][]` en `plano.ts`: los trozos de la línea que quedan dentro de la caja, cortando por los bordes.
  - Recorte de calles en `montarZona`:
    - Las calles del fichero se recortan a `caja(limite, 90)` justo al escribirlas. Hoy hay ejes hasta a 1.636 m del origen.
    - El primer trozo conserva el id; los siguientes se llaman `<id>#2`, `<id>#3`, etc.
    - Los semáforos y los rumbos de las señales siguen usando las calles sin recortar.
  - `validarZona` además informa de `Cruce repetido: <id>` y `Cruce fuera del límite: <id>`.

- [ ] **Step 1: Mover las funciones a `plano.ts`, reexportarlas desde `geo.ts` y comprobar que no se rompe nada.** Run: `npm --prefix source test`. Expected: 47/47 PASS.
- [ ] **Step 2: Escribir los tests.**
  - `plano.test.ts`, con la caja [[−50, −50], [50, 50]]:
    - `recortarPolilinea([[−100, 0], [100, 0]], caja)` → `[[[−50, 0], [50, 0]]]`.
    - Una U que sale y vuelve a entrar, `[[−40, 0], [−40, 80], [40, 80], [40, 0]]`, da 2 trozos: `[[−40, 0], [−40, 50]]` y `[[40, 50], [40, 0]]`.
    - Una línea entera fuera da `[]`.
  - `pegables.test.ts`, con el `EDIFICIO` (0..10 × 0..10) y la función `igual` que ya hay:
    - Una señal en [5, −0.1] es de pared, con `p` [5, −0.05] y rumbo `angulo(0, −1)`.
    - Una señal en [5, 0.2] (dentro) también es de pared, con `p` [5, −0.05].
    - Una señal en [5, −2] es de poste, con `p` [5, −2].
  - `zona.test.ts`:
    - Con cruces de entrada `[[1, 1, 'DENTRO - PRUEBA', LON, LAT], [2, 1, 'FUERA', LON + 0.01, LAT]]`, siendo LON y LAT un punto dentro del límite del fixture, sale `z.cruces.map(c => c.id)` igual a `[1]` con nombre `'DENTRO - PRUEBA'`.
    - Ningún vértice de `z.calles` queda fuera de `caja(z.limite, 90)`. Si ninguna calle del fixture sale más de 90 m del límite, se alarga una para que el test falle antes de implementar.
    - `validarZona` con un cruce duplicado a mano da un problema que contiene `'Cruce repetido'`.
- [ ] **Step 3: Ejecutar y comprobar que fallan.** Run: `npm --prefix source test`. Expected: FAIL en los tests nuevos y PASS en los demás.
- [ ] **Step 4: Implementar.**
- [ ] **Step 5: Ejecutar y comprobar que pasan.** Run: `npm --prefix source test`. Expected: PASS.
- [ ] **Step 6: Regenerar la zona.** Run: `npm --prefix source run datos:zona`. Expected:
  - Salida 0 y dentro del presupuesto de 3 MB y 1 MB gzip.
  - Anotar el número de cruces (más de 0), si el 1071 está entre ellos y cuántas señales son de pared (unas 176).
- [ ] **Step 7: Commit.** `datos: cruces de la zona, señales de pared y calles recortadas`

### Task 2: Three.js desde esm.sh con integridad

**Files:**
- Create: `source/herramientas/mapa-importaciones.mjs`
- Modify: `index.html` (lo reescribe el script), `source/build.mjs`, `source/package.json`
- Test: `source/src/test/indice.test.ts`

**Interfaces:**
- Produces:
  - El script `node herramientas/mapa-importaciones.mjs` (se ejecuta desde `source/`). Tiene dentro la tabla `IMPORTACIONES`, con el especificador y su URL:
    - Las tres entradas actuales de React, tal cual.
    - `three` → `https://esm.sh/three@0.188.0?target=es2022`.
    - `three/addons/lines/LineSegments2.js`, `three/addons/lines/LineSegmentsGeometry.js`, `three/addons/lines/LineMaterial.js` y `three/addons/utils/BufferGeometryUtils.js` → `https://esm.sh/three@0.188.0/examples/jsm/<ruta>?target=es2022`.
  - Qué hace el script:
    1. Descarga cada URL y sigue sus importaciones: las absolutas (`"/three@…"`) y las relativas (`"../../../three.mjs"`, `"./build/three.core.mjs"`), resolviéndolas contra la URL del módulo. Para los especificadores sueltos (como el de `scheduler` en React) usa el propio import map.
    2. Calcula el SHA-384 en base64 de cada respuesta.
    3. Reescribe el bloque `<script type="importmap">` de `index.html` con `imports` e `integrity` en orden estable.
    4. Recalcula el `'sha256-…'` de la CSP sobre el texto exacto del bloque.
    5. Si la ejecución no cambia nada, imprime `sin cambios`.
  - Hoy esm.sh sirve las addons importando `/three@0.188.0/es2022/three.mjs`, el mismo módulo que reexporta la entrada `three`. Así hay una sola copia.
  - `build.mjs`: `external: ['react', 'react-dom/client', 'three', 'three/addons/*']`.
  - `package.json`:
    - `"three": "0.188.0"` en `devDependencies`.
    - El script `test` pasa a `node --test --experimental-strip-types "datos/test/*.test.ts" "src/test/*.test.ts"`.

- [ ] **Step 1: Escribir `indice.test.ts`.** Lee `../../index.html` y comprueba:
  - El `sha256` de la CSP coincide con el SHA-256 en base64 del texto del bloque del import map.
  - Todas las URL de `imports` tienen entrada en `integrity`.
  - Todas las claves de `integrity` empiezan por `https://esm.sh/`.
  - Existen las claves `three` y `three/addons/lines/LineMaterial.js`.
  - Exactamente una clave de `integrity` termina en `/three@0.188.0/es2022/three.mjs` y ninguna menciona otra versión de `three@`.
- [ ] **Step 2: Ejecutar y comprobar que falla** solo por lo de `three`. Run: `npm --prefix source test`. Expected: FAIL en las claves de three. El hash actual de la CSP debe pasar: si no pasa, el test está mal.
- [ ] **Step 3: Instalar `three`, escribir el script y ejecutarlo.** Run: `npm --prefix source install -D --save-exact three@0.188.0 && (cd source && node herramientas/mapa-importaciones.mjs)`. Expected: `index.html` cambia y el script lista las URL descargadas, entre ellas `three.core.mjs`.
- [ ] **Step 4: Ejecutar el script otra vez.** Expected: `sin cambios`.
- [ ] **Step 5: Comprobar que todo pasa.** Run: `npm --prefix source test && npm --prefix source run build`. Expected: PASS y la compilación funciona.
- [ ] **Step 6: Commit.** `web: Three.js 0.188.0 en el import map con integridad`

### Task 3: Geometría de la ciudad

**Files:**
- Create: `source/src/calle/geometria.ts`
- Test: `source/src/test/geometria.test.ts`

**Interfaces:**
- Consumes: `Edificio`, `Calle`, `Pegable` y `Punto` de `source/datos/lib/tipos.ts`, y `caja` de `plano.ts`.
- Produces (todas las geometrías en metros, con `position` y `normal`):
  - `claveTrozo(p: Punto, lado: number): string`, que devuelve `` `${Math.floor(x/lado)},${Math.floor(z/lado)}` ``.
  - `agrupar<T>(items: T[], punto: (t: T) => Punto, lado: number): Map<string, T[]>`. Un edificio o una calle caen en el trozo de su primer vértice; un objeto, en el de su `p`.
  - `geometriaEdificios(edificios: Edificio[]): THREE.BufferGeometry`:
    - Paredes de 0 a `altura` con normal hacia fuera, y tejado plano triangulado con `THREE.ShapeUtils.triangulateShape`.
    - Todas las caras miran hacia fuera, sea cual sea el sentido de giro de la planta.
  - `geometriaCalles(calles: Calle[]): THREE.BufferGeometry`:
    - Por cada tramo, un rectángulo de `ancho`; en cada vértice, un polígono de 12 lados de radio `ancho/2`.
    - Está en y = 0 con normal +y. El gráfico la llama por separado para las calles peatonales y para el resto.
  - `geometriaCebras(pegables: Pegable[]): THREE.BufferGeometry`:
    - Hay cebra donde existen los dos postes `semaforo:osm<n>-p1` y `-p2` de un mismo nodo.
    - Con `u` la unidad de p1 a p2 y `L` la distancia, las franjas son rectángulos de 0,5 m (a lo largo de `u`) × 2,6 m (perpendicular), centrados en p1 + u·k para k = 0,6, 1,6, … ≤ L − 0,6.
    - Van en y = 0 con normal +y.
  - `geometriaSuelo(limite: Punto[]): THREE.BufferGeometry`: rectángulo de `caja(limite, 90)` en y = 0 con normal +y.

- [ ] **Step 1: Escribir `geometria.test.ts`**:
  - `claveTrozo([250, -10], 200)` → `'1,-1'`.
  - Un edificio de planta cuadrada 10 × 10 y 12,8 m de alto:
    - Para cada triángulo, el producto vectorial de sus aristas apunta como la normal del vértice.
    - La pared con x mínima tiene normal (−1, 0, 0).
    - El tejado tiene normal (0, 1, 0) y todos sus vértices en y = 12,8.
    - Debe cumplirse igual con la planta en orden horario y en antihorario.
  - `geometriaCalles` de una calle de 2 tramos (3 vértices) y 6 m de ancho: el número de triángulos es 2·2 + 3·12 = 40 y todos los vértices están en y = 0.
  - `geometriaCebras` con p1 = [0, 3.4] y p2 = [0, −3.4] (L = 6,8): da 6 franjas, es decir, 12 triángulos. Sin pareja p2, no da franjas.
  - `geometriaSuelo` de un límite de 0..100 × 0..100 cubre de −90 a 190 en x.
- [ ] **Step 2: Ejecutar y comprobar que fallan.** Run: `npm --prefix source test`. Expected: FAIL.
- [ ] **Step 3: Implementar `geometria.ts`.**
- [ ] **Step 4: Ejecutar y comprobar que pasan.** Run: `npm --prefix source test`. Expected: PASS.
- [ ] **Step 5: Commit.** `calle: geometría de edificios, calles, cebras y suelo`

### Task 4: Objetos pegables: señales, farolas y semáforos

**Files:**
- Create: `source/src/calle/caras.ts`, `source/src/calle/objetos.ts`
- Test: `source/src/test/caras.test.ts`, `source/src/test/objetos.test.ts`

**Interfaces:**
- Produces (`caras.ts`):
  - `type Diseno = { forma: 'circulo' | 'triangulo' | 'trianguloInv' | 'octogono' | 'rect'; ancho: number; alto: number; fondo: string; borde: string | null; simbolo: 'ninguno' | 'barra' | 'aspa' | 'diagonal' | 'flecha' | 'peaton' | 'texto'; texto: string; colorSimbolo: string }`.
  - `disenoCara(codigo: string, descripcion: string): Diseno`. Colores: rojo `#d42a2f`, azul `#2a63c4`, blanco `#ffffff`, verde `#2a8a4a` y tinta `#16161a`. Se aplica la primera regla que encaje:

    | código | forma (ancho × alto en m) | fondo | borde | símbolo |
    |---|---|---|---|---|
    | `R-1` | trianguloInv 0,7 × 0,6 | blanco | rojo | ninguno |
    | `R-2` | octogono 0,6 | rojo | blanco | texto «STOP» blanco |
    | `R-101` | circulo 0,6 | rojo | blanco | barra blanca |
    | empieza por `R-307` | circulo 0,6 | azul | rojo | aspa roja |
    | empieza por `R-308` | circulo 0,6 | azul | rojo | diagonal roja |
    | empieza por `R-4` | circulo 0,6 | azul | blanco | flecha blanca |
    | empieza por `R-5` | circulo 0,6 | blanco | tinta | diagonal tinta |
    | resto de `R-` | circulo 0,6 | blanco | rojo | ninguno |
    | empieza por `P-` | triangulo 0,7 × 0,6 | blanco | rojo | ninguno |
    | empieza por `S-13` | rect 0,6 × 0,6 | azul | blanco | peaton |
    | empieza por `S-` | rect 0,6 × 0,6 | azul | blanco | ninguno |
    | empieza por `CYD` o `Motos` | rect 0,6 × 0,4 | azul | blanco | texto blanco «C/D» o «MOTOS» |
    | empieza por `CLimpia` | rect 0,5 × 0,35 | verde | blanco | ninguno |
    | código vacío (cartel de orientación) | rect 1,0 × 0,3 | blanco | tinta | ninguno |
    | resto (cajetines y otros) | rect 0,6 × 0,2 | blanco | tinta | ninguno |

  - `type Atlas = { textura: THREE.Texture | null; mascaraLuces: THREE.Texture | null; celda(d: Diseno): [u0: number, v0: number, u1: number, v1: number] }`.
  - `distribuirAtlas(disenos: Diseno[]): Map<string, number>`. Asigna celdas en una rejilla de 8 × 8, en orden de primera aparición y con clave `JSON.stringify(d)`. A partir del diseño 64, todos van a la celda 63.
  - `crearAtlas(disenos: Diseno[]): Atlas`. Solo funciona en el navegador:
    - Dibuja cada diseño en un lienzo de 1024 × 1024 (celdas de 128 px). La textura usa `SRGBColorSpace` y genera mipmaps.
    - También crea `mascaraLuces`: una textura de 3 celdas en horizontal (0 = lleno, 1 = muñeco parado, 2 = muñeco andando). Los muñecos son los de `walker()` de la maqueta v2, en blanco sobre transparente.
- Produces (`objetos.ts`):
  - `type Tramo = { desde: number; hasta: number; id: string; parte: string }`: un rango de triángulos [desde, hasta) dentro de una geometría.
  - `type TrozoObjetos = { cuerpo: THREE.BufferGeometry; caras: THREE.BufferGeometry; luces: THREE.BufferGeometry; tramosCuerpo: Tramo[]; tramosCaras: Tramo[] }`:
    - `cuerpo` lleva dos grupos de material: 0 = blanco (postes, placas por detrás, brazo, pulsador, farol) y 1 = tinta (carcasas, viseras, remate de la farola).
    - `caras` lleva UV que apuntan al atlas.
    - `luces` lleva UV de la máscara y el atributo `canal` (Float32, un valor por vértice): 0 rojo de coches, 1 ámbar, 2 verde, 3 muñeco rojo y 4 muñeco verde.
  - `disponerPlacas(s: Senal): { y: number; diseno: Diseno }[]`. El borde superior de la primera placa queda a 2,45 m y cada placa va 0,05 m por debajo de la anterior. `y` es el centro de la placa. Si `soporte` es `poste`, el poste mide el borde superior de la primera placa más 0,05 m.
  - `construirObjetos(pegables: Pegable[], atlas: Atlas): TrozoObjetos`. Medidas fijas, que son las de la maqueta v2:
    - **Señal:** poste de radio 0,038 (solo si `soporte` es `poste`). Cada placa tiene 0,03 de grosor, con su centro 0,035 hacia el rumbo desde `p`. Su cara va 0,052 hacia el rumbo.
    - **Farola:** base de r 0,15 × 0,55 m, columna de r 0,07 de 0,55 a 3,7 m, farol (caja de 0,3 × 0,45 × 0,3) a 3,95 m y remate (cono de 4 lados, r 0,3, alto 0,28) a 4,31 m.
    - **Semáforo:** poste de r 0,055 × 3,45 m.
      - Si `coches` no es null: carcasa de 0,3 × 0,92 × 0,24 a 2,95 m, desplazada 0,17 hacia `coches`. Lleva un brazo hasta el poste y tres lentes de r 0,095 a +0,28, 0 y −0,28 m de su centro, con sus viseras.
      - Si `peatones` no es null: carcasa de 0,3 × 0,62 × 0,2 a 2,15 m, desplazada 0,14 hacia `peatones`, con dos muñecos de 0,22 m a ±0,14.
      - Si `pulsador`: caja de 0,13 × 0,22 × 0,1 a 1,1 m, desplazada 0,1 hacia `peatones`.
    - Cilindros de 12 segmentos, sin tapa inferior.
  - Partes en los tramos:
    - Señal: `poste` y `placa:<i>` (por detrás y en la cara).
    - Farola: `columna` y `base`.
    - Semáforo: `poste`, `coches` (solo la carcasa), `peatones` (solo la carcasa) y `pulsador`.
    - Farol, remate, brazo, viseras, lentes y muñecos no tienen tramo: no se puede pegar en ellos.

- [ ] **Step 1: Escribir `caras.test.ts`.** Comprueba los códigos reales más frecuentes de la zona:
  - `R-101` → circulo rojo con barra.
  - `R-1` → trianguloInv.
  - `R-308f` → diagonal.
  - `R-307a` → aspa.
  - `R-400c` → flecha.
  - `S-13Old` → peaton.
  - `S-17_MinusD_1` → rect azul.
  - `CYD360CAJ` → texto «C/D».
  - `Caj` → rect 0,6 × 0,2.
  - `''` → rect 1,0 × 0,3.
  - `XYZ` → regla del resto.
  - `distribuirAtlas` con 70 diseños distintos: el 64.º y siguientes van a la celda 63, y dos diseños iguales comparten celda.
- [ ] **Step 2: Escribir `objetos.test.ts`.** Usa un atlas falso con texturas `null` y celda fija:
  - `disponerPlacas` de una señal con R-101 y Caj: centros en 2,15 y 1,70 (con tolerancia 1e-9).
  - En `construirObjetos` con una señal de poste de 2 placas, una farola y un semáforo `{coches: −π/2, peatones: π, pulsador: true}`:
    - Las partes de `tramosCuerpo` incluyen `poste`, `placa:0`, `placa:1`, `columna`, `base`, `coches`, `peatones` y `pulsador`, cada una con su id.
    - Los tramos no se solapan y caben en la geometría.
    - La caja envolvente de los triángulos del tramo `coches` tiene su centro en p + (sin(−π/2), cos(−π/2))·0,17, a 2,95 m (con tolerancia 0,01).
    - `luces` tiene vértices con los canales 0 a 4.
  - Una señal de pared no tiene tramo `poste`, pero sí `placa:0`.
  - El mismo semáforo con `pulsador: false` no tiene tramo `pulsador`. Con `coches: null`, ni tramo `coches` ni canales 0 a 2.
  - Un objeto no pasa de 1.500 triángulos.
- [ ] **Step 3: Ejecutar y comprobar que fallan.** Run: `npm --prefix source test`. Expected: FAIL.
- [ ] **Step 4: Implementar `caras.ts` y `objetos.ts`.** Las piezas se transforman con `applyMatrix4` y se unen con `mergeGeometries` de `three/addons/utils/BufferGeometryUtils.js`. Los tramos se cuentan mientras se unen.
- [ ] **Step 5: Ejecutar y comprobar que pasan.** Run: `npm --prefix source test`. Expected: PASS.
- [ ] **Step 6: Commit.** `calle: señales, farolas y semáforos con partes pegables`

### Task 5: Estilo de viñeta, temas, trazos y luces

**Files:**
- Create: `source/src/calle/temas.ts`, `source/src/calle/estilo.ts`, `source/src/calle/trazos.ts`, `source/src/calle/luces.ts`
- Test: `source/src/test/temas.test.ts`, `source/src/test/trazos.test.ts`, `source/src/test/luces.test.ts`

**Interfaces:**
- Produces (`temas.ts`):
  - `type NombreTema = 'azul' | 'negro'`.
  - `type Tema = { tinta: string; sombra: string; calzada: string; peatonal: string }`.
  - `TEMAS: Record<NombreTema, Tema>` con los valores de Global Constraints, y `PAPEL`, `SUELO` y `BLANCO`.
  - `temaInicial(busqueda: string, guardado: string | null): NombreTema`. El parámetro `tinta` de la URL manda; después, lo guardado; si nada es válido, `'azul'`.
- Produces (`estilo.ts`):
  - `type Materiales`:
    - `edificio`, `blanco`, `calzada`, `peatonal`, `suelo` y `cebra`: toon con un `gradientMap` de 2 tonos (`NearestFilter`).
    - `tinta`: `MeshBasicMaterial`.
    - `caras`: `MeshBasicMaterial` con el mapa del atlas.
    - `luces`: `ShaderMaterial` con `uniform vec3 colores[5]` y la máscara. Por cada vértice pinta `mix(#0e0e10, colores[canal], mascara)`, sin niebla.
    - `trazos`: `LineMaterial`.
    - `polygonOffset`: −1/−1 en calzada y peatonal, −2/−2 en la cebra.
  - `crearMateriales(tema: NombreTema, atlas: Atlas): Materiales`.
  - `aplicarTema(m: Materiales, tema: NombreTema, extra: { ambiente: THREE.AmbientLight; contornos?: { tinta: THREE.Color } }): void`. Cambia, sin crear materiales nuevos:
    - La tinta: material `tinta`, `trazos.color` y contornos.
    - La sombra: la luz ambiente.
    - Los colores de calzada y peatonal.
  - `encenderLuces(m: Materiales, estado: EstadoLuces): void`:
    - Colores encendidos: rojo `#ff3b2f`, ámbar `#f6c453`, verde `#2fd15a`, muñeco rojo `#ff3b2f` y muñeco verde `#38e06a`.
    - Colores apagados, los de la maqueta, en el mismo orden: `#4a1f1c`, `#f7e2b0`, `#c4ead0`, `#4a1f1c` y `#1f4a2c`.
  - `class Contornos` (solo navegador), con `tinta: THREE.Color` y `render(renderer, escena, camara, enAire: boolean)`:
    1. Renderiza el color en un `WebGLRenderTarget` con `samples: 4` y `HalfFloatType`.
    2. Renderiza las normales en otro con `DepthTexture`, usando `scene.overrideMaterial = MeshNormalMaterial` y ocultando los trazos durante esa pasada.
    3. Compone ambas con este shader, de la maqueta v2, con `near` y `far` tomados de la cámara en cada render:
    ```glsl
    float lin(vec2 uv){ float d = texture2D(tDepth, uv).x; float z = d * 2. - 1.; return 2. * near * far / (far + near - z * (far - near)); }
    vec3 nrm(vec2 uv){ return normalize(texture2D(tNormal, uv).xyz * 2. - 1.); }
    // por cada dirección o ∈ {(1,0),(0,1),(.7071,.7071),(.7071,-.7071)} y d = o*texel*thick:
    //   lap = abs(1/lin(uv+d) + 1/lin(uv-d) - 2/z0) / (1/z0);  e = max(e, smoothstep(.035, .08, lap));
    //   e = max(e, smoothstep(.18, .32, 1. - min(dot(nrm(uv+d), n0), dot(nrm(uv-d), n0))));
    // fade = 1. - smoothstep(fadeNear, fadeFar, z0);  color = mix(col.rgb, tinta, e * fade);  + <colorspace_fragment>
    ```
    - `thick = 0,8 × pixelRatio`.
    - `fadeNear`/`fadeFar`: 40/200 en la calle; en el aire, 1e8/2e8 (no se desvanece).
- Produces (`trazos.ts`):
  - `type Fachada = { a: Punto; b: Punto; normal: Punto; plantas: number; semilla: number }`.
  - `fachadasACalle(edificios: Edificio[], calles: Calle[]): Fachada[]`. Una pared es fachada si cumple todo esto:
    - Mide al menos 2,5 m.
    - Su punto medio está a ≤ `ancho/2 + 10` m del eje de alguna calle.
    - El coseno entre su normal exterior y el vector que va del punto medio a su proyección sobre ese eje es mayor que 0,5.
  - Para buscar calles cercanas se usa una rejilla de 50 m. `semilla` es un hash estable del id del edificio y del índice de la pared.
  - `trazosFachada(f: Fachada): number[]`. Devuelve segmentos (x, y, z, x, y, z…) a 0,03 m por fuera de la pared:
    - Hay `max(1, round(L/3.2))` vanos.
    - En la planta baja, por vano, al azar con la semilla: puerta (rectángulo de 1,7 × 2,7) o escaparate (2,2 × 2,45 más un travesaño a 1,4 m).
    - En cada planta alta f, por vano: ventana (rectángulo de 1,0 × 2,15 desde f·3,2 + 0,45) y balcón (dos líneas horizontales de 1,44 m a f·3,2 + 0,08 y f·3,2 + 1,05).
  - `crearTrazos(fachadas: Fachada[], material: LineMaterial): LineSegments2`.
- Produces (`luces.ts`):
  - `type EstadoLuces = { coches: 'verde' | 'ambar' | 'rojo'; peatones: 'verde' | 'rojo' }`.
  - `estadoLuces(segundos: number): EstadoLuces`. Ciclo de 40 s: coches en verde [0, 18), ámbar [18, 21) y rojo [21, 40); peatones en verde [22, 36) y rojo el resto.
  - `proximoCambio(segundos: number): number`: segundos hasta el siguiente cambio.

- [ ] **Step 1: Escribir los tests.**
  - `temas.test.ts`:
    - `temaInicial('?tinta=negro', 'azul')` → `'negro'`.
    - `temaInicial('', 'negro')` → `'negro'`.
    - `temaInicial('?tinta=rosa', null)` → `'azul'`.
    - Tras `crearMateriales('azul', atlasFalso)` y `aplicarTema(m, 'negro', { ambiente, contornos })`:
      - El color de `m.tinta`, `m.trazos.color` y `contornos.tinta` es `#161616`.
      - La luz ambiente es `#e2e2de` y `m.calzada` es `#ececea`.
      - Los objetos de material son los mismos (misma identidad) que antes.
  - `trazos.test.ts`, con un edificio de 9,6 × 9,6 m y 3 plantas en (0..9.6, 0..9.6) y una calle de 6 m de ancho con eje [[−50, −8], [60, −8]]:
    - Hay exactamente 1 fachada: la pared de z = 0, con normal (0, −1).
    - `trazosFachada` de esa fachada da entre 48 y 51 segmentos.
    - Dos llamadas con la misma fachada dan resultados iguales.
    - Con un edificio de 2 × 2 m en el mismo sitio no hay fachadas.
  - `luces.test.ts`:
    - `estadoLuces(0)` → `{ coches: 'verde', peatones: 'rojo' }`.
    - `estadoLuces(19)` → `{ coches: 'ambar', peatones: 'rojo' }`.
    - `estadoLuces(25)` → `{ coches: 'rojo', peatones: 'verde' }`.
    - `estadoLuces(41)` es igual a `estadoLuces(1)`.
    - `proximoCambio(10)` → 8.
    - Nunca están los dos en verde, para ningún segundo de 0 a 40 en pasos de 0,5.
- [ ] **Step 2: Ejecutar y comprobar que fallan.** Run: `npm --prefix source test`. Expected: FAIL.
- [ ] **Step 3: Implementar los cuatro módulos.**
- [ ] **Step 4: Ejecutar y comprobar que pasan.** Run: `npm --prefix source test`. Expected: PASS.
- [ ] **Step 5: Commit.** `calle: temas, contornos de viñeta, trazos de fachada y ciclo de luces`

### Task 6: La escena en el navegador y la vista aérea (`#/3d`)

**Files:**
- Create: `source/src/calle/ruta.ts`, `source/src/calle/grafico.ts`, `source/src/calle/escena.ts`, `source/src/calle/VistaCalle.tsx`
- Create: `source/herramientas/foto.sh`, `source/herramientas/marco.html`
- Modify: `source/src/App.tsx` (solo el cambio de ruta) y `source/src/style.css` (clases `calle-*`)
- Test: `source/src/test/ruta.test.ts`, `source/src/test/grafico.test.ts`

**Interfaces:**
- Produces:
  - `ruta(hash: string): { vista: 'mapa' } | { vista: '3d'; cruce: number | null }`.
    - `'#/3d'` y `'#/3d/'` → cruce null.
    - `'#/3d/1071'` → 1071.
    - `'#/3d/abc'` → cruce null.
    - Cualquier otra cosa → mapa.
  - `poseAerea(limite: Punto[], fov: number, aspecto: number): { posicion: [number, number, number]; mira: [number, number, number] }`. `fov` es el vertical, en grados, como en `PerspectiveCamera`.
    - Mira al centro c de `caja(limite, 0)`.
    - Ángulo útil φ = min(fov, fov horizontal), con fov horizontal = 2·atan(tan(fov/2)·aspecto).
    - Distancia d = 1,15 · max(ancho, alto) / (2 · tan(φ/2)).
    - Posición: c + (0, 0,82·d, 0,57·d), es decir, desde el sur y mirando al norte.
  - `type Grafico = { raiz: THREE.Group; ciudad: THREE.Mesh[]; objetos: { caja: [Punto, Punto]; mallas: THREE.Mesh[]; tramosCuerpo: Tramo[]; tramosCaras: Tramo[] }[]; trazos: { caja: [Punto, Punto]; fachadas: Fachada[]; objeto: THREE.Object3D | null }[] }`.
  - `construirGrafico(zona: Zona, m: Materiales, atlas: Atlas): Grafico`:
    - Construye los trozos de 200 m: edificios, calzada, peatonal, cebras, objetos (cuerpo, caras y luces) y las fachadas de cada trozo de trazos, sin crear todavía sus líneas.
    - El suelo es una malla más de `ciudad`.
    - Se puede construir en Node.
  - `distanciaACaja(p: Punto, caja: [Punto, Punto]): number`: 0 dentro de la caja.
  - `class Escena` (solo navegador):
    - Constructor: `new Escena(lienzo: HTMLCanvasElement, zona: Zona, tema: NombreTema)`.
    - Métodos: `ponerTema(t)`, `aerea()`, `calle(pose: { p: Punto; rumbo: number })`, `bajarA(pose, ms = 2500)`, `pedirDibujo()` y `destruir()`.
    - Se dibuja bajo demanda con `requestAnimationFrame` y una marca de «sucio». Un `setTimeout` con `proximoCambio` actualiza las luces.
    - Las sombras del sol solo están activas en la calle: mapa de 2048 y caja de ±60 m que sigue a la cámara, con el centro redondeado a 10 m para que no tiemblen.
    - Al moverse la cámara se recalcula qué trozos de objetos y trazos se ven (`distanciaACaja` ≤ 150 m). Los trazos se crean con `crearTrazos` la primera vez que se ven.
  - `VistaCalle` (props: `cruce: number | null`):
    - Carga `new URL('assets/zonas/malasana.json', document.baseURI)` y comprueba que trae `version: 1`.
    - Lienzo a pantalla completa.
    - Estados:
      - «Cargando Malasaña…».
      - Sin WebGL2 (`getContext('webgl2')` nulo): «Tu navegador no puede mostrar la calle en 3D (necesita WebGL2).», con enlace «Volver al mapa».
      - Error al cargar: mensaje y botón «Reintentar».
      - Lista.
    - Barra superior: «← Mapa» (lleva a `#/`), «Vista aérea» o «Bajar a la calle» según el modo, y el selector «Tinta: azul · negro» con `aria-pressed`.
    - Pie con los créditos de `zona.fuentes`, cada uno enlazado a su `url`.
    - Si el cruce no está en `zona.cruces`, se queda en la vista aérea con el aviso «Ese cruce todavía no está en 3D.».
  - `App`: escucha `hashchange`; si `ruta(location.hash).vista === '3d'`, devuelve `<VistaCalle cruce=…/>`.
  - `foto.sh <ruta-con-hash> <salida.png>`:
    - Lanza `google-chrome --headless=new` con un `--user-data-dir` temporal, `--use-angle=swiftshader --enable-unsafe-swiftshader --hide-scrollbars --window-size=520,1000 --force-device-scale-factor=2 --virtual-time-budget=60000 --enable-logging=stderr`.
    - Abre `http://127.0.0.1:${PUERTO:-8765}/source/herramientas/marco.html?p=<ruta>`.
    - Recorta a 780 × 1688 con `convert`.
    - Guarda en `<salida>.log` las líneas de consola (`CONSOLE`) de la página.
  - `marco.html` mete la ruta en un iframe de 390 × 844.

- [ ] **Step 1: Escribir los tests.**
  - `ruta.test.ts`: los cinco casos de arriba.
  - `grafico.test.ts`:
    - `poseAerea` de un límite de 0..1000 × 0..800 con fov 65 y aspecto 1,5: mira a (500, 0, 400) y la posición queda al sur (z mayor que 400) y por encima.
    - Con aspecto 0,46 la posición queda más lejos que con 1,5.
    - `distanciaACaja([5, 5], [[0, 0], [10, 10]])` → 0, y `distanciaACaja([13, 14], …)` → 5.
    - `construirGrafico` sobre el `assets/zonas/malasana.json` real, con un atlas falso:
      - Cumple el presupuesto de Global Constraints: dibujos, triángulos de edificios, triángulos por trozo de objetos y segmentos por trozo de trazos (estos últimos sumando `trazosFachada`).
      - Hay al menos un trozo de objetos y uno de trazos.
- [ ] **Step 2: Ejecutar y comprobar que fallan.** Run: `npm --prefix source test`. Expected: FAIL.
- [ ] **Step 3: Implementar `ruta.ts` y `grafico.ts`. Ejecutar.** Run: `npm --prefix source test`. Expected: PASS.
- [ ] **Step 4: Implementar `escena.ts`, `VistaCalle.tsx`, el cambio de ruta en `App.tsx`, los estilos y las herramientas de captura. Compilar.** Run: `npm --prefix source run build`. Expected: sin errores; `assets/estrato.js` no contiene `proj4`.
- [ ] **Step 5: Hacer las capturas.**
  - Reservar el puerto con `ccres reservar puerto:8765` y servir la raíz con `python3 -m http.server 8765`.
  - Capturar `index.html#/3d` e `index.html?tinta=negro#/3d`.
  - Expected:
    - Se ve el barrio entero desde el sur, con edificios blancos y contornos de tinta, y el tema negro cambia la tinta.
    - Los `.log` no tienen errores, ni de integridad ni de CSP.
    - La web 2D en `index.html` se ve como antes.
    - Con `--disable-3d-apis` aparece el mensaje de WebGL2.
    - Mirar cada captura con Read.
- [ ] **Step 6: Commit.** `calle: escena 3D y vista aérea de Malasaña en #/3d`

### Task 7: A pie de calle: bajar, andar y no atravesar paredes

**Files:**
- Create: `source/src/calle/mundo.ts`, `source/src/calle/controles.ts`
- Modify: `source/src/calle/escena.ts`, `source/src/calle/VistaCalle.tsx`
- Test: `source/src/test/mundo.test.ts`

**Interfaces:**
- Produces (`mundo.ts`, puro):
  - `type Mundo`: índice en rejilla de 20 m de las plantas de edificios y de los ejes de calle, más el límite.
  - `crearMundo(zona: Zona): Mundo`.
  - `libre(m: Mundo, p: Punto): boolean`. Es verdad si el punto cumple las tres condiciones:
    - No está dentro de ninguna planta.
    - Está a ≥ 0,25 m de toda pared.
    - Está dentro del límite o a ≤ 25 m de él.
  - `sobreCalzada(m: Mundo, p: Punto): boolean`: a menos de `ancho/2` del eje de una calle no peatonal.
  - `mover(m: Mundo, desde: Punto, delta: Punto): Punto`. Intenta el movimiento completo; si no puede, solo x; si no, solo z; si tampoco, se queda quieto. Los pasos de más de 0,5 m se parten en subpasos de 0,5 m o menos para no saltar paredes finas.
  - `puntoDeAcera(m: Mundo, cruce: Punto): Punto`. Busca el punto `libre` y no `sobreCalzada` más cercano al cruce, en anillos de 0,5 m (hasta 40 m) con 24 ángulos cada uno, empezando en el ángulo 0.
  - `rumboHacia(desde: Punto, hasta: Punto): number`, con `angulo` de `plano.ts`.
- Produces (`controles.ts`, navegador):
  - **Calle:**
    - Arrastrar (ratón o dedo) gira la vista: 0,25° por píxel, con el cabeceo limitado a ±80°.
    - WASD o las flechas andan a 1,4 m/s (3 m/s con Mayúsculas) usando `mover`.
    - Un toque corto (menos de 8 px y menos de 300 ms) lanza un rayo contra las mallas de `ciudad`:
      - Si lo primero que toca tiene la normal hacia arriba (y > 0,9), anda en línea recta hasta ese punto a 1,6 m/s con `mover`, y se para si `mover` deja de avanzar.
      - Si toca una fachada, no hace nada.
  - **Aire:**
    - Arrastrar gira alrededor del centro.
    - La rueda o el pellizco acercan, entre 0,5·d y 1,6·d.
    - Un toque corto en el suelo hace `bajarA({ p: puntoDeAcera(punto tocado), rumbo: rumboHacia(…, punto tocado) })`.
- Cambios en `Escena` y `VistaCalle`:
  - Con `#/3d/<id>`, la escena se monta en el aire y baja sola al cruce, con `p = puntoDeAcera(cruce.p)` y `rumbo = rumboHacia(p, cruce.p)`.
  - «Bajar a la calle» baja al último cruce o, si no hay, al cruce de `zona.cruces` más cercano al centro.
  - Pista inferior: en móvil, «Arrastra para mirar · toca el suelo para andar»; en ordenador, «Arrastra para mirar · WASD o flechas para andar».
  - Con `?medir=1`, la barra muestra los fotogramas por segundo mientras te mueves y los dibujos del último fotograma (`renderer.info.render.calls`). Sirve para comprobar en un móvil real los 30 fps de la spec.

- [ ] **Step 1: Escribir `mundo.test.ts`.**
  - Zona sintética:
    - Límite [[0, 0], [200, 0], [200, 200], [0, 200], [0, 0]].
    - Un edificio de 10 × 10 en (50..60, 50..60).
    - Una calle no peatonal de 8 m de ancho con eje [[−50, 0], [250, 0]].
  - Comprobaciones:
    - `libre([55, 55])` es falso.
    - `libre([49.9, 55])` es falso.
    - `libre([49.5, 55])` es verdad.
    - `libre([−30, 10])` es falso (más de 25 m fuera del límite).
    - `libre([−20, 10])` es verdad.
    - `mover([49.5, 55], [1, 1])` acaba con x ≤ 49,75 y z > 55, porque se desliza por la pared.
    - `mover([45, 55], [20, 0])` acaba con x ≤ 49,75, aunque el paso sea largo.
    - `sobreCalzada([0, 2])` es verdad y `sobreCalzada([0, 5])` falso.
  - Con el fichero real: para **cada** cruce de `zona.cruces`, `puntoDeAcera` devuelve un punto que es `libre`, no está `sobreCalzada` y está a ≤ 40 m del cruce.
- [ ] **Step 2: Ejecutar y comprobar que falla.** Run: `npm --prefix source test`. Expected: FAIL.
- [ ] **Step 3: Implementar `mundo.ts`. Ejecutar.** Run: `npm --prefix source test`. Expected: PASS.
- [ ] **Step 4: Implementar `controles.ts` y los cambios en la escena y la vista. Compilar.** Run: `npm --prefix source run build`. Expected: sin errores.
- [ ] **Step 5: Hacer las capturas** de `index.html#/3d/<cruce>` con tres cruces de `zona.cruces`: el 1071 si está, uno de San Bernardo y uno de Fuencarral. La de uno de ellos también con `?tinta=negro`. Expected:
  - A la altura de los ojos, en la acera y mirando al cruce.
  - Semáforos con tres luces y semáforos de peatones, señales con su cara y farolas.
  - Trazos de ventanas en las fachadas que dan a la calle y cebras.
  - Los `.log` sin errores.
  - Mirar cada captura con Read.
- [ ] **Step 6: Commit.** `calle: bajar a la acera, andar y chocar con las paredes`

### Task 8: Cierre: peso, README y capturas para el usuario

**Files:**
- Modify: `README.md`

- [ ] **Step 1: Medir la carga inicial transferida** de `#/3d`. Run: `curl -s --compressed -o /dev/null -w '%{size_download}\n' <url>` para cada URL de `integrity` del import map, y gzip -9 de `assets/estrato.js`, `assets/estrato.css`, `index.html` y el JSON de la zona. Expected: la suma es menor de 3 MB. Anotar la cifra.
- [ ] **Step 2: Actualizar el README.** Nueva sección «Calle 3D (en pruebas)» con:
  - Rutas `#/3d` y `#/3d/<cruce>`.
  - Controles, temas y los parámetros `?tinta=` y `?medir=1`.
  - Que la web 2D sigue igual hasta el plan 3.
  - Three.js 0.188.0 en el import map y cómo regenerar los hashes: `cd source && node herramientas/mapa-importaciones.mjs`.
  - La herramienta de capturas.
  - La carga medida.
- [ ] **Step 3: Pasar los tests y compilar.** Run: `npm --prefix source test && npm --prefix source run build`. Expected: todo en PASS y el árbol limpio salvo el README.
- [ ] **Step 4: Commit.** `docs: README de la calle 3D`
- [ ] **Step 5: Enviar al usuario** con `SendUserFile`, a 390 × 844: la vista aérea en azul, una calle en azul, la misma calle en negro y un semáforo de cerca.
