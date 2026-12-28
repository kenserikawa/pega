// Los valores de la POC de la patrulla, juntos para afinar la dificultad jugando. Metros y segundos, salvo que se diga.
export const AJUSTES = {
 /** Lo que se pinta en una pared: `ancho` × `alto` como poco y, donde la pared da para más, hasta `anchoMax` × `altoMax`; `abajo`, del suelo a su borde inferior. */
 zona: { ancho: 2, alto: 1.5, anchoMax: 3, altoMax: 1.9, abajo: 0.5 },
 /** El cruce al que se llega con una pared a mano (San Bernardo con Luna). */
 esquina: { cruce: 1071 },
 /** Tiempo pintando hasta la primera patrulla y hasta cada una de las siguientes. */
 primera: [15, 25] as [number, number],
 siguientes: [25, 40] as [number, number],
 /** Segundos desde el aviso hasta que el coche para enfrente y se bajan los dos policías. */
 aviso: 4,
 /** Velocidad del coche en m/s, en las calles peatonales, y a menos de `radioCruce` de donde para, que es a `para` metros de ti. */
 coche: { velocidad: 8, peatonal: 5, enCruce: 4, radioCruce: 15, frenada: 8, para: 4 },
 /** Cuánto recorre, como mucho, antes y después de parar. */
 ruta: 120,
 /** Hasta dónde ve quien va en el coche. */
 vista: 45,
 /**
  * Los policías a pie. Corren a `velocidad` durante `aguante` segundos y luego van aflojando hasta `cansado` (tú, a 6); el
  * segundo va a `segundo` veces eso y te corta el paso. Te pillan a `alcance` metros. Se rinden tras `sinVerte` segundos
  * sin verte o a los `maximo`; al perderte de vista aún saben por dónde has ido durante `intuye` segundos.
  */
 policia: { velocidad: 7.2, cansado: 5.4, aguante: 10, segundo: 0.96, vista: 35, alcance: 0.9, sinVerte: 4, intuye: 1.2, maximo: 30, reaccion: 0.8 },
 /**
  * Los transeúntes, a `lejos` metros del jugador como mucho. Cuanto más ancha la calle, más gente: `porMetro` de fachada a fachada, entre `min` y `max`. Andan a `andar` m/s. Te ven a `ve` metros, hasta `angulo` grados a cada lado de
  * hacia donde miran, y tardan `darseCuenta` segundos en notar que pintas o pegas; luego se quedan `visto` segundos mirándote y
  * deciden: `secreta` (tanto por uno) va a por ti, `llaman` tarda `llamar` segundos en avisar y el resto sigue su camino.
  */
 gente: { porMetro: 0.4, min: 2, max: 9, lejos: 48, andar: [1.1, 1.6] as [number, number], ve: 14, angulo: 75, darseCuenta: 0.8, visto: 1.5, llamar: 2.5, llaman: 0.19, secreta: 0.01 },
 /** Lo que te tienen en el suelo antes de terminar. */
 detencion: 3.2,
 /** Tras pillarte: segundos sin pintar, a cuántos metros a la redonda, y a qué distancia apareces. */
 vigilada: 45,
 radioVigilada: 60,
 reaparecer: [15, 25] as [number, number],
 maxTrazos: 300,
 /**
  * Las boquillas del spray, de la más fina a la más ancha: `grosor` en mm, `difuso` (cuánto del grosor es borde que se pierde), en cuántas `pasadas` se difumina,
  * `motas` por cada 100 mm y hasta qué distancia salpican (`salpica`, en radios), y `chorreo`, chorretones por metro.
  */
 boquillas: [
  { nombre: 'Fina', grosor: 20, pasadas: 4, difuso: 0.4, motas: 8, salpica: 1.6, chorreo: 0 },
  { nombre: 'Estándar', grosor: 50, pasadas: 6, difuso: 0.7, motas: 30, salpica: 1.4, chorreo: 0.35 },
  { nombre: 'Ancha', grosor: 110, pasadas: 9, difuso: 1, motas: 90, salpica: 1.2, chorreo: 1.3 },
 ],
};
