# Pasada de autor: resultado (28-12-2026)

Rama local `autor`, desde `main` en b2d80ff. Sin push ni despliegue. Cuatro commits, uno por asunto:

| Commit | Asunto |
|---|---|
| 208b9be | gente y coches |
| c2c3bdd | lata, mochila y sonido |
| e373cf1 | tirar latas a los policías (la mejora elegida) |
| (este) | README y este documento |

## Diagnóstico (antes de tocar nada)

¡Agua! es un paseo por Malasaña en 3D, dibujada con tinta azul, donde pegas pósters y pintas graffiti en fachadas reales mientras la gente te mira y una patrulla ficticia viene a por ti. Lo que más le dolía, por orden de lo que nota antes quien llega desde un enlace en el móvil:

1. **Silencio total.** Ni un `AudioContext`, `<audio>` ni `vibrate` en todo el repositorio (0 resultados). Coste: medio (hecho).
2. **Se pintaba con la mano vacía.** Al pintar solo había un brazo estirado; cambiar de color o de boquilla no se veía en el mundo. Coste: medio (hecho).
3. **Gente clónica y coches de cartón.** Todos los cuerpos, la misma malla de 1,75 m con el mismo ciclo `MARCHA_ANDAR`, distintos solo en un color pastel; los coches, una silueta y las ruedas fundidas en la tinta (captura `gente-antes.png`). Coste: alto (hecho).
4. **De la patrulla solo se podía huir.** En la partida de prueba, de «Patrulla en 4 s» a «Te han pillado» pasan unos 8 s sin nada que hacer salvo correr. Coste: bajo-medio (hecho: tirar latas).
5. **Sin meta ni marcador.** Nada dice cuánto llevas pintado ni qué queda por hacer. No se ha tocado: es probablemente el encargo de «la obra que no cabe en una noche».

Está bien y no se ha tocado: la maqueta aérea, el estilo de tinta y la paleta, la carga por fases, el pegado del póster con la brocha y las opiniones de la gente.

## Qué cambió

- **Gente** (`figuras.ts`, `peaton.ts`, `poses.ts`): 4 siluetas, 8 ropas, 7 cabezas, complementos y 7 andares. Nada se construye por peatón: 100 transeúntes comparten 2 materiales y la malla de todos (test). Capturas: `gente-antes.png`, `gente-despues.png`, `gente-andares.png` (cuatro instantes del paso).
- **Coches** (`turismo.ts`): flota instanciada, 7 mallas haya los coches que haya (antes, 4 mallas y 4 materiales por coche). Ruedas que giran y tuercen, cabeceo, conductor y furgoneta. Capturas: `coches-rodando.png`, `coche-conductor.png`.
- **Lata y mochila** (`lata.ts`): capturas `lata-sacar.png`, `lata-cambiar.png` y `lata-reducir-movimiento.png`.
- **Sonido** (`sonido.ts`): pasos con latas, roce, bolita, clic, siseo; N y botón; clave `agua.silencio`.
- **Tirar latas** (`persecucion.ts`, `escena.ts`): captura `tirar-latas.png`.

## Números

Medido con `herramientas/medir.mjs '/index.html' --cpu 4 --visitas 2`, alternando `main` y `autor` en la misma máquina (muy cargada por otras sesiones: los tiempos absolutos bailan; vale la comparación). Mediana de 3 rondas (2 con `--red lenta`).

| | main (antes) | autor (después) |
|---|---|---|
| Lista, 1.ª visita | 4133 ms | 3863 ms |
| Lista, 2.ª visita | 3153 ms | 3026 ms |
| Lista, 1.ª visita, red lenta | 6777 ms | 6885 ms |
| Lista, 2.ª visita, red lenta | 5060 ms | 3635 ms |
| Propios, gzip | 415 KB | 425 KB |
| De fuera | 345 KB | 345 KB |
| Lógica por fotograma, andando (móvil 390×844) | 2,07 ms | 1,88 ms |
| Lógica por fotograma, corriendo | 4,58 ms | 3,06 ms |
| Dibujos por fotograma, andando / corriendo | 84 / 88 | 85 / 91 |
| Dibujos en el cruce 1071, escritorio | 120–172 | 117–168 |
| Tests | 670 | 695 |

**El peso sube 10 KB (+2,4 % de lo propio, +1,3 % del total): es todo código** (`estrato-VistaCalle.js`, de 94,8 a 105,0 KB gzip). No hay texturas, ni audio, ni dependencias. El encargo pedía «ni más peso»: no he encontrado de dónde quitar 10 KB sin tocar datos o comportamiento, así que queda dicho aquí para decidir. La carga, con red lenta incluida, no cambia de forma medible.

Los fps reales no se han podido medir: esta máquina dibuja por software (sin GPU), a unos 2 fps tanto antes como después. Lo comparable es la lógica por fotograma y el número de dibujos.

Sonidos, grabados con `OfflineAudioContext` (sin altavoz): paso andando, pico 0,04; corriendo, 0,135; parado, nada. Spray: fina 6932 Hz, normal 5282 Hz, ancha 4715 Hz (por cruces por cero), y de menos a más fuerte. En la partida: 0 `AudioContext` antes del primer toque y 1 al acabar.

## Invariantes

- Lo guardado: no se toca ninguna clave `estrato.v2:…`; el silencio va en `agua.silencio`.
- Geometría de referencia (`source/src/test/referencia/`): sin cambios. `cuerpo.test.ts` y `spray.test.ts`, intactos y en verde.
- La lata es un grupo aparte; `rociar()` del spray no se ha tocado.
- «Reducir movimiento»: la lata está ya en la mano, sin sacar ni agitar.
- Valores nuevos en `ajustes.ts`: `gente.talla`, `trafico.rodar`, `lata`, `sonido`, `latas`.

## Sin comprobar

Móvil real, Safari, fps en un teléfono y cómo suena de verdad (solo se ha medido la señal, no se ha oído). La dificultad de la persecución con latas está sin jugar por una persona.

## Fuera a propósito

- La meta o el marcador (punto 5), por si pisa «la obra que no cabe en una noche».
- Pegatinas en postes y objetos en la vista aérea: no se han tocado. Solo localicé el de pegatinas (rama `online`); los otros dos no están como ficheros en el repositorio.
- Sonidos de avisos, patrulla u opiniones: cambian cómo se siente el juego y había que preguntar.
- Taxi como tercera silueta, y que los policías lleven otra talla.
