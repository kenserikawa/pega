# Estrato 3D · pegatinas compartidas en una calle de Madrid a escala

Fecha: 24-12-2026 (actualizado 26-12-2026) · Estado: aprobado (26-12-2026)

## 1. Intención

Inspirado en el Manhattan 3D que se recorre en bici, hecho por Anmol Tukrel con Claude (bikearoundnyc.com), pero más modesto. Estrato pasa de un poste virtual 2D a **una calle de Madrid en 3D, a escala real y a la altura de los ojos**. En ella cualquiera puede pegar su pegatina **en cualquier superficie pegable**: postes, semáforos, señales y farolas. En las paredes no se pega, pero los edificios están ahí para que te sientas en la calle.

**Por qué (palabras del usuario):** que **mucha gente pegue pegatinas**, que las de los demás **se puedan mirar como dato curioso** y que se pueda **hacer una foto** de la escena para compartirla.

Qué es el éxito: abres la web, llegas a una esquina de Malasaña y ya hay pegatinas de otros encima de las señales. Tocas una y te cuenta algo («esta señal lleva aquí desde 2004 y tiene 23 pegatinas»). Pegas la tuya, la ves publicada al momento y sacas una foto para compartirla.

## 2. Objetivos, no objetivos y antiobjetivos

**Objetivos**
- Una zona de Madrid en 3D a escala 1:1, recorrible a pie a la altura de los ojos, en móvil y en ordenador.
- Mobiliario urbano en su posición real siempre que haya datos: señales, farolas y semáforos.
- Pegar una pegatina (la firma dibujada con el Paint de Estrato) sobre la superficie que se toca, adaptada a su forma.
- Pegatinas públicas y compartidas entre todos, visibles para los demás al instante.
- Datos curiosos por objeto y por zona.
- Foto de la escena para descargar o compartir.

**No objetivos (por ahora)**
- Todo Madrid. Se empieza por una sola zona (ver §4.1).
- Pegar en paredes, fachadas, suelo o vehículos.
- Tráfico, peatones, bicis o física.
- Ver en directo las pegatinas que otros pegan mientras miras: basta con verlas al entrar o al recargar.
- Cuentas de usuario, perfiles o comentarios.
- Fotorrealismo.

**Antiobjetivos (aunque funcione, sería un fracaso si…)**
- Un dibujo ofensivo se queda a la vista sin que se pueda quitar enseguida.
- La web tarda tanto en cargar o va tan lenta en el móvil que la gente se va antes de pegar.
- Las pegatinas flotan, se separan del objeto o aparecen donde no se pegaron.
- Se guardan datos personales identificables, como la IP en claro.
- Se presenta como real algo inventado. Estrato siempre ha dicho qué es real y qué no, y eso se mantiene.

## 3. Lo que hay hoy

- `source/` contiene React 19 con esbuild, y el resultado se genera en `assets/estrato.js`. React se carga desde esm.sh mediante el import map de `index.html`, con hash de integridad para cada módulo.
- La CSP de `index.html` limita `script-src` a `'self'`, a esm.sh y al hash del import map. No limita `connect-src`.
- Los 2.512 cruces con semáforo se descargan en directo del portal del Ayuntamiento (`crossings.ts`). El mapa 2D es un esquema generado (`roads.ts`).
- Las pegatinas, la firma y la zona elegida se guardan solo en `localStorage` (`local.ts`) y no se comparten. La firma es un WebP de 36 a 112 px y menos de 4,6 KB (`svgImage` en `App.tsx`).
- Se publica con dirploy en `kenserikawa.github.io/pega/`, como sitio estático.

## 4. Decisiones tomadas

### 4.1 Decidido por el usuario
1. **Qué se ve:** una calle a escala. Los edificios son decorado inmersivo y no se puede pegar en ellos.
2. **Dónde se pega:** en postes, semáforos y señales. En paredes, no.
3. **Para qué:** que mucha gente pegue, que se pueda mirar como dato curioso y que se pueda hacer una foto.
4. **Moderación:** la pegatina **se publica al momento** y cada una lleva un **botón de denunciar**. Detalle decidido el 26-12-2026:
   - **Se oculta con la primera denuncia**, que la manda a revisión.
   - **Llega un correo al dueño con cada denuncia.** Debe ser gratis: Resend en plan gratuito, que permite 100 correos al día y 3.000 al mes.
