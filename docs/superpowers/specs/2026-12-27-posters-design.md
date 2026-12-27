# Pósters pegados con cola en las fachadas de Malasaña — diseño

Fecha: 27-12-2026 · Estado: pendiente de aprobación

Primera parte del paso 3 del diseño de la calle 3D (`2026-12-24-estrato-calle-3d-design.md`). Pedido por el usuario el 27-12-2026: «pegatinas o posters con rollo de pegamento y todo».

## 1. Intención

Hoy la web es Malasaña en 3D y no se puede pegar nada. El usuario quiere que se pueda pegar **pósters** y que **el acto de pegarlo se vea**, con la cola y todo.

Lo que dijo y decidió:
- **El póster es el diseño de la pegatina, pero en grande**: la firma que cada persona dibuja en el Paint de Estrato, a tamaño de cartel. No lleva texto ni imágenes propias.
- **Los pósters van en las fachadas**, a pie de calle. Las pegatinas pequeñas siguen yendo en señales, farolas y semáforos, como estaba decidido. Esto cambia la decisión del 24-12 «en las paredes no se pega», solo para los pósters.
- **Pegar se mira, no se hace**: tocas la pared y ves cómo se pega solo, en unos 2 segundos. No se arrastra la brocha ni se alisa a mano.

El porqué de Estrato sigue siendo el del diseño de la calle 3D: que mucha gente pegue, mirar lo que han pegado otros y sacar una foto. Este paso añade el póster y el gusto de verlo pegar.

Qué es el éxito: bajas a una calle de Malasaña, tocas «Pegar póster», dibujas tu firma (la primera vez), tocas la pared que tienes al lado y ves pasar la brocha con cola, bajar el papel y alisarse. El póster se queda ahí, con tu dibujo, brillante de cola, y se va secando. Si recargas la página sigue en su sitio.

## 2. Objetivos, no objetivos y antiobjetivos

**Objetivos**
- Recuperar el Paint de la firma del mapa 2D y adaptarlo a la estética de la calle.
- Pegar un póster con la firma en una fachada cercana, a pie de calle.
- La animación de la cola: brocha, papel que baja, alisado y brillo que se seca.
- Que los pósters se guarden en el navegador y sigan en su sitio al volver.
- Despegar un póster propio.

**No objetivos (por ahora)**
- Pegatinas pequeñas en señales, farolas y semáforos: es la parte siguiente del paso 3.
- Compartir los pósters con los demás (Supabase, denuncias, correo de aviso). Sigue bloqueado hasta que el usuario dé el nombre del responsable y el correo de contacto para los textos legales (diseño de la calle 3D, §6.5).
- Nota, alias, fecha visible o datos curiosos del póster.
- Botón de foto.
- Pegar desde la vista aérea.
- Pegar con el dedo (arrastrar la brocha, alisar a mano).

**Antiobjetivos (aunque funcione, sería un fracaso si…)**
- El póster flota, se separa de la pared, parpadea al solaparse con la pared o con otro póster, o sobresale de una esquina.
- Pegar o tener muchos pósters hace que la web vaya más lenta, o que cargue más lenta para quien no ha pegado nada.
- Pegar estropea moverse: un toque en el suelo deja de andar, o arrastrar para mirar pega sin querer.
- Se pierde lo pegado sin avisar (almacenamiento lleno o bloqueado).
- Se presenta como público algo que solo está en tu navegador.

## 3. Lo que hay hoy

- `source/src/calle/`: la escena Three.js (`escena.ts`), los controles (`controles.ts`, con un `Raycaster` contra `grafico.ciudad`: suelo, calles y edificios), el mundo de choques (`mundo.ts`, con las paredes como segmentos de la planta de cada edificio en una rejilla de 20 m) y la interfaz React (`VistaCalle.tsx`: barra con «Bajar a la calle» / «Vista aérea» y el selector de tinta).
- A pie de calle, un toque en el suelo (normal hacia arriba y a menos de 1 m de altura) hace andar hasta ahí. Un toque en una fachada hoy no hace nada.
- Los edificios son prismas: su planta (`Edificio.planta`, metros locales) extruida hasta su altura. Las fachadas son planas y verticales.
- Las fachadas que dan a una calle llevan trazos de puertas, escaparates, ventanas y balcones (`trazos.ts`), dibujados 3 cm por fuera de la pared (`FUERA = 0.03`).
- Los contornos de cómic se dibujan en un postproceso a partir de profundidad y normales (`Contornos` en `estilo.ts`). Los colores están en `paleta.ts`.
- La escena dibuja solo cuando hace falta (`pedirDibujo`), y tiene una sola animación de cámara a la vez (`animacion`). Con «reducir movimiento» la cámara llega sin animación.
- La tinta elegida se guarda en `localStorage` con la clave `estrato.v2:<ruta>:tinta`.
- El Paint de la firma está en el historial de git, en `source/src/App.tsx` antes de `8fe165f` (función `Paint`, y `useBrowserState` en `source/src/local.ts`). Lienzo de 220 × 220 px, siete colores más color libre, pincel, goma, deshacer (24 pasos), borrar todo y grosor de 4 a 30 px. Guardaba la firma como WebP de 36 a 112 px y menos de 4,6 KB.
- Tests con `node --test --experimental-strip-types` (`npm --prefix source test`), 210 en verde. Capturas con `source/herramientas/foto.sh`.

