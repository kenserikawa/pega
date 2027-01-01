// Malasaña en 3D: carga la zona, monta la escena y pone la barra, los pósters y los créditos.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Cruce, Zona } from '../../datos/lib/tipos.ts';
import { caja } from '../../datos/lib/plano.ts';
import { centroDeCaja, cruceMasCercano, vistaMovida, volverAUltima } from './aire.ts';
import { Brujula } from './Brujula.tsx';
import { type Chorro, Controles } from './controles.ts';
import { Escena, type Modo, type QueTrepa, type QuienVigila, type SucesoAtropello, type Salida } from './escena.ts';
import { type Hueco, tapar } from './huecos.ts';
import { type DatosHuecos, RevisionHuecos } from './RevisionHuecos.tsx';
import { claveLocal, conFirma, conPegatina, conPoster, deOtraPestana, escribir, GIRO_MAX, GIRO_PEGATINA, leer, limpiar as sinSobras, type ModoGuardado, nuevoId, type Pegado, type Pegatina, type Poster, sinPegatina, sinPoster } from './guardado.ts';
import { type Alerta, AvisoPatrulla, AvisoTestigo, Crear, type HojaEnPared, type Testigo } from './Crear.tsx';
import type { SucesoGente, Transeunte } from './transeuntes.ts';
import { cambiarGraffiti, conTrazo, type Graffiti, leerGraffiti, llena, medidas, type Pieza, sinPieza, type Trazo } from './graffiti.ts';
import { Mandos } from './Mandos.tsx';
import { MapaAmpliado, MinimapaCalle } from './MinimapaCalle.tsx';
import { type Estacion, ESTACIONES, NO_VIAJA } from './metro.ts';
import { dibujarOjo, Ojo } from './Ojo.tsx';
import type { SucesoVigilante } from './vigilante.ts';
import type { EstadoPatrulla, Suceso } from './patrulla.ts';
import { type Mundo, bajadaALaCalle, poseCruce, sobreCalzada } from './mundo.ts';
import { COLORES, firmaCompartida, Paint } from './Paint.tsx';
import { enMundo, SEPARACION, type Sitio } from './pared.ts';
import { avanzarObra, callesDeObra, conVisto, guardarObra, haciaCalle, leerObra, metrosDePieza, type Obra, otraObra, planDeObras } from './obra.ts';
import { guardarRacha, leerRacha, perderRacha, type Racha, rachaNueva, sumarPieza } from './racha.ts';
import { avisoEstreno, estrenos, guardarPuesto, leerPuesto, logrosDe } from './skins.ts';
import { lineasSalida } from './salida.ts';
import { CartelSalida } from './Salida.tsx';
import { detener, detenerEnLocal, diaDeMadrid, enCalabozo, fichado, horaDeSalida, juntar, medianocheDeMadrid } from './calabozo.ts';
import { useCalabozo } from './useCalabozo.ts';
import { type Ficha, hacerFicha, piezasDeHoy } from './expediente.ts';
import { Expediente } from './Expediente.tsx';
import type { TipoSede } from './sedes.ts';
import { LeccionRejas, ObraEnCalle } from './Obra.tsx';
import { conParedAMano, distanciaPintar, impactoDe, libreHasta, type NoPintar, posterAMano } from './zonas.ts';
import type { VistaHoja } from './bloc.ts';
import { Libro, obrasCerradas } from './Libro.tsx';
import { abrir, acabar, cerrar as cerrarLibro, CERRADO, controlesQuietos, estaAbierto, guardarQuieto, leerQuieto, type Motivo, mundoParado, type Pagina, pasarA, porDonde } from './libro.ts';
import { barrer, guardarNoche, leerNoche } from './barrido.ts';
import { loPideElSistema, ponerQuieto, sinMovimiento } from './movimiento.ts';
import { conCrew, CREW, hojaParaPintar, usables } from './cuaderno.ts';
import { avisoCalle, marcaDeFirma, textoGanada, textoQueda } from './firmaCrew.ts';
import { quePintar, siguienteQue, trasTrazo } from './intento.ts';
import { calleEn } from './minimapa.ts';
import { obraDe } from './piezas.ts';
import { esDelMetro } from './noviciado.ts';
import { alPintar, alRetomar, cabeOtraCapa, cerrar, cerrarDeOtra, conPendiente, conTrazos, dondeVa, type EnCalle, laDe, pasar, type Pendiente } from './pendientes.ts';
import { deFrente, loQueSeVe, suyas } from './pisado.ts';
import { conFoto, esFamosa, fotosDe, type Pintado, sePuedeBarrer, terminadas } from './tuyas.ts';
import { useBocetos } from './useBocetos.ts';
import { conTam, nombreTamano, siguienteTamano, type Tam } from './tamano.ts';
import { type Blanco, cambiarTamano, metrosA, proponer, type Propuesta } from './apuntar.ts';
import { objetoAMano, type SitioObjeto } from './superficies.ts';
import { AJUSTES } from './ajustes.ts';
import { Efectos } from './efectos.ts';
import { Sonidos } from './sonido.ts';
import { normal } from './teclado.ts';
import { alVolver, Castigo } from './castigo.ts';
import { calorNuevo, guardarCalor, leerCalor, Perseguidas } from './calor.ts';
import { guardarPartida, leerPartida } from './partida.ts';
import { encuadreObjeto, encuadrePara, encuadrePared } from './camara.ts';
import { OPINIONES } from './opiniones.ts';
import { marcasDePrueba, pegatinasDePrueba } from './prueba.ts';
import { Velocimetro } from './Velocimetro.tsx';
import { avance, espacios, type Labor, labor as laborDe, type Llevas, loLlevas, NADA, paraPintar as conChorro, queda, seTermina } from './extintor.ts';
import { noPinta, noRueda, sinChorro as porQueNoSale, yaMontado } from './avisosExtintor.ts';
import { accionDe, AEREA_DESDE_LA_CALLE, type Momento } from './teclado.ts';
import { type Mando, Teclas } from './Teclas.tsx';
import { esFalloDeWebgl } from './webgl.ts';
import { type Crew, crewActiva } from '../comun/crews.ts';
import { piezaDe } from '../comun/piezasCrew.ts';
import { idFirma, idMarca, type MarcaPegatina, type MarcaPoster, marcasDeTrazo } from '../comun/marcas.ts';
import { AvisoPrevio, Indicador, OtraPestana } from './red/Aviso.tsx';
import { idDeMarca } from './red/mostrado.ts';
import { deQuien as dueno, paraQuitar, TRAS_DENUNCIAR, trasPreparar } from './red/decidir.ts';
import { recordarFoco } from './red/foco.ts';
import { type Emote, teclaRueda } from './emotes.ts';
import { Rueda } from './Rueda.tsx';
import type { Compartido } from './red/compartido.ts';
import { Repaso } from './red/repaso.ts';
import { guardadoSinEnviar, useCompartido } from './red/useCompartido.ts';
import { useTurno } from './red/useTurno.ts';
import type { ComoQueda } from '../comun/protocolo.ts';
import { useCuenta } from '../cuenta/useCuenta.ts';
import { useSincro } from '../cuenta/useSincro.ts';
import { unaVez } from './unaVez.ts';
import { Linea, Tarjeta } from './Tutorial.tsx';
import { abrirBasico, abrirEn, alCumplir, BASICOS, faltanBasicos, atras, deLeer, type En, paraElMundo, pendientes as porVer, saltar as saltarTutorial, seguir, visibles } from './tutorial.ts';
import { useTutorial } from './useTutorial.ts';
import { queImpide } from './vertical.ts';

type Estado = { tipo: 'cargando' } | { tipo: 'sinWebgl' } | { tipo: 'error'; mensaje: string } | { tipo: 'lista' };
/** Aviso: que lo que se ponga lo verán todos. Pegar: nada, el Paint (primera firma o cambiarla) o apuntando a una pared o a un objeto. Crear: pintando un graffiti. */
type Fase = 'nada' | 'aviso' | 'paint' | 'cambiar' | 'apuntar' | 'crear' | 'mapa' | 'cuaderno';
/** Con un diálogo abierto, el juego está parado. El mapa ampliado también lo para, pero no cuenta aquí: tiene sus teclas (M y Esc). */
const conDialogo = (f: Fase) => f === 'aviso' || f === 'paint' || f === 'cambiar' || f === 'cuaderno';
/** Lo que se ha tocado, para quitarlo. `comun`: de lo compartido. */
type Elegido = { tipo: 'poster' | 'pegatina' | 'pieza'; id: string; comun?: boolean; /** De otra persona: solo se puede denunciar. */ ajeno?: boolean };
type Guardado = 'guardado' | 'lleno' | 'sin-guardar';

