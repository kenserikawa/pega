# Pegatinas y servidor compartido

Fecha: 28-12-2026. Rama `online`. **Aprobado por Ken el 28-12-2026.** Sustituye, en lo que toca a pegatinas públicas y a dónde se guardan, a §4 y §6.4 de `2026-12-24-estrato-calle-3d-design.md` (Supabase ya no se usa).

«Mío» marca lo que he decidido yo (Claude) y Ken puede corregir. Lo demás lo ha pedido o aceptado Ken.

## 1. Qué se quiere y por qué

Que varias personas compartan servidor en Malasaña: pegan y pintan en la misma calle, y ven lo de los demás. Palabras de Ken: «pegan o hacen grafitis, la idea es compartir server» y «piensa siempre en lo más óptimo».

**Objetivos**
1. Pegar pegatinas en señales, farolas y semáforos, además de los pósters y graffitis que ya hay.
2. Que pegatinas, pósters y graffitis sean comunes, permanentes y aparezcan en directo.
3. Ver a los demás como muñecos que se mueven.
4. No pagar: plan gratuito de Cloudflare, con las mínimas filas leídas y peticiones.
5. No volver a descargar lo que el navegador ya tiene.

**Fuera**
- Compartir policía, tráfico y transeúntes: cada navegador simula los suyos (aceptado por Ken).
- Chat, alias, notas, cuentas, puntuaciones, votos, datos curiosos y foto (mío). Sin texto libre hay menos que moderar.
- Otros barrios. El formato lleva la zona para no cerrar esa puerta.

**Sería un fracaso**
- Que el juego no arranque o vaya a tirones porque el servidor falla o tarda.
- Perder algo pintado por falta de conexión.
- Hacer público lo que alguien pegó cuando la web decía que solo quedaba en su navegador.
- Abrirlo al público sin poder retirar algo ofensivo.

## 2. Cómo es hoy

- `guardado.ts`: firmas (data URL de hasta 400.000 caracteres, lienzo de 512 px) y pósters, en `localStorage`. `graffiti.ts`: piezas con hasta 300 trazos, en otra clave. Ambos se guardan relativos a su pared (`edificio`, `tramo`, `s`, `y`).
- `VistaCalle.tsx` guarda y pasa las listas a `escena.posteres.poner()` y `escena.piezas.poner()`.
- `objetos.ts` funde señales, farolas y semáforos por trozos de 200 m (`LADO_TROZO` en `grafico.ts`) y anota en `tramosCuerpo` y `tramosCaras` a qué objeto y parte pertenece cada triángulo. Nadie usa esos tramos todavía.
- Los objetos tienen id estable: 1.268 señales, 1.151 farolas y 219 semáforos. Los ids salen de las coordenadas o de OSM: si el dato de origen cambia al regenerar la zona, el id también.
- Pósters y graffitis se ven a 150 m o menos y solo a pie de calle.
- La web es estática (GitHub Pages, `kenserikawa.github.io/pega/`). Seguirá siéndolo.
- La CSP solo limita `script-src`, `object-src` y `base-uri`: no impide conectar con el servidor.

## 3. Formas de construirlo

- **A. D1 para las marcas y un Durable Object para el directo.** Trae consola para revisar, y las marcas se leen aunque el directo agote su cupo. Son dos sistemas que mantener de acuerdo.
- **B. Un solo Durable Object con SQLite para todo el barrio.** Guarda y reparte: una pieza, un orden, y la carga inicial va por el mismo socket. Hay que hacer una página de moderación. **Elegida por Ken (28-12-2026).**
- **C. Solo D1, consultando cada pocos segundos.** No se ve moverse a nadie y gasta muchas peticiones.

## 4. Pegatinas en objetos

