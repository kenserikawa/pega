# Patrulla en todo el mapa: plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Pintar, la gente y la patrulla en cualquier calle, dibujando y cargando solo lo que hace falta.

**Architecture:** Una red de calles (`red.ts`) da la ruta del coche hasta cada punto. La patrulla pide la ruta al salir y separa el veto de sus fases. `visible.ts` decide a quién se dibuja, y `Piezas` prepara las hojas de una en una y suelta las lejanas.

**Tech Stack:** TypeScript, Three.js 0.188, React 19, node:test, esbuild.

**Spec:** docs/superpowers/specs/2026-12-27-patrulla-mapa-design.md

## Global Constraints

- Carpeta `../urban-sticker-mapa`, rama local `patrulla-mapa`. Sin push ni despliegue.
- Valores: 8 m/s en calles y 5 en peatonales; 120 m de ruta a cada lado; aviso 4 s; veto 45 s y 60 m; graffitis hasta 150 m, se sueltan a más de 190.
- El formato y la clave de los graffitis guardados no cambian. Las reglas van en módulos puros con tests.
- Comprobado antes: el coche cabe en el 99 % de las calles y desde 1.500 aceras al azar siempre puede parar a la vista (97 % a menos de 7 m).

## Review Focus

- Te pillan y te vas a pintar a 70 m: allí la patrulla y los testigos tienen que funcionar (tarea 2).
- Callejón sin salida: el coche no se esfuma a la vista, se va marcha atrás (tarea 2).
- Subir al aire y bajar en otra parte: tiene que haber gente al llegar (tarea 3).
- Pintar sobre una pieza guardada aún sin preparar: los trazos viejos no desaparecen (tarea 4).
- Alguien sale de detrás de una esquina o la cámara gira deprisa: aparece ya dibujado (tarea 5).

---

### Task 1: Red de calles y ruta hasta un punto

**Files:** Create `source/src/calle/red.ts`, `source/src/test/red.test.ts`; Modify `patrulla.ts` (tipo `Ruta`), `ajustes.ts`

**Interfaces:** Produces `crearRed(zona: Zona, m: Mundo): Red`; `rutaHasta(red: Red, p: Punto): Ruta | null`; `Ruta` gana `lentos?: boolean[]` (por segmento; `alReves` los invierte). `AJUSTES.coche.peatonal = 5`. `cruce` pasa a ser «a cuántos metros está la parada».

- [ ] Tests: en 200 aceras repartidas por el barrio (con al menos 20 peatonales) hay ruta, la parada ve al punto y está a menos de 12 m, los puntos van seguidos y en toda la ruta cabe el coche; en San Bernardo con Luna mide 200–241 m; en una red en T sigue lo más recto posible; en un callejón, el lado corto acaba en el fondo; sin calles, `null`; `lentos` solo en tramos peatonales.
- [ ] Verlos fallar. Implementar: grafo con los vértices de los ejes, tramos donde caben 0,95 m a cada lado; parada en el punto más cercano que se vea (si no, el más cercano); desde ella, a cada lado, el camino sin repetir nudo que llega más lejos (hasta 120 m) y, a igualdad, el que menos gira.
- [ ] Verlos pasar. Commit.

### Task 2: La patrulla pide su ruta, y el veto tiene sitio

**Files:** Modify `patrulla.ts`, `ajustes.ts`; Test `patrulla.test.ts`, `patrulla-estados.test.ts`, `persecucion.test.ts`, `cuestas.test.ts`

**Interfaces:** `new Patrulla(m, rutaDe: (p: Punto) => Ruta | null, azar?, primera?)`; desaparece la fase `'vigilada'`; `estado.vigilada: { p: Punto; cuenta: number } | null`; `vetado(p: Punto): boolean`. `AJUSTES.radioVigilada = 60`. Se elimina `rutaPatrulla`.

- [ ] Tests: tras `pillado`, `vetado` es cierto a 59 m y falso a 61, y falso en todas partes a los 45 s; con el veto en marcha, pintar a 70 m trae otra patrulla y `llamar` funciona, y dentro del veto no; en un callejón el coche entra por el lado largo y sale marcha atrás sin saltos ni media vuelta; en un giro de 90° el rumbo no cambia más de 45° por fotograma; en peatonal no pasa de 5 m/s; sin ruta no hay aviso ni error y se vuelve a sortear la espera.
- [ ] Verlos fallar, implementar, verlos pasar. Commit.

### Task 3: Gente y pintar en todas partes

**Files:** Modify `transeuntes.ts`, `zonas.ts`, `ajustes.ts`, `escena.ts`, `VistaCalle.tsx`; Test `transeuntes.test.ts`, `zonas.test.ts`, `crear.test.ts`

**Interfaces:** `new Transeuntes(m, azar?, fijos?)`; `zonaParaPintar(m, desde, piezas)`; `NoPintar = 'lejos' | 'no-cabe'`; `puestoParaPintar(m, sitio, desde, distancia)`.

- [ ] Tests: hay gente en 10 calles repartidas; tras saltar 300 m se puebla al momento; se puede pintar en una pared de cada una de 5 calles alejadas de San Bernardo; los motivos que quedan son esos dos.
- [ ] Verlos fallar, implementar, verlos pasar. Texto del veto: «Zona vigilada: N s. Aléjate o espera.». Commit.

### Task 4: Graffitis de uno en uno

**Files:** Modify `piezas.ts`, `escena.ts`; Test `piezas.test.ts`

**Interfaces:** `Piezas.preparar(): boolean` prepara la pendiente más cercana a menos de 150 m y dice si queda otra; `ver(desde)` suelta las que están a más de 190 m. La escena llama a `preparar` una vez por fotograma.

- [ ] Tests: una por llamada y de cerca a lejos; las de más de 150 m no gastan lienzo; al alejarse se sueltan y al volver se repintan; en la franja 150–190 no se suelta; `enCurso` sobre una pieza sin preparar enseña antes sus trazos.
- [ ] Verlos fallar, implementar, verlos pasar. Commit.

### Task 5: Dibujar solo a quien se ve

**Files:** Create `visible.ts`, `visible.test.ts`; Modify `escena.ts`

**Interfaces:** `class Visor { mirar(camara: THREE.Camera): void; ve(m: Mundo, quien: number, a: { p: Punto; y: number }, dt: number): boolean }`.

- [ ] Tests: delante se ve; detrás no; justo fuera del borde (menos de 3 m) sí; tras un edificio no; asomando a menos de 2 m de la esquina sí; al dejar de estar tapado, en 0,1 s.
- [ ] Verlos fallar. Implementar: esfera de 4 m contra la pantalla en cada fotograma y, cada 0,1 s, si hay paso libre desde la cámara al centro o a 1,2 y 2,5 m a los lados. A quien no se ve no se le mueve la figura. Verlos pasar. Commit.

### Task 6: Comprobar y contar

**Files:** Create `docs/superpowers/plans/2026-12-27-patrulla-mapa-resultado.md`; Modify `README.md`, `assets/`

- [ ] Simular huidas en calles anchas, estrechas y peatonales con reacción al instante y a los 2 s; comparar con la esquina.
- [ ] `npm test`, `npm run build` y las pruebas en Chrome del diseño, en los dos tamaños, con capturas.
- [ ] Revisión de la rama entera por un revisor nuevo; arreglar lo que salga. Resultado escrito. Commit.
