# Comisarías, hospitales y racha

Aprobado por Ken el 29-12-2026. Rama `comisarias`, desde `main` (`d2d666f`).

## Para qué

Que te pillen tiene que doler: «que ha perdido mucho, pero no de lo que ha pintado» (Ken, 29-12). Hoy apareces a 15–25 m, con las latas rellenas, y no has perdido nada.

## Qué pasa

Decidido con Ken:

- Tras los porrazos, al azar, sales de una **comisaría** o de un **hospital**.
- Se pierden las latas y la **racha**. Lo pintado, lo pegado y la obra no se tocan.

| | Comisaría | Hospital |
|---|---|---|
| Latas | 0, requisadas | 1 |
| Cuerpo | entero | cojeas 10 s |
| Racha | a 0 | a 0 |

- **Sin latas no se pinta**: «No te quedan latas. Busca una por la acera.» Pegar pósters y pegatinas, sí. Pintar sigue sin gastar latas.
- Al salir de comisaría hay siempre una lata a la vista, cerca de la puerta.
- **Atropello mortal**: siempre al hospital, con sus mismas pérdidas. **Vigilante**: como hasta ahora, solo te echa.
- **Racha**: piezas seguidas sin que te pillen ni te maten. El récord se guarda.
- Un cartel sobre el fundido, que se va solo:

```
        COMISARÍA
  Te han requisado 5 latas
  Racha perdida: 9 piezas
     Récord: 12
 Lo pintado sigue ahí.
```

## Sitios

Reales, de OpenStreetMap, y comprobados contra el mapa: los cuatro están en una fachada con acera libre delante. Coordenadas locales.

| Tipo | Sitio | Punto |
|---|---|---|
| Comisaría | Policía Nacional, calle de la Luna 17 | 124, 280 |
| Comisaría | Policía Municipal, calle de los Tudescos | 241, 452 (la fachada, a 9 m del punto de OSM) |
| Hospital | Centro de salud, calle de la Palma con la del Norte | 90, -140 |
| Hospital | Centro de salud, calle de la Palma, cerca de San Bernardo | 192, -135 |

No hay ningún hospital de verdad dentro del barrio: hacen de hospital dos centros de salud.

## Decisiones de Claude, a corregir

- Primero se sortea el tipo, a medias, y luego el sitio entre los que estén a más de 60 m de donde te cogieron, para no salir en la zona vigilada.
- Rótulo «COMISARÍA» u «HOSPITAL» sobre la puerta y banderola con dibujo (placa genérica y cruz). Sin escudos, nombres ni marcas. Los cuatro salen en el minimapa y en el mapa ampliado.
- Se sale a la acera, de espaldas a la puerta. Sin interiores.
- Cuenta para la racha una pieza de 4 m de trazo o más, en cualquier calle, al salir de «Pintar». Retocar la misma no vuelve a contar.
- La racha se ve en la calle junto a la obra («Racha 9») a partir de 1, y con el récord en el menú. Clave propia, `estrato.v2:<ruta>:racha`.
- Recargar con la patrulla encima ya cuenta como que te cojan: también pierde la racha, pero no te mueve. Las latas siguen sin guardarse entre visitas.
- En el online, cada uno con su racha, solo en su navegador.

## Lo que hay que cuidar

- Hoy, en calma, las latas se rellenan solas hasta 3 (`avanzarPatrulla`, en `escena.ts`): desharía el castigo al momento. Tras perderlas, no se rellenan hasta volver a tener 3 o escapar de una persecución.
- El salto es de cientos de metros, no de 25: el fundido espera a que el sitio nuevo esté listo, y los demás jugadores no deben verte cruzar el barrio.
- `pasosReaparicion` se queda para el vigilante.
- La rama `monumentos`, de otra sesión, puede tocar también el minimapa: mirar al unir.

## Enfoques

1. Solo perder las latas: se entiende, pero dura poco.
2. **Elegido por Ken**: latas y racha. Un número más en pantalla a cambio de que pese.
3. Retroceder en la obra: parecería que te quitan lo pintado.

## Fuera

Interiores, fianza, dinero, vida, marcador compartido de rachas.

## Se da por bueno si

Los tests cubren el sorteo, las latas, la racha y lo guardado; jugando, tras una detención se sale por la puerta, sin poder pintar hasta coger una lata, y no bajan los fps junto a los rótulos.