## 4. Enfoques

Cómo poner el póster en la pared:

1. **Una hoja aparte delante de la pared (elegido).** Un rectángulo con el dibujo, paralelo a la fachada y separado de ella lo justo. Las paredes de la maqueta son planas, así que encaja sin más, y la animación es mover esa hoja y una brocha. Barato de dibujar.
2. **Calcomanía proyectada sobre la malla del edificio.** Se doblaría en las esquinas y serviría también para postes redondos. Pero los edificios van unidos en mallas grandes por trozo del barrio y proyectar sobre ellas es lento en el móvil, justo lo que hay que evitar. En paredes planas no aporta nada.
3. **Pintar los pósters dentro de la fachada.** Las paredes no tienen textura; habría que dárselas a todas. Descartado.

El usuario dejó el cómo a mi criterio y elegí el 1.

## 5. Diseño

### 5.1 Experiencia

1. **Botón «Pegar póster»** en la barra, solo a pie de calle (en el aire no aparece).
2. **Sin firma, se abre el Paint** en un panel sobre la calle. Con firma, se pasa directamente al paso 3. Al terminar el Paint («Usar mi firma ↗») se pasa al paso 3; «Cancelar» vuelve a la calle sin más.
3. **Modo pegar.** La pista dice «Toca una pared cercana para pegar tu póster» y la barra muestra «Cancelar» y «Cambiar firma».
   - Tocar una fachada a **4 m o menos** (en horizontal, desde donde estás) pega el póster ahí.
   - Tocar una fachada más lejos: aviso «Acércate más a la pared». Tocar el suelo sigue haciendo andar, para poder acercarse.
   - Tocar donde no cabe (tramo de pared demasiado estrecho): aviso «Aquí no cabe el póster».
   - Arrastrar sigue siendo mirar; solo un toque pega.
   - Tras pegar, se sale del modo pegar. Para otro póster, otra vez «Pegar póster».
4. **La animación** (unos 2 s), en el sitio exacto donde quedará el póster:
   1. Una brocha pasa en zigzag por la pared y deja una mancha de cola brillante del tamaño del póster.
   2. El papel baja desenrollándose de arriba abajo.
   3. La brocha da una pasada de arriba abajo por encima, alisándolo.
   4. El póster queda con un brillo de mojado que se va apagando en unos segundos (este último paso no bloquea nada: ya se puede andar).
   Con «reducir movimiento» en el sistema, el póster aparece ya pegado y seco, sin animación, como la cámara.
   En la rama `poc-patrulla`, antes el muñeco va andando hasta la pared, y hace los pasos 1 a 3 con la mano derecha.
   Mientras dura (pasos 1 a 3) no se anda ni se pega otro; mirar sí.
5. **Tocar un póster** (fuera del modo pegar): aparece «Despegar» junto a él, o en la barra. Despegar lo quita (sin animación; con una confirmación ligera, porque no se puede deshacer). Todos los pósters de esta parte son tuyos, porque solo están en tu navegador.
6. **Cambiar firma**: abre el Paint en modo «Cambia de firma». Los pósters ya pegados conservan su dibujo, como en el 2D.
7. **Aviso honesto**: la primera vez que pegas, una nota dice que el póster solo se ve en este navegador; que todavía no lo ven los demás.

### 5.2 El póster

- **Tamaño: 60 × 60 cm**, cuadrado como la firma. *(Decisión mía.)*
- **Papel**: un tono papel ligeramente crema, para que se lea sobre la fachada blanca, con el dibujo encima (el fondo transparente de la firma deja ver el papel). Filo de tinta alrededor, que cambia al cambiar de tinta: no se graba en la imagen. *(Decisión mía, coherente con «lo único con color son las pegatinas» del diseño de la calle 3D.)*
- **Inclinación**: casi recto, con un giro al azar de hasta ±3° en el plano de la pared, para que no parezca de imprenta. *(Decisión mía.)*
- **Altura**: el centro donde se toca, pero el póster entero queda entre 0,5 y 2,5 m del suelo. *(Decisión mía: de la rodilla a donde llega la brocha.)*
- **Esquinas**: el póster tiene que caber entero en un mismo tramo plano de fachada. Si se toca cerca del borde, se corre a lo largo de la pared hasta que quepa. Si el tramo mide menos de 60 cm (más un pequeño margen), no se puede pegar ahí.
- **Encima de otros**: se puede pegar encima de otros pósters; el más reciente queda arriba, sin parpadeo.
- **Trazos de la fachada**: los trazos de puertas y ventanas están a 3 cm de la pared; el póster tiene que quedar por encima de ellos donde los tape (o ocultarlos debajo), sin que se note que flota al mirarlo de lado.
- **Contorno**: el póster debe leerse como el resto de la ciudad (contorno de cómic). Cómo se consigue lo decide quien lo construya.
- **Solo se ven a pie de calle**, como los trazos de las fachadas y los objetos: a 150 m o menos de donde estás (`VISTA_OBJETOS`), y no desde el aire (`aerea()` y `ponerModo` los ocultan). Desde el aire, acercado del todo (150 m), un póster de 60 cm ocuparía un par de píxeles. Así no cuestan nada en el aire, no hay que montarlos al arrancar y no hay parpadeo por el plano cercano de la vista aérea, que llega a 5 m. *(Decisión mía, tras la revisión.)*

