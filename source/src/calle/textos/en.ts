// Los textos de la calle en inglés: las mismas claves que es.ts, que es quien manda. Suena a la calle, no a traducción; los chistes van por el sentido.
// Siempre las mismas palabras: pieza, piece; obra, the job; racha, streak; latas, cans; bote, canister; cuaderno, sketchbook; boceto, sketch; boquilla, nozzle;
// firma, tag; pegar, stick; repasar, trace; calabozo, lockup; expediente, record; vigilante (patios), guard; guardia (metro), attendant; aturdir, stun.
import type { Numeros } from '../tutorial.ts';
import type { Textos } from './es.ts';

const n = (x: number, uno: string, varios: string) => `${x} ${x === 1 ? uno : varios}`;

const cuadernoDe = (q: string, hojas: string) => `${q} sits you down to draw. It has ${hojas} pages; the first is for your crew’s piece. In local play, time stops while you draw. Anything you paint freehand, without a sketch, doesn’t count.`;
const piezaDe = (q: string, x: Numeros) => `At a wall, ${q}: your sketch shows through on it and you trace it. Eight colors, three nozzles. It counts from ${x.termina}%, and for the job you must be within ${x.cerca} meters of the street that’s up next.`;
const patrullaDe = (q: string, x: Numeros) => `You get ${x.aviso} seconds’ warning, and they come down the real streets, sometimes by motorbike. Lose them and you’re free. ${q} throws one at whoever’s chasing you: no running for ${x.aturde} seconds.`;
const extintorDe = (q: string, x: Numeros) => `There are valves, canisters and empty extinguishers around the streets. ${q} to paint a piece up to ${x.ancho} × ${x.alto} meters without leaving the sidewalk. No sprinting or riding while you carry it.`;