function almacenLocal(): Storage | null { try { return localStorage; } catch { return null; } }
/** Se ha recargado la página: el enlace de la dirección ya se usó, manda la partida. */
const RECARGADA = (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type === 'reload';
const CLAVE_PARTIDA = claveLocal(location.pathname, 'partida');

/**
 * Lo pegado en este navegador. `guardar` escribe y, si se pudo (o si no hay almacenamiento), lo da por bueno:
 * 'sin-guardar' queda solo en memoria hasta recargar; 'lleno' no cambia nada.
 */
function usePegado() {
 const clave = claveLocal(location.pathname, 'pegado');
 const [estado, setEstado] = useState(() => leer(almacenLocal(), clave));
 const actual = useRef(estado);
 actual.current = estado;
 const guardar = useCallback((d: Pegado): Guardado => {
  const almacen = almacenLocal();
  const r = actual.current.modo !== 'sin-guardar' && almacen ? escribir(almacen, clave, d) : 'error';
  if (r === 'lleno') return 'lleno';
  const nuevo: { datos: Pegado; modo: ModoGuardado } = { datos: sinSobras(d), modo: r === 'guardado' ? 'disponible' : 'sin-guardar' };
  actual.current = nuevo;
  setEstado(nuevo);
  return r === 'guardado' ? 'guardado' : 'sin-guardar';
 }, [clave]);
 // Otra pestaña con la misma página pegó o despegó: se toma lo suyo, para que el siguiente guardado de esta no lo pise.
 useEffect(() => {
  const alCambiar = (e: StorageEvent) => {
   const almacen = almacenLocal();
   if (!almacen || e.storageArea !== almacen || actual.current.modo === 'sin-guardar') return;
   const d = deOtraPestana(e.key, almacen, clave);
   if (!d) return;
   const nuevo: { datos: Pegado; modo: ModoGuardado } = { datos: d, modo: 'disponible' };
   actual.current = nuevo;
   setEstado(nuevo);
  };
  addEventListener('storage', alCambiar);
  return () => removeEventListener('storage', alCambiar);
 }, [clave]);
 return { datos: estado.datos, actual, guardar };
}

/** Los graffitis de este navegador. `cambiar` parte siempre de lo último guardado, también por otra pestaña. */
function useGraffiti() {
 const clave = claveLocal(location.pathname, 'graffiti');
 const [estado, setEstado] = useState(() => leerGraffiti(almacenLocal(), clave));
 const actual = useRef(estado.datos), adelantada = useRef(false);
 const poner = useCallback((datos: Graffiti) => { actual.current = datos; setEstado(e => ({ ...e, datos })); }, []);
 const cambiar = useCallback((f: (g: Graffiti) => Graffiti) => {
  const r = cambiarGraffiti(almacenLocal(), clave, actual.current, f, adelantada.current);
  adelantada.current = r.resultado !== 'guardado';
  poner(r.datos);
  return r.resultado;
 }, [clave, poner]);
 useEffect(() => {
  const alCambiar = (e: StorageEvent) => {
   if (e.key !== null && e.key !== clave || adelantada.current) return;
   const r = leerGraffiti(almacenLocal(), clave);
   if (r.modo === 'disponible') poner(r.datos);
  };
  addEventListener('storage', alCambiar);
  return () => removeEventListener('storage', alCambiar);
 }, [clave, poner]);
 return { graffiti: estado.datos, descartadas: estado.descartadas, graffitiActual: actual, cambiar };
}

const PARED_LLENA = 'Esta pared ya no admite más.', SIN_PINTURA = 'Se acabó la pintura.';
/** Lo que se está pintando. `boceto`: el que se repasa, hasta terminarlo. `hoja`: la elegida (null, a mano alzada o una retomada). `empezada`: ya no se cambia de hoja. `desde`: dónde se estaba al empezar. `chorro`: con el extintor. */
type Pintando = { sitio: Sitio; id: string; intento: string; boceto: Trazo[] | null; hoja: number | null; valor: number; empezada: boolean; terminada: boolean; /** Con el extintor, los metros que ya tenía la pieza. */ metros: number; desde: { p: [number, number]; rumbo: number }; chorro: boolean };
/** El sitio de una pieza, como se guarda y se comparte. */
const sitioDePieza = (x: Sitio) => ({ edificio: x.tramo.edificio, tramo: x.tramo.indice, s: x.s, y: x.y, ...medidas(x) });
const UN_PUNTO: Trazo = { color: COLORES[0], grosor: 1, puntos: [0, 0] };
/** La firma tal como se comparte, y su id. */
async function firmaParaTodos(original: string) {
 const imagen = await firmaCompartida(original);
 return { imagen, id: await idFirma(Uint8Array.from(atob(imagen.slice(imagen.indexOf(',') + 1)), c => c.charCodeAt(0))) };
}
/** Si ya se aceptó que lo compartido lo ve todo el mundo. */
const CLAVE_AVISO = claveLocal(location.pathname, 'aviso');
const leerAviso = () => { try { return localStorage.getItem(CLAVE_AVISO) !== null; } catch { return false; } };
/** Lo que queda de la patrulla, guardado para que recargar no lo borre. */
const crearCastigo = () => new Castigo(almacenLocal(), claveLocal(location.pathname, 'patrulla'));
const EN_ALERTA = 'Espera a que pase la patrulla.', SIN_LATAS = 'No te quedan latas. Busca una por la acera.';
/** Con ?sede=comisaria u hospital, siempre se sale de una de esas (para probarlo). */
const SEDE = (['comisaria', 'hospital'] as const).find(t => t === new URLSearchParams(location.search).get('sede')) ?? null;
const DE_AYUDA = { persiguen: '¡Persiguen a alguien! Tírale una lata a la policía o píntales delante', 'te-ayudan': '¡Te han echado una mano!', 'se-va': 'Uno se va a por otro', 'te-han-visto': '¡Te han visto pintar!' };
/** Con ?testigo=pasa, llama o secreta, todo el que te vea hace eso (para probarlo). */
const SUERTE_TESTIGO = ({ pasa: 0.5, llama: 0.9, secreta: 0.999 } as Record<string, number>)[new URLSearchParams(location.search).get('testigo') ?? ''] ?? null;
/** Con ?opinion=bien, normal o mal, todos opinan eso y se para todo el que pasa junto a una pintada (para probarlo). */
const OPINION = OPINIONES.find(o => o === new URLSearchParams(location.search).get('opinion')) ?? null;
/** Con ?marcas=punto o silueta, las marcas de la vista aérea se dibujan así (para compararlas). */
const MARCAS = (['punto', 'silueta'] as const).find(v => v === new URLSearchParams(location.search).get('marcas'));
/** Para probar los atropellos: ?trafico=no quita los coches y ?atropello=50 lanza uno a esa velocidad (km/h) a los 2 s de bajar. */
const SIN_TRAFICO = new URLSearchParams(location.search).get('trafico') === 'no';
const ATROPELLO = Number(new URLSearchParams(location.search).get('atropello')) || 0;
const EN_EL_SUELO = 'Espera a levantarte.';
const TREPANDO = { reja: 'Espera a bajar de la reja.', escalera: 'Espera a acabar con la escalera.', borde: 'Espera a acabar de trepar.', cuerda: 'Colgado no: suelta antes la cuerda.' }, ENTRE_NIVELES = 'Espera a parar en un nivel para pintar.', TE_SIGUEN = 'Te persigue el vigilante.', TE_SIGUE_GUARDIA = 'Te persigue el guardia.', EN_LA_VIA = 'Sube antes al andén.', EN_EL_AIRE = 'Espera a tocar el suelo.';
const DEL_VIGILANTE: Partial<Record<SucesoVigilante, string>> = {
 descubre: '¡Te ha visto el vigilante! Sal por una reja.', pierde: 'El vigilante te ha perdido.',
 escapa: 'El vigilante no te sigue fuera.', echado: `El vigilante te ha echado: ${AJUSTES.vigilante.vigilado} s más atento.`,
};
const DEL_GUARDIA: Partial<Record<SucesoVigilante, string>> = {
 descubre: '¡Te ha visto el guardia! Corre: a la calle no te sigue.', pierde: 'El guardia te ha perdido.', escapa: 'El guardia no te sigue a la calle.',
};
/** Con ?patrulla=ya, la primera llega a los 3 s de ponerse a pintar (para probarla). */
const PATRULLA_YA = new URLSearchParams(location.search).get('patrulla') !== null;
/** Y con ?patrulla=motos, además, en moto. */
const EN_MOTO = new URLSearchParams(location.search).get('patrulla') === 'motos';
/** Con ?tutorial=1 el tutorial se abre al bajar a la calle aunque ya se haya visto, y con ?tutorial=no no se abre solo nunca (para probarlo y para las capturas). */
const TUTORIAL = new URLSearchParams(location.search).get('tutorial');
/** Lo que se puede andar en un segundo (m): más es que se ha salido por otro sitio, y no cuenta como andado. */
const DE_UN_PASO = 12;
/** Con ?pegatinas=2000, esa cantidad repartida por los objetos a menos de 60 m de donde se baja, sin guardarlas (para medir lo que cuestan). */
const PEGATINAS = Math.min(10_000, Math.floor(Number(new URLSearchParams(location.search).get('pegatinas'))) || 0);
/** Con ?multitud=1, 200 pósters y 100 pintadas de otros tantos autores alrededor de donde se baja, sin guardarlos ni mandarlos (para medir lo que cuestan). */
const MULTITUD = new URLSearchParams(location.search).get('multitud') === '1';

/** Sin crear un contexto de prueba (crear uno cuesta lo suyo): si el navegador tiene WebGL 2 pero no lo da, lo avisa la escena. */
function hayWebgl2(): boolean {
 return typeof WebGL2RenderingContext === 'function';
}


/** «Ayuntamiento de Madrid: Señalización…» → «Ayuntamiento de Madrid»; quita también los paréntesis finales. */
const nombreCorto = (n: string) => n.split(':')[0].replace(/\s*\(.*\)$/, '');

/** Con ?noche=1, la calle de noche (una prueba: noche.ts). */
const MEDIR = new URLSearchParams(location.search).get('medir') === '1';
/** Herramienta de desarrollo: `?huecos=1` enseña en la vista aérea los patios sin salida y lo que se ha hecho con cada uno; `?huecos=antes`, el barrio sin tapar. */
const REVISION = ((v: string | null): '1' | 'antes' | null => (v === '1' || v === 'antes' ? v : null))(new URLSearchParams(location.search).get('huecos'));
/** Con `?huecos=1&hueco=<n>`, el hueco que se quiere ver (el 1 es el mayor). */
const HUECO = REVISION ? Math.floor(Number(new URLSearchParams(location.search).get('hueco'))) || null : null;
const TACTIL = matchMedia('(pointer: coarse)').matches;
const SIN_BOCETOS = `Dibuja un boceto en tu cuaderno${TACTIL ? '' : ' (L)'} para que la pieza cuente.`, SIN_SITIO_BOCETO = 'Aquí no cabe un boceto: a mano alzada.';
const MUCHAS = `Tienes ${AJUSTES.pendientes.tope} piezas a medias: termina o deja alguna.`;
const PISTA_MS = 5000;               // lo que dura la leyenda de la calle desde que se aterriza
const PISTA = {
 calle: TACTIL ? 'Arrastra para mirar · joystick para andar, al borde para correr' : 'Haz clic para mirar con el ratón',
 aire: TACTIL ? 'Un dedo gira, dos mueven y acercan · toca una calle para bajar' : 'Arrastra para girar · botón central para mover · haz clic en una calle para bajar',
};

/** Cada cuánto se mira si, al andar, ha cambiado dónde se propone pegar. */
const MIRAR_PARED_MS = 120;
/** Dónde se propone pegar: a mano, o `metros` andando hacia `flecha` (rad en pantalla, 0 hacia delante). */
type Apuntado = { blanco: Blanco; metros: number; flecha: number | null };

/** La pose para ver un cruce con sus semáforos dentro del encuadre de esta pantalla (con un 10 % de margen). */
function poseDeCruce(e: Escena, mundo: Mundo, zona: Zona, c: Cruce) {
 const focos = zona.pegables.flatMap(x => (x.tipo === 'semaforo' && x.cruce === c.id ? [x.p] : []));
 const pose = poseCruce(mundo, c.p, focos, e.semiAnchoVista() * 0.9, (p, rumbo) => e.ojoEn(p, rumbo));
 // A la esquina de San Bernardo con Luna se llega con una pared a mano, para que el primer póster no dependa de saber andar.
 return c.id === AJUSTES.esquina.cruce ? conParedAMano(mundo, pose, encuadrePara(e.camara.aspect)) : pose;
}

/** El cruce de la zona más cercano al centro (para «Bajar a la calle» sin cruce elegido). */
export function cruceCentral(zona: Zona): Cruce | null {
 return cruceMasCercano(zona.cruces, centroDeCaja(caja(zona.limite, 0)));
}

/** `cargar` da la zona ya validada y expandida: la descarga empieza en App al entrar en #/3d (precarga.ts). */
/** `carga`: lo que se enseña mientras llega el barrio (la pantalla de carga de App). */
export function VistaCalle({ cruce, cargar, carga }: { cruce: number | null; cargar: () => Promise<Zona>; carga?: React.ReactNode }) {
 const lienzo = useRef<HTMLCanvasElement>(null);
 const escena = useRef<Escena | null>(null);
 const [estado, setEstado] = useState<Estado>({ tipo: 'cargando' });
 const [zona, setZona] = useState<Zona | null>(null);
 const huecos = useRef<readonly Hueco[]>([]);
 const datosHuecos = useRef<DatosHuecos | null>(null);
 /** Las veces que la red de seguridad ha sacado a la calle en esta partida: solo se enseña al revisar (`?huecos`). */
 const [rescates, setRescates] = useState(0);
 const [intento, setIntento] = useState(0);
 const [modo, setModo] = useState<Modo>('aire');
 // El cuaderno cerrado (el menú) sale al llegar, sobre la maqueta; con un enlace a un cruce (#/3d/…) se baja sin pasar por él.
 const [menu, setMenu] = useState(cruce === null);
 /** Volando entre la calle y la maqueta la tapa se quita: ahí no se puede ni jugar ni abrir. */
 const [vuela, setVuela] = useState(false), tapa = menu && !vuela;
 /** Abierto, el juego está en la fase «cuaderno». `vistaHoja`: dónde queda la hoja en la pantalla. */
 const [libro, setLibro] = useState(CERRADO), [sentado, setSentado] = useState(false), [vistaHoja, setVistaHoja] = useState<VistaHoja | null>(null), estaSentado = useRef(false);
 estaSentado.current = sentado;
 const hojasPasadas = useRef(0);
 useEffect(() => { if (acabar(libro) === libro) return; const t = setTimeout(() => setLibro(acabar), AJUSTES.libro.abre); return () => clearTimeout(t); }, [libro]);
 // «Reducir movimiento»: el del sistema o el de los ajustes del cuaderno.
 const claveLibro = claveLocal(location.pathname, 'libro');
 const [quieto, setQuieto] = useState(() => { const si = leerQuieto(almacenLocal(), claveLibro); ponerQuieto(si); return si; });
 const [sinGuardar, setSinGuardar] = useState(false), alQuieto = (si: boolean) => { ponerQuieto(si); setQuieto(si); setSinGuardar(!guardarQuieto(almacenLocal(), claveLibro, si)); };
 // De día o de noche: se cambia en la pausa, con la calle a la vista.
 const claveNoche = claveLocal(location.pathname, 'noche'), [noche, setNoche] = useState(() => leerNoche(location.search, almacenLocal(), claveNoche)), esNoche = useRef(noche);
 const alNoche = () => {
  const si = (esNoche.current = !esNoche.current);
  setNoche(si);
  guardarNoche(almacenLocal(), claveNoche, si);
  escena.current?.cambiarNoche(si, () => { if (!sinMovimiento() && lienzo.current) barrer(lienzo.current); });
 };
 const [aviso, setAviso] = useState<string | null>(null);
 const [pista, setPista] = useState<Record<Modo, boolean>>({ aire: true, calle: true });
 const [medida, setMedida] = useState<string | null>(null);
 /** Hay alguien delante con quien hablar. */
 const [charla, setCharla] = useState(false);
 const [nota, setNota] = useState<string | null>(null);
 /** Para lo que pasa a menudo: se cuenta la primera vez de la partida y luego se calla. */
 const [notaUnaVez] = useState(() => unaVez(setNota));
 // Los avisos largos duran más, para que dé tiempo a leerlos.
 useEffect(() => { if (!nota) return; const t = setTimeout(() => setNota(null), Math.max(3000, nota.length * 70)); return () => clearTimeout(t); }, [nota]);
 const controles = useRef<Controles | null>(null), aguja = useRef<SVGGElement>(null);
 const barra = useRef<HTMLDivElement>(null), ojo = useRef<SVGSVGElement>(null);
 /** Hay una escalera de incendios, un borde o una reja a mano, y si se va agachado. */
 const [escalera, setEscalera] = useState<QueTrepa | null>(null), [valla, setValla] = useState(false), [agachado, setAgachado] = useState(false);
 /** Hay una bici o un patinete a mano, o se va en ella. */
 const [bici, setBici] = useState<'cerca' | 'montado' | null>(null), [patinete, setPatinete] = useState(false);
 /** La estación de la boca que se tiene a mano, y desde cuál se está eligiendo a dónde ir en el mapa. */
 const [metro, setMetro] = useState<Estacion | null>(null), [viaje, setViaje] = useState<Estacion | null>(null);
 // El sonido: uno para toda la vista. No hay AudioContext hasta el primer toque o la primera tecla.
 const sonidos = useRef<Sonidos | null>(null);
 const callar = useRef(false); // con el menú abierto en la calle (la pausa) no suena nada
 sonidos.current ??= new Sonidos({ oculta: () => document.hidden || callar.current });
 const [silencio, setSilencio] = useState(sonidos.current.silencio);
 const alSilencio = () => setSilencio(s => { sonidos.current!.silenciar(!s); return !s; });
 useEffect(() => {
  const s = sonidos.current!, toque = () => s.despertar(), ver = () => s.alVer();
  // La N quita y pone el sonido en cualquier momento, salvo escribiendo.
  const tecla = (e: KeyboardEvent) => {
   s.despertar();
   if (normal(e.key) === 'n' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && !(e.target instanceof Element && e.target.matches('input, textarea, select'))) alSilencio();
  };
  addEventListener('pointerdown', toque, true); addEventListener('keydown', tecla, true); document.addEventListener('visibilitychange', ver);
  return () => { removeEventListener('pointerdown', toque, true); removeEventListener('keydown', tecla, true); document.removeEventListener('visibilitychange', ver); s.destruir(); sonidos.current = null; };
 }, []);
 const { datos, actual, guardar } = usePegado();
 /** Lo que cuenta para el tutorial y no está en otro sitio. `en`: dónde se estaba al mirarlo por última vez. */
 const hechos = useRef<{ andado: number; latas: number; en: [number, number] | null }>({ andado: 0, latas: 0, en: null });
 const recuperado = useRef(actual.current.modo === 'recuperado');
 const [fase, setFase] = useState<Fase>('nada'), faseActual = useRef(fase);
 faseActual.current = fase;
 // El libro no se queda abierto si algo saca del cuaderno sin pasar por cerrarlo (en la calle compartida, que te atropellen, te descubran o te cojan).
 useEffect(() => { if (fase !== 'cuaderno' && estaAbierto(libro)) { setLibro(l => cerrarLibro(l, l.pagina === 'dibujar' || sinMovimiento())); setSentado(false); } }, [fase]);
 const { graffiti, descartadas, graffitiActual, cambiar } = useGraffiti();
 const [prueba, setPrueba] = useState<ReturnType<typeof pegatinasDePrueba> | null>(null);
 const [multitud, setMultitud] = useState<ReturnType<typeof marcasDePrueba> | null>(null);
 /** La calle de todos; null si todo se queda en este navegador. */
 // Con cuentas, el online se elige en el menú y se recuerda; solo vale con sesión y apodo.
 const miCuenta = useCuenta(), claveModo = claveLocal(location.pathname, 'modo');
 const [quiereOnline, setQuiereOnline] = useState(() => { try { return almacenLocal()?.getItem(claveModo) === 'online'; } catch { return false; } });
 const conApodo = !!miCuenta.perfil?.apodo, suCrew = miCuenta.perfil?.crew ?? null;
 const { guardado: tutorial, actual: tutorialActual, cambiar: cambiarTutorial } = useTutorial(almacenLocal, claveLocal(location.pathname, 'tutorial'));
 // La primera vez que una cuenta va a jugar online, antes hace los pasos obligatorios del tutorial, en local. Lo apunta la cuenta y vale en todos sus aparatos; quien ya los ha hecho en este navegador entra sin más.
 const basicos = miCuenta.perfil?.tutorial === false ? faltanBasicos(tutorial).length : 0;
 useEffect(() => { if (miCuenta.perfil?.tutorial === false && !basicos) miCuenta.tutorialHecho(); }, [miCuenta.id, miCuenta.perfil?.tutorial, basicos]);
 // Si no, al hacer el último se pasaría solo al online con la pieza a medias.
 useEffect(() => { if (quiereOnline && basicos) setQuiereOnline(false); }, [quiereOnline, basicos]);
 const acceso = useMemo(() => (quiereOnline && !basicos && miCuenta.id && conApodo && suCrew ? { id: miCuenta.id, crew: suCrew, token: miCuenta.token } : null), [quiereOnline, basicos, miCuenta.id, conApodo, suCrew, miCuenta.token]);
 // Una persona, un jugador: juega una sola pestaña, también en local.
 const { deQuien, jugarAqui } = useTurno(estado.tipo === 'lista'), otra = deQuien === 'otra';
 const compartida = useCompartido(zona, modo, () => escena.current?.calleActual.p ?? null, () => escena.current?.deMi ?? null, () => escena.current?.miPolicia ?? null, deQuien, acceso), red = compartida?.red, directo = compartida?.directo;
 useEffect(() => {
  const e = escena.current;
  if (!e) return;
  e.losDemas = directo ? () => directo.en() : null;
  e.retrasoDe = directo ? q => directo.retrasoDe(q) : null;
  e.alTirarA = directo ? (q, poli) => directo.tirar(q, poli) : null;
  if (!directo) return;
  directo.alLata = (de, poli) => e.recibirLata(de, poli);
  e.alPedirPoli = (q, poli) => directo.pedir(q, poli);
  directo.alPedir = (de, poli) => e.darPoli(de, poli);
  directo.alContestar = (de, poli, si) => { if (e.recibirPoli(de, poli, si)) directo.deprisa(); };
  directo.alCortar = () => e.sinLosDemas();
  return () => { directo.alLata = directo.alPedir = directo.alContestar = directo.alCortar = e.alPedirPoli = null; e.sinLosDemas(); };
 }, [directo, estado.tipo]);
 /** La crew con la que se juega: solo en la calle compartida, y con cuenta. */
 const crew = red ? crewActiva(suCrew) : null;
 useEffect(() => { if (red) red.alAvisar = setNota; }, [red]);
 useEffect(() => {
  if (!red || !crew) return;
  let ultima: ComoQueda | null = null; // el cambio de dueña llega justo detrás: se dice todo junto
  red.alTerminar = x => { ultima = x; setNota(textoQueda(x)); };
  red.alCalle = (nombre, antes, duena) => {
   const t = ultima?.nombre === nombre && duena === crew.id ? textoGanada(ultima) : avisoCalle(nombre, antes, duena, crew.id);
   ultima = null;
   if (t) setNota(t);
  };
  return () => { red.alTerminar = red.alCalle = () => {}; };
 }, [red, crew]);
 useEffect(() => { if (controles.current) controles.current.porMarcas = !!red; }, [red, estado.tipo]);
 const avisado = useRef<boolean | null>(null), trasAviso = useRef(() => {}), devolverFoco = useRef(() => {});
 avisado.current ??= leerAviso();
 const [elegido, setElegido] = useState<Elegido | null>(null);
 const [confirmar, setConfirmar] = useState(false);
 const [apuntado, setApuntado] = useState<Apuntado | null>(null);
 /** La pared o el objeto que se ha tocado al apuntar. */
 const elegida = useRef<Blanco | null>(null);
 /** El tamaño elegido: se queda para lo siguiente que se pegue. */
 const [tam, setTam] = useState<Tam>(undefined), tamActual = useRef<Tam>(undefined);
 const proponerYa = useRef(() => {}); // sin esperar al siguiente repaso: la vista previa va pegada a la mirada
 const [capturado, setCapturado] = useState(false);
 const [color, setColor] = useState(COLORES[3]), [grosor, setGrosor] = useState(AJUSTES.boquillas[1].grosor);
 /** La pieza que se está pintando: su pared y su id, también si aún no tiene ningún trazo. */
 const pintando = useRef<Pintando | null>(null), [vueltaPintar, setVueltaPintar] = useState(0);
 /** Lo que se sale de la que se acaba de retomar: se señala cuando su boceto ya está en la pared. */
 const fallos = useRef<number[] | null>(null);
 const { cuaderno: guardado, dibujar, elegir, pendientes, pendientesActual, cambiarPendientes, alPasar, local, avisar } = useBocetos(almacenLocal, () => graffitiActual.current.piezas.map(p => p.id), red ? miCuenta.id ?? '' : null);
 // Online, con la pieza de la crew en su hoja: lo guardado sigue sin ella.
 const cuaderno = useMemo(() => conCrew(guardado, crew && piezaDe(crew.id)), [guardado, crew]), cuadernoActual = useRef(cuaderno);
 cuadernoActual.current = cuaderno;
 // Al entrar, con la crew que diga el servidor: si se ha cambiado en otro aparato, se juega con la nueva. Las piezas de la de antes se quedan
 // como están; las que lleguen después de otro aparato no se tocan, que serán de una que aquí aún no se sabe.
 const crewServidor = compartida?.vista.crew ?? null;
 useEffect(() => {
  if (!crew || !crewServidor) return;
  if (crewServidor !== crew.id) { miCuenta.traerCrew(crewServidor); return; }
  if (cerrarDeOtra(pendientesActual.current, crew.id) !== pendientesActual.current) cambiarPendientes(x => cerrarDeOtra(x, crew.id));
 }, [crewServidor]); // solo al decirla el servidor: al cambiarla aquí, la suya sigue siendo la de antes hasta que se vuelve a conectar
 /** Lo pintado online que aún no ha salido. En local no se sabe sin mirar lo guardado. */
 const [guardadas, setGuardadas] = useState(0);
 useEffect(() => {
  if ((!menu && fase !== 'cuaderno') || red || !miCuenta.dentro) return;
  let vivo = true;
  void guardadoSinEnviar(miCuenta.id ?? '').then(n => { if (vivo) setGuardadas(n); });
  return () => { vivo = false; };
 }, [menu, fase === 'cuaderno', red, miCuenta.dentro]);
 const sincro = useSincro(miCuenta, !!red, { local, avisar });
 // Al bajar a la calle, lo que se haya dibujado, empezado o cerrado mientras tanto en otro aparato.
 useEffect(() => { if (modo === 'calle') sincro.current?.deNuevo(); }, [red, modo]);
 const idsPendientes = pendientes.lista.map(p => suyas(p).join('+')).join();
 /** Dónde está una pieza en su pared, vista de frente: para comparar las que se pisan. */
 const enSuPared = (p: Pieza): [number, number] => { const t = escena.current?.piezas.paredDe(p); return t ? deFrente(t, p.s, p.y) : [p.s, p.y]; };
 /** Por qué no se puede pintar aquí, o si hay una pieza que seguir. */
 const [paraPintar, setParaPintar] = useState<NoPintar | 'alto' | 'nueva' | 'seguir'>('lejos');
 /** Si hay una pared o un objeto donde pegar sin moverse. */
 const [aMano, setAMano] = useState(false);
 const [testigo, setTestigo] = useState<Testigo | null>(null);
 const [alerta, setAlerta] = useState<Alerta | null>(null), [vigilada, setVigilada] = useState(0);
 /** Si hay a quién tirarle una lata sin que te persigan: la policía que persigue a otro, alguien que te ha visto, o cualquiera. */
 const [blanco, setBlanco] = useState<'testigo' | 'gente' | 'ajeno' | null>(null);
 const [rueda, setRueda] = useState(false), [marcada, setMarcada] = useState<number | null>(null), [gesto, setGesto] = useState<Emote | null>(null);
 const [pillado, setPillado] = useState(0), [latas, setLatas] = useState(AJUSTES.latas.lleva);
 /** Lo que se puede hacer ahora mismo con él. */
 const [conExtintor, setConExtintor] = useState<{ dejar: boolean; labora: 'empezar' | 'cancelar' | null }>({ dejar: false, labora: null });
 /** Lo que se lleva del extintor de pintura y lo que se le está haciendo; `falta`, los segundos enteros que quedan (null, aún sin empezar o parado de nuevo). */
 const [llevas, setLlevas] = useState<Llevas>(NADA), [labor, setLabor] = useState<{ que: Labor['que']; falta: number } | null>(null), barraLabor = useRef<HTMLDivElement>(null);
 const castigo = useRef<Castigo | null>(null), enAlerta = useRef(false), quedaban = useRef<number | null>(null);
 castigo.current ??= crearCastigo();
 // La racha va en su clave. Se parte siempre de lo último guardado, también por otra pestaña.
 const claveRacha = claveLocal(location.pathname, 'racha');
 const [racha, setRacha] = useState(() => leerRacha(almacenLocal(), claveRacha) ?? rachaNueva(graffitiActual.current.piezas.map(p => p.id), new Set(pendientesActual.current.lista.map(p => p.id)))), rachaActual = useRef(racha), rachaSinGuardar = useRef(false);
 /** La que se ha perdido con el golpe, hasta que sale el cartel del hospital. */
 const rachaPerdida = useRef<Racha | null>(null);
 const cambiarRacha = (f: (r: Racha) => Racha) => {
  // si lo último no cupo en el almacén, lo guardado es más viejo que lo que hay en memoria
  const antes = (rachaSinGuardar.current ? null : leerRacha(almacenLocal(), claveRacha)) ?? rachaActual.current, r = f(antes);
  rachaActual.current = r; setRacha(r);
  if (r !== antes || rachaSinGuardar.current) rachaSinGuardar.current = !guardarRacha(almacenLocal(), claveRacha, r);
  return antes;
 };
 // El calor lo lleva la escena; aquí se guarda, en su clave, cuando cambia de nivel.
 const claveCalor = claveLocal(location.pathname, 'calor');
 /** Las piezas a medias desde las que te ha buscado la patrulla: terminarlas ya no la enfría. */
 const perseguidas = useRef(new Perseguidas());
 /** El cartel de la comisaría o del hospital, y si ya se está en la puerta. */
 const [salida, setSalida] = useState<{ n: number; tipo: TipoSede; titulo: string; aviso?: string; lineas: string[]; fuera: boolean } | null>(null);
 useEffect(() => {
  if (!salida) return;
  // Si no se llega a la puerta (se ha subido al aire, o el juego está en pausa), el cartel no se queda delante.
  const a = setTimeout(() => setSalida(x => x && { ...x, fuera: true }), 3000), b = setTimeout(() => setSalida(null), salida.aviso ? 7500 : 4500); // el aviso, con tiempo para leerlo
  return () => { clearTimeout(a); clearTimeout(b); };
 }, [salida?.n]);
 // El calabozo es cosa del online: con él en vigor no se baja a la calle de todos. Cuenta lo de este navegador y lo de la cuenta.
 // En local se lleva otra cuenta: a la tercera se ficha, con su expediente, y te sueltan.
 const { calabozo, preso: presoOnline, actual: calabozoActual, cambiar: cambiarCalabozo } = useCalabozo(almacenLocal, claveLocal(location.pathname, 'calabozo'));
 const { actual: detenidoActual, cambiar: cambiarDetenido } = useCalabozo(almacenLocal, claveLocal(location.pathname, 'calabozo-local'));
 /** Todo se queda en este navegador. */
 const enLocal = !acceso && !compartida, preso = presoOnline && !enLocal;
 /** Lo mismo, al momento: al elegir en el menú se sabe antes de que se pinte otra vez. */
 const localYa = useRef(enLocal);
 localYa.current = enLocal;
 /**
  * El expediente, abierto. `fundido`: te acaban de coger y la calle aún se está tapando. `local`: el de la cuenta de local.
  * `sueltan`: te acaban de fichar en local, y al cerrarlo sigues. `quieto`: ya has salido por la puerta y el mundo espera.
  */
 const [ficha, setFicha] = useState<{ fundido: boolean; local: boolean; sueltan?: boolean; quieto?: boolean } | null>(null), porSalir = useRef(false);
 useEffect(() => { const c = miCuenta.perfil?.calabozo; if (c) cambiarCalabozo(x => juntar(x, c, Date.now())); }, [miCuenta.perfil]);
 // Lo dice el servidor al entrar: se ha llegado a la tercera en otro aparato.
 const loCierra = compartida?.vista.estado === 'en-calabozo';
 useEffect(() => { if (loCierra) cambiarCalabozo(x => juntar(x, { dia: diaDeMadrid(Date.now()), detenciones: AJUSTES.calabozo.detenciones, hasta: medianocheDeMadrid(Date.now()) }, Date.now())); }, [loCierra]);
 /** Fuera de la calle y al menú. */
 const encerrar = () => { porSalir.current = false; setAlerta(null); setTestigo(null); escena.current?.dejarLaCalle(true); setMenu(true); };
 useEffect(() => {
  if (!preso || modo !== 'calle' || estado.tipo !== 'lista') return;
  setFase('nada'); setElegido(null); setConfirmar(false); setSalida(null); setFicha({ fundido: porSalir.current, local: false });
  // Se sale por la puerta y de ahí a la vista aérea: mañana se empieza donde la comisaría. Si no se llega (la pausa), igual.
  const t = setTimeout(encerrar, porSalir.current ? 3000 : 0);
  return () => clearTimeout(t);
 }, [preso, modo, estado.tipo]);
 // Fichado en local: si no se llega a la puerta, el mundo se para igual.
 useEffect(() => {
  if (!ficha?.sueltan || ficha.quieto) return;
  const t = setTimeout(() => setFicha(f => (f?.sueltan ? { ...f, quieto: true } : f)), 3000);
  return () => clearTimeout(t);
 }, [ficha?.sueltan, ficha?.quieto]);
 const cerrarFicha = () => {
  setFicha(null);
  if (ficha?.sueltan) { setNota('Te sueltan. Lo pintado sigue ahí.'); if (mirabaConRaton.current) controles.current?.recapturar(); return; }
  if (modo === 'calle' && !enLocal) encerrar(); else setMenu(true);
 };
 const prepararFicha = async (): Promise<Ficha> => {
  // El muñeco se hace a ratos, en segundo plano. Si no llega (sin WebGL, por ejemplo), la ficha sale sin foto.
  let foto: HTMLCanvasElement | null = null;
  for (let i = 0; !foto && i < 100; i++) {
   try { foto = escena.current?.retrato ?? null; } catch (e) { console.warn('No se ha podido hacer el retrato', e); break; }
   if (!foto) await new Promise(r => setTimeout(r, 100));
  }
  const ahora = Date.now(), c = ficha?.local ? detenidoActual.current : calabozoActual.current, dentro = enCalabozo(c, ahora), p = miCuenta.perfil;
  // Online, la racha del marcador, que lleva la base: recién cogido aún no ha contestado que es 0.
  const { cuenta, record } = acceso && p ? { cuenta: dentro ? 0 : p.racha, record: p.record } : { cuenta: rachaActual.current.cuenta, record: rachaActual.current.record };
  return hacerFicha({ apodo: p?.apodo ?? null, crew: suCrew, piezas: piezasDeHoy(graffitiActual.current.piezas, ahora), detenciones: c.detenciones, racha: cuenta, record, ahora, hasta: dentro ? c.hasta : null, sueltan: !!ficha?.sueltan }, foto);
 };

 useEffect(() => {
  if (!hayWebgl2()) { setEstado({ tipo: 'sinWebgl' }); return; }
  let vivo = true;
  setEstado({ tipo: 'cargando' });
  // Con la zona llegan sus patios sin salida, que se tapan antes de montar nada: el fichero del barrio no cambia.
  Promise.all([cargar(), import('./huecosMalasana.ts')])
   .then(([z, datos]) => { if (!vivo) return; const suya = z.id === 'malasana', tapa = suya && REVISION !== 'antes'; huecos.current = tapa ? datos.HUECOS : []; datosHuecos.current = suya ? datos : null; setZona(tapa ? tapar(z, datos.HUECOS) : z); })
   .catch(e => { if (vivo) setEstado({ tipo: 'error', mensaje: e instanceof TypeError ? 'Comprueba tu conexión e inténtalo de nuevo.' : e instanceof Error ? e.message : String(e) }); });
  return () => { vivo = false; };
 }, [intento, cargar]);

 useEffect(() => {
  if (!zona || !lienzo.current) return;
  let e: Escena | null = null, c: Controles | null = null, vivo = true;
  const fallo = (err: unknown) => {
   if (!vivo) return;
   if (esFalloDeWebgl(err)) setEstado({ tipo: 'sinWebgl' });
   else setEstado({ tipo: 'error', mensaje: err instanceof Error ? err.message : String(err) });
  };
  // Se monta tras pintar «Cargando…», en tareas cortas: la pantalla no se congela mientras se construye la ciudad.
  const t = setTimeout(() => {
   try {
    e = new Escena(lienzo.current!, zona, huecos.current, huecos.current.length ? datosHuecos.current?.MANOS : []);
   } catch (err) { fallo(err); return; }
   e.alCambiarModo = setModo;
   e.alVolar = setVuela;
   e.alHoja = setVistaHoja;
   e.alGirar = g => aguja.current?.setAttribute('transform', `rotate(${(g * 180) / Math.PI})`);
   const { espera } = castigo.current!.ahora();
   e.sedeDePrueba = SEDE;
   e.alPerder = x => manejadores.current.alPerder(x);
   e.alSalir = () => { setSalida(x => x && { ...x, fuera: true }); setFicha(f => (f?.sueltan ? { ...f, quieto: true } : f)); if (porSalir.current) manejadores.current.encerrar(); };
   e.cerrada = () => { if (localYa.current || !enCalabozo(calabozoActual.current, Date.now())) return false; setFicha({ fundido: false, local: false }); return true; };
   if (espera !== null) e.primeraPatrulla = [espera, espera];
   if (PATRULLA_YA) e.primeraPatrulla = [3, 3];
   if (EN_MOTO) e.conMotos = 1;
   e.conTrafico = !SIN_TRAFICO;
   if (esNoche.current) e.ponerNoche(true);
   e.variante = MARCAS;
   e.alAtropello = (x, kmh, mata) => manejadores.current.alAtropello(x, kmh, mata);
   e.alMalaCaida = metros => manejadores.current.alMalaCaida(metros);
   e.alRescate = veces => { setRescates(veces); setNota('De ahí no se podía salir: estás en la calle más cercana.'); };
   // Cambia en cada fotograma: va directa al elemento, sin pasar por React.
   e.alLatas = setLatas;
   e.alBlanco = setBlanco;
   e.alAyuda = que => { if (que === 'te-han-visto') { setFase(f => (f === 'crear' || f === 'apuntar' ? 'nada' : f)); setElegido(null); } setNota(DE_AYUDA[que]); };
  e.alGolpe = (que, con, olvida, policia) => {
   if (policia) notaUnaVez('policia-suelo', `¡Policía al suelo! Tarda ${Math.round(AJUSTES.topar.inconsciente + AJUSTES.topar.levanta)} s en levantarse.`);
   else if (olvida) notaUnaVez('olvida', 'Se le ha olvidado lo que ha visto: ya no llama a nadie.');
   else if (que === 'caido') notaUnaVez(con === 'bici' ? 'caido-bici' : 'caido', con === 'bici' ? 'Atropello: ha quedado inconsciente.' : 'Inconsciente: no se acordará de nada.');
   else if (con === 'lata') notaUnaVez('confuso', `¡Le has dado! Confuso ${AJUSTES.latas.aturde} s.`);
  };
  e.alLatazo = da => notaUnaVez(da ? 'aturdido' : 'fallo', da ? `¡Le has dado! Aturdido ${AJUSTES.latas.aturde} s.` : 'Has fallado.');
   e.alCogerLata = (n, cae) => { hechos.current.latas++; notaUnaVez(cae ? 'no-cabe-lata' : 'lata', cae ? `No cabe otra: se te ha caído una (llevas ${n}).` : `Lata a la mochila: llevas ${n}.`); };
   e.alPerderLata = n => notaUnaVez('pierde-lata', `Ibas hasta arriba: se te ha caído una lata (llevas ${n}).`);
   let tiene = NADA;
   e.alLlevas = (l, x) => {
    const antes = tiene.aparato, a = l.aparato;
    tiene = l;
    setLlevas(l);
    // La barra cambia en cada fotograma: va directa al elemento. Parado de nuevo a cero, no se enseña.
    const v = x && x.t > 0 ? avance(x) : null, falta = v && Math.ceil(v.falta);
    setLabor(y => (!v ? null : y?.que === x!.que && y.falta === falta ? y : { que: x!.que, falta: falta! }));
    barraLabor.current?.style.setProperty('--queda', String(v?.hecho ?? 0));
    if (!a || !antes || !loLlevas(l) || antes.estado === 'suelto') return;
    if (a.montado && !antes.montado) notaUnaVez('extintor-montado', yaMontado(TACTIL));
    if (a.metros > antes.metros) notaUnaVez('extintor-cargado', `Cargado: ${Math.round(a.metros)} m de chorro.`);
   };
   e.alExtintor = setConExtintor;
   e.alCogerCosa = (que, cupo) => {
    if (!cupo) notaUnaVez('no-cabe', 'No cabe en la mochila.');
    else if (que === 'valvula') notaUnaVez('valvula', 'Una válvula de aire. Con un extintor vacío, montas el de pintura.');
    else if (que === 'bote') notaUnaVez('bote', 'Un bote de pintura: son 40 m de chorro.');
    else if (!tiene.aparato?.montado) notaUnaVez('extintor', 'Un extintor vacío. Pesa: ni sprint ni bici. Le falta una válvula.');
   };
   e.alNoRodar = () => setNota(noRueda(TACTIL));
   e.alSonido = (s, fuerza, n) => sonidos.current?.sonar(s, fuerza, n);
   e.fx = new Efectos(() => sonidos.current);
   e.alSpray = g => sonidos.current?.rociar(g);
    e.alTren = f => sonidos.current?.traqueteo(f);
   e.alStamina = (v, moviendose) => { const b = barra.current; if (b) { b.style.setProperty('--queda', String(v)); b.classList.toggle('calle-stamina-visible', moviendose); } };
   e.alOjo = v => dibujarOjo(ojo.current, v);
   e.alValla = setValla;
   e.alEscalera = que => {
    setEscalera(que);
    if (que === 'cuelga') notaUnaVez('cuelga', 'Desde aquí te puedes colgar de la fachada.');
    if (que === 'iza') notaUnaVez('colgado', TACTIL ? 'Colgado: joystick arriba y abajo para cambiar de nivel. En cada uno puedes pintar.' : 'Colgado: W y S para cambiar de nivel. En cada uno puedes pintar.');
   };
   e.alMetroCerrado = no => setNota(NO_VIAJA[no]);
   e.alBici = (x, p) => { setBici(x); setPatinete(p); };
   e.alMetro = setMetro;
   e.alAgacharse = setAgachado;
   e.alChoque = apodo => setNota(apodo ? `Choque con ${apodo}` : 'Choque de manos');
   e.alSoltarChorro = () => manejadores.current.alSoltarChorro();
   e.alSigilo = (s, viene, quien) => manejadores.current.alSigilo(s, viene, quien);
   e.alGuardia = () => setNota('Han avisado al guardia: viene hacia aquí.');
   e.alVigilada = (p, cuenta) => castigo.current?.vigilar(p, cuenta);
   if (ATROPELLO || MEDIR) (window as unknown as { estrato: Escena }).estrato = e;
   e.suerteTestigo = SUERTE_TESTIGO;
   e.opinionFija = OPINION;
   e.alCalor = c => { guardarCalor(almacenLocal(), claveCalor, c); };
   e.alFoto = id => manejadores.current.alFoto(id);
   e.alCharla = setCharla;
   e.alVecino = que => { if (que === 'grita') notaUnaVez('vecino', 'Un vecino te ha visto desde su balcón: si sigues pintando, llama a la policía.'); };
   e.alBarrendero = (que, id) => manejadores.current.alBarrendero(que, id);
   e.alTestigo = (t, s) => manejadores.current.alTestigo(t, s);
   e.alPatrulla = (x, s) => manejadores.current.alPatrulla(x, s);
   if (MEDIR) e.alDibujar = medidor(setMedida);
   e.montar().then(() => {
    if (!vivo || !e) return;
    c = new Controles(e, lienzo.current!);
    c.alInteractuar = () => setPista(x => ({ ...x, aire: false }));
    c.alAvisar = setNota;
    c.alCapturar = setCapturado;
    c.alElegirPared = sitio => { elegida.current = { tipo: 'pared', sitio }; proponerYa.current(); };
    c.alElegirObjeto = sitio => { elegida.current = { tipo: 'objeto', sitio }; proponerYa.current(); };
    c.alTocarPoster = id => manejadores.current.alTocar(id === null ? null : { tipo: 'poster', id });
    c.alTocarPegatina = id => manejadores.current.alTocar({ tipo: 'pegatina', id });
    c.alTocarPieza = id => manejadores.current.alTocar({ tipo: 'pieza', id });
    c.alTrazo = t => manejadores.current.alTrazo(t);
    // Con el dedo: en escritorio la paleta es estrecha y a sus lados se pinta hasta abajo.
    if (TACTIL) c.libreHasta = x => libreHasta(x, innerHeight, [...document.querySelectorAll('.calle-crear,.calle-joystick')].map(p => p.getBoundingClientRect()));
    c.alBoquilla = n => manejadores.current.alBoquilla(n);
    controles.current = c;
    escena.current = e;
    setEstado({ tipo: 'lista' });
   }, fallo);
  }, 30);
  return () => { vivo = false; clearTimeout(t); c?.destruir(); e?.destruir(); escena.current = null; controles.current = null; };
  // `intento`: la zona llega ya guardada (la misma), así que «Reintentar» tras un fallo de la escena la vuelve a montar.
 }, [zona, intento]);

 // Con el turno, se sigue la partida del navegador, también la que se estaba jugando en otra pestaña.
 const seguida = useRef<Escena | null>(null), perdida = useRef(false), aJugar = useRef(false);
 useEffect(() => {
  const e = escena.current;
  if (deQuien === 'otra' && seguida.current) perdida.current = true;
  if (estado.tipo !== 'lista' || deQuien !== 'mio' || !e) return;
  // Lo que hay en esta pestaña se ha quedado viejo: se empieza de limpio con lo que dejó la otra.
  if (perdida.current) { location.reload(); return; }
  if (seguida.current === e) return;
  seguida.current = e;
  const guardado = leerCalor(almacenLocal(), claveCalor) ?? calorNuevo();
  // Con calor te ha perseguido hace poco: lo que estaba a medias no se sabe si fue antes o después.
  if (guardado.nivel) perseguidas.current.anotar(pendientesActual.current.lista.map(p => p.id));
  const partida = leerPartida(almacenLocal(), CLAVE_PARTIDA), cae = !!partida && partida.estado !== 'libre', { cogido, calor } = alVolver(castigo.current!, guardado, partida);
  if (cogido || cae) { const r = cambiarRacha(perderRacha); if (cae) rachaPerdida.current = r; } // el cartel sale al bajar
  if (calor !== guardado) guardarCalor(almacenLocal(), claveCalor, calor);
  e.calor = calor;
  e.radioAlCargar = castigo.current!.ahora().vigilada?.radio ?? 0;
  if (partida) e.retomar(partida);
  if (aJugar.current && cruce === null) jugar();
 }, [deQuien, estado.tipo]);

 useEffect(() => {
  if (estado.tipo !== 'lista' || !zona || cruce === null || deQuien !== 'mio' || perdida.current) { setAviso(null); return; }
  const c = zona.cruces.find(k => k.id === cruce);
  if (!c) { setAviso('Ese cruce todavía no está en 3D.'); return; }
  setAviso(null);
  // Con #/3d/<id> la escena empieza en el aire y baja sola al cruce.
  // Al recargar, el enlace es el mismo con el que se empezó: se sigue donde se estaba.
  if (escena.current) escena.current.bajarA(escena.current.sigueEn(RECARGADA ? null : cruce) ?? poseDeCruce(escena.current, escena.current.mundo(), zona, c));
 }, [cruce, estado.tipo, zona, deQuien]);

 const comunes = compartida?.vista;
 // Los pósters y las pegatinas de la escena siguen a lo guardado (al cargar, al pegar y al despegar). Lo compartido, encima.
 useEffect(() => {
  if (estado.tipo !== 'lista') return;
  escena.current?.posteres.poner([...multitud?.posters ?? [], ...datos.posters, ...comunes?.posters ?? []], { ...multitud?.firmas, ...datos.firmas, ...comunes?.firmas });
  escena.current?.pegatinas.poner([...prueba?.pegatinas ?? [], ...datos.pegatinas, ...comunes?.pegatinas ?? []], { ...prueba?.firmas, ...datos.firmas, ...comunes?.firmas });
 }, [datos, estado.tipo, prueba, multitud, comunes?.posters, comunes?.pegatinas, comunes?.firmas]);
 // Solo la primera vez que se baja: al volver a subir y bajar siguen donde estaban.
 useEffect(() => {
  const e = escena.current;
  if (PEGATINAS > 0 && modo === 'calle' && e) setPrueba(p => p ?? pegatinasDePrueba(e.zona.pegables, e.calleActual.p, PEGATINAS));
  if (MULTITUD && modo === 'calle' && e) setMultitud(x => x ?? marcasDePrueba(e.zona, e.calleActual.p, 200, 100));
 }, [modo]);
 /** Las que hay ya, aunque React aún no se haya enterado. */
 const ponerPiezas = () => escena.current?.piezas.poner([...multitud?.piezas ?? [], ...graffitiActual.current.piezas, ...red?.piezas() ?? []]);
 useEffect(() => { if (estado.tipo === 'lista') ponerPiezas(); }, [graffiti, estado.tipo, multitud, comunes?.piezas]);
 // Los bocetos de lo que está a medias, en su pared, y el que se está repasando.
 useEffect(() => {
  if (estado.tipo !== 'lista') return;
  const x = pintando.current, puesta = (i: string) => !!escena.current?.piezas.sitioDe(i);
  // Cada uno, debajo de lo último que se pintó de su pieza: si otro la ha pisado, eso es una capa.
  const l: { id: string; boceto: Trazo[]; sitio?: Sitio }[] = pendientesActual.current.lista.filter(p => p.id !== x?.intento).map(p => ({ id: suyas(p).findLast(puesta) ?? p.id, boceto: p.boceto }));
  if (x?.boceto) l.push({ id: x.id, boceto: x.boceto, sitio: x.sitio });
  escena.current?.proyectar(l, x?.id ?? null);
  if (x && fallos.current) escena.current?.marcarFallos(x.id, fallos.current);
  fallos.current = null;
 }, [estado.tipo, red, graffiti, comunes?.piezas, idsPendientes, vueltaPintar, fase]);
 // El tutorial (tutorial.ts). `puesta`: la tarjeta ya se ha enseñado; hasta que se puede, espera.
 const [en, setEn] = useState<En | null>(null), [puesta, setPuesta] = useState(false), deVer = en?.basico ? BASICOS : visibles(!!red), pasoDe = en && deVer.find(p => p.id === en.id);
 /** Nada más delante, a pie de calle. */
 const despejado = estado.tipo === 'lista' && modo === 'calle' && !menu && !otra && !ficha && !salida && !alerta && !rueda;
 const tarjeta = pasoDe && en.leyendo && puesta && despejado && fase === 'nada' ? deLeer(pasoDe) : null, tarjetaPara = paraElMundo(tarjeta, !!red);
 // El tiempo de las que están a medias: solo corre jugando en la calle. Las que caducan, las limpian.
 const corre = useRef(false);
 // En la calle compartida el tiempo no se para con nada.
 corre.current = estado.tipo === 'lista' && modo === 'calle' && !otra && (!!red || (!menu && !tarjetaPara && !ficha?.quieto && !conDialogo(fase) && !(fase === 'mapa' && AJUSTES.mapa.paraElTiempo)));
 /** Se les ha acabado el tiempo: fuera de la pared lo pintado en ellas, y solo eso. */
 const limpiar = (l: Pendiente[]) => {
  if (!l.length) return;
  const ids = new Set(l.flatMap(suyas));
  cambiarPendientes(x => l.reduce((y, p) => cerrar(y, p.id), x));
  if (red) for (const id of ids) void red.quitar(id, true);
  else cambiar(g => l.reduce((y, p) => sinPieza(y, p.id), g));
  ponerPiezas();
  setElegido(e => (e && ids.has(e.id) ? null : e));
  setNota(l[0].calle ? `Han limpiado tu pieza de ${l[0].calle}.` : 'Han limpiado una de tus piezas a medias.');
 };
 // La gente que tiene algo que hacer con tus piezas: los turistas y el barrendero. Solo en local.
 const pintado = (): Pintado => ({ piezas: graffitiActual.current.piezas, amedias: new Set(pendientesActual.current.lista.flatMap(suyas)), pintando: pintando.current?.id ?? null });
 useEffect(() => {
  const e = escena.current;
  if (estado.tipo !== 'lista' || !e) return;
  const x = pintado(), fotos = red ? [] : terminadas(x);
  e.deTuyas = { fotos, borrables: fotos.filter(id => sePuedeBarrer(id, !red, x)), famosas: red ? [] : x.piezas.filter(esFamosa).map(p => p.id) };
  e.pedirDibujo();
 }, [estado.tipo, red, graffiti, idsPendientes, fase, vueltaPintar]);
 const calleDe = (id: string) => { const p = escena.current?.piezas.sitioDe(id); return p && zona ? calleEn(zona.calles, obraDe(p).p) : null; };
 const alFoto = (id: string) => {
  const antes = graffitiActual.current.piezas.find(p => p.id === id), calle = calleDe(id);
  if (red || !antes) return;
  cambiar(g => conFoto(g, id));
  if (fotosDe(antes) + 1 === AJUSTES.turista.famosa) setNota(`¡Pieza famosa! ${AJUSTES.turista.famosa} fotos a la tuya${calle ? ` de ${calle}` : ''}: ya sale en el mapa.`);
  else notaUnaVez('foto', 'Un turista le ha hecho una foto a tu pieza.');
 };
 const alBarrendero = (que: 'va' | 'borra', id: string) => {
  if (!sePuedeBarrer(id, !red, pintado())) return;
  const calle = calleDe(id);
  if (que === 'va') { setNota(`El barrendero va a limpiar tu pieza${calle ? ` de ${calle}` : ''}.`); return; }
  cambiar(g => sinPieza(g, id));
  ponerPiezas();
  setElegido(e => (e?.id === id ? null : e));
  setNota(calle ? `Han limpiado tu pieza de ${calle}.` : 'Han limpiado una de tus piezas.');
 };
 const limpiarActual = useRef(limpiar), mirarCuenta = useRef(0);
 limpiarActual.current = limpiar;
 // Lo que otros les han pintado encima a las de alrededor, y las que ya no están.
 const repaso = useRef(new Repaso());
 useEffect(() => { repaso.current = new Repaso(); mirarCuenta.current = 0; }, [red]);
 const alRepasar = (red: Compartido) => {
  const { valores, faltan } = repaso.current.pasar(pendientesActual.current.lista, red, enSuPared, Date.now()), x = pintando.current;
  if (faltan.length) cambiarPendientes(l => faltan.reduce(cerrar, l));
  for (const { id, valor } of valores) {
   alPasar({ ...pendientesActual.current, lista: pendientesActual.current.lista.map(p => (p.id === id ? { ...p, valor } : p)) });
   if (x?.intento === id && x.boceto) { x.valor = valor; setVueltaPintar(n => n + 1); }
  }
 };
 // Se ha cerrado en otro aparato, o en otra pestaña, mientras se pintaba: lo que siga va a mano alzada.
 useEffect(() => {
  const x = pintando.current;
  if (!x?.boceto || !x.empezada || pendientesActual.current.lista.some(p => p.id === x.intento)) return;
  x.boceto = null;
  setNota('Esta pieza ya no está a medias: se ha cerrado, o ya no está en la pared.');
  setVueltaPintar(n => n + 1);
 }, [idsPendientes]);
 // Al pasar de local a online, o al revés, no se queda a medias de pintar en la otra calle.
 useEffect(() => () => { if (faseActual.current === 'crear') { pintando.current = null; setFase('nada'); } }, [red]);
 useEffect(() => {
  if (estado.tipo !== 'lista') return;
  const alMapa = () => { if (escena.current) { escena.current.aMedias = pendientesActual.current.lista; escena.current.pedirDibujo(); } };
  alMapa();
  let antes = performance.now(), sinGuardar = 0;
  const t = setInterval(() => {
   const ahora = performance.now(), dt = Math.min(2, (ahora - antes) / 1000);
   antes = ahora;
   if (!corre.current || document.hidden || !pendientesActual.current.lista.length) return;
   if (red) alRepasar(red);
   const cuenta = red ? sincro.current : null, { x, caducan } = pasar(pendientesActual.current, dt, pintando.current?.intento ?? null, false);
   sinGuardar += dt;
   // Las que esperan a la cuenta para limpiarse siguen a cero: no hay nada nuevo que guardar.
   const queda = new Map<string, number>(pendientesActual.current.lista.map(p => [p.id, p.queda]));
   if (caducan.some(p => queda.get(p.id)! > 0) || sinGuardar >= 10) { cambiarPendientes(() => x); sinGuardar = 0; } else alPasar(x);
   if (caducan.length && !cuenta) limpiar(caducan);
   // Se le puede haber pintado algo hace nada en otro aparato: antes de limpiarla se pregunta. Sin red, espera.
   else if (caducan.length && cuenta && ahora >= mirarCuenta.current) {
    mirarCuenta.current = ahora + 30_000;
    void cuenta.traerPendientes().then(si => { if (si && sincro.current === cuenta) limpiarActual.current(pendientesActual.current.lista.filter(p => p.queda <= 0 && p.id !== pintando.current?.intento)); });
   }
   alMapa();
  }, 1000);
  return () => clearInterval(t);
 }, [estado.tipo, red, idsPendientes]);
 // Lo que lleva puesto el muñeco: lo de este navegador (en su clave) y, con cuenta de pago, lo de la cuenta, que es lo que ven los demás.
 const clavePuesto = claveLocal(location.pathname, 'puesto'), pago = miCuenta.perfil?.pago ?? false;
 const [puestoAqui, setPuestoAqui] = useState(() => leerPuesto(almacenLocal(), clavePuesto)), [armarioFallo, setArmarioFallo] = useState(false);
 const aspecto = pago ? miCuenta.perfil!.aspecto : puestoAqui, aspectoActual = useRef(aspecto);
 aspectoActual.current = aspecto;
 useEffect(() => { if (estado.tipo === 'lista') escena.current?.ponerAspecto(aspecto); }, [aspecto, estado.tipo]);
 const retratoDeAhora = useCallback((giro: number) => escena.current?.retratoGirado(giro) ?? null, []);
 /** La ropa, a la vista en lugar de la tapa: solo con el menú o la pausa delante. */
 const [ropa, setRopa] = useState(false);
 useEffect(() => { if (!menu) setRopa(false); }, [menu]);
 const ponerAspecto = (texto: string) => {
  setPuestoAqui(texto); guardarPuesto(almacenLocal(), clavePuesto, texto);
  escena.current?.ponerAspecto(texto); // el muñeco se viste en el sitio
  setArmarioFallo(false);
  // Sin pago no se manda: la base lo rechaza. Si la cuenta no lo guarda, el muñeco vuelve a lo que sí tiene.
  if (pago) void miCuenta.ponerAspecto(texto).then(si => { if (!si) { setArmarioFallo(true); escena.current?.ponerAspecto(aspectoActual.current); } });
 };
 useEffect(() => { if (estado.tipo === 'lista' && descartadas) setNota('Algún graffiti guardado estaba estropeado y no se ha podido recuperar.'); }, [estado.tipo, descartadas]);
 useEffect(() => {
  if (estado.tipo !== 'lista' || !recuperado.current) return;
  recuperado.current = false;
  setNota('No se pudo leer lo que tenías pegado en este navegador.');
 }, [estado.tipo]);
 useEffect(() => {
  const c = controles.current;
  if (!c) return;
  c.modoPegar = fase === 'apuntar';
  const delante = { tapa: menu, abierto: fase === 'cuaderno', enCalle: modo === 'calle', red: !!red };
  c.pausado = conDialogo(fase) || fase === 'mapa' || controlesQuietos(delante) || otra || !!ficha || rueda || !!tarjeta;
  if (escena.current) escena.current.enPausa = c.pausado;
  if (c.pausado) c.soltarRaton();
  // La pausa: el cuaderno en la calle, cerrado o abierto. En la calle compartida no se para nada.
  const parado = (fase === 'mapa' && AJUSTES.mapa.paraElTiempo && !red) || mundoParado(delante) || otra || tarjetaPara || (!!ficha?.quieto && !red); // con el expediente de local, también
  escena.current?.congelar(parado);
  if (parado) { sonidos.current?.traqueteo(0); sonidos.current?.sirena(0); sonidos.current?.rotor(0); } // sin fotogramas, nadie más lo cortaría
  escena.current?.sentarse(sentado);
  callar.current = (fase !== 'cuaderno' && mundoParado(delante)) || otra; // con el cuaderno, se oye pasar la hoja
  sonidos.current?.alVer();
 }, [fase, estado.tipo, menu, modo, red, otra, sentado, ficha, rueda, !tarjeta]);
 /** Lo que los controles necesitan saber del extintor. La pieza de todos nunca se llena: se va lo más antiguo. */
 const elChorro = (): Chorro => ({
  admite: () => { const p = red ? undefined : graffitiActual.current.piezas.find(p => p.id === pintando.current?.id); if (p && llena(p)) setNota(PARED_LLENA); return !p || !llena(p); },
  queda: () => queda(escena.current!.llevas), gasta: mm => escena.current?.gastarChorro(mm), agota: () => setNota(SIN_PINTURA),
 });
 // Pintar: los controles pintan en vez de mirar, y al salir (como sea) la cámara vuelve detrás del muñeco.
 useEffect(() => {
  const c = controles.current;
  if (c) c.modoCrear = fase === 'crear' && pintando.current ? { sitio: pintando.current.sitio, id: pintando.current.id, color, ...(pintando.current.chorro ? { grosor: AJUSTES.extintor.grosor, chorro: elChorro() } : { grosor }) } : null;
  escena.current?.ponerLata(color, grosor);
 }, [fase, color, grosor, estado.tipo, vueltaPintar]);
 useEffect(() => {
  if (fase !== 'crear') return;
  return () => { controles.current?.guardarTrazo(); escena.current?.crear(null); void sincro.current?.subir(); pintando.current = null; escena.current?.marcarFallos(null, []); setVueltaPintar(n => n + 1); };
 }, [fase]);
 // Andando se mira cada poco si aquí se puede pintar o pegar, para decirlo en los botones.
 useEffect(() => {
  if (fase !== 'nada' || modo !== 'calle' || !escena.current) return;
  let antes: readonly [number, number, number, number | undefined, number] | null = null;
  const mirar = () => {
   const e = escena.current, c = e?.calleActual;
   if (!e || !c || (antes && Math.hypot(c.p[0] - antes[0], c.p[1] - antes[1]) < 0.3 && Math.abs(c.rumbo - antes[2]) < 0.1 && antes[3] === e.colgado?.nivel && (!loLlevas(e.llevas) || Math.abs(c.cabeceo - antes[4]) < 0.05))) return;
   antes = [c.p[0], c.p[1], c.rumbo, e.colgado?.nivel, c.cabeceo];
   const q = dondePintar();
   setParaPintar(typeof q === 'string' ? q : q.que === 'retomar' ? 'seguir' : 'nueva');
   setAMano(!!posterAMano(e.aqui(), [c.p[0], c.p[1]], tamActual.current) || !!objetoAMano(e.aqui(), e.pegables, [c.p[0], c.p[1]], null, 0, tamActual.current));
  };
  mirar();
  const t = setInterval(mirar, 250);
  return () => clearInterval(t);
 }, [fase, modo, graffiti, comunes?.piezas, idsPendientes, loLlevas(llevas)]);
 // Cada segundo, y al irse: recargar o cerrar no cambia dónde se está ni libra de nada.
 useEffect(() => {
  // Quien pierde el turno ya no guarda, ni siquiera al recuperarlo: pisaría la partida buena.
  if (estado.tipo !== 'lista' || deQuien !== 'mio' || perdida.current) return;
  const guardar = () => { escena.current?.desatascar(); const x = escena.current?.situacion; if (x) guardarPartida(almacenLocal(), CLAVE_PARTIDA, x, cruce); }, alIrse = () => { controles.current?.guardarTrazo(); guardar(); };
  const alEsconder = () => { if (document.visibilityState === 'hidden') alIrse(); };
  const t = setInterval(() => { if (document.visibilityState === 'visible') guardar(); }, 1000), suya = escena.current;
  if (suya) suya.alDesatascar = guardar;
  addEventListener('pagehide', alIrse); document.addEventListener('visibilitychange', alEsconder);
  return () => { clearInterval(t); if (suya) suya.alDesatascar = undefined; removeEventListener('pagehide', alIrse); document.removeEventListener('visibilitychange', alEsconder); };
 }, [estado.tipo, cruce, deQuien]);
 // La vigilancia va con la hora real: al bajar a la calle, o si cambia en otra pestaña, se pone al día.
 useEffect(() => {
  if (estado.tipo !== 'lista' || modo !== 'calle') return;
  const poner = () => escena.current?.vigilar(castigo.current!.ahora().vigilada);
  const alCambiar = (e: StorageEvent) => { if (e.key === null || e.key === claveLocal(location.pathname, 'patrulla')) poner(); };
  poner();
  addEventListener('storage', alCambiar);
  return () => removeEventListener('storage', alCambiar);
 }, [estado.tipo, modo]);
 useEffect(() => { if (momento === 'aire' && escena.current) escena.current.alGirar?.(escena.current.aireActual.giro); });
 // En el aire no se pega: al subir se deja de apuntar y se olvida el póster elegido.
 // Si se baja por otro camino (un enlace a un cruce), el menú no se queda puesto.
 // Al subir de la calle, el cuaderno vuelve a estar encima de la maqueta.
 const modoAntes = useRef(modo);
 useEffect(() => { const antes = modoAntes.current; modoAntes.current = modo; if (modo === 'calle') setMenu(false); else if (antes === 'calle') setMenu(true); }, [modo]);
 useEffect(() => { if (modo === 'aire') { controles.current?.soltarRaton(); setFase('nada'); setLibro(CERRADO); setSentado(false); setElegido(null); setConfirmar(false); } }, [modo]);

 // La leyenda de la calle sale al aterrizar y se va sola: tocar algo ya se gastó en el aire (`alInteractuar` avisa una sola vez).
 useEffect(() => {
  if (modo !== 'calle') return;
  setPista(x => ({ ...x, calle: true }));
  const t = setTimeout(() => setPista(x => ({ ...x, calle: false })), PISTA_MS);
  return () => clearTimeout(t);
 }, [modo]);

 // Al apuntar, dónde pegar se propone solo (apuntar.ts): lo que se tocó mientras siga a mano; si no, un objeto o una pared, con una flecha si hay que andar.
 useEffect(() => {
  const e = escena.current;
  if (fase !== 'apuntar' || modo !== 'calle' || !e) { setApuntado(null); return; }
  let propuesta: Propuesta | null = null, suTam = tamActual.current;
  elegida.current = null;
  // Cada pegatina sale torcida a su manera: se sortea ya, para que lo que se ve sea lo que queda.
  const giro = (Math.random() * 2 - 1) * GIRO_PEGATINA;
  if (controles.current) { controles.current.giro = giro; controles.current.tam = suTam; }
  const mirar = () => {
   const c = e.calleActual, antes = propuesta?.blanco ?? null;
   if (suTam !== tamActual.current) {
    // Al cambiar de tamaño se queda donde está; si ahí ya no cabe, se propone otro sitio.
    suTam = tamActual.current;
    const blanco = propuesta && !propuesta.camino ? cambiarTamano(e.aqui(), propuesta.blanco, c.p, suTam) : null;
    if (elegida.current) elegida.current = blanco;
    propuesta = blanco && { ...propuesta!, blanco };
   }
   propuesta = proponer(e.aqui(), e.pegables, c.p, e.rumboFinal, giro, elegida.current, propuesta, suTam);
   const blanco = propuesta?.blanco ?? null, camino = propuesta?.camino ?? null;
   if (blanco !== elegida.current) elegida.current = null; // lo tocado ha quedado lejos o detrás de un edificio
   if (blanco !== antes) {
    const { datos: d } = actual.current, quieto = Math.hypot(...e.jugador.v) < 0.1, firma = { firma: d.actual, imagen: d.firmas[d.actual] };
    e.posteres.previa(blanco?.tipo === 'pared' ? { sitio: blanco.sitio, ...firma } : null);
    e.pegatinas.previa(blanco?.tipo === 'objeto' ? { sitio: blanco.sitio, ...firma } : null);
    if (blanco && !camino && !elegida.current && quieto && !controles.current?.siguiendo) {
     if (blanco.tipo === 'pared') e.mirarA(enMundo(blanco.sitio.tramo, blanco.sitio.s, blanco.sitio.y, 0).centro, encuadrePared(e.camara.aspect));
     else e.mirarA(e.puntoPegatina(blanco.sitio), encuadreObjeto(e.camara.aspect, metrosA(blanco, c.p)));
     propuesta!.rumbo = e.rumboFinal; // este giro lo hace la cámara sola: no cuenta como mirar a otro sitio
    }
   }
   const hacia = camino?.find(q => Math.hypot(q[0] - c.p[0], q[1] - c.p[1]) > 1.5) ?? camino?.at(-1);
   const flecha = hacia ? Math.round((c.rumbo - Math.atan2(hacia[0] - c.p[0], hacia[1] - c.p[1])) * 20) / 20 : null;
   const nuevo = blanco && { blanco, metros: Math.ceil(propuesta!.metros), flecha };
   setApuntado(v => (v?.blanco === nuevo?.blanco && v?.metros === nuevo?.metros && v?.flecha === nuevo?.flecha ? v : nuevo));
  };
  proponerYa.current = mirar;
  mirar();
  const t = setInterval(mirar, MIRAR_PARED_MS);
  return () => { clearInterval(t); proponerYa.current = () => {}; e.posteres.previa(null); e.pegatinas.previa(null); };
 }, [fase, modo, actual]);
 // Al dejar de apuntar, la cámara vuelve a su sitio (tras pegar, cuando ya se ha visto cómo queda).
 const apuntaba = useRef(false), tarda = useRef(0);
 useEffect(() => {
  if (fase === 'apuntar') { apuntaba.current = true; return; }
  if (fase !== 'nada' || !apuntaba.current) return;
  apuntaba.current = false;
  const t = setTimeout(() => { if (escena.current?.modo === 'calle' && !escena.current.atropellado) escena.current.encuadrar(null); }, escena.current?.pegando ? tarda.current + 400 : 0);
  return () => clearTimeout(t);
 }, [fase]);

 /** Antes de lo primero que verán los demás se avisa, una vez, y al aceptar se sigue con `seguir`. Devuelve si ya se puede. */
 const conAviso = (seguir: () => void): boolean => {
  if (!red || avisado.current) return true;
  controles.current?.soltarRaton();
  trasAviso.current = seguir;
  devolverFoco.current = recordarFoco();
  setElegido(null);
  setConfirmar(false);
  setFase('aviso');
  return false;
 };
 useEffect(() => { if (fase === 'aviso' || fase === 'cuaderno') return () => devolverFoco.current(); }, [fase]);
 const entendido = () => {
  avisado.current = true;
  try { localStorage.setItem(CLAVE_AVISO, '1'); } catch { /* vale hasta recargar */ }
  setFase('nada');
  trasAviso.current();
 };
 const empezarAPegar = () => {
  if (!conAviso(empezarAPegar)) return;
  setElegido(null);
  setConfirmar(false);
  setFase(actual.current.datos.actual ? 'apuntar' : 'paint');
 };
 const usarFirma = (img: string) => {
  if (guardar(conFirma(actual.current.datos, nuevoId('f'), img)) === 'lleno') { setNota('No queda espacio para guardar la firma.'); return; }
  setFase('apuntar');
 };
 const despegar = () => {
  if (elegido?.comun) {
   const suya = laDe(pendientesActual.current.lista, elegido.id);
   for (const id of suya ? suyas(suya) : [elegido.id]) void red?.quitar(id);
   dejarla(elegido.id);
  } else if (elegido?.tipo === 'pieza') { cambiar(g => sinPieza(g, elegido.id)); dejarla(elegido.id); }
  else if (elegido?.tipo === 'pegatina') { if (guardar(sinPegatina(actual.current.datos, elegido.id)) === 'lleno') setNota('No queda espacio para guardar el cambio: la pegatina sigue ahí.'); }
  else if (elegido && guardar(sinPoster(actual.current.datos, elegido.id)) === 'lleno') setNota('No queda espacio para guardar el cambio: el póster sigue ahí.');
  setElegido(null);
  setConfirmar(false);
 };
 const denunciar = () => {
  if (elegido) void red?.denunciar(elegido.id).then(x => setNota(TRAS_DENUNCIAR[x]));
  setElegido(null);
  setConfirmar(false);
 };
 /** La firma actual, reducida: se prepara una vez, al empezar a apuntar, y sirve para todo lo que se pegue con ella. */
 const firmaLista = useRef<{ de: string; f: ReturnType<typeof firmaParaTodos> } | null>(null), pegandoComun = useRef(false);
 const prepararFirma = () => {
  const { actual: de, firmas } = actual.current.datos;
  if (firmaLista.current?.de !== de) firmaLista.current = { de, f: firmaParaTodos(firmas[de]) };
  return firmaLista.current!.f;
 };
 useEffect(() => { if (red && fase === 'apuntar') prepararFirma().catch(() => {}); }, [red, fase]); // si falla, se dice al pegar
 /** Pega algo a la vista de todos. `marca` la hace con la firma; `dibujar` lo pega en la escena y dice lo que tarda. */
 const pegarComun = async (marca: (firma: string) => MarcaPoster | MarcaPegatina, dibujar: (id: string, firma: string, imagen: string) => number) => {
  if (!red || pegandoComun.current) return;
  pegandoComun.current = true;
  try {
   // mientras se preparaba se ha podido cancelar, o le han pillado, o le sigue el vigilante
   await trasPreparar(prepararFirma, () => faseActual.current === 'apuntar' && !!escena.current && !noSePuede(), ({ id: firma, imagen }) => {
    const m = marca(firma), id = red.idDe(m);
    if (!id) { setNota('Ahí no se puede pegar.'); return; }
    void red.marcar(m, imagen);
    tarda.current = dibujar(id, firma, imagen);
    setFase('nada');
   }, () => {
    firmaLista.current = null;
    setNota('No se ha podido preparar tu firma. Prueba a dibujarla otra vez.');
   });
  } finally { pegandoComun.current = false; }
 };
 const otroTamano = () => {
  const t = siguienteTamano(tamActual.current);
  tamActual.current = t;
  setTam(t);
  if (controles.current) controles.current.tam = t;
  proponerYa.current();
 };
 const alPegar = (sitio: Sitio) => {
  const d = actual.current.datos, e = escena.current;
  if (!d.actual || !e) return;
  const donde = { edificio: sitio.tramo.edificio, tramo: sitio.tramo.indice, s: sitio.s, y: sitio.y, giro: (Math.random() * 2 - 1) * GIRO_MAX, ...conTam(sitio.tam) };
  if (red) { void pegarComun(firma => ({ tipo: 'poster', id: idMarca('p'), firma, ...donde }), (id, firma, imagen) => e.pegarPoster({ id, firma, ...donde, fecha: '' }, imagen)); return; }
  const p: Poster = { id: nuevoId('p'), firma: d.actual, ...donde, fecha: new Date().toISOString() };
  const r = guardar(conPoster(d, p));
  if (r === 'lleno') { setNota('No queda espacio para guardar el póster. Lo que ya tenías sigue intacto.'); return; }
  tarda.current = e.pegarPoster(p, d.firmas[d.actual]);
  setFase('nada');
  if (r === 'sin-guardar') setNota('No se puede guardar en este navegador: el póster se perderá al recargar.');
  else if (!d.posters.length && !d.pegatinas.length) setNota('Pegado. De momento solo se ve en este navegador: los demás todavía no lo ven.');
 };
 const alPegarPegatina = (sitio: SitioObjeto) => {
  const d = actual.current.datos, e = escena.current;
  if (!d.actual || !e) return;
  const { objeto, parte, cara } = sitio.superficie, donde = { objeto, parte, cara, u: sitio.u, v: sitio.v, giro: sitio.giro, ...conTam(sitio.tam) };
  if (red) { void pegarComun(firma => ({ tipo: 'pegatina', id: idMarca('s'), firma, ...donde }), (id, firma) => e.pegarPegatina({ id, firma, ...donde, fecha: '' }, sitio)); return; }
  const p: Pegatina = { id: nuevoId('s'), firma: d.actual, ...donde, fecha: new Date().toISOString() };
  const r = guardar(conPegatina(d, p));
  if (r === 'lleno') { setNota('No queda espacio para guardar la pegatina. Lo que ya tenías sigue intacto.'); return; }
  tarda.current = e.pegarPegatina(p, sitio);
  setFase('nada');
  if (r === 'sin-guardar') setNota('No se puede guardar en este navegador: la pegatina se perderá al recargar.');
  else if (!d.posters.length && !d.pegatinas.length) setNota('Pegada. De momento solo se ve en este navegador: los demás todavía no la ven.');
 };
 /** Está entre lo de todos (y sigue ahí: lo ha podido quitar otro). */
 const esComun = ({ tipo, id }: Elegido) => (comunes?.[tipo === 'poster' ? 'posters' : tipo === 'pegatina' ? 'pegatinas' : 'piezas'] ?? []).some(p => p.id === id);
 const alTocar = (x: Elegido | null) => {
  const comun = !!x && esComun(x), ajeno = !!x && dueno(x, comun, red) === 'ajena';
  if (ajeno) setNota('Esto lo ha puesto otra persona.');
  else if (x) controles.current?.soltarRaton(); // para denunciar basta la tecla
  setElegido(x ? { ...x, comun, ajeno } : null);
  setConfirmar(false);
 };

 // ---------- pintar ----------
 /** Con qué hoja se pintaría: la última usada, si se puede y caben más piezas a medias. */
 const hojaDe = () => (pendientesActual.current.lista.length >= AJUSTES.pendientes.tope ? null : hojaParaPintar(cuadernoActual.current));
 /** Las de la calle en la que se juega, en el orden en que se ven. */
 const lasPiezas = () => (red ? red.piezas() : graffitiActual.current.piezas);
 /** El id de una pieza nueva en ese sitio; null si ahí no se puede. */
 const idNuevo = (sitio: Sitio) => (red ? red.idDe(marcasDeTrazo(idMarca('g'), sitioDePieza(sitio), UN_PUNTO)[0]) : nuevoId('g'));
 const metrosDeLaPieza = (id: string) => metrosDePieza(lasPiezas().find(p => p.id === id) ?? { trazos: [] });
 const dondePintar = (hoja = hojaDe(), desde: Pintando['desde'] = aqui()) => {
  const e = escena.current!, cuelga = e.colgado;
  if (queImpide(e, true) === 'niveles') return 'no-cabe';
  if (loLlevas(e.llevas)) return cuelga ? 'no-cabe' : quePintar(e.paraPintar(), desde, lasPiezas(), new Set(), false, undefined, 0, impactoDe(e.paraPintar(), desde.p, e.mirada, desde.rumbo));
  const q = quePintar(e.paraPintar(), desde, lasPiezas(), new Set(pendientesActual.current.lista.flatMap(suyas)), hoja !== null, mide => distanciaPintar(e.camara.aspect, e.camara.fov, mide), cuelga?.nivel, null, e.tejadoQuePisa);
  // Colgado, solo la pared de la cuerda.
  return cuelga && typeof q !== 'string' && (q.sitio.tramo.edificio !== cuelga.tramo.edificio || q.sitio.tramo.indice !== cuelga.tramo.indice) ? 'no-cabe' : q;
 };
 const aqui = (): Pintando['desde'] => { const c = escena.current!.calleActual, n = escena.current!.colgado?.tramo.normal; return { p: [c.p[0], c.p[1]], rumbo: n ? Math.atan2(-n[0], -n[1]) : c.rumbo }; };
 /** La quita de las que están a medias; lo pintado se queda. */
 const dejarla = (id: string) => { const p = laDe(pendientesActual.current.lista, id); if (p) cambiarPendientes(x => cerrar(x, p.id)); };
 /** Trepando, cayendo de un tejado o con el vigilante detrás no se pinta ni se pega: lo dice y devuelve true. */
 const noSePuede = (pintar = false) => {
  const e = escena.current, q = e && queImpide(e, pintar), por = !q ? null : { niveles: ENTRE_NIVELES, trepa: TREPANDO[e.trepando!], aire: EN_EL_AIRE, sigue: e.bajoTierra ? TE_SIGUE_GUARDIA : TE_SIGUEN, via: EN_LA_VIA }[q];
  if (por) setNota(por);
  return !!por;
 };
 /** Lo deja quien juega (Esc o «Salir»): el trazo a medias no se guarda (el del extintor sí: esa pintura ya se ha gastado). Si lo cogen, muere o se cierra la web, sí. */
 const salir = () => { if (!pintando.current?.chorro) controles.current?.soltarTrazo(); setFase('nada'); };
 const empezarACrear = () => {
  if (escena.current?.atropellado) { setNota(EN_EL_SUELO); return; }
  if (noSePuede(true)) return;
  if (alerta) { setNota(EN_ALERTA); return; }
  const suyo = escena.current?.llevas, chorro = !!suyo && loLlevas(suyo), puede = chorro && conChorro(suyo);
  if (typeof puede === 'string') { setNota(porQueNoSale(puede, TACTIL)); return; }
  if (chorro && escena.current?.colgado) { setNota(TREPANDO.cuerda); return; }
  if (!chorro && !escena.current?.latas) { setNota(SIN_LATAS); return; }
  if (vigilada) { setNota(`Zona vigilada: ${vigilada} s. Aléjate o espera.`); return; }
  const desde = aqui();
  // Al llegar a la calle compartida lo pintado tarda un momento: sin él, se empezaría otra encima de la que está a medias.
  if (red && pendientesActual.current.lista.some(p => Math.hypot(p.p[0] - desde.p[0], p.p[1] - desde.p[1]) < 6 && !red.sabeDe(p.id) && !lasPiezas().some(y => suyas(p).includes(y.id)))) { setNota('Espera un momento: todavía se está cargando lo pintado aquí.'); return; }
  const hoja = hojaDe(), q = dondePintar(hoja, desde);
  if (typeof q === 'string') { setNota(noPinta(q, chorro)); return; }
  // En una de todos siempre cabe: se va lo más antiguo.
  if (!red && q.que === 'mano' && q.pieza && llena(q.pieza)) { setNota(chorro ? PARED_LLENA : 'Esta pieza ya está llena.'); return; }
  const suya = q.que === 'retomar' ? laDe(pendientesActual.current.lista, q.pieza!.id) : undefined, visto = suya && loQueSeVe(suya, lasPiezas(), enSuPared);
  // Si otro ha pintado encima, se sigue en una capa nueva: en la suya quedaría por debajo.
  const id = suya ? (visto?.tapada && cabeOtraCapa(suya) && idNuevo(q.sitio)) || suyas(suya).findLast(i => lasPiezas().some(p => p.id === i))! : q.pieza?.id ?? idNuevo(q.sitio);
  if (!id) { setNota(noPinta('sin-hueco', false)); return; }
  if (!conAviso(empezarACrear)) return;
  controles.current?.soltarRaton();
  setElegido(null);
  const x: Pintando = pintando.current = { sitio: q.sitio, id, intento: suya?.id ?? id, boceto: suya?.boceto ?? (q.que === 'boceto' ? cuadernoActual.current.hojas[hoja!].trazos : null), hoja: q.que === 'boceto' ? hoja : null, valor: suya?.valor ?? 0, empezada: !!suya, terminada: false, desde, chorro, metros: chorro ? metrosDeLaPieza(id) : 0 };
  if (suya) { const r = red ? trasTrazo(suya.boceto, visto!.visto, visto!.mio, false) : trasTrazo(suya.boceto, q.pieza!.trazos); x.valor = r.valor; fallos.current = r.fuera; }
  else if (q.que === 'mano' && !chorro) {
   if (pendientesActual.current.lista.length >= AJUSTES.pendientes.tope) setNota(MUCHAS);
   else if (!usables(cuadernoActual.current).length) setNota(SIN_BOCETOS);
   else if (hoja !== null) setNota(SIN_SITIO_BOCETO);
  }
  escena.current!.crear(q.sitio, undefined, chorro ? impactoDe(escena.current!.paraPintar(), desde.p, escena.current!.mirada, desde.rumbo) : null);
  // Que los otros aparatos lo sepan ya, y saber lo que se haya pintado en ellos.
  if (suya && red) { cambiarPendientes(l => alRetomar(l, suya.id, Date.now()), suya.id); void sincro.current?.traerPendientes(); }
  setPista(x => ({ ...x, calle: false }));
  setFase('crear');
 };
 /** Las que se pueden elegir al pintar; null, a mano alzada. */
 const opciones = (): (number | null)[] => (pendientesActual.current.lista.length >= AJUSTES.pendientes.tope ? [null] : [...usables(cuadernoActual.current), null]);
 /** Pasa a la hoja siguiente o a mano alzada. Solo antes del primer trazo. */
 const otraHoja = () => {
  const x = pintando.current, l = opciones(), e = escena.current;
  if (!x || !e || x.empezada || x.chorro || l.length < 2) return;
  // Aquí puede no caber un boceto, o estar llena la pieza sobre la que se pintaría a mano alzada: esas se saltan.
  const otra = siguienteQue(l, x.hoja, h => { const q = dondePintar(h, x.desde); return typeof q === 'string' || (h !== null && q.que !== 'boceto') || (!red && q.pieza && llena(q.pieza)) ? null : q; });
  if (!otra) { setNota('Aquí no se puede cambiar.'); return; }
  const { cual: hoja, q } = otra, id = q.pieza?.id ?? idNuevo(q.sitio);
  if (!id) { setNota(noPinta('sin-hueco', false)); return; }
  const igual = q.sitio.s === x.sitio.s && q.sitio.y === x.sitio.y && medidas(q.sitio).ancho === medidas(x.sitio).ancho && medidas(q.sitio).alto === medidas(x.sitio).alto;
  pintando.current = { ...x, sitio: q.sitio, id, intento: id, hoja, boceto: hoja === null ? null : cuadernoActual.current.hojas[hoja].trazos };
  if (hoja !== null) elegir(hoja); // a mano alzada, solo esta vez
  controles.current?.soltarTrazo();
  if (!igual) e.crear(q.sitio);
  setVueltaPintar(n => n + 1);
 };
 /** Cierra la pieza con las siglas de la crew: así cuenta para la calle, y se ve de quién es. */
 const firmar = (x: Pintando, piezas: string[], crew: Crew) => {
  const conAlgo = piezas.filter(id => id === x.id || red!.misTrazos(id).length > 0);
  void red!.marcar(marcaDeFirma(crew, idDeMarca(x.id), conAlgo.map(idDeMarca), sitioDePieza(x.sitio)));
  ponerPiezas();
 };
 /** Lo que cambia en el boceto tras un trazo: lo que lleva y, si toca, terminada o sin trazos que gastar. `en`: lo recién pintado en la calle compartida. */
 const alAvanzar = (x: Pintando, boceto: Trazo[], en?: EnCalle) => {
  const suya = laDe(pendientesActual.current.lista, x.intento), visto = en && loQueSeVe({ id: x.intento, ...conTrazos(suya ?? { id: x.intento }, en) }, lasPiezas(), enSuPared);
  const trazos = lasPiezas().find(p => p.id === x.id)?.trazos;
  if (en ? !visto : !trazos) return true; // no se ha podido poner: ya se ha dicho
  const { valor, fuera, pasa } = visto ? trasTrazo(boceto, visto.visto, visto.mio, false) : trasTrazo(boceto, trazos!);
  x.valor = valor;
  let guardado = true;
  if (pasa === 'sigue') {
   const { centro } = enMundo(x.sitio.tramo, x.sitio.s, x.sitio.y, SEPARACION), p: [number, number] = [centro[0], centro[2]];
   guardado = cambiarPendientes(l => alPintar(l.lista.some(y => y.id === x.intento) ? l : conPendiente(l, { id: x.intento, boceto, valor, queda: AJUSTES.pendientes.caduca, p, calle: esDelMetro(x.sitio.tramo.edificio) ? 'Metro Noviciado' : calleEn(zona?.calles ?? [], p) ?? '', ...(crew && x.hoja === CREW && { crew: crew.id }) }), x.intento, valor, en), x.intento);
   if (!guardado) setNota('No queda espacio: esta pieza a medias perderá su boceto al recargar.');
  } else {
   if (en && crew && pasa === 'terminada' && (suya?.crew ?? crew.id) === crew.id) firmar(x, suyas({ id: x.intento, ...conTrazos(suya ?? { id: x.intento }, en) }), crew);
   cambiarPendientes(l => cerrar(l, x.intento));
   x.boceto = null;
   x.terminada = pasa === 'terminada';
   setNota(x.terminada ? 'Pieza terminada.' : 'Te has quedado sin trazos: esta pieza se queda como está.');
   if (x.terminada) alDejarPieza.current(x, metrosDePieza({ trazos: visto?.mio ?? trazos! }));
  }
  escena.current?.marcarFallos(pasa === 'sigue' ? x.id : null, fuera);
  return guardado;
 };
 // Cada trazo se guarda al levantar el dedo.
 const alTrazo = (t: Trazo) => {
  const x = pintando.current;
  if (!x) return;
  if (red) {
   if (x.boceto) x.id = dondeVa(laDe(pendientesActual.current.lista, x.intento), x.id, lasPiezas(), enSuPared, () => idNuevo(x.sitio));
   const marcas = marcasDeTrazo(idDeMarca(x.id), sitioDePieza(x.sitio), t);
   for (const m of marcas) void red.marcar(m);
   ponerPiezas(); // ya: el trazo provisional se quita al volver de aquí
   x.empezada = true;
   if (x.boceto) alAvanzar(x, x.boceto, { cuando: Date.now(), trazos: marcas.map(m => m.id), pieza: x.id });
   setVueltaPintar(n => n + 1);
   return;
  }
  const antes = graffitiActual.current, suya = antes.piezas.find(p => p.id === x.id);
  if (suya && llena(suya)) { setNota(x.chorro ? PARED_LLENA : 'Esta pieza ya está llena: este trazo no se guarda.'); return; }
  const r = cambiar(g => conTrazo(g, { id: x.id, ...sitioDePieza(x.sitio) }, t));
  ponerPiezas(); // ya, sin esperar a React: si no, el trazo parpadearía
  x.empezada = true;
  const guardada = !x.boceto || alAvanzar(x, x.boceto);
  setVueltaPintar(n => n + 1);
  if (r === 'lleno') setNota('No queda espacio: este trazo se perderá al recargar.');
  else if (r === 'sin-guardar') setNota('No se puede guardar en este navegador: lo pintado se perderá al recargar.');
  else if (!antes.piezas.length && !x.terminada && guardada) setNota('Guardado en este navegador. Los demás todavía no lo ven.');
 };
 const flechaA = (q: readonly [number, number]) => {
  const e = escena.current!, p = e.calleActual.p;
  return Math.round((e.rumboCamara() - Math.atan2(q[0] - p[0], q[1] - p[1])) * 10) / 10;
 };
 const alTestigo = (t: Transeunte | null, s: SucesoGente[]) => {
  for (const { tipo } of s) {
   if (tipo === 'pasa') notaUnaVez('pasa', 'Sigue su camino: no va a decir nada.');
   if (tipo === 'avisa') setNota(escena.current?.entrePasajeros ? 'Ha avisado al guardia: viene hacia aquí.' : 'Ha llamado a la policía.');
   if (tipo === 'secreta') setNota('¡Es policía secreta!');
  }
  // Que alguien pueda verte solo importa si estás a ello: paseando no se dice.
  const ocupado = fase === 'crear' || escena.current?.pegando;
  const nuevo: Testigo | null = t && (t.animo !== 'pasea' || ocupado || t.nota > 0) ? { que: t.animo === 'visto' || t.animo === 'llama' ? t.animo : 'cerca', nota: Math.round(t.nota * 10) / 10, flecha: flechaA(t.p), guardia: escena.current?.entrePasajeros } : null;
  setTestigo(a => (JSON.stringify(a) === JSON.stringify(nuevo) ? a : nuevo));
 };
 const alSigilo = (s: SucesoVigilante[], viene: boolean, quien: QuienVigila) => {
  for (const x of s) { const texto = quien !== 'vigilante' ? (quien !== 'guardia' ? null : viene && x === 'escapa' ? 'El guardia no te sigue a la calle, pero ha avisado a la policía.' : DEL_GUARDIA[x]) : viene && x === 'escapa' ? 'El vigilante no te sigue fuera, pero ha llamado a la policía.' : DEL_VIGILANTE[x]; if (texto) setNota(texto); }
  if (s.includes('descubre') || s.includes('atrapado')) { setFase('nada'); setElegido(null); }
  if (s.includes('echado')) setPillado(n => n + 1);
 };
 /** Te han cogido o te ha matado un coche: la racha se pierde ya, aunque se recargue antes de salir. */
 const alPerder = ({ tipo, latas, fuera = false, causa, contada = false }: Salida) => {
  const antes = rachaPerdida.current ?? cambiarRacha(perderRacha);
  rachaPerdida.current = null;
  const detenido = causa === 'policia' && !contada;
  if (red && miCuenta.dentro) miCuenta.perdida(detenido);
  const c = enLocal ? cambiarDetenido(x => (detenido ? detenerEnLocal(x, Date.now()) : x)) : cambiarCalabozo(x => (detenido ? detener(x, Date.now()) : x));
  if (enLocal && detenido && fichado(c)) { // en vez del cartel, el expediente; al cerrarlo, a la calle
   mirabaConRaton.current = capturado;
   setFase('nada'); setElegido(null); setConfirmar(false); setSalida(null); setFicha({ fundido: !fuera, local: true, sueltan: true, quieto: fuera });
   return;
  }
  if (!enLocal && enCalabozo(c, Date.now())) { porSalir.current = !fuera; return; } // en vez del cartel, el expediente
  setSalida(x => ({ n: (x?.n ?? 0) + 1, tipo, ...lineasSalida({ tipo, latas, racha: antes.cuenta, record: antes.record, causa, detenciones: c.detenciones, local: enLocal }), fuera }));
 };
 // Los metros se cortan, no se redondean: con 9,57 no puede decir 9,6, que mata.
 const alMalaCaida = (metros: number) => notaUnaVez('mala-caida', `Caída de ${String(Math.floor(Math.round(metros * 1000) / 100) / 10).replace('.', ',')} m: cojeas ${AJUSTES.vertical.cojera} s, sin correr ni saltar.`);
 const alAtropello = (x: SucesoAtropello, kmh: number, mata = false) => {
  const v = Math.round(kmh);
  // ya con el golpe: recargar durante la caída no la salva
  if (mata) rachaPerdida.current = cambiarRacha(perderRacha);
  if (x === 'cae') { controles.current?.soltarRaton(); setFase('nada'); setElegido(null); setRueda(false); }
  if (x === 'cojo') notaUnaVez('cojo', `Atropellado a ${v} km/h: cojeas ${AJUSTES.atropello.cojera} s, sin correr ni saltar.`);
 };
 useEffect(() => {
  if (!ATROPELLO || modo !== 'calle' || estado.tipo !== 'lista') return;
  const t = setTimeout(() => escena.current?.lanzarCoche(ATROPELLO), 2000);
  return () => clearTimeout(t);
 }, [modo, estado.tipo]);
 const alPatrulla = (x: EstadoPatrulla, s: Suceso[]) => {
  const e = escena.current;
  if (!e) return;
  if (s.includes('pillado')) setFase('nada');
  if (s.includes('atrapado')) setFase('nada');
  if (s.includes('aviso') && x.motos) notaUnaVez('motos', '¡Vienen en moto! No saltan las rejas con ella.');
  const heli = x.helicoptero && x.helicoptero.fase !== 'se-va' ? x.helicoptero : null;
  if (heli?.fase === 'viene' && heli.corta) notaUnaVez('helicoptero', 'El helicóptero te va a cortar la escalera: baja colgándote de la fachada.');
  if (s.includes('escapas')) setNota('¡Les has dado esquinazo!');
  if (x.fase !== 'calma') perseguidas.current.paso(x, [...pendientesActual.current.lista.map(p => p.id), ...(pintando.current ? [pintando.current.intento] : [])]);
  const c = castigo.current!, peligro = x.fase !== 'calma';
  // Solo en la calle compartida: en local el tiempo está parado mientras se dibuja.
  if (peligro && estaSentado.current) cerrarCuaderno(null);
  if (peligro !== enAlerta.current) { enAlerta.current = peligro; c.alerta(peligro ? e.calleActual.p : null, x.radio, x.secreta); }
  if (s.includes('pillado') && x.vigilada) c.vigilar(x.vigilada.p, x.vigilada.cuenta, x.vigilada.radio);
  if (!PATRULLA_YA && !peligro && (quedaban.current === null || Math.abs(quedaban.current - x.quedan) >= 1)) { quedaban.current = x.quedan; c.esperar(x.quedan); }
  const p = e.calleActual.p, lejos = (q: readonly [number, number]) => Math.hypot(q[0] - p[0], q[1] - p[1]);
  const viene = x.agentes.map(a => a.p).sort((a, b) => lejos(a) - lejos(b))[0] ?? heli?.p ?? x.coche?.p ?? x.origen;
  const nueva: Alerta | null = x.fase !== 'calma' && viene ? {
   segundos: x.fase === 'aviso' ? Math.max(1, Math.ceil(x.cuenta)) : null, cerca: Math.round(x.cerca ?? 0), perdido: Math.round(x.perdido * 20) / 20,
   flecha: flechaA(viene), detenido: x.fase === 'detenido', secreta: x.secreta, uno: x.agentes.length === 1, helicoptero: !!heli,
  } : null;
  setAlerta(a => (JSON.stringify(a) === JSON.stringify(nueva) ? a : nueva));
  setVigilada(x.vigilada && lejos(x.vigilada.p) <= (x.vigilada.radio ?? AJUSTES.radioVigilada) ? Math.ceil(x.vigilada.cuenta) : 0);
 };

 const bajar = () => {
  const e = escena.current;
  if (!e || !zona) return;
  // Con la vista acercada a otra parte del barrio, a la acera más cercana a lo que se mira, mirando a lo largo de la calle (sin acera a mano, al cruce
  // más cercano); pero si donde estabas está igual o más cerca, allí (tras subir sin tocar la vista, lo mirado es donde estabas).
  // Con la vista centrada, vuelve a donde estabas; si nunca bajaste, al cruce de la dirección o al más céntrico.
  if (vistaMovida(e.aireActual, e.barrio.centro)) {
   const centro = e.aireActual.centro;
   const acera = bajadaALaCalle(e.mundo(), centro, e.rumboCamara());
   const k = acera ? null : cruceMasCercano(zona.cruces, centro);
   if (e.ultimaCalle && volverAUltima(centro, e.ultimaCalle.p, acera?.p ?? k?.p ?? null)) { e.bajarA(e.ultimaCalle); return; }
   if (acera) { e.bajarA(acera); return; }
   if (k) { e.bajarA(poseDeCruce(e, e.mundo(), zona, k)); return; }
  }
  if (e.ultimaCalle) { e.bajarA(e.ultimaCalle); return; }
  const c = zona.cruces.find(k => k.id === cruce) ?? cruceCentral(zona);
  if (c) e.bajarA(poseDeCruce(e, e.mundo(), zona, c));
 };

 // ---------- con el teclado ----------
 /** Por qué no se puede subir ahora, o null. */
 const noSube = () => { const e = escena.current; return e?.atropellado ? EN_EL_SUELO : alerta || e?.esperaPoli ? EN_ALERTA : e?.perseguido ? (e.bajoTierra ? TE_SIGUE_GUARDIA : TE_SIGUEN) : e?.trepando ? TREPANDO[e.trepando] : e?.enPlenaCaida ? EN_EL_AIRE : null; };
 const subir = () => { const no = noSube(); if (no) setNota(no); else escena.current?.subir(); };
 /** Desde la pausa. Si no se puede, sigue la pausa y se dice por qué. */
 const volverAlMapa = () => { const no = noSube(); if (no) { setNota(no); return; } mirabaConRaton.current = false; cerrarMenu(); escena.current?.subir(); };
 const quererPegar = () => { if (escena.current?.atropellado) setNota(EN_EL_SUELO); else if (alerta) setNota(EN_ALERTA); else if (!noSePuede()) empezarAPegar(); };
 const agacharse = () => escena.current?.agacharse();
 const usarBici = () => escena.current?.usarBici();
 const laborar = () => { const no = escena.current?.laborar(); if (no) setNota(no === 'siguen' ? 'Ahora no: te están siguiendo.' : 'Aquí no.'); };
 const dejarExtintor = () => { if (escena.current?.dejarExtintor() === false) setNota('Aquí no puedes dejarlo.'); };
 const pegarAqui = () => {
  if (!apuntado || apuntado.flecha !== null || noSePuede()) return;
  if (apuntado.blanco.tipo === 'pared') alPegar(apuntado.blanco.sitio); else alPegarPegatina(apuntado.blanco.sitio);
 };
 const alBoquilla = (n: number) => !pintando.current?.chorro && setGrosor(g => { const l = AJUSTES.boquillas.map(b => b.grosor); return l[Math.max(0, Math.min(l.length - 1, l.indexOf(g) + n))]; });
 const alColor = (n: number) => setColor(c => COLORES[(COLORES.indexOf(c) + n + COLORES.length) % COLORES.length]);
 /** Tirar una lata al policía que te persigue. */
 const lanzar = () => { const r = escena.current?.lanzarLata(); if (r === 'nadie') setNota('Nadie a tiro: tienes que verlo, a menos de ' + AJUSTES.latas.alcance + ' m.'); else if (r === 'sin-latas') setNota('No te quedan latas.'); };
 /** Se abre a pie de calle, sin nada a medias. Al cerrarlo, el ratón vuelve a mirar si es lo que hacía. */
 const mirabaConRaton = useRef(false);
 // La obra: el objetivo. Va en su clave; el plan de calles sale del barrio, fuera de la carga.
 const claveObra = claveLocal(location.pathname, 'obra');
 const [obra, setObra] = useState(() => leerObra(almacenLocal(), claveObra)), obraActual = useRef(obra);
 const ponerObra = (o: Obra) => { obraActual.current = o; setObra(o); guardarObra(almacenLocal(), claveObra, o); };
 const [plan, setPlan] = useState<string[] | null>(null);
 useEffect(() => {
  if (estado.tipo !== 'lista' || !zona) return;
  const t = setTimeout(() => setPlan(planDeObras(zona.calles, zona.limite, zona.edificios, zona.cruces.find(k => k.id === AJUSTES.menu.cruce)?.p ?? zona.cruces[0]?.p ?? [0, 0])), 0);
  return () => clearTimeout(t);
 }, [estado.tipo, zona]);
 const callesObra = useMemo(() => (plan ? callesDeObra(plan, obra.numero) : []), [plan, obra.numero]);
 const tocaCalle = callesObra[obra.hechas.length] ?? null;
 const [finObra, setFinObra] = useState(false);
 /** Cuenta una pieza para la racha y la obra: un boceto terminado, o una pared entera a chorro. */
 const contarPieza = (x: Pintando) => {
  // La racha, en cualquier calle; la obra, solo en la que toca.
  const rachaAntes = cambiarRacha(r => sumarPieza(r, { id: x.intento, vale: true })), obrasAntes = obrasCerradas({ numero: obraActual.current.numero, calles: callesObra, hechas: obraActual.current.hechas.length });
  // Lo que se gana para el armario con esta pieza: se compara lo hecho antes y después, sin apuntar nada.
  const estreno = (obras = obrasAntes) => avisoEstreno(estrenos(logrosDe(rachaAntes, miCuenta.perfil?.record, obrasAntes), logrosDe(rachaActual.current, miCuenta.perfil?.record, obras)));
  // La del marcador solo cuenta lo pintado online y con sesión, y la lleva la base. La que ya se cerró en otro aparato no cuenta otra vez.
  if (red && miCuenta.dentro) void (sincro.current?.cerrar(x.intento) ?? Promise.resolve(null)).then(si => { if (si !== false) miCuenta.pieza(); });
  if (!zona || !tocaCalle || esDelMetro(x.sitio.tramo.edificio)) { const e = estreno(); if (e) setNota(e); return; } // lo del metro no es de la calle de arriba
  const { centro } = enMundo(x.sitio.tramo, x.sitio.s, x.sitio.y, SEPARACION);
  const r = avanzarObra(obraActual.current, callesObra.length, { id: x.intento, vale: true, lejos: haciaCalle(zona.calles, tocaCalle, [centro[0], centro[2]])?.d ?? null });
  if (r.paso !== 'hecha' && r.paso !== 'terminada') { const e = estreno(); if (e) setNota(e); return; }
  ponerObra(r.obra);
  const e = estreno(obrasCerradas({ numero: r.obra.numero, calles: callesObra, hechas: r.obra.hechas.length }));
  if (r.paso === 'terminada') { setFinObra(true); if (e) setNota(e); }
  else setNota(`Pieza terminada. ${tocaCalle}, hecha: ${r.obra.hechas.length} de ${callesObra.length}. Ahora, ${callesObra[r.obra.hechas.length]}.${e ? ` ${e}` : ''}`);
 };
 /** Al terminar un boceto: cuenta, y si no te vieron, enfría. */
 const alDejarPieza = useRef<(x: Pintando, metros: number) => void>(() => {});
 alDejarPieza.current = (x, metros) => {
  if (perseguidas.current.limpia(x.intento)) escena.current?.piezaLimpia(metros);
  contarPieza(x);
 };
 /** Se sale de pintar con el extintor: la pared que en esta vez llega a terminada cuenta, y calienta en vez de enfriar. */
 const alSoltarChorro = () => {
  const x = pintando.current;
  // Sin trazos tuyos no: online, la pared también crece con lo de otros.
  if (!x?.chorro || !x.empezada || !seTermina(x.metros, metrosDeLaPieza(x.id))) return;
  setNota('Pieza terminada.');
  contarPieza(x);
  escena.current?.paredPintada();
 };
 // El final: en cuanto se ha salido de pintar y no hay nadie detrás, el libro por la página de la obra.
 useEffect(() => { if (finObra && fase === 'nada' && !alerta) { setFinObra(false); mirabaConRaton.current = false; abrirLibro('obra'); } }, [finObra, fase, alerta]);
 // La primera reja que se tiene delante se explica una vez, con dibujos.
 const [leccion, setLeccion] = useState(false);
 useEffect(() => { if (valla && !obraActual.current.visto.includes('rejas')) { ponerObra(conVisto(obraActual.current, 'rejas')); setLeccion(true); } }, [valla]);
 useEffect(() => { if (!leccion) return; const t = setTimeout(() => setLeccion(false), 9000); return () => clearTimeout(t); }, [leccion]);
 const abrirMenu = () => { const e = escena.current; if (fase !== 'nada' || !e || e.volando || e.pegando) return; mirabaConRaton.current = capturado; setElegido(null); setConfirmar(false); setMenu(true); };
 const cerrarMenu = () => { setMenu(false); if (controles.current) controles.current.pausado = false; if (mirabaConRaton.current && modo === 'calle') controles.current?.recapturar(); };
 /** «Jugar»: en la calle, seguir; desde el aire, bajar en un toque (la primera vez, al cruce del menú; después, adonde se estaba). */
 const jugar = (online: boolean | null = null) => {
  const e = escena.current;
  // Le falta lo obligatorio: se queda en local y se le pone delante. En el calabozo no: ahí lo primero es la ficha.
  if (online && basicos && !presoOnline) { cambiarTutorial(g => (g.visto ? g : { ...g, visto: true })); setPuesta(false); setEn(abrirBasico(tutorialActual.current)); online = false; }
  if (online !== null) localYa.current = !online; // para la puerta de la calle (`cerrada`), que se pregunta ahora mismo
  if (online !== null && online !== quiereOnline) {
   setQuiereOnline(online);
   try { almacenLocal()?.setItem(claveModo, online ? 'online' : 'local'); } catch { /* vale hasta recargar */ }
  }
  cerrarMenu();
  if (!e || modo === 'calle') return;
  if (deQuien !== 'mio') { aJugar.current = true; return; } // aún se está pidiendo el turno: baja en cuanto lo tenga
  if (e.ultimaCalle || cruce !== null) bajar(); else location.hash = `#/3d/${AJUSTES.menu.cruce}`;
 };
 /** Se acaba la partida: el expediente y, al cerrarlo, el menú del principio. */
 const terminar = () => {
  const e = escena.current;
  if (!e || e.volando || e.pegando) return;
  const no = noSube() ?? (e.porSalir ? 'Espera a salir a la calle.' : testigo?.que === 'llama' ? 'Están llamando a la policía.' : null);
  if (no) { cerrarMenu(); setNota(no); return; }
  mirabaConRaton.current = false;
  e.dejarLaCalle();
  setFicha({ fundido: false, local: enLocal });
 };
 const abrirMapa = () => { const e = escena.current; if (fase !== 'nada' || !e || e.modo !== 'calle' || e.volando || e.pegando) return; mirabaConRaton.current = capturado; setViaje(null); setFase('mapa'); };
 const abrirMetro = () => {
  const e = escena.current;
  if (fase !== 'nada' || !e || !metro) return;
  const no = e.noViaja;
  if (no) { if (NO_VIAJA[no]) setNota(NO_VIAJA[no]); return; }
  mirabaConRaton.current = capturado; setElegido(null); setConfirmar(false); setViaje(metro); setFase('mapa');
 };
 const viajar = (id: string) => {
  const no = escena.current?.viajar(id);
  cerrarMapa();
  if (no === null) { setPillado(n => n + 1); setNota(`Metro ${ESTACIONES.find(x => x.id === id)!.nombre}`); } else if (no && NO_VIAJA[no]) setNota(NO_VIAJA[no]);
 };
 // En la calle compartida el tiempo sigue con el mapa abierto: si viene la policía, se acabó el viaje.
 useEffect(() => { if (viaje && fase === 'mapa' && alerta) { cerrarMapa(); setNota(NO_VIAJA.alerta); } }, [viaje, fase, alerta]);
 // Lo mismo si el tren cierra las puertas mientras se elige.
 useEffect(() => { if (viaje && !metro && fase === 'mapa' && escena.current?.enLoHondo) { cerrarMapa(); setNota('Se te ha ido el tren.'); } }, [viaje, metro, fase]);
 /** Por qué no se puede dibujar aquí, o null: solo donde uno se podría sentar. Vacío: ahora mismo no, y no hay nada que contar. */
 const noDibujar = (): string | null => {
  const e = escena.current;
  if (!e || modo !== 'calle') return '';
  const p = e.calleActual.p;
  return e.volando || e.pegando ? '' : e.atropellado ? EN_EL_SUELO : e.trepando ? TREPANDO[e.trepando] : e.perseguido ? (e.bajoTierra ? TE_SIGUE_GUARDIA : TE_SIGUEN) : alerta ? EN_ALERTA : bici === 'montado' ? `Bájate ${patinete ? 'del patinete' : 'de la bici'} para dibujar.` : !e.enSuelo ? EN_EL_AIRE
   : sobreCalzada(e.aqui(), [p[0], p[1]]) ? 'En la carretera no: súbete a la acera.' : e.enVia ? 'En la vía no: súbete al andén.' : null;
 };
 /** Abre el cuaderno o el panel, solo jugando: en el menú inicial no hay. Donde no se puede dibujar no se abre, y se dice por qué. Al cerrarlo se vuelve a la tapa si estaba puesta; si no, al juego. */
 const abrirLibro = (motivo: Motivo) => {
  const e = escena.current;
  if (!e || modo !== 'calle' || e.volando || e.pegando || fase !== 'nada') return;
  const pagina = porDonde(motivo), dibuja = pagina === 'dibujar', no = dibuja ? noDibujar() : null;
  if (no !== null) { if (no) setNota(no); return; }
  if (!menu) mirabaConRaton.current = motivo !== 'obra' && capturado;
  setElegido(null); setConfirmar(false);
  e.dejarLabor();
  devolverFoco.current = recordarFoco();
  setLibro(l => abrir(l, pagina, menu ? 'tapa' : 'juego', dibuja || sinMovimiento())); // sentarse ya es la animación
  setSentado(dibuja);
  setFase('cuaderno');
 };
 /** L y su botón. */
 const abrirCuaderno = () => abrirLibro('cuaderno');
 const alPagina = (pagina: Pagina) => setLibro(l => pasarA(l, pagina));
 /** `n`: la hoja que se estaba viendo; null si no se ha visto ninguna o se cierra solo. El juego sigue ya; lo que queda es la animación. */
 const cerrarCuaderno = (n: number | null) => {
  if (n !== null && usables(cuadernoActual.current).includes(n)) elegir(n);
  setLibro(l => cerrarLibro(l, l.pagina === 'dibujar' || sinMovimiento()));
  setSentado(false);
  setFase('nada');
  if (menu) return;
  if (controles.current) controles.current.pausado = false;
  if (mirabaConRaton.current) controles.current?.recapturar();
 };
 /** Desde la tapa o desde los ajustes del cuaderno, que se cierra: la ropa no es una de sus páginas. */
 const alRopa = (si: boolean) => { if (si && estaAbierto(libro)) cerrarCuaderno(null); setRopa(si && menu); };
 /** Jugar desde la tapa, o desde dentro al acabar de elegir crew. */
 const alJugar = (online: boolean | null) => { if (presoOnline && (online ?? !enLocal)) { setFicha({ fundido: false, local: false }); return; } if (estaAbierto(libro)) cerrarCuaderno(null); jugar(online); };
 const cerrarMapa = () => { setFase('nada'); if (controles.current) controles.current.pausado = false; if (mirabaConRaton.current) controles.current?.recapturar(); };
 /** V y su botón: la rueda de gestos. Solo a pie de calle, de pie y sin nada entre manos; el juego sigue mientras se elige. */
 const abrirRueda = () => {
  const e = escena.current;
  if (rueda) { cerrarRueda(); return; }
  if (!e || modo !== 'calle' || fase !== 'nada' || menu || e.volando || e.pegando) return;
  const no = e.noGesticula;
  if (no !== null) { if (no) setNota(no); return; }
  mirabaConRaton.current = capturado; setElegido(null); setConfirmar(false); setMarcada(null); setGesto(e.emote); setRueda(true);
 };
 const cerrarRueda = () => { setRueda(false); if (controles.current) controles.current.pausado = false; if (mirabaConRaton.current) controles.current?.recapturar(); };
 /** Pone el gesto elegido, o lo quita con null. Del choque de manos sin nadie cerca se avisa aquí, una vez. */
 const elegirGesto = (cual: Emote | null) => {
  const e = escena.current;
  cerrarRueda();
  if (e?.ponerEmote(cual) && cual === 'choque' && !e.alguienCerca) setNota('Nadie cerca');
 };
 // Si te cogen, te atropellan o se abre otra cosa con la rueda puesta, se cierra.
 useEffect(() => { if (rueda && (fase !== 'nada' || menu || otra || ficha || alerta?.detenido || modo !== 'calle')) setRueda(false); }, [rueda, fase, menu, otra, ficha, alerta, modo]);
 useEffect(() => { setRueda(false); }, [pillado]);
 // ---------- el tutorial ----------
 /** Se quita la tarjeta y se sigue jugando. */
 const quitarTarjeta = () => { setPuesta(false); if (controles.current) controles.current.pausado = false; if (mirabaConRaton.current) controles.current?.recapturar(); };
 /** A otro paso, o null: se acabó. De una tarjeta a otra no se vuelve al juego. */
 const irA = (x: En | null) => { setEn(x); if (puesta && !x?.leyendo) quitarTarjeta(); };
 const seguirTutorial = () => { if (!en) return; const r = seguir(tutorialActual.current, en, !!red); cambiarTutorial(g => seguir(g, en, !!red).guardado); irA(r.en); };
 const saltarlo = () => { cambiarTutorial(g => saltarTutorial(g, !!red)); irA(null); };
 /** La explicación de lo que hay que hacer. */
 const leerlo = () => { if (!en || fase !== 'nada' || !despejado) return; mirabaConRaton.current = capturado; setElegido(null); setConfirmar(false); setEn({ ...en, leyendo: true }); setPuesta(true); };
 /** Desde la pausa: por donde se iba o, con todo hecho, entero. Con la patrulla encima no: se dice, y sigue la pausa. */
 const abrirTutorial = () => {
  if (alerta) { setNota(EN_ALERTA); return; }
  const g = cambiarTutorial(g => (g.visto ? g : { ...g, visto: true })), x = (en?.basico && abrirBasico(g)) || abrirEn(g, !!red);
  setEn(x); setPuesta(x.leyendo);
  if (x.leyendo) setMenu(false); else cerrarMenu();
 };
 const yaSalio = useRef(false);
 /** Una vez por segundo: lo que ya se ha hecho, si se abre solo y si se puede enseñar la tarjeta que espera. */
 const mirarTutorial = () => {
  const e = escena.current, h = hechos.current;
  if (!e || otra || e.volando) return;
  const p = e.calleActual.p, d = h.en ? Math.hypot(p[0] - h.en[0], p[1] - h.en[1]) : 0;
  h.en = [p[0], p[1]];
  if (d <= DE_UN_PASO) h.andado += d;
  // La hoja de la crew no la ha dibujado quien juega: se mira el cuaderno sin ella. Y lo pintado a mano alzada antes de la primera racha no cuenta.
  const van = { andado: h.andado, latas: h.latas, bocetos: guardado.hojas.filter(y => y.trazos.length).length, piezas: racha.record ? racha.contadas.length : 0 };
  const g = alCumplir(tutorialActual.current, van) === tutorialActual.current ? tutorialActual.current : cambiarTutorial(y => alCumplir(y, van));
  let x = en;
  if (x && (x.basico ? !puesta && g.cumplidos.includes(x.id) : !x.leyendo && g.hechos.includes(x.id))) {
   if (!(x = seguir(g, x, !!red).en) && en?.basico) setNota('Ya puedes jugar online: pasa desde la pausa.');
   setEn(x);
  }
  // Solo con las manos libres y sin nadie detrás ni llamando.
  if (puesta || !despejado || fase !== 'nada' || testigo || leccion || deQuien !== 'mio' || e.pegando || e.atropellado || e.perseguido || e.trepando || e.porSalir || e.enPlenaCaida) return;
  // Con cuenta, se espera a saber si ya lo hizo en otro aparato.
  if (!x && !yaSalio.current && TUTORIAL !== 'no' && ((!g.visto && miCuenta.lista && !miCuenta.perfil?.tutorial) || TUTORIAL === '1')) {
   yaSalio.current = true;
   x = abrirEn(g, !!red); setEn(x);
   if (!g.visto) cambiarTutorial(y => ({ ...y, visto: true }));
  }
  if (x?.leyendo) { mirabaConRaton.current = capturado; setElegido(null); setConfirmar(false); setPuesta(true); }
 };
 const mirarTutorialActual = useRef(mirarTutorial);
 mirarTutorialActual.current = mirarTutorial;
 useEffect(() => {
  if (estado.tipo !== 'lista' || modo !== 'calle') return;
  hechos.current.andado = 0; hechos.current.en = null;
  const t = setInterval(() => mirarTutorialActual.current(), 1000);
  return () => clearInterval(t);
 }, [estado.tipo, modo]);
 // Si sale otra cosa delante (en la calle compartida, una persecución), la tarjeta se cierra donde estaba. La de un paso obligatorio vuelve en cuanto se pueda.
 useEffect(() => { if (!puesta || tarjeta) return; if (!en?.basico) setEn(null); setPuesta(false); if (alerta && !alerta.detenido && fase === 'nada' && mirabaConRaton.current) controles.current?.recapturar(); }, [puesta, !tarjeta]);
 const alTeclear = (e: KeyboardEvent) => {
  const x = escena.current, t = e.target instanceof Element ? e.target : null;
  if (!x || estado.tipo !== 'lista' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || x.volando || x.pegando || conDialogo(fase) || otra || ficha || tarjeta) return;
  // Con la rueda abierta todas las teclas son suyas: ninguna llega al juego. El tabulador sigue moviendo el foco.
  if (rueda) {
   if (e.key === 'Tab') return;
   e.preventDefault();
   const r = teclaRueda(e.key, marcada);
   if (r.cierra) cerrarRueda(); else if (r.elige !== undefined) elegirGesto(r.elige); else if (r.marca !== undefined) setMarcada(r.marca);
   return;
  }
  // Intro sobre un botón o un enlace lo pulsa, como siempre.
  if (t?.matches('input, textarea, select') || (e.key === 'Enter' && t?.closest('button, a'))) return;
  // En la pausa: Esc sigue y L abre el cuaderno. Sobre la maqueta, con el cuaderno puesto van todas las teclas y Esc no hace nada.
  if (menu && modo === 'calle') { if (e.key === 'Escape') { e.preventDefault(); cerrarMenu(); } else if (normal(e.key) === 'l') { e.preventDefault(); abrirCuaderno(); } return; }
  if (menu && e.key === 'Escape') return;
  if (fase === 'mapa') { if (e.key === 'Escape' || normal(e.key) === (viaje ? 't' : 'm')) { e.preventDefault(); cerrarMapa(); } return; }
  // Esc, si no hay nada que cancelar, abre el menú (en la calle, la pausa).
  if (e.key === 'Escape' && fase === 'nada' && !elegido) { e.preventDefault(); abrirMenu(); return; }
  const a = accionDe(e.key, modo === 'aire' ? 'aire' : fase === 'nada' ? 'calle' : fase);
  if (!a) return;
  e.preventDefault();
  if (typeof a === 'object') { setColor(COLORES[a.color]); return; }
  ({
   mapa: modo === 'aire' ? bajar : subir, pegar: quererPegar, 'pegar-aqui': pegarAqui, firma: () => setFase('cambiar'), tamano: otroTamano, pintar: empezarACrear, agacharse, lanzar, bici: usarBici, plano: abrirMapa, hoja: otraHoja, dejar: dejarElegida, cuaderno: abrirCuaderno, metro: abrirMetro, extintor: laborar, 'soltar-extintor': dejarExtintor, gestos: abrirRueda, hablar: () => { escena.current?.hablar(); },
   quitar: () => { if (elegido) { if (!confirmar) setConfirmar(true); else if (elegido.ajeno) denunciar(); else despegar(); } },
   cancelar: () => { if (fase === 'nada') { setElegido(null); setConfirmar(false); } else salir(); },
   'color-antes': () => alColor(-1), 'color-despues': () => alColor(1), fino: () => alBoquilla(-1), grueso: () => alBoquilla(1),
  })[a]();
 };
 useEffect(() => {
  const f = (e: KeyboardEvent) => manejadores.current.alTeclear(e);
  addEventListener('keydown', f);
  return () => removeEventListener('keydown', f);
 }, []);
 // Los oyentes se ponen una vez: llaman a los manejadores de este render a través de la referencia.
 const manejadores = useRef({ encerrar, alTocar, alTrazo, alTestigo, alSigilo, alAtropello, alMalaCaida, alPerder, alPatrulla, alBoquilla, alTeclear, alSoltarChorro, alFoto, alBarrendero });
 manejadores.current = { encerrar, alTocar, alTrazo, alTestigo, alSigilo, alAtropello, alMalaCaida, alPerder, alPatrulla, alBoquilla, alTeclear, alSoltarChorro, alFoto, alBarrendero };

 const enCalle = estado.tipo === 'lista' && modo === 'calle', mandos = TACTIL && enCalle && !menu && !otra && !ficha && !conDialogo(fase) && fase !== 'crear' && fase !== 'mapa';
 const sePuede = !alerta && !vigilada && (loLlevas(llevas) ? conChorro(llevas) === true : latas > 0) && (paraPintar === 'nueva' || paraPintar === 'seguir');
 /** Null con el aviso, el Paint o el mapa abiertos, que llevan sus propios botones. */
 const momento: Momento | null = estado.tipo !== 'lista' || conDialogo(fase) || fase === 'mapa' ? null : modo === 'aire' ? 'aire' : fase === 'nada' ? 'calle' : fase;
 const colgando = escalera === 'cuerda' || escalera === 'iza' || escalera === 'suelta';
 const dejar = salir, salto = valla || escalera === 'trepa' ? 'Trepar' : escalera === 'sube' || escalera === 'iza' ? 'Subir' : escalera === 'baja' ? 'Bajar' : escalera === 'cuelga' ? 'Colgarse' : escalera === 'suelta' ? 'Soltarse' : escalera === 'cuerda' ? null : bici === 'montado' ? 'Bajar' : 'Saltar';
 /** La pieza elegida, si está a medias: se deja como está. */
 const aMediasElegida = elegido?.tipo === 'pieza' ? laDe(pendientes.lista, elegido.id)?.id ?? null : null;
 const dejarElegida = () => { if (aMediasElegida) { dejarla(aMediasElegida); setElegido(null); setConfirmar(false); } };
 const deQuitar = (): (Mando & { soloTeclado?: boolean })[] => {
  if (!elegido || (elegido.comun && !esComun(elegido))) return [];
  if (elegido.ajeno) return confirmar
   ? [{ tecla: 'Delete', rotulo: 'Supr', nombre: '¿Denunciar? Sí', al: denunciar, principal: true }, { tecla: 'Escape', rotulo: 'Esc', nombre: 'No', al: () => setConfirmar(false) }]
   : [{ tecla: 'Delete', rotulo: 'Supr', nombre: 'Denunciar', al: () => setConfirmar(true) }];
  const pieza = elegido.tipo === 'pieza', nombre = paraQuitar(elegido.tipo, dueno(elegido, !!elegido.comun, red));
  if (!nombre) return [];
  return confirmar
   ? [{ tecla: 'Delete', rotulo: 'Supr', nombre: pieza ? '¿Borrar? Sí' : '¿Despegar? Sí', al: despegar, principal: true }, { tecla: 'Escape', rotulo: 'Esc', nombre: 'No', al: () => setConfirmar(false) }]
   : [{ tecla: 'Delete', rotulo: 'Supr', nombre, al: () => setConfirmar(true) }, ...(aMediasElegida ? [{ tecla: 'x', rotulo: 'X', nombre: 'Dejarla', al: dejarElegida }] : [])];
 };
 // Quitado mientras se juega (AEREA_DESDE_LA_CALLE): la vista aérea sigue ahí, solo falta el botón para subir.
 const aerea: Mando[] = AEREA_DESDE_LA_CALLE ? [{ tecla: 'm', rotulo: 'M', nombre: 'Vista aérea', al: subir, apagado: !!alerta }] : [];
 /** El boceto que se repasa, para el panel de pintar. */
 const x = fase === 'crear' ? pintando.current : null, cuadernoVacio = !usables(cuaderno).length;
 const enPared: HojaEnPared | null = !x || x.chorro || (cuadernoVacio && !x.boceto && !x.terminada) ? null : {
  nombre: x.terminada ? 'Terminada' : x.hoja !== null ? (x.hoja === CREW && crew ? `Pieza de ${crew.siglas}` : `Hoja ${x.hoja + 1}`) : x.boceto ? 'A medias' : 'Mano alzada',
  cambiar: !x.empezada && opciones().length > 1 ? otraHoja : null, valor: x.boceto ? x.valor : null,
  dejar: x.boceto && x.empezada ? () => { dejarla(x.intento); setNota('Se queda como está.'); salir(); } : null,
 };
 /** Lo que se puede hacer ahora. `soloTeclado`: en pantalla táctil ya está en la paleta. */
 const acciones: (Mando & { soloTeclado?: boolean })[] = momento === null ? [] : {
  aire: () => [{ tecla: 'm', rotulo: 'M', nombre: 'Bajar a la calle', al: bajar }],
  apuntar: () => [
   { tecla: 'e', rotulo: 'E', nombre: 'Pegar aquí', al: pegarAqui, principal: true, inactivo: !apuntado || apuntado.flecha !== null },
   { tecla: 't', rotulo: 'T', nombre: `Tamaño: ${nombreTamano(tam)}`, al: otroTamano },
   { tecla: 'Escape', rotulo: 'Esc', nombre: 'Cancelar', al: dejar },
   { tecla: 'r', rotulo: 'R', nombre: 'Cambiar firma', al: () => setFase('cambiar') },
  ],
  crear: () => [
   ...(enPared?.cambiar ? [{ tecla: 'h', rotulo: 'H', nombre: 'Otra hoja', al: otraHoja, soloTeclado: true }] : []),
   { tecla: 'q', rotulo: 'Q', nombre: '← Color', al: () => alColor(-1), soloTeclado: true },
   { tecla: 'e', rotulo: 'E', nombre: 'Color →', al: () => alColor(1), soloTeclado: true },
   ...(x?.chorro ? [] : [{ tecla: 'z', rotulo: 'Z', nombre: 'Más fino', al: () => alBoquilla(-1), soloTeclado: true },
   { tecla: 'x', rotulo: 'X', nombre: 'Más grueso', al: () => alBoquilla(1), soloTeclado: true }]),
   { tecla: 'Escape', rotulo: 'Esc', nombre: 'Salir', al: dejar, principal: true, soloTeclado: true },
  ],
  calle: () => [
   // Si te persiguen a pie o hay alguien a tiro. Resalta cuando corre prisa: un policía, o un testigo que puede llamar.
   ...((alerta && alerta.segundos === null && !alerta.detenido) || (blanco && !alerta?.detenido) ? [{ tecla: 'q', rotulo: 'Q', nombre: `Tirar lata ×${latas}`, al: lanzar, principal: !!alerta || blanco === 'testigo' || blanco === 'ajeno', apagado: latas <= 0 }] : []),
   ...(charla && !alerta ? [{ tecla: 'h', rotulo: 'H', nombre: 'Hablar', al: () => { escena.current?.hablar(); } }] : []),
   ...(metro ? [{ tecla: 't', rotulo: 'T', nombre: escena.current?.enLoHondo ? 'Subir al tren' : 'Metro', al: abrirMetro, principal: true, apagado: !!alerta }] : []),
   ...(bici ? [{ tecla: 'b', rotulo: 'B', nombre: `${bici === 'cerca' ? 'Coger' : 'Dejar'} ${patinete ? 'patinete' : 'bici'}`, al: usarBici, principal: bici === 'cerca' }] : []),
   ...(conExtintor.labora ? [{ tecla: 'r', rotulo: 'R', nombre: conExtintor.labora === 'cancelar' ? 'Cancelar' : laborDe(llevas) === 'montar' ? 'Montar' : 'Recargar', al: laborar, principal: conExtintor.labora === 'empezar' }] : []),
   ...(conExtintor.dejar ? [{ tecla: 'g', rotulo: 'G', nombre: 'Dejar extintor', al: dejarExtintor }] : []),
   ...(TACTIL ? aerea : [{ tecla: 'e', rotulo: 'E', nombre: 'Pegar', al: quererPegar, apagado: !!alerta || colgando }]),
   ...(TACTIL ? [] : [{ tecla: 'f', rotulo: 'F', nombre: vigilada ? `Vigilada: ${vigilada} s` : paraPintar === 'seguir' ? 'Seguir pintando' : 'Pintar', al: empezarACrear, apagado: !sePuede }, { tecla: 'c', rotulo: 'C', nombre: agachado ? 'De pie' : 'Agacharse', al: agacharse, inactivo: bici === 'montado' || colgando }, ...(AEREA_DESDE_LA_CALLE ? aerea : [{ tecla: 'm', rotulo: 'M', nombre: 'Mapa', al: abrirMapa }])]),
   { tecla: 'l', rotulo: 'L', nombre: 'Cuaderno', al: abrirCuaderno, apagado: !!alerta || colgando },
   { tecla: 'v', rotulo: 'V', nombre: 'Gestos', al: abrirRueda, apagado: bici === 'montado' || colgando },
   ...deQuitar(),
  ],
 }[momento]();
 // Pintando, en pantalla solo la paleta, una línea de aviso (lo más urgente que haya) y el marco.
 const pintandoAhora = enCalle && fase === 'crear';
 // Por qué ha dejado de salir el chorro va por delante de que alguien, sin haberlo visto aún, ande cerca.
 const sinChorro = pintandoAhora && !!x?.chorro && !alerta && testigo?.que === 'cerca' && (nota === SIN_PINTURA || nota === PARED_LLENA);
 return <div className={`calle${modo === 'aire' ? ' calle-aire' : ''}${mandos ? ' calle-con-mandos' : ''}${TACTIL ? '' : ' calle-escritorio'}${pintandoAhora ? ' calle-pintando' : ''}${quieto ? ' calle-quieta' : ''}`}>
  <canvas ref={lienzo} className="calle-lienzo" aria-label="Malasaña en 3D" />
  {capturado && <span className="calle-punto" aria-hidden="true" />}
  {/* Con pantalla táctil, los mandos arriba (abajo están el joystick y Saltar); en escritorio, abajo y con su tecla.
      Tras pulsar un botón se le quita el foco: si no, Espacio lo pulsaría otra vez en vez de saltar. */}
  <header className="calle-barra" onClick={e => { if (e.detail) (e.target as Element).closest('button')?.blur(); }}>
   {TACTIL && momento && acciones.filter(m => !m.soloTeclado).map(m => <button key={m.tecla} className={m.principal ? 'calle-boton calle-principal' : 'calle-boton'} type="button" disabled={m.inactivo} aria-disabled={m.apagado || undefined} onClick={m.al}>{m.nombre}</button>)}
   {enCalle && comunes && <Indicador vista={comunes} />}
   {estado.tipo === 'lista' && fase === 'nada' && !menu && <button className="calle-boton calle-menu-boton" type="button" aria-label="Menú" title="Menú (Esc)" onClick={abrirMenu}>
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M5 7h14M5 12h14M5 17h14" /></svg>
   </button>}
   {/* En el aire no sale: su sitio es el de la brújula. */}
   {estado.tipo === 'lista' && momento !== 'aire' && !pintandoAhora && <button className="calle-boton calle-sonido" type="button" aria-pressed={!silencio} aria-label="Sonido" title={silencio ? 'Poner el sonido (N)' : 'Quitar el sonido (N)'} onClick={alSilencio}>
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z" fill="currentColor" />{silencio ? <path d="M15.5 9.5l5 5m0-5l-5 5" /> : <path d="M15.5 9a4.5 4.5 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11" />}</svg>
    {!TACTIL && <kbd aria-hidden="true">N</kbd>}
   </button>}
   {medida && <span className="calle-medida">{medida}</span>}
   {REVISION && enCalle && <span className="calle-medida">red de seguridad: {rescates}</span>}
  </header>
  {momento === 'aire' && <Brujula aguja={aguja} alNorte={() => controles.current?.alNorte()} />}
  {!TACTIL && momento && <Teclas momento={momento} mandos={acciones} espacio={salto} cuelga={colgando} chorro={!!x?.chorro} />}
  {estado.tipo === 'cargando' && (carga ?? <p className="calle-mensaje" role="status">Cargando Malasaña…</p>)}
  {estado.tipo === 'lista' && !otra && <Libro tapa={tapa && !ficha} calabozo={presoOnline && (miCuenta.hay || !enLocal) ? `${miCuenta.hay ? 'Online: en' : 'En'} el calabozo hasta las ${horaDeSalida(calabozo.hasta!)}` : null} alTerminar={modo === 'calle' ? terminar : undefined} estado={libro} enCalle={modo === 'calle'} parado={mundoParado({ tapa: menu, abierto: fase === 'cuaderno', enCalle: modo === 'calle', red: !!red })}
   cuenta={miCuenta.hay ? miCuenta : null} online={!!acceso} porEnviar={compartida ? compartida.vista.pendientes : guardadas}
   alJugar={alJugar} alAbrir={modo === 'calle' ? abrirLibro : undefined} alPagina={alPagina} alCerrar={cerrarCuaderno} alTutorial={modo === 'calle' ? abrirTutorial : undefined} porVer={porVer(tutorial, !!red).length} basicos={basicos} alMapa={modo === 'calle' && AJUSTES.libro.mapaDesdeLaPausa ? volverAlMapa : undefined}
   cuaderno={{ cuaderno, crew: crew?.siglas ?? null, alCambiar: dibujar, vista: vistaHoja, alHoja: (d, x, dir) => { if (dir) sonidos.current?.sonar('hoja', 1, ++hojasPasadas.current); escena.current?.ponerHoja(d, x, dir); } }}
   armario={{ puesto: aspecto, ponerAspecto, fallo: armarioFallo, retrato: retratoDeAhora }} ropa={ropa} alRopa={alRopa} noche={modo === 'calle' ? { si: noche, al: alNoche } : undefined}
   obra={{ numero: obra.numero, calles: callesObra, hechas: obra.hechas.length, racha: racha.cuenta, record: racha.record, piezas: racha.contadas.length, alOtra: () => ponerObra(otraObra(obraActual.current)) }}
   sonido={{ si: !silencio, al: alSilencio }} quieto={{ si: quieto, sistema: loPideElSistema(), sinGuardar, al: alQuieto }} />}
  {enCalle && fase === 'nada' && !menu && tocaCalle && !alerta && !testigo && escena.current && zona && <ObraEnCalle escena={escena.current} calles={zona.calles} calle={tocaCalle} hechas={obra.hechas.length} total={callesObra.length} racha={racha.cuenta} />}
  {enCalle && fase === 'nada' && !menu && !tocaCalle && !alerta && !testigo && racha.cuenta > 0 && <p className="calle-obra" aria-label={`Racha de ${racha.cuenta}`}><em aria-hidden="true">Racha {racha.cuenta}</em></p>}
  {enCalle && leccion && !menu && fase === 'nada' && <LeccionRejas />}
  {estado.tipo === 'sinWebgl' && <p className="calle-mensaje" role="alert">Tu navegador no puede mostrar la calle en 3D (necesita WebGL2).</p>}
  {estado.tipo === 'error' && <div className="calle-mensaje" role="alert"><p>No se pudo cargar Malasaña. {estado.mensaje}</p><button className="calle-boton" type="button" onClick={() => setIntento(i => i + 1)}>Reintentar</button></div>}
  {/* La nota (pasajera, y a veces de que algo no se pudo guardar) pasa por delante del aviso fijo, que vuelve al irse. */}
  {REVISION && estado.tipo === 'lista' && escena.current && datosHuecos.current && modo === 'aire' && <RevisionHuecos escena={escena.current} modo={modo} datos={datosHuecos.current} antes={REVISION === 'antes'} hueco={HUECO} rescates={rescates} />}
  {(nota || aviso) && !(pintandoAhora && (alerta || testigo) && !sinChorro) && <p className="calle-aviso" role="status">{nota ?? aviso}</p>}
  {estado.tipo === 'lista' && (modo === 'calle' && fase === 'apuntar'
   ? <p className="calle-pista calle-pista-apuntar" role="status">{!apuntado ? `Por aquí no ${tam === 'p' ? 'hay dónde pegar: ' : 'cabe en este tamaño: prueba otro o '}acércate a una pared, una farola, una señal o una estatua.`
    : apuntado.blanco.tipo === 'objeto' ? `Tu pegatina quedará así · ${TACTIL ? 'toca otro sitio' : 'mueve el ratón'} para cambiarla`
    : apuntado.flecha === null ? `Tu póster quedará así · ${TACTIL ? 'toca otra pared' : 'mueve el ratón'} para cambiarlo de sitio`
     : <><span className="calle-flecha" aria-hidden="true" style={{ transform: `rotate(${apuntado.flecha}rad)` }}>↑</span> Acércate a la pared marcada: {apuntado.metros} m</>}</p>
   : fase === 'crear'
    ? !(comunes ?? graffiti).piezas.some(p => p.id === pintando.current?.id) && !alerta && !testigo && !nota && !aviso && <p className="calle-pista calle-pista-crear">{x?.chorro ? (TACTIL ? 'Arrastra; en el borde, sube o baja' : 'Arrastra por la pared para pintar · W A S D, mover la vista') : TACTIL ? 'Arrastra por la pared para pintar' : 'Arrastra por la pared para pintar · la rueda cambia la boquilla'}</p>
   : pista[modo] && !labor && <p className="calle-pista">{PISTA[modo]}</p>)}
  {enCalle && fase === 'crear' && <Crear numeros={!TACTIL} color={color} grosor={grosor} alColor={setColor} alBoquilla={setGrosor} alSalir={TACTIL ? dejar : undefined} hoja={enPared} chorro={x?.chorro ? Math.round(queda(llevas) / 1000) : null} />}
  {TACTIL && enCalle && x?.chorro && <Mandos alMover={(a, b) => controles.current?.joystick(a, b)} alMirar={() => {}} alSaltar={() => {}} salto={null} sigilo={null} crear={null} />}
  {enCalle && <div ref={barra} className="calle-stamina" style={{ visibility: fase === 'nada' ? undefined : 'hidden' }} aria-hidden="true"><span>Stamina</span><svg viewBox="0 0 24 24"><circle cx="15.5" cy="4" r="2.5" />{[5, 2.2].map(g => <path key={g} d="M13.5 8 9.5 13l4 3-1 5M9.5 13l-2 4H3M13.5 8 9 7.5 6.5 10.5M13.5 8l2.5 3.5h4" fill="none" stroke={g === 5 ? undefined : '#ffd23f'} strokeWidth={g} />)}</svg><i /></div>}
  {enCalle && (loLlevas(llevas) || llevas.valvulas + llevas.botes > 0) && <Llevado llevas={llevas} latas={latas} visible={fase === 'nada'} />}
  {enCalle && labor && <div ref={barraLabor} className="calle-pista calle-labor" role="status">{labor.que === 'montar' ? 'Montando la válvula' : 'Cargando el bote'}{sinMovimiento() ? `: ${labor.falta} s` : <i aria-hidden="true" />}</div>}
  {enCalle && escena.current && <Velocimetro escena={escena.current} visible={fase === 'nada'} />}
  {enCalle && escena.current && <MinimapaCalle escena={escena.current} visible={fase === 'nada'} duenas={compartida?.vista.calles} alAbrir={abrirMapa} />}
  {enCalle && escena.current && fase === 'mapa' && <MapaAmpliado escena={escena.current} enPausa={AJUSTES.mapa.paraElTiempo && !red} duenas={compartida?.vista.calles} alCerrar={cerrarMapa} viaje={viaje ? { desde: viaje, alElegir: viajar } : undefined} />}
  {enCalle && rueda && <Rueda puesto={gesto} marcada={marcada} alMarcar={setMarcada} alElegir={elegirGesto} alCerrar={cerrarRueda} teclas={!TACTIL} />}
  {enCalle && <Ojo ref={ojo} />}
  {enCalle && alerta && <AvisoPatrulla alerta={alerta} />}
  {enCalle && !alerta && testigo && !sinChorro && <AvisoTestigo testigo={testigo} />}
  {salida && <CartelSalida key={salida.n} tipo={salida.tipo} titulo={salida.titulo} aviso={salida.aviso} lineas={salida.lineas} fuera={salida.fuera} />}
  {pillado > 0 && <div key={pillado} className="calle-fundido" aria-hidden="true" />}
  {mandos && <Mandos alMover={(x, y) => controles.current?.joystick(x, y)} alMirar={(dx, dy) => controles.current?.arrastrar(dx, dy)} alSaltar={() => controles.current?.saltar()} salto={salto} sigilo={fase === 'nada' && bici !== 'montado' && !colgando ? { si: agachado, al: agacharse } : null}
   crear={fase === 'nada' ? { alGraffiti: empezarACrear, hayGraffiti: sePuede, alSticker: quererPegar, haySticker: aMano && !alerta && !colgando } : null} />}
  <Tarjeta paso={tarjeta} tactil={TACTIL} n={deVer.findIndex(p => p.id === en?.id) + 1} de={deVer.length} alSeguir={seguirTutorial} alAnterior={en && atras(en, !!red) ? () => irA(atras(en, !!red)) : undefined} alSaltar={en?.basico ? undefined : saltarlo} alCerrar={() => irA(null)}
   {...(en?.basico ? { previo: 'Para jugar online, antes haz estos pasos en local.', si: 'Vale' } : {})} />
  {pasoDe && !en.leyendo && despejado && !testigo && (fase === 'nada' ? !labor : fase === 'crear' && !nota && !aviso) && <Linea paso={pasoDe} tactil={TACTIL} pintando={fase === 'crear'} alLeer={fase === 'nada' ? leerlo : undefined} {...(en.basico ? { alDejar: () => irA(null) } : { alSaltar: saltarlo })} />}
  {ficha && !otra && <Expediente hacer={prepararFicha} fundido={ficha.fundido} alCerrar={cerrarFicha} />}
  {otra && <OtraPestana alJugar={() => { aJugar.current = true; jugarAqui(); }} />}
  {fase === 'aviso' && <AvisoPrevio alEntender={entendido} alCancelar={() => setFase('nada')} />}
  {(fase === 'paint' || fase === 'cambiar') && <Paint cambiar={fase === 'cambiar'} alUsar={usarFirma} alCancelar={() => setFase(fase === 'cambiar' ? 'apuntar' : 'nada')} />}
  {zona && <footer className="calle-creditos">Datos: {zona.fuentes.map((f, i) => <React.Fragment key={f.url}>{i ? ' · ' : ''}<a href={f.url} target="_blank" rel="noreferrer">{nombreCorto(f.nombre)}</a> ({f.licencia})</React.Fragment>)}</footer>}
 </div>;
}

/** Lo que hay en la mochila, sobre los espacios que tiene, y los metros de chorro del extintor que se lleva. Sin nada del extintor no sale. */
function Llevado({ llevas, latas, visible }: { llevas: Llevas; latas: number; visible: boolean }) {
 const { caben } = AJUSTES.latas, cosas = espacios(0, llevas), a = loLlevas(llevas) ? llevas.aparato : null, metros = a?.montado ? Math.round(a.metros) : null;
 return <div className="calle-llevas" role="img" aria-label={`Mochila: ${latas} latas, ${llevas.valvulas} válvulas y ${llevas.botes} botes; ${latas + cosas} de ${caben} espacios.${metros === null ? '' : ` Extintor: ${metros} m.`}`} style={{ visibility: visible ? undefined : 'hidden' }}>
  {Array.from({ length: caben }, (_, i) => <i key={i} className={i < latas ? 'calle-llevas-lata' : i < latas + cosas ? 'calle-llevas-cosa' : undefined} />)}
  {metros !== null && <b>{metros} m</b>}
 </div>;
}

/** Con ?medir=1: fotogramas por segundo mientras hay movimiento y dibujos del último fotograma. */
function medidor(poner: (s: string) => void) {
 const tiempos: number[] = [];
 let ultimoAviso = 0;
 return (_ms: number, dibujos: number) => {
  const ahora = performance.now();
  if (tiempos.length && ahora - tiempos[tiempos.length - 1] > 250) tiempos.length = 0; // quieto: no cuenta
  tiempos.push(ahora);
  if (tiempos.length > 30) tiempos.shift();
  if (ahora - ultimoAviso < 250) return;
  ultimoAviso = ahora;
  const fps = tiempos.length > 1 ? Math.round(((tiempos.length - 1) * 1000) / (ahora - tiempos[0])) : null;
  poner(`${fps === null ? '—' : fps} fps · ${dibujos} dibujos`);
 };
}
