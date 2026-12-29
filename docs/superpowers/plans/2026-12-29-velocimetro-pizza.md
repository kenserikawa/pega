# Velocímetro de BiciMAD y pizza del reparto: plan

**Objetivo:** ver la velocidad al ir en BiciMAD y que la bici de reparto suelte una pizza si te atropellan.
**Diseño:** `docs/superpowers/specs/2026-12-29-velocimetro-pizza-design.md`
**Reglas:** sin push, sin desplegar, sin dependencias, sin texturas ni audio nuevos; lo guardado no cambia.

1. **`velocimetro.ts`** (puro). `kmh(v: Punto): number`, redondeado; `cifras(n): string[]`, los segmentos (a–g) encendidos de cada una de las dos cifras, sin cero a la izquierda y con 99 de tope. Prueba: `velocimetro.test.ts`.
2. **`Velocimetro.tsx`, `escena.ts`, `VistaCalle.tsx`, `style.css`**. `escena.velocidad: number | null` (null si no se va en BiciMAD) y `escena.alVelocidad`, que avisa solo al cambiar el número.
3. **`pizza.ts`**. `Pizza.soltar(p, rumbo, golpe, quieto)`, `avanzar(dt, yo) → si algo se mueve`, `vaciar()`; `DibujoPizza.poner(pizza)`. Prueba: `pizza.test.ts`.
4. **`escena.ts`**. Se suelta en `atropellar` si la bici es de reparto; se vacía al bajar del mapa y se esconde al subir.
5. README, compilado, partida con script en escritorio y móvil, y suite entera.

**En qué fijarse:** el velocímetro desaparece al caer o bajarse; un fotograma largo no hunde ni atasca los trozos; contra una pared no la atraviesan; otro atropello no acumula pizzas; dos golpes sin moverse no dejan el bucle de dibujo encendido.