export const en: Textos = {
 idioma: 'Language',
 decimal: x => String(x), porcentaje: x => `${x}%`,
 cerrar: 'Close', cancelar: 'Cancel', salir: 'Exit', volver: 'Back', deshacer: 'Undo', borrar: 'Erase', no: 'No', saltar: 'Skip', reintentar: 'Try again', colores: 'Colors',
 otraVez: 'Couldn’t save it. Try again.',

 tapa: {
  menu: 'Menu', pausa: 'Pause', enPausa: 'Paused', deDia: 'Make it day', deNoche: 'Make it night', seguir: 'Resume', jugar: 'Play',
  pasarALocal: 'Switch to local', seguirEnLocal: 'Resume local', jugarEnLocal: 'Play local', seguirOnline: 'Resume online', pasarAOnline: 'Switch to online', jugarOnline: 'Play online',
  eligeCrew: 'Pick your crew to get in.', eligeApodo: 'Pick a nickname to get in.',
  faltanPasos: x => `Before you play online, the tutorial: ${n(x, 'step', 'steps')} to go.`,
  faltaCrew: 'Pick a crew to play online.', faltaApodo: 'Pick a nickname to play online.', faltaSesion: 'Sign in to play online.',
  cuaderno: 'Sketchbook', obra: 'Job', ropa: 'Clothes', tutorial: 'Tutorial', ajustes: 'Settings', alMapa: 'Back to the map', terminar: 'End game',
  tuApodo: 'Pick your nickname', tuCrew: 'pick your crew', privacidad: 'Privacy', condiciones: 'Terms of Service',
  calabozo: (hora, online) => `${online ? 'Online: in' : 'In'} the lockup until ${hora}`,
  medianoche: deMadrid => (deMadrid ? '00:00 Madrid time' : '00:00'),
 },
 libro: {
  titulo: 'The job and settings', paginas: 'Pages', pagina: { dibujar: 'Draw', obra: 'Job', ajustes: 'Settings' },
  sonido: 'Sound', quieto: 'Reduce motion', loPideElSistema: 'Your system asks for it.', sinGuardar: 'This browser can’t save it: it lasts until you reload.',
 },
 cuenta: {
  cargando: 'Loading your account…', entrar: 'Sign in with Google', fallo: 'Couldn’t sign you in. Try again.', tuya: 'Your account',
  noSeLee: 'Couldn’t read your account.', salir: 'Sign out', record: x => `online record ${x}`, tuCrew: 'Your crew',
  elige: 'Pick your nickname: it’s the only thing about you others will see.', apodo: 'nickname', guardar: 'Save',
  noApodo: { forma: '3 to 16 letters, numbers or _', cogido: 'Someone already has that nickname', fallo: 'Couldn’t save it. Try again.' },
  marcador: 'Leaderboard', cargandoMarcador: 'Loading…', sinRachas: 'No streaks yet. Paint online without getting caught and be the first on the board.',
 },
 crew: {
  elige: 'Pick your crew', seQueda: 'What you’ve done for your crew stays with it, even if you switch.', juntos: 'You paint together to take over the neighborhood’s streets. You can switch later.',
  crews: 'Crews', gente: x => n(x, 'person', 'people'), cambiar: siglas => `Switch to ${siglas}`, entrar: siglas => `Join ${siglas}`,
  pieza: siglas => `The ${siglas} piece`, porEnviar: 'You have online paint waiting to be sent: you can switch as soon as it goes out.',
  esDe: (calle, siglas) => `${calle} belongs to ${siglas}!`, osQuita: (calle, siglas) => `${siglas} took ${calle} from you.`, perdida: calle => `Your crew lost ${calle}.`,
  queda: (calle, cuentas) => `Piece finished. ${calle}: ${cuentas}.`, ganada: (calle, siglas, cuentas) => `${calle} belongs to ${siglas}! ${cuentas}.`,
 },
 ropa: {
  titulo: 'Clothes', gira: 'Drag to turn', como: 'Tap something to put it on, and again to take it off. You earn skins by playing, and they don’t change how the game plays.',
  muneco: 'Your character, in what they’re wearing. Drag or use the arrow keys to turn them', lista: 'What you can wear', fallo: 'Couldn’t save it to your account. Try again.',
  parte: { gorro: 'On your head', mochila: 'Over the backpack', extra: 'Extras', torso: 'Top', piernas: 'Bottom', cadena: 'Around your neck', macuto: 'The backpack' },
  logro: { piezas: 'Pieces', racha: 'Streak', obras: 'Jobs' }, falta: (que, va, de) => `${que} ${va} of ${de}`,
  skins: {
   gorro: ['Cap', 'Beanie', 'Top hat', 'Traffic cone', 'Pizza box', 'Bandana', 'Balaclava'], mochila: ['Pennant', 'Cardboard wings', 'Cape'], extra: ['Sunglasses', 'Clown nose', 'Shoulder pigeon'],
   torso: ['Hoodie', 'Track top', 'Corduroy jacket'], piernas: ['Jeans', 'Track pants', 'Heart boxers'], cadena: ['Dog tag', 'Tin chain', 'Gold chain'], macuto: ['Side pockets', 'Roll-top'],
  },
  estreno: a => `New clothes: ${a}.`, estrenoDos: (a, b) => `New clothes: ${a} and ${b}.`, estrenoMas: (a, b, mas) => `New clothes: ${a}, ${b} and ${mas} more.`,
 },
 obra: {
  titulo: x => `Job ${x}`, preparando: 'Setting up the job…', terminada: 'Finished', hecho: 'One piece on every street. Done.', enOrden: 'Leave a piece on every street, in this order.',
  cuenta: (racha, record) => `Streak ${racha} · Record ${record}`, otra: 'Another job', aqui: 'paint here', racha: x => `Streak ${x}`, rachaDe: x => `Streak of ${x}`,
  toca: (va, total, calle) => `Job: street ${va} of ${total}, ${calle}`, aMetros: x => `, ${n(x, 'meter', 'meters')} away`, enElla: ', you’re on it', yRacha: x => `. Streak of ${x}`,
  rejas: 'You can climb the fences. There’s a guard inside; crouch and you’re harder to see.',
 },

 cuaderno: {
  titulo: 'Your sketchbook', falta: { vacia: 'Draw your piece.', corta: 'It needs more lines.', pequena: 'Make it bigger.', larga: 'This page is full.' },
  tuya: 'Paint it on the street just like this.', lista: 'Ready to paint.', hoja: x => `Page ${x}`, piezaDe: siglas => `${siglas} piece`, paraDibujar: hoja => `${hoja}, for drawing`,
  anterior: 'Previous page', siguiente: 'Next page', sinGuardar: 'This browser can’t save it: you’ll lose the sketch when you reload.', borrarSi: 'Erase? Yes',
 },
 boquilla: 'Nozzle', boquillas: ['Fine nozzle', 'Standard nozzle', 'Wide nozzle'],
 color: ['Black', 'Cream', 'Lime', 'Coral', 'Violet', 'Mint', 'Blue', 'Green'], tamano: tam => `Size: ${tam === 'p' ? 'small' : tam === 'g' ? 'large' : 'medium'}`,
 firma: {
  cambia: 'Change your tag.', dibuja: 'Draw your tag.', conservan: 'Posters you’ve already stuck keep their drawing.', sera: 'It’ll be your poster on the walls of Malasaña.',
  lienzo: 'Canvas for drawing your tag', libre: 'Custom color', pincel: 'Brush', goma: 'Eraser', borrarTodo: 'Erase all', trazo: 'Stroke', grosor: 'Stroke width', guardar: 'Save tag ↗', usar: 'Use my tag ↗',
 },
 pintar: { titulo: 'Paint', dejarla: 'Drop it', extintor: 'Extinguisher', terminada: 'Finished', aMedias: 'Unfinished', aMano: 'Freehand' },

 alerta: {
  cogido: 'You got caught', vieneHelicoptero: 'A helicopter’s coming.', vienePatrulla: 'The patrol’s coming.', perdido: 'You lost them.', secreta: 'Run! An undercover cop is after you.',
  unoYHelicoptero: 'Run! A cop and a helicopter are after you.', helicoptero: 'Run! A helicopter is following you.', uno: 'Run! A cop is after you.', dos: 'Run! Two cops are after you.',
  patrullaEn: s => `Patrol in ${s} s`, helicopteroEn: s => `Helicopter in ${s} s`, teBuscan: 'They’re looking for you: stay out of sight', corre: m => `Run! ${m} m away`,
 },
 testigo: { cerca: 'Someone could see you', visto: 'You’ve been seen', llama: 'They’re calling the police', guardia: 'They’re telling the attendant' },
 salida: {
  titulo: { comisaria: 'POLICE STATION', hospital: 'HOSPITAL' }, teFichan: '1 left: once more and you’re booked', hastaManana: '1 left: once more and see you tomorrow',
  perdidas: x => `You lost ${n(x, 'can', 'cans')}`, requisadas: x => `They took ${n(x, 'can', 'cans')} off you`, racha: x => `Streak lost: ${n(x, 'piece', 'pieces')}`,
  record: x => `Record: ${x}`, cojeas: s => `Limping for ${s} s`, detenciones: (x, tope) => `Arrests: ${x} of ${tope} today`, sigueAhi: 'What you painted is still there.',
 },
 expediente: {
  titulo: 'Police record', enLaFicha: 'POLICE RECORD', revelando: 'Developing the photo', revelandola: 'Developing the photo…', compartir: 'Share', descargada: fichero => `Downloaded: ${fichero}`, sinImagen: 'Couldn’t make the image.',
  piezas: 'Pieces today', detenciones: 'Arrests today', de: (x, tope) => `${x} of ${tope}`, racha: 'Streak', record: 'Streak record', multa: 'Fine for damages', euros: x => `€${x}`,
  sinIdentificar: 'Unidentified', pie: (ano, mes, dia) => `MALASAÑA POLICE STATION · ${ano}-${mes}-${dia}`,
  hasta: hora => `Until tomorrow, ${hora}`, conCargos: 'Released with charges', libre: 'Free to go',
 },
 red: {
  clave: 'Wrong key', sinCuenta: 'Your session expired: sign in again from the menu', sinCuentaCorto: 'Session expired', noInvitada: 'Online isn’t open to your account yet', noInvitadaCorto: 'Not open yet',
  sinCrew: 'Pick your crew in the menu to play online', sinCrewCorto: 'Pick your crew', calabozo: 'You’re in the lockup: no more street for today', calabozoCorto: 'In the lockup',
  moderado: 'You’ve been removed from the shared street', moderadoCorto: 'Off the street', vieja: 'There’s a new version: reload the page', viejaCorto: 'Reload the page',
  sinConexion: 'Offline: it’s saved here and will be sent later', sinConexionCorto: 'Offline', espera: 'It’ll be shared later', esperaCorto: 'On hold', gente: x => `${x} on the street`,
  aviso: {
   lleno: 'There’s no room for anything else around here.', sitio: 'That can’t go there: it’s been removed.', firma: 'Couldn’t share your tag: everything with it has been removed.',
   otro: 'Couldn’t share it: it’s been removed.', quitar: 'Couldn’t erase it.', cupo: 'It’ll be shared later.',
  },
  deTodos: 'This street is everyone’s.', loVeran: 'Everyone will see what you stick or paint, and it may stay forever. You can erase your own from this browser.', entendido: 'Got it',
  otraPestana: 'You’re playing in another tab', jugarAqui: 'Play here',
  quitar: { despegar: 'Peel off', loMio: 'Erase mine', pieza: 'Erase piece' },
  trasDenunciar: {
   hecho: 'Reported: it’s hidden now. Whoever runs the game will review it.', apuntada: 'Reported. Whoever runs the game will review it.', cupo: 'You can’t report any more today. Try again tomorrow.',
   revisada: 'It’s already been reviewed, and it stays.', fallo: 'Couldn’t report it. Try again.',
  },
 },

 mando: {
  trepar: 'Climb', subir: 'Go up', bajar: 'Go down', colgarse: 'Hang', soltarse: 'Let go', bajarse: 'Get down', saltar: 'Jump', dePie: 'Stand up', agacharse: 'Crouch', graffiti: 'Graffiti', sticker: 'Sticker',
  aLaCalle: 'Down to the street', vistaAerea: 'Aerial view', pegarAqui: 'Stick here', cambiarFirma: 'Change tag', otraHoja: 'Other page', colorAntes: '← Color', colorDespues: 'Color →', masFino: 'Thinner', masGrueso: 'Thicker',
  tirarLata: 'Throw can', hablar: 'Talk', alTren: 'Board train', metro: 'Metro', coger: patinete => `Take ${patinete ? 'scooter' : 'bike'}`, dejar: patinete => `Leave ${patinete ? 'scooter' : 'bike'}`,
  montar: 'Fit valve', recargar: 'Refill', dejarExtintor: 'Drop extinguisher', pegar: 'Stick', vigilada: s => `Watched: ${s} s`, seguirPintando: 'Keep painting', pintar: 'Paint', mapa: 'Map', cuaderno: 'Sketchbook', gestos: 'Gestures',
  denunciar: 'Report', denunciarSi: 'Report? Yes', borrarSi: 'Erase? Yes', despegarSi: 'Peel off? Yes',
 },
 teclas: { mayus: '⇧ Shift', espacio: 'Space', moverVista: 'Move the view', mover: 'Move', subirYBajar: 'Up and down', andar: 'Walk', deprisa: 'Faster', correr: 'Run', pintar: 'Paint' },
 raton: { aire: 'Turn', calle: 'Look', apuntar: 'Pick a spot', crear: 'Paint', mover: 'Move', acercar: 'Zoom in', alejar: 'Zoom out', grosor: 'Width' },
 gestos: {
  titulo: 'Gestures', nombre: { hola: 'Wave', choque: 'Fist bump', baile: 'Dance', senala: 'Point', piensa: 'Think', disimula: 'Act cool', aplaude: 'Clap', risa: 'Laugh' },
  quitarlo: gesto => `Stop the gesture: ${gesto}`, cerrarlos: 'Close gestures', quitar: 'Stop',
 },
 barra: { menu: 'Menu', menuEsc: 'Menu (Esc)', sonido: 'Sound', ponerSonido: 'Turn sound on (N)', quitarSonido: 'Turn sound off (N)' },
 mapa: {
  ampliar: 'Open the map', titulo: 'Map of Malasaña', aQueEstacion: 'Metro: which station?', cual: 'Which station?', enPausa: 'Paused', enElMetro: 'You’re in the metro, at Noviciado', estaciones: 'Stations', estasAqui: 'You’re here',
  tu: 'You', otros: 'Other players', aMedias: 'Unfinished piece', famosa: 'Famous piece', bicimad: 'BiciMAD', reparto: 'Delivery bike', patinete: 'Scooter', monumentos: 'Monuments', fuentes: 'Fountains',
  comisaria: 'Police station', hospital: 'Hospital', metro: 'Metro', escalera: 'Fire escape', norte: 'Compass: put north at the top', norteArriba: 'North up',
 },
 metro: {
  noViaja: { alerta: 'You can’t take the metro with the police behind you.', vigilante: 'You can’t take the metro while you’re being chased.' },
  llegas: estacion => `${estacion} metro`, seFue: 'You missed the train.',
 },
 vista: {
  lienzo: 'Malasaña in 3D', cargando: 'Loading Malasaña…', sinWebgl: 'Your browser can’t show the street in 3D (it needs WebGL2).', noCarga: 'Couldn’t load Malasaña.', conexion: 'Check your connection and try again.',
  stamina: 'Stamina', velocidad: 'Speed', datos: 'Data:',
  mochila: (latas, valvulas, botes, llenos, caben) => `Backpack: ${n(latas, 'can', 'cans')}, ${n(valvulas, 'valve', 'valves')} and ${n(botes, 'canister', 'canisters')}; ${llenos} of ${caben} slots.`, conExtintor: m => ` Extinguisher: ${m} m.`,
  montando: 'Fitting the valve', cargandoBote: 'Loading the canister',
 },
 pista: {
  calle: tactil => (tactil ? 'Drag to look · joystick to walk, push to the edge to run' : 'Click to look around with the mouse'),
  aire: tactil => (tactil ? 'One finger turns, two move and zoom · tap a street to go down' : 'Drag to turn · middle button to move · click a street to go down'),
  sinSitio: pequeno => `${pequeno ? 'Nowhere to stick it around here: ' : 'It doesn’t fit here at this size: try another or '}get close to a wall, a streetlight, a sign or a statue.`,
  pegatina: tactil => `This is how your sticker will look · ${tactil ? 'tap another spot' : 'move the mouse'} to change it`,
  poster: tactil => `This is how your poster will look · ${tactil ? 'tap another wall' : 'move the mouse'} to move it`,
  acercate: m => `Get closer to the marked wall: ${m} m`,
  chorro: tactil => (tactil ? 'Drag; at the edge, it goes up or down' : 'Drag along the wall to paint · W A S D, move the view'),
  pintar: tactil => (tactil ? 'Drag along the wall to paint' : 'Drag along the wall to paint · the wheel changes the nozzle'),
 },

 nota: {
  paredLlena: 'This wall can’t take any more.', sinPintura: 'You’re out of paint.', enAlerta: 'Wait for the patrol to pass.', sinLatas: 'You’re out of cans. Look for one on the sidewalk.', noQuedanLatas: 'You’re out of cans.',
  enElSuelo: 'Wait until you’re back up.', trepando: { reja: 'Wait until you’re off the fence.', escalera: 'Wait until you’re off the fire escape.', borde: 'Wait until you’ve finished climbing.', cuerda: 'Not while you’re hanging: let go of the rope first.' },
  entreNiveles: 'Wait until you stop at a level to paint.', teSiguen: 'The guard is after you.', teSigueGuardia: 'The attendant is after you.', enLaVia: 'Get up on the platform first.', enElAire: 'Wait until you touch the ground.',
  ayuda: { persiguen: 'They’re chasing someone! Throw a can at the police or paint in front of them', 'te-ayudan': 'Someone gave you a hand!', 'se-va': 'One’s off after someone else', 'te-han-visto': 'They saw you painting!' },
  vigilante: {
   descubre: 'The guard’s seen you! Get out over a fence.', pierde: 'The guard’s lost you.', escapa: 'The guard won’t follow you outside.', escapaYLlama: 'The guard won’t follow you outside, but they’ve called the police.',
   echado: s => `The guard threw you out: on high alert for ${s} s.`,
  },
  guardia: { descubre: 'The attendant’s seen you! Run: they won’t follow you to the street.', pierde: 'The attendant’s lost you.', escapa: 'The attendant won’t follow you to the street.', escapaYLlama: 'The attendant won’t follow you to the street, but they’ve told the police.' },
  sinBocetos: tactil => `Draw a sketch in your sketchbook${tactil ? '' : ' (L)'} so the piece counts.`, sinSitioBoceto: 'A sketch won’t fit here: go freehand.',
  muchas: x => `You have ${x} unfinished pieces: finish or drop one.`, teSueltan: 'They let you go. What you painted is still there.', rescate: 'There was no way out of there: you’re on the nearest street.',
  policiaAlSuelo: s => `Cop down! They’ll need ${s} s to get up.`, olvida: 'They’ve forgotten what they saw: no more calls.', caidoBici: 'You ran them over: out cold.', caido: 'Out cold: they won’t remember a thing.',
  confuso: s => `Hit! Confused for ${s} s.`, aturdido: s => `Hit! Stunned for ${s} s.`, fallas: 'You missed.',
  lata: x => `Can in the backpack: you have ${x}.`, lataCae: x => `No room for another: you dropped one (you have ${x}).`, pierdesLata: x => `You were loaded: you dropped a can (you have ${x}).`,
  cargado: m => `Loaded: ${m} m of spray.`, noCabe: 'It doesn’t fit in the backpack.', valvula: 'An air valve. With an empty extinguisher, you can build the paint one.', bote: 'A paint canister: that’s 40 m of spray.',
  extintor: 'An empty extinguisher. It’s heavy: no sprinting, no riding. It needs a valve.', cuelga: 'You can hang down the front of the building from here.',
  colgado: tactil => `Hanging: ${tactil ? 'joystick up and down' : 'W and S'} to change level. You can paint at each one.`,
  choqueCon: apodo => `Fist bump with ${apodo}`, choque: 'Fist bump', vieneGuardia: 'Someone told the attendant: they’re on their way.', vecino: 'A neighbor’s seen you from their balcony: keep painting and they’ll call the police.',
  sinCruce: 'That junction isn’t in 3D yet.', limpiadaEn: calle => `They cleaned off your piece on ${calle}.`, limpiadaAMedias: 'They cleaned off one of your unfinished pieces.', limpiada: 'They cleaned off one of your pieces.',
  famosa: (fotos, calle) => `Famous piece! ${n(fotos, 'photo', 'photos')} of yours${calle ? ` on ${calle}` : ''}: it’s on the map now.`, foto: 'A tourist took a photo of your piece.',
  barrendero: calle => `The street sweeper’s about to clean off your piece${calle ? ` on ${calle}` : ''}.`, yaNoAMedias: 'This piece isn’t unfinished anymore: it was closed, or it’s gone from the wall.',
  estropeado: 'Some saved graffiti was damaged and couldn’t be recovered.', noSeLee: 'Couldn’t read what you’d stuck up in this browser.',
  sinSitioFirma: 'There’s no space left to save your tag.', siguePegatina: 'There’s no space left to save the change: the sticker is still there.', siguePoster: 'There’s no space left to save the change: the poster is still there.',
  noSePega: 'You can’t stick anything there.', sinFirma: 'Couldn’t get your tag ready. Try drawing it again.',
  sinSitioPoster: 'There’s no space left to save the poster. What you already had is safe.', sinGuardarPoster: 'This browser can’t save it: you’ll lose the poster when you reload.', pegado: 'Stuck. For now it only shows in this browser: nobody else can see it yet.',
  sinSitioPegatina: 'There’s no space left to save the sticker. What you already had is safe.', sinGuardarPegatina: 'This browser can’t save it: you’ll lose the sticker when you reload.', pegada: 'Stuck. For now it only shows in this browser: nobody else can see it yet.',
  deOtro: 'Someone else put this here.', zonaVigilada: s => `Watched area: ${s} s. Move away or wait.`, cargandoPintado: 'Hang on: what’s painted here is still loading.', piezaLlena: 'This piece is full.',
  noSeCambia: 'You can’t change that here.', sinSitioAMedias: 'There’s no space left: this unfinished piece will lose its sketch when you reload.', terminada: 'Piece finished.', sinTrazos: 'You’re out of strokes: this piece stays as it is.',
  trazoNoCabe: 'This piece is full: this stroke won’t be saved.', sinSitioTrazo: 'There’s no space left: you’ll lose this stroke when you reload.', sinGuardarTrazo: 'This browser can’t save it: you’ll lose what you painted when you reload.',
  guardado: 'Saved in this browser. Nobody else can see it yet.', sigueSuCamino: 'They’re moving on: they won’t say a thing.', avisaGuardia: 'They told the attendant, who’s on the way.', avisaPolicia: 'They called the police.', esSecreta: 'It’s an undercover cop!',
  malaCaida: (m, s) => `${m} m fall: you’ll limp for ${s} s, no running or jumping.`, atropellado: (kmh, s) => `Hit at ${kmh} km/h: you’ll limp for ${s} s, no running or jumping.`,
  enMoto: 'They’re on motorbikes! They can’t jump fences on them.', helicoptero: 'The helicopter’s going to cut off your stairs: hang down the front of the building.', esquinazo: 'You shook them off!',
  ahoraNo: 'Not now: they’re after you.', aquiNo: 'Not here.', noSeDeja: 'You can’t leave it here.', nadieATiro: m => `Nobody in range: you have to see them, less than ${m} m away.`,
  avanzaObra: (calle, va, total, ahora) => `Piece finished. ${calle} done: ${va} of ${total}. Next, ${ahora}.`,
  esperaASalir: 'Wait until you’re out on the street.', estanLlamando: 'They’re calling the police.', bajateParaDibujar: patinete => `Get off the ${patinete ? 'scooter' : 'bike'} to draw.`,
  enLaCarretera: 'Not on the road: get on the sidewalk.', enLaViaNo: 'Not on the track: get on the platform.', nadieCerca: 'Nobody nearby', yaPuedes: 'You can play online now: switch from the pause menu.', seQueda: 'It stays as it is.',
  noGesticula: { suelo: 'Not while you’re down.', bici: 'Get off to make gestures.', ocupadas: 'Not with your hands full.', aire: 'Not in midair.' },
 },
 noPega: {
  lejos: (m, alcance) => `You’re ${m} m away: get within ${alcance} m.`, tapada: 'There’s a building in the way.', paredTapada: 'Another building covers that wall.', reja: 'There’s a fence in the way.',
  noCabePegatina: 'The sticker doesn’t fit here.', noCabePegatinaAsi: 'The sticker doesn’t fit here at this size.', noCabePoster: 'The poster doesn’t fit here.', noCabePosterAsi: 'The poster doesn’t fit here at this size.',
  sinCalle: 'There’s no street there: tap a street to go down.',
 },
 noPinta: {
  lejos: 'Get close to a wall.', 'no-cabe': 'This wall is too narrow.', 'sin-hueco': 'There’s no room to paint here.', alto: 'The spray won’t reach there.',
  pequena: 'This wall’s too small for the extinguisher.', sinValvula: 'It needs a valve.',
  vacio: tactil => `The extinguisher is empty. Load it with a canister${tactil ? ': “Refill”' : ' (R)'}.`, montado: tactil => `Paint extinguisher ready. Load it with a canister${tactil ? ': “Refill”' : ' (R)'}.`,
  noRueda: tactil => `You can’t ride while carrying the extinguisher. Put it down${tactil ? ': “Drop extinguisher”' : ' (G)'}.`,
 },

 tarjeta: {
  siguiente: 'Next', terminar: 'Finish', anterior: 'Previous', vaPor: (x, de) => `${x} of ${de}`, como: 'How', saltarlo: 'Skip the tutorial', ahoraNo: 'Not now',
  previo: 'To play online, do these steps in local play first.', vale: 'OK',
 },
 tutorial: x => ({
  andar: {
   titulo: 'Walk and look', haz: 'Walk a little: W A S D', texto: `W A S D or ↑ ↓ to walk, and the mouse to look (a click captures it). Shift runs: ${x.stamina} seconds of stamina flat out, then slower.`,
   tactil: { haz: 'Walk a little with the joystick', texto: 'The joystick on the left walks, and runs at the edge; drag across the screen to look.' },
  },
  obra: { titulo: 'The job', texto: `The yellow chip says which street is next and how many meters away, with an arrow. One piece on every street, in order: ${x.primera} streets the first time.` },
  latas: { titulo: 'The cans', haz: 'Pick up a can from the sidewalk', texto: `No cans, no painting. You start with ${x.lleva}, and there are more on the sidewalk, yellow and black: walk over them to pick them up. The backpack holds ${x.caben}.` },
  cuaderno: { titulo: 'The sketchbook', haz: 'Draw a sketch in the sketchbook (L)', texto: cuadernoDe('L (or the Sketchbook button)', x.hojas), tactil: { haz: 'Draw a sketch in the sketchbook', texto: cuadernoDe('“Sketchbook”', x.hojas) } },
  pieza: { titulo: 'Trace the sketch', haz: 'Trace your sketch on a wall (F)', texto: piezaDe('F (or Graffiti)', x), tactil: { haz: 'Trace your sketch on a wall', texto: piezaDe('“Graffiti”', x) } },
  testigos: { titulo: 'You’re being watched', texto: `Anyone who sees you paint stops and decides: most walk on, one in five calls for ${x.llamar} seconds and then the patrol sets out, and one in a hundred is undercover and comes for you. Hit a caller with a can and they’ll forget.` },
  patrulla: { titulo: 'The patrol', texto: patrullaDe('Q (or Throw can)', x), tactil: { texto: patrullaDe('“Throw can”', x) } },
  cogido: { titulo: 'If they catch you', texto: `You leave a police station with ${x.comisaria === '0' ? 'no' : x.comisaria} cans, or a hospital with ${x.hospital} and a limp. No painting for ${x.vigilada} seconds within ${x.radio} meters, and you lose your streak. You keep what you painted and stuck, and the job.` },
  calabozo: { titulo: 'Three and you’re out', texto: `With ${x.detenciones} arrests in a day (metro attendants count too) your record comes out. In local play they let you go, the count resets and you play on; online, you’re off the street until midnight in Madrid.` },
  pegar: {
   titulo: 'Posters and stickers', texto: 'E (or Sticker) puts a poster on a building or a sticker on signs, streetlights and traffic lights. You draw your tag once; before sticking, T (or Size) changes the size.',
   tactil: { texto: '“Sticker” puts a poster on a building or a sticker on signs, streetlights and traffic lights. You draw your tag once; before sticking, “Size” changes the size.' },
  },
  barrio: {
   titulo: 'Around the neighborhood', texto: 'Space climbs fences and fire escapes; C crouches, so they only see you from half as far; B takes a bike or a scooter; T at a metro entrance takes you to another station; V opens the gestures.',
   tactil: { texto: 'Buttons show up as you get close: “Climb” fences, “Go up” fire escapes, “Take” a bike or a scooter, and “Metro” at an entrance. “Crouch” and they only see you from half as far. “Gestures” opens the gesture wheel.' },
  },
  extintor: { titulo: 'The paint extinguisher', texto: extintorDe('R fits the valve or loads a canister, then F', x), tactil: { texto: extintorDe('Use “Fit valve” or load one with “Refill”, then “Graffiti”', x) } },
  ajustes: {
   titulo: 'Settings and clothes', texto: 'N turns the sound off. In Settings, from the pause menu, you’ll find “Reduce motion” and your account. You can’t buy clothes: you earn them by playing.',
   tactil: { texto: 'The speaker at the top turns the sound off. In Settings, from the pause menu, you’ll find “Reduce motion” and your account. You can’t buy clothes: you earn them by playing.' },
  },
  compartida: { titulo: 'The shared street', texto: 'With an account and online, everyone sees what you paint, and each street belongs to the crew with the most pieces still up. Without an account, only you see what you paint.' },
 }),

 frases: {
  opinion: {
   bien: ['That’s sick!', 'Now that’s art!', 'Next level!', 'I love it!', 'Those colors!', 'You go!', 'Cheers up the street!', 'Awesome!', 'Museum stuff!', 'I want a photo!'],
   normal: ['Meh.', 'Well… it’s there.', 'I’ve seen better.', 'Something’s missing.', 'Not sure what to say.', 'Pfft.', 'So-so, right?', 'It’ll pass.', 'Must be modern.', 'Okay then.'],
   mal: ['What an eyesore.', 'My nephew could do that.', 'Gross!', 'Another ruined wall.', 'And who cleans this up?', 'What a botch job.', 'My eyes hurt.', 'You should be ashamed.', 'Not even for free.', 'That’s not art. That’s nothing.'],
  },
  gritos: ['Hey, you! I can see you!', 'Oi! That’s not your wall!', 'Someone’s painting down here!', 'Leave that wall alone!', 'I’m calling the police!'],
  historias: [
   ['There’s more paint under that paint.', 'And more under that. It’s all layers.', 'The street keeps getting narrower.'],
   ['I used to run faster than you.', 'Got caught tying my shoelace.', 'It’s been velcro ever since.'],
   ['Noviciado has one train too many.', 'It’s not on any timetable.', 'They say the paint’s still wet.'],
   ['People used to yell “agua!” here.', 'And not because it was raining.', 'If you hear it, run. Ask later.'],
   ['They put the gray on before dawn.', 'Every year it’s a bit grayer.', 'Doesn’t matter: walls remember.'],
   ['That cat is nobody’s.', 'It only crosses where a piece was.', 'Follow it. I told you nothing.'],
   ['There are canisters lying around.', 'They don’t fall by themselves, OK?', 'Someone wants you to keep going.'],
   ['The best tags are up high.', 'On rooftops nobody’s ever been to.', 'Nobody who came down, I mean.'],
   ['I had a nickname too, once.', 'They wiped it off on a Tuesday.', 'I don’t go out on Tuesdays now.'],
   ['Hear the yelling on that balcony?', 'That one knows every tag by heart.', 'Nobody hates like that but a writer.'],
   ['Five crews and one good wall.', 'They’ve fought over it for years.', 'So far, the wall’s winning.'],
   ['I went out for bread 11 years ago.', 'I stopped to look at a wall.', 'The bread turned out so-so.'],
   ['Your tag is putting my rent up.', 'They say it adds atmosphere.', 'Tag uglier, please.'],
   ['It smells of today’s paint.', 'Yesterday’s smells of bleach.', 'Tomorrow’s, of your hands.'],
  ],
  oficio: {
   perro: ['This one only barks at uniforms.', 'And always stops at that wall.', 'Something smells under there.'],
   carrito: ['Shhh, they’ve just dropped off.', 'Sounds like a can? Must be gas.', 'Fine. You didn’t see a thing.'],
   barrendero: ['I don’t erase: I turn the page.', 'There’s one tag that always returns.', 'I don’t even touch that one now.'],
   turista: ['This street isn’t in my guidebook.', 'Someone tore the page out.', 'Do you know what it said?'],
  },
  seCalla: ['I’ve said too much already.', 'That’s as much as I can tell.', 'Ask the wall about the rest.', 'Go on, your paint’s drying.'],
  teHaVisto: ['I didn’t see a thing. Yet.', 'If they ask, you were 7 feet tall.', 'Some walls are best left alone.', 'One more coat, huh?', 'And it was so clean. Just kidding.', 'I can hear your can from the square.', 'I wouldn’t rush that tag.'],
 },
};