5. **Dónde se guardan las pegatinas públicas: Supabase.** Se le explicó que el plan gratuito pausa el proyecto tras una semana sin uso.
6. **Estética (26-12-2026):** minimalista y uniforme, sin texturas en los edificios. Es una ciudad en una gama de blancos con **contornos gruesos de viñeta de cómic**. La tinta es un **tema** que elige cada persona: **azul (por defecto, la preferida del usuario)** o **negro**. Propuesta mía:
   - El selector va en el menú («Tinta: azul · negro») y la elección se recuerda en el navegador.
   - La foto sale con el tema activo.
   - Cambiar de tema es instantáneo y no vuelve a descargar nada. Para eso, el filo de tinta de las pegatinas se dibuja al renderizar y no se graba en la imagen guardada.
   - Cada tema define la tinta, el tono de sombra y el tono de calzada, y se puede añadir otro sin tocar código de la escena.

   Consecuencia de diseño, propuesta mía: lo único con color son las pegatinas (con borde troquelado blanco y filo de tinta), las caras de las señales y la luz del semáforo. La maqueta v2 (`v2.html` y `v2.js` en el scratchpad de la sesión) usa sombreado de dos tonos (toon), contornos por postproceso a partir de profundidad y normales, y trazos de ventanas y balcones en una sola geometría de líneas, que se adelgazan con la distancia.

7. **Alcance (26-12-2026):** **se mantiene el mapa 2D de todo Madrid como entrada**. El 3D empieza solo en **Malasaña** y se amplía poco a poco, zona a zona. Fuera de la zona 3D, los cruces se ven en el mapa pero no se abren: aparece «Próximamente en 3D» con el botón **«Quiero mi barrio en 3D»**, que sirve para saber dónde ampliar. Es la opción que recomendé y que el usuario aceptó con un «vamos poco a poco».

### 4.2 Decisiones mías (el usuario puede corregirlas)
- **Zona de lanzamiento: Malasaña (barrio Universidad, distrito Centro).** Si la gente se reparte por 2.512 cruces, casi todos los postes quedan vacíos. Si se concentra en un barrio, las pegatinas se acumulan y eso engancha. Ampliar a todo Centro es el siguiente paso, y la arquitectura debe permitirlo sin rehacer nada (datos por zona y carga por trozos).
- **Más superficies pegables: farolas.** Hay datos reales de su posición. Las papeleras quedan fuera hasta encontrar un dataset vigente, porque la ficha del catálogo da 404.
- **El poste virtual 2D desaparece.** Fuera de la zona 3D no se pega nada (ver §4.1, punto 7), así que solo hay una forma de pegar y todas las pegatinas tienen sitio en 3D.
- **Votos por distrito.** El CSV de cruces trae el distrito y no el barrio, así que se vota por distrito: un voto por persona y distrito. El usuario decide qué zona se amplía después.
- **Las pegatinas locales de la versión anterior no se migran.** Eran notas privadas en un poste 2D. La firma guardada en el navegador sí se reutiliza como la pegatina de esa persona, si existe.
- **Cada pegatina** es la firma de la persona, con una nota opcional de hasta 140 caracteres y un alias opcional de hasta 20. Sin alias aparece como «Anónimo».
- **Tamaño de la pegatina:** fijo, de unos 10 cm de lado en el mundo, que es el tamaño de una pegatina real. La persona elige el punto y puede girarla. Se permite pegar encima de otras pegatinas, porque la acumulación es parte de la gracia.
- **Moderación concreta:**
  - Cada persona es un usuario anónimo de Supabase (*anonymous sign-in*), creado sin pedir nada.
  - Hay un límite de **10 pegatinas por persona y hora**, que comprueba la base de datos.
  - Supabase limita además las altas anónimas por IP, con su configuración por defecto.
  - Con **una denuncia** la pegatina se oculta para todos y queda pendiente de revisión. Su autor la sigue viendo, marcada como «en revisión».
  - Cada persona puede hacer **como mucho 5 denuncias por hora**, para que nadie pueda vaciar una calle a denuncias.
  - **Aviso por correo:** un trigger de la base de datos llama a una Edge Function de Supabase, que envía un correo con Resend (plan gratuito) a la dirección del dueño. El correo lleva la miniatura, la nota, el objeto, el enlace al panel y, si la pegatina ya tenía denuncias, cuántas. Si en un día hay más de 50 denuncias, el resto se agrupa en un resumen diario para no gastar el cupo de 100 correos al día. Sin dominio propio, Resend solo envía a la dirección de la cuenta del dueño, y eso basta para este uso.
  - El usuario revisa lo oculto en el panel de Supabase: puede restaurarla o borrarla. Una pegatina restaurada ya no se oculta con nuevas denuncias.
  - Como cualquiera puede crear usuarios anónimos, una persona podría ocultar pegatinas ajenas. Se acepta ese riesgo: ocultar algo por error se arregla restaurándolo, y la pegatina queda protegida. Lo que no se acepta es dejar algo ofensivo a la vista.
  - **Cada autor puede borrar sus propias pegatinas** desde la ficha de la pegatina. Es barato, mejora la privacidad y evita peticiones de borrado manuales.
  - No se guarda la IP en ninguna tabla. Además, en Auth se desactiva que los registros de auditoría (que llevan IP) se guarden en la base de datos.
