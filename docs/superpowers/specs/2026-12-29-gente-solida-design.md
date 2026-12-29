# Gente sólida y latas contra testigos

Aprobado por Ken el 29-12-2026. Rama `mochila`, encima de la mochila de latas (`6708e8b`).

## Para qué

Las latas no se gastan pintando: son munición. Tienen que servir contra cualquiera, sobre todo contra quien te ha visto y va a llamar a la policía. Y la gente tiene que tener cuerpo: hoy se atraviesa, a pie y en bici.

## Qué pasa

| Qué | Efecto |
|---|---|
| Andando contra alguien | No se atraviesa; se aparta |
| Corriendo | Confuso unos 4 s; tú pierdes velocidad |
| En bici, despacio | Lo empujas |
| En bici, deprisa | Cae con física, inconsciente unos 12 s; frenas de golpe sin caerte |
| Lata | Confuso 10 s |
| Lata a alguien ya confuso | Inconsciente |

- **Amnesia**: confuso o inconsciente se corta la llamada, olvida lo que vio y al recuperarse pasea. Nadie muere.
- **Llamada**: de 2,5 a 6 s.
- **Tirar lata** (Q o botón): fuera de una persecución, primero a quien llama, luego a quien te ha visto y, si no, al más cercano de los que tienes delante. En una persecución, primero a la policía.
- **Reponer**: como hasta ahora; las gastadas con la gente se buscan por la calle.
- **Testigos del golpe**: quien te ve tumbar o dar a alguien reacciona como si te viera pintar.

## La policía (añadido por Ken el 29-12)

Tampoco se atraviesa: policías a pie, secreta, vigilantes y motos ocupan sitio. En bici, deprisa, al que te persigue se le tumba como a la gente. Al correr, apartan a los transeúntes.

## Fuera

Que los coches atropellen a la gente. Que la gente muera. Dependencias, texturas y audio nuevos. Cambiar lo guardado.

## Enfoques

1. **Elegido**: las cuentas en `transeuntes.ts` y un módulo puro de choques; la caída, con `Trapo`, el cuerpo sin fuerzas de los atropellos, y la confusión, con `poseAturdido`. Reutiliza lo que ya se ve bien.
2. Una caída animada sin física: más barata, pero igual siempre y peor junto a paredes.
3. Un motor de física: es una dependencia y no hace falta.

## A decidir al construirlo

Las velocidades límite, cuántos cuerpos con física a la vez (los demás caen ya quietos) y el sitio del botón en el móvil. Los valores, en `ajustes.ts`.