- **Medida:** 10 × 10 cm, con la firma actual. Borde troquelado blanco, como dice la spec del 24-12.
- **Dónde:** poste y placas de las señales (por delante y por detrás), base y columna de las farolas, poste, lados de la caja de peatones (el frente lo ocupan las luces) y pulsador de los semáforos. Nunca sobre las lentes. El centro queda entre 0,3 y 2,5 m del suelo (mío: lo que alcanza un brazo), así que la caja de coches queda fuera. En las caras planas la pegatina se corre hasta caber entera; si no cabe, se avisa. En el pulsador (13 × 22 cm) cabe.
- **Cómo se pega (mío):** el mismo modo «pegar» de los pósters. Tocar una pared coloca la vista previa de un póster; tocar un objeto, la de una pegatina; «Pegar aquí» o E la pega, como ahora. Si no se toca nada, se propone lo más cercano a donde se mira, sea pared u objeto, y el botón del móvil se activa con cualquiera de los dos. Alcance de 4 m, igual que los pósters. Un poste mide 7,6 cm y cuesta acertarle con el dedo, así que se acepta el objeto más cercano a 24 px o menos del toque, siempre que no lo tape un edificio.
- **Giro (mío):** al azar, hasta 15° a cada lado.
- **Patrulla:** pegar una pegatina cuenta como pegar un póster ante testigos y policía. La animación es más corta: el gesto de la mano, sin cola ni rodillo (mío).
- **Encima de otras:** permitido; la última queda arriba.
- **Tope:** 40 pegatinas por objeto (mío). Al pasarlo, la más antigua desaparece (§7.1).
- **Quitar:** se toca y se despega, solo si es propia.

**Datos:** `{ id, firma, objeto, parte, cara, u, v, giro, fecha }`. `v` es la altura en metros sobre el pie del objeto en cilindros y, en placas y cajas, desde el centro de la cara. `u` es el ángulo en cilindros (radianes, en ejes del mundo) y metros desde el centro en las caras planas. `cara` distingue la cara de la placa o caja.

**Dibujo:** las firmas se juntan a 128 px en un atlas de 2048 × 2048 (256 firmas; con más, las de las pegatinas más cercanas). Las cercanas se funden en una sola malla: una llamada de dibujo haya las que haya. Se ven a 40 m o menos. Las solapadas se separan medio milímetro, como hace `capas()` en los pósters.

## 5. Servidor

Un Worker en `servidor/` (carpeta nueva del repo, excluida en `dirploy.config.json`) con un único Durable Object por zona, llamado `malasana`, con WebSocket Hibernation API. TypeScript sin dependencias en ejecución. Se pide jurisdicción `eu`; si el plan gratuito no la admite, `locationHint: 'weur'`.

### 5.1 Tablas

```sql
-- Registro de solo añadir. La clave agrupa por cuadro: leer lo nuevo de un cuadro no toca nada más ni necesita otro índice.
CREATE TABLE marcas (
  cuadro TEXT, n INTEGER,       -- n: contador único de toda la zona
  tipo TEXT,                    -- pegatina | poster | trazo | quita | oculta | restaura
  id TEXT, autor TEXT, fecha INTEGER,
  datos TEXT,                   -- JSON del tipo; en un trazo lleva también el sitio de su pieza
  PRIMARY KEY (cuadro, n)
) WITHOUT ROWID;

-- El cuadro ya hecho, hasta su marca `hasta`, en partes de 1 MB como mucho (una fila admite 8 MB)
CREATE TABLE cuadros (cuadro TEXT, parte INTEGER, hasta INTEGER, datos TEXT, PRIMARY KEY (cuadro, parte)) WITHOUT ROWID;

CREATE TABLE firmas (id TEXT PRIMARY KEY, imagen BLOB) WITHOUT ROWID;        -- id: SHA-256 de la imagen
CREATE TABLE autores (autor TEXT PRIMARY KEY, cupo TEXT, vetado INTEGER) WITHOUT ROWID;
CREATE TABLE denuncias (marca TEXT, autor TEXT, cuadro TEXT, fecha INTEGER, estado TEXT, PRIMARY KEY (marca, autor)) WITHOUT ROWID;
CREATE TABLE ajustes (clave TEXT PRIMARY KEY, valor TEXT) WITHOUT ROWID;     -- contador n, consumo del día
```

