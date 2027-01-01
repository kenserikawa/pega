// Los valores de la POC de la patrulla, juntos para afinar la dificultad jugando. Metros y segundos, salvo que se diga.
/** Las veces que la patrulla viene en moto sin calor. */
const MOTO_SALE = 1 / 3;

/** Cómo es un suelo: ver `atmosfera`. */
export type Suelo = { pieza: [number, number]; junta: number; cara: number; varia: number; oscuraJunta: number; salteado: number; canto: number };

export const AJUSTES = {
 /**
  * El suelo y la noche. `pavimento`: false lo deja liso. `giro`: hacia dónde van las hiladas (grados; la dirección que más se repite en las calles del barrio).
  * De cada suelo: `pieza` (largo y ancho) y `junta`, en metros; y lo que oscurece (de 0 a 1) la `cara` de una pieza, lo que `varia` de una a otra y la línea de la junta
  * (`oscuraJunta`). Con `salteado`, solo varía esa parte de las piezas: son motas sueltas. `canto`: lo que oscurece el bordillo.
  * El dibujo se pierde cuando una pieza baja de `seVe` píxeles, del todo en el segundo.
  */
 atmosfera: {
  /** El cambio de día a noche: lo que tarda en bajar y lo ancho de su borde difuminado, en pantallas. */
  barrido: { ms: 1400, borde: 0.35 },
  pavimento: true, giro: 13, seVe: [4, 2] as [number, number],
  suelos: {
   adoquin: { pieza: [0.2, 0.1], junta: 0.014, cara: 0.1, varia: 0.1, oscuraJunta: 0.42, salteado: 1, canto: 0 },
   losa: { pieza: [0.6, 0.4], junta: 0.01, cara: 0.14, varia: 0.05, oscuraJunta: 0, salteado: 1, canto: 0.34 },
   asfalto: { pieza: [0.025, 0.025], junta: 0, cara: 0, varia: 0.13, oscuraJunta: 0, salteado: 0.07, canto: 0 },
   pintura: { pieza: [0.04, 0.04], junta: 0, cara: 0, varia: 0.2, oscuraJunta: 0, salteado: 0.05, canto: 0 },
  } as Record<'adoquin' | 'losa' | 'asfalto' | 'pintura', Suelo>,
  /**
   * La noche: lo que alumbran el cielo y la luna (en veces π, como de día el 1 y el 0,55), la parte de las ventanas encendidas, por cuánto se multiplica lo pintado
   * y lo pegado (rojo, verde y azul: la luz es azul y se compensa, para que se reconozca el color del bote), lo que se ven más los reflejos de los escaparates y las farolas: el radio del charco de luz y el del resplandor (m), la fuerza de cada uno y a qué distancia se pierden.
   */
  noche: { cielo: 0.62, luna: 0.22, ventanas: 0.3, pintado: [3, 2.6, 1.6] as [number, number, number], reflejo: 1.3, charco: { radio: 4.5, fuerza: 0.55 }, resplandor: { radio: 0.8, fuerza: 0.9 }, lejos: [80, 140] as [number, number] },
 },
 /** Si el mapa ampliado para el tiempo. Solo vale jugando en local: en el online el tiempo es de todos y no se para. */
 mapa: { paraElTiempo: true },
 /**
  * El menú. `cruce`: adonde baja «Jugar» la primera vez (#/3d/<cruce>). `paraElTiempo`: abierto en la calle es la pausa (patrulla, tráfico,
  * semáforos, gente y sonido parados); como con el mapa, en una partida con más gente no debe pararlo.
  */
 menu: { cruce: 1071, paraElTiempo: true },
 /** El panel de la obra y los ajustes: lo que tarda en abrirse o cerrarse y en pasar de página (ms); y si desde la pausa se puede volver al mapa. */
 libro: { abre: 350, pasa: 250, mapaDesdeLaPausa: true },
 /**
  * Lo que hay que haber hecho para ganar las skins de cada rareza (comun/skins.ts): `piezas` que han contado, mejor `racha` (la local o la de la
  * cuenta, la mayor) u `obras` cerradas. Sale de lo que ya se guarda: no hay nada nuevo que apuntar.
  */
 skins: { toy: { de: 'piezas', hace: 1 }, biter: { de: 'piezas', hace: 5 }, clean: { de: 'racha', hace: 5 }, fresh: { de: 'racha', hace: 10 }, king: { de: 'obras', hace: 1 } } as Record<'toy' | 'biter' | 'clean' | 'fresh' | 'king', { de: 'piezas' | 'racha' | 'obras'; hace: number }>,
 /**
  * La obra: el objetivo en local. Una pieza en cada calle de una lista, en orden; la primera obra tiene `primera` calles y las siguientes, `calles`.
  * Una pieza cuenta si lleva `metros` de trazo como poco y su pared está a `cerca` m o menos del borde de la calle que toca.
  */
 obra: { primera: 4, calles: 6, metros: 4, cerca: 10 },
 /**
  * El boceto que se repasa en la pared. La hoja (2 × 1,5 m) se compara por cuadraditos de `celda` mm, `columnas` × `filas`: vale el color que está a `margen` cuadraditos o menos.
  * Lo que se sale resta `resta` por cada parte, tras perdonar `perdon` de lo que ocupa el boceto. Está terminada desde `termina` (tanto por uno).
  * Una hoja vale con `metros` de trazo, si ocupa `ocupa` de los cuadraditos y no pasa de `trazos` ni de `bytes`.
  */
 boceto: { celda: 30, columnas: 67, filas: 50, margen: 2, perdon: 0.1, resta: 0.5, termina: 0.8, metros: 4, ocupa: 0.05, trazos: 120, bytes: 24_576 },
 /** El cuaderno: cuántas hojas (la primera, reservada para la pieza de la crew), lo que tarda en pasarse una (s) y si para el tiempo mientras se dibuja (solo en local). */
 cuaderno: { hojas: 4, pasa: 0.6, paraElTiempo: true },
 /** Las piezas a medias: a los `caduca` segundos de juego sin tocarlas las limpian (algo más del doble de cruzar el barrio en bici); en los últimos `avisa` parpadean. `tope`: a la vez. `seVe`: a cuántos metros se ve su boceto. */
 pendientes: { caduca: 600, avisa: 120, tope: 20, seVe: 12 },
 /** Lo que se pinta en una pared: `ancho` × `alto` como poco y, donde la pared da para más, hasta `anchoMax` × `altoMax`; `abajo`, del suelo a su borde inferior. */
 zona: { ancho: 2, alto: 1.5, anchoMax: 3, altoMax: 1.9, abajo: 0.5 },
 /**
  * El encuadre al pintar: la zona llega hasta `ancho` y `alto` de la pantalla (de 0, el centro, a 1, el borde), para que se vea pared alrededor;
  * la cámara se pone `deLado` grados a la derecha de la perpendicular (la mano que pinta no queda detrás del cuerpo) y `deArriba` por encima, mirando al centro de la zona.
  * El muñeco espera con el eje del cuerpo a `aparte` metros del borde de la zona, fuera de ella, hasta que se empieza a pintar.
  */
 pintar: { ancho: 0.76, alto: 0.52, deLado: 12, deArriba: 4, aparte: 0.4 },
 /**
  * La pintura de la calzada, en metros. `borde`: una raya de `ancho` a `margen` del bordillo. `plaza`: el ancho de la `raya` de las de aparcar, que van en las
  * bandas de bandasMalasana.ts. `eje`: trazo y hueco de la discontinua; la llevan las de doble sentido y las de `dosCarriles` m o más.
  * `detencion`: a `antes` de la cebra, si tiene un semáforo de coches a `semaforo` o menos. `flecha`: a `antes` de esa línea o, si no la hay, del cruce.
  */
 calzada: {
  borde: { ancho: 0.12, margen: 0.15 },
  plaza: { raya: 0.12 },
  eje: { ancho: 0.12, trazo: 2, hueco: 3, dosCarriles: 12 },
  detencion: { ancho: 0.4, antes: 0.6, semaforo: 20 },
  flecha: { largo: 3, ancho: 0.6, antes: 6 },
 },
 /** Al pintar, de lo que queda entre la cámara y la zona se ve `queda` (tanto por uno), hasta `margen` metros alrededor de ella y con un borde suave de `borde`. */
 despeje: { queda: 0.1, margen: 0.2, borde: 0.05 },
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
  * `talla`: lo que varía la estatura y la corpulencia de cada uno dentro de su silueta (tanto por uno, arriba o abajo).
  */
 gente: { porMetro: 0.4, min: 2, max: 9, lejos: 48, andar: [1.1, 1.6] as [number, number], ve: 14, angulo: 75, darseCuenta: 0.8, visto: 1.5, llamar: 6, llaman: 0.19, secreta: 0.01, talla: 0.035 },
 /**
  * Los gatos: uno `cada` tantos segundos, `aLaVez` como mucho, que aparece sin que lo veas entre `cerca` y `lejos` metros y cruza una calle con `calzada` metros de calzada o más y `ancho` de acera a acera como mucho.
  * No sale con un coche a menos de `coche` metros. Va a `paso` m/s, o a `corre` si huye: se aparta de ti a `aparta` metros. Al cruzar `mira` y se `sienta` tantos segundos. `zancada`, en metros.
  */
 gatos: { cada: [120, 240] as [number, number], aLaVez: 2, cerca: 9, lejos: 40, calzada: 2.5, ancho: 16, coche: 16, paso: 1.1, corre: 4.5, aparta: 2.5, mira: [1, 2.5] as [number, number], sienta: [5, 10] as [number, number], zancada: 0.45 },
 /**
  * Los perros: lleva uno de cada `deCada` transeúntes, hasta `maximo` a la vez, con `correa` metros de correa y a `lado` metros de las piernas. `cada` tantos segundos, si hay una `pared` a esos metros,
  * la `olfatea` un rato y su dueño espera. Corre como mucho a `corre` m/s. `zancada`, en metros.
  */
 perros: { deCada: 6.5, maximo: 3, correa: 1.3, lado: 0.6, cada: [9, 20] as [number, number], olfatea: [2, 4] as [number, number], pared: 1.25, corre: 3, zancada: 0.7 },
 /**
  * El carrito de bebé: uno de cada `deCada`, de uno en uno y solo donde en `hueco` metros a la redonda no hay calzada. Va a `delante` metros de quien lo empuja. Si chocas con él a la carrera o montado, vuelca en
  * `vuelca` segundos, suelta `latas` latas y `botes` botes de pintura (una vez) y su dueño lo levanta en `levanta`.
  */
 carrito: { deCada: 12, hueco: 1.2, delante: 0.85, vuelca: 0.35, levanta: 1.2, latas: 2, botes: 1 },
 /**
  * El barrendero: el primero sale a los `primera` segundos y los siguientes, `cada` tantos desde que se va el anterior. Anda a `andar` m/s, ve tus piezas a `cerca` metros, avisa y tarda en borrarlas `limpia` segundos,
  * y nunca antes de `avisa` desde el aviso. Hasta `porPasada` cada vez. En la calle compartida pasa, pero no borra.
  */
 barrendero: { primera: [150, 300] as [number, number], cada: [360, 600] as [number, number], andar: 0.8, cerca: 8, avisa: 12, limpia: 6, porPasada: 2 },
 /**
  * El turista: uno de cada `deCada`, de uno en uno. Fotografía tus piezas terminadas (con `metros` de trazo o más): apunta, salta el flash a los `flash` segundos y se va a los `dura`. Con `famosa` fotos la pieza es famosa.
  */
 turista: { deCada: 9, metros: 5, flash: 1.1, destello: 0.18, dura: 2.2, famosa: 5 },
 /**
  * El vecino del balcón: el de la primera planta más cercano a `junto` (la bajada a la calle), a menos de `busca` metros. Si pintas en su pared a menos de `cerca` metros de él, chilla a los `tarda` segundos y lo oye
  * la gente que esté a `oyen` metros; con `margen` segundos más pintando, llama. Si paras `olvida` segundos, se le pasa. Tras llamar, `descansa`.
  * Se dibuja a `seVe` metros, con la figura número `figura`.
  */
 vecino: { junto: [79.3, 223.6] as [number, number], busca: 90, cerca: 4, tarda: 1.5, oyen: 18, margen: 7, olvida: 5, descansa: 90, seVe: 70, figura: 3 },
 /**
  * Hablar con la gente: con quien tengas a `alcance` metros y a menos de `angulo` grados de donde miras. Contestan durante `dura` segundos. Ven tus gestos a `ven` metros: si bailas, para a aplaudir uno de cada `aplaude` (tanto por uno);
  * si saludas, devuelven el saludo `saludo` segundos, y con la policía detrás te `ignora` esa parte; si disimulas, la sospecha se les pasa `disimula` veces antes y quien no iba a llamar se va a la mitad de tiempo.
  * Una pieza tuya a medias a `amedias` metros la comenta `comenta` (tanto por uno) de los que pasan.
  */
 hablar: { alcance: 2.6, angulo: 60, dura: 2.6, ven: 8, aplaude: 0.4, saludo: 1.8, ignora: 0.5, disimula: 3, amedias: 7, comenta: 0.5 },
 /** Los demás jugadores: hasta cuántos se dibujan y a cuántos metros. */
 ajenos: { maximo: 12, lejos: 150 },
 /**
  * La policía que persigue a otros: se dibuja a `lejos` metros o menos, hasta `policias` policías y los `vehiculos` de otros tantos perseguidos. Al verla a `aviso` metros o menos, se avisa.
  * Su lata vale si quien la tira está a `tirador` metros o menos del policía. Tras ayudar, las latas vuelven a los `rellena` segundos de no haber ninguna persecución a `lejos` metros.
  * `mareo`: los segundos de más que se espera a ver parado a quien le has dado.
  */
 ayuda: { lejos: 150, policias: 6, vehiculos: 3, aviso: 60, tirador: 40, rellena: 5, mareo: 1 },
 /**
  * El cebo: a quien pinta a `ve` metros o menos de un policía que persigue a otro, y a su vista, se le echa encima. Solo si al otro se le ve con `retraso` ms o menos.
  * Si le dicen que no, vuelve a pedirse a los `repite` segundos; sin respuesta en `espera`, a ese no se le pide en `descansa`. Al cedido se le dibuja aquí `puente` segundos como mucho,
  * y pasa de un recorrido a otro en `ajuste`. Al acabar vuelve al coche si está a `casa` metros de camino o menos; si no, se va, y a los `seVa` segundos se quita.
  */
 cebo: { ve: 35, retraso: 1000, repite: 2, espera: 5, descansa: 30, puente: 3, ajuste: 0.5, casa: 150, seVa: 30 },
 /**
  * El público de un graffiti: quien te ha visto y no llama, y `curiosos` (tanto por uno) de los que pasan a `cerca` metros de uno ya hecho. Como mucho `aLaVez`.
  * Se quedan `piensa` segundos parados antes de ir, andan hasta `camino` metros, miran `mira` segundos (o hasta `espera`, si sigues pintando) y opinan durante `dura`.
  * De los que escupen, `aLaPared` (tanto por uno) lo hace en la pared.
  */
 publico: { curiosos: 0.25, cerca: 9, aLaVez: 3, piensa: 1, camino: 30, mira: 1.2, espera: 12, dura: 3, aLaPared: 0.5 },
 /**
  * El tráfico: como mucho `coches` a la vez, que aparecen entre `aparece` metros de ti (sin que los veas, o a `niebla` metros o más) y se quitan a más de `lejos`. Van a
  * `estrecha` m/s (30 km/h) o, en calles de `anchoAncha` metros o más, a `ancha` (50 km/h). `acelera` y `frena`, lo normal; `apura`, lo máximo (m/s²).
  * Al torcer, `haciaTi` es el tanto por uno de veces que eligen la calle que más se te acerca.
  * `rodar`, cómo se les ve moverse: las ruedas de delante tuercen hasta `tuerce` rad, la caja cabecea hasta `cabeceo` rad con una frenada de `frenada` m/s², y todo ello tarda `suave` s en asentarse.
  */
 trafico: { coches: 10, aparece: [45, 210] as [number, number], cerca: 110, niebla: 150, lejos: 230, seVa: 130, estrecha: 30 / 3.6, ancha: 50 / 3.6, anchoAncha: 10, acelera: 2.5, frena: 3.5, apura: 8, haciaTi: 0.7, rodar: { tuerce: 0.5, cabeceo: 0.022, frenada: 3.5, suave: 0.18 } },
 /**
  * La lata de spray, en segundos: lo que tarda en salir de la mochila (`saca`), en agitarse dos veces (`agita`) y en volver a ella (`guarda`);
  * lo que dura cambiarle el tapón al cambiar de boquilla (`tapon`) y bajarla y subir otra al cambiar de color (`cambio`).
  */
 lata: { saca: 0.36, agita: 0.5, guarda: 0.32, tapon: 0.34, cambio: 0.46 },
 /**
  * Las latas dentro de la mochila, tumbadas y en montón, con física: pesan, chocan entre ellas y con las paredes. Al cambiar cuántas lleva, la parte de atrás se transparenta (`deja`: su opacidad) durante
  * `abierta` segundos y tarda `abre` en ir y en volver. `caja`: el hueco (m, de delante atrás, de alto y de ancho), y `sitio`, el centro de su fondo desde el hueso del pecho (hacia delante y hacia arriba).
  * `rebote`: la velocidad que les queda al chocar; `roza`, lo que la pierden tocándose (1/s). Los tirones: `inclina`, m/s que se van por cada m/s que cambia el paso; `flota`, lo mismo al subir y caer el cuerpo;
  * `pisa`, m/s que bota la de arriba con una pisada a la carrera (las del fondo, `fondo` de eso); `sacude`, la última sacudida al parar tras correr a `corre` m/s o más; `empuja`, al salir una o no caber otra.
  * Entra una cada `entra` segundos, con la solapa levantada `boca` segundos. Con todas las que caben, corriendo o saltando se sale una a las `aguanta` sacudidas: una por pisada, `salto` por caída; se olvidan `calma` por segundo.
  */
 mochila: { deja: 0.2, abierta: 2.2, abre: 0.25, caja: [0.1115, 0.319, 0.248] as [number, number, number], sitio: [-0.1863, -0.144] as [number, number], rebote: 0.45, roza: 5, inclina: 0.12, flota: 0.5, pisa: 1.35, fondo: 0.2, sacude: 0.7, corre: 4, empuja: 0.6, entra: 0.25, boca: 0.4, aguanta: 7, salto: 2.5, calma: 0.5 },
 /**
  * El sonido: `volumen` general (de 0 a 1) y el `siseo` del spray, que va de `fina` Hz con la boquilla más fina a `ancha` con la más ancha,
  * con esa `fuerza`. El `paso`: el golpe seco de dos latas en la mochila, a `hz`, de `dura` segundos y con esa `fuerza`. Con una o ninguna suena solo la `suela`; con tres, el paso a
  * `lleno.paso` de su fuerza y, debajo, un golpe más grave que lo llena sin subirlo; y al asentarse, uno de `asienta` veces la del paso.
  * `gestos`: lo que se suben los pasos y lo de la lata, para que se oigan junto al spray y los efectos (la mezcla se mide con herramientas/mezcla.mjs). `radio`: lo fuerte que habla la de la policía, por debajo de la sirena.
  */
 sonido: { volumen: 0.5, paso: { hz: 480, dura: 0.026, fuerza: 0.7 }, suela: { hz: 220, dura: 0.032, fuerza: 0.8 }, lleno: { paso: 0.88, hz: 300, dura: 0.045, fuerza: 0.45 }, asienta: 0.8, siseo: { fina: 6200, ancha: 2600, fuerza: 0.36 }, gestos: 3, radio: 0.6 },
 /**
  * Los efectos grabados (assets/fx). `volumen`: el de cada uno, sobre el general; los ficheros vienen igualados, así que aquí se hace la mezcla. Un coche que te tira suena de `minimo` a 1 según lo fuerte
  * que dé, y si solo te aparta, a `roce`. En bici o patinete suena contra una pared al perder `choca` m/s de golpe. La sirena se oye la mitad a `mitad` metros y nunca menos de `lejos`; da una `vuelta` cada tantos segundos. `conCalor`: por cuánto se
  * multiplican esos `mitad` metros en cada nivel de calor. La `radio` de la policía se oye `desde` ese nivel, `cada` tantos segundos, la mitad a `mitad` metros y nada por debajo de `minimo`.
  * Quien llama a la policía suena `aVeces` (tanto por uno) y no más de una vez cada `cadaLlamada` segundos; el que te echa de un sitio privado, cada `cadaPrivado`.
  */
 efectos: {
  volumen: { 'cuerpo-a': 1, 'cuerpo-b': 1, seco: 0.5, 'esquinazo-a': 0.6, 'esquinazo-b': 0.6, ohno: 0.65, llamada: 0.28, sirena: 0.4, 'porra-a': 0.6, 'porra-b': 0.6, secreta: 0.42, privado: 0.55 },
  minimo: 0.5, roce: 0.3, choca: 2, mitad: 30, lejos: 0.3, vuelta: 4.001, conCalor: [1, 1, 1.6, 2, 2.5], radio: { desde: 2, cada: [5, 9] as [number, number], mitad: 18, minimo: 0.12 }, rotor: { mitad: 32, volumen: 0.9, hz: 420, palas: 13 }, aVeces: 0.5, cadaLlamada: 90, cadaPrivado: 20,
 },
 /**
  * Las latas que se tiran a la gente y a los policías que te persiguen a pie: llevas `lleva` por persecución, más las que cojas por la calle, hasta las que `caben` en la mochila; llegan a `alcance` metros a `velocidad` m/s,
  * dan si caen a menos de `radio` metros de uno y lo dejan aturdido `aturde` segundos (ni corre, ni te ve, ni te coge; un testigo olvida lo que ha visto, y con otra lata queda inconsciente). Entre una y otra, `entre` segundos.
  */
 latas: { lleva: 3, caben: 6, alcance: 14, velocidad: 17, radio: 1.4, aturde: 10, entre: 0.7 },
 /**
  * Las latas que hay por la calle: `aLaVez`, en la acera, entre `cerca` y `lejos` metros de ti y a `entre` metros o más una de otra; aparece una cada `cada` segundos, sin que la veas, y a más de `seVa` se quitan.
  * Se cogen al pasar a `alcance` metros. Si no cabe otra, se cae una: hasta que no te `aparta`s esos metros no se vuelve a coger. Contando las caídas, nunca hay más de `maximo`. Se dibujan a `tamano` veces el suyo.
  */
 latasCalle: { aLaVez: 4, cerca: 15, lejos: 60, entre: 14, cada: 4, seVa: 80, alcance: 0.7, aparta: 2, maximo: 10, tamano: 1.3 },
 /** La pizza que suelta la bici de reparto en un atropello: se quita a más de `seVa` metros. */
 pizza: { seVa: 40 },
 /**
  * Chocar con la gente, que ocupa `radio` metros contigo. A pie, desde `corre` m/s contra alguien lo dejas confuso `confunde` segundos, y sigues a `frena` de tu velocidad; en bici, desde `tumba` m/s
  * cae inconsciente, y sigues a `frenaBici`; más despacio, solo se aparta. Inconsciente, `inconsciente` segundos en el suelo y `levanta` en ponerse en pie. Al recuperarse no se acuerda de nada.
  * A los policías que te persiguen también se les tumba en bici, a `brinco` metros más, antes de que te cojan; los demás policías y las motos te paran.
  * Como mucho `cuerpos` caen a la vez con física; los demás, sin ella. Verte dar a alguien es como verte pintar, durante `delito` segundos.
  */
 topar: { radio: 0.5, corre: 4, tumba: 5, frena: 0.35, frenaBici: 0.25, confunde: 4, inconsciente: 12, levanta: 2.1, brinco: 0.25, cuerpos: 2, delito: 1.5 },
 /** El sprint, corriendo con stamina: a `velocidad` m/s, `dura` segundos. Se recarga entera en `recarga` segundos, tras `espera` sin correr. */
 stamina: { velocidad: 8, dura: 15, espera: 1, recarga: 6 },
 /**
  * Los atropellos, en km/h: por debajo de `empujon` solo te aparta y por encima de `muerte` te mata; entre medias cojeas `cojera` segundos a
  * `cojeando` m/s. De refilón (con la esquina) el golpe cuenta `refilon` veces.
  */
 atropello: { empujon: 10, muerte: 40, refilon: 0.6, cojera: 10, cojeando: 1.1 },
 /**
  * Colarse: la `reja` mide 2 m y se trepa en `trepar` segundos, desde `alcance` metros. `agachado`, a cuántos m/s se anda así;
  * te ven a `veAgachado` veces la distancia de siempre.
  */
 sigilo: { reja: 2, trepar: 1.5, alcance: 0.9, agachado: 1.2, veAgachado: 0.5 },
 /**
  * El vigilante de un recinto: hace la ronda a `ronda` m/s y corre a `corre`. Ve a `ve` metros, hasta `angulo` grados a cada lado; tarda en
  * notarte `darseCuenta` segundos de lejos y `deCerca` a menos de `cerca` metros. Se rinde tras `sinVerte` segundos. Si te echa, durante
  * `vigilado` segundos tarda la mitad en darse cuenta.
  */
 vigilante: { corre: 8, cansado: 5.6, ronda: 1.2, ve: 18, angulo: 60, darseCuenta: 1.2, deCerca: 0.4, cerca: 5, sinVerte: 6, vigilado: 45 },
 /**
  * Los guardias del metro. El de dentro es como el vigilante, más lento (`corre`, `cansado`); si alguien le avisa va a `acude` m/s, mira allí `mira` segundos y durante `avisado` te reconoce con verte.
  * Los de las entradas suben a `sube` m/s cuando te persiguen a menos de `cerca` metros, no se alejan más de `radio` de la escalera y te cogen a `alcance`; si te ven pintar a `ve` metros, avisan al de dentro.
  */
 guardia: { corre: 7.2, cansado: 5.4, acude: 3.4, mira: 6, avisado: 45, sube: 3.6, cerca: 40, radio: 3, alcance: 0.9, ve: 10 },
 /**
  * Las bicis: se cogen a `alcance` metros. Van a `velocidad` m/s y, corriendo con stamina, a `esprinta`. `rodada`: lo que acelera, frena y pierde sola (m/s²), y lo que
  * gira, `gira` rad/s como mucho y menos cuanto más deprisa (`agarre`, m/s² de lado); `radio`: los metros de la curva más cerrada.
  */
 bici: { alcance: 1.7, velocidad: 7.8, esprinta: 10.5, rodada: { acelera: 6, frena: 10, rueda: 2.5, gira: 4.5, agarre: 15, radio: 0.9 } },
 /** Los patinetes eléctricos: a 35 km/h sin gastar stamina, que mientras se recarga. Tardan más en coger velocidad y giran más abierto que las bicis. */
 patinete: { velocidad: 35 / 3.6, rodada: { acelera: 4.5, frena: 9, rueda: 1.5, gira: 4, agarre: 12, radio: 1 } },
 /**
  * Las motos de la patrulla: vienen dos en vez del coche `sale` de cada una de las veces, y siempre que vayas en bici. Corren a `velocidad`, sin cansarse, y te cogen a `alcance`
  * metros. El policía se baja a menos de `baja` metros de ti si vas a menos de `quieto` m/s, o si hay una reja en medio, y vuelve a por ella si te alejas más de `sube`. Van a `fila` metros una de otra.
  */
 moto: { sale: MOTO_SALE, velocidad: 7.8, alcance: 1.5, baja: 6, quieto: 4, sube: 20, fila: 3, rodada: { acelera: 6, frena: 11, rueda: 5, gira: 4.5, agarre: 15 } },
 /** Lo que te tienen en el suelo antes de terminar. */
 detencion: 3.2,
 /**
  * Jugar en alto, en metros. `planta`: lo que separa un nivel de pintar del siguiente. `caidaMortal`: caer eso o más mata. `cojea`: desde esa caída, sin llegar a la mortal, se cojea `cojera` segundos; las dos, solo si el vuelo empezó en lo alto. `apoyo`: el escalón que los pies suben andando de un tejado a otro.
  * `aviso`: a cuánto de un borde mortal se marca y suena el aire. `repisa`: un tejado más bajo con menos fondo que eso no para la caída: se pasa de largo. `entreSoplos`: segundos entre dos soplos de aire, como poco. `vistaAlta`: con los pies a más de eso sobre el suelo, la vista cuenta las alturas. `alcanceAlto`: si alguno de los dos está así de alto, un policía solo coge a quien tiene los pies a menos de eso por encima o por debajo de los suyos. `topeY`: lo más alto que se guarda algo pintado.
  * `sube`: m/s por una escalera; `rapel`: m/s colgado. `borde`: el escalón más alto entre tejados pegados que se trepa. `alero`: lo que sale una cornisa. `hombro`: por un alero, a cuánto de la fachada va la cámara. `anchoEscalera`: la fachada que ocupa una escalera según su tipo, donde no se pinta, no se pega ni se cuelga nadie; la de zigzag, el rellano y un margen a cada lado.
  * `rellano`: los de una escalera en zigzag, lo que salen de la fachada (`fondo`), lo que miden a lo largo de ella (`ancho`) y su grueso (`canto`). Debajo del primero quedan libres `libre` metros sobre la acera: por eso nunca está a menos de `minimo`.
  * `busca`: ms de cada fotograma para mirar si de donde se está en lo alto se puede salir.
  * `escaleras` y `aleros`, elegidos a mano: en qué tramo de qué edificio, en qué `s` (o de `s0` a `s1`), de qué `tipo` es la escalera (de incendios, en zigzag con rellanos, o vertical, de gato; por defecto, vertical hasta tres plantas) y, los aleros, a qué `y` del pie de la pared.
  */
 vertical: {
  planta: 3.2, caidaMortal: 9.6, apoyo: 0.3, aviso: 1, repisa: 2, entreSoplos: 4, vistaAlta: 2.5, alcanceAlto: 1.5, topeY: 150, sube: 1.6, rapel: 2, borde: 2, alero: 0.4, hombro: 1.1, sobreAlero: 1.5, anchoEscalera: { zigzag: 3, vertical: 1.2 },
  /**
   * La cámara del que cuelga: se aleja `lejos` metros más que andando y `porMetro` más por cada uno de altura, hasta `tope`, y baja la vista lo justo (`cabeceo` grados como mucho)
   * para que el suelo a `suelo` metros de la pared salga en la mitad de abajo de la pantalla (0, el centro; 1, el borde): a `bajo` desde la acera, y `sube` más arriba por metro de altura, hasta `alto`.
   */
  colgado: { lejos: 1.2, porMetro: 0.25, tope: 3, suelo: 1, bajo: 0.9, sube: 0.025, alto: 0.5, cabeceo: 62 },
  /** Las rayas de los niveles, junto a la cuerda: a cuánto de ella empiezan, lo que miden, lo que sale la del nivel en que se está más que las otras, su borde oscuro y lo que se separa del suelo la de abajo. En metros. */
  marcas: { aparte: 0.5, largo: 0.55, grueso: 0.09, fondo: 0.09, mas: 0.25, borde: 0.035, pie: 0.25 },
  /** Al pintar colgado, lo que se ve de la cuerda donde tapa la zona (tanto por uno): lo justo para verla llegar a la mano, con la pintura debajo. Lo demás se aclara hasta `despeje.queda`. */
  caboAlPintar: 0.4,
  rellano: { fondo: 1, ancho: 2.5, canto: 0.14, libre: 2.2, minimo: 2.6 },
  cojea: 1.6, cojera: 10, busca: 2,
  escaleras: [
   { edificio: 'catastro:0050302VK4705A_part3', tramo: 6, s: 16, tipo: 'vertical' }, // 1 · Travesía de la Parada
   { edificio: 'catastro:0053307VK4705C_part2', tramo: 2, s: 6.5, tipo: 'vertical' }, // 2 · Amaniel
   { edificio: 'catastro:0353628VK4705C_part1', tramo: 1, s: 13, tipo: 'zigzag' }, // 3 · Marqués de Santa Ana
   { edificio: 'catastro:0557106VK4705H_part4', tramo: 3, s: 11.5, tipo: 'zigzag' }, // 4 · Manuela Malasaña
   { edificio: 'catastro:9755106VK3795F_part1', tramo: 4, s: 24.5, tipo: 'zigzag' }, // 5 · Travesía del Conde Duque
   { edificio: 'catastro:9758501VK3795H_part6', tramo: 0, s: 25, tipo: 'zigzag' }, // 6 · Santa Cruz de Marcenado
   { edificio: 'catastro:0451716VK4705A_part4', tramo: 1, s: 7, tipo: 'zigzag' }, // 7 · Puebla
   { edificio: 'catastro:0157402VK4705G_part3', tramo: 2, s: 5, tipo: 'zigzag' }, // 8 · San Bernardo
   { edificio: 'catastro:0456201VK4705E_part2', tramo: 1, s: 8.5, tipo: 'zigzag' }, // 9 · Calle de Ruiz
   { edificio: 'catastro:9856901VK3795F_part1', tramo: 1, s: 13, tipo: 'zigzag' }, // 10 · Calle del Conde Duque
   { edificio: 'catastro:9956501VK3795F_part2', tramo: 3, s: 3.5, tipo: 'vertical' }, // 11 · Calle de Quiñones
   { edificio: 'catastro:9852301VK3795D_part69', tramo: 25, s: 4.5, tipo: 'zigzag' }, // 12 · Calle del Maestro Guerrero
   { edificio: 'catastro:0257905VK4705G_part5', tramo: 3, s: 8.5, tipo: 'zigzag' }, // 13 · Calle de Manuela Malasaña
   { edificio: 'catastro:0053302VK4705C_part3', tramo: 5, s: 4.5, tipo: 'vertical' }, // 14 · Calle de Noviciado
   { edificio: 'catastro:0052404VK4705C_part8', tramo: 17, s: 13.5, tipo: 'zigzag' }, // 15 · Calle de San Bernardo
   { edificio: 'catastro:0254807VK4705C_part3', tramo: 1, s: 9, tipo: 'zigzag' }, // 16 · Calle de Santa Lucía
   { edificio: 'catastro:0352905VK4705C_part8', tramo: 1, s: 10, tipo: 'zigzag' }, // 17 · Calle de la Madera
   { edificio: 'catastro:0652216VK4705D_part9', tramo: 1, s: 8, tipo: 'vertical' }, // 18 · Calle de Colón
  ] as { edificio: string; tramo: number; s: number; tipo: 'zigzag' | 'vertical' }[],
  aleros: [
   { edificio: 'catastro:0353631VK4705C_part1', tramo: 1, s0: 0, s1: 11.26, y: 12.8 }, // A · Marqués de Santa Ana
   { edificio: 'catastro:0353601VK4705C_part1', tramo: 1, s0: 0, s1: 6.16, y: 12.8 }, // B · Marqués de Santa Ana
   { edificio: 'catastro:0557105VK4705H_part2', tramo: 1, s0: 0, s1: 12.6, y: 19.2 }, // C · Manuela Malasaña
  ] as { edificio: string; tramo: number; s0: number; s1: number; y: number }[],
 },
 /**
  * El calor, de 0 a `maximo`: baja uno cada `enfria` segundos sin persecución y `limpio` al terminar una pieza de `limpioMetros` pintados o más sin que te vean, una vez entre dos persecuciones. En cada nivel, `espera` multiplica
  * lo que tarda la siguiente patrulla; `vista` es la del coche; `sinVerte`, la de los policías; `motos`, las veces que vienen en moto; `vigilada`, el radio en metros. El 0 es la patrulla sin calor.
  */
 calor: {
  maximo: 4, enfria: 90, limpio: 2, limpioMetros: 6,
  niveles: [
   { espera: 1, vista: 45, sinVerte: 4, motos: MOTO_SALE, vigilada: 60 },
   { espera: 0.85, vista: 50, sinVerte: 5, motos: MOTO_SALE, vigilada: 70 },
   { espera: 0.7, vista: 55, sinVerte: 6, motos: 0.37, vigilada: 80 },
   { espera: 0.55, vista: 60, sinVerte: 7, motos: 0.41, vigilada: 90 },
   { espera: 0.45, vista: 65, sinVerte: 8, motos: 0.45, vigilada: 100 },
  ],
 },
 /**
  * El helicóptero del calor 4, en metros: sale a `lejos` y llega en `aviso` segundos, a `alto` sobre tus pies; encima, va a `sigue` m/s hacia lo último que saben de ti y te alumbra hasta a `vista`. Al acabar la persecución se aleja igual que llegó.
  * Su policía baja por la cuerda a `baja` m/s (despacio: tiene que darte tiempo a bajar en rapel del tejado más alto), a `aparte` de ti como poco y a `cerca` de la escalera como mucho. `busca`: los segundos que hay, antes de anunciar nada, para confirmar que tienes salida; si no, vienen por la calle.
  */
 helicoptero: { lejos: 150, alto: 18, sigue: 4, vista: 60, baja: 1.5, aparte: 2, cerca: 8, busca: 1 },
 /** La regla de la calle (huecos.ts): de donde puedes acabar, puedes volver a la calle. */
 calle: {
  /** La red de seguridad. `espera`: s sin poder salir antes de sacarte a la calle; `cerca`: m; lo que te mueve menos que eso es solo apartarte de una pared, sin aviso ni cuenta. `prisa`: ms por fotograma para acabar de mirarlo cuando ya se lleva `espera` segundos mirando (hasta entonces, `vertical.busca`). */
  red: { espera: 3, cerca: 1.5, prisa: 8 },
 },
 /**
  * El extintor de pintura (extintor.ts). Montarle la válvula son `montaje` segundos quieto y `recarga`, cargarle un bote, que da `bote` metros de trazo; en él caben `botes`. La válvula y el bote ocupan en la mochila sus `espacios` (el extintor, ninguno: va colgado).
  * El chorro llega a `alcance` metros, de alto y de distancia a la pared; la pieza, de `altoMin` a `altoMax` de alto y hasta `anchoMax` de ancho, con un chorro de `grosor` mm, y el trazo se corta cada `trozo` metros. Llevándolo se anda a `paso` veces el paso; el que se deja en el suelo se vuelve a coger solo tras alejarse `rearmar` metros.
  * `camara` (lejos.ts): con `hueco` metros libres detrás, y `calle` contando también los que hay hasta la pared, se ve de lejos, a `aleja` como mucho del muñeco, subiendo `sube` por cada metro desde los `ojos` y hasta a `deLado` grados de la pared; con menos, por sus ojos, que retroceden hasta quedar a `pared` metros de la pared si hay sitio. La pieza y el muñeco caben entre `lados`, `arriba` y `abajo` de la pantalla (de 0, el centro, a 1, el borde: abajo están los colores). `brazo`, a qué distancia del hombro queda la mano que apunta; `tapa`, lo que se ve de la gente que pasa por delante.
  * `mano`, la que se ve por los ojos: en qué punto de la pantalla (`en`), a cuántos metros de la cámara (`fondo`), a qué `escala` y cuántos metros se mece.
  * Lo que no cabe se mira girando la cámara a `sube` m/s, también sola al pintar a menos de `borde` de la pantalla de su filo; `pixeles`, el tope de cada hoja. Con `terminada` metros de trazo la pieza se da por terminada; los testigos te ven a `ve` veces la distancia.
  * `alcanza`, los segundos que tarda la vista en llegar adonde se la manda. `cadera`: dónde cuelga del muñeco, desde la pelvis.
  * `chorro`, lo que lo distingue de la boquilla ancha del spray: tantas veces sus `motas` y en un cono `salpica` veces mayor, `chorreo` chorretones por metro, con su `largo` y su `ancho` en mm (lo mínimo y lo que se le suma), y el borde `sucio` (lo que se desvían de él las manchas, en radios): en cada tirada y a cada lado cae una mancha `borde` de cada vez, que tapa `alfa`. El que sigue a otro empieza a `salto` radios de donde acabó: con menos se nota el disco, con más se estrecha.
  * `botesCalle`, los botes por la calle (como `latasCalle`). La válvula se dibuja a `tamanoValvula` veces el suyo: con sus 8 cm no se vería al pasar; el extintor, a `tamanoExtintor`, igual en el suelo que a cuestas y en la mano, para que no cambie al cogerlo (solo encoge al suyo mientras se monta o se carga). Lo que no se mueve (válvulas y extintores) vuelve a los `vuelve` segundos; hay `sitios` extintores en el mapa, a `separados` metros o más uno de otro.
  * `animacion`: el muñeco al montar y al cargar (poses.ts y manosExtintor.ts). `entra` y `sale`: la parte de la labor en que deja su postura y vuelve a ella; `suelta`: los segundos que tarda en volver a ella si se cancela; `giro`: los grados que se vuelve respecto a la cámara, para que no lo tape la espalda; `rodea`, lo que se aparta del cuerpo el extintor de camino; `saca`: cuándo empieza a salir de la mochila lo que lleva en la mano y cuándo ha vuelto del todo; `pared`: los metros libres que necesita a ese lado, y si no los hay se pone al otro. `fases`, en partes de la labor, cuándo empieza y acaba cada cosa: al montar, `pone` la válvula en la boca, la mano entra a dar vueltas (`gira`) y lo deja (`suelta`), la `rosca` baja, y da el apretón (`aprieta`) y `afloja` hasta que se levanta; al cargar, `vuelca` el bote, `vierte` y lo `endereza`.
  *  Los brazos van en grados, [brazo, codo, abre]. Al montar, la izquierda sujeta y la derecha va de `arriba` a la `boca`, donde da `vueltas`: `radioX` y `radioZ` son lo que cambia el brazo a un radio por delante y por la derecha, y `muneca`, lo que se tuerce.
  *  Al cargar, de `alto` a `vierte`, con un `vaiven` del brazo `veces` veces. En metros, desde los pies o desde el puño: `suelo`, dónde se apoya el extintor; `alto`, el de su boca; `rosca`, lo que baja la válvula; `agarre`, el extintor desde la izquierda; `asido`, por dónde se coge el bote. `vuelca` y `haciaDentro`, los grados que se inclina. `chorro`: el radio de la pintura que cae y, en partes de la labor, lo que tarda en llegar abajo y en cortarse (`cae`).
  * `sale`, en metros: lo que separa de la fachada a lo de un `porton` y a lo de un `portal`; hasta cuántos del medio de la calle se busca portal o acera (`cerca`), y hasta cuántos más allá de su borde un sitio es de esa calle (`margen`).
  */
 extintor: {
  montaje: 2.5, recarga: 4, bote: 40, botes: 2,
  espacios: { lata: 1, valvula: 1, bote: 2 },
  alcance: 8, altoMin: 2.4, altoMax: 6, anchoMax: 6,
  grosor: 240, trozo: 3,
  paso: 0.85, rearmar: 2,
  camara: { hueco: 3, calle: 5.5, aleja: 8, sube: 0.32, deLado: 40, ojos: 1.6, pared: 4, lados: 0.86, arriba: 0.84, abajo: 0.41, brazo: 0.57, tapa: 0.3 },
  mano: { en: [0.5, -0.36], fondo: 0.36, escala: 0.8, balanceo: 0.004 },
  sube: 2, borde: 0.15, alcanza: 0.08, cadera: [-0.1, -0.54, -0.225] as [number, number, number],
  chorro: { motas: 2, salpica: 2.5, chorreo: 1000 / 350, largo: [150, 450], ancho: [12, 18], sucio: 0.4, borde: 1 / 3, alfa: 0.45, salto: 1 },
  pixeles: 1_600_000,
  terminada: 20, ve: 1.5,
  botesCalle: { aLaVez: 2, cerca: 15, lejos: 60, entre: 14, cada: 8, seVa: 80, alcance: 0.7, aparta: 2, maximo: 6, tamano: 1.3 },
  animacion: {
   entra: 0.12, sale: 0.12, suelta: 0.2, giro: 100, rodea: [0.1, 0, -0.12], saca: [0.02, 0.98], pared: 0.45,
   montar: {
    tronco: 34, nuca: -14, sujeta: [23.5, 0, -21], arriba: [21, 142, 53], boca: [-16, 105.5, -9.5], radioX: [16, -11.5, 3.5], radioZ: [0.5, 4, 18.5], vueltas: 3, muneca: 35, aprieta: 9,
    suelo: [0.4, 0, 0.1], alto: 0.5, rosca: 0.03, valvula: [0, -0.13, 0],
    fases: { pone: [0.15, 0.24], gira: [0.22, 0.3], rosca: [0.26, 0.76], suelta: [0.72, 0.78], aprieta: [0.77, 0.82], afloja: 0.84 },
   },
   recargar: { tronco: -2, nuca: 4, sujeta: [16, 50.5, -5], alto: [108.5, 89, 38], vierte: [74, 101.5, 22], vaiven: [7, -3, 1.5], veces: 3, agarre: [0.04, -0.2, 0.095], asido: 0.11, vuelca: 150, haciaDentro: 35, vaivenBote: 10, chorro: 0.019, cae: 0.04, fases: { vuelca: 0.24, vierte: [0.4, 0.8], endereza: 0.9 } },
  },
  tamanoValvula: 2, tamanoExtintor: 1.25, vuelve: 180, sitios: 12, separados: 60, sale: { porton: 0.8, portal: 0.6, cerca: 30, margen: 1.5 },
 },
 /** Tras pillarte: segundos sin pintar, a cuántos metros a la redonda, y a qué distancia apareces. */
 vigilada: 45,
 radioVigilada: 60,
 reaparecer: [15, 25] as [number, number],
 /**
  * Las comisarías y los hospitales (sedes.ts): sales de una a más de `lejos` metros de donde te cogieron, con esas `latas`; del hospital, cojeando `cojera` segundos.
  * `lata`: entre cuántos metros queda la que te espera al salir de comisaría. El `rotulo`, en metros, con el centro a `y`.
  */
 sedes: { lejos: 60, latas: { comisaria: 0, hospital: 1 }, cojera: 10, lata: [3, 8] as [number, number], rotulo: { ancho: 2.4, alto: 0.5, y: 3.2 } },
 /** El calabozo (calabozo.ts): con cuántas `detenciones` en el día, que es el de Madrid, no se vuelve a la calle hasta medianoche. */
 calabozo: { detenciones: 3 },
 /** La ficha que se comparte (expediente.ts). `multa`: en euros, siempre la misma. */
 expediente: { multa: 600 },
 maxTrazos: 300,
 /**
  * La vida de la calle (árboles y mobiliario): los árboles se dibujan hasta `vista` metros de donde se hizo; hasta `sombra`, con todo su detalle,
  * los muebles y dando sombra (el mapa de sombras no llega más lejos); se rehace al andar `paso` metros. Al bajar a la calle se espera al fichero `espera` segundos como mucho.
  Mientras se pinta o se pega no se dibujan
  * los coches aparcados a menos de `aparta` metros del sitio: taparían la pared a la cámara.
  */
 vida: {
  vista: 130, sombra: 75, paso: 15, espera: 2.5, aparta: 6,
  /**
   * Lo que cambia de un árbol a otro, además de la escala y el porte: el `tronco` mide entre esas veces el de su talla y se `inclina` hasta esos radianes;
   * `otroBulto`, cuántos (tanto por uno, por talla) llevan un bulto más en la copa; `ramas`, a cuántos se les ven dos ramas de cerca;
   * `tonos`, cuántos tienen la copa clara y cuántos gris (el resto, azul): los tres son de la paleta.
   */
  arboles: { tronco: [0.82, 1.22] as [number, number], inclina: 0.1, otroBulto: [0.15, 0.25, 0.25], ramas: 0.5, tonos: [0.6, 0.28] },
  /**
   * Las palomas: hasta `bandadas` a la vez, de `min` a `max` cada una y nunca más de `maximo`; se posan junto a un banco, una fuente o un
   * árbol a entre `cerca` y `lejos` metros de quien anda, donde no se vea. Echan a volar si alguien se acerca a `susto` metros (a
   * `sustoCorriendo` si llega a `corriendo` m/s o más): el vuelo dura `vuelo` segundos y `sube` metros, y hasta pasado un `descanso`
   * (entre dos tiempos, en segundos) no baja otra bandada.
   */
  palomas: { bandadas: 3, min: 3, max: 7, maximo: 21, lejos: 40, cerca: 12, susto: 3.5, sustoCorriendo: 5, corriendo: 4, vuelo: 2.5, sube: 14, descanso: [8, 20] as [number, number] },
 },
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
