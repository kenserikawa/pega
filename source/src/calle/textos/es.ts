// Los textos de la calle en español. Manda este: en.ts tiene que tener las mismas claves, y los números y los plurales se dicen con funciones.
// Lo que comparten el servidor o las herramientas (gestos, colores, tamaños, skins) sigue en su sitio, y aquí solo se recoge. Se quedan en español en
// los dos idiomas los nombres del barrio: calles, estaciones, monumentos, rótulos y crews.
import type { Parte } from '../../comun/skins.ts';
import { PARTES, SKINS } from '../../comun/skins.ts';
import { AJUSTES } from '../ajustes.ts';
import type { Historia } from '../charlas.ts';
import { NOMBRE_EMOTE } from '../emotes.ts';
import { NOMBRES } from '../paleta.ts';
import { nombreTamano } from '../tamano.ts';
import type { Rol } from '../transeuntes.ts';
import type { IdPaso, Numeros, TextoPaso } from '../tutorial.ts';

/** Los nombres de las skins, parte por parte: tantos como hay en el catálogo. */
type Tantos<L extends readonly unknown[]> = { readonly [K in keyof L]: string };
export type NombresSkins = { readonly [P in Parte]: Tantos<(typeof SKINS)[P]> };
const n = (x: number, uno: string, varios: string) => `${x} ${x === 1 ? uno : varios}`;

const CON_TECLA = 'Con W A S D o ↑ ↓ andas y con el ratón miras (un clic lo captura). Mayúsculas corre:';
const cuadernoDe = (q: string, hojas: string) => `Con ${q} te sientas a dibujar. Tiene ${hojas} hojas; la primera es para la pieza de tu crew. En local el tiempo se para mientras dibujas. Lo que pintes a mano alzada, sin boceto, no cuenta.`;
const piezaDe = (q: string, x: Numeros) => `Delante de una pared, ${q}: el boceto se ve translúcido encima y se repasa. Ocho colores y tres boquillas. Cuenta a partir del ${x.termina} %, y para la obra, a ${x.cerca} metros o menos de la calle que toca.`;
const patrullaDe = (q: string, x: Numeros) => `Avisa ${x.aviso} segundos antes y llega por las calles de verdad, a veces en moto. Te libras si los pierdes de vista. ${q} le tira una al que te persigue y lo deja ${x.aturde} segundos sin correr.`;
const extintorDe = (q: string, x: Numeros) => `Por la calle hay válvulas, botes y extintores vacíos. ${q} pinta una pieza de hasta ${x.ancho} × ${x.alto} metros sin moverte de la acera. A cuestas no hay sprint ni bici.`;

