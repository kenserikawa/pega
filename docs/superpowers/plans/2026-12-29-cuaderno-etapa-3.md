# Cuaderno de bocetos, etapa 3: el online

**Objetivo:** pintar con boceto en la calle compartida, con el cuaderno y las piezas a medias en la cuenta.
**Diseño:** `docs/superpowers/specs/2026-12-29-cuaderno-design.md` (manda sobre este plan). Rama `cuaderno-online`, desde `main` (`2f0421b`).
Ni el servidor de Cloudflare ni la `VERSION` cambian. Sin dependencias nuevas.

## Decisiones que el diseño dejaba abiertas

- **La base decide, no el navegador.** Las tablas solo se leen; se escribe por funciones (`cuaderno_guardar`, `intento_guardar`, `intento_cerrar`), como la racha. Así lo cerrado gana, los topes y la mezcla por hoja se cumplen aunque dos aparatos escriban a la vez.
- **Cuáles son mis trazos.** Cada intento lleva los ids (recortados) de los suyos: en otro aparato no hay otra forma de saberlo, porque el servidor no dice de quién es cada trazo.
- **Si otro pinta una pieza encima de la mía a medias**, al retomarla se pinta en una **capa** nueva, encima: si no, mi pintura quedaría debajo de la suya y no podría terminarla. Las capas son piezas del mismo intento: cuentan, se dejan y caducan juntas.
- **Tapar nunca sube el porcentaje**: lo que se sale se mide solo con lo mío, y lo cubierto, con lo que se ve.
- El tiempo que le queda a una pieza se sube con cada pintada, no a cada rato: en otro aparato puede quedarle algo más, nunca menos.
- Antes de limpiar una caducada se pregunta a la cuenta, por si se acaba de pintar en otro aparato. Sin red, espera.

## Tareas

1. **La base** (`supabase/migrations/0002_bocetos.sql`): `cuadernos`, `intentos` y sus tres funciones; probada en un Postgres local y en `comprobar.ts`.
2. **Lo que se ve** (`calle/pisado.ts`, `boceto.ts`): acierto con lo de otros encima; cuándo hace falta una capa.
3. **Pendientes del online** (`pendientes.ts`): `mios`, `capas`, `pintada`, ids de la calle, y juntar con las de la cuenta.
4. **La calle** (`red/compartido.ts`): quitar algo de un cuadro que no se está mirando, reconocer trazos propios de otro aparato y saber si un cuadro está al día.
5. **El cuaderno de una cuenta** (`cuaderno.ts`): juntar hoja a hoja y de quién es.
6. **Llevarlo y traerlo** (`cuenta/bocetos.ts`, `cuenta/sincro.ts`): llamadas y cola; sin red, se queda en el navegador y sube después.
7. **La vista** (`useBocetos.ts`, `VistaCalle.tsx`): bocetos, marcas, caducidad y cuaderno en el online; se cierra solo si te persiguen o te atropellan; obra y racha, al terminar.
8. **README, web compilada y comprobaciones**: suite, dos navegadores contra un servidor y una base locales, y revisión independiente.

## En qué mirar al revisar

- Dos aparatos con la misma cuenta: uno termina o deja la pieza y el otro la tiene abierta, sin red, o a punto de caducar.
- La calle sin cargar todavía al llegar a una pieza a medias: ni se empieza otra encima ni se da por limpiada.
- Cambiar de cuenta, o salir, en el mismo navegador.
- Otro pinta dentro de mi pieza o encima, mientras pinto o mientras no estoy.
- Que me persigan con un trazo a medio dibujar en el cuaderno.

## Resultado (29-12-2026)

Hecho en la rama `cuaderno-online`. Para salir hay que aplicar antes `0002_bocetos.sql` en Supabase; el servidor no cambia.

Jugado en Chrome contra un servidor, un Postgres y un PostgREST locales, con dos cuentas y tres navegadores (1280×720 y 390×844):

- Ana pinta dos letras (72 %), Luis pinta encima y a Ana le baja al 27 %; en otro aparato, Ana la retoma, pinta en una capa nueva y la termina. Cuenta una vez en la racha y desaparece de las pendientes del primero.
- Viene la policía con un trazo sin soltar: el cuaderno se cierra y el trazo se guarda. Con un atropello, también se cierra.
- Caduca sin conexión con la cuenta: no se toca. Al volver la conexión, se limpia para todos.
- Fallo encontrado y arreglado: un aparato que ya estaba abierto no se enteraba de lo empezado después en otro. Ahora se pregunta al bajar a la calle.

La revisión independiente encontró tres fallos importantes y tres menores, todos corregidos (los del cuaderno y las piezas, con un test que falla sin el arreglo):

- Lo que llegaba de la cuenta se perdía al guardarlo si aquí quedaba menos tiempo, y se podía limpiar una pieza recién pintada en otro aparato. Ahora vale la que se pintó más tarde, y se juntan los trazos propios de las dos.
- Pintando sin parar no se subía nada. Ahora se sube cada 15 s como mucho, y al retomar una pieza se avisa enseguida a la cuenta.
- Si alguien abría una pieza encima mientras se pintaba, los trazos quedaban debajo. Ahora el siguiente trazo va ya en una capa nueva.
- El cuaderno de una cuenta no puede salir con el token de otra; una pieza caducada sin red no se guarda cada segundo; y el aviso de que ya no está a medias no dice algo que puede no ser verdad.

Jugado otra vez en Chrome: retomada en el móvil con el tiempo agotado en el ordenador, no se limpia; y con otra persona pintando encima, se termina sin salir.