- **Panel de revisión:** el propio editor de tablas de Supabase, con una vista «pegatinas ocultas». No se construye un panel aparte.
- **Contra la pausa de Supabase:** una GitHub Action semanal en este repo hace una lectura a la API. Si aun así el proyecto está pausado, la calle 3D carga igual y un aviso dice que las pegatinas no están disponibles en este momento.
- **Datos curiosos:**
  - Por objeto: qué es y los datos reales disponibles (tipo y código de la señal y fecha de alta; tipo de farola, LED o descarga), número de pegatinas, fecha de la primera y si es el objeto más pegado de la zona.
  - Por zona: «los 5 objetos más pegados de Malasaña», con un botón para ir a cada uno.
- **Foto:** un botón captura la vista actual con las pegatinas y añade al pie el nombre del cruce o de la calle más cercana, la fecha y la marca «estrato». En el móvil se comparte con la hoja de compartir del sistema y en el ordenador se descarga como PNG.
- **Estilo visual:** ver §4.1, punto 6, que sustituye a la propuesta inicial de fachadas en colores. Los paneles de interfaz mantienen la estética actual de Estrato.
- **Honestidad de los datos:** cada objeto indica si su posición viene de un dataset real o es aproximada. Por ejemplo, los postes de semáforo se colocan cerca del cruce real, pero el dataset no da la posición de cada poste. **No se inventan objetos:** cada señal, farola o semáforo corresponde a uno que existe. Si los datos de señales resultan insuficientes, se para y se consulta antes de rellenar la calle.
- **Tráfico:** se diseña para un lanzamiento modesto sin pagar, con margen ante un pico. Las firmas van en un bucket público de Supabase Storage, servido con caché de CDN, y no en base64 dentro de Postgres. Así cada visita descarga poco de la base de datos. Si se hace viral, se pasa al plan Pro de Supabase.
- **Rendimiento:**
  - Carga inicial de menos de 3 MB, sin contar las imágenes de pegatinas.
  - Al menos 30 fps en un móvil de gama media.
  - Las imágenes de pegatinas se piden por zona cercana a la cámara, no todas a la vez.
  - Cada firma se guarda una sola vez y las pegatinas la referencian, porque cada persona repite su firma en muchas.

## 5. Enfoques considerados

**Motor 3D.** Se considera Three.js frente a un visor de mapas con 3D (MapLibre con `fill-extrusion`). MapLibre no baja a la altura de los ojos ni permite pegar sobre la superficie de un poste. **Elegido: Three.js.** Se carga desde esm.sh con hash de integridad, como React.

**Datos de la ciudad.** Se considera descargar edificios en directo de teselas vectoriales (OpenFreeMap) frente a prepararlos de antemano para la zona. Las teselas funcionarían en cualquier sitio de Madrid, pero sus condiciones para webs públicas de solo lectura no están claras y dependeríamos de un tercero en cada visita. **Elegido: datos preparados por un script y guardados en el repo**, en un fichero ligero por zona. Esto rompe la regla actual de no guardar datos en el repo, y hay que actualizar el README.

**Dónde se guardan las pegatinas** (decisión del usuario):
1. **Cloudflare Worker + D1.** Sería una API propia con el límite y la ocultación en el mismo sitio, sin pausas en el plan gratuito, pero con un panel de revisión hecho a mano. Lo recomendé yo.
2. **Supabase.** Base de datos, autenticación anónima, permisos por fila y panel de tablas listos para usar. El límite por hora y la ocultación por denuncias van en la base de datos (triggers y RLS), y el plan gratuito se pausa tras 7 días sin uso. **Elegido por el usuario.**
3. Firebase. Descartado porque el límite por persona exige Cloud Functions y el plan de pago con tarjeta.

## 6. Diseño

### 6.1 Experiencia
1. **Entrada: el mapa 2D de Madrid**, como hoy, con los cruces en directo del portal y el buscador de calles y distritos. Se redibuja con la estética de viñeta en blancos y tinta.
   - Malasaña aparece destacada como «en 3D», con sus puntos más pegados y «Los más pegados».
   - Los cruces de fuera salen apagados. Al tocarlos aparece «Próximamente en 3D», con el botón «Quiero {distrito} en 3D» y el número de votos.