export const es = {
 idioma: 'Idioma',
 /** Con su coma o su punto. */ decimal: (x: number): string => String(x).replace('.', ','),
 porcentaje: (x: number) => `${x} %`,
 cerrar: 'Cerrar', cancelar: 'Cancelar', salir: 'Salir', volver: 'Volver', deshacer: 'Deshacer', borrar: 'Borrar', no: 'No', saltar: 'Saltar', reintentar: 'Reintentar', colores: 'Colores',
 otraVez: 'No se ha podido guardar. Prueba otra vez.',

 // ---------- la tapa: el menú y la pausa ----------
 tapa: {
  menu: 'Menú', pausa: 'Pausa', enPausa: 'En pausa', deDia: 'Hacer de día', deNoche: 'Hacer de noche', seguir: 'Seguir', jugar: 'Jugar',
  pasarALocal: 'Pasar a local', seguirEnLocal: 'Seguir en local', jugarEnLocal: 'Jugar en local', seguirOnline: 'Seguir online', pasarAOnline: 'Pasar a online', jugarOnline: 'Jugar online',
  eligeCrew: 'Elige tu crew para entrar.', eligeApodo: 'Elige un apodo para entrar.',
  faltanPasos: (x: number) => `Antes de jugar online, el tutorial: te falta${x === 1 ? '' : 'n'} ${n(x, 'paso', 'pasos')}.`,
  faltaCrew: 'Te falta elegir crew para jugar online.', faltaApodo: 'Te falta el apodo para jugar online.', faltaSesion: 'Inicia sesión para jugar online.',
  cuaderno: 'Cuaderno', obra: 'Obra', ropa: 'Ropa', tutorial: 'Tutorial', ajustes: 'Ajustes', alMapa: 'Volver al mapa', terminar: 'Terminar la partida',
  tuApodo: 'Elige tu apodo', tuCrew: 'elige tu crew', privacidad: 'Privacidad', condiciones: 'Condiciones del servicio',
  calabozo: (hora: string, online: boolean) => `${online ? 'Online: en' : 'En'} el calabozo hasta las ${hora}`,
  /** `deMadrid`: aquí es otra hora. */ medianoche: (deMadrid: boolean): string => (deMadrid ? '00:00 de Madrid' : '00:00'),
 },
 libro: {
  titulo: 'La obra y los ajustes', paginas: 'Páginas', pagina: { dibujar: 'Dibujar', obra: 'Obra', ajustes: 'Ajustes' },
  sonido: 'Sonido', quieto: 'Reducir movimiento', loPideElSistema: 'Lo pide tu sistema.', sinGuardar: 'No se puede guardar en este navegador: vale hasta recargar.',
 },
 cuenta: {
  cargando: 'Cargando tu cuenta…', entrar: 'Iniciar sesión con Google', fallo: 'No se ha podido iniciar sesión. Prueba otra vez.', tuya: 'Tu cuenta',
  noSeLee: 'No se ha podido leer tu cuenta.', salir: 'Cerrar sesión', record: (x: number) => `récord online ${x}`, tuCrew: 'Tu crew',
  elige: 'Elige tu apodo: es lo único tuyo que verán los demás.', apodo: 'apodo', guardar: 'Guardar',
  noApodo: { forma: 'De 3 a 16 letras, números o _', cogido: 'Ese apodo ya lo tiene alguien', fallo: 'No se ha podido guardar. Prueba otra vez.' },
  marcador: 'Marcador', cargandoMarcador: 'Cargando…', sinRachas: 'Todavía no hay rachas. Pinta online sin que te pillen y estrena el marcador.',
 },
 crew: {
  elige: 'Elige tu crew', seQueda: 'Lo que has hecho por tu crew se queda en ella aunque te cambies.', juntos: 'Pintáis juntos para quedaros con las calles del barrio. Podrás cambiarte.',
  crews: 'Crews', gente: (x: number) => n(x, 'persona', 'personas'), cambiar: (siglas: string) => `Cambiar a ${siglas}`, entrar: (siglas: string) => `Entrar con ${siglas}`,
  pieza: (siglas: string) => `La pieza de ${siglas}`, porEnviar: 'Tienes pintura online sin enviar: podrás cambiar en cuanto salga.',
  esDe: (calle: string, siglas: string) => `¡${calle} es de ${siglas}!`, osQuita: (calle: string, siglas: string) => `${siglas} os quita ${calle}.`, perdida: (calle: string) => `Habéis perdido ${calle}.`,
  queda: (calle: string, cuentas: string) => `Pieza terminada. ${calle}: ${cuentas}.`, ganada: (calle: string, siglas: string, cuentas: string) => `¡${calle} es de ${siglas}! ${cuentas}.`,
 },
 ropa: {
  titulo: 'Ropa', gira: 'Arrastra para girar', como: 'Toca algo para ponértelo y otra vez para quitártelo. Las skins se ganan jugando y no cambian cómo se juega.',
  muneco: 'Tu muñeco, con lo que lleva puesto. Arrastra o usa las flechas para girarlo', lista: 'Lo que te puedes poner', fallo: 'No se ha podido guardar en tu cuenta. Prueba otra vez.',
  parte: { gorro: 'En la cabeza', mochila: 'Sobre la mochila', extra: 'Y además', torso: 'Arriba', piernas: 'Abajo', cadena: 'Al cuello', macuto: 'La mochila' } satisfies Record<Parte, string>,
  logro: { piezas: 'Piezas', racha: 'Racha', obras: 'Obras' }, falta: (que: string, va: number, de: number) => `${que} ${va} de ${de}`,
  skins: Object.fromEntries(PARTES.map(p => [p, SKINS[p].map(s => s.nombre)])) as unknown as NombresSkins,
  estreno: (a: string) => `Ropa nueva: ${a}.`, estrenoDos: (a: string, b: string) => `Ropa nueva: ${a} y ${b}.`, estrenoMas: (a: string, b: string, mas: number) => `Ropa nueva: ${a}, ${b} y ${mas} más.`,
 },
 obra: {
  titulo: (x: number) => `Obra ${x}`, preparando: 'Preparando la obra…', terminada: 'Terminada', hecho: 'Una pieza en cada calle. Hecho.', enOrden: 'Deja una pieza en cada calle, en este orden.',
  cuenta: (racha: number, record: number) => `Racha ${racha} · Récord ${record}`, otra: 'Otra obra', aqui: 'pinta aquí', racha: (x: number) => `Racha ${x}`, rachaDe: (x: number) => `Racha de ${x}`,
  toca: (va: number, total: number, calle: string) => `Obra: calle ${va} de ${total}, ${calle}`, aMetros: (x: number) => `, a ${x} metros`, enElla: ', estás en ella', yRacha: (x: number) => `. Racha de ${x}`,
  rejas: 'Las rejas se trepan. Dentro hay quien vigila; agachado te ve menos.',
 },

 // ---------- dibujar y pintar ----------
 cuaderno: {
  titulo: 'Tu cuaderno', falta: { vacia: 'Dibuja tu pieza.', corta: 'Le falta trazo.', pequena: 'Hazla más grande.', larga: 'Esta hoja está llena.' },
  tuya: 'Píntala en la calle tal cual.', lista: 'Lista para pintar.', hoja: (x: number) => `Hoja ${x}`, piezaDe: (siglas: string) => `Pieza de ${siglas}`, paraDibujar: (hoja: string) => `${hoja}, para dibujar`,
  anterior: 'Hoja anterior', siguiente: 'Hoja siguiente', sinGuardar: 'No se puede guardar en este navegador: el boceto se perderá al recargar.', borrarSi: '¿Borrar? Sí',
 },
 boquilla: 'Boquilla', boquillas: AJUSTES.boquillas.map(b => `Boquilla ${b.nombre.toLowerCase()}`),
 color: NOMBRES, tamano: (tam: 'p' | 'g' | undefined) => `Tamaño: ${nombreTamano(tam)}`,
 firma: {
  cambia: 'Cambia de firma.', dibuja: 'Dibuja tu firma.', conservan: 'Los pósters ya pegados conservan su dibujo.', sera: 'Será tu póster en las paredes de Malasaña.',
  lienzo: 'Lienzo para dibujar tu firma', libre: 'Color libre', pincel: 'Pincel', goma: 'Goma', borrarTodo: 'Borrar todo', trazo: 'Trazo', grosor: 'Grosor del trazo', guardar: 'Guardar firma ↗', usar: 'Usar mi firma ↗',
 },
 pintar: { titulo: 'Pintar', dejarla: 'Dejarla', extintor: 'Extintor', terminada: 'Terminada', aMedias: 'A medias', aMano: 'Mano alzada' },

 // ---------- lo que pasa en la calle ----------
 alerta: {
  cogido: 'Te han cogido', vieneHelicoptero: 'Viene un helicóptero.', vienePatrulla: 'Viene la patrulla.', perdido: 'Te han perdido de vista.', secreta: '¡Corre! Un policía secreta te persigue.',
  unoYHelicoptero: '¡Corre! Te persiguen un policía y un helicóptero.', helicoptero: '¡Corre! Te sigue un helicóptero.', uno: '¡Corre! Un policía te persigue.', dos: '¡Corre! Dos policías te persiguen.',
  patrullaEn: (s: number) => `Patrulla en ${s} s`, helicopteroEn: (s: number) => `Helicóptero en ${s} s`, teBuscan: 'Te buscan: que no te vean', corre: (m: number) => `¡Corre! A ${m} m`,
 },
 testigo: { cerca: 'Alguien puede verte', visto: 'Te han visto', llama: 'Está llamando a la policía', guardia: 'Está avisando al guardia' },
 salida: {
  titulo: { comisaria: 'COMISARÍA', hospital: 'HOSPITAL' }, teFichan: 'Te queda 1: otra y te fichan', hastaManana: 'Te queda 1: otra y hasta mañana',
  perdidas: (x: number) => `Has perdido ${n(x, 'lata', 'latas')}`, requisadas: (x: number) => `Te han requisado ${n(x, 'lata', 'latas')}`, racha: (x: number) => `Racha perdida: ${n(x, 'pieza', 'piezas')}`,
  record: (x: number) => `Récord: ${x}`, cojeas: (s: number) => `Cojeas ${s} s`, detenciones: (x: number, tope: number) => `Detenciones: ${x} de ${tope} hoy`, sigueAhi: 'Lo pintado sigue ahí.',
 },
 expediente: {
  titulo: 'Expediente', enLaFicha: 'EXPEDIENTE', revelando: 'Revelando la foto', revelandola: 'Revelando la foto…', compartir: 'Compartir', descargada: (fichero: string) => `Descargada: ${fichero}`, sinImagen: 'No se ha podido hacer la imagen.',
  piezas: 'Piezas de hoy', detenciones: 'Detenciones de hoy', de: (x: number, tope: number) => `${x} de ${tope}`, racha: 'Racha', record: 'Récord', multa: 'Multa por daños', euros: (x: number) => `${x} €`,
  sinIdentificar: 'Sin identificar', pie: (ano: string, mes: string, dia: string) => `COMISARÍA DE MALASAÑA · ${dia}-${mes}-${ano}`,
  hasta: (hora: string) => `Hasta mañana, ${hora}`, conCargos: 'En libertad con cargos', libre: 'En libertad',
 },
 red: {
  clave: 'Clave incorrecta', sinCuenta: 'La sesión ha caducado: vuelve a iniciarla en el menú', sinCuentaCorto: 'Sesión caducada', noInvitada: 'El online todavía no está abierto para tu cuenta', noInvitadaCorto: 'Aún no está abierto',
  sinCrew: 'Elige tu crew en el menú para jugar online', sinCrewCorto: 'Elige tu crew', calabozo: 'Estás en el calabozo: hoy ya no se vuelve a la calle', calabozoCorto: 'En el calabozo',
  moderado: 'Te han sacado de la calle compartida', moderadoCorto: 'Fuera de la calle', vieja: 'Hay una versión nueva: recarga la página', viejaCorto: 'Recarga la página',
  sinConexion: 'Sin conexión: se guarda aquí y se enviará luego', sinConexionCorto: 'Sin conexión', espera: 'Se compartirá más tarde', esperaCorto: 'En espera', gente: (x: number) => `${x} en la calle`,
  aviso: {
   lleno: 'En esta zona ya no cabe nada más.', sitio: 'Ahí no se puede poner: se ha quitado.', firma: 'No se ha podido compartir tu firma: se ha quitado lo que la llevaba.',
   otro: 'No se ha podido compartir: se ha quitado.', quitar: 'No se ha podido borrar.', cupo: 'Se compartirá más tarde.',
  },
  deTodos: 'Esta calle es de todos.', loVeran: 'Lo que pegues o pintes lo verá todo el mundo, y puede quedarse para siempre. Puedes borrar lo tuyo desde este navegador.', entendido: 'Entendido',
  otraPestana: 'Estás jugando en otra pestaña', jugarAqui: 'Jugar aquí',
  quitar: { despegar: 'Despegar', loMio: 'Borrar lo mío', pieza: 'Borrar pieza' },
  trasDenunciar: {
   hecho: 'Denunciada: ya no se ve. La revisará quien lleva el juego.', apuntada: 'Denunciada. La revisará quien lleva el juego.', cupo: 'Hoy ya no puedes denunciar más. Mañana, otra vez.',
   revisada: 'Ya se revisó, y se queda.', fallo: 'No se ha podido denunciar. Prueba otra vez.',
  },
 },

 // ---------- mandos ----------
 /** En escritorio, debajo de su tecla; en pantalla táctil, el botón. El tutorial los nombra. */
 mando: {
  trepar: 'Trepar', subir: 'Subir', bajar: 'Bajar', colgarse: 'Colgarse', soltarse: 'Soltarse', bajarse: 'Bajar', saltar: 'Saltar', dePie: 'De pie', agacharse: 'Agacharse', graffiti: 'Graffiti', sticker: 'Sticker',
  aLaCalle: 'Bajar a la calle', vistaAerea: 'Vista aérea', pegarAqui: 'Pegar aquí', cambiarFirma: 'Cambiar firma', otraHoja: 'Otra hoja', colorAntes: '← Color', colorDespues: 'Color →', masFino: 'Más fino', masGrueso: 'Más grueso',
  tirarLata: 'Tirar lata', hablar: 'Hablar', alTren: 'Subir al tren', metro: 'Metro', coger: (patinete: boolean) => `Coger ${patinete ? 'patinete' : 'bici'}`, dejar: (patinete: boolean) => `Dejar ${patinete ? 'patinete' : 'bici'}`,
  montar: 'Montar', recargar: 'Recargar', dejarExtintor: 'Dejar extintor', pegar: 'Pegar', vigilada: (s: number) => `Vigilada: ${s} s`, seguirPintando: 'Seguir pintando', pintar: 'Pintar', mapa: 'Mapa', cuaderno: 'Cuaderno', gestos: 'Gestos',
  denunciar: 'Denunciar', denunciarSi: '¿Denunciar? Sí', borrarSi: '¿Borrar? Sí', despegarSi: '¿Despegar? Sí',
 },
 teclas: { mayus: '⇧ Mayús', espacio: 'Espacio', moverVista: 'Mover la vista', mover: 'Mover', subirYBajar: 'Subir y bajar', andar: 'Andar', deprisa: 'Deprisa', correr: 'Correr', pintar: 'Pintar' },
 raton: { aire: 'Girar', calle: 'Mirar', apuntar: 'Elegir sitio', crear: 'Pintar', mover: 'Mover', acercar: 'Acercar', alejar: 'Alejar', grosor: 'Grosor' },
 gestos: { titulo: 'Gestos', nombre: NOMBRE_EMOTE, quitarlo: (gesto: string) => `Quitar el gesto: ${gesto}`, cerrarlos: 'Cerrar los gestos', quitar: 'Quitar' },
 barra: { menu: 'Menú', menuEsc: 'Menú (Esc)', sonido: 'Sonido', ponerSonido: 'Poner el sonido (N)', quitarSonido: 'Quitar el sonido (N)' },
 mapa: {
  ampliar: 'Ampliar el mapa', titulo: 'Mapa de Malasaña', aQueEstacion: 'Metro: ¿a qué estación?', cual: '¿A qué estación?', enPausa: 'En pausa', enElMetro: 'Estás en el metro, Noviciado', estaciones: 'Estaciones', estasAqui: 'Estás aquí',
  tu: 'Tú', otros: 'Otros jugadores', aMedias: 'Pieza a medias', famosa: 'Pieza famosa', bicimad: 'BiciMAD', reparto: 'Bici de reparto', patinete: 'Patinete', monumentos: 'Monumentos', fuentes: 'Fuentes',
  comisaria: 'Comisaría', hospital: 'Hospital', metro: 'Metro', escalera: 'Escalera', norte: 'Brújula: poner el norte arriba', norteArriba: 'Norte arriba',
 },
 metro: {
  noViaja: { alerta: 'Con la policía detrás no puedes coger el metro.', vigilante: 'Mientras te persigan no puedes coger el metro.' },
  llegas: (estacion: string) => `Metro ${estacion}`, seFue: 'Se te ha ido el tren.',
 },
 vista: {
  lienzo: 'Malasaña en 3D', cargando: 'Cargando Malasaña…', sinWebgl: 'Tu navegador no puede mostrar la calle en 3D (necesita WebGL2).', noCarga: 'No se pudo cargar Malasaña.', conexion: 'Comprueba tu conexión e inténtalo de nuevo.',
  stamina: 'Stamina', velocidad: 'Velocidad', datos: 'Datos:',
  mochila: (latas: number, valvulas: number, botes: number, llenos: number, caben: number) => `Mochila: ${latas} latas, ${valvulas} válvulas y ${botes} botes; ${llenos} de ${caben} espacios.`, conExtintor: (m: number) => ` Extintor: ${m} m.`,
  montando: 'Montando la válvula', cargandoBote: 'Cargando el bote',
 },
 pista: {
  calle: (tactil: boolean): string => (tactil ? 'Arrastra para mirar · joystick para andar, al borde para correr' : 'Haz clic para mirar con el ratón'),
  aire: (tactil: boolean): string => (tactil ? 'Un dedo gira, dos mueven y acercan · toca una calle para bajar' : 'Arrastra para girar · botón central para mover · haz clic en una calle para bajar'),
  sinSitio: (pequeno: boolean) => `Por aquí no ${pequeno ? 'hay dónde pegar: ' : 'cabe en este tamaño: prueba otro o '}acércate a una pared, una farola, una señal o una estatua.`,
  pegatina: (tactil: boolean) => `Tu pegatina quedará así · ${tactil ? 'toca otro sitio' : 'mueve el ratón'} para cambiarla`,
  poster: (tactil: boolean) => `Tu póster quedará así · ${tactil ? 'toca otra pared' : 'mueve el ratón'} para cambiarlo de sitio`,
  acercate: (m: number) => `Acércate a la pared marcada: ${m} m`,
  chorro: (tactil: boolean): string => (tactil ? 'Arrastra; en el borde, sube o baja' : 'Arrastra por la pared para pintar · W A S D, mover la vista'),
  pintar: (tactil: boolean): string => (tactil ? 'Arrastra por la pared para pintar' : 'Arrastra por la pared para pintar · la rueda cambia la boquilla'),
 },

 // ---------- las notas: pasajeras ----------
 nota: {
  paredLlena: 'Esta pared ya no admite más.', sinPintura: 'Se acabó la pintura.', enAlerta: 'Espera a que pase la patrulla.', sinLatas: 'No te quedan latas. Busca una por la acera.', noQuedanLatas: 'No te quedan latas.',
  enElSuelo: 'Espera a levantarte.', trepando: { reja: 'Espera a bajar de la reja.', escalera: 'Espera a acabar con la escalera.', borde: 'Espera a acabar de trepar.', cuerda: 'Colgado no: suelta antes la cuerda.' },
  entreNiveles: 'Espera a parar en un nivel para pintar.', teSiguen: 'Te persigue el vigilante.', teSigueGuardia: 'Te persigue el guardia.', enLaVia: 'Sube antes al andén.', enElAire: 'Espera a tocar el suelo.',
  ayuda: { persiguen: '¡Persiguen a alguien! Tírale una lata a la policía o píntales delante', 'te-ayudan': '¡Te han echado una mano!', 'se-va': 'Uno se va a por otro', 'te-han-visto': '¡Te han visto pintar!' },
  vigilante: {
   descubre: '¡Te ha visto el vigilante! Sal por una reja.', pierde: 'El vigilante te ha perdido.', escapa: 'El vigilante no te sigue fuera.', escapaYLlama: 'El vigilante no te sigue fuera, pero ha llamado a la policía.',
   echado: (s: number) => `El vigilante te ha echado: ${s} s más atento.`,
  },
  guardia: { descubre: '¡Te ha visto el guardia! Corre: a la calle no te sigue.', pierde: 'El guardia te ha perdido.', escapa: 'El guardia no te sigue a la calle.', escapaYLlama: 'El guardia no te sigue a la calle, pero ha avisado a la policía.' },
  sinBocetos: (tactil: boolean) => `Dibuja un boceto en tu cuaderno${tactil ? '' : ' (L)'} para que la pieza cuente.`, sinSitioBoceto: 'Aquí no cabe un boceto: a mano alzada.',
  muchas: (x: number) => `Tienes ${x} piezas a medias: termina o deja alguna.`, teSueltan: 'Te sueltan. Lo pintado sigue ahí.', rescate: 'De ahí no se podía salir: estás en la calle más cercana.',
  policiaAlSuelo: (s: number) => `¡Policía al suelo! Tarda ${s} s en levantarse.`, olvida: 'Se le ha olvidado lo que ha visto: ya no llama a nadie.', caidoBici: 'Atropello: ha quedado inconsciente.', caido: 'Inconsciente: no se acordará de nada.',
  confuso: (s: number) => `¡Le has dado! Confuso ${s} s.`, aturdido: (s: number) => `¡Le has dado! Aturdido ${s} s.`, fallas: 'Has fallado.',
  lata: (x: number) => `Lata a la mochila: llevas ${x}.`, lataCae: (x: number) => `No cabe otra: se te ha caído una (llevas ${x}).`, pierdesLata: (x: number) => `Ibas hasta arriba: se te ha caído una lata (llevas ${x}).`,
  cargado: (m: number) => `Cargado: ${m} m de chorro.`, noCabe: 'No cabe en la mochila.', valvula: 'Una válvula de aire. Con un extintor vacío, montas el de pintura.', bote: 'Un bote de pintura: son 40 m de chorro.',
  extintor: 'Un extintor vacío. Pesa: ni sprint ni bici. Le falta una válvula.', cuelga: 'Desde aquí te puedes colgar de la fachada.',
  colgado: (tactil: boolean) => `Colgado: ${tactil ? 'joystick arriba y abajo' : 'W y S'} para cambiar de nivel. En cada uno puedes pintar.`,
  choqueCon: (apodo: string) => `Choque con ${apodo}`, choque: 'Choque de manos', vieneGuardia: 'Han avisado al guardia: viene hacia aquí.', vecino: 'Un vecino te ha visto desde su balcón: si sigues pintando, llama a la policía.',
  sinCruce: 'Ese cruce todavía no está en 3D.', limpiadaEn: (calle: string) => `Han limpiado tu pieza de ${calle}.`, limpiadaAMedias: 'Han limpiado una de tus piezas a medias.', limpiada: 'Han limpiado una de tus piezas.',
  famosa: (fotos: number, calle: string | null) => `¡Pieza famosa! ${fotos} fotos a la tuya${calle ? ` de ${calle}` : ''}: ya sale en el mapa.`, foto: 'Un turista le ha hecho una foto a tu pieza.',
  barrendero: (calle: string | null) => `El barrendero va a limpiar tu pieza${calle ? ` de ${calle}` : ''}.`, yaNoAMedias: 'Esta pieza ya no está a medias: se ha cerrado, o ya no está en la pared.',
  estropeado: 'Algún graffiti guardado estaba estropeado y no se ha podido recuperar.', noSeLee: 'No se pudo leer lo que tenías pegado en este navegador.',
  sinSitioFirma: 'No queda espacio para guardar la firma.', siguePegatina: 'No queda espacio para guardar el cambio: la pegatina sigue ahí.', siguePoster: 'No queda espacio para guardar el cambio: el póster sigue ahí.',
  noSePega: 'Ahí no se puede pegar.', sinFirma: 'No se ha podido preparar tu firma. Prueba a dibujarla otra vez.',
  sinSitioPoster: 'No queda espacio para guardar el póster. Lo que ya tenías sigue intacto.', sinGuardarPoster: 'No se puede guardar en este navegador: el póster se perderá al recargar.', pegado: 'Pegado. De momento solo se ve en este navegador: los demás todavía no lo ven.',
  sinSitioPegatina: 'No queda espacio para guardar la pegatina. Lo que ya tenías sigue intacto.', sinGuardarPegatina: 'No se puede guardar en este navegador: la pegatina se perderá al recargar.', pegada: 'Pegada. De momento solo se ve en este navegador: los demás todavía no la ven.',
  deOtro: 'Esto lo ha puesto otra persona.', zonaVigilada: (s: number) => `Zona vigilada: ${s} s. Aléjate o espera.`, cargandoPintado: 'Espera un momento: todavía se está cargando lo pintado aquí.', piezaLlena: 'Esta pieza ya está llena.',
  noSeCambia: 'Aquí no se puede cambiar.', sinSitioAMedias: 'No queda espacio: esta pieza a medias perderá su boceto al recargar.', terminada: 'Pieza terminada.', sinTrazos: 'Te has quedado sin trazos: esta pieza se queda como está.',
  trazoNoCabe: 'Esta pieza ya está llena: este trazo no se guarda.', sinSitioTrazo: 'No queda espacio: este trazo se perderá al recargar.', sinGuardarTrazo: 'No se puede guardar en este navegador: lo pintado se perderá al recargar.',
  guardado: 'Guardado en este navegador. Los demás todavía no lo ven.', sigueSuCamino: 'Sigue su camino: no va a decir nada.', avisaGuardia: 'Ha avisado al guardia: viene hacia aquí.', avisaPolicia: 'Ha llamado a la policía.', esSecreta: '¡Es policía secreta!',
  malaCaida: (m: string, s: number) => `Caída de ${m} m: cojeas ${s} s, sin correr ni saltar.`, atropellado: (kmh: number, s: number) => `Atropellado a ${kmh} km/h: cojeas ${s} s, sin correr ni saltar.`,
  enMoto: '¡Vienen en moto! No saltan las rejas con ella.', helicoptero: 'El helicóptero te va a cortar la escalera: baja colgándote de la fachada.', esquinazo: '¡Les has dado esquinazo!',
  ahoraNo: 'Ahora no: te están siguiendo.', aquiNo: 'Aquí no.', noSeDeja: 'Aquí no puedes dejarlo.', nadieATiro: (m: number) => `Nadie a tiro: tienes que verlo, a menos de ${m} m.`,
  avanzaObra: (calle: string, va: number, total: number, ahora: string) => `Pieza terminada. ${calle}, hecha: ${va} de ${total}. Ahora, ${ahora}.`,
  esperaASalir: 'Espera a salir a la calle.', estanLlamando: 'Están llamando a la policía.', bajateParaDibujar: (patinete: boolean) => `Bájate ${patinete ? 'del patinete' : 'de la bici'} para dibujar.`,
  enLaCarretera: 'En la carretera no: súbete a la acera.', enLaViaNo: 'En la vía no: súbete al andén.', nadieCerca: 'Nadie cerca', yaPuedes: 'Ya puedes jugar online: pasa desde la pausa.', seQueda: 'Se queda como está.',
  noGesticula: { suelo: 'En el suelo no.', bici: 'Bájate para hacer gestos.', ocupadas: 'Con las manos ocupadas no.', aire: 'En el aire no.' },
 },
 /** Por qué no se puede pegar donde se toca. */
 noPega: {
  lejos: (m: number, alcance: number) => `Estás a ${m} m: acércate a ${alcance} m o menos.`, tapada: 'Eso lo tapa un edificio.', paredTapada: 'Esa pared la tapa otro edificio.', reja: 'Hay una reja en medio.',
  noCabePegatina: 'Aquí no cabe la pegatina.', noCabePegatinaAsi: 'Aquí no cabe la pegatina en este tamaño.', noCabePoster: 'Aquí no cabe el póster.', noCabePosterAsi: 'Aquí no cabe el póster en este tamaño.',
  sinCalle: 'Ahí no hay calle: toca una calle para bajar.',
 },
 noPinta: {
  lejos: 'Acércate a una pared.', 'no-cabe': 'Esta pared es demasiado estrecha.', 'sin-hueco': 'Aquí no hay sitio para pintar.', alto: 'Ahí no llega el chorro.',
  pequena: 'Esta pared se queda pequeña para el extintor.', sinValvula: 'Le falta la válvula.',
  vacio: (tactil: boolean) => `El extintor está vacío. Cárgalo con un bote${tactil ? ': «Recargar»' : ' (R)'}.`, montado: (tactil: boolean) => `Extintor de pintura montado. Cárgalo con un bote${tactil ? ': «Recargar»' : ' (R)'}.`,
  noRueda: (tactil: boolean) => `Con el extintor a cuestas no se monta. Déjalo en el suelo${tactil ? ': «Dejar extintor»' : ' (G)'}.`,
 },

 // ---------- el tutorial ----------
 tarjeta: {
  siguiente: 'Siguiente', terminar: 'Terminar', anterior: 'Anterior', vaPor: (x: number, de: number) => `${x} de ${de}`, como: 'Cómo', saltarlo: 'Saltar el tutorial', ahoraNo: 'Ahora no',
  previo: 'Para jugar online, antes haz estos pasos en local.', vale: 'Vale',
 },
 /** Los números, ya escritos. En pantalla táctil no se nombran teclas: los botones, entre « ». */
 tutorial: (x: Numeros): Record<IdPaso, TextoPaso> => ({
  andar: {
   titulo: 'Andar y mirar', haz: 'Anda un poco: W A S D', texto: `${CON_TECLA} ${x.stamina} segundos de stamina a tope y luego más despacio.`,
   tactil: { haz: 'Anda un poco con el joystick', texto: 'El joystick de la izquierda anda, y al borde corre; arrastrando por la pantalla miras.' },
  },
  obra: { titulo: 'La obra', texto: `El chip amarillo dice qué calle te toca y a cuántos metros, con una flecha. Una pieza en cada calle, en orden: ${x.primera} calles la primera vez.` },
  latas: { titulo: 'Las latas', haz: 'Coge una lata de la acera', texto: `Sin latas no se pinta. Empiezas con ${x.lleva} y por la acera hay más, amarillas y negras: se cogen pasando por encima. En la mochila caben ${x.caben}.` },
  cuaderno: { titulo: 'El cuaderno', haz: 'Dibuja un boceto en el cuaderno (L)', texto: cuadernoDe('L (o el botón Cuaderno)', x.hojas), tactil: { haz: 'Dibuja un boceto en el cuaderno', texto: cuadernoDe('«Cuaderno»', x.hojas) } },
  pieza: { titulo: 'Repasar el boceto', haz: 'Repasa tu boceto en una pared (F)', texto: piezaDe('F (o Graffiti)', x), tactil: { haz: 'Repasa tu boceto en una pared', texto: piezaDe('«Graffiti»', x) } },
  testigos: { titulo: 'Te ven', texto: `Quien te ve pintar se para y decide: casi todos pasan, uno de cada cinco llama durante ${x.llamar} segundos y entonces sale la patrulla, y uno de cada cien es policía de paisano y va a por ti. Si das con una lata a quien llama, se le olvida.` },
  patrulla: { titulo: 'La patrulla', texto: patrullaDe('Q (o Tirar lata)', x), tactil: { texto: patrullaDe('«Tirar lata»', x) } },
  cogido: { titulo: 'Si te cogen', texto: `Sales de una comisaría, ${x.comisaria === '0' ? 'sin' : `con ${x.comisaria}`} latas, o de un hospital, con ${x.hospital} y cojeando un rato. Son ${x.vigilada} segundos sin poder pintar a ${x.radio} metros a la redonda, y pierdes la racha. Lo pintado, lo pegado y la obra no se pierden.` },
  calabozo: { titulo: 'Tres y a casa', texto: `Con ${x.detenciones} detenciones en el día (también cuentan los guardias del metro) sale el expediente. En local te sueltan, la cuenta vuelve a cero y sigues jugando; online, no vuelves a la calle hasta la medianoche de Madrid.` },
  pegar: {
   titulo: 'Pósters y pegatinas', texto: 'Con E (o Sticker) pegas un póster en una fachada o una pegatina en señales, farolas y semáforos. La firma se dibuja una vez; antes de pegar, T (o Tamaño) cambia el tamaño.',
   tactil: { texto: 'Con «Sticker» pegas un póster en una fachada o una pegatina en señales, farolas y semáforos. La firma se dibuja una vez; antes de pegar, «Tamaño» cambia el tamaño.' },
  },
  barrio: {
   titulo: 'Por el barrio', texto: 'Espacio trepa las rejas y sube por las escaleras de incendios; C te agacha y te ven a la mitad de distancia; B coge una bici o un patinete; T en una boca de metro te lleva a otra estación; V abre los gestos.',
   tactil: { texto: 'Los botones salen al acercarte: «Trepar» las rejas, «Subir» por las escaleras de incendios, «Coger» una bici o un patinete y «Metro» en una boca. Con «Agacharse» te ven a la mitad de distancia. «Gestos» abre la rueda de gestos.' },
  },
  extintor: { titulo: 'El extintor de pintura', texto: extintorDe('Con R montas la válvula o cargas un bote, y luego F', x), tactil: { texto: extintorDe('Monta la válvula con «Montar» o carga un bote con «Recargar»; luego, «Graffiti»', x) } },
  ajustes: {
   titulo: 'Ajustes y ropa', texto: 'N quita el sonido. En Ajustes, desde la pausa, están «Reducir movimiento» y tu cuenta. La ropa no se compra: se gana jugando.',
   tactil: { texto: 'El altavoz de arriba quita el sonido. En Ajustes, desde la pausa, están «Reducir movimiento» y tu cuenta. La ropa no se compra: se gana jugando.' },
  },
  compartida: { titulo: 'La calle compartida', texto: 'Con cuenta y online, lo que pintas lo ven todos y cada calle es de la crew con más piezas en pie. Sin cuenta, lo que pintas solo lo ves tú.' },
 }),

 // ---------- lo que dice la gente ----------
 /** Al escribir más: las mismas en los dos idiomas y en el mismo orden (ver `fraseDicha`), y sin repetir ninguna. Las reglas de cada una, en charlas.ts, opiniones.ts y vecino.ts. */
 frases: {
  opinion: {
   bien: ['¡Qué pasada!', '¡Esto es arte!', '¡Menudo nivel!', '¡Me encanta!', '¡Vaya colores!', '¡Olé tú!', '¡Alegra la calle!', '¡Tremendo!', '¡De museo!', '¡Quiero una foto!'],
   normal: ['Ni fu ni fa.', 'Bueno… está.', 'He visto mejores.', 'Le falta algo.', 'No sé qué decirte.', 'Psé.', 'Regular, ¿no?', 'Tiene un pase.', 'Será moderno.', 'Pues vale.'],
   mal: ['Vaya mamarracho.', 'Eso lo hace mi sobrino.', '¡Qué asco!', 'Otra pared arruinada.', '¿Y esto quién lo limpia?', 'Menuda chapuza.', 'Me duelen los ojos.', 'Vergüenza debería darte.', 'Ni gratis lo quiero.', 'Eso no es arte ni es nada.'],
  },
  gritos: ['¡Eh, tú! ¡Que te estoy viendo!', '¡Oye! ¡Esa pared no es tuya!', '¡Que hay uno pintando aquí abajo!', '¡Deja la pared en paz!', '¡Que llamo a la policía!'],
  historias: [
   // Con misterio
   ['Debajo de esa pintura hay otra.', 'Y debajo, otra. Van por capas.', 'La calle es cada vez más estrecha.'],
   ['Yo antes corría más que tú.', 'Me pillaron por atarme un cordón.', 'Desde entonces, velcro.'],
   ['En Noviciado hay un tren de más.', 'No sale en ningún horario.', 'Dicen que la pintura sigue fresca.'],
   ['Aquí se gritaba «¡agua!».', 'Y no era porque lloviera.', 'Si lo oyes, corre. Luego preguntas.'],
   ['El gris lo ponen de madrugada.', 'Cada año es un poco más gris.', 'Da igual: las paredes se acuerdan.'],
   ['Ese gato no es de nadie.', 'Solo cruza donde hubo una pieza.', 'Síguelo. Yo no te he dicho nada.'],
   ['Hay botes sueltos por la calle.', 'No se caen solos, ¿sabes?', 'Alguien quiere que sigas.'],
   ['Las mejores firmas están arriba.', 'En azoteas que nadie ha pisado.', 'Nadie que haya bajado, digo.'],
   // Con humor
   ['Yo también tuve un apodo.', 'Me lo borraron un martes.', 'Los martes ya no salgo.'],
   ['¿Oyes los gritos de ese balcón?', 'Se sabe todas las firmas.', 'Quien odia así, ha pintado.'],
   ['Cinco crews y una pared buena.', 'Llevan años peleándosela.', 'De momento va ganando la pared.'],
   ['Bajé a por pan hace once años.', 'Me quedé mirando una pared.', 'El pan, al final, regular.'],
   ['Con tu firma me suben el alquiler.', 'Dicen que da ambiente.', 'Firma más feo, por favor.'],
   ['Huele a pintura de hoy.', 'La de ayer huele a lejía.', 'La de mañana, a tus manos.'],
  ] as readonly Historia[],
  oficio: {
   perro: ['Solo ladra a los uniformes.', 'Y siempre se para en esa pared.', 'Algo huele ahí debajo.'],
   carrito: ['Chsss, que se acaba de dormir.', '¿Que suena a lata? Serán gases.', 'Vale. Tú no has visto nada.'],
   barrendero: ['Yo no borro: paso página.', 'Hay una firma que siempre vuelve.', 'Esa ya ni la toco.'],
   turista: ['En mi guía falta esta calle.', 'Alguien arrancó la página.', '¿Tú sabes qué ponía?'],
  } as Record<Rol, Historia>,
  seCalla: ['Ya he hablado de más.', 'Hasta ahí puedo contar.', 'Lo demás, pregúntaselo a la pared.', 'Anda, que se te seca la pintura.'],
  teHaVisto: ['No he visto nada. Todavía.', 'Si preguntan, medías dos metros.', 'Hay paredes que es mejor no tocar.', 'Otra capa más, ¿no?', 'Con lo limpia que estaba. Es broma.', 'Se te oye la lata desde la plaza.', 'Yo que tú no firmaría con prisa.'],
 },
};
export type Textos = typeof es;
