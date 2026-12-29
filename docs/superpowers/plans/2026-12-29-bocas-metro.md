# Bocas de metro: plan

> Se ejecuta con superpowers:executing-plans, seguido y en esta sesión.

**Objetivo:** que cada boca de metro sea una boca de verdad, con su hueco y su escalera, en la acera.
**Diseño:** `docs/superpowers/specs/2026-12-29-bocas-metro-design.md`
**Cómo:** los sitios, en `metro.ts` (datos y cuentas); el suelo se recorta con una función de geometría que vale para sus tres capas; la forma, en un fichero nuevo, `bocas.ts`, con una malla fija por boca.

**Para todo:** sin ficheros de imagen, sin dependencias nuevas, `sobreCalzada` y las aceras del mundo no cambian.

**En qué fijarse al revisar:** cuestas (rendijas entre murete y suelo); vista aérea (el hueco no puede enseñar el vacío); la T por detrás de la barandilla; nadie dentro (gente, policía, latas, bicis); la cámara al llegar, con el arco en medio.

## Tarea 1: los sitios, los choques y la llegada

Ficheros: `metro.ts`, `vida.ts`, `escena.ts`, `MinimapaCalle.tsx`, `ViajeMetro.tsx`, `test/metro.test.ts`.

- `type Boca = { p: Punto; rumbo: number; ancho: number; largo: number }`; `Estacion.bocas: readonly Boca[]`; `BOCAS: readonly Boca[]`
- `enBoca(b, [x, z]): Punto`, de sus medidas (+z, la salida) al barrio; `REBORDE = 0.9`, lo que ocupa el escalón delante del hueco
- `estacionCerca(p)`: a 3 m o menos del frente y no por detrás
- `llegadaA(e)`: a 1 m del frente, mirando hacia fuera
- `obstaculosBocas(): Obstaculo[]`; `sinBocas(vida)` en lugar de `conBocasNuevas`

Pruebas: 13 bocas; cada una cabe (muestreada cada 0,3 m: dentro del límite, `libre`, ni calzada, ni recinto, ni obstáculo, ni farola) y deja 1,2 m por un costado; se llega bien a las diez; T delante sí y detrás no; no se entra andando desde ningún lado; no pisan sedes ni bicis.

## Tarea 2: abrir el suelo y levantar la boca

Ficheros: `geometria.ts` (`perforar(g, huecos): BufferGeometry`), `grafico.ts` (`pasosCiudad(…, huecos = [])`), `bocas.ts` (`huecoDe(b): Punto[]`, `geometriaBoca(b, cota)`, `dibujarRotulosMetro()`, `class BocasMetro { raiz; ver(p | null); dispose() }`), `escena.ts`.

Pruebas: `perforar` quita justo el área del hueco, no toca lo demás y conserva la altura en cuesta; el centro de cada hueco queda sin suelo en las tres capas; la boca no sale de su rectángulo y tapa el borde del hueco en cuesta.

## Tarea 3: comprobarlo jugando

Capturas de las 13 (delante, detrás, desde el aire), móvil, viaje, fps antes y después, peso; README; web recompilada.