2. **Bajar a la calle:** al tocar un cruce de Malasaña, se pasa a la vista aérea 3D del barrio y la cámara baja hasta 1,65 m del suelo, en la acera más cercana a ese cruce.
3. **Moverse:**
   - En el móvil se arrastra para mirar y se toca el suelo para ir andando hasta ese punto.
   - En el ordenador sirven el ratón y WASD o las flechas.
   - No se puede atravesar edificios ni salir de la zona.
   - Un botón vuelve a la vista aérea y, desde ella, otro vuelve al mapa 2D.
4. **Mirar:** las pegatinas de todos están sobre los objetos. Al tocar un objeto se abre su ficha de datos curiosos. Al tocar una pegatina se ven su nota, su alias, su fecha y el botón **Denunciar**.
5. **Pegar:**
   - Botón «Pegar la mía». Si no hay firma, se abre el Paint actual de Estrato.
   - Las superficies pegables se resaltan. Al tocar una, aparece la vista previa de la pegatina adaptada a la superficie.
   - Se puede girar, escribir una nota opcional y confirmar.
   - Se publica al momento y la propia persona la ve ya pegada.
6. **Foto:** botón de cámara, siempre visible a pie de calle.

### 6.2 Datos de la zona (script en `source/`, se ejecuta a mano y su salida se guarda en el repo)
Entradas:
- **Edificios:** huellas y alturas del **Catastro INSPIRE** (WFS `BU:BUILDINGPART`, `numberOfFloorsAboveGround`). Altura = plantas × 3,2 m. *Comprobado el 26-12-2026:* en OSM solo 135 de los 892 edificios del barrio tienen plantas, mientras que el Catastro las da para todas las partes.
- **Calles:** ejes y anchos de OSM, para pintar calzada, acera y bordillo.
- **Semáforos:** cruces con semáforo del Ayuntamiento, más los nodos `highway=traffic_signals` y los pasos de peatones de OSM para situar los postes en las esquinas. Por indicación del usuario (26-12-2026), se modelan como en la calle:
  - **Semáforo de coches** de tres luces (rojo, ámbar y verde), mirando a cada sentido de tráfico que llega al cruce. Se tiene en cuenta que muchas calles de Malasaña son de sentido único (OSM `oneway`).
  - **Semáforo de peatones** (muñeco rojo y muñeco verde) en **los dos extremos de cada paso de peatones con semáforo** (OSM `crossing=traffic_signals`), con **pulsador**.
  - Son pegables el poste, las carcasas y el pulsador. Las lentes no se pueden pegar, para que las luces se sigan leyendo.
  - Propuesta mía: las luces cambian en un ciclo coordinado (coches en rojo, peatones en verde), como detalle de vida barato.
- **Señales:** dataset «Señalización vertical» del Ayuntamiento (CC BY 4.0, semestral, unos 87 MB en CSV). Se filtran las vigentes (fecha de baja 31-12-9999) dentro de la zona. **Riesgo:** no se han podido leer aún sus campos ni su sistema de coordenadas, porque el portal bloqueó la descarga automática. *Comprobado el 26-12-2026:* el CSV, en ISO-8859-1, trae `Gis_X` y `Gis_Y` (UTM), las fechas de alta y de baja, el código y la descripción, y las placas de un mismo poste comparten coordenadas. OSM solo tiene 7 señales en el barrio, así que no sirve de respaldo.
- **Farolas:** dataset «Unidades luminosas (farolas)» (CC BY 4.0). Está comprobado que trae `X_UTM` y `Y_UTM` (ETRS89, huso 30), `DISTRITO`, `BARRIO`, `TIPOL` (LED/DESCARGA) y `tipo_bloqu` (modelo).

Salida: un fichero por zona en coordenadas locales en metros, con edificios, calles y una lista de **objetos pegables**. Cada objeto tiene:
- un **id estable** derivado de su origen (por ejemplo, `senal:<id del dataset>`), para que las pegatinas no queden huérfanas al regenerar;
- su tipo, posición, orientación y altura;
- si su posición es real o aproximada;
- sus datos curiosos.