El cuadro es el trozo de 200 m que ya usa la escena, y **sale de la posición de la marca, no de la del edificio**: hay edificios de hasta 229 m que ocupan varios.

Todo mensaje sobre una marca (borrar, denunciar, añadir un trazo) lleva su cuadro. El servidor carga ese cuadro en memoria y busca ahí el `id`: no hace falta un índice por `id`, que costaría una escritura más por marca.

`oculta` y `restaura` son filas nuevas, así que llegan como cualquier novedad. `oculta` no lleva contenido y el cuadro rehecho no incluye lo oculto; su autor lo sigue viendo «en revisión» con la copia de su navegador. `restaura` vuelve a llevar el contenido.

Cargar el cuadro propio y los 8 de alrededor cubre siempre los 150 m a los que se ven las marcas.

### 5.2 Leer
1. A pie de calle, el cliente manda sus 9 cuadros con la última `n` que tiene de cada uno.
2. Por cuadro: si su `n` es igual o mayor que `hasta`, recibe solo las filas posteriores a `n`. Si no, el cuadro hecho y las filas posteriores a `hasta`.
3. Cuando un cuadro acumula 50 filas sueltas, se rehace. **Al entrar por primera vez, como mucho unas 460 filas de marcas (51 por cuadro, algo más si un cuadro tiene varias partes), más una por firma que falte. Quien vuelve sin novedades, unas 11: una por cuadro y las de su autor.** Al andar se suman los cuadros nuevos.
4. Los cuadros leídos se quedan en memoria mientras el objeto está despierto: el siguiente que los pida no gasta filas.
5. Al cruzar a otro cuadro se piden solo los nuevos.
6. Las firmas que falten se piden en un solo mensaje, por su id. No cambian nunca.

Todo va por el socket: conectar cuesta una petición, cada 20 mensajes entrantes otra, y los salientes son gratis.

### 5.3 Escribir
1. El cliente manda la marca con su `id`. Si la firma es nueva para el servidor, va antes.
2. El servidor valida con las mismas reglas que el cliente (módulos comunes sin DOM ni Three.js): formato, límites, que la firma exista y que el edificio u objeto exista. Para eso el build saca de `malasana.json` las plantas de los edificios y la posición de los objetos: **el servidor calcula la posición y el cuadro**, no se fía de los del cliente.
3. Si el `id` ya está, contesta «hecho» sin repetir: así reenviar es seguro.
4. Guarda (2 filas escritas: marca y cupo del autor; más 1 del contador y del consumo, que se agrupa) y la reparte a quien tenga ese cuadro abierto. **Unas 33.000 marcas al día.**

**Límites por autor (mío), en constantes:** 10 pegatinas y pósters por hora, 300 trazos por hora, 5 firmas nuevas por día. Al llegar al límite no se pierde nada: lo que sobra espera en pendientes, se ve en tu calle con el aviso «se compartirá más tarde» y se envía cuando haya cupo. Trazo de hasta 8 KB. Firma compartida: WebP o PNG de 256 px y 40 KB como máximo, reducida en el cliente; el original de 512 px se queda en local.

**Piezas de graffiti:** cualquiera puede añadir trazos a una pieza de otro; pasados los 300, los más antiguos desaparecen (§7.1). Si dos personas empiezan a la vez en la misma pared salen dos piezas solapadas; se acepta.

**Borrar:** cada cual quita lo suyo. En una pieza compartida, «borrar» quita solo los trazos propios. El servidor vacía `datos` de la fila original, añade una `quita` y rehace el cuadro, para que el contenido desaparezca de verdad. Las copias de recuperación de Cloudflare lo conservan hasta 30 días: hay que decirlo en la privacidad.

### 5.4 Quién eres
Sin cuentas. El navegador crea un secreto al azar de 128 bits, lo guarda en `localStorage` y lo manda al conectar en el primer mensaje, no en la URL. El servidor solo guarda su hash. A los demás nunca se les dice quién es el autor. Si se borran los datos del navegador, se pierde la posibilidad de borrar lo propio.

