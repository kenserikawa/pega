# Crews

Aprobado por Ken el 30-12-2026, sin espera para cambiar de crew. Rama `crews`, desde `main` (`b77e832`). Lo marcado con **(C)** es propuesta de Claude, a corregir.

## Para qué

En el online hoy se pinta junto a otros, pero nada enfrenta a unos con otros. Las crews son lo que lo diferencia del juego en local: bandos que se pelean las calles del barrio.

## Decidido con Ken

- Solo en el online. En local se juega solo, sin crews, como hasta ahora.
- En el online siempre se sale a la calle perteneciendo a una crew.
- Compiten por paredes y zonas, cada una con sus colores.
- El cálculo de las calles lo lleva el servidor, y el backend gasta lo mínimo: las menos llamadas posibles.
- Cinco para empezar, con siglas underground, y una lista que se pueda editar para añadir o quitar:

| Crew | Significa | Color (C) |
|---|---|---|
| ZERO | Zonas Entintadas, Rebeldes, Ocupadas | negro `#16151c` |
| ASCO | Anarquía, Sprays, Calle, Odio | verde, bote nuevo |
| DIRT | Dañamos, Incendiamos, Rompemos, Tumbamos | coral `#f96358` |
| GUNS | Guerrilla Urbana Nocturna de Sprays | violeta `#d46bff` |
| HOOD | Hartos, Odiando Orden Dominante | cian `#4adbd7` |

- Cada crew tiene su pieza, en la hoja reservada del cuaderno, que se puede pintar desde el primer minuto (decidido con el cuaderno).

## Cómo se juega

1. **Elegir crew.** La primera vez que se entra al online, después del apodo, sale «Elige tu crew»: siglas, significado, color, su pieza y cuánta gente tiene. Sin elegir no se entra.
2. **Pintar.** El cuaderno abre la primera hoja con la pieza de la crew. No se edita. Valen también las hojas propias: cualquier pieza terminada cuenta para la crew.
3. **Terminar.** Al 80 %, la pieza se firma sola con las siglas en el color de la crew, abajo a la derecha. Así se ve en la pared de quién es. Sale «Pieza terminada» y cómo va la calle: «Calle del Pez: GUNS 2, ASCO 4».
4. **Ganar una calle.** La calle es de la crew con más piezas en pie. Se tiñe en el minimapa y en el mapa ampliado, con la inicial de la crew.
5. **Pisar.** Al tapar una pieza ajena deja de contar. Con una pieza terminada encima, la pared es tuya; a mano alzada, solo la pierden.
6. **Avisos.** «La calle del Pez es de GUNS» a los de la crew que la gana y a los de la que la pierde. A los demás se les tiñe el mapa sin aviso.

```
┌ Elige tu crew ─────────────────────────────────────────┐
│ ■ ZERO  Zonas Entintadas, Rebeldes, Ocupadas     12    │
│ ■ ASCO  Anarquía, Sprays, Calle, Odio             4    │
│ ■ DIRT  Dañamos, Incendiamos, Rompemos, Tumbamos  7    │
│ ■ GUNS  Guerrilla Urbana Nocturna de Sprays       9    │
│ ■ HOOD  Hartos, Odiando Orden Dominante           5    │
│                              ┌──────────────┐          │
│                              │  (su pieza)  │  Entrar  │
└────────────────────────────────────────────────────────┘
```

## Reglas

### La crew

- **(C)** Se elige libremente. No se reparte a la fuerza; la cuenta de gente deja ver cuál necesita manos.
- Se puede cambiar cuando se quiera, desde «Tu crew» en el menú, donde hoy está «Crear grupo». Todo lo hecho para una crew se queda en ella para siempre (Ken): las piezas y las calles no se van con quien se cambia. No se puede cambiar con trazos sin enviar: el botón lo dice y espera. Al cambiar, las piezas de crew a medias se cierran como estén, y las de hojas propias siguen y se firman con la crew nueva.
- **(C)** Ganar calles da color y nada más: ni premios ni puntos, de momento.

### Editar la lista

- Las crews van en un fichero, `source/src/comun/crews.ts`, que usan la web y el servidor: `id`, siglas, significado, color, pieza y `activa`.
- **Añadir**: una entrada nueva y publicar web y servidor. No hay que tocar la base de datos.
- **Quitar**: `activa: false`, sin borrar la entrada. Sus calles quedan libres, lo pintado sigue en la pared y a su gente se le pide elegir otra al entrar.
- El `id` no cambia nunca ni se reutiliza. Siglas, significado, color y pieza sí se pueden cambiar.
- **(C)** Se edita en el fichero y no desde el juego: así no cuesta ninguna llamada, y cada pieza se prueba antes de salir.

