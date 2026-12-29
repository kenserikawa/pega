# Cuentas, marcador y estéticas

29-12-2026, rama `cuentas`. Ken pidió hacerlo seguido, sin más preguntas: lo marcado «mío» lo decidió Claude y se puede cambiar.

## Qué y por qué

Que el online tenga dueño: quien entra tiene cuenta, se le puede vetar y lo suyo le sigue de un aparato a otro. Y, sobre la cuenta, un marcador de rachas y estéticas del muñeco de pago.

**Decidido por Ken**

- Sin registrarte no hay online. El anónimo juega solo en local.
- El registro es con Google, y solo con Google.
- Menú: «Jugar en local» siempre; «Jugar online» con candado hasta iniciar sesión.
- De pago, por ahora un único pago: estéticas del muñeco (gorros, mochilas, absurdeces) que no cambian cómo se juega.
- Marcador con las rachas de piezas completas sin que te pille la policía.
- Las cuentas van en Supabase (plan gratuito); el directo y las marcas siguen en Cloudflare.
- Para más adelante: el tutorial es offline.

**Fuera:** el cobro en sí (hace falta un servicio de pago, un vendedor identificado y condiciones), el tutorial, grupos, y todo lo de `abrir-online` (límites, denuncias, textos legales), que lleva otra sesión.

**Lo que no debe pasar:** que el anónimo toque Supabase o Cloudflare; que se vea el correo o el nombre de Google de nadie; que una estética dé ventaja.

## Formas de hacerlo

- **A. Supabase da la sesión y el Worker la comprueba (elegida).** El navegador entra con Google por Supabase y manda su token en el «hola». El Durable Object comprueba la firma con la clave pública de Supabase y lee el perfil. Supabase no ve ni un mensaje del juego.
- **B. Todo por Supabase (Realtime y Postgres).** Descartada: 2 millones de mensajes al mes y 200 conexiones, y habría que rehacer el servidor.
- **C. Cuentas propias en el Worker (Google directo, sin Supabase).** Menos piezas, pero hay que escribir sesiones, renovación y perfil a mano, y Ken eligió Supabase.

Sin la librería de Supabase (mío): pesa más de 100 KB y aquí solo hacen falta seis llamadas. Se hacen con `fetch`.

## Cómo queda

### Sesión (navegador)

- `source/src/cuenta/sesion.ts`: entrar con Google (PKCE), guardar la sesión en `localStorage`, renovarla antes de que caduque y cerrarla.
- El build lleva `SUPABASE_URL` y `SUPABASE_CLAVE` (la clave publicable, que es pública). **Sin ellas no hay cuentas y todo sigue como hoy**, con `?online=1&clave=…`: así se prueba en local y se publica antes de tener el proyecto listo.
- Con ellas, `?online=1` y la clave dejan de usarse: el online se elige en el menú y se recuerda.

### Perfil (Supabase)

Tabla `perfiles`, una fila por cuenta, creada al registrarse:

- `apodo`: de 3 a 16 letras, números o `_`, único sin distinguir mayúsculas. Se elige la primera vez; sin apodo no se entra al online.
- `pago`: solo lo cambia el servidor de pagos (hoy, a mano).
- `aspecto`: texto corto con lo que lleva el muñeco. Sin `pago` tiene que estar vacío: lo impone la base, no la web.
- `racha` y `record`: la racha online en curso y la mejor.

Cada cual lee y cambia solo lo suyo. El marcador es una vista con apodo y récord, sin nada más.

### Entrada al servidor (Cloudflare)

- El «hola» lleva `token`. Con `SUPABASE_URL` puesta en el Worker, sin token válido no se entra (`fuera: cuenta`); la clave deja de pedirse. Sin ella, como hoy.
- El autor de lo que se pinta pasa a ser la cuenta: se guarda el hash de `u:` más su id, así que en la base del servidor no queda de qué cuenta es. Lo pintado con el secreto antiguo se queda sin dueño (son pruebas).
- `INVITADOS` (secreto del Worker, mío): correos que pueden entrar mientras no se abra a todos. Vacío, entra cualquiera con cuenta.
- Al entrar, el servidor lee el perfil con el token del propio jugador: sin apodo no pasa, y de ahí saca el aspecto, así que nadie puede ponerse lo que no ha pagado.
- `VERSION` del protocolo, 3.

### Marcador

- Cuenta solo la racha hecha en online con sesión (mío): la de local no se puede comprobar de ninguna manera.
- Cada pieza que cuenta llama a `racha_pieza()` y cada vez que te pillan a `racha_perdida()`. La cuenta la lleva la base, de uno en uno y con una espera mínima entre piezas: no se puede mandar un número inventado. **No es imposible de trucar** (la policía la simula cada navegador), solo lento.
- En el menú: los 20 mejores y tu puesto.

### Estéticas

- Catálogo en `source/src/comun/aspecto.ts`, compartido con el servidor: gorros, cosas que van encima de la mochila y un «extra» absurdo. Solo cambian el dibujo. La mochila en sí no cambia (mío): lleva dentro las latas de verdad, con su física.
- Se eligen en el menú, con vista previa. Sin pago se ven con candado.
- Los demás te ven con lo tuyo: el servidor añade el aspecto a tu recorrido.
- En local, el anónimo no lleva nada (mío).

## Lo que queda para Ken

- Crear las credenciales de Google y ponerlas en Supabase (no se puede hacer desde aquí).
- Elegir servicio de pago y precio.
- Responsable y correo de contacto: ahora se guardan correos de Google.

## Se da por bueno cuando

- Sin sesión, «Jugar online» lleva a iniciar sesión y no se abre ninguna conexión.
- Con un token caducado, falso o de otro proyecto, el servidor no deja entrar.
- Lo pintado desde un navegador se puede borrar desde otro con la misma cuenta.
- Una cuenta sin pago no puede guardar un aspecto, ni con una llamada a mano.
- Dos navegadores ven el gorro del otro.
- La racha no sube más de una pieza por llamada ni más deprisa que la espera.

## Cómo ha quedado (29-12-2026)

Programado en la rama `cuentas`, con `main` (1c3fd08) traído. Proyecto de Supabase `paint-and-run` creado en la UE, con la base aplicada.

**Comprobado**

- Contra Supabase de verdad, con dos cuentas de prueba (`supabase/herramientas/comprobar.ts`): cada cual solo lee y cambia lo suyo; no se puede tocar el pago, la racha ni el récord; sin pago no se guarda un aspecto; el apodo es único sin mirar mayúsculas; la racha sube de una en una y con espera; el marcador solo da apodo y récord; renovar y cerrar la sesión.
- El servidor en local (wrangler) con tokens de verdad: sin token, con uno falso o con uno retocado, fuera; con uno bueno, dentro, y los demás reciben su aspecto.
- En el navegador (Chrome sin ventana): el menú sin sesión y con ella; jugar online desde el menú; pasar de local a online y vuelta en plena partida; cerrar sesión jugando; el gorro propio y el de los demás en la calle.

**Sin comprobar**

- La ida y vuelta a Google: faltan las credenciales. Está probado con una Supabase de mentira, y de la de verdad solo que la dirección de canje existe.
- Que la racha del marcador se apunta al pintar en el navegador: la llamada está probada; el momento en que se hace, no.
- En el móvil, y en Safari y Firefox.

**Pendiente de decidir o de hacer**

- Apodos ofensivos: no hay filtro ni forma de cambiarlos desde fuera, salvo a mano en la base.
- Quien cambia de cuenta en el mismo navegador con cosas pendientes de enviar las envía con la cuenta nueva.
- Los demás no llevan el apodo encima: solo sale en el marcador.