Se comprueba la cabecera `Origin`. Máximo 20 conexiones por IP (los móviles comparten IP), contadas en memoria; la IP no se guarda. En local no se aplica, para poder simular clientes.

### 5.5 Muñecos en directo
- El cliente manda posición, rumbo y gesto (quieto, anda, corre, salta, pega, pinta, en el suelo) 5 veces por segundo **solo mientras algo cambia**, en binario.
- El servidor junta lo recibido y lo reparte cada 200 ms a quienes están en cuadros vecinos. Si nadie se mueve no hay temporizador, y el objeto duerme.
- El cliente dibuja con 300 ms de retraso e interpola. Como mucho los 12 más cercanos, con las mallas de los transeúntes.
- Se distinguen de los transeúntes porque visten uno de los colores del spray, elegido a partir de su número de conexión (mío). No llevan nombre.
- Los demás no chocan contigo ni los ven tu policía o tu tráfico (mío).
- Los trazos ajenos aparecen al terminarse, no mientras se pintan.
- Máximo 50 personas a la vez. La 51 entra igual, recibe y deja marcas, pero ni se ve ni ve muñecos (mío).

### 5.6 Consumo gratuito

| Recurso | Límite diario | Uso previsto |
|---|---|---|
| Tiempo encendido | 13.000 GB-s | 11.059 aunque esté 24 h despierto: **con un solo objeto no se puede pasar** |
| Peticiones | 100.000 | 900 por hora de juego en movimiento: unas 110 horas entre todos (50 personas a la vez llegan al 80 % en 1,8 horas) |
| Filas leídas | 5 millones | unas 8.900 visitas, incluso todas nuevas y con 100 firmas cada una |
| Filas escritas | 100.000 | unas 33.000 marcas |
| Espacio | 1 GB por objeto (la documentación dice 1 GB en un sitio y 10 en otro; se toma el menor) | cientos de miles de marcas |

**Sin confirmar:** la documentación describe el descuento de 20 a 1 como regla de cobro y no dice si vale para el cupo gratuito. Si no vale, serían unas 5,5 horas de juego al día y los muñecos no cabrían en lo gratuito tal como están planteados. **Se mide en la fase 2, antes de empezar la 3.** Las marcas no dependen de esto.

El servidor lleva la cuenta de mensajes y filas del día. **Al 80 % apaga los muñecos** y lo avisa; las marcas siguen. No hay tarjeta puesta: al pasarse, falla, no cobra.

## 6. Navegador

- **IndexedDB**, base `agua`: `cuadros` (última `n` y marcas), `firmas` (por id) y `pendientes`. Al entrar se pinta lo guardado sin esperar a la red y luego llega lo que falta. Con más de 20 MB de firmas se tiran las menos usadas.
- **Pendientes:** todo lo que se pega o pinta se dibuja al momento, se apunta como pendiente y se quita al confirmarlo el servidor. Sin conexión se acumula y se envía al volver. Si el servidor lo rechaza por no ser válido (no por cupo), se retira de la calle y se dice por qué.
- **Conexión:** solo a pie de calle; se corta al subir al aire más de 30 s o con la pestaña oculta más de 30 s (al momento si el navegador congela la página), y tras 3 min sin tocar nada, hasta el primer toque. Reintentos con espera creciente de 1 a 60 s con azar.
- **Un indicador discreto:** cuánta gente hay, o «sin conexión: se guarda aquí y se enviará luego».
- **Lo que ya había en `localStorage` no se sube.** Se prometió que era privado. Se sigue viendo, solo en ese navegador, y se puede borrar, pero no continuar: con el servidor activo, pintar en esa pared empieza una pieza pública encima. Lo mismo vale para lo que se haga con la fase 1. La firma guardada solo se sube tras aceptar el aviso de §7.
- **Sin servidor configurado** (constante del build vacía) todo funciona en local como hoy. Así se publica la fase 1 y pasan las pruebas.
- El código de red va en un módulo aparte de `VistaCalle.tsx`, que solo recibe listas y avisos.
- Si IndexedDB no está, se trabaja en memoria.