### La pieza de la crew

- Es un boceto como los demás (2 × 1,5 m, los mismos límites): las cuatro siglas, en dos colores como mucho y con 25 trazos o menos. Todas tienen que costar parecido: entre la más corta y la más larga, no más de un 25 % de metros de trazo.
- **(C)** El carácter: ZERO, firma cruda de trazo grueso; ASCO, letras que chorrean; DIRT, letras rotas que chocan; GUNS, letras afiladas; HOOD, bloques pesados. Las dibuja Claude y Ken las ve antes de publicar.
- En local, la primera hoja dice «En el online, la pieza de tu crew».

### Los colores

- El verde es un bote nuevo, el octavo, para todos, también en local.
- El amarillo sigue siendo solo para lo jugable. El coral se comprueba en el mapa junto al rojo de la alerta; si se confunden, se ajusta el tono en el mapa.
- El color nunca va solo: en el mapa lo acompaña la inicial. Dos crews activas no pueden tener la misma, y un test lo comprueba.

### La calle y la pared

- La calle de una pieza es la del eje más cercano, con la cuenta que ya usa el minimapa (`calleEn`). Se calcula una vez, al terminarla. Lejos de una calle con nombre, la pieza no cuenta. Hoy hay 101 calles con pared.
- Una pieza terminada está **en pie** hasta que pasa una de estas tres cosas **(C)**:
  - Se termina otra encima, de cualquier crew, y sus zonas (2 × 1,5 m) coinciden en la mitad o más. Cae siempre, aunque la de abajo se vea entre las letras. Así, la pared es de la última y repetir la pieza en el mismo sitio no suma.
  - Se ve menos de la mitad de los cuadraditos que tenía al terminarse. Se mide con la rejilla del cuaderno. Tapa cualquier trazo posterior a la firma que no sea de quien la pintó, vaya o no con el mismo id de pieza, porque hoy pintar a mano alzada sobre una pieza se guarda dentro de ella. Los retoques propios en la misma pieza no la tapan.
  - Se borra, o se va del cuadro por estar lleno, más de la mitad.
- **(C)** Lo que cae no se levanta. Si después se borra lo que la tapaba, la pieza se vuelve a ver, pero no cuenta: hay que pintar otra. Así el servidor olvida las caídas y no tiene que volver a medir.
- Pósters y pegatinas no tapan **(C)**.
- La calle es de la crew con más piezas en pie; una basta. En un empate la conserva quien la tenía, si está entre los empatados. Si no, queda sin dueño hasta que alguien desempate.
- Que una pieza caiga no quita racha, récord ni obra a quien la pintó: eso ya contó, como hasta ahora.
- **(C)** Las calles no caducan ni hay temporadas.

## Cómo se monta

### Enfoques

1. **El servidor de la calle lleva la cuenta (elegido por Ken).** Ya recibe cada trazo, conoce las calles y sabe de quién es cada marca. Todos ven lo mismo al momento. Hay que ampliar el protocolo.
2. **Supabase lleva la cuenta.** Se podría ver sin entrar, pero cada web tendría que preguntar cada cierto tiempo, y lo pintado y el marcador podrían no coincidir.
3. **Cada navegador lo calcula.** Descartado: solo recibe los cuadros de alrededor, no todo el barrio.

### Qué viaja y qué cuesta

| Momento | Mensajes | Base de datos |
|---|---|---|
| Entrar | Uno del servidor, con los dueños de las calles que lo tienen | La crew viene en la lectura del perfil que ya se hace |
| Pintar | Ninguno nuevo | Nada, si no se tapa una pieza terminada |
| Terminar | La firma, que es una marca más y lleva dentro el «terminada» | La marca, como todas, y una fila: la de la calle |
| Cae una pieza | Ninguno | Una fila: la de su calle |
| Cambia el dueño | Uno a cada conectado | Va en la misma fila |
| Elegir crew | Ninguno al servidor de la calle | En Supabase, una lectura al abrir la lista y una escritura al elegir |

Nadie pregunta cada cierto tiempo.