### 6.3 Pegatinas en 3D
- Cada objeto pegable es una geometría sencilla y conocida: cilindro (poste o farola), placa con forma (señal) o caja (semáforo).
- Una pegatina se guarda **relativa a su objeto**: id del objeto, punto y normal en coordenadas del objeto y giro. Así sigue en su sitio aunque se regenere la escena.
- Se dibuja como una calcomanía proyectada (decal) que sigue la curvatura y queda pegada a la superficie, sin parpadeo ni hueco visible.
- Pegar encima de otras se ve como en la realidad: la más reciente queda arriba.

### 6.4 Supabase
- **Tablas:**
  - `firmas`: id = hash del contenido, autor y fecha. La imagen (WebP, máximo de unos 6 KB) va en el bucket público `firmas` de Storage, con el hash como nombre de fichero y caché larga. Se sube con permiso de inserción solo para usuarios autenticados, con tamaño y tipo limitados.
  - `pegatinas`: id, zona, id del objeto, punto, normal, giro, id de firma, nota, alias, autor (uid anónimo), fecha, `oculta` y `revisada`.
  - `denuncias`: pegatina, uid y fecha, con una única denuncia por pegatina y uid.
  - `votos`: distrito, uid y fecha, con un único voto por distrito y uid. Cualquiera lee el recuento por distrito; solo inserta un usuario autenticado, con su propio uid.
- **RLS:**
  - Cualquiera lee las pegatinas no ocultas y sus firmas. El autor también lee las suyas ocultas, para mostrarlas como «en revisión».
  - Solo un usuario autenticado, aunque sea anónimo, inserta, y siempre con su propio uid.
  - Nadie actualiza desde el cliente. Solo el autor borra sus propias pegatinas (mismo uid).
- **Triggers:**
  - Rechazan la inserción si el uid lleva 10 o más pegatinas en la última hora.
  - Validan longitudes, formato de imagen y que el id de objeto tenga un formato válido.
  - Con la primera denuncia marcan `oculta`, salvo que esté `revisada`, y avisan a la Edge Function de correo.
  - Rechazan la denuncia si el uid lleva 5 o más en la última hora.
- **Lectura:**
  - Recuento por objeto para toda la zona: es ligero y alimenta «los más pegados».
  - Pegatinas e imágenes de firma solo de los objetos cercanos a la cámara.
- **Vista `pegatinas_ocultas`** para revisar en el panel.
- **Claves:** la URL y la clave pública (`anon`) van en el cliente, porque toda la seguridad está en RLS y triggers.

### 6.5 Código y publicación
- Se mantiene React para la interfaz y esbuild. Se añaden Three.js y el cliente de Supabase (o `fetch` directo a la API REST, a elección del constructor), cargados desde esm.sh y fijados con hash en el import map.
- La CSP sigue igual en `script-src`. Si se añade `connect-src`, debe permitir el dominio del proyecto Supabase.
- Se mantiene la publicación con dirploy en `kenserikawa.github.io/pega/`: la versión 3D sustituye a la web actual, sin dirección de prueba aparte (decidido por el usuario el 26-12-2026).
- **Créditos visibles:** Ayuntamiento de Madrid (CC BY 4.0, por dataset), © colaboradores de OpenStreetMap (ODbL) y Dirección General del Catastro, si se usa.
- **Hay que reescribir los textos legales y de privacidad**, porque las pegatinas, el dibujo, la nota y el alias **son públicos**. Hoy la web promete lo contrario. Hay que escribir cuatro piezas: quién está detrás y cómo contactar para pedir retiradas, privacidad (qué se guarda, dónde, para qué y cómo borrarlo), normas de uso y créditos de los datos.
- **Pendiente del usuario: nombre del responsable y correo de contacto.** De momento se dejan como marcadores (`{RESPONSABLE}` y `{CONTACTO}`). Va a crear un correo dedicado. **No se publica la versión con pegatinas públicas mientras falten.**

## 7. Restricciones
- Web estática, sin servidor propio aparte de Supabase.
- Plan gratuito de Supabase: 500 MB de base de datos y pausa tras 7 días sin uso.
- Navegadores con import maps y WebGL2: Safari 16.4, Chrome 100 y Firefox 108 o posteriores.
- Licencias de los datos con atribución.

## 8. Lo que queda para quien lo construya
- Cómo se generan la calzada, las aceras y los bordillos a partir de OSM, y cómo se hacen las fachadas.
- Qué caras de señal se dibujan con detalle. Lo razonable son las 20 más frecuentes de la zona, y el resto con su forma y color genéricos.
- La técnica de decal, la división en trozos de la escena y el nivel de detalle.
- `supabase-js` o REST directo, y cómo se prueban RLS y triggers.
- Cómo se colocan los postes de semáforo alrededor de cada cruce.
- Cómo se evita que la cámara atraviese edificios.
