# Gente sólida y latas contra testigos: plan

**Objetivo:** que la gente tenga cuerpo y que las latas sirvan para que un testigo olvide lo que vio.
**Diseño:** `docs/superpowers/specs/2026-12-29-gente-solida-design.md`
**Reglas:** sin push, sin desplegar, sin dependencias, sin texturas ni audio nuevos; lo guardado no cambia.

1. **`toparse.ts`** (puro). `toparse(antes, p, v, rumbo, bici, gente) → { p, v, topadas: { id, que: 'empuja'|'confuso'|'caido', n, hondo }[] }`. Mira todo el trecho del fotograma, para no saltarse a nadie. Prueba: `toparse.test.ts`.
2. **`transeuntes.ts`**. Ánimos `confuso` y `caido`; `golpear(id, que, v, segundos)`, `lata(id, v)`, `empujar(id, delta)`, `yace(id, p, rumbo)`. Amnesia y vuelta a la acera si acaba en la calzada. `blancoDe(...)` elige a quién tirar. Prueba: `transeuntes.test.ts`.
3. **`peaton.ts`**. Tambaleo, caída con `Trapo` y levantarse; signo `mareo`. Prueba: `policia.test.ts`.
4. **`escena.ts` y `VistaCalle.tsx`**. Choques en cada fotograma, latas a la gente, delito al golpear, botón y avisos.
5. README, nota de resultado, compilado, partida con script y suite entera.

**En qué fijarse:** un fotograma largo en bici no atraviesa a nadie; correr pegado a alguien no lo tumba; quien cae en la calzada vuelve a la acera; pintando no te mueven; quien se va de escena con la lata en el aire no rompe nada.