### 5.3 El Paint

- Se recupera la función `Paint` del historial con su comportamiento (colores, color libre, pincel, goma, deshacer, borrar todo, grosor) y se rehace su aspecto con el de la calle: blanco, tinta azul, botones como `calle-boton`. En el móvil ocupa la pantalla; en el ordenador, un panel.
- **Resolución mayor**: a 60 cm, la firma de 112 px del 2D se vería borrosa. El lienzo interno pasa a **512 × 512 px** (se muestra al tamaño que quepa) y el grosor del trazo escala con él. La firma se guarda a 512 px, en WebP si el navegador lo genera y si no en PNG (Safari no genera WebP desde un lienzo). *(Decisión mía.)*
- **Sin límite de peso de publicación por ahora.** El diseño de la calle 3D (§6.4) limitaba las firmas en Supabase a unos 6 KB, pensado para pegatinas de 10 cm; a 512 px no cabe (y el PNG de Safari, menos). Cuando llegue compartir, su diseño fijará el nuevo límite y, si hace falta, se volverán a codificar al subir. Lo guardado en el navegador no tiene que respetar ese límite. *(Decisión mía, tras la revisión.)*
- La firma del mapa 2D guardada en el navegador (`estrato.v1:<ruta>`) **no se reutiliza**: a 112 px como mucho se vería pixelada en grande. *(Decisión mía; el diseño de la calle 3D decía reutilizarla, pero entonces la pegatina era de 10 cm.)*

### 5.4 Qué se guarda

- En `localStorage`, con una clave nueva al estilo de la de la tinta (por ejemplo `estrato.v2:<ruta>:pegado`), un objeto con:
  - las firmas (id → imagen) y cuál es la actual;
  - los pósters: id, id de su firma, fecha, giro y **posición relativa a su pared**: id del edificio, tramo de su planta, distancia a lo largo del tramo y altura. Así, como pedía el diseño de la calle 3D para las pegatinas, se puede publicar más adelante y sigue en su sitio aunque se regenere la escena.
- Se valida al leer, como hacía `validPad` en el 2D: un dato roto o manipulado no rompe la web. Un póster cuyo edificio o tramo ya no existe, o que ya no cabe en él, no se muestra (no puede quedar flotando).
- Una firma que ya no usa ningún póster y no es la actual se borra al guardar.
- Si el navegador no deja guardar, se puede pegar igual y se avisa de que se perderá al recargar. Si no queda espacio, se avisa y no se pierde nada de lo que ya había (como `escribir` en el 2D).

### 5.5 Rendimiento

- Quien no ha pegado nada no paga nada: ni descarga extra apreciable ni dibujos de más por fotograma.
- Los pósters no retrasan la carga: se montan como los trazos y los objetos, por trozos y cuando la cámara baja a la calle cerca de ellos, no al arrancar.
- Muchos pósters no deben multiplicar los dibujos por fotograma: se agrupan (por ejemplo, los que comparten firma).
- La animación pide fotogramas solo mientras dura; el brillo que se seca también, y luego la escena vuelve a dibujar solo cuando hace falta.

## 6. Restricciones

- Web estática, sin servidor. Nada se comparte en esta parte.
- Mismas dependencias: React y Three.js desde esm.sh con hash. Sin librerías nuevas.
- Navegadores con WebGL2 e import maps (Safari 16.4, Chrome 100, Firefox 108 o posteriores).
- Moverse por la calle funciona igual que hoy fuera del modo pegar.
- Los tests existentes siguen en verde; las cuentas nuevas (dónde cabe el póster, la posición relativa a la pared, la validación de lo guardado, los tiempos de la animación) van en funciones puras con tests en Node.

## 7. A criterio de quien lo construya

- Cómo se encuentra el edificio y el tramo de pared a partir del toque (por ejemplo, con los segmentos de pared de `mundo.ts` cercanos al punto de impacto y la normal de la cara).
- Cómo se evita el parpadeo entre pared, trazos y pósters solapados (separación, `polygonOffset`, orden de dibujo).
- La forma de la brocha (geometría sencilla con el estilo de la ciudad) y cómo se dibujan la cola, el desenrollado y el brillo.
- Dónde vive cada pieza: módulos, nombres, y cómo se organiza el estado de la interfaz.
- El texto exacto de avisos y botones, y el del README.