- **La firma.** Las siglas en un solo trazo continuo, para que sea una única marca. Lleva un campo opcional `fin`: la crew y los ids de las piezas del intento (la suya y sus capas). Va por la cola que ya existe, detrás de los trazos de la pieza: si se corta la red, se reintenta, y repetirla no cuenta dos veces. Quien mira ese cuadro la recibe como cualquier trazo.
- **Lo que comprueba el servidor antes de contarla:** que la crew es la de quien la manda, que esas piezas son suyas, están en la misma pared y no han contado ya, que suman 4 m de trazo y el 5 % de los cuadraditos y que esa persona no pasa de 60 piezas terminadas en la hora. No se pide un tiempo mínimo entre dos: tras un corte de red salen seguidas de la cola y se perdería alguna buena. Si algo no cuadra, la firma se guarda como un trazo normal y no cuenta.
- **Lo que el servidor no sabe** es si se parece al boceto: eso lo dice el navegador. Alguien con maña podría dar por buena una pieza mala. Se acepta para empezar.
- **Guardado.** Una tabla nueva en el objeto de la zona, con una fila por calle: su dueño y sus piezas en pie. Se lee una vez cada vez que despierta (101 filas como mucho) y se queda en memoria.
- **Al llegar un trazo** solo se mira, en memoria, si toca alguna pieza terminada de esa misma pared. Casi nunca la hay, y entonces no se calcula nada.
- **La respuesta** a quien termina lleva cómo queda la calle. Los demás solo saben quién manda, no por cuántas: avisar de cada pieza costaría un mensaje por persona.
- **Supabase.** Migración `0003`: columna `crew` en `perfiles`, que cada cual cambia solo en su fila, como el apodo, y una función que da cuánta gente hay en cada una. La base solo comprueba el formato del id; si la crew existe y está activa lo comprueba el servidor al entrar.
- **Protocolo.** `VERSION` pasa a 4 y hay un motivo nuevo para no dejar entrar: sin crew o con una retirada. Con el servidor sin cuentas (el de clave, para pruebas) no hay crews y todo sigue como hoy.
- **Orden al publicar:** migración, servidor y web. Entre el servidor y la web, quien tenga la web antigua abierta tendrá que recargar.

### En la web

- El teñido se dibuja en el minimapa y el mapa ampliado con los ejes de las calles, y solo se rehace al cambiar un dueño. No puede costar fotogramas: se mide contra `main`.
- La pantalla de elegir y «Tu crew» van con el resto del menú, en escritorio y en móvil.

## Fuera de esto

Crews creadas por jugadores, chat, premios, temporadas, marcador de crews, ver de qué crew es cada persona por la calle, teñir la maqueta desde el aire y rivales en local.

## Etapas

1. **Tu crew:** la lista, el bote verde, las piezas, elegir y cambiar, la hoja del cuaderno y la firma en la pared.
2. **Las calles:** la cuenta en el servidor, el mapa teñido y los avisos.

Se publican juntas: la firma y la cuenta cambian el protocolo, y así se cambia una sola vez.

## Cómo se comprueba

- Tests puros: la lista (iniciales, siglas y pieza de cada crew), en pie o caída, dueños y empates, retirada de una crew.
- Tests del servidor: firma repetida, ajena, sin pintura o de otra crew; caída por pisar, por borrar y al llenarse un cuadro; dormir y despertar; y cuántas filas y mensajes gasta cada caso de la tabla.
- Partida local con dos cuentas y tres navegadores, en 1280 × 720 y 390 × 844: elegir, pintar la pieza, ganar una calle, perderla y cambiar de crew. Sin errores de consola.

## A cargo de quien lo programe

El tono del verde, el dibujo exacto de cada pieza y de cada firma, cómo se tiñe la calle, los textos menores y los nombres de tablas, campos y funciones.

## Tras la revisión (30-12)

- La firma solo cuenta si va en el mismo sitio que las piezas que cierra y con las medidas de un boceto; firmar lo de otra persona no le cierra su pieza.
- Una firma que llega tarde no tumba lo que se terminó encima después, ni levanta lo que ya se ve menos de la mitad.
- La crew la dice el servidor al entrar (en el mismo mensaje que las calles): si se cambió en otro aparato, la web se queda con la nueva.
- Lo pendiente de enviar bloquea el cambio también desde el juego en local.
- Al ganar una calle, el aviso y el recuento salen juntos.