### 6.1 Dibujar las marcas de muchos
Hoy cada firma es una textura y cada pieza un lienzo de 3 a 6 MB: está pensado para una sola persona. En la fase 2 (cifras mías, a ajustar midiendo):
- **Pósters:** un atlas de 2048 × 2048 a 256 px (64 firmas, las más cercanas) y una malla instanciada. Se añade o quita uno sin rehacer los demás.
- **Graffitis:** las 12 piezas más cercanas a tamaño completo y otras 24 a un cuarto de lado. Las demás no se dibujan.

## 7. Moderación y textos

- Botón **Denunciar** en marcas ajenas. Se mantiene lo decidido el 26-12: la primera denuncia oculta la marca (en un graffiti, la pieza entera) y llega un correo a Ken por Resend. Máximo 5 denuncias por autor y hora; con más de 50 correos en un día, un resumen. El autor la sigue viendo como «en revisión». Lo restaurado no se vuelve a ocultar por denuncias; en un graffiti eso cubre los trazos que había al restaurarlo, y si se denuncian los posteriores solo se ocultan esos.
- **Página de revisión** servida por el Worker, protegida con una clave secreta: ver lo ocultado con su imagen, restaurar, borrar, borrar todo lo de un autor y vetarlo.
- **Contra bots:** Cloudflare Turnstile invisible antes de la primera marca. Exige añadir `https://challenges.cloudflare.com` a la CSP.
- **Textos:** quién es el responsable, privacidad, normas y contacto, enlazados desde la web. Antes de la primera marca pública se dice una vez: «Lo que pegues lo verá todo el mundo».
- **Falta de Ken: nombre del responsable y correo de contacto.** Sin ellos no se abre al público.

### 7.1 Cuando un sitio se llena
**Lo nuevo tapa lo más antiguo** (aprobado por Ken, 28-12-2026). Con el trazo 301 de una pieza desaparece el primero; con la pegatina 41 de un objeto, la primera; y con más de 10 pósters solapados, el de más abajo.

Es una regla fija por orden de `n` que aplican igual el servidor y cada navegador: no hace falta avisar ni escribir filas de más. El servidor borra las filas tapadas al rehacer el cuadro, así que la base de datos no crece sin fin.

## 8. Fases

Cada una tiene su plan, se prueba y se puede dejar ahí.

1. **Pegatinas en objetos, en local.** Publicable sola.
2. **Servidor y marcas compartidas.** Se prueba con `wrangler dev` y después en Cloudflare con una clave de acceso, sin enlazarla desde la web pública.
3. **Muñecos en directo.**
4. **Moderación y textos.** Solo entonces se abre al público.

**Se da por bueno cuando**
- Fase 1: se pega en cada tipo de parte con ratón y con dedo, sigue en su sitio al recargar, y con 2.000 pegatinas no baja de 30 fps en el móvil de Ken.
- Fase 2: con 200 pósters y 100 piezas de autores distintos alrededor no baja de 30 fps en el móvil de Ken; dos navegadores ven lo del otro en menos de 1 s; al recargar sin novedades no se leen más de 12 filas; lo pintado sin red aparece al volver, una sola vez.
- Fase 3: 50 clientes simulados durante 10 minutos sin errores y con el consumo de la tabla.
- Fase 4: una marca denunciada desaparece para todos, llega el correo y se restaura desde la página.

## 9. Lo que queda para quien lo construya
Formato exacto de los mensajes, estructura de módulos, forma de generar el parche curvado, comprobar si `eu` va en el plan gratuito, medir la CPU por mensaje, y cómo se simulan clientes. Las pruebas siguen el estilo del repo (`node --test`).

`main` recibe cambios de otras sesiones casi a diario: traerlos a la rama al empezar cada fase y tocar `escena.ts`, `controles.ts` y `VistaCalle.tsx` lo mínimo.

De Ken hace falta la cuenta de Cloudflare (`wrangler login`) en la fase 2 y la de Resend en la 4.
