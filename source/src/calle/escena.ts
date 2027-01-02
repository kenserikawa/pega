// La escena 3D en el navegador: renderer, luces, cámara aérea o a pie de calle y dibujo bajo demanda.
import * as THREE from 'three';
import { sinMovimiento } from './movimiento.ts';
import type { Edificio, Punto, Zona } from '../../datos/lib/tipos.ts';
import type { Pegatina, Poster } from './guardado.ts';
import { BORDILLO } from '../../datos/lib/plano.ts';
import { Brazo, type Vec3 } from './brazo.ts';
import { type Aire, type Barrio, desdeDonde, encuadreInicial, limitarCentro, reencuadrar, ZOOM_INICIAL, zoomMinimo } from './aire.ts';
import { contornoMaqueta, Maqueta } from './maqueta.ts';
import { rumboDeFrente, entreMedias, acercar, alcance, type Alcance, CABECEO, cabeceoColgado, camaraDetras, radioCamara, CERCA, conSitioDetras, type Encuadre, encuadrePara, encuadreCaida, miradaCaida, TURNOS, encuadreObjeto, encuadrePared, encuadreSuelo, encuadreColgado, hombroAlero, hombroEscalera, hombroPared, ladoLibre, mezclarEncuadre, mirarDesdeDetras, ojoDetras, opacidad, rumboDeHuida, rumboDespejado } from './camara.ts';
import { type Atlas, crearAtlas, disenoCara } from './caras.ts';
import { AJUSTES } from './ajustes.ts';
import { alCogerte, alPintarPared, alTerminarLimpio, alVerte, type Calor, calorNuevo, efectos, pasoCalor } from './calor.ts';
import { abrirOjo, loQueSabe } from './ojo.ts';
import { BANDAS } from './bandasMalasana.ts';
import { PRIVADO, RECINTOS, VALLAS } from './recintosMalasana.ts';
import { RONDAS } from './rondas.ts';
import { avance, pasoTrepar, type Trepada, vallaDelante } from './trepar.ts';
import { type SucesoVigilante, Vigilante } from './vigilante.ts';
import { choque, type EnMarcha, gravedad, PATRULLA, FURGONETA, TURISMO } from './atropello.ts';
import { Carteles, dibujarAtlas } from './carteles.ts';
import { Coche } from './coche.ts';
import { ESQUINAS, LADEO, ojos as ojosEn, type Cuatro, type VistaHoja } from './bloc.ts';
import { Bloc, type Impreso } from './libreta.ts';
import { avanzarOjos, avanzarSentada, DE_PIE, HOJA_EN_MANO, puedeLevantarse, quieta, rumboSentado, type Sentada } from './sentarse.ts';
import { alLado, type Bici, biciCerca, Bicis, CLASES, esPatinete, medidasDe, PATA, PATINETES, TIRADA } from './bici.ts';
import { BICIS } from './bicisMalasana.ts';
import { avanzarMontar, bajada, type EnMontar, FUERA, type Montar, subida } from './montar.ts';
import { PATINETES_MALASANA } from './patinetesMalasana.ts';
import { Moto } from './moto.ts';
import { Balanceo, cuestaEn, ESTILO_BICI, pasoRodar, RODADAS } from './rodar.ts';
import { type EstadoPatrulla, pasosReaparicion, Patrulla, type Suceso, type Vigilada } from './patrulla.ts';
import { medidas, type Trazo } from './graffiti.ts';
import type { Textos } from './idioma.ts';
import { crearMarco } from './marco.ts';
import { enMundo, SEPARACION, type Sitio, type Tramo, tramoDe, tramos } from './pared.ts';
import { aPieDeCalle, aZona, deZona, obraDe, Piezas } from './piezas.ts';
import { crearRed, type Red, rutaHasta } from './red.ts';
import { Visor } from './visible.ts';
import { distanciaPintar, type Puesto, puestoParaObjeto, puestoParaPegar, puestoParaPintar, rejaDelante, pasoLateral } from './zonas.ts';
import { aLaPared, apuntando, huecoDetras, llevarVista, type Modo, modoPara, moverVista, type PuestoChorro, puestoDelChorro, type Vista } from './lejos.ts';
import { Boquilla } from './boquilla.ts';
import { puntoDe, type Rayo, type SitioObjeto } from './superficies.ts';
import { corteDe, despejar, ponerCorte } from './despeje.ts';
import { Contornos, type Materiales, crearMateriales, encenderLuces, PIEL, SOL } from './estilo.ts';
import { cojear, conPeso, type Jugador, crearJugador, ESPRINTAR, GRAVEDAD, type Orden, parado, pasoJugador, QUIETO } from './fisica.ts';
import { Stamina } from './stamina.ts';
import { type Grafico, type TrozoObjetos, type TrozoTrazos, crearGrafico, distanciaACaja, masCercanoPendiente, montarObjetos, pasosCiudad, prepararTrazos } from './grafico.ts';
import { estadoLuces, proximoCambio } from './luces.ts';
import { BocasMetro, dibujarRotulosMetro, huecoDe } from './bocas.ts';
import { aleroBajo, alrededor, enTejado, alturaPiso, alturaSuelo, apartar, type Mundo, crearMundo, cruzaValla, hondoEn, libre, moverCuerpo, ponerObstaculos, puntosDeAcera, recintoEn, salidaDe, sitioDePie, sobreCalzada, sobreLaCalle } from './mundo.ts';
import { conDetalle, distanciaATrozo, FACHADAS_AIRE, Marcas, OBJETOS_AIRE, type Umbral, type Variante } from './marcas.ts';
import { TIEMPOS, TIEMPOS_PEGATINA } from './pegado.ts';
import { enLaManoI, type Foto, Muneco } from './muneco.ts';
import { Animador, mezclarPoses, poseBici, poseColgado, poseDibujo, posePintarColgado, poseEncogido, poseLabor, poseLata, poseLevantarse, posePatinete, poseSubida, poseSubir, type Pose as PoseMuneco, poseReposo, poseTrepar } from './poses.ts';
import { Lata } from './lata.ts';
import { enMochila, Mochila } from './mochila.ts';
import { Puesto } from './atuendo.ts';
import { alLlegar, DibujoLatas, LatasCalle, type LataSuelta } from './latasCalle.ts';
import { Fijas, sitiosExtintor, sitiosValvula, type Puesto as SitioCosa } from './cosasCalle.ts';
import { alDetenerte, avance as avanceLabor, avanzarLabor, cabe, coger, cogerAparato, colgar, dejar, equipar, gastar, hacer, huecoParaLatas, type Labor, labor, type Llevas, loLlevas, NADA, paso as pasoCargado, puedeCogerOtro, recoger } from './extintor.ts';
import { formaBote, formaExtintor, formaValvula, MANETA } from './extintorForma.ts';
import { avanceVisto, ManosExtintor, rumboLabor, SalidaLabor } from './manosExtintor.ts';
import { DibujoPizza, Pizza } from './pizza.ts';
import { kmh } from './velocimetro.ts';
import { type Efectos, lejosRadio, lejosRotor, lejosSirena } from './efectos.ts';
import { golpeDe, pasoDe, type Sonido } from './sonido.ts';
import { type Agente, seVe } from './persecucion.ts';
import { figurasDe } from './figuras.ts';
import { Peaton } from './peaton.ts';
import { Ajenos, type Mirada } from './ajenos.ts';
import { Ayuda, blancoAjeno, valeLata } from './ayuda.ts';
import { Cebo, quienMeVe } from './cebo.ts';
import { Relevo } from './relevo.ts';
import { type Foto as FotoPolicia, fotoPolicia } from './red/fotoPolicia.ts';
import { PoliciaAjena } from './policiaAjena.ts';
import type { Visto } from './red/reproductor.ts';
import type { Muestra } from '../comun/recorrido.ts';
import { type Emote, escribirMira, parejasDe, SENALA, sigueEmote, YO } from './emotes.ts';
import { Gestual } from './gestual.ts';
import type { DeMi } from './red/directo.ts';
import { soltarSignos } from './signos.ts';
import { Estacion as Estacion3D } from './estacion.ts';
import { aLaCalle, crearNoviciado, enPlanta, entraEn, esDelMetro, haciaFuera, hondo, type Noviciado, RONDA_METRO, saleDe } from './noviciado.ts';
import { Portero } from './portero.ts';
import { Cabo, Cornisas, DibujoHelicoptero, Escaleras, LineaBorde, MarcasNivel } from './dibujoVertical.ts';
import { type Revisado, Revision } from './revision.ts';
import { type Claraboya, claraboyasDe, type Hueco, type Mano, pasoRed, type Red, redNueva } from './huecos.ts';
import { altoNivel, desatascar, ponerManos, type Escalera, pasosDesatascar, type Sitio, sitioConSalida, alturaBorde, anclajeAMano, bordeCerca, type Colgado, altoDeColgado, cuerpoColgado, dondeGuardar, ladoMarcas, marcasNivel, dondeLoCogen, dondeSeguir, engancharse, enTramo, ordenCuerda, paradoEnNivel, pasoColgado, soltar, teclaCuerda, bordeDelante, caidaMortalEnCurso, calentarSalidas, dondeCaerEnAlto, dondeLlamar, enLoAlto, enPlenaCaida, type Escalada, escaleraAMano, pasoBorde, pasoSubida, ponerAleros, PIE_ESCALERA, ponerEscaleras, porCaida, posturaSubida, type Subida } from './vertical.ts';
import type { Partida, Situacion } from './partida.ts';
import { DibujoTrenes } from './tren.ts';
import { aSalvo, bajadasDe, caidaEnVia, centroDe, morroDe, rumboDe, type Tren, Trenes, vistaDelAnden } from './trenes.ts';
import { BOCAS, type Estacion, ESTACIONES, estacionCerca, llegadaA, type NoViaja, obstaculosBocas, porQueNo } from './metro.ts';
import type { SitioMonumento, AMedias, EnMapa } from './minimapa.ts';
import { Policia, UNIFORME_GUARDIA, UNIFORME_VIGILANTE } from './policia.ts';
import { crearMuestras, soltarMuestras } from './muestras.ts';
import { sitiosCarteles } from './rotulos.ts';
import { Proyecciones } from './proyeccion.ts';
import { dibujarRotulos, RotulosSedes } from './rotulosSedes.ts';
import { Probador, retratar } from './retrato.ts';
import { type Puerta, puertaDe, rellenarLatas, SEDES, sortearSede, type TipoSede } from './sedes.ts';
import { Escupitajos } from './escupitajo.ts';
import { Frases } from './frases.ts';
import { Nombres } from './nombres.ts';
import type { Dicho, Obra, Opinion } from './opiniones.ts';
import { type Cuerpo, toparse } from './toparse.ts';
import { Bichos } from './bichos.ts';
import { crearBalcon, PIES } from './balcon.ts';
import { DibujoCarros } from './carros.ts';
import { balconDelVecino, DelBalcon } from './vecino.ts';
import type { ObraTuya } from './tuyas.ts';
import { Gatos } from './gatos.ts';
import { blancoDe, type SucesoGente, type Transeunte, Transeuntes } from './transeuntes.ts';
import { atlasDeLienzo } from './atlas.ts';
import { Pegatinas } from './pegatinas.ts';
import { Posteres, hojaDeLienzo } from './posteres.ts';
import { FUENTES } from './fuentes.ts';
import { MONUMENTOS, Monumentos, obstaculosMonumentos, pisaMonumento } from './monumentos.ts';
import { ESCULTURAS, MUROS } from './soportes.ts';
import type { Objeto } from './superficies.ts';
import { Vida } from './vida.ts';
import { BLANCO, MESA, PAPEL, PINTURA_AIRE, SOMBRA as COLOR_SOMBRA, TINTA } from './paleta.ts';
import { Cielo, Farolas } from './noche.ts';
import { ponerPavimento } from './pavimento.ts';
import { pasosCarriles, Trafico } from './trafico.ts';
import { type Alrededor, ejes, type EnElSuelo, Trapo } from './trapo.ts';
import { CAPA_TRAZOS, crearCristales, crearTrazos, trazosDesdeElAire } from './trazos.ts';
import { Escaparates, REFLEJO } from './reflejos.ts';
import { Flota, siluetaDe } from './turismo.ts';

/** A dónde te llevan y cuántas latas has perdido. `fuera`: ya se está en la puerta, así que no hay salto que tapar. */
export type Salida = { tipo: TipoSede; latas: number; fuera?: boolean; causa: Causa; contada?: boolean };
/** Quién te ha sacado de la calle: solo la policía, con los vigilantes y los guardias, cuenta como detención. */
export type Causa = 'policia' | 'coche';
/** Lo que pasa en un atropello: te tira, ya estás en pie (y cojo), o has muerto y vas a reaparecer. */
export type SucesoAtropello = 'cae' | 'cojo' | 'muerto';
/** Tirado por un coche: `t`, segundos en esta fase. Tras parar, `foto` y `de` son cómo y dónde quedó el cuerpo, y `a`, dónde se pone en pie. */
type Atropello = { id: number; trapo: Trapo; muere: boolean; t: number; kmh: number; levanta: { foto: Foto; de: Punto; a: Punto } | null; acabado: boolean; vista: Vista };
/** La cámara de la caída: hacia dónde va, cómo la dejó (si ya no está así, la ha movido el jugador y manda él) y cuándo vuelve a pensarlo. */
type Vista = { meta: { rumbo: number; cabeceo: number }; puesta: { rumbo: number; cabeceo: number }; antes: [number, number, number] | null; va: [number, number, number]; falta: number; turno: number; suya: boolean };
const SUELO_S = 0.5, LEVANTAR_S = 2.1;      // s de quedarse en el suelo y de ponerse en pie
const CAIDA = { minimo: 1, maximo: 4.5, muerto: 2.4, muertoMaximo: 3.5 }; // s
const ARRASTRE = 0.35;                     // s
const MIRAR = { cada: 0.1, antes: 0.35, gira: 0.22 }; // s: cada cuánto se busca sitio a la cámara de la caída, cuánto se adelanta al cuerpo y lo que tarda en girar
const AL_VACIO = -3;                        // en vez del coche: se ha caído de un tejado
const ARRIMARSE_S = 0.4;                   // s de donde se está a la escalera
const INMUNE_S = 1.5;                       // recién levantado, otro golpe solo lo aparta
/** `y`: la altura de los pies, si no es la calle. */
export type Pose = { p: Punto; rumbo: number; y?: number };
/** Lo del extintor que hay por la calle: `extintores`, null hasta que se sabe dónde van. */
type Cosas = { valvulas: Fijas; botes: LatasCalle; extintores: Fijas | null; dibujoValvulas: DibujoLatas; dibujoBotes: DibujoLatas; dibujoExtintores: DibujoLatas };
/** Lo que se puede hacer con el extintor, en una palabra: para avisar solo al cambiar. */
const claveExtintor = (x: { dejar: boolean; labora: string | null }) => `${x.dejar}${x.labora}`, SIN_EXTINTOR = claveExtintor({ dejar: false, labora: null });
const DE_VALVULA = -1e6, DE_BOTE = -2e6, DE_EXTINTOR = -3e6, EL_TUYO = -4e6, DE_GATO = -5e6, VECINO = -6e6, CARRO = -1e5; // sus números para el visor
/** Una cosa de la calle, de pie en su sitio. */
const dePie = (m: Mundo, { p, rumbo }: SitioCosa, id: number): LataSuelta => ({ id, p, y: alturaSuelo(m, p), rumbo, cae: false, tumbada: false, suelta: true, v: [0, 0], vy: 0, botes: 0, giro: 0 });
/** Lo que se puede hacer con la tecla de trepar, además de con una reja. */
export type QueTrepa = 'sube' | 'baja' | 'trepa' | 'cuelga' | 'suelta' | 'iza' | 'cuerda';
export type Modo = 'aire' | 'calle';

const FOV = 65;
const PEGAR_MS = TIEMPOS.cola + TIEMPOS.papel + TIEMPOS.alisado;
const POLICIA = -1, MOTO = -20, VIGILANTE = -50; // los números de quien no es de la gente, para chocar: POLICIA − k y VIGILANTE − k
const LANZA_S = 0.33;         // s que tarda el brazo en bajar después
const TOMA_IMPULSO = 0.12;   // s que el brazo va hacia atrás antes de soltar la lata que se tira
const META = new THREE.Vector3(), PUNO = new THREE.Vector3(), SALE = new THREE.Vector3(); // del tubo del extintor, en cada fotograma
const TRANSLUCIDO = 0.1;    // lo que se ve del muñeco mientras pinta, por delante de la pared
const LISTO = 0.6;           // m del centro de la zona a la mano mientras no se pinta
const VISTA_OBJETOS = 150;
const VIGILANTE_LEJOS = 160;  // m a los que su ronda se queda parada
const OIR = 9;               // m a los que se lee lo que dice alguien que no sale en pantalla
const CALLE = { near: CERCA, far: 600, nieblaCerca: 150, nieblaLejos: 450 };
/** m en planta hasta la escalera: más cerca, desde abajo aún se ve algo de la calle por el hueco. */
const CALLE_A_LA_VISTA = 17;
const METRO = -1, GUARDIA = -80, PORTERO = -90;  // el recinto del guardia de dentro, y los números de los guardias para chocar y para el visor
const VUELVE_S = 12, SE_LO_DICE = 1.5;           // s hasta que el guardia está de nuevo en su ronda, y los que mira el portero antes de avisar
/** Quién te sigue o te coge, además de la policía. */
export type QuienVigila = 'vigilante' | 'guardia' | 'portero';
const AIRE = { near: 5, far: 6000, niebla: 1e5 };
/** Para girar la cámara de pintar hacia el centro de la zona sin crear objetos en cada fotograma. */
const ARRIBA = new THREE.Vector3(0, 1, 0), GIRO_PINTAR = new THREE.Quaternion(), MATRIZ_PINTAR = new THREE.Matrix4(), DESDE_PINTAR = new THREE.Vector3(), HACIA_PINTAR = new THREE.Vector3();
/** Al bajar, entre estas alturas (m) la mesa azul de la maqueta se vuelve el cielo de papel de la calle. */
const MAQUETA = { desde: 40, hasta: 100 };
/** De la altura de la cámara a su distancia a lo mirado (la inclinación de la vista aérea, en aire.ts). */
const DESDE_ALTO = desdeDonde(0, 1)[1];
/** Lo que se va a enseñar desde el aire se deja hecho este trecho (m) antes de que haga falta. */
const PREVISTO = 80;
const SOMBRA = { lado: 60, mapa: 2048, redondeo: 10 };
/** Trabajo por tarea (ms): al montar la ciudad y en segundo plano, para que la pantalla no se congele. */
const MONTAJE_MS = 40, FONDO_MS = 12, ESPERA_FONDO_MS = 100;
/** A pie de calle se dejan hechos los trazos hasta esta distancia, un poco más allá de lo que se ve. */
const TRAZOS_PREVIOS = VISTA_OBJETOS + 100;
const ceder = () => new Promise<void>(r => setTimeout(r, 0));
/** Mide f con la User Timing API («estrato:<nombre>»), para verlo en las herramientas de rendimiento y en medir.mjs. */
function medido<T>(nombre: string, f: () => T): T {
 const t = performance.now();
 try { return f(); } finally { try { performance.measure(`estrato:${nombre}`, { start: t }); } catch { /* navegador sin opciones en measure */ } }
}

const suave = (t: number) => t * t * (3 - 2 * t);
/** Un valor que se acerca a otro sin tirones: a los `s` segundos ha hecho casi dos tercios. */
const hacia = (x: number, meta: number, s: number, dt: number) => { const y = x + (meta - x) * (1 - Math.exp(-dt / s)); return Math.abs(meta - y) < 1e-3 ? meta : y; };
/** Lo que tarda en taparse la pantalla (s); ya tapada, se cambia de sitio. A la comisaría y al hospital, más despacio (los tiempos de `calle-salida-fondo`, en style.css, van con este). */
export const FUNDIDO_S = 0.45, FUNDIDO_SEDE_S = 1.35;
/** Avanza una búsqueda unos milisegundos por fotograma; al acabar, su resultado. */
function aRatos<T>(g: Generator<void, T>): { valor: T } | null {
 const t0 = performance.now();
 do { const r = g.next(); if (r.done) return { valor: r.value }; } while (performance.now() - t0 < 4);
 return null;
}
/** Figuras hechas de antemano, para que la primera gente que aparezca no haya que hacerla andando: en casi ninguna calle hay más a la vez. */
const FIGURAS_PREVIAS = 6;
const LADO_S = 0.15;           // lo que tarda la cámara en cambiar de lado

export class Escena {
 readonly renderer: THREE.WebGLRenderer;
 readonly escena = new THREE.Scene();
 readonly camara = new THREE.PerspectiveCamera(FOV, 1, AIRE.near, AIRE.far);
 readonly grafico: Grafico;
 readonly materiales: Materiales;
 /** Los pósters pegados: se ven a 150 m o menos, a pie de calle o de lo que se mira desde el aire acercado. */
 readonly posteres: Posteres;
 private losPosteres: THREE.Group;
 private loPintado: THREE.Group;
 /** Las pegatinas de señales, farolas y semáforos: solo se ven a pie de calle; hasta 40 m, siempre (alguna, hasta 60). */
 readonly pegatinas: Pegatinas;
 /** Los graffitis: se ven como los pósters, y también mientras se pintan. */
 readonly piezas: Piezas;
 /** La patrulla en cada fotograma, con lo que acaba de pasar. Solo hay patrulla desde la primera vez que se pinta. */
 alPatrulla: ((e: EstadoPatrulla, s: Suceso[]) => void) | null = null;
 /** Entre cuántos segundos llega la primera (las pruebas la adelantan). */
 primeraPatrulla: [number, number] = AJUSTES.primera;
 modo: Modo = 'aire';
 /** A pie de calle: dónde está el jugador, y hacia dónde mira la cámara (rumbo, y cabeceo arriba o abajo). */
 calleActual = { p: [0, 0] as Punto, rumbo: 0, cabeceo: 0 };
 /** Vista aérea: giro alrededor de `centro` (rad), zoom relativo a la vista inicial y punto del suelo que se mira. */
 aireActual: Aire = { giro: 0, zoom: 1, centro: [0, 0] };
 /** El corte de la maqueta: fuera de él, desde el aire no hay nada. */
 readonly contorno: Punto[];
 private maqueta: Maqueta;
 /** Farolas, señales y semáforos desde lejos; se hacen tras el primer fotograma. `variante`, para probar la otra. */
 private marcas: Marcas | null = null;
 variante: Variante | undefined = undefined;
 /** Los trozos que se enseñan con detalle desde el aire. */
 private conDetalle = new Set<TrozoObjetos | TrozoTrazos>();
 /** Alrededor de dónde se están enseñando los graffitis y los pósters; null, en ninguna parte. */
 private pegadoEn: Punto | null = null;
 /** El día y la noche: los colores de ahora. */
 private cielo: Cielo;
 private farolas: Farolas | null = null;
 private deNoche = false;
 /** Se llama una vez, al acabar el fotograma que viene. */
 private trasDibujar: (() => void) | null = null;
 private mesa = new THREE.Color(MESA);
 /** La vista inicial de esta pantalla: si nadie la ha tocado, al girar el móvil se vuelve a encuadrar. */
 private inicial: Aire | null = null;
 private encuadreAereo: ReturnType<typeof encuadreInicial> = { giro: 0, centro: [0, 0], distancia: 1 };
 /** El giro de la vista aérea ha cambiado (para la brújula). */
 alGirar: ((giro: number) => void) | null = null;
 /** El centro y el contorno del barrio: la vista aérea nunca mira fuera de él. */
 barrio: Barrio;
 /** La última posición a pie de calle (al subir se guarda para volver a ella). */
 ultimaCalle: Pose | null = null;
 alCambiarModo: ((m: Modo) => void) | null = null;
 /** Al empezar y al acabar un vuelo entre la calle y la maqueta. */
 alVolar: ((si: boolean) => void) | null = null;
 private volaba = false;
 private avisarVuelo() { const si = this.volando; if (si !== this.volaba) { this.volaba = si; this.alVolar?.(si); } }
 alDibujar: ((ms: number, dibujos: number) => void) | null = null;
 /** En cada fotograma a pie de calle, lo que sale en el minimapa. */
 alMapa: ((x: EnMapa) => void) | null = null;
 /** El jugador: solo cuenta a pie de calle. Lo mueve avanzarCalle. */
 jugador: Jugador = { p: [0, 0], y: 0, v: [0, 0], vy: 0, rumbo: 0, estado: 'suelo', t: 0, bufer: 0 };
 /** Lo que hay que hacer cada fotograma mientras algo se mueve en la calle (lo ponen los controles). Devuelve si hace falta otro. */
 alPaso: ((dt: number) => boolean) | null = null;

 private contornos: Contornos;
 private ambiente: THREE.AmbientLight;
 private sol: THREE.DirectionalLight;
 private niebla = new THREE.Fog(PAPEL, AIRE.niebla, AIRE.niebla * 2);
 private raf = 0;
 private animacion: ((ahora: number) => boolean) | null = null;
 private temporizador: ReturnType<typeof setTimeout> | undefined;
 private observador: ResizeObserver;
 private atlas: Atlas;
 private mundoHecho: Mundo | null = null;
 private montada = false;
 private distanciaPrevia = 0;
 private dibujada = false;
 private destruida = false;
 /** Dónde se va a estar a pie de calle (destino del vuelo o la posición actual): lo de alrededor se prepara antes. */
 private foco: Punto | null = null;
 private fondo: ReturnType<typeof setTimeout> | undefined;
 /** Calentar la calle: compilar sus programas (en paralelo si se puede) y estrenarlos con ensayos de 1 × 1 píxel. */
 private calentado: 'no' | 'compilando' | 'sombra' | 'color' | 'normales' | 'hecho' = 'no';
 /** Bajada pedida que espera a que esté listo lo que se verá al llegar (así el vuelo y el aterrizaje no se atascan). */
 private bajada: { pose: Pose; ms: number } | null = null;
 private muneco: Muneco | null = null;
 private creandoMuneco: Generator<void, Muneco> | null = null;
 /** Los nombres de las calles en las fachadas; se buscan sus sitios a ratos, en segundo plano. */
 private carteles: Carteles | null = null;
 private rotulosSedes: RotulosSedes | null = null;
 bocas: BocasMetro | null = null;
 /** La estación que se anda por dentro, y si el jugador está en ella: desde el primer peldaño, el mundo que pisa es el suyo. */
 private noviciado: Noviciado | null = null;
 private estacion: Estacion3D | null = null;
 private abajo = false;
 private bocetos: Proyecciones;
 private proyectada: string | null = null;
 private sedes: { p: Punto; tipo: TipoSede }[] = [];
 /** Árboles y mobiliario: llegan en un fichero aparte, después de enseñar el barrio. */
 private vida: Vida;
 /** Las estatuas, el arco y la fuente: se esculpen al acercarse, con el cuerpo del muñeco. */
 readonly monumentos: Monumentos;
 /** Dónde se señalan en el mapa. */
 readonly sitiosMonumentos: SitioMonumento[];
 /** En lo que se pega sin ser pared: lo de la calle y las esculturas. */
 private readonly deLaCalle: readonly Objeto[];
 /** Los objetos en que se pega, donde está el jugador: abajo no hay. */
 get pegables(): readonly Objeto[] { return this.abajo ? [] : this.deLaCalle; }
 /** Lo que es pared para pintar y pegar: las casas y las bases de los monumentos. */
 private readonly paredes: Edificio[];
 private haciendoCarteles: Generator<void, Carteles> | null = null;
 private animador = new Animador();
 /** Pintando: la cámara y el muñeco van a su puesto (`t` de 0 a 1) y, al salir, la cámara vuelve detrás (`entra` a false). */
 /** Adónde se ha mandado la mano. */
 private mano: Vec3 | null = null;
 /** La línea del borde de un tejado; se hace la primera vez que hace falta. */
 private borde: LineaBorde | null = null;
 /** `vista`: con el extintor, adónde mira la cámara de su pieza, que a veces no cabe entera, y `meta`, adónde va; `base`, el puesto con el que se empezó; `modo`, si se ve de lejos o por sus ojos, y `mira`, hacia dónde miraba el muñeco. */
 private creacion: { sitio: Sitio; puesto: Puesto; de: Punto; t: number; s: number; entra: boolean; vista?: Vista; meta?: Vista; base?: PuestoChorro; modo?: Modo; mira?: number } | null = null;
 private marco: THREE.Mesh | null = null;
 private pincel: THREE.Mesh | null = null;
 /** La lata con la que pinta, que sale de la mochila, y el color y la boquilla elegidos. */
 private lata: Lata | null = null;
 /** Lo que lleva puesto quien ha pagado (comun/aspecto.ts), y dónde se dibuja. */
 private aspecto = '';
 private puesto: Puesto | null = null;
 /** Lo que hay dentro de la mochila. */
 private mochila: Mochila | null = null;
 private pinta = { color: '#ff5e57', grosor: AJUSTES.boquillas[1].grosor };
 private pisadas = 0;
 /** Algo suena: un paso (`fuerza` según lo deprisa que va; cómo, según las latas que lleva) o un gesto con la lata. `n`, cuál de la serie. */
 alSonido: ((s: Sonido, fuerza: number, n: number) => void) | null = null;
 /** Los golpes, las voces y la sirena: aquí se cuenta lo que pasa y él decide qué suena. */
 fx: Efectos | null = null;
 /** El spray: en cada fotograma a pie de calle, el grosor (mm) de la boquilla con la que se está pintando, o 0. */
 alSpray: ((grosor: number) => void) | null = null;
 /** Las latas que quedan para tirar en esta persecución, la que va por el aire y lo que falta para poder tirar otra. */
 latas = AJUSTES.latas.lleva;
 alLatas: ((quedan: number) => void) | null = null;
 /** Las latas que hay por la calle para coger, y las que se le han caído. */
 private latasCalle: LatasCalle | null = null;
 private dibujoLatas: DibujoLatas | null = null;
 /** Los gatos de la calle, y el dibujo de los gatos y de los perros de la gente. */
 private gatos: Gatos | null = null;
 private bichos: Bichos | null = null;
 /** El vecino del balcón: quién es, su figura, su balcón y el reloj de sus gestos. null, no hay; sin definir, falta buscarlo. */
 private delBalcon: { v: DelBalcon; figura: Peaton; obra: THREE.Mesh; t: number; chilla: number } | null | undefined;
 /** Hay o no alguien delante con quien hablar. */
 alCharla: ((hay: boolean) => void) | null = null;
 private conAlguien = { hay: false, mira: 0 };
 /** El vecino te ha chillado, o ha llamado. */
 alVecino: ((que: 'grita' | 'llama') => void) | null = null;
 /** El carrito de bebé y el carro del barrendero. */
 private carros: DibujoCarros | null = null;
 /** Ids de tus piezas: las terminadas que puede fotografiar un turista, las que puede borrar el barrendero y las famosas. En la calle compartida, ninguna. */
 deTuyas: { fotos: readonly string[]; borrables: readonly string[]; famosas: readonly string[] } = { fotos: [], borrables: [], famosas: [] };
 /** Un turista le ha hecho una foto a la pieza; el barrendero va a por ella o ha terminado de borrarla. */
 alFoto: ((pieza: string) => void) | null = null;
 alBarrendero: ((que: 'va' | 'borra', pieza: string) => void) | null = null;
 private sobra = false;
 /** Ha cogido una lata de la calle: cuántas lleva ya, y si no cabía y se ha caído una. */
 alCogerLata: ((latas: number, cae: boolean) => void) | null = null;
 /** Se le ha salido una por ir hasta arriba: cuántas le quedan. */
 alPerderLata: ((latas: number) => void) | null = null;
 /** El extintor de pintura y lo suyo: lo que se lleva y lo que se le está haciendo. Es de la sesión: ni se guarda ni lo ven los demás. */
 llevas: Llevas = NADA;
 private labor: Labor | null = null;
 alLlevas: ((l: Llevas, labor: Labor | null) => void) | null = null;
 /** Ha pasado por encima de una de sus cosas; `cupo`: si se la ha llevado. */
 alCogerCosa: ((que: 'valvula' | 'bote' | 'extintor', cupo: boolean) => void) | null = null;
 /** Quiere montar en bici o en patinete con el extintor a cuestas. */
 alNoRodar: (() => void) | null = null;
 /** Lo que se puede hacer ahora mismo con el extintor: dejarlo, y empezar o cancelar lo que toque montarle o cargarle. */
 alExtintor: ((x: { dejar: boolean; labora: 'empezar' | 'cancelar' | null }) => void) | null = null;
 private extintorDicho = '';
 private cosas: Cosas | null = null;
 private aCuestas: THREE.Mesh | null = null;
 /** Lo que tiene en las manos al montarlo o cargarlo, y cómo se ha puesto de perfil: lo hecho que se ve, el rumbo de la cámara al empezar y el lado. */
 private manos: ManosExtintor | null = null;
 /** El tubo con el que pinta; se hace la primera vez. */
 private boquilla: Boquilla | null = null;
 private perfil: { k: number; camara: number; lado: 1 | -1; pose?: PoseMuneco } = { k: 0, camara: 0, lado: 1 };
 /** Volviendo de la postura en la que canceló. */
 private salida: SalidaLabor | null = null;
 /** Ya se ha alejado del que dejó en el suelo, y está sobre un bote que no le cabe. */
 private lejosDelSuyo = false;
 private noCabeBote = false;
 /** La lata tirada ha llegado: si le ha dado a un policía o no. */
 alLatazo: ((da: boolean) => void) | null = null;
 /** Le has dado a alguien (a un policía, solo con la bici; con la lata, alLatazo): cómo queda, con qué, y si se le olvida que iba a contar lo que vio. */
 alGolpe: ((que: 'confuso' | 'caido', con: 'lata' | 'cuerpo' | 'bici', olvida: boolean, policia: boolean) => void) | null = null;
 /** A quién se le puede tirar una lata, fuera de una persecución: alguien que te ha visto, uno cualquiera o nadie. */
 alBlanco: ((b: 'testigo' | 'gente' | 'ajeno' | null) => void) | null = null;
 private aQuien: { dicho: 'testigo' | 'gente' | 'ajeno' | null; mira: number; queda: number } = { dicho: null, mira: 0, queda: 0 };
 /** `poli`: el policía al que va, o `id`: la persona. */
 private tiro: { t: number; s: number; poli: number | null; id: number | null; ajeno: { quien: number; poli: number } | null; de: THREE.Vector3 | null; a: THREE.Vector3 } | null = null;
 private entreTiros = 0;
 private proyectil: Lata | null = null;
 /** Con qué boquilla se está pintando ahora mismo (0, con ninguna): lo dicen los controles. */
 rocia: (() => number) | null = null;
 /** Pegando un póster: el muñeco va a su puesto (`t` de 0 a 1) y entonces empieza la animación, que sigue con la mano. */
 private pegado: { sitio: Sitio; pies: Punto; de: Punto; t: number; s: number } | null = null;
 /** Lo mismo con una pegatina, ya guardada pero sin dibujar hasta que la mano llega a `punto`; `ms`, desde que está en su puesto. */
 private pegada: { punto: Vec3; pies: Punto; de: Punto; t: number; s: number; ms: number } | null = null;
 private red: Red | null = null;
 private patrulla: Patrulla | null = null;
 private coche: Coche | null = null;
 private policias: Policia[] = [];
 private motos: Moto[] = [];
 /** Cada cuánto viene la patrulla en moto, en vez de lo que diga el calor (para las pruebas). */
 conMotos: number | null = null;
 /** Lo que se ha calentado contigo la patrulla: lo suben y lo bajan sus sucesos y el tiempo de juego. */
 calor: Calor = calorNuevo();
 /** Ha cambiado de nivel. */
 alCalor: ((c: Calor) => void) | null = null;
 /** Los metros de la zona vigilada con la que se cargó: si se vuelve por una comisaría, no dentro. */
 radioAlCargar = 0;
 /** Las bicis y los patinetes del barrio, el que se lleva (`baja`: está frenando para bajarse), lo montado que se le ve (de 0 a 1) y el momento de subirse o bajarse. */
 private bicis: Bici[] = [];
 private dibujoBicis: Bicis | null = null;
 private bici: { cual: number; pedal: number; aprieta: number; balanceo: Balanceo; baja: boolean } | null = null;
 private sentado = 0;
 private poseEnBici = poseBici(0, 0);
 private paso: Montar | null = null;
 private montando: EnMontar | null = null;
 private montado: Montar | null = null;
 private bicidicha = '';
 /** Hay una bici o un patinete a mano, o se va en ella. */
 alBici: ((x: 'cerca' | 'montado' | null, patinete: boolean) => void) | null = null;
 /** Lo que marca el velocímetro (km/h), o null si no se va en una de BiciMAD ni en patinete; avisa al cambiar. */
 velocidad: number | null = null;
 alVelocidad: ((kmh: number | null) => void) | null = null;
 /** La pizza que suelta la de reparto cuando te atropellan. */
 private pizza: Pizza | null = null;
 private dibujoPizza: DibujoPizza | null = null;
 /** La gente de alrededor, con su figura por número. */
 private transeuntes: Transeuntes | null = null;
 /** Dónde están ahora los demás jugadores; null sin calle compartida. */
 losDemas: (() => readonly Visto[]) | null = null;
 private ajenos: Ajenos | null = null;
 private policiaAjena: PoliciaAjena | null = null;
 private ayuda = new Ayuda();
 /** Los demás jugadores tal como se ven en este fotograma. */
 private vistos: readonly Visto[] = [];
 /** Las latas que otros le tiran a tu policía, de camino. */
 private regaladas: { t: number; s: number; poli: number; de: THREE.Vector3; a: THREE.Vector3; lata: Lata }[] = [];
 private latasLibres: Lata[] = [];
 /** Le has tirado una lata al policía `poli` de los que persiguen a `quien`. */
 alTirarA: ((quien: number, poli: number) => void) | null = null;
 /** Cuánto por detrás se ve a uno (ms). */
 retrasoDe: ((quien: number) => number) | null = null;
 /** Se ve que persiguen a alguien, o te acaban de ayudar. */
 alAyuda: ((que: 'persiguen' | 'te-ayudan' | 'se-va' | 'te-han-visto') => void) | null = null;
 /** Te ve pintar el policía `poli` de los que persiguen a `quien`: se le pide. */
 alPedirPoli: ((quien: number, poli: number) => void) | null = null;
 private cebo = new Cebo();
 private relevo = new Relevo();
 /** De quién era el policía que te persigue: a su coche vuelve. */
 private deQuien: number | null = null;
 private peatones = new Map<number, Peaton>();
 /** Figuras de gente que ya se ha ido, para la próxima que venga: hacer una cuesta varios milisegundos, y nunca hay más de unas pocas. */
 private libres: Peaton[] = [];
 private muestras: THREE.Group | null = null;
 private visor = new Visor();
 private secreta: number | null = null;
 /** Las fachadas con escaparates, para los reflejos: se preparan el primer fotograma a pie de calle. */
 private escaparates: Escaparates | null = null;
 /** Segundos que aún se te nota lo que acabas de hacer, y dónde fue. */
 private delito = 0;
 private lugarDelito: Punto = [0, 0];
 /** La altura a la que estabas. */
 private yDelito: number | undefined = undefined;
 /** Lo último que has pintado: a eso se acerca quien te ha visto. */
 private obra: Obra | null = null;
 private frases = new Frases();
 private nombres = new Nombres();
 private escupitajos = new Escupitajos();
 /** Quién te puede ver o te ha visto, y lo que acaba de pasar con la gente. */
 alTestigo: ((t: Transeunte | null, s: SucesoGente[]) => void) | null = null;
 /** Para probar: lo que decide quien te ve, de 0 a 1, en vez del azar. */
 suerteTestigo: number | null = null;
 /** Para probar: lo que opina todo el mundo, y se para todo el que pasa junto a una pintada. */
 opinionFija: Opinion | null = null;
 /** Te han cogido: de 0 (de pie) a 1 (en el suelo, encogido), y cómo se encoge con cada porrazo. */
 private caida = 0;
 private golpe = 0;
 /** `g`: busca dónde, si aún no se sabe. `llega`: se llega en metro, sin que haya pasado nada malo. */
 private reaparicion: { g?: Generator<void, Punto>; t: number; p: Punto | null; puerta?: Puerta | null; llega?: Pose; sede?: boolean } | null = null;
 /** Te han quitado las latas: no se rellenan solas. */
 private castigado = false;
 /** Fotogramas que faltan para decir que ya se está en la puerta. */
 private saliendo = 0;
 /** Te han cogido o te han matado: a dónde vas y cuántas latas has perdido. Aún no te has movido. */
 alPerder: ((s: Salida) => void) | null = null;
 /** Ya estás en la puerta, y se ha dibujado. */
 alSalir: (() => void) | null = null;
 /** La estación de la boca que se tiene a mano; null si no hay ninguna. */
 alMetro: ((e: Estacion | null) => void) | null = null;
 private bocaDicha: Estacion | null = null;
 /** Para probar: siempre a una de estas. */
 sedeDePrueba: TipoSede | null = null;
 private brazo = new Brazo();
 /** El gesto de la rueda que lleva puesto el muñeco. */
 private gestual = new Gestual();
 /** Con quién choca la mano cada cual, uno mismo incluido (emotes.ts). */
 private socios: ReadonlyMap<number, number> = new Map();
 /** Empieza un choque de manos: el apodo del otro, si se sabe. */
 alChoque: ((apodo: string | null) => void) | null = null;
 /** Sin tráfico, si es false (para probar). */
 conTrafico = true;
 /** Con la firma a medio dibujar no hay atropellos: los coches esperan. */
 enPausa = false;
 /** Con el tiempo parado (el mapa ampliado), desde cuándo; y los ms que lleva parado en total. */
 private congeladaEn: number | null = null;
 private parado = 0;
 /** `mata`, en «cae»: de esa no se levanta. */
 alAtropello: ((s: SucesoAtropello, kmh: number, mata?: boolean) => void) | null = null;
 /** Se ha caído de `metros` y se levanta cojo. */
 alMalaCaida: ((metros: number) => void) | null = null;
 private trafico: Trafico | null = null;
 /** Los coches del tráfico, todos en unas pocas mallas: se hace la primera vez que pasa alguno. */
 private flota: Flota | null = null;
 /** Dónde estaba cada coche en el fotograma anterior (−1, la patrulla). */
 private estaban = new Map<number, { p: Punto; rumbo: number }>();
 private atropello: Atropello | null = null;
 private cojera = 0;
 private stamina = new Stamina();
 private moviendose = false;
 /** Las vallas y los recintos dibujados a mano: solo los hay en Malasaña. */
 private readonly vallas: typeof VALLAS;
 private trepada: Trepada | null = null;
 /** Subiendo o bajando por una escalera de incendios; `desde`: dónde estaba al empezar. */
 private subida: Subida & { desde: Punto; y: number } | null = null;
 /** Trepando de un tejado a otro algo más alto. */
 private escalada: Escalada | null = null;
 /** Descolgándose por una fachada. `aparte`: lo que se ha apartado de la cuerda para pintar, y lo que ha subido o bajado con la cuesta. */
 private cuerda: Colgado & { aparte: [number, number, number] } | null = null;
 /** Cuánto lleva la cámara puesta la distancia del que cuelga. */
 private cuelga = 0;
 /** Lo que ha bajado la vista por estar colgado: lo demás es de quien lleva la cámara. */
 private inclina = 0;
 /** Los metros de la acera a sus pies; tras soltarse, los de entonces: la cámara vuelve desde ahí. */
 private altoColgado = 0;
 private cabo: Cabo | null = null;
 private rayas: MarcasNivel | null = null;
 private escaleras: Escaleras | null = null;
 /** La última por la que ha subido, mientras siga en alto: es la que corta el helicóptero. */
 private subio: Escalera | null = null;
 private helicoptero: DibujoHelicoptero | null = null;
 /** Cuándo se movió por última vez el helicóptero que se va, en la vista aérea. */
 private alejando: number | null = null;
 private cornisas: Cornisas | null = null;
 private salidas: Generator<void> | null = null;
 private salidasListas = false;
 private agachado = false;
 /** Sentado a dibujar en el cuaderno: cuánto lo está, hacia dónde se vuelve al sentarse y lo que tiene en las rodillas. */
 private dibuja: Sentada = DE_PIE;
 private vuelta: { de: number; a: number } | null = null;
 private pose: PoseMuneco = poseReposo(0); // la de la última vez que se movió: de ella sale al sentarse
 private libreta: Bloc | null = null;
 /** Sentado, cuánto se mira ya por sus ojos: de 0 (la cámara, detrás) a 1 (la hoja, delante). */
 private ojos = 0;
 private vistaHoja = '';
 /** Dónde queda la hoja en la pantalla cuando se puede dibujar en ella; null, mientras se mueve algo. */
 alHoja: ((v: VistaHoja | null) => void) | null = null;
 private juntoAValla = false;
 private juntoAEscalera: QueTrepa | null = null;
 /** A dónde ataría la cuerda. */
 private anclaje: { tramo: Tramo; s: number } | null = null;
 private vigilantes: { v: Vigilante; figura: Policia }[] = [];
 /** Lo que se abre el ojo de sigilo, de 0 a 1; null si no hace falta. */
 alOjo: ((valor: number | null) => void) | null = null;
 /** Lo que acaba de pasar con un vigilante; `viene`: si ha salido la patrulla a su llamada. */
 alSigilo: ((s: SucesoVigilante[], viene: boolean, quien: QuienVigila) => void) | null = null;
 /** Hay una reja a mano que se puede trepar, o ya no. */
 alValla: ((cerca: boolean) => void) | null = null;
 /** Hay una escalera de incendios a mano, para subir o para bajar, un borde que trepar o del que colgarse, o ya no. Colgado, lo que hace la tecla: `suelta`, `iza` (al tejado) o `cuerda` (nada). */
 alEscalera: ((que: QueTrepa | null) => void) | null = null;
 /** Se va a dejar de pintar, se quiera o no: lo que se esté pintando hay que guardarlo ya. */
 alDejarDePintar: (() => void) | null = null;
 /** Se ha dejado de pintar con el extintor, sea como sea, con lo pintado ya guardado. */
 alSoltarChorro: (() => void) | null = null;
 alAgacharse: ((agachado: boolean) => void) | null = null;
 /** Al cambiar la stamina (de 0 a 1), o al echar a andar o pararse. */
 alStamina: ((valor: number, moviendose: boolean) => void) | null = null;
 /** Segundos que lleva un coche en marcha empujándolo: si no se aparta, acaba en el suelo. */
 private arrastre = 0;
 private carriles: ReturnType<typeof pasosCarriles> | null = null;
 private inmune = 0;
 private despierta = false;     // hay que llamar a alPaso en el próximo fotograma
 private ultimoPaso = 0;
 // La cámara de detrás: a qué distancia y a qué lado va ahora.
 private distancia = Infinity;
 private lado = 0;
 /** Lo que se aparta de la fachada en un alero; null fuera de ellos. */
 private hombro: Punto | null = null;
 /** La cámara se está girando sola hacia algo (mirarA); en cuanto se mira a mano, se deja. */
 private giro: { de: { rumbo: number; cabeceo: number }; a: { rumbo: number; cabeceo: number }; t: number; s: number } | null = null;
 private transicion: { de: Encuadre; a: Encuadre | null; t: number; s: number } | null = null;

 /** Las claraboyas de los patios tapados de la zona (huecos.ts). */
 private readonly claraboyas: Claraboya[];
 /** `huecos`: los patios sin salida de la zona, que ya viene con ellos tapados. `escalerasMano`: sus escaleras de mano entre tejados. */
 constructor(private lienzo: HTMLCanvasElement, readonly zona: Zona, huecos: readonly Hueco[] = [], private readonly escalerasMano: readonly Mano[] = []) {
  this.claraboyas = claraboyasDe(huecos);
  this.vallas = zona.id === 'malasana' ? VALLAS : [];
  if (zona.id === 'malasana') this.bicis = [...BICIS.map(([x, z, rumbo], k): Bici => ({ p: [x, z], rumbo, clase: CLASES[k % CLASES.length] })), ...PATINETES_MALASANA.map(([x, z, rumbo], k): Bici => ({ p: [x, z], rumbo, clase: PATINETES[k % PATINETES.length] }))];
  this.contorno = contornoMaqueta(zona);
  this.barrio = { centro: [0, 0], limite: zona.limite };
  this.encuadrarBarrio(1); // aproximado: ajustarTamano lo hace con la forma de la pantalla
  this.aireActual.centro = [...this.barrio.centro];
  this.renderer = new THREE.WebGLRenderer({ canvas: lienzo, antialias: false, powerPreference: 'high-performance' });
  this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  this.renderer.outputColorSpace = THREE.SRGBColorSpace;
  this.renderer.toneMapping = THREE.NoToneMapping;
  // Comprobar cada sombreador obliga a esperar a la tarjeta la primera vez que se usa; si uno falla, el navegador lo avisa igual.
  this.renderer.debug.checkShaderErrors = false;
  this.renderer.shadowMap.enabled = true;
  this.renderer.shadowMap.type = THREE.PCFShadowMap;
  this.renderer.shadowMap.autoUpdate = false;
  this.renderer.info.autoReset = false; // los contornos hacen tres pasadas por fotograma: se cuentan juntas

  this.escena.background = new THREE.Color(PAPEL);
  this.escena.fog = this.niebla;
  this.ambiente = new THREE.AmbientLight(COLOR_SOMBRA, Math.PI);
  this.sol = new THREE.DirectionalLight('#ffffff', 0.55 * Math.PI);
  this.sol.shadow.mapSize.set(SOMBRA.mapa, SOMBRA.mapa);
  this.sol.shadow.bias = -0.0003;
  this.sol.shadow.normalBias = 0.025;
  const sc = this.sol.shadow.camera;
  sc.left = sc.bottom = -SOMBRA.lado; sc.right = sc.top = SOMBRA.lado; sc.near = 1; sc.far = 300;
  this.escena.add(this.ambiente, this.sol, this.sol.target);
  // Ya desde el aire: sin colocar, el sol cae en vertical, las paredes quedan justo entre los dos tonos y parpadean.
  this.colocarSol(...this.aireActual.centro);

  const disenos = zona.pegables.flatMap(p => (p.tipo === 'senal' ? p.placas.map(q => disenoCara(q.codigo, q.descripcion)) : []));
  this.atlas = crearAtlas(disenos);
  this.materiales = crearMateriales(this.atlas);
  this.grafico = crearGrafico(zona);
  this.maqueta = new Maqueta(this.contorno, this.grafico.terreno, this.materiales);
  this.escena.add(this.grafico.raiz, this.maqueta.raiz);
  const monumentos = zona.id === 'malasana' ? [...MONUMENTOS, ...FUENTES] : [], ocupado = [...obstaculosMonumentos(monumentos), ...(monumentos.length ? obstaculosBocas() : [])];
  this.sitiosMonumentos = monumentos.filter(m => !m.deOtro).map(m => ({ p: m.p, fuente: !!m.fuente }));
  this.deLaCalle = [...zona.pegables, ...(monumentos.length ? ESCULTURAS : [])];
  if (zona.id === 'malasana') this.noviciado = crearNoviciado(this.grafico.terreno);
  this.paredes = [...zona.edificios, ...(monumentos.length ? MUROS : []), ...(this.noviciado?.paredes ?? [])];
  this.monumentos = new Monumentos(monumentos, this.grafico.terreno);
  this.escena.add(this.monumentos.raiz);
  if (zona.id === 'malasana') this.escena.add((this.bocas = new BocasMetro(ESTACIONES, this.grafico.terreno, dibujarRotulosMetro(ESTACIONES))).raiz);
  this.vida = new Vida(this.grafico, { avisar: () => this.programarFondo(), vale: p => !pisaMonumento(ocupado, p) });
  this.escena.add(this.vida.raiz, ...this.vida.pruebas);
  const raizPosteres = new THREE.Group();
  raizPosteres.name = 'posteres';
  this.losPosteres = raizPosteres;
  this.escena.add(raizPosteres);
  this.posteres = new Posteres(raizPosteres, this.paredes, TINTA, hojaDeLienzo, atlasDeLienzo, () => this.pedirDibujo(), this.grafico.terreno);
  const raizPegatinas = new THREE.Group();
  raizPegatinas.name = 'pegatinas';
  this.escena.add(raizPegatinas);
  this.pegatinas = new Pegatinas(raizPegatinas, this.deLaCalle, TINTA, atlasDeLienzo, () => this.pedirDibujo(), this.grafico.terreno, id => this.monumentos.cuerpo(id));
  const raizPiezas = new THREE.Group();
  raizPiezas.name = 'graffitis';
  this.loPintado = raizPiezas;
  this.escena.add(raizPiezas, this.escupitajos.raiz);
  this.piezas = new Piezas(raizPiezas, this.paredes, () => this.pedirDibujo(), undefined, this.grafico.terreno);
  this.bocetos = new Proyecciones(raizPiezas, id => this.piezas.ordenDe(id));
  this.contornos = new Contornos(TINTA);
  this.cielo = new Cielo(this.materiales, { ambiente: this.ambiente, sol: this.sol, niebla: this.niebla, tinta: this.contornos.tinta });

  // Tras perder el contexto (móvil en segundo plano, GPU reiniciada) Three lo recupera solo, pero hay que volver a dibujar.
  lienzo.addEventListener('webglcontextrestored', this.alRestaurar);
  this.observador = new ResizeObserver(() => this.ajustarTamano());
  this.observador.observe(lienzo);
  this.ajustarTamano();
  this.programarLuces();
  this.aerea();
 }

 // ---------- montaje ----------

 /**
  * Monta la ciudad que se ve desde el aire en tareas cortas (la pantalla no se congela) y dibuja la vista aérea.
  * Los objetos, los trazos, el mundo y los programas de la calle se preparan después, en segundo plano.
  */
 async montar(): Promise<void> {
  const ciudad = pasosCiudad(this.grafico, this.zona, this.materiales, this.vallas, this.vallas.length ? PRIVADO : null, this.bocas ? BOCAS.map(huecoDe) : [], this.vallas.length ? BANDAS : [], this.claraboyas);
  const hacer = () => {
   const n = this.noviciado!, { anden, via } = n.y;
   this.escena.add((this.estacion = new Estacion3D(n)).raiz);
   this.trenes = new Trenes();
   n.mundo.ocupa = n.guardia.ocupa = this.trenes.ocupa;
   n.guardia.peligro = p => this.enMetro && this.trenes!.viene(p, AJUSTES.sigilo.trepar + 1);
   this.estacion.raiz.add((this.dibujoTrenes = new DibujoTrenes(this.trenes, anden, via)).grupo);
   this.dibujoTrenes.grupo.visible = false;
  };
  const bocas = this.bocas, pasos = (function* () { yield* ciudad; if (bocas) { yield* bocas.pasos(); hacer(); } })();
  const t = performance.now();
  for (let hecho = false; !hecho;) {
   await ceder();
   if (this.destruida) return;
   const t0 = performance.now();
   while (!(hecho = !!pasos.next().done) && performance.now() - t0 < MONTAJE_MS);
  }
  try { performance.measure('estrato:montar', { start: t }); } catch { /* sin opciones en measure */ }
  this.montada = true;
  this.ajustarProfundidad();
  this.pedirDibujo(); // el segundo plano empieza tras el primer fotograma: antes, que se vea la ciudad
 }

 /** El mundo de choques y aceras: se crea la primera vez que hace falta (o antes, en segundo plano). */
 mundo(): Mundo {
  return this.mundoHecho ??= medido('mundo', () => {
   const m = crearMundo(this.zona, this.vallas, this.vallas.length ? RECINTOS : [], this.vallas.length ? MUROS : []);
   if (this.zona.id === 'malasana') ponerObstaculos(m, [...obstaculosMonumentos([...MONUMENTOS, ...FUENTES]), ...obstaculosBocas()]);
   if (this.zona.id === 'malasana') {
    const { escaleras, aleros } = AJUSTES.vertical, suyos = this.zona.edificios.filter(e => [...escaleras, ...aleros].some(x => x.edificio === e.id)).flatMap(e => tramos(e, m.terreno));
    ponerEscaleras(m, suyos); ponerAleros(m, suyos); ponerManos(m, this.escalerasMano, this.zona.edificios);
   }
   return m;
  });
 }

 /** El mundo que pisa el jugador: la calle o, en el metro, la estación. Todo lo demás vive siempre en la calle (`mundo`). */
 aqui(): Mundo { return this.abajo && this.noviciado ? this.noviciado.mundo : this.mundo(); }

 /** Donde se pinta y se pega ahora: lo que pisa o, abajo, los muros de la estación, sin que la cámara estorbe a los trenes. */
 paraPintar(): Mundo { return this.abajo && this.noviciado ? this.noviciado.pintar : this.mundo(); }
 /** Donde vive la gente que se ve: la de la calle hasta que se está abajo del todo. */
 private conGente(): Mundo { return this.enMetro ? this.noviciado!.mundo : this.mundo(); }

 /** En el metro, desde el primer peldaño. */
 get bajoTierra(): boolean { return this.abajo; }
 /** Ya sin la calle a la vista: ahí arriba todo se para. */
 get enLoHondo(): boolean { return this.abajo && hondo(this.noviciado!, this.jugador.p); }

 /** Pasa de la calle a la estación al pisar el primer peldaño, y al revés: ahí los dos suelos coinciden. `antes`: de dónde venía. */
 private cambiarDeSuelo(antes: Punto, dt: number) {
  const n = this.noviciado, j = this.jugador;
  if (!n || this.bici || this.paso || this.atropello || this.caida > 0 || this.reaparicion || this.creacion || this.pegando) return;
  const no: NoViaja | null = this.patrulla?.alerta ? 'alerta' : this.vigilantes.some(x => x.v.teSigue) ? 'vigilante' : null, avisa = () => { if (!this.avisado) this.alMetroCerrado?.(no!); this.avisado = true; };
  if (!this.abajo) {
   // Con la policía detrás, la escalera está tan cerrada como para los demás.
   if (entraEn(j.p) && !this.enAlto) { if (no) avisa(); else { this.abajo = true; this.patrulla?.sinHelicoptero(); this.helicoptero?.poner(null, null, 0, false); } } else this.avisado = false;
  } else if (saleDe(j.p)) this.abajo = false;
  else if (no && !hondo(n, antes)) {
   // Ni vale esperar en la escalera a que se vayan: te echan a la acera.
   avisa();
   const p = haciaFuera(n.mundo, antes, dt), y = alturaSuelo(n.mundo, p);
   this.jugador = { ...j, p, y: Math.max(y, j.estado === 'suelo' ? y : j.y), v: [0, 0], cima: undefined };
  } else if (hondo(n, j.p) && !hondo(n, antes)) this.callarCalle();
 }
 /** Lo que había a la vista o avisando arriba no se queda puesto mientras la calle está parada. */
 private callarCalle() {
  this.frases.vaciar();
  this.escupitajos.vaciar();
  this.alTestigo?.(null, []);
  this.aQuien.dicho = null;
  this.alBlanco?.(null);
  this.alOjo?.(null);
 }
 private avisado = false;

 // ---------- la gente y los guardias del metro ----------

 /** Abajo del todo: la gente es la de la estación. */
 private enMetro = false;
 /** Quien te ve es un pasajero: avisa al guardia y no a la policía. */
 get entrePasajeros(): boolean { return this.enMetro; }
 /** La del otro suelo, parada hasta que se vuelva. */
 private otraGente: Transeuntes | null = null;
 private guardia: { v: Vigilante; figura: Policia } | null = null;
 private porteros: { v: Portero; figura: Policia }[] = [];
 /** Segundos que faltan para que quien estaba llamando arriba, al bajar tú, se lo diga al guardia; y dónde te metiste. */
 private chivatazo: { t: number; p: Punto } | null = null;
 /** Cuánto lleva algún portero viéndote pintar. */
 private portero = 0;
 /** Segundos desde que saliste del metro: el guardia vuelve a lo suyo sin que nadie lo vea. */
 private fueraDelMetro = 0;

 /** Al llegar abajo, o al volver a la escalera, cambia la gente que hay alrededor. */
 private cambiarDeGente() {
  const abajo = this.modo === 'calle' && this.enLoHondo;
  if (abajo === this.enMetro) return;
  const avisaba = this.transeuntes?.cortar() ?? false, { p } = this.jugador;
  this.chivatazo = abajo && avisaba ? { t: AJUSTES.gente.llamar / 2, p: [p[0], p[1]] } : null;
  [this.transeuntes, this.otraGente] = [this.otraGente, this.transeuntes];
  this.enMetro = abajo;
  for (const [id, q] of this.peatones) { q.grupo.visible = false; this.visor.olvidar(id); this.libres.push(q); }
  this.peatones.clear();
  this.callarCalle();
  this.obra = null;
  this.delito = 0;
  this.portero = 0;
  if (this.tiro) { this.tiro = null; if (this.proyectil) this.proyectil.grupo.visible = false; }
 }

 private nuevoGuardia(): Policia {
  const figura = new Policia(this.muneco!, UNIFORME_GUARDIA);
  figura.grupo.visible = false;
  this.escena.add(figura.grupo);
  return figura;
 }

 /** Un fotograma de los guardias: el de dentro hace la ronda, y los de las entradas suben si te persiguen. Devuelve si hace falta otro. */
 private avanzarGuardias(dt: number): boolean {
  const n = this.noviciado, j = this.jugador;
  if (!n || !this.muneco || !this.trenes || (!this.abajo && !this.guardia && aLaCalle(j.p) > AJUSTES.guardia.cerca)) return false;
  if (!this.guardia) this.guardia = { v: new Vigilante(n.guardia, RONDA_METRO, { recinto: METRO, ritmo: AJUSTES.guardia, salta: true }), figura: this.nuevoGuardia() };
  else if (this.porteros.length < n.bocas.length) this.porteros.push({ v: new Portero(n, this.mundo(), this.porteros.length), figura: this.nuevoGuardia() }); // de uno en uno, para no parar la imagen
  return [this.avanzarPorteros(dt), this.avanzarGuardia(dt)].some(x => x);
 }

 private avanzarGuardia(dt: number): boolean {
  const { v, figura } = this.guardia!, j = this.jugador, n = this.noviciado!, ausente = !!this.reaparicion;
  if (!this.abajo && !v.teSigue) {
   figura.grupo.visible = false;
   v.olvidar(dt);
   if ((this.fueraDelMetro += dt) > VUELVE_S && v.fase !== 'ronda') v.reponer();
   return v.vigilado > 0;
  }
  this.fueraDelMetro = 0;
  if (this.chivatazo && (this.chivatazo.t -= dt) <= 0) { v.acudir(this.chivatazo.p); this.alGuardia?.('avisado'); this.chivatazo = null; }
  // Un tren no lo atropella: se aparta al andén.
  if (this.trenes!.pilla(v.agente.p)) v.apartar(aSalvo(n, v.agente.p));
  const delinque = this.delito > 0 || (this.enVia || this.trepada ? 'poco' : false);
  const s = v.avanzar(dt, { p: j.p, v: j.v, recinto: this.abajo && !ausente ? METRO : null, agachado: this.agachado, caido: !!this.atropello, delinque });
  if (s.includes('atrapado')) this.tumbar(v.puestos);
  if (v.detenido !== null) this.encoger(v.detenido, [v.agente]);
  if (s.includes('echado')) this.cogidoPorGuardia();
  // Fuera no te sigue, pero avisa a la patrulla: va a la boca por la que has salido.
  const viene = s.includes('escapa') && !ausente && this.prepararPatrulla().llamar([j.p[0], j.p[1]], j.y);
  if (s.includes('escapa')) v.vigilado = AJUSTES.vigilante.vigilado;
  if (s.length && !ausente) { this.alSigilo?.(s, viene, 'guardia'); this.despistado(s); }
  figura.grupo.visible = this.abajo && this.visor.ve(n.mundo, GUARDIA, v.agente, dt);
  if (figura.grupo.visible) { figura.poner(v.agente, dt); figura.opacidad(this.opacidadEn(v.agente)); }
  if (this.enMetro) {
   const gente = loQueSabe(this.transeuntes?.gente ?? []);
   this.alOjo?.(this.caida || ausente || this.atropello ? null : abrirOjo({ colado: this.delito > 0, notas: [...gente.notas, v.nota], descubierto: v.teSigue || gente.descubierto }));
  }
  return true;
 }

 private avanzarPorteros(dt: number): boolean {
  const j = this.jugador, e = this.patrulla?.estado, ausente = !!this.reaparicion || !!this.atropello?.muere;
  const persiguen = !this.enMetro && !ausente && (e?.fase === 'persecucion' || this.vigilantes.some(x => x.v.fase === 'persigue'));
  let sigue = false, mira = false;
  this.porteros.forEach(({ v, figura }, k) => {
   if (this.enMetro ? v.quieto || !v.arriba : true) {
    const s = v.avanzar(dt, { p: j.p, y: this.altura, caido: !!this.atropello || this.caida > 0 }, persiguen && !this.abajo);
    if (s === 'atrapado') { this.patrulla?.abandonar(); this.dejarloLosVigilantes(k); this.tumbar(v.puestos); this.alSigilo?.(['atrapado'], false, 'portero'); }
    if (v.detenido !== null) this.encoger(v.detenido, [v.agente]);
    if (s === 'echado') { this.cogidoPorGuardia(); this.alSigilo?.(['echado'], false, 'portero'); }
   }
   sigue ||= !v.quieto;
   mira ||= this.enMetro && !v.arriba && this.delito > 0 && seVe(this.noviciado!.mundo, v.agente.p, j.p, AJUSTES.guardia.ve);
   const cerca = Math.hypot(v.agente.p[0] - j.p[0], v.agente.p[1] - j.p[1]) < AJUSTES.guardia.cerca;
   figura.grupo.visible = cerca && this.visor.ve(v.arriba ? this.mundo() : this.noviciado!.mundo, PORTERO - k, v.agente, dt);
   if (!figura.grupo.visible) return;
   figura.poner(v.agente, dt);
   figura.opacidad(this.opacidadEn(v.agente));
  });
  // No deja su puesto por una pintada: se lo dice al de dentro.
  const antes = this.portero;
  this.portero = mira ? antes + dt : Math.max(0, antes - dt / 2);
  if (antes < SE_LO_DICE && this.portero >= SE_LO_DICE && this.guardia && !this.guardia.v.teSigue && !this.guardia.v.avisado) { this.guardia.v.acudir(j.p); this.alGuardia?.('avisado'); }
  return sigue;
 }

 /** Lo mismo que si te coge la policía: a la comisaría o al hospital, y la zona vigilada un rato. */
 private cogidoPorGuardia() {
  const { p } = this.jugador;
  this.prepararPatrulla().retomar({ vigilada: { p: [p[0], p[1]], cuenta: AJUSTES.vigilada }, espera: null });
  this.alVigilada?.([p[0], p[1]], AJUSTES.vigilada);
  this.ponerCalor(alCogerte(this.calor));
  this.llevarASede([p[0], p[1]], p, 'policia');
 }
 /** Han avisado al guardia de dentro. */
 alGuardia: ((que: 'avisado') => void) | null = null;
 /** Alrededor de `p` queda vigilado. */
 alVigilada: ((p: Punto, cuenta: number) => void) | null = null;

 // ---------- los trenes ----------

 private trenes: Trenes | null = null;
 private dibujoTrenes: DibujoTrenes | null = null;
 /** Lo fuerte que se oyen los trenes, de 0 a 1; en cada fotograma, abajo. */
 alTren: ((fuerza: number) => void) | null = null;

 /** Abajo, en la vía: por debajo del andén. */
 get enVia(): boolean { return this.abajo && this.jugador.y < this.noviciado!.y.anden - 0.3; }

 /** Un fotograma de los trenes. Solo circulan contigo en la estación. */
 private avanzarTrenes(dt: number): boolean {
  const x = this.trenes, d = this.dibujoTrenes;
  if (!x || !d) return false;
  if (!this.abajo) { if (d.grupo.visible) { d.grupo.visible = false; this.alTren?.(0); } return false; }
  d.grupo.visible = true;
  const { p } = this.jugador, a = this.atropello, enVia = this.enVia;
  for (const { tren, que } of x.avanzar(dt, { p, enVia, caido: !!a || !!this.reaparicion || this.enPausa || this.caida > 0 })) {
   if (que === 'abre' && this.enMetro) this.transeuntes?.bajan(bajadasDe(tren), (tren.sentido * Math.PI) / 2, p);
   this.alSonido?.(que === 'abre' ? 'puertas' : 'pitido', 1 / (1 + (Math.hypot(centroDe(tren)[0] - p[0], Math.max(0, Math.abs(centroDe(tren)[1] - p[1]) - 28)) / 14) ** 2), 0);
  }
  d.poner();
  this.alTren?.(x.ruido(p));
  if (a && !a.levanta) a.trapo.avanzar(dt, { ...caidaEnVia(this.noviciado!), coches: x.lista.filter(t => t.fase !== 'fuera').map(t => morroDe(t, this.noviciado!.y.via)) });
  else if (!a && enVia && !this.reaparicion && !this.enPausa && !this.caida) {
   const t = x.pilla(p);
   // Aunque casi no se mueva, pesa: o te tira, o (parado o recién levantado) te quita de en medio.
   if (t && this.trepada) { if (t.v > 0.5) { this.trepada = null; const kmh = Math.max(t.v * 3.6, AJUSTES.atropello.empujon); this.atropellar(this.enMarcha(t), kmh, gravedad(kmh) === 'muerto'); } } else if (t && t.v > 0.5 && !this.inmune) { const kmh = Math.max(t.v * 3.6, AJUSTES.atropello.empujon); this.atropellar(this.enMarcha(t), kmh, gravedad(kmh) === 'muerto'); } else if (t) { const q = aSalvo(this.noviciado!, p); this.jugador = { ...this.jugador, p: q, y: alturaSuelo(this.aqui(), q) }; }
  }
  return true;
 }
 /** Atropellado por un tren, el cuerpo queda contra el morro y detrás no cabe la cámara: se le mira desde el andén, por delante. `k`: de 0, la cámara de siempre, a 1. */
 private desdeAnden: { k: number; ojo: THREE.Vector3; gira: THREE.Quaternion } | null = null;
 private mirarDesdeElAnden(dt: number) {
  const a = this.atropello;
  if (!this.abajo || (!a && !this.desdeAnden)) { this.desdeAnden = null; return; }
  const d = (this.desdeAnden ??= { k: 0, ojo: new THREE.Vector3(), gira: new THREE.Quaternion() }), c = this.camara;
  if (a) {
   const t = this.trenes!.lista.find(x => x.id === a.id) ?? this.trenes!.lista[0];
   const { ojo, mira } = vistaDelAnden(this.noviciado!, t, this.jugador.p, this.jugador.y);
   d.ojo.set(...ojo);
   d.gira.setFromRotationMatrix(new THREE.Matrix4().lookAt(d.ojo, new THREE.Vector3(...mira), c.up));
   this.muneco!.opacidad(1);
  }
  d.k = sinMovimiento() ? (a ? 1 : 0) : Math.max(0, Math.min(1, d.k + (a ? dt : -dt) / 0.45));
  if (!d.k && !a) { this.desdeAnden = null; return; }
  c.position.lerp(d.ojo, suave(d.k));
  c.quaternion.slerp(d.gira, suave(d.k));
  c.updateMatrixWorld();
 }
 private enMarcha(t: Tren): EnMarcha & { id: number } { return { id: t.id, p: centroDe(t), rumbo: rumboDe(t), velocidad: t.v }; }
 /** Quiere bajar al metro con la policía detrás. */
 alMetroCerrado: ((no: NoViaja) => void) | null = null;

 /** Lo que lleva puesto el muñeco propio; vacío, nada. */
 ponerAspecto(texto: string): void {
  this.aspecto = texto;
  if (this.puesto?.poner(texto)) this.pedirDibujo();
 }

 /** Un tramo de la creación del muñeco (unos milisegundos). */
 private crearMuneco() {
  this.creandoMuneco ??= Muneco.crear(this.materiales.muneco);
  const r = medido('muneco', () => this.creandoMuneco!.next());
  if (!r.done) return;
  this.creandoMuneco = null;
  this.muneco = r.value;
  // La mochila de las latas, con su propio material (se desvanece con él), y la lata, guardada.
  const f = figurasDe(this.muneco), mochila = new THREE.Mesh(f.complemento(1)!.geometria, Object.assign(f.cosas.clone(), { transparent: true }));
  mochila.name = 'mochila'; mochila.castShadow = true;
  this.muneco.llevar('pecho', mochila);
  this.lata = new Lata(f.cosas);
  this.lata.alSonar = (s, n) => this.alSonido?.(s, 1, n);
  this.escena.add(this.lata.grupo);
  void this.muneco.reflejo; // hecho ya: así su programa se compila al calentar la calle, con lo demás
  // Lo de dentro, después del reflejo: en los escaparates sale la mochila cerrada.
  this.mochila = new Mochila(mochila, this.muneco, f.cosas);
  this.libreta = new Bloc(Object.assign(f.cosas.clone(), { transparent: true }));
  const { p: [delante, alto], cuesta } = HOJA_EN_MANO;
  this.libreta.malla.position.set(delante, alto - poseDibujo().cadera + 0.055, 0); this.libreta.malla.rotation.z = cuesta;
  this.muneco.llevar('pelvis', this.libreta.malla);
  this.aCuestas = new THREE.Mesh(formaExtintor(false), Object.assign(f.cosas.clone(), { transparent: true }));
  this.aCuestas.name = 'extintor'; this.aCuestas.castShadow = true;
  this.muneco.llevar('pelvis', this.aCuestas);
  this.ponerACuestas();
  this.puesto = new Puesto(this.muneco, f, Object.assign(f.cosas.clone(), { transparent: true }), true);
  this.puesto.poner(this.aspecto);
  this.dibujoLatas = new DibujoLatas(f.cosas);
  this.escena.add(this.dibujoLatas.malla);
  this.escena.add((this.bichos = new Bichos()).malla);
  this.escena.add((this.carros = new DibujoCarros(f)).grupo);
  this.dibujoPizza = new DibujoPizza(f.cosas);
  this.escena.add(this.dibujoPizza.grupo);
  this.muneco.grupo.visible = false;
  this.escena.add(this.muneco.grupo);
 }

 /** Un tramo de la preparación de los carteles de calle: buscar sus sitios y, al final, dibujarlos. */
 private prepararCarteles() {
  const zona = this.zona, mundo = this.mundo();
  this.haciendoCarteles ??= (function* () {
   const lista = yield* sitiosCarteles(zona, mundo);
   return new Carteles(lista, yield* dibujarAtlas(lista));
  })();
  const r = medido('carteles', () => this.haciendoCarteles!.next());
  if (!r.done) return;
  this.haciendoCarteles = null;
  this.carteles = r.value;
  this.escena.add(this.carteles.malla);
  const puertas = SEDES.map(s => puertaDe(this.mundo(), s)).filter(x => x !== null);
  this.sedes = puertas.map(x => ({ p: x.sale, tipo: x.sede.tipo }));
  this.rotulosSedes = new RotulosSedes(puertas, dibujarRotulos(), this.zona.vados, this.grafico.terreno);
  this.escena.add(this.rotulosSedes.malla);
  if (this.modo === 'calle') { this.carteles.ver(this.calleActual.p); this.rotulosSedes.ver(this.calleActual.p); this.pedirDibujo(); }
 }

 private trazos(): TrozoTrazos[] {
  return this.grafico.trazos ?? medido('fachadas', () => prepararTrazos(this.grafico, this.zona));
 }

 private seVe(t: { caja: [Punto, Punto] }): boolean {
  return distanciaACaja(this.calleActual.p, t.caja) <= VISTA_OBJETOS;
 }

 private montarTrozo(t: TrozoObjetos) {
  const ver = this.modo === 'calle' && this.seVe(t);
  for (const x of medido('objetos', () => montarObjetos(this.grafico, t, this.materiales, this.atlas))) x.visible = ver;
 }

 private crearTrazosDe(t: TrozoTrazos) {
  t.objeto = medido('trazos', () => {
   const calle = crearTrazos(t.fachadas, this.materiales.trazos);
   return new THREE.Group().add(crearCristales(t.fachadas, this.materiales.cristal), calle, trazosDesdeElAire(calle, this.materiales.trazosAire));
  });
  this.verTrazos(t, this.modo === 'calle' && this.seVe(t));
  this.grafico.raiz.add(t.objeto);
 }

 private verTrazos(t: TrozoTrazos, ver: boolean) {
  if (!t.objeto) return;
  t.objeto.visible = ver;
  const [, calle, aire] = t.objeto.children;
  calle.visible = this.modo === 'calle';
  aire.visible = this.modo === 'aire';
 }

 /**
  * Lo que se enseña desde el aire: de cada trozo cercano, sus objetos y sus fachadas; del resto, las marcas. No monta nada:
  * lo que falta lo hace el segundo plano y mientras tanto sigue su marca. `k`, de 0 (a ras de calle) a 1 (la maqueta entera):
  * abajo se ve justo lo que se verá al aterrizar (o lo que se veía al despegar), para que no haya salto.
  */
 private verDesdeElAire(k: number) {
  if (!this.montada) return;
  const { x, y, z } = this.camara.position, g = this.grafico, cota = g.terreno.cota(...this.centro()), foco = this.foco;
  const hasta = (metros: number) => VISTA_OBJETOS + (metros - VISTA_OBJETOS) * k;
  const ver = (t: TrozoObjetos | TrozoTrazos, u: Umbral, listo: boolean) => {
   const desdeLaCalle = k < 1 && !!foco && distanciaACaja(foco, t.caja) <= VISTA_OBJETOS;
   const si = listo && (desdeLaCalle || (k > 0 && conDetalle(this.conDetalle.has(t), distanciaATrozo([x, y, z], t.caja, cota), { entra: hasta(u.entra), sale: hasta(u.sale) })));
   if (si) this.conDetalle.add(t); else this.conDetalle.delete(t);
   return si;
  };
  const cerca = g.objetos.map(o => {
   const si = ver(o, OBJETOS_AIRE, !!o.mallas);
   for (const m of o.mallas ?? []) m.visible = si;
   return si;
  });
  for (const t of g.trazos ?? []) this.verTrazos(t, ver(t, FACHADAS_AIRE, !!t.objeto));
  // Sin los contornos de la calle, un poste blanco sobre el suelo blanco no se ve: desde arriba van en tinta.
  this.materiales.blanco.color.lerpColors(this.cielo.blanco, this.cielo.tinta, k);
  this.marcas?.poner(cerca, (y - cota) / DESDE_ALTO, k, this.lienzo.clientHeight || 1, this.renderer.getPixelRatio());
  // Lo pintado y pegado, alrededor de lo que se mira (volando, de donde se baja o se sube).
  const mira = this.animacion && foco ? foco : this.centro();
  this.verPegado(conDetalle(!!this.pegadoEn, (y - cota) / DESDE_ALTO, OBJETOS_AIRE) ? mira : null);
  // Las pegatinas, solo al bajar o subir y ya cerca del suelo: así no aparecen de golpe al aterrizar.
  this.pegatinas.ver(k < 1 && foco ? foco : null);
  if (this.faltaEnElAire()) this.programarFondo();
 }

 /** Lo pintado que se ve: abajo, lo de la estación; en la escalera, también lo de la calle. */
 private nivel() { return { calle: !(this.modo === 'calle' && this.abajo && this.enMetro), metro: this.modo === 'calle' && this.abajo }; }

 /** Enseña los graffitis y los pósters de alrededor de p; null los oculta todos. */
 private verPegado(p: Punto | null) {
  if (!p && !this.pegadoEn) return;
  this.pegadoEn = p;
  this.posteres.ver(p);
  this.piezas.ver(p, this.nivel());
  this.bocetos.ver(this.modo === 'calle' ? p : null, this.proyectada, this.nivel());
 }

 /** El trozo más cercano a la cámara que se va a enseñar con detalle desde el aire y aún no está hecho. */
 private faltaEnElAire(): (() => void) | null {
  if (this.modo !== 'aire' || this.animacion) return null; // volando no: lo que se verá al llegar ya está hecho
  const { x, y, z } = this.camara.position, g = this.grafico, p: Punto = [x, z];
  const h = Math.max(0, y - g.terreno.cota(...this.centro())), radio = (u: Umbral) => Math.sqrt(Math.max(0, (u.entra + PREVISTO) ** 2 - h * h));
  if (h < OBJETOS_AIRE.entra + PREVISTO) { const o = masCercanoPendiente(g.objetos, p, t => !t.mallas, radio(OBJETOS_AIRE)); if (o) return () => this.montarTrozo(o); }
  if (h >= FACHADAS_AIRE.entra + PREVISTO) return null;
  if (!g.trazos) return () => { this.trazos(); };
  const t = masCercanoPendiente(g.trazos, p, t => !t.objeto, radio(FACHADAS_AIRE));
  return t && (() => this.crearTrazosDe(t));
 }

 private programarFondo() {
  if (this.fondo === undefined && this.dibujada && !this.destruida) this.fondo = setTimeout(this.trabajarFondo, 0);
 }

 private trabajarFondo = () => {
  this.fondo = undefined;
  const t0 = performance.now();
  let queda = true;
  do queda = this.unTrabajoDeFondo(); while (queda && performance.now() - t0 < FONDO_MS);
  this.intentarBajar();
  if (queda) this.programarFondo();
 };

 /** Hace un trabajo pendiente, del más al menos urgente. Devuelve false si no queda ninguno. */
 private unTrabajoDeFondo(): boolean {
  const g = this.grafico, foco = this.foco;
  if (!this.marcas) {
   this.marcas = medido('marcas', () => new Marcas(g.objetos, g.terreno, this.variante));
   this.escena.add(this.marcas.puntos);
   if (this.modo === 'aire') { this.ajustarProfundidad(); this.pedirDibujo(); }
   return true;
  }
  if (foco) {
   // Lo que se verá al llegar (o al seguir andando): objetos a la vista y trazos un poco más allá.
   const o = masCercanoPendiente(g.objetos, foco, t => !t.mallas, VISTA_OBJETOS);
   if (o) { this.montarTrozo(o); return true; }
   const t = masCercanoPendiente(this.trazos(), foco, t => !t.objeto, this.modo === 'calle' ? TRAZOS_PREVIOS : VISTA_OBJETOS);
   if (t) { this.crearTrazosDe(t); return true; }
   if (this.trabajoDeVida()) return true;
  }
  const falta = this.bajada ? null : this.faltaEnElAire();
  if (falta) { falta(); this.ajustarProfundidad(); this.pedirDibujo(); return true; }
  if (!this.mundoHecho) { this.mundo(); return true; }
  const { aleros } = this.mundoHecho, escaleras = [...(this.mundoHecho.escaleras ?? []), ...(this.mundoHecho.manos ?? [])];
  if (!this.escaleras && escaleras.length) { this.escena.add((this.escaleras = new Escaleras(escaleras)).grupo); this.pedirDibujo(); return true; }
  if (!this.cornisas && aleros?.length) { this.escena.add((this.cornisas = new Cornisas(this.mundoHecho)).malla); this.pedirDibujo(); return true; }
  if (!this.muneco) { this.crearMuneco(); return true; }
  if (this.conTrafico && !this.trafico) { this.prepararTrafico(); return true; }
  // Con una bajada pedida, los carteles esperan: no hacen falta para llegar.
  if (!this.carteles && !this.bajada) { this.prepararCarteles(); return true; }
  const cerca = foco ?? this.centro();
  if (this.calentado !== 'hecho' && this.pasoDeCalentar(cerca)) return true;
  // La primera vez que viene la patrulla ya están las calles por las que puede llegar.
  if (!this.red && this.calentado === 'hecho') { this.red = medido('red', () => crearRed(this.zona, this.mundo())); return true; }
  // Las salidas de los patios que dan a los tejados de las escaleras: buscadas al asomarse, darían un tirón.
  if (!this.salidasListas) { this.salidasListas = !!(this.salidas ??= calentarSalidas(this.mundoHecho)).next().done; return true; }
  const o = masCercanoPendiente(g.objetos, cerca, t => !t.mallas);
  if (o) { this.montarTrozo(o); return true; }
  if (this.trabajoDeVida()) return true; // sin foco: pedir el fichero y, con el mundo ya hecho, sus choques
  return false; // si aún se está compilando, al acabar se vuelve a programar
 }

 /** Un trabajo de la vida de la calle (monumentos, árboles y mobiliario) alrededor del foco. Si cambia lo que se ve, se dibuja. */
 private trabajoDeVida(): boolean {
  const esculpido = this.monumentos.trabajar(this.foco, this.muneco);
  if (esculpido) { this.monumentos.ver(this.modo === 'calle' ? this.calleActual.p : null); this.pegatinas.rehacer(); }
  if (!esculpido && !this.vida.trabajar(this.foco, this.mundoHecho)) return false;
  if (this.modo === 'calle') this.pedirDibujo();
  return true;
 }

 /** Lo que se mira desde el aire (el centro del barrio si no se ha acercado): lo primero que se prepara sin foco. */
 private centro(): Punto {
  return [this.aireActual.centro[0], this.aireActual.centro[1]];
 }

 /**
  * Un paso para tener listos los programas de la calle antes de bajar (si no, el aterrizaje se atasca compilándolos):
  * un trozo de objetos y uno de trazos cerca de donde se bajará, compilar y ensayar. Devuelve false si está esperando.
  */
 private pasoDeCalentar(cerca: Punto): boolean {
  const g = this.grafico;
  const o = masCercanoPendiente(g.objetos, cerca, () => true);
  if (o && !o.mallas) { this.montarTrozo(o); return true; }
  if (!g.trazos) { this.trazos(); return true; }
  const t = masCercanoPendiente(g.trazos, cerca, () => true);
  if (t && !t.objeto) { this.crearTrazosDe(t); return true; }
  if (this.calentado === 'no') {
   if (medido('figuras', () => this.hacerFiguras(cerca))) return true;
   this.hacerFarolas(); // también de día: así, al hacerse de noche, su programa ya está compilado
   this.calentado = 'compilando';
   // Si la compilación en paralelo no acaba (o falla), se sigue igual a los 3 s: el ensayo compila lo que falte.
   const listo = () => { if (this.calentado === 'compilando') { this.calentado = 'sombra'; this.programarFondo(); } };
   setTimeout(listo, 3000);
   try { this.conSombra(() => this.contornos.compilar(this.renderer, this.escena, this.camara)).then(listo, listo); }
   catch { listo(); }
   return true;
  }
  if (this.calentado === 'compilando' || this.calentado === 'hecho') return false;
  // Tres ensayos en tareas separadas (sombra, color y normales), con el muñeco y los objetos y trazos de cerca a la vista.
  const pasada = this.calentado;
  this.calentado = pasada === 'sombra' ? 'color' : pasada === 'color' ? 'normales' : 'hecho';
  const ocultos = [...(o?.mallas ?? []), ...(t?.objeto ? [t.objeto, ...t.objeto.children] : []), ...(this.muneco ? [this.muneco.grupo] : []), ...(this.carteles ? [this.carteles.malla] : []), ...(this.rotulosSedes ? [this.rotulosSedes.malla] : []), ...(this.flota ? [this.flota.grupo] : []), ...(this.dibujoLatas ? [this.dibujoLatas.malla] : []), ...(this.bichos ? [this.bichos.malla] : []), ...(this.carros?.todas ?? []), ...(this.dibujoPizza ? [this.dibujoPizza.grupo] : []),
   ...[this.coche, this.policias[0], this.motos[0], this.dibujoBicis, ...this.libres].flatMap(x => (x ? [x.grupo] : [])), ...(this.muestras ? [this.muestras] : []), ...(this.farolas ? [this.farolas.malla] : []), ...this.vida.pruebas].filter(x => !x.visible);
  for (const x of ocultos) x.visible = true;
  this.materiales.blanco.color.copy(this.cielo.blanco);
  const sombra = this.renderer.shadowMap.needsUpdate;
  this.renderer.shadowMap.needsUpdate = pasada === 'sombra';
  try { this.conSombra(() => medido(`ensayo-${pasada}`, () => this.contornos.ensayar(this.renderer, this.escena, this.camara, pasada))); }
  catch (e) { this.calentado = 'hecho'; console.warn('No se pudo preparar la calle de antemano', e); } // se compilará al llegar, como antes
  finally {
   for (const x of ocultos) x.visible = false;
   this.renderer.shadowMap.needsUpdate = sombra;
   this.ajustarProfundidad();
  }
  return true;
 }

 /** ¿Está hecho lo que se verá al llegar a p (muñeco, objetos, trazos y programas de la calle)? */
 private listoEn(p: Punto): boolean {
  return !!this.muneco && this.calentado === 'hecho'
   && !masCercanoPendiente(this.grafico.objetos, p, t => !t.mallas, VISTA_OBJETOS)
   && !!this.grafico.trazos && !masCercanoPendiente(this.grafico.trazos, p, t => !t.objeto, VISTA_OBJETOS)
   && this.vida.listaEn(p) && this.monumentos.listaEn(p);
 }

 private intentarBajar() {
  const b = this.bajada;
  if (!b || !this.listoEn(b.pose.p)) return;
  this.bajada = null;
  // Al metro no se llega volando.
  if (this.pendiente?.abajo && this.pendiente.estado === 'libre') { this.calle(b.pose); this.alLlegar(); return; }
  this.ponerJugador(b.pose);
  const destino = new THREE.Object3D();
  destino.position.set(...this.camaraAhora().posicion);
  destino.rotation.set(0, b.pose.rumbo + Math.PI, 0, 'YXZ');
  this.volar(destino.position, destino.quaternion, b.ms, () => { this.calle(b.pose); this.alLlegar(); });
  this.muneco!.grupo.visible = true; // ya está de pie esperando
 }

 /** Hace f con el sol proyectando sombra, como en la calle. */
 private conSombra<T>(f: () => T): T {
  const antes = this.sol.castShadow;
  this.sol.castShadow = true;
  try { return f(); } finally { this.sol.castShadow = antes; }
 }

 // ---------- modos ----------

 /** Distancia de la cámara a la que cabe todo el barrio en esta pantalla: con ella se calcula hasta dónde se puede acercar. */
 distanciaAerea(): number {
  return this.encuadreAereo.distancia;
 }

 private poseAereaActual(): { posicion: THREE.Vector3; mira: THREE.Vector3 } {
  const { giro, zoom, centro } = this.aireActual;
  const m = new THREE.Vector3(centro[0], this.grafico.terreno.cota(...centro), centro[1]);
  const offset = new THREE.Vector3(...desdeDonde(giro, this.distanciaAerea() * zoom));
  return { posicion: m.clone().add(offset), mira: m };
 }

 /** Vista aérea: lo lejano con marcas y lo cercano con sus objetos y fachadas. */
 aerea() {
  this.animacion = null;
  this.ponerModo('aire');
  this.alGirar?.(this.aireActual.giro);
  const { posicion, mira } = this.poseAereaActual();
  this.camara.position.copy(posicion);
  this.camara.lookAt(mira);
  this.ajustarProfundidad();
  this.pedirDibujo();
 }

 /** A pie de calle en la pose dada, con la cámara detrás del muñeco. */
 calle(pose: Pose, cabeceo = 0) {
  this.animacion = null;
  this.bajada = null;
  this.dejarDeCrear();
  this.dejarDePegar();
  this.ponerJugador(pose, cabeceo);
  this.ponerModo('calle');
  this.colocarCamaraCalle();
  this.despertar();
 }

 /** El jugador, quieto en la pose dada, y la cámara en su sitio, sin transiciones. */
 private ponerJugador(pose: Pose, cabeceo = 0) {
  this.patrulla?.sinHelicoptero();
  this.helicoptero?.poner(null, null, 0, false);
  this.subio = null;
  this.calleActual = { p: [...pose.p] as Punto, rumbo: pose.rumbo, cabeceo };
  this.abajo = false;
  this.jugador = crearJugador(this.mundo(), pose.p, pose.rumbo);
  if (pose.y !== undefined) this.jugador.y = pose.y;
  this.animador = new Animador();
  this.caida = this.golpe = 0;
  this.atropello = null;
  this.trepada = this.subida = this.escalada = this.cuerda = null;
  this.cuelga = this.inclina = 0;
  this.dejarBici();
  this.sentado = 0;
  this.dibuja = DE_PIE; this.vuelta = null; this.ojos = 0;
  if (this.libreta) this.libreta.malla.visible = false;
  this.muneco?.hueso('lumbar').scale.setScalar(1);
  this.verACuestas();
  this.avisarHoja();
  this.ponerAgachado(false);
  this.dejarloLosVigilantes();
  this.cojera = this.inmune = this.arrastre = 0;
  this.stamina = new Stamina();
  this.moviendose = false;
  this.alStamina?.(1, false);
  this.estaban.clear();
  this.trafico?.vaciar();
  this.latasCalle?.vaciar();
  this.cosas?.botes.vaciar();
  if (this.labor) this.cambiarLlevas(this.llevas, null);
  this.salida = null;
  this.pizza?.vaciar();
  this.brazo = new Brazo();
  this.muneco?.poner(poseReposo(0));
  this.muneco?.colocar([pose.p[0], this.jugador.y, pose.p[1]], pose.rumbo);
  this.muneco?.opacidad(1);
  this.mochila?.llenar(this.latas);
  this.transicion = null;
  this.giro = null;
  this.hombro = null;
  this.lado = ladoLibre(this.mundo(), this.pies(), pose.rumbo, cabeceo, this.encuadre());
  this.distancia = alcance(this.mundo(), this.pies(), pose.rumbo, cabeceo, { ...this.encuadre(), lado: this.lado }).comoda;
 }

 /**
  * Un fotograma a pie de calle: mueve al jugador según la orden, anima al muñeco y lleva la cámara detrás.
  * Devuelve si hace falta otro (con el jugador quieto, deja de hacer falta a los 3 s).
  */
 avanzarCalle(o: Orden, dt: number): boolean {
  if (this.creacion?.entra || this.reaparicion || this.caida > 0 || this.dibuja.meta || this.dibuja.k > 0.4) o = QUIETO;
  this.cojera = Math.max(0, this.cojera - dt);
  this.inmune = Math.max(0, this.inmune - dt);
  if (this.atropello) o = QUIETO; else if (this.cojera) o = { ...cojear(o), saltar: o.saltar && this.enVia && this.juntoAValla }; // de la vía al andén, sí
  const pedida = o;
  o = this.sigilo(o);
  const habia = this.stamina.valor, antes = this.moviendose;
  const motor = !!this.bici && esPatinete(this.bicis[this.bici.cual].clase); // ni gasta stamina ni enseña la barra
  this.moviendose = !motor && !!(o.dir[0] || o.dir[1]);
  const peso = pasoCargado(this.llevas); // con el extintor a cuestas ni se esprinta ni se gasta stamina
  if (this.stamina.avanzar(o.corre && !motor && peso.sprint, dt)) o = { ...o, velocidad: ESPRINTAR };
  o = conPeso(o, peso.factor);
  if (this.stamina.valor !== habia || this.moviendose !== antes) this.alStamina?.(this.stamina.valor, this.moviendose);
  const m = this.aqui(), c = this.calleActual, antesDe = this.jugador;
  const venia = this.jugador.p;
  if (this.trepada) this.avanzarTrepada(this.trepada, dt);
  else if (this.subida) this.avanzarSubida(this.subida, dt);
  else if (this.escalada) this.avanzarEscalada(this.escalada, dt);
  else if (this.cuerda) this.avanzarCuerda(this.cuerda, pedida, dt);
  else if (this.paso) this.avanzarPaso(this.paso, dt);
  else if (this.bici) this.pedalear(this.bici, o, dt);
  else if (!this.atropello) this.jugador = pasoJugador(m, this.jugador, o, dt);
  this.alAterrizar();
  this.cambiarDeSuelo(antesDe.p, dt);
  this.cambiarDeGente();
  const hondo = this.enLoHondo;
  this.toparGente(venia);
  if (!hondo) this.avanzarTrafico(dt);
  const avisa = this.avisarBorde(dt);
  const circulan = this.avanzarTrenes(dt);
  const andando = this.avanzarCreacion(dt) || this.avanzarPegado(dt) || this.avanzarPegatina(dt), j = this.jugador;
  c.p = [j.p[0], j.p[1]];
  this.girarCamara(dt);
  const montando = this.montando, velocidad = montando ? montando.velocidad : this.bici ? 0 : andando || Math.hypot(j.v[0], j.v[1]), postura = this.animador.avanzar({ velocidad, vy: j.vy, estado: j.estado, t: j.t, cojera: Math.min(1, this.cojera / 0.6), agachado: this.agachado }, dt);
  const pintando = !!this.creacion?.entra && this.creacion.t >= 1; // anda de lado sin soltar la mano de la pared
  this.avanzarEmote(pedida, dt);
  const b = this.brazo.avanzar(postura, { pies: this.pies(), rumbo: j.rumbo, libre: (velocidad > 0.3 && !pintando) || j.estado !== 'suelo' || (this.trepa && !pintando) || !!this.bici || !!montando }, dt);
  if (!this.bici && !montando) j.rumbo = b.rumbo;
  if (montando) this.sentado = montando.k; else this.sentado = hacia(this.sentado, this.bici ? 1 : 0, 0.08, dt);
  this.pose = montando && this.montado ? poseSubir(b.pose, this.poseEnBici, this.montado.clase, montando.k, this.montado.lado) : mezclarPoses(b.pose, this.poseEnBici, this.sentado);
  b.pose = this.sentarle(this.pose, dt);
  // Cada paso suena según las latas que lleva, más cuanto más deprisa; en el aire, tirado o parado, nada.
  const dePie = j.estado === 'suelo' && !this.atropello && !this.caida, pisada = this.animador.pisadas !== this.pisadas;
  this.pisadas = this.animador.pisadas;
  if (pisada && dePie) this.alSonido?.(pasoDe(this.mochila?.dentro ?? 0), golpeDe(velocidad), this.pisadas);
  const spray = this.rocia?.() ?? 0, lata = this.lata;
  this.alSpray?.(spray);
  if (spray) lata?.apurar();
  const gesto = lata?.avanzar(dt) ?? null; // aquí sale de la mochila o vuelve
  if (this.mochila) {
   const golpe = this.mochila.avanzar({ v: j.v, vy: j.estado === 'aire' ? j.vy : 0, rumbo: j.rumbo, velocidad, aire: j.estado === 'aire', pisada: pisada && dePie, cuantas: enMochila(this.latas, lata), sobra: this.sobra, quieto: sinMovimiento() }, dt);
   this.sobra = false;
   if (this.mochila.salta && !this.abajo) this.perderLata(); // abajo no hay quien la recoja: caería en la calle
   // El trote que lo lleva solo hasta la pared no es una carrera.
   if (golpe && dePie && !this.creacion?.entra && !this.pegado && !this.pegada) this.alSonido?.('asienta', golpe, this.pisadas);
  }
  const cr = this.creacion, n = cr?.sitio.tramo.normal ?? [0, 0], tira = this.tiro;
  // Al tirar una lata el brazo va atrás por encima del hombro y sale hacia delante.
  const lanza = tira && tira.t < LANZA_S ? { peso: tira.t < 0.18 ? 1 : 1 - (tira.t - 0.18) / 0.15, saca: tira.t < 0 ? suave(1 + tira.t / TOMA_IMPULSO) : Math.max(0, 1 - tira.t / 0.14), agita: 0 } : null;
  if (this.atropello) { this.salida = null; this.avanzarAtropello(this.atropello, dt); }
  else {
   if (this.cuerda) b.pose = posePintarColgado(poseColgado(b.pose, this.cuerda.r.y, suave(this.cuerda.borde)), b.pose, this.aLaPared(this.cuerda.r.tramo), this.pintaColgado);
   const subiendo = this.subida && posturaSubida(this.subida), trepa = this.trepada ?? this.escalada;
   b.pose = this.gestual.pose(this.salirDeLabor(this.poseDeLabor(b.pose), dt));
   this.muneco?.poner(this.caida > 0 ? poseEncogido(b.pose, this.caida, this.golpe) : trepa ? poseTrepar(b.pose, avance(trepa)) : subiendo ? poseSubida(b.pose, subiendo) : lanza ? poseLata(b.pose, lanza) : gesto ? poseLata(b.pose, gesto) : b.pose);
   this.colocarMuneco();
   this.ponerEnManos();
  }
  if (!this.caida && !this.atropello) {
   // Al cambiar de boquilla la mano trae la lata hacia la cara; al cambiar de color, la baja a por otra.
   const fuera = gesto ? 0.2 * gesto.sube + 0.12 * gesto.baja : 0, alto = gesto ? 0.1 * gesto.sube - 0.5 * gesto.baja : 0;
   this.muneco?.alcanzar([b.punto[0] + n[0] * fuera, b.punto[1] + alto, b.punto[2] + n[1] * fuera], b.peso * (1 - (gesto?.peso ?? 0)), j.rumbo);
   if (this.muneco) this.gestual.mano(this.muneco, this.pies(), j.rumbo);
  }
  this.ponerCabo(dt);
  this.avanzarTiro(dt);
  if (lata?.fuera && this.muneco && gesto) {
   if (this.atropello || this.caida) lata.quitar();
   else {
    const mano = this.muneco.hueso('manoD');
    mano.updateWorldMatrix(true, false);
    // En el puño; echa hacia la pared, y mientras la saca y la agita, hacia donde mira el cuerpo.
    lata.colocar(new THREE.Vector3(0, -0.07, 0).applyMatrix4(mano.matrixWorld), cr && gesto.peso < 0.5 ? [-n[0], -n[1]] : [Math.sin(j.rumbo), Math.cos(j.rumbo)], gesto.agita * gesto.peso);
   }
  }
  const sigue = this.seguirConCamara(dt);
  // Abajo del todo la calle se para: ni se ve ni se oye, y a nadie de arriba le importa quien pasa por debajo. La gente es la de la estación.
  // Lo que le quede a la zona vigilada sí corre.
  const gente = this.avanzarGente(dt), ronda = ((!hondo || this.patrulla?.libreDelTodo) && this.avanzarPatrulla(dt)) || gente, vigila = [!hondo && this.avanzarVigilantes(dt), this.avanzarGuardias(dt)].some(x => x);
  const e = hondo ? undefined : this.patrulla?.estado, nivel = this.patrulla?.nivel ?? 0;
  this.fx?.sirena(lejosSirena(e, this.jugador.p), nivel);
  this.fx?.radio(lejosRadio(e, this.jugador.p), nivel);
  this.fx?.rotor(lejosRotor(e, this.jugador.p, this.jugador.y));
  this.ponerCalor(pasoCalor(this.calor, dt, !!this.patrulla?.tePersigue)); // también bajo tierra
  this.avanzarBichos(dt, hondo);
  this.avanzarReaparicion(dt);
  if (!hondo) this.ponerAjenos(dt);
  this.ponerBicis();
  this.mirarBocas();
  const trabaja = this.avanzarLabor(dt), ruedan = !hondo && this.avanzarLatasCalle(dt), pizza = !hondo && this.avanzarPizza(dt);
  this.decirExtintor();
  if (this.seguirBuscando()) this.alDesatascar?.();
  return !!this.buscando || avisa || circulan || ronda || ruedan || trabaja || !!this.salida || pizza || vigila || this.trepa || !!this.paso || this.sentado % 1 !== 0 || (!!this.trafico && !hondo) || !!this.atropello || !!this.reaparicion || this.cojera > 0 || !this.stamina.llena || !!this.creacion || !!this.pegado || !!this.pegada || !!this.giro || !parado(j) || !this.animador.quieto || !this.brazo.quieto || this.gestual.vivo || !!this.lata?.fuera || !(this.mochila?.quietas ?? true) || !this.dibujoQuieto || sigue;
 }

 /** En un tejado o cayendo de él: a esa altura no hay coches, gente, rejas, bicis ni latas. */
 private get enAlto(): boolean { return enLoAlto(this.aqui(), this.jugador); }
 /** La altura del tejado o la cornisa en que se está; undefined en la calle o colgado. */
 get tejadoQuePisa(): number | undefined { return this.enAlto && !this.cuerda ? alturaPiso(this.aqui(), this.jugador.p, this.jugador.y) : undefined; }
 /** La altura desde la que se le ve; tirado en el suelo no cuenta. */
 private get altura(): number | undefined { return this.atropello ? undefined : this.jugador.y; }

 /** Al tocar suelo tras una caída larga: se mata o se queda cojo. */
 private alAterrizar() {
  const j = this.jugador, caida = j.caida;
  j.caida = undefined; // se cuenta una vez: en los fotogramas sin pasoJugador (trepando, en bici) seguiría ahí
  const que = !this.muneco || this.trepa || this.atropello || this.reaparicion || this.caida > 0 ? null : porCaida({ caida, deAlto: j.deAlto });
  if (que === 'cojo') { this.cojera = Math.max(this.cojera, AJUSTES.vertical.cojera); this.alMalaCaida?.(caida!); }
  if (que === 'muerto') this.atropellar({ id: AL_VACIO, p: j.p, rumbo: j.rumbo, velocidad: 0 }, Math.sqrt(2 * GRAVEDAD * caida!) * 3.6, true);
 }

 /** La línea del borde por el que uno se mataría, y su soplo de aire. Devuelve si aún está apareciendo o yéndose. */
 private avisarBorde(dt: number): boolean {
  const j = this.jugador, m = this.aqui(), b = this.enAlto && !this.atropello && !this.reaparicion && !this.creacion && !this.cuerda ? bordeCerca(m, j.p, j.y) : null;
  if (!b && !this.borde) return false;
  if (!this.borde) this.escena.add((this.borde = new LineaBorde()).malla);
  if (this.borde.poner(b, b ? alturaBorde(m, b, alturaPiso(m, j.p, j.y)) : 0, dt, sinMovimiento())) this.alSonido?.('aire', 1, 0);
  return this.borde.cambia;
 }

 private girarCamara(dt: number) {
  const g = this.giro, c = this.calleActual;
  if (!g) return;
  g.t = g.s > 0 ? Math.min(1, g.t + dt / g.s) : 1;
  c.rumbo = g.de.rumbo + g.a.rumbo * suave(g.t);
  c.cabeceo = g.de.cabeceo + g.a.cabeceo * suave(g.t);
  if (g.t >= 1) this.giro = null;
 }

 /** La cámara, detrás del jugador con el encuadre de ahora. Devuelve si aún se está colocando. */
 private seguirConCamara(dt: number): boolean {
  const m = this.aqui(), c = this.calleActual;
  const tr = this.transicion;
  if (tr) { tr.t = tr.s > 0 ? Math.min(1, tr.t + dt / tr.s) : 1; if (tr.t >= 1 && !tr.a) this.transicion = null; }
  const e = this.encuadre(), cerca = alrededor(m, c.p, radioCamara(e) + (this.atropello ? 4 : 0));
  if (this.atropello) this.mirarCaida(this.atropello.vista, cerca, dt);
  const pies = this.pies();
  // Por un alero, la cámara va por fuera de la fachada; con un encuadre propio (pintar, pegar, la caída), el suyo.
  const fachada = this.cuerda && !this.atropello && !this.creacion?.entra ? hombroPared(this.cuerda.r.tramo, this.jugador.p) : (this.subida && !this.atropello && hombroEscalera(this.subida.e, this.jugador.p)?.fuera) || null; // colgado y por los rellanos de una escalera, igual
  const alero = fachada ?? (tr?.a || this.creacion || this.atropello ? null : hombroAlero(cerca, pies)), lado = alero && !fachada ? 0 : ladoLibre(cerca, pies, c.rumbo, c.cabeceo, fachada ? { ...e, fuera: fachada } : e), meta = alero ?? [0, 0];
  // Con «reducir movimiento», al entrar y al salir de un alero va de golpe a su sitio.
  const golpe = sinMovimiento() && (!!alero || !!this.hombro), f = this.hombro ?? [0, 0];
  this.lado = golpe ? lado : hacia(this.lado, lado, LADO_S, dt);
  this.hombro = golpe ? alero : [hacia(f[0], meta[0], LADO_S, dt), hacia(f[1], meta[1], LADO_S, dt)];
  if (!alero && this.hombro?.every(x => x === 0)) this.hombro = null;
  const conLado = this.conHombro(e);
  let libre: Alcance;
  // Acercarse por si se gira hacia una pared es para quien lleva la cámara; en la caída nadie la lleva, y se metería en el cuerpo.
  if (this.atropello) { const { distancia } = camaraDetras(cerca, pies, c.rumbo, c.cabeceo, conLado); libre = { posible: distancia, comoda: distancia }; }
  else libre = alcance(cerca, pies, c.rumbo, c.cabeceo, conLado);
  this.distancia = golpe ? libre.comoda : acercar(Math.min(this.distancia, e.distancia), libre, dt);
  this.colocarCamaraCalle();
  if (!this.ojos) this.mirarDesdeElAnden(dt);
  this.visor.mirar(this.camara, this.enAlto);
  return (this.cuelga > 0 && !this.cuerda) || this.lado !== lado || (this.hombro ?? [0, 0]).some((x, k) => x !== meta[k]) || this.distancia !== libre.comoda || (!!this.transicion && this.transicion.t < 1);
 }

 // ---------- sentarse a dibujar ----------

 /** Se sienta en el suelo con el cuaderno, o se levanta. Se ve aunque el tiempo del juego esté parado: solo se mueven él y la cámara. */
 sentarse(si: boolean): void {
  if (this.modo !== 'calle' || !!this.dibuja.meta === si || (si && (this.bici || this.trepa || this.atropello || this.caida))) return;
  if (this.labor) this.cambiarLlevas(this.llevas, null);
  this.dibuja = { ...this.dibuja, meta: si ? 1 : 0 };
  if (si) {
   const j = this.jugador, a = rumboSentado(this.aqui(), j.p, this.calleActual.rumbo);
   j.v = [0, 0];
   this.vuelta = { de: j.rumbo, a: j.rumbo + Math.atan2(Math.sin(a - j.rumbo), Math.cos(a - j.rumbo)) };
   this.ponerAgachado(false);
  }
  this.despertar();
 }

 /** `p`, con lo sentado que esté. Al sentarse se va volviendo; al levantarse se queda mirando a donde estaba. */
 private sentarle(p: PoseMuneco, dt: number): PoseMuneco {
  if (this.atropello || this.caida) { this.dibuja = DE_PIE; this.vuelta = null; this.ojos = 0; }
  else {
   this.ojos = avanzarOjos(this.ojos, this.dibuja, dt, sinMovimiento());
   if (this.dibuja.meta || puedeLevantarse(this.ojos)) this.dibuja = avanzarSentada(this.dibuja, dt, sinMovimiento());
  }
  const k = this.dibuja.k, v = this.vuelta;
  if (v) { this.jugador.rumbo = v.de + (v.a - v.de) * suave(k); if (k === 1) this.vuelta = null; }
  if (this.libreta) { const e = Math.min(1, Math.max(0, (k - 0.45) / 0.35)); this.libreta.malla.visible = e > 0; this.libreta.malla.scale.setScalar(e || 1); this.libreta.avanzar(dt, AJUSTES.cuaderno.pasa); }
  // De cintura para arriba se quita cuando la cámara entra en él: taparía la hoja. Quedan las piernas, debajo.
  this.muneco?.hueso('lumbar').scale.setScalar(Math.max(0.001, 1 - suave(Math.max(0, Math.min(1, (this.ojos - 0.3) / 0.3)))));
  this.verACuestas();
  return mezclarPoses(p, poseDibujo(), suave(k));
 }

 private get dibujoQuieto(): boolean { return quieta(this.dibuja) && this.ojos === this.dibuja.meta && !this.libreta?.pasando; }

 /** Lleva la cámara de donde está a sus ojos, mirando al cuaderno; `k`, de 0 a 1. Por el camino pasa por encima del hombro. */
 private mirarElCuaderno(k: number) {
  const bloc = this.libreta?.malla, c = this.camara;
  if (!bloc) return;
  this.muneco!.opacidad(1);
  bloc.updateWorldMatrix(true, false);
  const giro = new THREE.Quaternion(), sitio = new THREE.Vector3(), en = ojosEn(this.lienzo.clientWidth || 1, this.lienzo.clientHeight || 1, (c.fov * Math.PI) / 180);
  bloc.matrixWorld.decompose(sitio, giro, new THREE.Vector3());
  // En el sitio del cuaderno: +x, arriba del papel; +z, a la derecha.
  const hacia = new THREE.Vector3(Math.sin(LADEO), -Math.cos(LADEO), 0), arriba = new THREE.Vector3(Math.cos(LADEO), Math.sin(LADEO), 0);
  const desde = hacia.clone().multiplyScalar(-en.distancia).addScaledVector(arriba, en.a).addScaledVector(new THREE.Vector3(0, 0, 1), en.d);
  const mira = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(new THREE.Vector3(), hacia, arriba));
  c.position.lerp(desde.applyQuaternion(giro).add(sitio), k);
  c.position.y += 0.35 * Math.sin(Math.PI * k);
  c.quaternion.slerp(giro.multiply(mira), k);
 }

 /** Cuenta dónde ha quedado la hoja, si ha cambiado. */
 private avisarHoja() {
  const bloc = this.libreta?.malla;
  let v: VistaHoja | null = null;
  if (bloc && this.dibuja.meta && this.dibujoQuieto) {
   this.camara.updateMatrixWorld();
   bloc.updateWorldMatrix(true, false);
   const w = this.lienzo.clientWidth, h = this.lienzo.clientHeight, p = new THREE.Vector3();
   const ver = (q: Cuatro) => q.map(([d, a]) => { p.set(a, 0, d).applyMatrix4(bloc.matrixWorld).project(this.camara); return [((p.x + 1) / 2) * w, ((1 - p.y) / 2) * h] as const; }) as unknown as Cuatro;
   v = { dibujo: ver(ESQUINAS.dibujo), papel: ver(ESQUINAS.papel) };
  }
  const clave = v ? [...v.dibujo, ...v.papel].flat().map(x => x.toFixed(1)).join() : '';
  if (clave !== this.vistaHoja) { this.vistaHoja = clave; this.alHoja?.(v); }
 }

 /** Lo dibujado en la hoja que se ve. `dir`: pasando a la siguiente (1), a la anterior (-1) o sin pasar (0). */
 ponerHoja(dibujo: HTMLCanvasElement, x: Impreso, dir: 0 | 1 | -1): void {
  this.libreta?.ensenar(dibujo, x, sinMovimiento() || !this.ojos ? 0 : dir);
  this.avisarHoja();
  this.despertar();
 }

 private avanzarParado(dt: number): void {
  if (!this.dibuja.meta && !this.dibuja.k && !this.salida) return;
  if (this.avanzarSentado(dt)) this.pedirDibujo(); else this.despierta = false;
 }

 /** Un fotograma con el tiempo parado: solo sentarse o levantarse (también de una labor que se deja), y la cámara. Devuelve si hace falta otro. */
 private avanzarSentado(dt: number): boolean {
  if (this.modo !== 'calle' || !this.muneco) return false;
  this.girarCamara(dt);
  this.muneco.poner(this.sentarle(this.salirDeLabor(this.pose, dt), dt));
  this.colocarMuneco();
  return this.seguirConCamara(dt) || !this.dibujoQuieto || !!this.giro || !!this.salida;
 }


 // ---------- el tráfico y los atropellos ----------

 /** Con los pies en el suelo (no salta ni cae). */
 get enSuelo(): boolean { return this.jugador.estado === 'suelo'; }
 /** Cayendo de un tejado: nada de lo que lo pondría en otro sitio vale para librarse. */
 get enPlenaCaida(): boolean { return enPlenaCaida(this.aqui(), this.jugador); }
 /** Tirado o levantándose tras un atropello. */
 get atropellado(): boolean { return !!this.atropello; }
 /** Tirado, o cayendo a matarse: ya no lo coge nadie. */
 private get perdido(): boolean { return !!this.atropello || caidaMortalEnCurso(this.aqui(), this.jugador); }

 /** Un paso de buscar por dónde circulan los coches (entero tarda décimas de segundo). */
 private prepararTrafico(): Trafico | null {
  const r = (this.carriles ??= pasosCarriles(this.zona, this.mundo())).next();
  if (r.done) {
   this.trafico = new Trafico(this.mundo(), r.value);
   // Una caída de mentira, para que la primera de verdad no dé un tirón mientras el navegador prepara el código.
   if (this.muneco) { const x = new Trapo(this.muneco.puntos(), [3, 2, 0]), y = x.centro[1] - 0.9; for (let k = 0; k < 12; k++) x.avanzar(1 / 60, { suelo: () => y, apartar: (_, q) => q, coches: [] }); }
  }
  return this.trafico;
 }

 /** Todo el que ocupa sitio alrededor: la gente, los policías a pie, sus motos y los vigilantes. */
 private cuerpos(): Cuerpo[] {
  const gente = this.transeuntes?.gente ?? [], r: Cuerpo[] = [...gente], e = this.patrulla?.estado;
  // El del barrendero pesa: te para. El carrito, volcado, ya no estorba.
  for (const { id, carro, rol } of gente) if (carro) r.push({ id: CARRO - id, p: carro.p, animo: carro.cae ? 'caido' : 'pasea', firme: rol === 'barrendero' });
  if (this.abajo && this.guardia && this.guardia.v.fase !== 'reduce') r.push({ id: GUARDIA, p: this.guardia.v.agente.p, animo: 'confuso', firme: true });
  this.porteros.forEach(({ v }, k) => { if (!v.teSigue && v.arriba !== this.abajo) r.push({ id: PORTERO - k, p: v.agente.p, animo: 'confuso', firme: true }); });
  if (this.enMetro) return r;
  if (e && e.fase !== 'detenido') {
   const caza = e.fase === 'persecucion';
   e.agentes.forEach((a, k) => { if (!a.tirado && !a.moto?.montada && !this.arriba(a)) r.push({ id: POLICIA - k, p: a.p, animo: 'confuso', firme: !caza || a.trepa !== undefined, brinco: caza ? AJUSTES.topar.brinco : 0 }); });
   for (const w of e.motos ?? []) for (const d of [-0.6, 0, 0.6]) r.push({ id: MOTO, p: [w.p[0] + Math.sin(w.rumbo) * d, w.p[1] + Math.cos(w.rumbo) * d], animo: 'confuso', firme: true });
  }
  this.vigilantes.forEach(({ v }, k) => { if (v.fase !== 'reduce') r.push({ id: VIGILANTE - k, p: v.agente.p, animo: 'confuso', firme: true }); });
  return r;
 }

 /** Aparta a quien sea. Una moto no se mueve. */
 private apartarA(id: number, d: Punto) {
  if (id >= 0) this.transeuntes?.empujar(id, d);
  else if (id === GUARDIA) this.guardia?.v.empujar(d);
  else if (id <= PORTERO) return; // no se le mueve de su sitio
  else if (id <= VIGILANTE) this.vigilantes[VIGILANTE - id]?.v.empujar(d);
  else if (id !== MOTO) this.patrulla?.empujar(POLICIA - id, d);
 }

 /** ¿Está en una escalera o en un tejado? Ahí no estorba a los de la calle. */
 private arriba(a: Agente): boolean { return !!a.sube || sobreLaCalle(this.mundo(), a.p, a.y); }

 /** Los policías, al correr, se abren paso entre la gente. */
 private abrirsePaso(agentes: readonly Agente[]) {
  for (const a of agentes) if (!a.tirado && a.trepa === undefined && !this.arriba(a)) for (const g of this.transeuntes?.gente ?? []) {
   const dx = g.p[0] - a.p[0], dz = g.p[1] - a.p[1], d = Math.hypot(dx, dz), hondo = AJUSTES.topar.radio - d;
   if (hondo > 0 && g.animo !== 'caido') this.transeuntes!.empujar(g.id, d > 1e-6 ? [(dx / d) * hondo, (dz / d) * hondo] : [hondo, 0]);
  }
 }

 /** La gente y la policía ocupan sitio: andando os apartáis; corriendo dejas confusa a la gente, y en bici, deprisa, tumbas a quien sea. */
 private toparGente(venia: Punto) {
  const x = this.transeuntes, j = this.jugador;
  if (!this.muneco || this.trepa || this.paso || this.atropello || this.reaparicion || this.caida > 0 || this.enAlto) return;
  const firme = !!this.creacion || !!this.pegado || !!this.pegada; // pintando o pegando no te mueven: se aparta quien pasa
  const r = toparse(firme ? j.p : venia, j.p, firme ? [0, 0] : j.v, j.rumbo, !!this.bici, this.cuerpos());
  if (!r.topadas.length) return;
  if (!firme) this.jugador = { ...j, p: moverCuerpo(this.aqui(), j.p, [r.p[0] - j.p[0], r.p[1] - j.p[1]], j.y), v: r.v };
  const aparta = (d: Punto) => { if (!firme) this.jugador = { ...this.jugador, p: moverCuerpo(this.aqui(), this.jugador.p, d, this.jugador.y) }; };
  const rapido = Math.hypot(j.v[0], j.v[1]), T = AJUSTES.topar;
  for (const { id, que: golpe, n, hondo } of r.topadas) {
   const que = golpe === 'caido' && id >= 0 ? x!.comoQueda(id, golpe) : golpe;
   if (id <= CARRO) { if (que === 'empuja') aparta([-n[0] * hondo / 2, -n[1] * hondo / 2]); else this.volcarCarro(CARRO - id); continue; }
   if (que === 'empuja') {
    const parte = firme ? hondo : hondo / 2;
    if (id === MOTO || id <= PORTERO) aparta([-n[0] * parte, -n[1] * parte]); else this.apartarA(id, [n[0] * parte, n[1] * parte]);
    continue;
   }
   const sale = rapido * (que === 'caido' ? 0.6 : 0.35), va: Punto = que === 'caido' ? [(j.v[0] / rapido) * sale, (j.v[1] / rapido) * sale] : [n[0] * sale, n[1] * sale];
   if (id < 0) { if (this.patrulla!.tumbar(POLICIA - id, va)) this.golpeado('caido', 'bici', false, true); continue; }
   this.golpeado(que, this.bici ? 'bici' : 'cuerpo', x!.golpear(id, que, va, que === 'caido' ? T.inconsciente : T.confunde));
  }
 }

 /** Te has llevado por delante un carrito: vuelca en la acera y suelta lo que llevaba, que se puede coger. */
 private volcarCarro(id: number): void {
  const r = this.transeuntes!.volcar(id), { latas, botes } = AJUSTES.carrito;
  if (!r) return;
  if (r.suelta) {
   const va = Math.atan2(this.jugador.v[0], this.jugador.v[1]);
   (this.latasCalle ??= this.nuevasLatasCalle()).esparcir(r.p, va, latas, 0.6, sinMovimiento());
   this.cosas?.botes.esparcir(r.p, va, botes, 0.6, sinMovimiento());
  }
  this.golpeado('confuso', this.bici ? 'bici' : 'cuerpo', r.olvida);
 }

 /** Le has dado a alguien: quien lo vea reacciona como si te viera pintar. */
 private golpeado(que: 'confuso' | 'caido', con: 'lata' | 'cuerpo' | 'bici', olvida: boolean, policia = false) {
  const p = this.jugador.p;
  this.delito = Math.max(this.delito, AJUSTES.topar.delito);
  this.delinquirEn(p);
  if (con !== 'lata') this.alSonido?.('suela', 1, 0);
  this.alGolpe?.(que, con, olvida, policia);
 }

 private delinquirEn(p: Punto) { this.lugarDelito = [p[0], p[1]]; this.yDelito = this.altura; }

 /** Llama a la patrulla a `p`, donde te han visto a la altura `y`. */
 private llamarA(p: Punto, y?: number): boolean {
  const a = dondeLlamar(this.mundo(), p, y);
  return this.prepararPatrulla().llamar(a.p, a.y);
 }

 /** ¿Ve el jugador lo que hay en `p`? `y`: su altura; sin ponerla, está en la calle. */
 private veo(p: Punto, max: number, y?: number, m = this.mundo()): boolean { return seVe(m, this.jugador.p, p, max, this.altura, y ?? (this.enAlto ? alturaSuelo(m, p) : y)); }

 /** Un fotograma del cuerpo sin fuerzas. */
 private avanzarCuerpo(dt: number, coches: EnElSuelo[] = []) {
  const a = this.atropello;
  if (a && !a.levanta) a.trapo.avanzar(dt, { ...(a.id === AL_VACIO ? this.dondeCaigo : this.dondeCaer), coches });
 }

 /** Un fotograma de los coches: circulan, se dibujan y, si tocan al jugador, lo apartan o lo tiran. */
 private avanzarTrafico(dt: number) {
  if (!this.conTrafico || !this.muneco) { this.avanzarCuerpo(dt); return; }
  const m = this.mundo(), t = this.trafico ?? this.prepararTrafico(), p = this.jugador.p, suya = this.patrulla?.estado.coche ?? null;
  if (!t) { this.avanzarCuerpo(dt); return; }
  // En el suelo, detenido o con el juego en pausa: los coches se paran antes de pisarlo. En lo alto, ni se enteran.
  const caido: Punto | null = (this.atropello || this.caida > 0 || this.enPausa) && !this.enAlto ? p : null;
  t.avanzar(dt, { p, y: this.enAlto ? this.jugador.y : undefined, segundos: this.reloj / 1000, patrulla: suya, caido });
  if (this.patrulla) this.patrulla.hueco = (q, rumbo) => t.hueco(q, rumbo, caido);
  const coches: (EnMarcha & { id: number })[] = [...t.coches, ...(suya && !this.patrulla?.estado.motos ? [{ ...suya, id: -1 }] : [])];
  let empuja = false;
  if (!caido && !this.reaparicion && !this.trepa && !this.enAlto) for (const c of coches) empuja = this.chocar(c, dt) || empuja;
  if (!empuja) this.arrastre = 0;
  if (this.atropello) this.avanzarCuerpo(dt, coches.filter(c => Math.hypot(c.p[0] - p[0], c.p[1] - p[1]) < 12).map(c => this.enElSuelo(c)));
  for (const id of this.estaban.keys()) if (id >= 0 && !t.coches.some(c => c.id === id)) this.visor.olvidar(-100 - id);
  this.estaban = new Map(coches.map(c => [c.id, { p: [c.p[0], c.p[1]], rumbo: c.rumbo }]));
  if (!this.flota) this.escena.add((this.flota = new Flota(this.grafico.terreno, AJUSTES.trafico.coches + 2, this.hondo)).grupo);
  this.flota.grupo.visible = true;
  this.flota.poner(t.coches.filter(c => this.visor.ve(m, -100 - c.id, { p: c.p, y: this.grafico.terreno.cota(...c.p) }, dt)), dt);
 }

 /** El suelo y las paredes con los que choca un cuerpo sin fuerzas. */
 private dondeCaer: Alrededor = {
  suelo: (x, z) => this.aqui().terreno.cota(x, z) - (sobreCalzada(this.aqui(), [x, z]) ? BORDILLO : 0),
  apartar: (antes, q, r) => apartar(this.aqui(), antes, q, r),
 };
 /** Lo mismo para quien se ha caído de un tejado, que puede haber dado en otro. */
 private get dondeCaigo(): Alrededor { return dondeCaerEnAlto(this.aqui(), () => this.jugador.y); }

 /** Los coches van 14 cm bajo la acera solo en la calzada: en las calles peatonales el suelo está a ras. */
 private hondo = (p: Punto) => hondoEn(this.mundo(), p);

 private enElSuelo(c: EnMarcha & { id: number }): EnElSuelo {
  const s = Math.sin(c.rumbo), k = Math.cos(c.rumbo), alto = (f: number) => alturaSuelo(this.mundo(), [c.p[0] + s * f, c.p[1] + k * f]), a = alto(1.35), b = alto(-1.35);
  return { ...c, casco: c.id < 0 ? PATRULLA : siluetaDe(c.id) ? FURGONETA : TURISMO, y: (a + b) / 2, sube: (a - b) / 2.7 };
 }

 /** Devuelve si lo empuja un coche que va deprisa. */
 private chocar(c: EnMarcha & { id: number }, dt: number): boolean {
  const j = this.jugador, antes = this.estaban.get(c.id);
  if (this.atropello || !antes || Math.hypot(c.p[0] - j.p[0], c.p[1] - j.p[1]) > 5) return false;
  const g = choque(antes, c, j.p, j.v);
  if (!g) return false;
  const que = gravedad(g.kmh), rapido = Math.abs(c.velocidad) * 3.6 >= AJUSTES.atropello.empujon && g.normal[0] * Math.sin(c.rumbo) * c.velocidad + g.normal[1] * Math.cos(c.rumbo) * c.velocidad > 0.5;
  if (que !== 'empujon' && !this.inmune) { this.atropellar(c, g.kmh, que === 'muerto'); return false; }
  // Huyendo delante de él, el golpe es flojo, pero no se puede correr así mucho rato.
  if (rapido && !this.inmune && (this.arrastre += dt) > ARRASTRE) { this.atropellar(c, Math.max(g.kmh, AJUSTES.atropello.empujon), false); return false; }
  this.fx?.roce(g.kmh);
  const p = moverCuerpo(this.mundo(), j.p, [g.p[0] - j.p[0], g.p[1] - j.p[1]]), v = c.velocidad;
  this.jugador = { ...j, p, v: g.kmh > 0 ? [Math.sin(c.rumbo) * v, Math.cos(c.rumbo) * v] : j.v };
  return rapido;
 }

 private atropellar(c: EnMarcha & { id: number }, kmh: number, muere: boolean) {
  this.dejarDePegar();
  this.crear(null);
  this.cuerda = null;
  this.inclina = 0;
  const reparto = !!this.bici && this.bicis[this.bici.cual].clase === 'reparto', j = this.jugador;
  this.dejarBici(true);
  if (reparto) this.soltarPizza([Math.sin(c.rumbo) * c.velocidad, Math.cos(c.rumbo) * c.velocidad]);
  this.muneco!.opacidad(1);
  this.atropello = { id: c.id, trapo: new Trapo(this.muneco!.puntos(), [j.v[0], j.estado === 'aire' ? j.vy : 0, j.v[1]]), muere, t: 0, kmh, levanta: null, acabado: false, vista: { meta: { rumbo: this.calleActual.rumbo, cabeceo: -0.35 }, puesta: { ...this.calleActual }, antes: null, va: [0, 0, 0], falta: 0, turno: 0, suya: false } };
  this.cojera = 0;
  this.giro = null;
  this.brazo = new Brazo();
  if (c.id >= 0) this.trafico!.golpeado(c.id);
  if (muere) { this.patrulla?.abandonar(); this.dejarloLosVigilantes(); }
  this.encuadrar(encuadreCaida(this.camara.aspect), 500);
  this.fx?.atropello(kmh);
  this.alAtropello?.('cae', kmh, muere);
 }

 /** Pone al muñeco donde va el cuerpo; ya quieto, se levanta o, si ha muerto, reaparece. */
 private avanzarAtropello(a: Atropello, dt: number) {
  const m = this.aqui(), x = this.muneco!, enPie = (p: Punto) => (this.abajo ? aSalvo(this.noviciado!, p) : sitioDePie(m, p));
  a.t += dt;
  if (!a.levanta) {
   // La cámara sale de aquí: a un palmo de las paredes, para que tenga por dónde.
   const [cx, cy, cz] = a.trapo.centro, p: Punto = apartar(m, this.jugador.p, [cx, cz], 0.3, a.id === AL_VACIO ? this.jugador.y : undefined);
   x.trapo(a.trapo.puntos);
   // La cámara sigue al cuerpo, también por el aire.
   this.jugador = { ...this.jugador, p, y: Math.max(alturaPiso(m, p, this.jugador.y), cy - 0.9), v: [0, 0], vy: 0, estado: 'suelo', t: 0 };
   if (a.muere) {
    if (!a.acabado && a.t >= CAIDA.muerto && (a.trapo.quieto || a.t >= CAIDA.muertoMaximo)) {
     a.acabado = true;
     this.llevarASede(enPie(p), p, 'coche', 'hospital');
     this.alAtropello?.('muerto', a.kmh);
    }
   } else if (a.t >= CAIDA.minimo && (a.trapo.quieto || a.t >= CAIDA.maximo)) {
    // Echado sobre el lado derecho, la cabeza queda a la derecha de hacia donde mira.
    const { arriba } = ejes(a.trapo.puntos);
    this.jugador.rumbo = Math.atan2(arriba[2], -arriba[0]);
    a.levanta = { foto: x.foto(), de: p, a: enPie(p) };
    a.t = 0;
   }
   this.calleActual.p = [p[0], p[1]];
   return;
  }
  const { foto, de, a: fin } = a.levanta, k = Math.max(0, Math.min(1, (a.t - SUELO_S) / LEVANTAR_S)), s = suave(k), p: Punto = [de[0] + (fin[0] - de[0]) * s, de[1] + (fin[1] - de[1]) * s];
  this.jugador = { ...this.jugador, p, y: alturaPiso(m, p, this.jugador.y) };
  this.calleActual.p = [p[0], p[1]];
  x.poner(poseLevantarse(this.animador.avanzar({ velocidad: 0, vy: 0, estado: 'suelo', t: 0, cojera: 1 }, dt), k));
  x.colocar(this.pies(), this.jugador.rumbo, 1 - suave(Math.min(1, k / 0.5)));
  x.mezclar(foto, suave(Math.min(1, a.t / (SUELO_S + 0.35))));
  if (k < 1) return;
  this.atropello = null;
  this.cojera = AJUSTES.atropello.cojera;
  this.inmune = INMUNE_S;
  this.encuadrar(null, 600);
  this.girarCabeceo(0, 0.6);
  this.alAtropello?.('cojo', a.kmh);
 }

 /** Para probar: un coche a `kmh` contra el jugador, desde donde mira la cámara más `giro`, y a `lado` metros de su centro. */
 lanzarCoche(kmh: number, giro = 0, lado = 0, metros = 25): void {
  const p = this.jugador.p, r = this.calleActual.rumbo + giro + Math.PI, u: Punto = [Math.sin(r), Math.cos(r)], v = kmh / 3.6, al = (d: number): Punto => [p[0] + u[0] * d - u[1] * lado, p[1] + u[1] * d + u[0] * lado];
  const a = al(-metros - 6), b = al(150);
  this.trafico?.poner({ a, b, u, largo: metros + 156, velocidad: v, barreras: [], sigue: [], fuera: true, lado: { a, b, largo: metros + 156, peatonal: false, ancho: 6, unico: true } }, 6);
  this.despertar();
 }

 /** Lleva la cámara de la caída a donde mejor se vea el cuerpo, adelantándose a donde va. */
 private mirarCaida(v: Vista, m: Mundo, dt: number) {
  const c = this.calleActual, pies = this.pies();
  if (Math.abs(c.rumbo - v.puesta.rumbo) + Math.abs(c.cabeceo - v.puesta.cabeceo) > 1e-6) v.suya = true;
  if (v.suya) return;
  if ((v.falta -= dt) <= 0) {
   const k = v.antes ? MIRAR.antes / (MIRAR.cada - v.falta) : 0, [x, y, z] = v.antes ?? pies;
   const luego = moverCuerpo(m, this.jugador.p, [(pies[0] - x) * k, (pies[2] - z) * k], this.atropello?.id === AL_VACIO ? this.jugador.y : undefined);
   v.va = [luego[0] - pies[0], Math.max(alturaPiso(m, luego, this.jugador.y), pies[1] + (pies[1] - y) * k) - pies[1], luego[1] - pies[2]];
   v.antes = pies;
   v.falta = MIRAR.cada;
  }
  v.meta = miradaCaida(m, pies, [pies[0] + v.va[0], pies[1] + v.va[1], pies[2] + v.va[2]], c, v.meta, encuadreCaida(this.camara.aspect), v.turno++ % TURNOS);
  const k = sinMovimiento() ? 1 : 1 - Math.exp(-dt / MIRAR.gira);
  c.rumbo += Math.atan2(Math.sin(v.meta.rumbo - c.rumbo), Math.cos(v.meta.rumbo - c.rumbo)) * k;
  c.cabeceo += (v.meta.cabeceo - c.cabeceo) * k;
  v.puesta = { rumbo: c.rumbo, cabeceo: c.cabeceo };
 }

 private girarCabeceo(a: number, s: number) {
  const c = this.calleActual;
  this.giro = { de: { rumbo: c.rumbo, cabeceo: c.cabeceo }, a: { rumbo: 0, cabeceo: a - c.cabeceo }, t: 0, s: sinMovimiento() ? 0 : s };
 }

 private avanzarReaparicion(dt: number) {
  const r = this.reaparicion;
  if (!r) return;
  r.t += dt;
  if (r.g) r.p ??= aRatos(r.g)?.valor ?? null;
  // Se espera a que la pantalla se haya fundido, para que no se vea el salto.
  if (!r.p || r.t < (r.sede ? FUNDIDO_SEDE_S : FUNDIDO_S)) return;
  this.reaparicion = null;
  if (r.llega) { this.llegarEnMetro(r.llega); return; }
  if (r.puerta) this.salirPor(r.puerta); else this.recolocar(r.p);
  this.saliendo = 3;
 }

 /** A la comisaría o al hospital: las latas se pierden ya, y al fundirse la pantalla se sale por la puerta. `tipo`: si no lo decide el azar. */
 private llevarASede(desde: Punto, coche: Punto, causa: Causa, tipo = this.sedeDePrueba ?? undefined, radio = 0): void {
  const m = this.mundo(), sede = sortearSede(desde, Math.random, tipo, radio), puerta = puertaDe(m, sede), antes = this.latas;
  this.latas = AJUSTES.sedes.latas[sede.tipo];
  this.castigado = true;
  // El aparato se queda donde te cogieron; si era en lo alto o dentro de algo, en la acera de al lado: si no, no se podría recoger. Sin acera cerca, se pierde.
  if (this.llevas !== NADA) {
   const cae: Punto | null = !loLlevas(this.llevas) || libre(m, desde) ? desde : puntosDeAcera(m, desde, 40).next().value ?? null;
   this.lejosDelSuyo = this.lejosDelSuyo && !loLlevas(this.llevas);
   this.cambiarLlevas(alDetenerte(this.llevas, cae && [cae[0], cae[1]]), null);
  }
  this.alLatas?.(this.latas);
  // Sin puerta donde salir, cerca de donde te cogieron, como cuando te echa el vigilante.
  this.reaparicion = { g: pasosReaparicion(m, coche, desde), t: 0, p: puerta?.sale ?? null, puerta, sede: true };
  this.alPerder?.({ tipo: sede.tipo, latas: Math.max(0, antes - this.latas), causa });
 }

 private salirPor(x: Puerta): void {
  const pose = conSitioDetras(this.mundo(), { p: x.sale, rumbo: x.rumbo }, encuadrePara(this.camara.aspect));
  this.calle(pose);
  // Después de ponerlo: `calle` lo deja sano y vacía la acera.
  if (x.sede.tipo === 'hospital') this.cojera = AJUSTES.sedes.cojera;
  else { this.latasCalle ??= this.nuevasLatasCalle(); this.latasCalle.dejar(pose.p, pose.rumbo); }
 }

 // ---------- el metro ----------

 /** Por qué no se puede coger el metro ahora; null si se puede. */
 get noViaja(): NoViaja | null {
  return porQueNo({
   alerta: !!this.patrulla?.alerta, vigilante: this.perseguido,
   ocupado: this.modo !== 'calle' || this.volando || !this.enSuelo || this.trepa || !!this.paso || !!this.atropello || this.caida > 0 || !!this.creacion || this.pegando || !!this.dibuja.meta || !!this.reaparicion,
  });
 }

 /** A la entrada de otra estación: se funde la pantalla y se aparece allí. Dice por qué no, si no se puede. */
 viajar(id: string): NoViaja | null {
  const no = this.noViaja, e = ESTACIONES.find(x => x.id === id), llega = !no && e && llegadaA(this.mundo(), e.bocas[0]);
  if (no || !llega) return no ?? 'ocupado';
  this.dejarBici(); // aquí: al llegar, se quedaría en el destino
  this.ponerAgachado(false);
  this.reaparicion = { t: 0, p: llega.p, llega };
  this.despertar();
  return null;
 }

 private llegarEnMetro(x: Pose): void {
  if (this.noViaja) return; // te han visto mientras se fundía
  const { stamina, cojera } = this;
  this.calle(conSitioDetras(this.mundo(), x, encuadrePara(this.camara.aspect)));
  // Viajar ni cansa ni cura: `calle` lo deja como nuevo.
  this.stamina = stamina; this.cojera = cojera;
  this.alStamina?.(stamina.valor, false);
 }

 private mirarBocas() {
  // En el andén, con las puertas abiertas delante; arriba, junto a una boca.
  const { p } = this.jugador, sube = this.enLoHondo && !this.enVia && !!this.trenes?.paraSubir(p);
  const e = this.zona.id !== 'malasana' || this.enAlto ? null : this.enLoHondo ? (sube ? ESTACIONES.find(x => x.id === 'noviciado')! : null) : estacionCerca(p);
  if (e !== this.bocaDicha) this.alMetro?.(this.bocaDicha = e);
 }

 // ---------- pintar y la patrulla ----------

 /** Dónde se pone y desde dónde se ve al pintar ahí con la lata. */
 private puestoPara(sitio: Sitio, de: Punto): Puesto {
  const alto = this.tejadoQuePisa;
  return puestoParaPintar(this.paraPintar(), sitio, de, distanciaPintar(this.camara.aspect, FOV, medidas(sitio)), alto ?? this.yPintando(sitio), alto !== undefined);
 }
 /** Lo mismo con el extintor: él no se mueve de donde está. `impacto`, a qué altura sobre la acera se empieza mirando. */
 private puestoChorro(sitio: Sitio, de: Punto, modo: Modo, impacto: number): PuestoChorro {
  return puestoDelChorro(this.paraPintar(), sitio, de, this.jugador.y, modo, { aspecto: this.camara.aspect, fov: FOV }, impacto);
 }

 /** A pintar en esa pared: el muñeco va a su puesto y la cámara se planta delante. null: la cámara vuelve detrás de él. `impacto`: con el extintor, a qué altura da el chorro. */
 crear(sitio: Sitio | null, ms = 500, impacto: number | null = null) {
  const c = this.calleActual;
  if (!sitio) {
   if (!this.creacion?.entra) return;
   this.alDejarDePintar?.();
   this.creacion.entra = false;
   this.quitarMarco();
   this.apuntarMano(null);
   this.lata?.guardar(sinMovimiento());
   if (this.creacion.vista) this.soltarChorro();
   // Con la patrulla encima, mirando a la pared no se podría echar a correr.
   const x = this.patrulla?.alerta ? this.patrulla.estado : null, viene = this.abajo ? (this.guardia?.v.teSigue ? this.guardia.v.agente.p : null) : x && (x.agentes[0]?.p ?? x.coche?.p);
   c.rumbo = viene ? rumboDeHuida(this.aqui(), c.p, this.creacion.puesto.rumbo, viene) : this.creacion.puesto.rumbo;
   c.cabeceo = this.inclina;
   this.lado = ladoLibre(this.aqui(), this.pies(), c.rumbo, 0, this.encuadre());
   return;
  }
  this.dejarDeCrear();
  this.dejarDePegar();
  this.dejarBici();
  this.ponerAgachado(false);
  // Al salir se vuelve al encuadre normal, aunque se viniera de mirar un póster recién pegado.
  this.transicion = null;
  this.giro = null;
  const de: Punto = [c.p[0], c.p[1]], modo = impacto === null ? undefined : modoPara(...huecoDetras(this.paraPintar(), sitio, de, this.jugador.y)), base = modo && this.puestoChorro(sitio, de, modo, impacto!), vista = base?.vista, puesto = base ?? this.puestoPara(sitio, de);
  const metros = Math.hypot(puesto.pies[0] - de[0], puesto.pies[1] - de[1]);
  this.creacion = { sitio, puesto, de, t: 0, s: sinMovimiento() ? 0 : Math.max(ms, (metros / 4) * 1000) / 1000, entra: true, vista, meta: vista, base, modo, mira: this.jugador.rumbo };
  this.ponerMarco(sitio);
  if (vista) this.cambiarLlevas(equipar(this.llevas), null); else this.lata?.sacar(this.pinta.color, this.pinta.grosor, sinMovimiento());
  this.prepararPatrulla();
  this.despertar();
 }

 /** Corre el encuadre del extintor: a la derecha y arriba, de −1 a 1. Con «reducir movimiento», sin suavizar. Devuelve si se ha movido. */
 moverEncuadre(dx: number, dy: number, dt: number): boolean {
  const c = this.creacion;
  if (!c?.vista || !c.meta || !c.base || !c.entra || c.t < 1) return false;
  const { sube, alcanza } = AJUSTES.extintor, paso = sube * dt, { u, v } = c.vista;
  const m = c.meta = moverVista(c.meta, c.sitio, c.base.cabe, dx * paso, dy * paso);
  const a = sinMovimiento() ? m : { u: hacia(u, m.u, alcanza, dt), v: hacia(v, m.v, alcanza, dt) };
  if (a.u === u && a.v === v) return false;
  const antes = c.puesto.mira;
  c.puesto = llevarVista(c.sitio, c.base, c.base.vista, a);
  // La mano va con la vista; si se está pintando, los controles la llevan después adonde cae el chorro.
  if (this.mano) this.apuntarMano(this.mano.map((x, i) => x + c.puesto.mira[i] - antes[i]) as Vec3);
  c.vista = a;
  return true;
 }
 /** Los mm del centro de la pieza al del encuadre: donde empieza el pincel del teclado. */
 centroEncuadre(): Punto { const c = this.creacion; return c?.vista ? [c.vista.u * 1000, (c.vista.v - c.sitio.y) * 1000] : [0, 0]; }

 /** La mirada de la cámara: adónde apunta el chorro. */
 get mirada(): Rayo { const { x, y, z } = this.camara.position, d = this.camara.getWorldDirection(new THREE.Vector3()); return { origen: [x, y, z], dir: [d.x, d.y, d.z] }; }

 /** Los bocetos que hay que enseñar en las paredes. `sitio`: solo hace falta si su pieza aún no tiene ningún trazo. `pintando`: el que se ve siempre. */
 proyectar(l: { id: string; boceto: Trazo[]; sitio?: Sitio }[], pintando: string | null) {
  this.proyectada = pintando;
  this.bocetos.poner(l.flatMap(({ id, boceto, sitio }) => { const s = this.piezas.sitioDe(id) ?? sitio; return s ? [{ id, boceto, sitio: s }] : []; }));
  this.bocetos.ver(this.modo === 'calle' ? this.calleActual.p : null, pintando, this.nivel());
  this.pedirDibujo();
 }
 /** Señala los cuadraditos que se salen del boceto de esa pieza; null, ninguno. */
 marcarFallos(id: string | null, celdas: number[]) { this.bocetos.fallos(id, celdas); this.pedirDibujo(); }

 /** Pone la zona vigilada de antes de recargar o de otra pestaña; null la quita. */
 vigilar(vigilada: Vigilada | null) {
  if (!vigilada && !this.patrulla) return;
  this.prepararPatrulla().retomar({ vigilada, espera: null });
  this.despertar();
 }

 /** Hace el coche o uno de los policías, escondido. Devuelve false si ya están todos. */
 private hacerAgentes(): boolean {
  if (!this.coche) { this.coche = new Coche(this.grafico.terreno, this.hondo); this.coche.grupo.visible = false; this.escena.add(this.coche.grupo); return true; }
  if (!this.helicoptero) { this.escena.add((this.helicoptero = new DibujoHelicoptero()).grupo); return true; }
  if (this.motos.length < 2) { const x = new Moto(this.alto); x.grupo.visible = false; this.escena.add(x.grupo); this.motos.push(x); return true; }
  if (!this.dibujoBicis && this.bicis.length) {
   this.dibujoBicis = new Bicis(this.bicis.length + AJUSTES.ajenos.maximo);
   this.dibujoBicis.poner(this.bicis, this.bicis[0].p, this.alto, null);
   this.dibujoBicis.grupo.visible = false;
   this.escena.add(this.dibujoBicis.grupo);
   return true;
  }
  if (this.policias.length >= 2 || !this.muneco) return false;
  const x = new Policia(this.muneco);
  x.grupo.visible = false;
  this.escena.add(x.grupo);
  this.policias.push(x);
  void x.muneco.reflejo;
  return true;
 }

 /**
  * Un paso de hacer, antes de bajar, todo lo que puede aparecer jugando: la patrulla, las primeras figuras de gente y una muestra
  * de los demás materiales. Lo que no esté en la escena al compilar se compila al verse, y son décimas de segundo parado.
  */
 private hacerFiguras(cerca: Punto): boolean {
  if (this.hacerAgentes()) return true;
  if (this.muneco && this.delBalcon === undefined) { this.hacerVecino(); return true; }
  // Los coches también: uno de cada silueta, que no se verá, para que sus programas no se compilen al cruzarse con el primero.
  if (this.conTrafico && !this.flota) {
   this.escena.add((this.flota = new Flota(this.grafico.terreno, AJUSTES.trafico.coches + 2, this.hondo)).grupo);
   this.flota.poner([0, 2].map(id => ({ id, p: cerca, rumbo: 0, velocidad: 0, modelo: 0 })), 0);
   this.flota.grupo.visible = false;
   return true;
  }
  if (this.muneco && this.libres.length + this.peatones.size < FIGURAS_PREVIAS) {
   const q = this.nuevoPeaton(this.libres.length);
   void q.muneco.reflejo;
   this.libres.push(q);
   return true;
  }
  if (this.muestras) return false;
  this.muestras = crearMuestras();
  this.escena.add(this.muestras);
  return true;
 }

 private ponerCalor(c: Calor) {
  const antes = this.calor;
  this.calor = c;
  if (c.nivel !== antes.nivel) this.alCalor?.(c);
 }
 /** Has terminado una pieza de `metros` pintados sin que te buscara la patrulla desde que la empezaste. */
 piezaLimpia(metros: number): void { this.ponerCalor(alTerminarLimpio(this.calor, metros)); }
 /** Has terminado una pared entera a chorro: se nota en la siguiente persecución. */
 paredPintada(): void { this.ponerCalor(alPintarPared(this.calor)); }
 private calentar(x: Patrulla) { x.calor = this.calor.nivel; x.conMotos = this.conMotos ?? efectos(this.calor.nivel).motos; }

 private prepararPatrulla(): Patrulla {
  this.patrulla ??= new Patrulla(this.mundo(), p => rutaHasta(this.red ??= crearRed(this.zona, this.mundo()), this.mundo(), salidaDe(this.mundo(), p) ?? p), Math.random, this.primeraPatrulla);
  while (this.hacerAgentes());
  this.calentar(this.patrulla);
  this.patrulla.esperandoPrestado = this.cebo.esperando;
  return this.patrulla;
 }

 /** Un fotograma de la gente: anda, te ve y decide. Devuelve si hace falta otro (hay gente cerca). */
 private avanzarGente(dt: number): boolean {
  const p = this.calleActual.p, abajo = this.enMetro;
  if (!this.muneco) return false;
  const x = this.transeuntes ??= new Transeuntes(this.conGente(), Math.random, null, Math.random);
  x.suerte = this.suerteTestigo;
  x.opinion = this.opinionFija;
  const libre = abajo ? null : this.patrulla?.soltar();
  if (libre && this.secreta !== null) { x.devolver(this.secreta, libre); this.secreta = null; }
  const pegando = !!this.posteres.mano || this.pegada?.t === 1; // de camino todavía no se le nota
  if (this.piezas.pintando || pegando) { this.delito = Math.max(this.delito, 1); this.delinquirEn(p); }
  if (pegando) this.obra = null;
  else if (this.piezas.pintando && this.creacion) this.obra = aPieDeCalle(this.creacion.sitio) ? obraDe(this.creacion.sitio) : null;
  this.piezas.pintando = false;
  this.delito = Math.max(0, this.delito - dt);
  const colado = this.colado && !this.caida;
  if (colado) this.delinquirEn(p);
  const e = this.patrulla?.estado, atento = abajo ? !this.guardia?.v.teSigue && !this.guardia?.v.avisado : !e || (this.patrulla!.libreDelTodo && !e.motos && !this.patrulla!.vetado(p));
  const pintando = !!this.creacion?.entra, obras = this.piezas.cerca(p, AJUSTES.gente.lejos).filter(o => esDelMetro(o.id) === abajo);
  if (this.obra && !pintando && !obras.some(o => o.id === this.obra!.id)) this.obra = null; // borrada
  // Con el extintor en las manos el delito se ve desde más lejos.
  const alcance = this.llevas.aparato?.estado === 'equipado' ? AJUSTES.gente.ve * AJUSTES.extintor.ve : undefined;
  // Solo hace falta saber dónde están tus piezas si hay alguien a quien le importen.
  const suyas = (rol: 'turista' | 'barrendero', ids: readonly string[]): ObraTuya[] => (!abajo && ids.length && x.gente.some(a => a.rol === rol) ? ids.flatMap(id => { const s = this.piezas.sitioDe(id); if (!s || !aPieDeCalle(s)) return []; const o = obraDe(s); return Math.hypot(o.p[0] - p[0], o.p[1] - p[1]) < AJUSTES.gente.lejos ? [{ ...o, id, pieza: id }] : []; }) : []);
  const sucesos = x.avanzar(dt, { gesto: this.gestual.emote, perseguido: this.perseguido || e?.fase === 'persecucion', amedias: abajo ? [] : this.aMedias.filter(o => Math.hypot(o.p[0] - p[0], o.p[1] - p[1]) < AJUSTES.gente.lejos) as readonly { id: string; p: Punto }[], tuyas: suyas('turista', this.deTuyas.fotos), borrables: suyas('barrendero', this.deTuyas.borrables), p, y: this.altura, delinque: this.delito > 0 || colado, agachado: this.agachado, atento, espera: !abajo && this.cebo.esperando, obra: this.obra, pintando, obras, alcance });
  for (const s of sucesos) {
   if (s.tipo === 'avisa' && abajo) this.guardia?.v.acudir(this.lugarDelito);
   else if (s.tipo === 'avisa') this.llamarA(this.lugarDelito, this.yDelito);
   if (s.tipo === 'foto') this.alFoto?.(s.pieza!);
   if (s.tipo === 'va-a-borrar' || s.tipo === 'borra') this.alBarrendero?.(s.tipo === 'borra' ? 'borra' : 'va', s.pieza!);
   if (s.tipo === 'escupe') { const { p: q, y, rumbo } = s.quien; this.escupitajos.lanzar([q[0] + Math.sin(rumbo) * 0.3, y + 1.5, q[1] + Math.cos(rumbo) * 0.3], s.blanco!); }
   if (s.tipo === 'secreta') { this.secreta = s.quien.id; if (this.prepararPatrulla().secreta(s.quien, [p[0], p[1]], this.altura)) this.fx?.secreta(); }
   if (s.tipo === 'llama' && !abajo) this.fx?.llaman(colado && !this.enAlto); // un tejado que asoma a un recinto no es suyo
  }
  const gente = x.gente;
  this.fx?.alTelefono(!abajo && gente.some(a => a.animo === 'llama'));
  for (const [id, q] of this.peatones) {
   if ((!abajo && id === this.secreta) || gente.some(a => a.id === id)) { q.grupo.visible = true; continue; }
   q.grupo.visible = false;
   this.peatones.delete(id);
   this.visor.olvidar(id);
   this.libres.push(q);
  }
  this.buscarBlanco(gente, dt);
  if ((this.conAlguien.mira -= dt) <= 0) {
   this.conAlguien.mira = 0.15;
   const hay = !this.creacion && !this.bici && !this.enAlto && !this.perseguido && e?.fase !== 'persecucion' && x.conQuien(p, this.calleActual.rumbo) !== null;
   if (hay !== this.conAlguien.hay) this.alCharla?.(this.conAlguien.hay = hay);
  }
  let nuevos = 1; // las figuras se hacen de una en una, para no parar la imagen
  for (const a of gente) {
   if (!this.peatones.has(a.id)) {
    const q = this.libres.pop() ?? (nuevos-- > 0 ? this.nuevoPeaton(a.id) : null);
    if (!q) continue;
    q.estrenar(a.id, a.rol);
    this.peatones.set(a.id, q);
   }
   this.ponerPeaton(this.peatones.get(a.id)!, a, dt);
  }
  this.carros?.poner(gente.flatMap(a => (a.carro && (a.rol === 'carrito' || a.rol === 'barrendero') && this.visor.ve(this.conGente(), CARRO - a.id, a.carro, dt) ? [{ rol: a.rol, carro: a.carro }] : [])));
  this.escupitajos.avanzar(dt);
  const vecino = this.avanzarVecino(dt, this.delito > 0 && !!this.creacion, atento, abajo);
  this.frases.poner([...vecino, ...gente.flatMap(a => (a.dicho && this.seOye(a) ? [{ id: a.id, p: a.p, y: a.y, dicho: a.dicho }] : []))], AJUSTES.publico.dura, this.camara, this.renderer, !sinMovimiento());
  this.alTestigo?.(atento ? x.testigo(p, this.agachado, this.altura, alcance) : null, sucesos);
  return true;
 }

 /** Los gatos que cruzan y los perros de la gente. `hondo`: desde el metro no se ven. Con «reducir movimiento» no salen gatos. */
 private avanzarBichos(dt: number, hondo: boolean): void {
  const d = this.bichos, m = this.mundo();
  if (!d || !this.muneco) return;
  if (hondo) { d.poner([], []); return; }
  const gatos = sinMovimiento() ? [] : (this.gatos ??= new Gatos(m)).avanzar(dt, this.jugador.p, p => this.visor.ve(m, DE_GATO, { p, y: alturaSuelo(m, p) }, 1), this.trafico?.coches ?? []);
  const perros = (this.transeuntes?.gente ?? []).flatMap(a => {
   const q = a.perro && this.peatones.get(a.id);
   if (!q?.grupo.visible) return [];
   const mano = q.muneco.hueso(a.perro!.lado > 0 ? 'manoD' : 'manoI').getWorldPosition(new THREE.Vector3());
   return [{ perro: a.perro!, mano: [mano.x, mano.y, mano.z] as [number, number, number] }];
  });
  d.poner(gatos.filter(g => this.visor.ve(m, DE_GATO - g.id, g, dt)), perros);
 }

 /** ¿Sale su frase? Si se le ve o, fuera de la pantalla, si está cerca y sin un edificio en medio. */
 private seOye(a: Transeunte): boolean {
  return this.peatones.get(a.id)?.grupo.visible ? this.opacidadEn(a) > 0.5 : this.veo(a.p, OIR, a.y, this.conGente());
 }

 /** Los demás jugadores: solo se dibujan. */
 private ponerAjenos(dt: number) {
  // sin conexión no hay nadie, y quien estuviera se va
  const x = this.patrulla, mios = x?.estado.agentes.flatMap(a => a.poli ?? []) ?? [];
  const vistos = this.vistos = this.relevo.unir(this.losDemas?.() ?? [], mios, dt, p => libre(this.mundo(), p));
  this.emparejar();
  this.hacerDeCebo(dt);
  this.avanzarRegaladas(dt);
  const esperaba = !this.ayuda.rellena;
  if (this.ayuda.avanzar(dt, this.jugador.p, vistos, p => this.veo(p, AJUSTES.ayuda.aviso), !!x?.alerta).avisa) this.alAyuda?.('persiguen');
  // Quien ayuda sin haber pintado aún no tiene patrulla que se las devuelva.
  if (esperaba && this.ayuda.rellena && !this.patrulla) {
   const l = rellenarLatas(this.latas, this.castigado, 'calma', [], !!this.atropello?.muere, false, huecoParaLatas(this.llevas));
   this.castigado = l.castigado;
   if (l.latas !== this.latas) this.alLatas?.(this.latas = l.latas);
  }
  if (!this.muneco || (!this.ajenos && !vistos.length)) return;
  if (!this.ajenos) this.escena.add((this.ajenos = new Ajenos(this.muneco, this.materiales.muneco)).grupo);
  // En el visor los transeúntes van por su número: los demás jugadores, por debajo de cero.
  const mirada: Mirada = {
   ve: (quien, a) => this.visor.ve(this.mundo(), -1 - quien, a, dt),
   // Todos empiezan en el mismo cruce y nadie choca: quien está dentro de ti no se dibuja.
   opaco: a => Math.min(this.opacidadEn(a), Math.max(0, Math.min(1, (Math.hypot(a.p[0] - this.jugador.p[0], a.p[1] - this.jugador.p[1]) - 0.4) / 0.4))),
   olvidar: quien => this.visor.olvidar(-1 - quien),
  };
  this.ajenos.poner(vistos, this.jugador.p, dt, mirada, this.socios, this.pies());
  if (!this.policiaAjena && !vistos.some(v => v.policia)) return;
  if (!this.policiaAjena) this.escena.add((this.policiaAjena = new PoliciaAjena(this.muneco, this.alto, () => new Coche(this.grafico.terreno, this.hondo))).grupo);
  this.policiaAjena.poner(vistos, this.jugador.p, dt, this.reloj, mirada, poli => this.ayuda.mareado(poli), this.camara, !sinMovimiento());
 }

 /** Si te ve pintar un policía de los que persiguen a otro, se le pide. */
 private hacerDeCebo(dt: number) {
  const x = this.patrulla, yo = this.jugador.p;
  const puedo = !!this.alPedirPoli && !this.abajo && !!this.creacion?.entra && !this.atropello && !this.reaparicion && (!x || x.libreDelTodo);
  const pide = this.cebo.avanzar(dt, puedo, () => quienMeVe(yo, this.vistos, p => this.veo(p, AJUSTES.cebo.ve), this.alto, q => this.retrasoDe?.(q) ?? Infinity, q => this.cebo.vetado(q)));
  if (pide) this.alPedirPoli!(pide.quien, pide.poli);
  if (!x) return;
  x.casa = this.cocheDe(this.deQuien);
  x.esperandoPrestado = this.cebo.esperando;
 }

 /** Dónde está el coche del que se bajó la policía de ese jugador, si se ve. */
 private cocheDe(quien: number | null): Punto | null {
  const x = this.vistos.find(v => v.quien === quien)?.policia?.vehiculos.find(v => v.clase === 'coche' && v.gesto === 'sin'); // con ellos dentro, ya se va
  return x ? [x.x, x.z] : null;
 }

 /** Esperando a saber si viene el policía de otro jugador: no es momento de irse a otra parte. */
 get esperaPoli(): boolean { return this.cebo.esperando; }

 /** Al jugador `de` lo ha visto pintar tu policía `poli`. Devuelve si se va a por él. */
 darPoli(de: number, poli: number): boolean {
  const a = this.modo === 'calle' ? this.patrulla?.ceder(poli, [this.tiro?.poli ?? null, ...this.regaladas.map(r => r.poli)]) : null;
  if (!a) return false;
  this.relevo.cedido(de, poli, { id: poli, x: a.p[0], y: a.y, z: a.p[1], rumbo: a.rumbo, gesto: 'corre', velocidad: Math.hypot(a.v[0], a.v[1]) });
  this.alAyuda?.('se-va');
  this.despertar();
  return true;
 }

 /** Lo que contesta `de`. Devuelve si el policía ya es tuyo. */
 recibirPoli(de: number, poli: number, si: boolean): boolean {
  if (this.cebo.contesta(de, poli, si) !== 'mio') return false;
  const v = this.vistos.find(q => q.quien === de)?.policia?.polis.find(q => q.id === poli), p = this.calleActual.p, x = this.prepararPatrulla();
  if (!v || !x.prestar(crearJugador(this.mundo(), [v.x, v.z], v.rumbo), poli, [p[0], p[1]], this.cocheDe(de), this.altura)) return false;
  this.deQuien = de;
  // Mientras contestaba te ha pillado un coche o te ha cogido un vigilante, o te has metido en el metro: llega y se va.
  if (this.atropello || this.reaparicion || this.cogido || this.abajo) x.abandonar(); else this.alAyuda?.('te-han-visto');
  this.despertar();
  return true;
 }

 /** Se ha cortado la conexión. */
 sinLosDemas(): void { this.cebo.vaciar(); this.relevo.vaciar(); if (this.patrulla) this.patrulla.esperandoPrestado = false; }

 /** Lo que ven de ti los demás jugadores; null si no estás en la calle. */
 get deMi(): DeMi | null {
  if (this.modo !== 'calle' || this.abajo) return null; // desde la calle se le vería andar por la acera de encima
  const j = this.jugador, [x, y, z] = this.pies();
  const gesto = this.atropello || this.caida > 0 ? 'suelo' : this.trepada || this.escalada ? 'trepa' : this.subida ? 'escalera' : this.cuerda && !(this.creacion?.entra && this.creacion.t >= 1) ? 'colgado' : this.bici && !this.paso ? this.gestoAlRodar(this.bici.cual) : this.creacion?.entra && this.creacion.t >= 1 ? 'pinta'
   : this.pegado || this.pegada ? 'pega' : j.estado === 'aire' ? 'aire' : this.agachado ? 'agachado' : this.gestual.emote ?? 'pie';
  // Señalando, a dónde: lo que gira la cámara desde el cuerpo y lo que sube.
  return { x, y, z, rumbo: j.rumbo, gesto, ...(gesto === 'senala' && { mira: escribirMira(j.rumbo, this.calleActual.rumbo, this.calleActual.cabeceo) }) };
 }

 /** El gesto de la rueda que tiene puesto, o null. */
 get emote(): Emote | null { return this.gestual.emote; }
 /** Por qué no se puede poner un gesto ahora, o null. Vacío: no, y no hay nada que contar. */
 get noGesticula(): keyof Textos['nota']['noGesticula'] | '' | null {
  if (this.modo !== 'calle' || this.volando || this.pegando || this.creacion || this.reaparicion) return '';
  return this.atropello || this.caida > 0 ? 'suelo' : this.bici || this.montando || this.paso ? 'bici' : this.trepa || this.cuerda ? 'ocupadas' : this.jugador.estado !== 'suelo' ? 'aire' : this.dibuja.meta || this.dibuja.k ? '' : null;
 }
 /** Pone un gesto de la rueda, o lo quita con null. Se mantiene hasta que se haga otra cosa. Devuelve si se ha puesto. */
 ponerEmote(cual: Emote | null): boolean {
  if (cual && this.noGesticula !== null) return false;
  // De pie y con las manos libres: se levanta, guarda la lata y deja lo del extintor.
  if (cual) { this.ponerAgachado(false); this.dejarLabor(); this.dejarDeCentrar(); this.lata?.guardar(sinMovimiento()); }
  this.gestual.poner(cual);
  this.despertar();
  return true;
 }
 /** Hay otro jugador a mano con quien chocar la mano. */
 get alguienCerca(): boolean { const [x, , z] = this.pies(); return this.vistos.some(v => Math.hypot(v.x - x, v.z - z) <= 3 && Math.abs(v.y - this.jugador.y) < 1); }

 /** Quién choca la mano con quién, uno mismo incluido; al empezar el propio, se dice. */
 private emparejar() {
  const yo = this.deMi, antes = this.socios.get(YO);
  this.socios = this.gestual.emote === 'choque' || this.vistos.some(v => v.gesto === 'choque') ? parejasDe(yo, this.vistos) : new Map();
  const con = this.socios.get(YO);
  if (con !== undefined && con !== antes) this.alChoque?.(this.vistos.find(v => v.quien === con)?.apodo ?? null);
 }

 /** El gesto de la rueda en este fotograma: se quita en cuanto se hace otra cosa; señalando, el cuerpo se vuelve si hace falta, y chocando, busca la mano del otro. */
 private avanzarEmote(o: Orden, dt: number) {
  const g = this.gestual, j = this.jugador, c = this.calleActual;
  if (g.emote && !sigueEmote({
   mueve: !!(o.dir[0] || o.dir[1]), salta: o.saltar, enAire: j.estado !== 'suelo', agachado: this.agachado, pinta: !!this.creacion, pega: !!this.pegado || !!this.pegada || this.posteres.bloquea,
   bici: !!this.bici || !!this.montando || !!this.paso, trepa: this.trepa, cuelga: !!this.cuerda, caido: !!this.atropello || this.caida > 0 || !!this.reaparicion || this.cogido,
   lata: !!this.tiro, labor: !!this.labor, sentado: !!this.dibuja.meta || this.dibuja.k > 0,
  })) g.poner(null);
  if (g.emote === 'senala') {
   // Más allá de lo que da el brazo, se vuelve el cuerpo entero hacia donde se mira.
   const giro = Math.atan2(Math.sin(c.rumbo - j.rumbo), Math.cos(c.rumbo - j.rumbo)), sobra = giro - Math.max(-SENALA.deLado, Math.min(SENALA.deLado, giro));
   j.rumbo += sinMovimiento() ? sobra : Math.max(-4 * dt, Math.min(4 * dt, sobra));
  }
  const con = g.emote === 'choque' ? this.socios.get(YO) : undefined, v = con === undefined ? undefined : this.vistos.find(q => q.quien === con);
  g.avanzar(dt, { mira: { giro: Math.atan2(Math.sin(c.rumbo - j.rumbo), Math.cos(c.rumbo - j.rumbo)), alto: c.cabeceo }, socio: v ? [v.x, v.y, v.z] : null });
 }

 private gestoAlRodar(cual: number): Muestra['gesto'] { const c = this.bicis[cual].clase; return c === 'banana' || c === 'pina' ? c : 'bici'; }

 /** La policía que tienes encima, para contársela a los demás; null si no hay o no estás en la calle. */
 get miPolicia(): FotoPolicia | null { return this.modo === 'calle' && this.patrulla ? fotoPolicia(this.patrulla.estado, this.alto) : null; }

 private hacerVecino(): void {
  const b = this.zona.id === 'malasana' ? balconDelVecino(this.zona, this.mundo()) : null;
  if (!b) { this.delBalcon = null; return; }
  const figura = this.nuevoPeaton(AJUSTES.vecino.figura), obra = crearBalcon(figurasDe(this.muneco!), b);
  this.escena.add(obra);
  this.delBalcon = { v: new DelBalcon(b), figura, obra, t: 0, chilla: 0 };
 }

 /** El vecino, a lo suyo. Devuelve si está chillando algo que se oiga. */
 private avanzarVecino(dt: number, pintando: boolean, atento: boolean, abajo: boolean): { id: number; p: Punto; y: number; dicho: Dicho }[] {
  const x = this.delBalcon;
  if (!x) return [];
  const { v, figura } = x, { balcon: b } = v, lejos = Math.hypot(b.p[0] - this.jugador.p[0], b.p[1] - this.jugador.p[1]);
  x.obra.visible = lejos <= AJUSTES.vecino.seVe;
  if (abajo || lejos > AJUSTES.vecino.seVe) { figura.grupo.visible = false; return []; }
  const o = pintando && this.creacion && aPieDeCalle(this.creacion.sitio) ? obraDe(this.creacion.sitio) : null;
  for (const que of v.avanzar(dt, { p: this.jugador.p, pintas: o, atento })) {
   if (que === 'grita') this.transeuntes?.alertar(b.p, AJUSTES.vecino.oyen); else this.llamarA(this.lugarDelito, this.yDelito);
   this.alVecino?.(que);
  }
  const { estado, rumbo, telefono, dicho } = v.vecino, p: Punto = [b.p[0] + b.normal[0] * PIES, b.p[1] + b.normal[1] * PIES];
  x.t += sinMovimiento() ? 0 : dt;
  x.chilla = Math.max(0, Math.min(1, x.chilla + (estado === 'grita' && dicho ? 4 : -4) * dt));
  figura.grupo.visible = this.visor.ve(this.mundo(), VECINO, { p: [b.p[0] + b.normal[0], b.p[1] + b.normal[1]], y: b.y }, dt);
  if (figura.grupo.visible) figura.poner({ p, y: b.y, rumbo, v: [0, 0], vy: 0, estado: 'suelo', t: x.t, telefono, animo: estado === 'llama' ? 'llama' : estado === 'asomado' || dicho ? 'pasea' : 'visto', asoma: { t: x.t, chilla: x.chilla } }, dt, this.camara, !sinMovimiento());
  return dicho ? [{ id: VECINO, p, y: b.y, dicho }] : [];
 }

 private nuevoPeaton(numero: number): Peaton {
  const q = new Peaton(this.muneco!, numero);
  q.grupo.visible = false;
  this.escena.add(q.grupo);
  return q;
 }

 private ponerPeaton(q: Peaton, a: Parameters<Peaton['poner']>[0], dt: number) {
  // Quien no se ve no se dibuja ni mueve la figura; andar y mirar es cosa de Transeuntes.
  if (!this.visor.ve(this.conGente(), q.numero, a, dt)) { q.grupo.visible = false; return; }
  const cae = a.animo === 'caido' || !!a.tirado;
  q.poner(a, dt, this.camara, !sinMovimiento(), this.fisicaDe(q, cae));
  if (cae) this.dejarCuerpo(q, a, (p, rumbo) => (a.tirado ? this.patrulla?.yace(0, p, rumbo) : this.transeuntes?.yace(a.id!, p, rumbo)));
  q.opacidad(this.opacidadEn(a));
 }

 /** Con qué cae `q`: con física, salvo con «reducir movimiento» o si ya hay bastantes cayendo. */
 private fisicaDe(q: Peaton | Policia, cae: boolean): Alrededor | undefined {
  if (!cae || sinMovimiento()) return undefined;
  const otros = [...this.peatones.values(), ...this.policias].filter(o => o !== q && o.cuerpo?.moviendose).length;
  return q.cuerpo || otros < AJUSTES.topar.cuerpos ? this.dondeCaer : undefined;
 }
 /** Quien ha caído está donde ha quedado su cuerpo. */
 private dejarCuerpo(q: Peaton | Policia, a: { p: Punto }, yace: (p: Punto, rumbo: number) => void) { const c = q.cuerpo; if (c) yace(apartar(this.conGente(), a.p, c.p, 0.3), c.rumbo); }

 /** Lo opaco que se ve alguien según lo cerca que esté de la cámara. */
 private opacidadEn(a: { p: Punto; y: number }): number {
  const { x, y, z } = this.camara.position;
  let tapa = 1;
  // Al pintar, quien pasa por delante no tapa la pared. De lejos cabe mucha gente en medio, y también la policía que viene: esa no desaparece del todo.
  const mira = this.creacion?.entra && this.creacion.sitio;
  if (mira && entreMedias(this.camara.position, deZona(mira, ...this.centroEncuadre()), a.p, 1.6)) tapa = this.creacion!.vista ? AJUSTES.extintor.camara.tapa : 0;
  return Math.min(tapa, opacidad(Math.hypot(x - a.p[0], z - a.p[1], Math.max(0, y - a.y - 1.6))));
 }

 private soltarChorro() { this.cambiarLlevas(colgar(this.llevas)); this.alSoltarChorro?.(); }

 private dejarDeCrear() {
  if (this.creacion) this.brazo.apuntar(null);
  // Si se iba ya de la pared, la lata acaba de guardarse sola; si no (se sube al mapa, lo atropellan), desaparece.
  if (this.creacion?.entra) { this.alDejarDePintar?.(); this.lata?.quitar(); if (this.creacion.vista) this.soltarChorro(); }
  this.creacion = null;
  this.boquilla?.quitar();
  this.quitarMarco();
 }

 /** Adónde se ha girado la cámara para pegar. */
 private mirado: Punto | null = null;

 /** Mientras se pinta o se pega, una reja entre la cámara y la pared no se dibuja: taparía lo que se hace. */
 private verRejas(si: boolean) { for (const x of this.grafico.raiz.children) if (x.name === 'rejas') x.visible = si; }

 /** El borde de lo que se puede pintar. */
 private ponerMarco(sitio: Sitio) {
  this.quitarMarco();
  const { centro, normal } = enMundo(sitio.tramo, sitio.s, sitio.y, SEPARACION);
  this.marco = crearMarco(medidas(sitio));
  const { camara } = this.creacion!.puesto;
  this.verRejas(!rejaDelante(this.aqui(), [camara[0], camara[2]], [centro[0], centro[2]], medidas(sitio).ancho / 2));
  this.marco.position.set(...centro);
  this.marco.rotation.y = Math.atan2(normal[0], normal[1]);
  this.escena.add(this.marco);
  ponerCorte(corteDe(sitio));
 }

 private quitarMarco() {
  this.verRejas(true);
  if (!this.creacion) despejar(0); // saliendo de pintar se va con la cámara (colocarCamaraCalle)
  this.ponerPincel(null);
  if (!this.marco) return;
  this.escena.remove(this.marco);
  this.marco.geometry.dispose();
  (this.marco.material as THREE.Material).dispose();
  this.marco = null;
 }

 /** Lleva al muñeco a su puesto (o la cámara de vuelta). Devuelve a qué velocidad va andando, para animarlo. */
 private avanzarCreacion(dt: number): number {
  const c = this.creacion;
  if (!c) return 0;
  const antes = c.t;
  c.t = Math.max(0, Math.min(1, c.t + (c.s > 0 ? dt / c.s : 1) * (c.entra ? 1 : -1)));
  if (!c.entra) { if (c.t <= 0) this.creacion = null; return 0; }
  if (antes >= 1) return c.vista ? 0 : this.seguirTrazada(c.sitio, dt); // con el extintor no se anda
  const n = c.sitio.tramo.normal, velocidad = this.acercarse(c, c.puesto.pies, c.puesto.rumbo), p = this.jugador.p;
  if (c.vista) { const falta = c.puesto.rumbo - c.mira!; this.jugador = { ...this.jugador, rumbo: c.mira! + Math.atan2(Math.sin(falta), Math.cos(falta)) * suave(c.t) }; }
  // Ya en su sitio, el brazo se levanta hacia el borde de la zona que le queda a mano, listo para pintar.
  if (c.t >= 1) {
   const { x, y, z } = deZona(c.sitio, ...this.centroEncuadre()), centro: Vec3 = [x, y, z];
   if (c.vista) { this.apuntarMano(centro); return velocidad; }
   const lado = Math.sign((p[0] - centro[0]) * n[1] - (p[1] - centro[2]) * n[0]);
   this.apuntarMano([centro[0] + n[1] * lado * LISTO, centro[1], centro[2] - n[0] * lado * LISTO]);
  }
  return velocidad;
 }

 /** Con el muñeco ya en la pared: anda de lado detrás de la mano. Devuelve a qué velocidad va. */
 private seguirTrazada(sitio: Sitio, dt: number): number {
  const mano = this.mano && aZona(sitio, new THREE.Vector3(...this.mano));
  if (!mano || dt <= 0) return 0;
  const { p } = this.jugador, { centro } = enMundo(sitio.tramo, sitio.s, sitio.y, 0), n = sitio.tramo.normal;
  const x = (p[0] - centro[0]) * n[1] - (p[1] - centro[2]) * n[0];
  // Asomado a un tejado está al otro lado de la pared: su derecha es la izquierda de la zona.
  const cara = (p[0] - centro[0]) * n[0] + (p[1] - centro[2]) * n[1] < 0 ? -1 : 1, d = cara * pasoLateral(cara * x, (cara * mano[0]) / 1000, dt) - x, alto = this.tejadoQuePisa;
  if (!d) return 0;
  const q = moverCuerpo(this.aqui(), p, [n[1] * d, -n[0] * d], this.jugador.y);
  if (alto !== undefined && Math.abs(alturaPiso(this.aqui(), q, this.jugador.y) - alto) > AJUSTES.vertical.apoyo) return 0; // ahí se acaba el tejado
  this.jugador = { ...this.jugador, p: q, y: this.yPintando(sitio) ?? alturaPiso(this.aqui(), q, this.jugador.y) };
  return Math.hypot(q[0] - p[0], q[1] - p[1]) / dt;
 }

 /** Pone al muñeco donde toca de camino a `pies` y, al llegar, mirando hacia `rumbo`. Devuelve a qué velocidad va. */
 private acercarse(c: { de: Punto; t: number; s: number }, pies: Punto, rumbo: number): number {
  const k = suave(c.t), dx = pies[0] - c.de[0], dz = pies[1] - c.de[1], metros = Math.hypot(dx, dz);
  const p: Punto = [c.de[0] + dx * k, c.de[1] + dz * k], llega = c.t >= 1 || metros < 0.3;
  this.jugador = { ...this.jugador, p, y: this.cuerda && this.creacion ? this.jugador.y + (this.yPintando(this.creacion.sitio)! - this.jugador.y) * k : alturaPiso(this.aqui(), p, this.jugador.y), cima: undefined, v: [0, 0], rumbo: llega || this.cuerda ? rumbo : Math.atan2(dx, dz) };
  return llega || this.cuerda ? 0 : metros / c.s;
 }

 /** El muñeco va a la pared y pega el póster: la mano lleva la brocha, baja el papel y lo alisa. */
 private avanzarPegado(dt: number): number {
  const c = this.pegado;
  if (!c) return 0;
  if (c.t < 1) {
   c.t = Math.min(1, c.t + (c.s > 0 ? dt / c.s : 1));
   const n = c.sitio.tramo.normal, velocidad = this.acercarse(c, c.pies, Math.atan2(-n[0], -n[1]));
   if (c.t < 1) return velocidad;
   this.posteres.empezar();
   this.mirarA(enMundo(c.sitio.tramo, c.sitio.s, c.sitio.y, 0).centro, encuadrePared(this.camara.aspect));
  }
  this.brazo.apuntar(this.posteres.mano);
  if (!this.posteres.bloquea) this.pegado = null;
  return 0;
 }

 /** El muñeco va al objeto, lleva la mano al sitio y la pegatina aparece bajo ella. */
 private avanzarPegatina(dt: number): number {
  const c = this.pegada;
  if (!c) return 0;
  if (c.t < 1) {
   c.t = Math.min(1, c.t + (c.s > 0 ? dt / c.s : 1));
   const velocidad = this.acercarse(c, c.pies, Math.atan2(c.punto[0] - c.pies[0], c.punto[2] - c.pies[1]));
   if (c.t < 1) return velocidad;
   this.mirarA(c.punto, encuadreObjeto(this.camara.aspect, Math.hypot(c.punto[0] - c.pies[0], c.punto[2] - c.pies[1])));
   this.brazo.apuntar(c.punto);
   return 0;
  }
  const antes = c.ms;
  c.ms += dt * 1000;
  if (antes < TIEMPOS_PEGATINA.aparece && c.ms >= TIEMPOS_PEGATINA.aparece) this.pegatinas.mostrar();
  if (c.ms >= TIEMPOS_PEGATINA.gesto) { this.pegada = null; this.brazo.apuntar(null); }
  return 0;
 }

 /** Deja al muñeco libre; si iba de camino, el póster o la pegatina se pegan sin él. */
 private dejarDePegar() {
  if (this.pegada) { this.pegada = null; this.brazo.apuntar(null); this.pegatinas.mostrar(); }
  if (!this.pegado) return;
  this.pegado = null;
  this.brazo.apuntar(null);
  this.posteres.empezar();
 }

 /** Le hablas a quien tengas delante. */
 hablar(): boolean {
  const x = this.transeuntes, id = x?.conQuien(this.calleActual.p, this.calleActual.rumbo) ?? null;
  return id !== null && !!x!.hablar(id);
 }

 /** A quién de la gente iría la lata. */
 private aTiro(gente: readonly Transeunte[]): Transeunte | null {
  const p = this.jugador.p;
  return blancoDe(p, this.calleActual.rumbo, gente, q => this.veo(q, AJUSTES.latas.alcance, undefined, this.conGente()));
 }

 /** El policía de otro al que iría la lata. */
 private deOtro() { return blancoAjeno(this.jugador.p, this.vistos, p => this.veo(p, AJUSTES.latas.alcance), k => this.ayuda.mareado(k)); }

 /** Dice, unas veces por segundo, si hay a quién tirarle una lata. Tarda un poco en decir que no, para que el botón no parpadee. */
 private buscarBlanco(gente: readonly Transeunte[], dt: number) {
  const b = this.aQuien;
  b.queda -= dt;
  if ((b.mira -= dt) > 0) return;
  b.mira = 0.15;
  const a = this.aTiro(gente), que = !this.enMetro && this.deOtro() ? 'ajeno' : !a ? null : a.animo === 'llama' || a.animo === 'visto' ? 'testigo' : 'gente';
  if (que) b.queda = 0.8;
  if (que === b.dicho || (!que && b.queda > 0)) return;
  this.alBlanco?.(b.dicho = que);
 }

 /**
  * Tira una lata. En una persecución, al policía más cercano de los que te siguen a pie, si lo ves y está a tiro: lo deja aturdido un rato.
  * Si no hay ninguno, a uno de los que persiguen a otro jugador; y si tampoco, a la gente: primero a quien llama o te ha visto.
  * Dice qué ha pasado: lanzada, que no hay nadie a tiro, que no quedan latas o que ahora no se puede.
  */
 lanzarLata(): 'lanzada' | 'nadie' | 'sin-latas' | 'no' {
  const x = this.patrulla, e = x?.estado, l = AJUSTES.latas, p = this.jugador.p;
  if (!this.muneco || this.modo !== 'calle' || this.reaparicion || this.atropello || this.trepa || this.caida > 0 || this.creacion || this.tiro || this.entreTiros > 0) return 'no';
  if (this.latas <= 0) return 'sin-latas';
  let k = -1, cerca = Infinity;
  if (!this.enMetro && e?.fase === 'persecucion') e.agentes.forEach((a, i) => { const d = Math.hypot(a.p[0] - p[0], a.p[1] - p[1]); if (!a.aturdido && d < cerca && this.veo(a.p, l.alcance, a.y)) { k = i; cerca = d; } });
  const ajeno = k < 0 && !this.enMetro ? this.deOtro() : null, quien = k < 0 && !ajeno ? this.aTiro(this.transeuntes?.gente ?? []) : null, a = ajeno ?? quien ?? e?.agentes[k];
  if (!a) return 'nadie';
  if (this.labor) this.cambiarLlevas(this.llevas, null); // el brazo que la tira es el que lleva la válvula o el bote
  if (k < 0) cerca = Math.hypot(a.p[0] - p[0], a.p[1] - p[1]);
  const s = Math.max(0.25, cerca / l.velocidad);
  this.tiro = { t: -TOMA_IMPULSO, s, poli: e?.agentes[k]?.poli ?? null, id: quien?.id ?? null, ajeno, de: null, a: new THREE.Vector3(a.p[0], a.y + 1.3, a.p[1]) };
  this.entreTiros = l.entre;
  this.alLatas?.(--this.latas);
  // Se dice ya: en su pantalla la lata tarda lo mismo en llegar.
  if (ajeno) { this.ayuda.tirada(); this.alTirarA?.(ajeno.quien, ajeno.poli); }
  this.alSonido?.('lanza', 1, 0);
  if (!this.proyectil) { this.proyectil = new Lata(figurasDe(this.muneco).cosas); this.escena.add(this.proyectil.grupo); }
  this.proyectil.sacar(this.pinta.color, this.pinta.grosor, true);
  this.despertar();
  return 'lanzada';
 }

 /** La lata tirada: sale de la mano, vuela dando vueltas y, al llegar, da o no da. */
 private avanzarTiro(dt: number) {
  this.entreTiros = Math.max(0, this.entreTiros - dt);
  const t = this.tiro, lata = this.proyectil?.grupo;
  if (!t || !lata) return;
  t.t += dt;
  if (t.t < 0) return;
  if (!t.de) { const mano = this.muneco!.hueso('manoD'); mano.updateWorldMatrix(true, false); t.de = new THREE.Vector3().setFromMatrixPosition(mano.matrixWorld); }
  // Va a por él aunque se mueva: lo que cuesta es verlo, tenerlo a tiro y que queden latas.
  const suyo = t.ajeno && this.vistos.find(v => v.quien === t.ajeno!.quien)?.policia?.polis.find(x => x.id === t.ajeno!.poli);
  const va = t.ajeno ? suyo && { p: [suyo.x, suyo.z] as Punto, y: suyo.y } : t.id === null ? this.patrulla?.estado.agentes.find(x => x.poli === t.poli) : this.transeuntes?.gente.find(a => a.id === t.id);
  if (va) t.a.set(va.p[0], va.y + 1.3, va.p[1]);
  if (this.lanzada(lata, t.de, t.a, t.t, t.s)) return;
  const l = AJUSTES.latas;
  this.tiro = null;
  if (t.ajeno) {
   if (va) this.ayuda.acertar(t.ajeno.poli, this.retrasoDe?.(t.ajeno.quien) ?? 2300);
   this.alSonido?.(va ? 'golpe' : 'rueda', 1, 0);
   this.alLatazo?.(!!va);
   return;
  }
  if (t.id !== null) {
   const largo = Math.hypot(t.a.x - t.de.x, t.a.z - t.de.z) || 1, r = va ? this.transeuntes!.lata(t.id, [(t.a.x - t.de.x) / largo, (t.a.z - t.de.z) / largo]) : null;
   this.alSonido?.(r ? 'golpe' : 'rueda', 1, 0);
   if (r) this.golpeado(r.que, 'lata', r.olvida); else this.alLatazo?.(false);
   return;
  }
  const a = va, da = !!a && Math.hypot(a.p[0] - t.a.x, a.p[1] - t.a.z) < l.radio && this.patrulla!.aturdirA(t.poli!, l.aturde);
  this.alSonido?.(da ? 'golpe' : 'rueda', 1, 0);
  this.alLatazo?.(da);
 }

 /** Una lata por el aire a los `t` segundos de salir, dando vueltas. Devuelve si aún no ha llegado. */
 private lanzada(lata: THREE.Object3D, de: THREE.Vector3, a: THREE.Vector3, t: number, s: number): boolean {
  const u = Math.min(1, t / s), largo = de.distanceTo(a);
  lata.position.lerpVectors(de, a, u);
  lata.position.y += 4 * (0.3 + 0.05 * largo) * u * (1 - u);
  lata.rotation.set(t * 16, Math.atan2(a.x - de.x, a.z - de.z), 0, 'YXZ');
  return lata.visible = u < 1;
 }

 /** El jugador `de` le ha tirado una lata a tu policía `poli`: sale de donde se le ve. */
 recibirLata(de: number, poli: number): void {
  const e = this.patrulla?.estado, a = e?.fase === 'persecucion' ? e.agentes.find(x => x.poli === poli) : undefined, q = this.vistos.find(v => v.quien === de);
  if (!this.muneco || this.modo !== 'calle' || !a || a.aturdido || !q || !valeLata([q.x, q.z], a.p)) return;
  let lata = this.latasLibres.pop();
  if (!lata) { lata = new Lata(figurasDe(this.muneco).cosas); this.escena.add(lata.grupo); }
  lata.sacar(this.pinta.color, this.pinta.grosor, true);
  this.regaladas.push({ t: 0, s: Math.max(0.25, Math.hypot(q.x - a.p[0], q.z - a.p[1]) / AJUSTES.latas.velocidad), poli, de: new THREE.Vector3(q.x, q.y + 1.4, q.z), a: new THREE.Vector3(a.p[0], a.y + 1.3, a.p[1]), lata });
  this.despertar();
 }

 private avanzarRegaladas(dt: number) {
  this.regaladas = this.regaladas.filter(x => {
   const a = this.patrulla?.estado.agentes.find(y => y.poli === x.poli);
   if (a) x.a.set(a.p[0], a.y + 1.3, a.p[1]);
   if (this.lanzada(x.lata.grupo, x.de, x.a, x.t += dt, x.s)) return true;
   this.latasLibres.push(x.lata);
   const da = !!this.patrulla?.aturdirA(x.poli, AJUSTES.latas.aturde);
   this.alSonido?.(da ? 'golpe' : 'rueda', 1, 0);
   if (da) this.alAyuda?.('te-ayudan');
   return false;
  });
 }

 private nuevasLatasCalle(): LatasCalle {
  const x = new LatasCalle(this.mundo(), Math.random);
  x.alSuelo = () => this.alSonido?.('rueda', 0.6, 0);
  return x;
 }

 /** Las latas de la calle: aparecen, se cogen al pasar a pie por encima y, si no caben, se cae una. Devuelve si hace falta otro fotograma. */
 private avanzarLatasCalle(dt: number): boolean {
  const m = this.mundo(), j = this.jugador, d = this.dibujoLatas;
  if (!d) return false;
  const x = this.latasCalle ??= this.nuevasLatasCalle(), coge = j.estado === 'suelo' && this.manosLibres && !this.enAlto;
  const seVeria = (p: Punto) => Math.hypot(p[0] - j.p[0], p[1] - j.p[1]) < AJUSTES.latasCalle.lejos && this.veo(p, AJUSTES.latasCalle.lejos);
  if (x.avanzar(dt, j.p, coge, seVeria)) {
   const r = alLlegar(this.latas, huecoParaLatas(this.llevas));
   this.latas = r.latas;
   if ((this.sobra = r.cae)) x.caer([j.p[0], j.p[1]], j.rumbo, sinMovimiento());
   this.alSonido?.('guardar', 0.6, 0);
   this.alLatas?.(r.latas); this.alCogerLata?.(r.latas, r.cae);
  }
  d.poner(x.latas.filter(l => this.visor.ve(m, -200 - l.id, l, dt)));
  this.avanzarCosas(dt, coge && !this.abajo, seVeria);
  return this.sobra || x.latas.some(l => l.cae);
 }

 // ---------- el extintor de pintura ----------

 /** Nada entre manos: ni montado, ni trepando, ni pintando o pegando, ni caído. */
 private get manosLibres(): boolean { return !this.bici && !this.trepa && !this.paso && !this.creacion && !this.pegado && !this.pegada && !this.atropello && !this.caida && !this.reaparicion; }

 /** El extintor: colgado a la izquierda de la cadera, por debajo de la mochila, o en la mano izquierda mientras se pinta (la derecha apunta). */
 private ponerACuestas() {
  const m = this.aCuestas, mano = this.llevas.aparato?.estado === 'equipado';
  if (!m) return;
  this.verACuestas();
  if (this.labor) return; // lo lleva ponerEnManos, en cada fotograma
  this.manos?.quitar();
  this.muneco!.hueso(mano ? 'manoI' : 'pelvis').add(m);
  if (mano) enLaManoI(m, MANETA * AJUSTES.extintor.tamanoExtintor); else { m.position.set(...AJUSTES.extintor.cadera); m.rotation.set(0, 0, 0); }
 }

 /** Con el cuaderno se encoge al sentarse y no se ve hasta levantarse: se hundiría en la acera y pasaría por delante de la cámara. */
 private verACuestas() {
  const m = this.aCuestas;
  if (!m) return;
  const e = 1 - this.dibuja.k / 0.3;
  m.visible = loLlevas(this.llevas) && e > 0;
  if (!this.labor) m.scale.setScalar(AJUSTES.extintor.tamanoExtintor * (e > 0 ? e : 1)); // montándolo o cargándolo, el tamaño lo lleva ManosExtintor
 }

 /** `p`, o montando o cargando el extintor. Al empezar elige de qué lado se pone: hacia la derecha, o en una pantalla de pie, donde están los botones, hacia la izquierda; y si ahí no hay sitio, al otro. */
 private poseDeLabor(p: PoseMuneco): PoseMuneco {
  const x = this.labor;
  if (!x) return p;
  if (!x.t) {
   const m = this.aqui(), en = this.jugador.p, camara = this.calleActual.rumbo, PARED = AJUSTES.extintor.animacion.pared;
   const cabe = (lado: 1 | -1) => { const a = rumboLabor(0.5, 0, camara, lado); return libre(m, [en[0] + PARED * Math.sin(a), en[1] + PARED * Math.cos(a)]); };
   const mejor = this.camara.aspect < 1 ? -1 : 1, lado = cabe(mejor) || !cabe(-mejor as 1 | -1) ? mejor : (-mejor as 1 | -1);
   this.perfil = { k: 0, camara, lado };
  }
  const quieto = sinMovimiento(), k = this.perfil.k = avanceVisto(avanceLabor(x).hecho, quieto);
  return poseLabor(quieto && k > 0 ? poseReposo(9) : p, x.que, k, this.perfil.lado); // fija del todo: ni respira
 }

 /** `p`, o lo que le falte para llegar a ella tras cancelar. */
 private salirDeLabor(p: PoseMuneco, dt: number): PoseMuneco {
  if (this.salida) { if (this.salida.avanzar(dt)) p = this.salida.pose(p); else this.salida = null; }
  if (this.labor) this.perfil.pose = p;
  return p;
 }

 /** Con la labor en marcha, el extintor delante y la válvula o el bote en la mano que trabaja. */
 private ponerEnManos(): void {
  if (!this.labor || !this.muneco || !this.aCuestas) return;
  (this.manos ??= new ManosExtintor(this.muneco, this.aCuestas)).poner(this.labor.que, this.perfil.k, this.perfil.lado, this.pinta?.color);
 }

 private cambiarLlevas(l: Llevas, x: Labor | null = this.labor): void {
  const pose = this.labor && this.perfil?.pose;
  // Cancelada a medias (también al moverse, que la pone a cero): se levanta desde donde estaba.
  if (this.labor && this.perfil?.k > 0 && !(x && x.t >= this.labor.t)) {
   if (pose && !sinMovimiento()) this.salida = new SalidaLabor(pose, this.muneco!.grupo.rotation.y + Math.PI / 2);
   this.perfil.k = 0;
  }
  this.llevas = l; this.labor = x;
  this.ponerACuestas();
  this.alLlevas?.(l, x);
 }

 private nuevasCosas(cosas: THREE.Material): Cosas {
  const m = this.mundo(), C = AJUSTES.latasCalle, E = AJUSTES.extintor, valvulas = sitiosValvula(m).map((x, i) => dePie(m, x, i));
  const dibujo = (forma: THREE.BufferGeometry, name: string, c: typeof C) => { const d = new DibujoLatas(cosas, forma, c); d.malla.name = name; this.escena.add(d.malla); return d; };
  const r: Cosas = {
   valvulas: new Fijas(valvulas, E.vuelve), botes: new LatasCalle(m, Math.random, E.botesCalle), extintores: null,
   dibujoValvulas: dibujo(formaValvula(), 'valvulasCalle', { ...C, maximo: Math.max(1, valvulas.length), tamano: E.tamanoValvula }), dibujoBotes: dibujo(formaBote(), 'botesCalle', E.botesCalle),
   dibujoExtintores: dibujo(formaExtintor(true), 'extintoresCalle', { ...C, maximo: E.sitios + 1, tamano: E.tamanoExtintor }), // y el tuyo, si lo dejas
  };
  // Buscar dónde van cuesta décimas de segundo: una vez, con la calle ya en marcha y cuando el navegador esté libre.
  const buscar = () => { if (this.destruida) return; r.extintores = new Fijas(medido('extintores', () => sitiosExtintor(m)).map((x, i) => dePie(m, x, i)), E.vuelve); if (this.modo === 'calle') this.despertar(); };
  if (typeof requestIdleCallback === 'function') requestIdleCallback(buscar, { timeout: 4000 }); else setTimeout(buscar, 1000);
  return r;
 }

 /** Las válvulas, los botes y los extintores de la calle, y el tuyo si lo has dejado: se cogen al pasar por encima si caben. */
 private avanzarCosas(dt: number, coge: boolean, seVeria: (p: Punto) => boolean): void {
  if (!this.muneco) return;
  const m = this.mundo(), { p } = this.jugador, x = this.cosas ??= this.nuevasCosas(figurasDe(this.muneco).cosas), { alcance, seVa } = AJUSTES.latasCalle, lejos = (q: Punto) => Math.hypot(q[0] - p[0], q[1] - p[1]);
  const alCoger = (que: 'valvula' | 'bote' | 'extintor', l: Llevas) => { this.alSonido?.('guardar', 0.6, 0); this.cambiarLlevas(l); this.alCogerCosa?.(que, true); };
  const v = x.valvulas.avanzar(dt, p, coge, seVeria);
  if (v !== null) {
   if (cabe(this.latas, this.llevas, 'valvula')) alCoger('valvula', coger(this.latas, this.llevas, 'valvula'));
   else { x.valvulas.devolver(v); this.alCogerCosa?.('valvula', false); }
  }
  const cabeBote = cabe(this.latas, this.llevas, 'bote');
  if (x.botes.avanzar(dt, p, coge && cabeBote, seVeria)) alCoger('bote', coger(this.latas, this.llevas, 'bote'));
  const noCabe = coge && !cabeBote && x.botes.latas.some(l => lejos(l.p) <= alcance);
  if (noCabe && !this.noCabeBote) this.alCogerCosa?.('bote', false);
  this.noCabeBote = noCabe;
  if (this.llevas.aparato) {
   const r = recoger(this.llevas, p, this.lejosDelSuyo, coge);
   this.lejosDelSuyo = r.lejos;
   if (r.l !== this.llevas) alCoger('extintor', r.l);
  }
  const k = x.extintores?.avanzar(dt, p, coge && puedeCogerOtro(this.llevas, this.lejosDelSuyo), seVeria) ?? null;
  if (k !== null) alCoger('extintor', cogerAparato(this.llevas, { estado: 'suelto', montado: false, metros: 0, en: null }));
  // Los sitios que se le dieron a cada `Fijas` son ya cosas de pie (dePie).
  const seVen = (l: readonly LataSuelta[], de: number) => (l.length ? l.filter(q => lejos(q.p) < seVa && this.visor.ve(m, de - q.id, q, dt)) : l), en = this.llevas.aparato?.en;
  x.dibujoValvulas.poner(seVen(x.valvulas.cercanas(p, seVa) as readonly LataSuelta[], DE_VALVULA));
  x.dibujoBotes.poner(seVen(x.botes.latas, DE_BOTE));
  const sueltos = seVen((x.extintores?.cercanas(p, seVa) ?? []) as readonly LataSuelta[], DE_EXTINTOR);
  x.dibujoExtintores.poner(en ? [...sueltos, ...seVen([dePie(m, { p: en, rumbo: 0 }, 0)], EL_TUYO)] : sueltos);
 }

 /** Dónde quedaría si se deja ahora: a su lado o, si no cabe, a sus pies. En un tejado o en el metro, en ninguna parte: ahí no se podría recoger. */
 private get dondeDejarlo(): Punto | null {
  if (!loLlevas(this.llevas)) return null;
  const m = this.mundo(), j = this.jugador, yo: Punto = [j.p[0], j.p[1]];
  if (this.modo !== 'calle' || this.volando || j.estado !== 'suelo' || !this.manosLibres || this.abajo || this.enAlto) return null;
  return [alLado(m, yo, j.rumbo, 0.4), yo].find(q => libre(m, q) && !cruzaValla(m, yo, q)) ?? null;
 }

 /** Lo deja en el suelo. false si lo lleva y aquí no puede. */
 dejarExtintor(): boolean {
  if (!loLlevas(this.llevas)) return true;
  const p = this.dondeDejarlo;
  if (!p) return false;
  this.lejosDelSuyo = false;
  this.alSonido?.('asienta', 0.6, 0);
  this.cambiarLlevas(dejar(this.llevas, [p[0], p[1]]), null);
  this.despertar();
  return true;
 }

 /** Por qué no puede ponerse a montarlo o a cargarlo: lo ve quien le persigue, o no está de pie en la calle o en el andén. null si puede. */
 private get noLabora(): 'siguen' | 'sitio' | null {
  if (this.perseguido || (this.patrulla?.tePersigue && !this.patrulla.estado.perdido)) return 'siguen';
  return this.modo === 'calle' && !this.volando && this.manosLibres && !this.agachado && !this.enAlto && !this.dibuja?.k ? null : 'sitio';
 }

 /** Le pone la válvula o le carga un bote, lo que toque: hay que quedarse quieto hasta que acabe. Si ya estaba en ello, lo cancela. Dice por qué no puede. */
 laborar(): 'siguen' | 'sitio' | null {
  const que = labor(this.llevas), no = this.noLabora ?? (this.enSuelo ? null : 'sitio');
  if (!this.labor && (!que || no)) return que && no;
  this.cambiarLlevas(this.llevas, this.labor ? null : { que: que!, t: 0 });
  this.despertar();
  return null;
 }

 /** Deja la labor a medias, si la hay: al abrir el cuaderno por cualquier página. El tiempo puede pararse ya: lo que falte por levantarse lo hace `avanzarParado`. */
 dejarLabor(): void {
  if (!this.labor) return;
  this.cambiarLlevas(this.llevas, null);
  if (!this.salida) { this.muneco?.poner(this.pose); this.colocarMuneco(); } // de golpe, por si no hay más fotogramas
  this.despertar();
 }

 /** Avisa al cambiar lo que se puede hacer con él. */
 private decirExtintor(): void {
  if (!this.labor && this.extintorDicho === SIN_EXTINTOR && !loLlevas(this.llevas)) return;
  const x = { dejar: !!this.dondeDejarlo, labora: this.labor ? 'cancelar' as const : labor(this.llevas) && this.enSuelo && !this.noLabora ? 'empezar' as const : null }, clave = claveExtintor(x);
  if (clave !== this.extintorDicho) { this.extintorDicho = clave; this.alExtintor?.(x); }
 }

 /** Un fotograma de la labor; al moverse vuelve a empezar. Devuelve si sigue. */
 private avanzarLabor(dt: number): boolean {
  const x = this.labor;
  if (!x) return false;
  if (this.noLabora || labor(this.llevas) !== x.que) { this.cambiarLlevas(this.llevas, null); return false; }
  const r = avanzarLabor(x, dt, parado(this.jugador) && !this.moviendose && !(this.tiro && this.tiro.t < LANZA_S)); // con el brazo tirando una lata, espera
  if (r === 'hecho') { this.perfil.k = 0; this.alSonido?.('asienta', 0.8, 0); this.cambiarLlevas(hacer(this.llevas, x.que), null); return false; }
  if (r.t || x.t) this.cambiarLlevas(this.llevas, r);
  return true;
 }

 /** Lo que se va gastando al pintar. Se avisa solo cuando cambian los metros que se enseñan: son muchos puntos por segundo. */
 gastarChorro(mm: number): void {
  const de = (l: Llevas) => Math.round(l.aparato?.metros ?? 0), antes = de(this.llevas);
  this.llevas = gastar(this.llevas, mm);
  if (de(this.llevas) !== antes) this.cambiarLlevas(this.llevas);
 }

 /** La caja de la mochila de reparto sale volando; `golpe`, la velocidad del coche. */
 private soltarPizza(golpe: Punto): void {
  if (!this.pizza) { this.pizza = new Pizza(this.mundo(), Math.random); this.pizza.alSuelo = () => this.alSonido?.('suela', 0.7, 0); }
  this.pizza.soltar(this.jugador.p, this.jugador.rumbo, golpe, sinMovimiento());
 }

 /** Devuelve si la pizza se mueve todavía. */
 private avanzarPizza(dt: number): boolean {
  if (!this.pizza || !this.dibujoPizza) return false;
  const sigue = this.pizza.avanzar(dt, this.jugador.p);
  this.dibujoPizza.poner(this.pizza);
  return sigue;
 }

 /** Iba con la mochila hasta arriba, y corriendo o saltando se le ha salido una. */
 private perderLata(): void {
  const j = this.jugador;
  if (!this.latasCalle || !this.latas) return;
  this.latas--;
  this.latasCalle.caer([j.p[0], j.p[1]], j.rumbo, sinMovimiento());
  this.alLatas?.(this.latas); this.alPerderLata?.(this.latas);
 }

 /** El color y la boquilla elegidos: la lata que lleva (o que sacará) es esa. */
 ponerLata(color: string, grosor: number) {
  this.pinta = { color, grosor };
  this.lata?.poner(color, grosor, sinMovimiento());
  this.despertar();
 }

 /** Dónde está el pincel que se mueve con el teclado, con su grosor en mm; null lo quita. */
 ponerPincel(p: THREE.Vector3 | null, grosor = 0) {
  const c = this.creacion;
  if (this.pincel && (!p || this.pincel.userData.grosor !== grosor)) {
   this.escena.remove(this.pincel);
   this.pincel.geometry.dispose();
   (this.pincel.material as THREE.Material).dispose();
   this.pincel = null;
  }
  if (p && c) {
   const r = grosor / 2000, n = c.sitio.tramo.normal;
   if (!this.pincel) {
    this.pincel = new THREE.Mesh(new THREE.RingGeometry(r, r + 0.012, 32), new THREE.MeshBasicMaterial({ color: TINTA }));
    this.pincel.userData.grosor = grosor;
    this.pincel.layers.set(CAPA_TRAZOS);
    this.escena.add(this.pincel);
   }
   this.pincel.position.set(p.x + n[0] * 0.01, p.y, p.z + n[1] * 0.01);
   this.pincel.rotation.y = Math.atan2(n[0], n[1]);
  }
  this.pedirDibujo();
 }

 /** Un fotograma de la patrulla. Devuelve si hace falta otro: mientras se pinta, viene, está aquí o vigila. */
 private avanzarPatrulla(dt: number): boolean {
  if (!this.enAlto) this.subio = null;
  const x = this.patrulla;
  if (!x) return false;
  const p = this.calleActual.p;
  // Colgado, lo ven en la fachada y van a por él al tejado; con los pies a mano, desde la calle, aunque también lo cogen desde arriba.
  const lo = this.cuerda && !this.perdido ? dondeLoCogen(this.mundo(), this.cuerda) : null, cuelga = lo?.arriba ? { p: [this.jugador.p[0], this.jugador.p[1]] as Punto, y: this.jugador.y } : null;
  this.calentar(x);
  const sucesos = x.avanzar(dt, { p: cuelga ? lo!.p : p, y: cuelga ? lo!.y : this.altura, cuelga, ata: lo && !lo.arriba ? lo.ata : null, v: this.jugador.v, creando: !!this.creacion?.entra && !this.abajo, caido: this.perdido, bici: !!this.bici, subio: this.subio }), e = x.estado, ahora = this.reloj;
  if (sucesos.includes('bajan')) this.ponerCalor(alVerte(this.calor, sobreLaCalle(this.mundo(), this.jugador.p, this.altura)));
  if (sucesos.includes('pillado')) this.ponerCalor(alCogerte(this.calor)); // cualquier detención lo deja en 0: también el secreta
  // Pasado el susto, vuelve a llevar las de siempre; las que haya cogido de más se quedan.
  // Si se las han quitado, no: hasta que junte otras tantas o escape. Ayudando a otro, tampoco, hasta que acabe lo suyo.
  const l = rellenarLatas(this.latas, this.castigado, e.fase, sucesos, !!this.atropello?.muere, !this.ayuda.rellena, huecoParaLatas(this.llevas));
  this.castigado = l.castigado;
  if (l.latas !== this.latas) this.alLatas?.(this.latas = l.latas);
  this.abrirsePaso(e.agentes);
  // Lo que no se ve se quita de su camino.
  if (sucesos.includes('aviso')) this.trafico?.despejar(p, x.camino, this.enAlto ? this.jugador.y : undefined);
  if (this.coche) {
   this.coche.grupo.visible = !!e.coche && !e.motos;
   if (e.coche && !e.motos) this.coche.poner(e.coche, ahora, !sinMovimiento(), !e.agentes.length);
  }
  this.motos.forEach((q, k) => {
   const a = e.motos?.[k];
   q.grupo.visible = !!a;
   if (a) q.poner(a, a.sola, ahora, !sinMovimiento(), dt);
  });
  this.policias.forEach((q, k) => {
   // Cada figura es siempre el mismo policía, aunque el otro se vaya a por alguien.
   const i = e.agentes.findIndex(y => y.poli === e.polis[k]);
   const w = e.motos?.[k], va = w && !w.sola ? this.motos[k].balanceo : null;
   // De camino, los dos van en sus motos.
   const a: Agente | undefined = e.secreta ? undefined : e.agentes[i] ?? (w && { ...crearJugador(this.mundo(), w.p, w.rumbo), v: [Math.sin(w.rumbo) * w.velocidad, Math.cos(w.rumbo) * w.velocidad], porra: 0, golpe: 0, moto: { p: w.p, rumbo: w.rumbo, montada: true } });
   q.grupo.visible = !!a && this.visor.ve(this.mundo(), -1 - k, a, dt);
   if (!a || !q.grupo.visible) return;
   q.poner(a, dt, va, this.fisicaDe(q, !!a.tirado));
   if (a.tirado) this.dejarCuerpo(q, a, (p, rumbo) => x.yace(i, p, rumbo));
   q.opacidad(this.opacidadEn(a));
  });
  this.ponerHelicoptero(e, dt);
  const secreto = e.secreta && this.secreta !== null ? this.peatones.get(this.secreta) : undefined;
  if (secreto && e.agentes[0]) this.ponerPeaton(secreto, e.agentes[0], dt);
  if (sucesos.includes('atrapado')) { this.dejarloLosVigilantes(); this.tumbar(e.puestos, x.cogidoEn); }
  if (e.detenido !== null) this.encoger(e.detenido, e.agentes);
  if (sucesos.includes('pillado')) this.llevarASede([p[0], p[1]], e.coche?.p ?? p, 'policia', undefined, e.vigilada?.radio);
  if (sucesos.includes('escapas') && !this.perseguido) this.fx?.esquinazo();
  this.alPatrulla?.(e, sucesos);
  return !!this.creacion || e.fase !== 'calma' || !!e.coche || !!e.motos || !x.libreDelTodo || !!e.vigilada || !!this.reaparicion;
 }
 private ponerHelicoptero(e: EstadoPatrulla, dt: number) {
  const a = e.agentes.find(q => q.cabo !== undefined);
  this.helicoptero?.poner(e.helicoptero, a ? { p: a.p, y: a.cabo! } : null, dt, !sinMovimiento());
 }
 /** Desde el aire, el que se iba se sigue yendo. Devuelve si aún se ve irse. */
 private alejarHelicoptero(ahora: number): boolean {
  const x = this.patrulla, dt = this.alejando === null ? 0 : Math.min(0.1, Math.max(0, (ahora - this.alejando) / 1000));
  if (!this.helicoptero?.grupo.visible || !x) { this.alejando = null; return false; }
  const sigue = x.alejarHelicoptero(dt);
  this.alejando = sigue ? ahora : null;
  this.ponerHelicoptero(x.estado, dt);
  return sigue;
 }

 /** Te han cogido: la cámara baja y se pone donde ni ellos ni una pared la tapen, para que se vea a todos. */
 private tumbar(puestos: Punto[], donde: { p: Punto; y?: number } | null = null) {
  this.crear(null); // lo primero: guarda lo que se estuviera pintando
  this.soltarReja();
  this.soltarEscalera();
  this.soltarBorde();
  this.soltarCuerda(donde);
  this.dejarBici(true);
  this.ponerAgachado(false);
  this.dejarDePegar();
  const en = encuadreSuelo(this.camara.aspect), c = this.calleActual;
  const r = rumboDespejado(this.aqui(), this.pies(), c.rumbo, puestos, en, en.cabeceo);
  this.encuadrar(en, 600);
  this.giro = { de: { rumbo: c.rumbo, cabeceo: c.cabeceo }, a: { rumbo: r - c.rumbo, cabeceo: en.cabeceo - c.cabeceo }, t: 0, s: sinMovimiento() ? 0 : 0.6 };
 }

 private encoger(detenido: number, agentes: { golpe: number }[]) {
  this.caida = Math.min(1, detenido / 0.45);
  this.golpe = Math.max(0, ...agentes.map(a => a.golpe));
  this.fx?.porrazos(detenido, agentes.map(a => a.golpe));
 }

 // ---------- colarse ----------

 /** Trepando una reja o dentro de un recinto. */
 private get colado(): boolean { return (!!this.trepada && !this.abajo) || recintoEn(this.aqui(), this.jugador.p) !== null; }
 get trepando(): 'reja' | 'escalera' | 'borde' | 'cuerda' | null { return this.trepada ? 'reja' : this.subida ? 'escalera' : this.escalada ? 'borde' : this.cuerda ? 'cuerda' : null; }
 /** Colgado y quieto en un nivel, dónde se pinta: qué nivel y en qué pared; null si no. */
 get colgado(): { nivel: number; tramo: Tramo } | null { const x = this.cuerda; return x && paradoEnNivel(x) ? { nivel: x.r.nivel, tramo: x.r.tramo } : null; }
 private get trepa(): boolean { return !!this.trepando; }
 /** Te tiene en el suelo un vigilante o un guardia. */
 private get cogido(): boolean { return this.caida > 0 || [...this.vigilantes, ...this.porteros, ...(this.guardia ? [this.guardia] : [])].some(({ v }) => v.detenido !== null); }
 /** Te persigue o te tiene un vigilante. */
 get perseguido(): boolean { return this.vigilantes.some(x => x.v.teSigue) || !!this.guardia?.v.teSigue || this.porteros.some(x => x.v.teSigue); }

 /** Un vigilante o el guardia te ha perdido: si no te sigue nadie más, les has dado esquinazo. */
 private despistado(s: readonly SucesoVigilante[]) {
  if ((s.includes('escapa') || s.includes('pierde')) && !this.perseguido && this.patrulla?.estado.fase !== 'persecucion') this.fx?.esquinazo();
 }

 agacharse(): void {
  if (this.modo !== 'calle' || this.trepa || this.bici || this.atropello || this.caida || this.creacion || this.cojera) return;
  this.ponerAgachado(!this.agachado);
  this.despertar();
 }

 private ponerAgachado(si: boolean) {
  if (this.agachado === si) return;
  this.agachado = si;
  this.alAgacharse?.(si);
 }

 /** Lo que pide el jugador, pasado por el sigilo: junto a una reja, saltar la trepa, y agachado se anda despacio. */
 private sigilo(o: Orden): Orden {
  const m = this.aqui(), j = this.jugador, anda = !!(o.dir[0] || o.dir[1]);
  if (this.cuerda) { this.decirTecla(({ suelta: 'suelta', sube: 'iza' } as const)[teclaCuerda(this.cuerda)!] ?? 'cuerda'); this.anclaje = null; return QUIETO; }
  if (this.trepa || this.paso) { this.anclaje = null; return QUIETO; }
  const puede = this.modo === 'calle' && !this.atropello && (!this.cojera || this.enVia) /* cojo, de la vía se sale como sea */ && !this.caida && !this.creacion && !this.pegado && !this.reaparicion && j.estado === 'suelo';
  // Vale tanto la reja hacia la que va como la que tiene delante de la cámara.
  let x = puede && !this.enAlto ? vallaDelante(m, j.p, j.rumbo) ?? vallaDelante(m, j.p, this.calleActual.rumbo) : null;
  if (x && this.abajo && !this.enVia && this.trenes?.viene(x.a, AJUSTES.sigilo.trepar + 0.5)) x = null; // a la vía, con un tren encima, no
  if (!!x !== this.juntoAValla) { this.juntoAValla = !!x; this.alValla?.(!!x); }
  if (o.saltar || (anda && o.corre) || this.atropello) this.ponerAgachado(false);
  const e = puede && !x ? escaleraAMano(m, j.p, j.y, j.rumbo) ?? escaleraAMano(m, j.p, j.y, this.calleActual.rumbo) : null;
  const b = puede && !x && !e ? bordeDelante(m, j.p, j.y, j.rumbo) ?? bordeDelante(m, j.p, j.y, this.calleActual.rumbo) : null, g = puede && !x && !e && !b && !this.bici && this.enAlto ? anclajeAMano(m, j.p, j.y, j.rumbo) ?? anclajeAMano(m, j.p, j.y, this.calleActual.rumbo) : null;
  this.anclaje = g;
  this.decirTecla(e ? (e.sube ? 'sube' : 'baja') : b ? 'trepa' : g && 'cuelga');
  if (x && o.saltar) { this.dejarBici(); this.trepada = x; return QUIETO; }
  if (e && o.saltar) {
   this.dejarBici();
   this.subida = { ...e, t: 0, desde: [j.p[0], j.p[1]], y: j.y };
   // Se baja mirando a la pared: si no, la cámara se quedaría entre ella y los peldaños.
   const c = this.calleActual, de = c.rumbo, d = Math.atan2(Math.sin(e.e.rumbo - de), Math.cos(e.e.rumbo - de));
   if (!e.sube) this.giro = { de: { rumbo: de, cabeceo: c.cabeceo }, a: { rumbo: d, cabeceo: -c.cabeceo }, t: 0, s: sinMovimiento() ? 0 : 0.65 };
   return QUIETO;
  }
  if (b && o.saltar) { this.escalada = b; return QUIETO; }
  if (g && o.saltar) {
   this.cuerda = { ...engancharse(m, g, j.p), aparte: [0, 0, 0] };
   this.anclaje = null;
   this.altoColgado = altoDeColgado(this.cuerda);
   this.inclina = cabeceoColgado(this.camara.aspect, FOV, this.altoColgado);
   this.mirarLaPared(g.tramo);
   return QUIETO;
  }
  if (o.saltar && this.bici) { this.usarBici(); return QUIETO; }
  if (aleroBajo(m, j.p, j.y)) return { ...o, corre: false, saltar: false }; // el paso lo mide pasoJugador
  return this.agachado && anda ? { ...o, velocidad: AJUSTES.sigilo.agachado } : o;
 }

 private decirTecla(que: QueTrepa | null) { if (que !== this.juntoAEscalera) this.alEscalera?.(this.juntoAEscalera = que); }

 // ---------- colgado ----------

 /** La cámara, de cara a esa pared. */
 private mirarLaPared({ normal: n }: Tramo) {
  const c = this.calleActual, de = c.rumbo, a = Math.atan2(-n[0], -n[1]);
  this.giro = { de: { rumbo: de, cabeceo: c.cabeceo }, a: { rumbo: Math.atan2(Math.sin(a - de), Math.cos(a - de)), cabeceo: this.inclina - c.cabeceo }, t: 0, s: sinMovimiento() ? 0 : 0.65 };
 }

 /** Baja la vista lo que toque a esa altura, sin quitar lo que mire el jugador por su cuenta. */
 private inclinar() {
  if (this.giro) return;
  const c = this.calleActual, meta = cabeceoColgado(this.camara.aspect, FOV, this.altoColgado);
  c.cabeceo = Math.max(CABECEO.min, Math.min(CABECEO.max, c.cabeceo + meta - this.inclina));
  this.inclina = meta;
 }

 /** Ya sin cuerda, la vista vuelve a como estaría sin ella. */
 private enderezar() {
  if (!this.inclina) return;
  const c = this.calleActual;
  this.giro = { de: { rumbo: c.rumbo, cabeceo: c.cabeceo }, a: { rumbo: 0, cabeceo: Math.min(CABECEO.max, c.cabeceo - this.inclina) - c.cabeceo }, t: 0, s: sinMovimiento() ? 0 : 0.65 };
  this.inclina = 0;
 }

 /** Cuánto está ya puesto a pintar colgado, de 0 a 1. */
 private get pintaColgado(): number { return this.cuerda && this.creacion ? suave(this.creacion.t) : 0; }
 /** Los metros del cuerpo a la pared. */
 private aLaPared({ a, normal: n }: Tramo): number { const { p } = this.jugador; return (p[0] - a[0]) * n[0] + (p[1] - a[1]) * n[1]; }

 /** La altura de los pies de quien pinta colgado en `sitio`: la de su nivel justo ahí, que en cuesta cambia un poco. undefined si no cuelga. */
 private yPintando(sitio: Sitio): number | undefined { return this.cuerda ? altoNivel(sitio.tramo, sitio.s, this.cuerda.r.nivel) : undefined; }

 private avanzarCuerda(x: NonNullable<Escena['cuerda']>, o: Orden, dt: number) {
  const j = this.jugador, antes = cuerpoColgado(x), n = x.r.tramo.normal;
  // Pintando, lo mueve la mano (avanzarCreacion); al acabar vuelve a quedar bajo la cuerda.
  if (this.creacion?.entra) { x.aparte = [j.p[0] - antes.p[0], j.y - antes.y, j.p[1] - antes.p[1]]; return; }
  x.aparte = x.aparte.map(v => hacia(v, 0, 0.12, dt)) as [number, number, number];
  const listo = x.aparte.every(v => !v) && !this.creacion && !this.cogido, hace = listo && o.saltar ? teclaCuerda(x) : null;
  if (hace === 'suelta') { this.soltarse(x); return; }
  const r = pasoColgado(x, hace === 'sube' ? 1 : listo ? ordenCuerda(o.dir, this.calleActual.rumbo) : 0, dt), { p, y } = cuerpoColgado(r.x);
  Object.assign(x, r.x);
  this.altoColgado = altoDeColgado(x);
  this.dejarDePie([p[0] + x.aparte[0], p[1] + x.aparte[2]], y + x.aparte[1], j.rumbo + Math.atan2(Math.sin(Math.atan2(-n[0], -n[1]) - j.rumbo), Math.cos(Math.atan2(-n[0], -n[1]) - j.rumbo)) * (1 - Math.exp(-dt / 0.1)));
  if (r.acaba) { this.cuerda = null; this.enderezar(); } else this.inclinar();
 }

 /** Suelta la cuerda donde esté: en el nivel de la calle queda de pie; más arriba, cae desde ahí. */
 private soltarse(x: Colgado) {
  const { p, y, caida } = soltar(this.aqui(), x.r);
  this.cuerda = null;
  this.enderezar();
  this.dejarDePie(p, y, this.jugador.rumbo);
  if (caida > 0) this.jugador = { ...this.jugador, estado: 'aire', cima: y, deAlto: true };
 }

 /** Si lo cogen, no cae: lo suben al tejado o, ya abajo, queda en la acera. */
 private soltarCuerda(en: { p: Punto; y?: number } | null) {
  const x = this.cuerda;
  if (!x) return;
  const { p, y = alturaSuelo(this.aqui(), p) } = en ?? dondeLoCogen(this.aqui(), x);
  this.cuerda = null;
  this.enderezar();
  this.dejarDePie([p[0], p[1]], y, this.jugador.rumbo);
  this.calleActual.p = [p[0], p[1]];
 }

 /** La cuerda echada, hasta la mano, y las marcas de sus niveles o, sin echar, la argolla de donde se ataría. Pintando, se aclara solo donde tape la zona (`despejable`) y no hay marcas. Con el muñeco ya puesto. */
 private ponerCabo(dt: number) {
  const x = this.cuerda, en = x?.r.tramo ?? this.anclaje?.tramo;
  this.cuelga = sinMovimiento() ? (x ? 1 : 0) : hacia(this.cuelga, x ? 1 : 0, 0.25, dt);
  if (!en || this.atropello || this.reaparicion) { this.cabo?.poner(null); this.rayas?.poner(null); return; }
  if (!this.cabo) this.escena.add((this.cabo = new Cabo()).grupo);
  const s = x?.r.s ?? this.anclaje!.s, alto = alturaPiso(this.aqui(), enTramo(en, s, -PIE_ESCALERA), Infinity), n = en.normal, [px, py, pz] = this.pies(), k = this.pintaColgado, mano: Vec3 = [px - n[0] * 0.2, py + 1.55, pz - n[1] * 0.2];
  if (k && this.muneco) this.muneco.agarrarCabo(k, this.jugador.rumbo).forEach((v, i) => { mano[i] += (v - mano[i]) * k; });
  this.cabo.poner({ tramo: en, s }, alto, x && mano);
  if (x && !this.rayas) this.escena.add((this.rayas = new MarcasNivel()).malla);
  this.rayas?.poner(x && !this.creacion ? { tramo: en, lado: ladoMarcas(this.aqui(), x.r), marcas: marcasNivel(x.r) } : null);
 }

 // ---------- las bicis ----------

 private alto = (p: Punto) => alturaSuelo(this.mundo(), p);

 /** Coge la bici que tiene a mano o se baja de la que lleva. */
 usarBici(): void {
  if (this.modo !== 'calle' || this.volando || this.abajo || this.trepa || this.paso || this.atropello || this.caida || this.creacion || this.pegando || this.reaparicion) return;
  const m = this.mundo(), j = this.jugador, de: Punto = [j.p[0], j.p[1]];
  // En marcha, primero frena; al ir casi parado se baja (pedalear).
  if (this.bici) { this.bici.baja = true; this.despertar(); return; }
  const cual = biciCerca(this.bicis, j.p);
  if (cual === null || j.estado !== 'suelo' || this.enAlto || cruzaValla(m, j.p, this.bicis[cual].p)) return;
  if (loLlevas(this.llevas)) { this.alNoRodar?.(); return; }
  const b = this.bicis[cual];
  this.ponerAgachado(false);
  // Se sube mirando hacia el lado de la calle al que mira la cámara.
  const rumbo = Math.cos(b.rumbo - this.calleActual.rumbo) < 0 ? b.rumbo + Math.PI : b.rumbo;
  const centro = sitioDePie(m, b.p), al = (s: number): Punto => [centro[0] + Math.cos(rumbo) * s * FUERA, centro[1] - Math.sin(rumbo) * s * FUERA], d = (p: Punto) => Math.hypot(p[0] - de[0], p[1] - de[1]);
  // Por el lado en que está, si cabe; si no, por el otro.
  const junto = [al(1), al(-1)].filter(p => libre(m, p) && !cruzaValla(m, centro, p)).sort((p, q) => d(p) - d(q))[0] ?? centro;
  this.paso = subida({ cual, clase: b.clase, de, rumbo: j.rumbo, centro, junto, bici: { rumbo: b.rumbo, ladeo: b.tirada ? -TIRADA : -PATA }, hacia: rumbo });
  this.bici = { cual, pedal: 0, aprieta: 0, balanceo: new Balanceo(ESTILO_BICI), baja: false };
  b.tirada = false;
  this.poseEnBici = esPatinete(b.clase) ? posePatinete(0) : poseBici(0, 0);
  this.jugador = { ...j, v: [0, 0] };
  this.despertar();
 }

 /** Ya casi parado: se baja a un lado y la deja en su pata. */
 private apearse() {
  if (!this.bici) return;
  const { cual } = this.bici, { p, rumbo } = this.jugador, centro: Punto = [p[0], p[1]];
  this.dejarBici();
  this.jugador = { ...this.jugador, v: [0, 0] };
  this.paso = bajada({ cual, clase: this.bicis[cual].clase, centro, junto: alLado(this.mundo(), centro, rumbo, FUERA), rumbo });
 }

 /** Suelta la bici donde está; `tirada`: por un golpe, y cae a un lado. */
 private dejarBici(tirada = false) {
  const subiendo = !!this.paso;
  this.paso = this.montando = this.montado = null;
  if (!this.bici) return;
  const b = this.bicis[this.bici.cual], { p, rumbo } = this.jugador;
  // A medio subir, la bici sigue donde estaba.
  if (!subiendo) { b.p = tirada ? alLado(this.mundo(), p, rumbo, 0.8) : [p[0], p[1]]; b.rumbo = rumbo; }
  b.tirada = tirada;
  this.bici = null;
  this.marcar(null);
 }

 private marcar(velocidad: number | null) { if (velocidad !== this.velocidad) this.alVelocidad?.(this.velocidad = velocidad); }

 private avanzarPaso(x: Montar, dt: number) {
  const r = this.montando = avanzarMontar(x, dt), b = this.bicis[x.cual];
  this.montado = x;
  this.jugador = { ...this.jugador, p: [r.p[0], r.p[1]], y: alturaPiso(this.mundo(), r.p, this.jugador.y), v: [0, 0], vy: 0, t: 0, rumbo: r.rumbo };
  b.rumbo = r.bici.rumbo; b.p = [x.centro[0], x.centro[1]];
  if (r.acaba) this.paso = null;
 }

 private pedalear(b: NonNullable<Escena['bici']>, o: Orden, dt: number) {
  const { clase } = this.bicis[b.cual], motor = esPatinete(clase), { velocidad, esprinta } = AJUSTES.bici, corre = !motor && o.velocidad === ESPRINTAR, { rumbo } = this.jugador;
  const anda = !b.baja && !!(o.dir[0] || o.dir[1]), dir: Punto = b.baja ? [Math.sin(rumbo), Math.cos(rumbo)] : o.dir, tope = b.baja ? 0 : motor ? AJUSTES.patinete.velocidad : corre ? esprinta : velocidad;
  const venia = Math.hypot(this.jugador.v[0], this.jugador.v[1]), rodada = motor ? RODADAS.patinete : RODADAS.bici;
  const j = this.jugador = pasoRodar(this.mundo(), this.jugador, dir, tope, rodada, dt), v = Math.hypot(j.v[0], j.v[1]), { delante, detras, radio } = medidasDe(clase);
  this.fx?.pared(venia - v - rodada.frena * dt); // lo que no es frenar, se lo ha quitado algo
  // Cada vuelta de pedales son 6 m; sin pedir nada, se deja ir con los pies quietos.
  if (anda) b.pedal = (b.pedal + (v * dt * 2 * Math.PI) / 6) % (2 * Math.PI);
  b.aprieta = hacia(b.aprieta, anda && corre ? 1 : 0, 0.2, dt);
  b.balanceo.avanzar({ p: j.p, rumbo: j.rumbo, velocidad: v }, this.alto, [delante, detras], radio, dt);
  this.poseEnBici = motor ? posePatinete(b.balanceo.giro, v / AJUSTES.patinete.velocidad) : poseBici(b.pedal, b.aprieta, b.balanceo.giro);
  if (b.baja && v < 1.2) this.apearse();
 }

 private colocarMuneco() {
  const { rumbo } = this.jugador, x = this.labor && this.perfil, mira = x ? rumboLabor(x.k, rumbo, x.camara, x.lado) : rumbo;
  this.muneco?.colocar(this.pies(), this.salida ? this.salida.rumbo(mira) : mira, this.caida);
  if (!this.muneco) return;
  const r = this.muneco.grupo.rotation, y = this.montado;
  if (this.montando && y) { const { delante, detras } = medidasDe(y.clase); r.z = this.montando.k * cuestaEn(y.centro, this.montando.bici.rumbo, this.alto, [delante, detras]); }
  else if (this.bici) { const { ladeo, cuesta } = this.bici.balanceo; r.x = ladeo; r.z = cuesta; }
 }

 /** Dibuja las de alrededor y dice si hay una a mano. */
 private ponerBicis() {
  const d = this.dibujoBicis, j = this.jugador, x = this.bici, y = this.montando, cual = this.montado?.cual;
  // El último momento de subirse o bajarse se dibuja también como tal.
  if (!this.paso) this.montando = this.montado = null;
  if (!d) return;
  if (x && !y) { const b = this.bicis[x.cual]; b.p = [j.p[0], j.p[1]]; b.rumbo = j.rumbo; }
  d.grupo.visible = true;
  d.poner(this.ajenos ? [...this.bicis, ...this.ajenos.bicis] : this.bicis, j.p, this.alto, y && cual !== undefined ? { cual, ladeo: y.bici.ladeo, giro: y.bici.giro, vueltas: 0, pedal: 0 } : x ? { cual: x.cual, ladeo: x.balanceo.ladeo, giro: x.balanceo.giro, cuesta: x.balanceo.cuesta, vueltas: x.balanceo.vueltas, pedal: x.pedal } : null);
  const aMano = x || this.abajo || this.enAlto ? null : biciCerca(this.bicis, j.p), dice = x ? 'montado' : aMano !== null ? 'cerca' : null, clase = x ? this.bicis[x.cual].clase : aMano !== null ? this.bicis[aMano].clase : null;
  const patinete = !!clase && esPatinete(clase), clave = `${dice}${patinete}`;
  if (clave !== this.bicidicha) { this.bicidicha = clave; this.alBici?.(dice, patinete); }
  this.marcar(x && (patinete || clase === 'bicimad') ? kmh(j.v) : null);
 }

 private avanzarTrepada(x: Trepada, dt: number) {
  const { p, y, acaba } = pasoTrepar(this.aqui(), x, dt), j = this.jugador, d = Math.atan2(Math.sin(x.rumbo - j.rumbo), Math.cos(x.rumbo - j.rumbo));
  this.jugador = { ...j, p: [p[0], p[1]], y, v: [0, 0], vy: 0, estado: 'suelo', t: 0, bufer: 0, rumbo: j.rumbo + d * (1 - Math.exp(-dt / 0.06)) };
  if (acaba) this.trepada = null;
 }

 private avanzarEscalada(x: Escalada, dt: number) {
  const { p, y, acaba } = pasoBorde(this.aqui(), x, dt), { rumbo } = this.jugador, d = Math.atan2(Math.sin(x.rumbo - rumbo), Math.cos(x.rumbo - rumbo));
  this.dejarDePie([p[0], p[1]], y, rumbo + d * (1 - Math.exp(-dt / 0.06)));
  if (acaba) this.escalada = null;
 }
 /** A medio borde, se queda arriba si ya ha pasado; si no, abajo. */
 private soltarBorde() {
  const x = this.escalada;
  if (!x) return;
  const m = this.aqui(), arriba = alturaPiso(m, x.a, Infinity), pasa = avance(x) > 0.55, p = pasa ? x.a : x.de;
  this.escalada = null;
  this.dejarDePie([p[0], p[1]], pasa ? arriba : alturaPiso(m, p, arriba - x.sube), x.rumbo);
  this.calleActual.p = [p[0], p[1]];
 }

 private avanzarSubida(x: NonNullable<Escena['subida']>, dt: number) {
  const { p, y, acaba } = pasoSubida(x, dt), { rumbo } = posturaSubida(x), j = this.jugador, d = Math.atan2(Math.sin(rumbo - j.rumbo), Math.cos(rumbo - j.rumbo));
  // Se ha podido empezar a unos pasos: se arrima sin dar un salto.
  const k = 1 - suave(Math.min(1, x.t / ARRIMARSE_S)), q = x.sube ? x.e.pie : x.e.arriba, yq = x.sube ? x.e.yPie : x.e.yArriba;
  this.dejarDePie([p[0] + (x.desde[0] - q[0]) * k, p[1] + (x.desde[1] - q[1]) * k], y + (x.y - yq) * k, j.rumbo + d * (1 - Math.exp(-dt / 0.1)));
  if (acaba) { if (x.sube) this.subio = x.e; this.subida = null; }
 }
 /** De pie y quieto ahí: ni vuela ni ha caído de ningún sitio. */
 private dejarDePie(p: Punto, y: number, rumbo: number) { this.jugador = { ...this.jugador, p, y, v: [0, 0], vy: 0, estado: 'suelo', t: 0, bufer: 0, cima: undefined, rumbo }; }

 /** A media escalera, si lo cogen, acaba en la punta que tenga más cerca. */
 private soltarEscalera() {
  const x = this.subida, j = this.jugador;
  if (!x) return;
  this.subida = null;
  const { pie, arriba, yPie, yArriba } = x.e, abajo = j.y - yPie < yArriba - j.y, p = abajo ? pie : arriba;
  this.dejarDePie([p[0], p[1]], abajo ? yPie : yArriba, j.rumbo);
  this.calleActual.p = [p[0], p[1]];
 }

 /** A medio trepar, vuelve al suelo por el lado en que está. */
 private soltarReja() {
  const x = this.trepada;
  if (!x) return;
  this.trepada = null;
  const m = this.aqui(), p = cruzaValla(m, this.jugador.p, x.de) ? x.a : x.de;
  this.jugador = { ...this.jugador, p: [p[0], p[1]], y: alturaSuelo(m, p) };
  this.calleActual.p = [p[0], p[1]];
 }

 /** `menos`: el portero que se queda. */
 private dejarloLosVigilantes(menos = -1) { for (const { v } of this.vigilantes) v.abandonar(); this.guardia?.v.abandonar(); this.porteros.forEach(({ v }, k) => { if (k !== menos) v.abandonar(); }); }

 /** Un fotograma de los vigilantes y del ojo. Devuelve si hace falta otro. */
 private avanzarVigilantes(dt: number): boolean {
  const m = this.mundo(), j = this.jugador, t = this.trepada;
  if (!this.muneco) return false;
  if (!this.vigilantes.length && m.recintos.length) for (const ronda of RONDAS) {
   const figura = new Policia(this.muneco, UNIFORME_VIGILANTE);
   figura.grupo.visible = false;
   this.escena.add(figura.grupo);
   this.vigilantes.push({ v: new Vigilante(m, ronda), figura });
  }
  // Trepando cuenta el recinto al que se entra o del que se sale.
  const recinto = this.reaparicion ? null : t ? recintoEn(m, t.a) ?? recintoEn(m, t.de) : recintoEn(m, j.p);
  let cerca = false;
  this.vigilantes.forEach(({ v, figura }, k) => {
   if (!v.teSigue && Math.hypot(v.agente.p[0] - j.p[0], v.agente.p[1] - j.p[1]) > VIGILANTE_LEJOS) { figura.grupo.visible = false; return; }
   cerca = true;
   const s = v.avanzar(dt, { p: j.p, y: this.altura, v: j.v, recinto, agachado: this.agachado, caido: this.perdido });
   if (s.includes('atrapado')) { this.patrulla?.abandonar(); this.tumbar(v.puestos); }
   if (v.detenido !== null) this.encoger(v.detenido, [v.agente]);
   if (s.includes('echado')) {
    this.reaparicion = { g: pasosReaparicion(m, j.p, j.p), t: 0, p: null };
    this.ponerCalor(alCogerte(this.calor)); // el vigilante te echa: también cuenta
    this.prepararPatrulla().retomar({ vigilada: { p: [j.p[0], j.p[1]], cuenta: AJUSTES.vigilante.vigilado }, espera: null });
   }
   const viene = s.includes('escapa') && this.llamarA(j.p, this.altura);
   if (s.length) { this.alSigilo?.(s, viene, 'vigilante'); this.despistado(s); }
   figura.grupo.visible = this.visor.ve(m, -50 - k, v.agente, dt);
   if (!figura.grupo.visible) return;
   figura.poner(v.agente, dt);
   figura.opacidad(this.opacidadEn(v.agente));
  });
  const colado = this.colado && !this.caida && !this.reaparicion, gente = loQueSabe(this.transeuntes?.gente ?? []);
  this.alOjo?.(this.caida || this.reaparicion || this.atropello ? null : abrirOjo({
   colado, notas: [...gente.notas, ...this.vigilantes.map(x => x.v.nota)],
   descubierto: this.perseguido || gente.descubierto || (colado && !!this.patrulla?.alerta),
  }));
  return cerca;
 }

 /** Pone al jugador en p, mirando hacia donde estaba. */
 recolocar(p: Punto) {
  const antes = this.calleActual.p;
  this.calle(conSitioDetras(this.mundo(), { p, rumbo: Math.atan2(antes[0] - p[0], antes[1] - p[1]) }, encuadrePara(this.camara.aspect)));
 }

 /**
  * El muñeco lleva la mano derecha a un punto del mundo y lo sigue (se puede llamar en cada movimiento del dedo); si no llega,
  * apunta hacia él. Al andar o saltar la suelta, y al parar vuelve. null: la baja.
  */
 apuntarMano(punto: Vec3 | null) {
  this.mano = punto;
  const c = this.creacion;
  this.brazo.apuntar(punto && c?.vista ? apuntando(this.pies(), punto, aLaPared(c.sitio, this.jugador.p), c.sitio.tramo.normal) : punto);
  this.despertar();
 }

 /** Cambia el encuadre de la cámara de detrás en `ms`; null vuelve al normal de esta pantalla. */
 encuadrar(e: Encuadre | null, ms = 400) {
  this.transicion = { de: this.encuadre(), a: e, t: 0, s: sinMovimiento() ? 0 : ms / 1000 };
  this.despertar();
 }

 /** Gira la cámara, por el lado corto, hasta dejar `meta` en el centro de la pantalla con ese encuadre. */
 mirarA(meta: [number, number, number], e: Encuadre | null, ms = 500) {
  this.encuadrar(e, ms);
  this.mirado = [meta[0], meta[2]];
  const c = this.calleActual, a = mirarDesdeDetras(this.aqui(), this.pies(), meta, e ?? encuadrePara(this.camara.aspect));
  // En `a` va lo que falta por girar, no el destino.
  const falta = Math.atan2(Math.sin(a.rumbo - c.rumbo), Math.cos(a.rumbo - c.rumbo));
  this.giro = { de: { rumbo: c.rumbo, cabeceo: c.cabeceo }, a: { rumbo: falta, cabeceo: a.cabeceo - c.cabeceo }, t: 0, s: sinMovimiento() ? 0 : ms / 1000 };
 }

 dejarDeMirar() { this.giro = null; }

 private centrando: Escena['giro'] = null;
 /** De pie o en la bici, parado y sin nada entre manos: la cámara no la lleva nadie más que quien mira. En lo alto, no: la cámara es de quien busca por dónde bajar. Con el extintor a cuestas tampoco, ni mientras se monta o se carga (que es a cuestas): la altura de la pieza sale de adónde se mira. */
 get enReposo(): boolean {
  return this.modo === 'calle' && parado(this.jugador) && !this.creacion && !this.pegado && !this.pegada && !this.trepa && !this.enAlto && !this.paso && !this.atropello && !this.reaparicion
   && !this.cogido && !this.dibuja.meta && !this.dibuja.k && !this.transicion?.a && !this.tiro && !loLlevas(this.llevas) && !this.gestual.emote && (!this.giro || this.giro === this.centrando);
 }
 /** Lleva la cámara detrás del muñeco, hacia donde mira él; con una pared a la espalda, en tres cuartos. */
 centrarCamara() {
  const c = this.calleActual, r = rumboDeFrente(this.aqui(), this.pies(), this.jugador.rumbo, c.rumbo, this.encuadre()), falta = Math.atan2(Math.sin(r - c.rumbo), Math.cos(r - c.rumbo));
  if (Math.abs(falta) < 0.02 && Math.abs(c.cabeceo) < 0.02) return;
  this.giro = this.centrando = { de: { rumbo: c.rumbo, cabeceo: c.cabeceo }, a: { rumbo: falta, cabeceo: -c.cabeceo }, t: 0, s: sinMovimiento() ? 0 : 0.6 + 0.2 * Math.abs(falta) };
  this.despertar();
 }
 /** Si se estaba centrando sola, la deja donde va: quien juega ha vuelto. */
 dejarDeCentrar() { if (this.giro === this.centrando) this.giro = null; }

 /** Hacia dónde mira la cámara o, si se está girando sola, hacia dónde acabará mirando. */
 get rumboFinal(): number { return this.giro ? this.giro.de.rumbo + this.giro.a.rumbo : this.calleActual.rumbo; }

 private encuadre(): Encuadre {
  const suelto = encuadrePara(this.camara.aspect), normal = this.cuelga ? mezclarEncuadre(suelto, encuadreColgado(this.camara.aspect, this.altoColgado), this.cuelga) : suelto, tr = this.transicion;
  return tr ? mezclarEncuadre(tr.de, tr.a ?? normal, suave(tr.t)) : normal;
 }

 /** El encuadre, con lo que la cámara lleva ya apartado. */
 private conHombro(e: Encuadre): Encuadre { return { ...e, lado: this.lado, ...(this.hombro && { fuera: this.hombro }), ...(this.subida && { tras: hombroEscalera(this.subida.e, this.jugador.p)?.tras }) }; }

 private pies(): [number, number, number] {
  return [this.jugador.p[0], this.jugador.y, this.jugador.p[1]];
 }

 private camaraAhora() {
  const { rumbo, cabeceo } = this.calleActual;
  return camaraDetras(this.aqui(), this.pies(), rumbo, cabeceo, this.conHombro(this.encuadre()), this.distancia);
 }

 /** Desde dónde se miraría estando en p hacia `rumbo`; null si ahí la cámara no cabe o no vería bien. */
 ojoEn(p: Punto, rumbo: number): Punto | null {
  return ojoDetras(this.mundo(), p, rumbo, encuadrePara(this.camara.aspect));
 }

 /** Pide que se llame a alPaso en cada fotograma hasta que diga que ya no hace falta. */
 despertar() {
  if (!this.despierta) { this.despierta = true; this.ultimoPaso = performance.now(); }
  this.pedirDibujo();
 }

 /**
  * Baja volando desde donde esté la cámara hasta la pose dada. Si lo que se verá al llegar aún no está hecho,
  * el vuelo espera a que lo esté (se hace en segundo plano): así ni el vuelo ni el aterrizaje se atascan.
  */
 bajarA(pedida: Pose, ms = 2500) {
  if (this.cerrada?.()) return;
  const x = this.pendiente;
  if (x && x.estado !== 'libre') {
   // Recargar no libra: se baje donde se baje, se sale por la puerta de la comisaría o del hospital.
   const sede = sortearSede(x.p, Math.random, x.estado === 'cogido' ? this.sedeDePrueba ?? undefined : x.estado, this.radioAlCargar);
   x.estado = sede.tipo;
   this.suPuerta = puertaDe(this.mundo(), sede);
   pedida = this.suPuerta ? { p: this.suPuerta.sale, rumbo: this.suPuerta.rumbo } : { p: sitioConSalida(this.mundo(), x.p, this.cruceDeSiempre), rumbo: x.rumbo };
  } else if (x && pedida !== this.ultimaCalle) this.pendiente = null; // se ha elegido otro sitio
  // En un tejado se sigue en el sitio justo: si de ahí no se sale, ya lo sacará `desatascar`, a trozos. Si ya no hay tejado o no se cabe, en la acera más cercana.
  const libre = this.pendiente?.estado === 'libre' ? this.pendiente : null, m = this.mundo();
  let y = libre && !libre.abajo ? dondeSeguir(m, libre.p, libre.y) : undefined;
  const q = libre && !libre.abajo && y === undefined ? desatascar(m, libre.p, alturaSuelo(m, libre.p), this.cruceDeSiempre) : null;
  if (q) { console.warn('desatascado al cargar', libre!.p, libre!.y); pedida = { p: q.p, rumbo: pedida.rumbo }; }
  const pose: Pose = y !== undefined ? { ...pedida, y } : libre?.abajo ? pedida : conSitioDetras(this.mundo(), pedida, encuadrePara(this.camara.aspect));
  this.foco = [...pose.p] as Punto;
  this.bajada = { pose: { p: [...pose.p] as Punto, rumbo: pose.rumbo, ...(pose.y !== undefined && { y: pose.y }) }, ms };
  this.avisarVuelo();
  this.intentarBajar();
  if (this.bajada) this.programarFondo();
 }

 private get cruceDeSiempre(): Punto { const l = this.zona.cruces; return (l.find(c => c.id === AJUSTES.esquina.cruce) ?? l[0])?.p ?? [0, 0]; }

 /**
  * Red de seguridad: a quien está de pie y quieto donde no se cabe, o de donde no se sale, lo pone en el sitio bueno más cercano.
  * Se mira antes de guardar la partida, pero el guardado no espera: lo que no quepa en `vertical.busca` ms sigue en los fotogramas siguientes, y si al final hay que moverlo, avisa para volver a guardar.
  */
 desatascar(): void {
  const { p, y } = this.jugador;
  if (this.buscando || !(this.desatascable || (this.redSeguridad?.desde != null && this.rescatable))) return;
  this.buscando = { p: [p[0], p[1]], y, t: performance.now() / 1000, pasos: pasosDesatascar(this.mundo(), [p[0], p[1]], y, this.cruceDeSiempre) };
  this.seguirBuscando();
  if (this.buscando) this.despertar();
 }
 private buscando: { p: Punto; y: number; t: number; pasos: Generator<void, Sitio | null> } | null = null;
 /** Tras moverlo fuera de un guardado. */
 alDesatascar?: () => void;

 // ---------- el mapa de revisión (?huecos=1) ----------

 /** Lo que se está revisando, pintado sobre la vista aérea. */
 revision: Revision | null = null;
 /** Se ha tocado desde el aire algo de lo que se revisa. */
 alRevisar?: (x: Revisado) => void;
 /** Pone sobre el barrio los huecos y los tejados que se revisan: solo se ven desde el aire. */
 revisar(huecos: readonly Hueco[], tejados: readonly { id: string; alto: number }[]): Revision {
  const suyos = new Map(this.zona.edificios.map(e => [e.id, e])), t = this.grafico.terreno;
  if (this.revision) { this.escena.remove(this.revision.grupo); this.revision.dispose(); }
  this.revision = new Revision(huecos, tejados.flatMap(x => { const e = suyos.get(x.id); return e ? [{ e, alto: x.alto }] : []; }), id => { const e = suyos.get(id); return e ? t.base(e) + e.altura : null; }, p => t.cota(...p));
  this.revision.grupo.visible = this.modo !== 'calle';
  this.escena.add(this.revision.grupo);
  this.pedirDibujo();
  return this.revision;
 }
 /** Dónde cae en la pantalla ese punto del barrio, en píxeles de CSS desde la esquina del lienzo; null si queda detrás o fuera. */
 enPantalla(x: number, y: number, z: number): [number, number] | null {
  const v = new THREE.Vector3(x, y, z).project(this.camara);
  return v.z > 1 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1 ? null : [((v.x + 1) / 2) * this.lienzo.clientWidth, ((1 - v.y) / 2) * this.lienzo.clientHeight];
 }
 /** La vista aérea, de cerca y encima de ese punto. */
 mirarDesdeElAire(c: Punto): void {
  this.aireActual = { ...this.aireActual, zoom: zoomMinimo(this.distanciaAerea()), centro: [c[0], c[1]] };
  if (this.modo === 'aire') this.aerea();
 }

 /** Cuántas veces ha tenido que sacar a la calle la red de seguridad, y desde cuándo se sabe que no hay salida (huecos.ts). */
 redSeguridad: Red = redNueva();
 /** La red de seguridad te ha sacado a la calle: cuántas van. */
 alRescate?: (veces: number) => void;

 /** De pie y quieto, y sin nadie detrás, avisado ni avisando: serviría para escapar. */
 private get desatascable(): boolean { return this.rescatable && parado(this.jugador); }
 /** Lo mismo, aunque ande: en un sitio sin salida se puede dar vueltas. */
 private get rescatable(): boolean {
  return this.modo === 'calle' && !this.volando && !this.abajo && !this.trepa && !this.bici && !this.paso && !this.atropello && !this.reaparicion && !this.cogido && !this.creacion && !this.pegando && this.jugador.estado === 'suelo'
   && !this.perseguido && !this.patrulla?.alerta && !this.chivatazo && !this.vigilantes.some(x => x.v.fase === 'acude') && !this.transeuntes?.gente.some(x => x.animo === 'llama');
 }

 /** Otro trozo de la búsqueda. Si se ha ido de allí se deja sin más; si al acabar no toca moverlo, también, y ya se volverá a mirar. */
 private seguirBuscando(): boolean {
  const b = this.buscando, j = this.jugador;
  if (!b) return false;
  // Quien se va de donde se miraba, se deja; salvo que ya se sepa que está donde no hay salida, que ahí se dan vueltas.
  const red = this.redSeguridad ?? redNueva(), movido = j.p[0] !== b.p[0] || j.p[1] !== b.p[1] || j.y !== b.y;
  if (this.modo !== 'calle' || (movido && red.desde === null)) { this.buscando = null; return false; }
  // Un tejado grande sin salida lleva más de un segundo de cuentas: pasada la espera, se acaba de mirar con más prisa, que quien está ahí ya no juega a nada.
  const hasta = performance.now() + (performance.now() / 1000 - b.t > AJUSTES.calle.red.espera ? AJUSTES.calle.red.prisa : AJUSTES.vertical.busca);
  let r = b.pasos.next();
  while (!r.done && performance.now() < hasta) r = b.pasos.next();
  if (!r.done) return false;
  this.buscando = null;
  const q = r.value, seQueda = !movido && this.desatascable, m = this.mundo(), cabia = libre(m, b.p, true, enTejado(m, b.p, b.y) ? b.y : undefined);
  // Apartarlo de una pared o sacarlo de dentro de un edificio, al momento y solo si sigue quieto; sacarlo de donde cabe pero no hay salida, a los segundos de saberlo.
  const { red: sig, hace } = pasoRed(red, { de: b.p, a: q && q.p, cabia, seQueda, ahora: performance.now() / 1000, empezo: b.t }, AJUSTES.calle.red);
  this.redSeguridad = sig;
  if (!q || hace === 'nada' || !this.rescatable) return false;
  console.warn(hace === 'saca' ? 'sin salida: a la calle' : 'desatascado', j.p, j.y, '->', q.p, q.y);
  if (hace === 'saca') this.alRescate?.(sig.rescates);
  this.dejarDePie([q.p[0], q.p[1]], q.y, j.rumbo);
  this.calleActual.p = [q.p[0], q.p[1]];
  this.colocarCamaraCalle();
  this.despertar();
  return true;
 }

 // ---------- seguir donde se dejó ----------

 /** Lo que hay que devolverle al jugador en cuanto baje a la calle, tras recargar. */
 private pendiente: Partida | null = null;
 private suPuerta: Puerta | null = null;
 /** Se recargó con la policía, un vigilante o un guardia detrás. */
 private huia = false;

 /** Cómo está el jugador, para seguir igual si se recarga; null mientras vuela o si aún no ha bajado. */
 get situacion(): Situacion | null {
  const u = this.ultimaCalle, comun = { latas: this.latas, castigado: this.castigado };
  if (this.pendiente || this.volando) return null;
  if (this.modo !== 'calle') return u && { ...comun, p: u.p, rumbo: u.rumbo, abajo: false, estado: 'libre', cojera: 0, stamina: 1, llamando: null };
  const { p } = this.jugador, { rumbo } = this.calleActual, a = this.atropello, r = this.reaparicion, en = this.abajo || a || r ? { p: [p[0], p[1]] as Punto, y: undefined } : dondeGuardar(this.mundo(), this.jugador, { subida: this.subida, colgado: this.cuerda, escalada: this.escalada }), g = this.guardia?.v, llega = r?.llega;
  const perseguido = (!!this.patrulla && this.patrulla.estado.fase !== 'calma') || this.perseguido;
  const avisan = this.transeuntes?.gente.some(x => x.animo === 'llama') || (this.abajo && (!!this.chivatazo || !!g?.avisado));
  return {
   ...comun, p: llega?.p ?? en.p, ...(!llega && !a && !r && en.y !== undefined && { y: en.y }), rumbo: llega?.rumbo ?? rumbo, abajo: this.abajo && !llega,
   // Cayendo a matarse ya está perdido: guardarlo como libre dejaría que recargar librara.
   estado: a?.muere || caidaMortalEnCurso(this.aqui(), this.jugador) ? 'hospital' : r && !llega ? r.puerta?.sede.tipo ?? 'comisaria' : perseguido ? 'cogido' : 'libre',
   cojera: a ? AJUSTES.atropello.cojera : this.cojera, stamina: this.stamina.valor, llamando: avisan ? [this.lugarDelito[0], this.lugarDelito[1]] : null,
  };
 }

 /** Al cargar la web: las latas, ya; lo demás, al bajar. */
 retomar(x: Partida): void {
  const abajo = x.abajo && !!this.noviciado?.piezas.some(q => enPlanta(q.planta, x.p));
  this.pendiente = { ...x, abajo };
  this.huia = x.estado === 'cogido';
  this.ultimaCalle = { p: x.p, rumbo: x.rumbo };
  this.castigado = x.castigado;
  this.alLatas?.(this.latas = x.latas);
 }
 /** Dónde seguir, si la partida por retomar se jugaba con el enlace de ese cruce; null: con cualquiera. */
 sigueEn(cruce: number | null): Pose | null { return this.pendiente && (cruce === null || this.pendiente.cruce === cruce) ? this.ultimaCalle : null; }

 private alLlegar(): void {
  const x = this.pendiente;
  this.pendiente = null;
  if (!x) return;
  if (x.estado !== 'libre') {
   const tipo = x.estado === 'hospital' ? 'hospital' : 'comisaria', antes = this.latas;
   if (this.suPuerta) this.salirPor(this.suPuerta);
   this.suPuerta = null;
   this.latas = Math.min(antes, AJUSTES.sedes.latas[tipo]);
   this.castigado = true;
   this.alLatas?.(this.latas);
   this.mochila?.llenar(this.latas);
   // Solo si se recargó huyendo: lo demás ya se había dicho antes de recargar.
   this.alPerder?.({ tipo, latas: antes - this.latas, fuera: true, causa: this.huia || tipo === 'comisaria' ? 'policia' : 'coche', contada: !this.huia });
   return;
  }
  if (x.abajo) {
   const n = this.noviciado!, m = n.mundo, enVia = m.terreno.cota(...x.p) < n.y.anden - 0.3, p = enVia ? aSalvo(n, x.p) : sitioDePie(m, x.p);
   this.abajo = true;
   this.jugador = crearJugador(m, p, x.rumbo);
   this.calleActual.p = [p[0], p[1]];
   this.muneco?.colocar(this.pies(), x.rumbo);
   this.lado = ladoLibre(m, this.pies(), x.rumbo, 0, this.encuadre());
   this.distancia = alcance(m, this.pies(), x.rumbo, 0, { ...this.encuadre(), lado: this.lado }).comoda;
   this.colocarCamaraCalle();
   this.cambiarDeGente();
  }
  this.cojera = x.cojera;
  this.stamina.valor = x.stamina;
  this.alStamina?.(x.stamina, false);
  // Quien estaba llamando ha tenido tiempo de sobra.
  if (!x.llamando) return;
  this.lugarDelito = x.llamando;
  this.yDelito = undefined;
  if (this.enMetro) this.chivatazo = { t: 1, p: x.llamando };
  else this.llamarA(x.llamando);
 }

 /** Si no se puede bajar a la calle (el calabozo). Quien contesta ya lo dice en pantalla. */
 cerrada: (() => boolean) | null = null;
 /** A la vista aérea, sin vuelo. `suelta`: quien te siguiera te deja, y se sale aunque se esté trepando, colgado o cayendo. */
 dejarLaCalle(suelta = false) {
  this.bajada = null;
  if (this.modo !== 'calle') return;
  if (suelta) {
   this.patrulla?.abandonar(); this.dejarloLosVigilantes();
   this.trepada = this.subida = this.escalada = this.cuerda = null;
   if (this.enPlenaCaida) this.jugador = { ...this.jugador, estado: 'suelo', cima: undefined };
  }
  this.subir(0);
 }

 private retratos: { aspecto: string; lienzo: HTMLCanvasElement } | null = null;
 /** El retrato del jugador para el expediente: uno mientras no cambie lo que lleva. null si el muñeco aún no está hecho. */
 get retrato(): HTMLCanvasElement | null {
  if (!this.muneco || this.destruida || this.renderer.getContext().isContextLost()) return null;
  if (this.retratos?.aspecto !== this.aspecto) this.retratos = { aspecto: this.aspecto, lienzo: medido('retrato', () => retratar(this.renderer, this.muneco!, this.materiales.muneco, this.aspecto)) };
  return this.retratos.lienzo;
 }
 /** El muñeco de cuerpo entero y vuelto `giro` rad, con lo que lleva: para probarse la ropa. El lienzo es siempre el mismo, y se monta la primera vez que se pide. */
 retratoGirado(giro: number): HTMLCanvasElement | null {
  if (!this.muneco || this.destruida || this.renderer.getContext().isContextLost()) return null;
  this.probador ??= new Probador(this.muneco, this.materiales.muneco);
  return this.probador.pintar(this.renderer, this.aspecto, giro);
 }
 private probador: Probador | null = null;
 /** Te han cogido o ha muerto, y todavía no ha salido por la puerta. */
 get porSalir(): boolean { return !!this.reaparicion || !!this.atropello?.muere; }

 /** Sube volando a la vista aérea. */
 subir(ms = 1500) {
  if (this.trepa || this.enPlenaCaida) return;
  this.bajada = null;
  this.alTren?.(0);
  // Desde el metro se sube por la boca más cercana: volando derecho se atravesaría el suelo.
  if (this.abajo) { const { p } = this.calleActual, lejos = (b: { p: Punto }) => Math.hypot(b.p[0] - p[0], b.p[1] - p[1]); this.calle(llegadaA(this.mundo(), [...this.noviciado!.bocas].sort((a, b) => lejos(a) - lejos(b))[0])); }
  if (this.modo === 'calle') this.ultimaCalle = { p: [...this.calleActual.p] as Punto, rumbo: this.calleActual.rumbo };
  // Con la vista acercada, sube encima de donde estás; sin acercar, a la vista de todo el barrio.
  const a = this.aireActual;
  if (a.zoom < 1) a.centro = limitarCentro(this.calleActual.p, a.zoom, zoomMinimo(this.distanciaAerea()), this.barrio);
  const { posicion, mira } = this.poseAereaActual();
  const destino = new THREE.Object3D();
  destino.position.copy(posicion);
  destino.lookAt(mira);
  this.ponerModo('aire');
  this.volar(destino.position, destino.quaternion, ms, () => this.aerea());
 }

 /**
  * Pega un póster: el muñeco se acerca y lo pega con la mano (con «reducir movimiento» aparece ya pegado y seco).
  * Devuelve los ms que tarda hasta quedar pegado.
  */
 pegarPoster(p: Poster, firma: string): number {
  this.dejarDePegar();
  const t = tramoDe(new Map(this.paredes.map(e => [e.id, e])), p.edificio, p.tramo, this.grafico.terreno);
  const anima = !sinMovimiento(), va = anima && !!t && this.modo === 'calle' && !this.volando;
  this.posteres.pegar(p, firma, anima, va);
  this.pedirDibujo();
  if (!va) return anima ? PEGAR_MS : 0;
  this.dejarBici();
  const sitio = { tramo: t, s: p.s, y: p.y }, de: Punto = [...this.calleActual.p], pies = puestoParaPegar(this.aqui(), sitio, de);
  const metros = Math.hypot(pies[0] - de[0], pies[1] - de[1]), s = metros < 0.05 ? 0 : Math.max(0.3, metros / 3);
  this.ponerAgachado(false);
  this.pegado = { sitio, pies, de, t: 0, s };
  this.despertar();
  return s * 1000 + PEGAR_MS;
 }

 /** El centro de una pegatina en la escena: su altura es sobre el terreno al pie del objeto. */
 puntoPegatina(s: SitioObjeto): Vec3 {
  const talla = this.pegatinas.enTalla(s);
  if (talla) return talla;
  const { centro: [x, y, z] } = puntoDe(s, 0), pie = this.zona.pegables.find(o => o.id === s.superficie.objeto)?.p ?? [x, z];
  return [x, this.grafico.terreno.cota(pie[0], pie[1]) + y, z];
 }

 /**
  * Pega una pegatina, ya guardada: el muñeco se acerca y la pone con la mano (con «reducir movimiento» aparece ya).
  * Devuelve los ms que tarda hasta quedar pegada.
  */
 pegarPegatina(p: Pegatina, sitio: SitioObjeto): number {
  this.dejarDePegar();
  if (sinMovimiento() || this.modo !== 'calle' || this.volando) return 0;
  this.dejarBici();
  this.pegatinas.ocultar(p.id); // antes de que React la ponga: si no, se vería ya
  const de: Punto = [...this.calleActual.p], pies = puestoParaObjeto(this.aqui(), sitio, de);
  const metros = Math.hypot(pies[0] - de[0], pies[1] - de[1]), s = metros < 0.05 ? 0 : Math.max(0.3, metros / 3);
  this.ponerAgachado(false);
  this.pegada = { punto: this.puntoPegatina(sitio), pies, de, t: 0, s, ms: 0 };
  this.despertar();
  return s * 1000 + TIEMPOS_PEGATINA.gesto;
 }

 /** Se está pegando un póster o una pegatina: no se anda ni se pega otro (mirar sí). */
 get pegando(): boolean { return this.posteres.bloquea || !!this.pegada; }

 /** Hay un vuelo en marcha (bajando o subiendo): los controles esperan. */
 get volando(): boolean { return this.animacion !== null || this.bajada !== null; }

 /** Media apertura horizontal de la cámara (rad): en un móvil en vertical, unos 16°. */
 semiAnchoVista(): number {
  return Math.atan(Math.tan((this.camara.fov * Math.PI) / 360) * this.camara.aspect);
 }

 /** Hacia dónde mira la cámara en horizontal, como rumbo. */
 rumboCamara(): number {
  const d = this.camara.getWorldDirection(new THREE.Vector3());
  return Math.atan2(d.x, d.z);
 }

 private volar(posicion: THREE.Vector3, giro: THREE.Quaternion, ms: number, alFinal: () => void) {
  const p0 = this.camara.position.clone(), q0 = this.camara.quaternion.clone();
  const p1 = posicion.clone(), q1 = giro.clone();
  let inicio = -1;
  // Con «reducir movimiento» en el sistema se llega sin animación.
  if (sinMovimiento()) ms = 0;
  this.ponerModo('aire');
  this.animacion = ahora => {
   if (inicio < 0) inicio = ahora;
   const t = ms > 0 ? Math.min(1, (ahora - inicio) / ms) : 1, s = suave(t);
   this.camara.position.lerpVectors(p0, p1, s);
   this.camara.quaternion.slerpQuaternions(q0, q1, s);
   this.ajustarProfundidad();
   if (t >= 1) { this.animacion = null; alFinal(); return false; }
   return true;
  };
  this.pedirDibujo();
 }

 private ponerModo(m: Modo) {
  this.verRejas(true);
  const cambia = this.modo !== m;
  if (cambia) { this.modo = m; this.alCambiarModo?.(m); }
  const enCalle = m === 'calle';
  for (const x of this.grafico.aristas) x.visible = !enCalle;
  if (this.revision) this.revision.grupo.visible = !enCalle;
  this.materiales.cristal.uniforms.aire.value = enCalle ? 0 : 1;
  if (enCalle) { this.materiales.blanco.color.copy(this.cielo.blanco); this.conDetalle.clear(); if (this.marcas) this.marcas.puntos.visible = false; }
  this.materiales.edificio.polygonOffset = !enCalle; // las paredes, un píxel por detrás de sus aristas
  this.materiales.cebra.color.set(enCalle ? this.cielo.cebra : PINTURA_AIRE);
  this.sol.castShadow = enCalle;
  this.niebla.near = enCalle ? CALLE.nieblaCerca : AIRE.niebla;
  this.niebla.far = enCalle ? CALLE.nieblaLejos : AIRE.niebla * 2;
  if (this.muneco) this.muneco.grupo.visible = enCalle;
  if (!enCalle) {
   this.dejarDeCrear();
   this.dejarDePegar();
   this.reaparicion = null;
   this.fx?.rotor(null);
   if (this.coche) this.coche.grupo.visible = false;
   this.dejarBici();
   for (const x of [...this.motos, this.dibujoBicis]) if (x) x.grupo.visible = false;
   for (const x of [...this.policias, ...this.peatones.values(), ...this.vigilantes.map(v => v.figura), ...this.deMetro()]) x.grupo.visible = false;
   this.ajenos?.esconder();
   this.policiaAjena?.esconder();
   for (const x of this.regaladas) { x.lata.grupo.visible = false; this.latasLibres.push(x.lata); }
   this.regaladas = [];
   this.vistos = [];
   this.sinLosDemas();
   if (this.flota) this.flota.grupo.visible = false;
   if (this.dibujoLatas) this.dibujoLatas.malla.visible = false;
   if (this.bichos) this.bichos.malla.visible = false;
   this.carros?.poner([]);
   if (this.delBalcon) this.delBalcon.figura.grupo.visible = this.delBalcon.obra.visible = false;
   if (this.cosas) for (const d of [this.cosas.dibujoValvulas, this.cosas.dibujoBotes, this.cosas.dibujoExtintores]) d.malla.visible = false;
   if (this.labor) this.cambiarLlevas(this.llevas, null);
   if (this.dibujoPizza) this.dibujoPizza.grupo.visible = false;
   this.atropello = null;
   this.borde?.poner(null, 0, 0, true);
   this.cabo?.poner(null);
   this.rayas?.poner(null);
   this.frases.vaciar();
   this.escupitajos.vaciar();
  }
  if (!enCalle) {
   if (cambia) this.verPegado(null); // al subir, el póster a medias queda pegado; lo de cerca lo vuelve a enseñar verDesdeElAire
   this.pegatinas.ver(null);
   this.carteles?.ver(null);
   this.rotulosSedes?.ver(null);
   this.monumentos.ver(null);
   this.bocas?.ver(null);
  }
 }

 /** near y far según la altura: en el aire lejos, en la calle cerca (para la precisión de los contornos). */
 private ajustarProfundidad() {
  const { x, y, z } = this.camara.position, h = y - this.grafico.terreno.cota(x, z);
  if (this.modo === 'calle') { this.camara.near = CALLE.near; this.camara.far = CALLE.far; }
  else { this.camara.near = Math.min(AIRE.near, Math.max(CALLE.near, h * 0.01)); this.camara.far = Math.min(AIRE.far, Math.max(CALLE.far, CALLE.far + h * 2.5)); }
  this.camara.updateProjectionMatrix();
  // Cerca del suelo (al bajar o subir) la maqueta deja paso a la calle: el suelo sigue más allá del borde y el fondo es papel.
  const k = this.modo === 'calle' ? 0 : Math.max(0, Math.min(1, (h - MAQUETA.desde) / (MAQUETA.hasta - MAQUETA.desde)));
  this.maqueta.ver(k > 0);
  this.ponerAtmosfera(k);
  if (this.modo === 'aire') this.verDesdeElAire(k);
  (this.escena.background as THREE.Color).lerpColors(this.cielo.papel, this.mesa, k);
 }

 private hacerFarolas() {
  if (!this.farolas) this.escena.add((this.farolas = new Farolas(this.zona.pegables, this.grafico.terreno)).malla);
 }

 /** Cambia entre el día y la noche tras el siguiente fotograma. `antes`: justo después de dibujarlo, con el lienzo aún como estaba. */
 cambiarNoche(si: boolean, antes: () => void) {
  this.trasDibujar = () => { antes(); this.ponerNoche(si); };
  this.pedirDibujo();
 }

 /** De noche o de día. Solo se nota a pie de calle: la maqueta es siempre de día. */
 ponerNoche(si: boolean) {
  if (si === this.deNoche) return;
  this.deNoche = si;
  if (si) this.hacerFarolas();
  this.ajustarProfundidad();
  this.pedirDibujo();
 }

 /** El dibujo del suelo y la noche: enteros en la calle, nada desde el aire y, al bajar o subir, según la altura (`k`, de 0 a 1). Abajo en el metro no hay noche. */
 private ponerAtmosfera(k: number) {
  const calle = this.modo === 'calle', f = calle ? 1 : this.animacion ? 1 - k : 0;
  ponerPavimento(f);
  const noche = this.deNoche && !(calle && this.sinCalle) ? f : 0;
  if (!this.cielo.poner(noche)) return;
  this.farolas?.poner(noche);
  this.frases.deNoche(noche > 0.5);
  if (calle) { this.materiales.blanco.color.copy(this.cielo.blanco); this.materiales.cebra.color.copy(this.cielo.cebra); }
 }

 /** Coloca al muñeco y la cámara detrás de él, y actualiza sombras y trozos visibles. No avanza el tiempo. */
 colocarCamaraCalle() {
  const { p, rumbo, cabeceo } = this.calleActual, pies = this.pies(), { posicion } = this.camaraAhora();
  if (!this.atropello) this.colocarMuneco();
  // De la cámara al eje del cuerpo: muy cerca, el muñeco se desvanece para no tapar la vista.
  this.muneco?.opacidad(opacidad(Math.hypot(posicion[0] - pies[0], posicion[2] - pies[2], Math.max(0, posicion[1] - pies[1] - 1.6))));
  this.camara.position.set(...posicion);
  this.camara.rotation.set(cabeceo, rumbo + Math.PI, 0, 'YXZ');
  const cr = this.creacion;
  despejar(cr ? suave(cr.t) : 0);
  if (!cr) this.verRejas(!(this.transicion?.a && this.mirado && rejaDelante(this.aqui(), [posicion[0], posicion[2]], this.mirado, 0.4)));
  if (cr) {
   const k = suave(cr.t);
   this.camara.position.lerp(new THREE.Vector3(...cr.puesto.camara), k);
   this.camara.quaternion.slerp(GIRO_PINTAR.setFromRotationMatrix(MATRIZ_PINTAR.lookAt(DESDE_PINTAR.set(...cr.puesto.camara), HACIA_PINTAR.set(...cr.puesto.mira), ARRIBA)), k);
   // Va por delante de lo que pinta: casi transparente, solo con su silueta.
   if (!cr.vista) this.muneco?.opacidad(1 - (1 - TRANSLUCIDO) * k, true);
   else { // de lejos se le ve entero; por sus ojos deja de verse por el camino, aunque la cámara se quede detrás de él
    const { x, y, z } = this.camara.position;
    this.muneco?.opacidad(Math.min(cr.modo === 'ojos' ? Math.max(0, 1 - k / 0.7) : 1, opacidad(Math.hypot(x - pies[0], z - pies[2], Math.max(0, y - pies[1] - 1.6)))));
   }
  }
  this.ponerBoquilla();
  if (this.ojos) this.mirarElCuaderno(suave(this.ojos));
  this.ajustarProfundidad();
  this.avisarHoja();
  const cx = Math.round(p[0] / SOMBRA.redondeo) * SOMBRA.redondeo, cz = Math.round(p[1] / SOMBRA.redondeo) * SOMBRA.redondeo;
  this.colocarSol(cx, cz);
  this.actualizarVisibles();
  this.pedirDibujo();
 }

 /** El tubo del extintor mientras se pinta: en la mano del muñeco o, por sus ojos, en la única que se ve. */
 private ponerBoquilla() {
  const c = this.creacion, m = this.muneco;
  if (!c?.vista || !c.entra || !m || !this.aCuestas || this.atropello || this.caida || (c.modo === 'ojos' && c.t < 0.8)) { this.boquilla?.quitar(); return; }
  if (!this.boquilla) { this.boquilla = new Boquilla(figurasDe(m).cosas.clone(), PIEL); this.escena.add(this.boquilla.grupo); }
  const meta = META.set(...(this.mano ?? c.puesto.mira)), pared = (p: THREE.Vector3) => aLaPared(c.sitio, [p.x, p.z]);
  if (c.modo === 'ojos') { this.boquilla.anteLosOjos(this.camara, meta, pared(this.camara.position), sinMovimiento() ? 0 : Math.sin(this.reloj / 620)); return; }
  m.grupo.updateMatrixWorld(true);
  const puno = m.grupo.localToWorld(m.puno('D', PUNO)), k = suave(Math.min(1, c.t));
  // Mientras se gira, el tubo cae con el brazo; ya en su sitio, apunta.
  if (c.t < 1) meta.lerpVectors(SALE.set(puno.x, puno.y - 1, puno.z), meta, k * k);
  this.boquilla.enSuMano(puno, meta, SALE.set(-0.02, 0.455, 0).applyMatrix4(this.aCuestas.matrixWorld), pared(puno));
 }

 /** El sol, siempre con la misma inclinación, apuntando a (x, z). */
 private colocarSol(x: number, z: number) {
  const y = this.grafico?.terreno.cota(x, z) ?? 0; // la primera vez, aún sin gráfico: solo importa la inclinación
  this.sol.target.position.set(x, y, z);
  this.sol.position.set(x + SOL[0], y + SOL[1], z + SOL[2]);
  this.sol.target.updateMatrixWorld();
 }

 /** Muestra lo que queda a la vista y oculta lo demás. Lo que se ve y aún no estaba hecho se hace ya. */
 private actualizarVisibles() {
  if (!this.bajada) this.foco = [...this.calleActual.p] as Punto; // con una bajada pendiente se prepara su destino
  for (const o of this.grafico.objetos) {
   const ver = this.seVe(o);
   if (ver && !o.mallas) this.montarTrozo(o);
   for (const x of o.mallas ?? []) x.visible = ver;
  }
  for (const t of this.trazos()) {
   const ver = this.seVe(t);
   if (ver && !t.objeto) this.crearTrazosDe(t);
   this.verTrazos(t, ver);
  }
  this.verPegado(this.calleActual.p);
  this.pegatinas.ver(this.calleActual.p);
  this.carteles?.ver(this.modo === 'calle' ? this.calleActual.p : null);
  this.rotulosSedes?.ver(this.modo === 'calle' ? this.calleActual.p : null);
  this.vida.ver(this.modo === 'calle' ? this.calleActual.p : null);
  this.monumentos.ver(this.modo === 'calle' ? this.calleActual.p : null);
  this.bocas?.ver(this.modo === 'calle' ? this.calleActual.p : null);
  this.programarFondo();
 }

 private encuadrarBarrio(aspecto: number) {
  this.encuadreAereo = encuadreInicial(this.contorno, FOV, aspecto);
  this.barrio = { ...this.barrio, centro: this.encuadreAereo.centro };
 }

 private ajustarTamano() {
  const w = this.lienzo.clientWidth || 1, h = this.lienzo.clientHeight || 1;
  this.renderer.setSize(w, h, false);
  this.camara.aspect = w / h;
  this.camara.updateProjectionMatrix();
  // La vista inicial depende de la forma de la pantalla: girar el móvil acercado no debe acercar ni alejar.
  this.encuadrarBarrio(this.camara.aspect);
  const d = this.distanciaAerea(), a = this.aireActual, i = this.inicial;
  if (!i || (a.giro === i.giro && a.zoom === i.zoom && a.centro[0] === i.centro[0] && a.centro[1] === i.centro[1])) {
   this.inicial = { giro: this.encuadreAereo.giro, zoom: ZOOM_INICIAL, centro: [...this.barrio.centro] };
   this.aireActual = { ...this.inicial, centro: [...this.barrio.centro] };
  } else if (this.distanciaPrevia) this.aireActual = reencuadrar(this.aireActual, this.distanciaPrevia, d, this.barrio);
  this.distanciaPrevia = d;
  if (this.modo === 'aire' && !this.animacion) this.aerea();
  else if (this.modo === 'calle') {
   // Al girar el móvil mientras se pinta, la zona tiene que seguir cabiendo entera; el muñeco no se mueve.
   const c = this.creacion;
   if (c?.vista) { // se sigue viendo de lejos o por sus ojos, como se empezó
    const b = c.base = this.puestoChorro(c.sitio, c.de, c.modo!, c.vista.v);
    c.vista = c.meta = moverVista(c.vista, c.sitio, b.cabe, 0, 0);
    c.puesto = llevarVista(c.sitio, b, b.vista, c.vista);
   } else if (c) c.puesto = { ...this.puestoPara(c.sitio, c.de), pies: c.puesto.pies };
   this.colocarCamaraCalle();
   this.despertar();
  }
  else this.pedirDibujo();
 }

 private programarLuces() {
  const s = this.reloj / 1000;
  encenderLuces(this.materiales, estadoLuces(s));
  if (this.modo === 'calle' || this.conDetalle.size) this.pedirDibujo();
  this.temporizador = setTimeout(() => this.programarLuces(), proximoCambio(s) * 1000 + 20);
 }

 // ---------- dibujo ----------

 private alRestaurar = () => {
  if (this.modo === 'calle' && !this.animacion) this.colocarCamaraCalle();
  else this.pedirDibujo();
 };

 /** El reloj del juego, en ms: el del navegador sin lo que ha estado parado. De él van los semáforos y las luces de la patrulla. */
 private get reloj(): number { return (this.congeladaEn ?? performance.now()) - this.parado; }

 /** Para el tiempo del juego, o lo reanuda donde estaba: nadie se mueve y los semáforos no cambian. */
 congelar(si: boolean) {
  if (si === (this.congeladaEn !== null) || this.destruida) return;
  const t = performance.now();
  if (si) { clearTimeout(this.temporizador); this.congeladaEn = t; return; }
  this.parado += t - this.congeladaEn!;
  this.congeladaEn = null;
  this.ultimoPaso = t;
  this.programarLuces();
  this.despertar();
 }

 pedirDibujo() {
  if (this.montada && !this.raf) this.raf = requestAnimationFrame(this.fotograma);
 }

 private fotograma = (ahora: number) => {
  this.raf = 0;
  // Con el tiempo parado se vuelve a dibujar lo mismo (al cambiar de tamaño, por ejemplo), y lo único que se mueve es quien se sienta a dibujar o deja una labor.
  if (this.congeladaEn !== null) {
   if (this.despierta) {
    const dt = Math.min(0.1, Math.max(0, (ahora - this.ultimoPaso) / 1000));
    this.ultimoPaso = ahora;
    this.avanzarParado(dt);
   }
  } else {
   if (this.animacion && this.animacion(ahora)) this.pedirDibujo();
   if (this.despierta) {
    const dt = Math.min(0.1, Math.max(0, (ahora - this.ultimoPaso) / 1000));
    this.ultimoPaso = ahora;
    this.despierta = this.alPaso?.(dt) ?? false;
    if (this.despierta) this.pedirDibujo();
   }
   if (this.modo === 'aire' && this.alejarHelicoptero(ahora)) this.pedirDibujo();
   if (this.posteres.animar(ahora)) this.pedirDibujo();
   const obra = (this.creacion ?? this.pegado)?.sitio, pared = obra && enMundo(obra.tramo, obra.s, obra.y, 0).centro;
   this.vida.despejar(pared ? [pared[0], pared[2]] : null);
   if (!(this.modo === 'calle' && this.enLoHondo) && this.vida.animar(ahora, this.modo === 'calle' ? this.jugador : null, this.camara)) this.pedirDibujo();
  }
  this.avisarVuelo();
  if (this.piezas.preparar()) this.pedirDibujo();
  const t0 = performance.now();
  for (const x of [this.piezas, this.posteres, this.pegatinas]) x.subir(this.renderer);
  this.renderer.info.reset();
  this.renderer.shadowMap.needsUpdate = this.modo === 'calle';
  if (this.modo === 'calle') this.ponerReflejos();
  const tapado = this.quitarCalle();
  this.contornos.render(this.renderer, this.escena, this.camara, this.modo === 'aire');
  for (const o of tapado) o.visible = true;
  this.nombres.dibujar(this.modo === 'calle' && !this.enLoHondo ? this.ajenos?.nombres ?? [] : [], this.camara, this.renderer);
  this.frases.dibujar(this.renderer);
  const tras = this.trasDibujar;
  this.trasDibujar = null;
  tras?.();
  if (this.saliendo) { if (--this.saliendo) this.pedirDibujo(); else this.alSalir?.(); }
  this.alDibujar?.(performance.now() - t0, this.renderer.info.render.calls);
  if (this.modo === 'calle') this.alMapa?.(this.enMapa);
  // El segundo plano empieza un poco después del primer fotograma, para que la página pinte antes sus botones.
  if (!this.dibujada) { this.dibujada = true; this.fondo = setTimeout(() => { this.fondo = undefined; this.programarFondo(); }, ESPERA_FONDO_MS); }
 };

 /** En la estación, lejos de las dos escaleras: no se ve nada de la calle. */
 private get sinCalle(): boolean { return this.modo === 'calle' && this.enLoHondo && aLaCalle(this.jugador.p) >= CALLE_A_LA_VISTA; }

 /** Donde no se ve la calle, no se dibuja. Devuelve lo que ha escondido. */
 private quitarCalle(): THREE.Object3D[] {
  if (!this.sinCalle) return [];
  const queda = new Set<THREE.Object3D | undefined>([this.estacion!.raiz, this.muneco?.grupo, this.lata?.grupo, this.libreta?.malla, this.ambiente, this.sol, this.sol.target,
   // Lo que se pinta y se pega abajo, la gente y los guardias.
   this.manos?.chorro, this.loPintado, this.losPosteres, this.marco ?? undefined, this.pincel ?? undefined, this.proyectil?.grupo, this.escupitajos.raiz, ...[...this.peatones.values()].map(q => q.grupo), ...this.deMetro().map(q => q.grupo)]);
  const fuera = this.escena.children.filter(o => o.visible && !queda.has(o));
  for (const o of fuera) o.visible = false;
  return fuera;
 }

 private deMetro(): Policia[] { return [...(this.guardia ? [this.guardia.figura] : []), ...this.porteros.map(x => x.figura)]; }

 /** Las piezas sin terminar, para los mapas. */
 aMedias: AMedias[] = [];

 /** La policía sale solo mientras te persigue: si no, se vería venir a través de las paredes y el sigilo sobraría. */
 get enMapa(): EnMapa {
  const j = this.jugador, e = this.patrulla?.estado, suya = this.bici?.cual;
  return {
   p: j.p, mira: this.calleActual.rumbo, cuerpo: j.rumbo, planta: this.enLoHondo ? this.noviciado!.piezas : undefined,
   bicis: this.bicis.filter((_, k) => k !== suya),
   sedes: this.sedes,
   aMedias: this.aMedias,
   famosas: this.enLoHondo ? [] : this.deTuyas.famosas.flatMap(id => { const s = this.piezas.sitioDe(id); return s ? [{ p: obraDe(s).p }] : []; }),
   // abajo no se sabe por dónde van
   jugadores: this.enLoHondo ? [] : this.vistos.map(v => ({ p: [v.x, v.z], cuerpo: v.rumbo })),
   policias: [...(e?.fase === 'persecucion' ? e.agentes : []), ...this.vigilantes.filter(x => x.v.teSigue).map(x => x.v.agente), ...(this.guardia?.v.teSigue ? [this.guardia.v.agente] : [])].map(a => a.p),
  };
 }

 /** Cada persona cerca de ti, reflejada en el escaparate que tenga al lado (si lo tiene). */
 private ponerReflejos() {
  if (!this.muneco) return;
  const e = this.escaparates ??= medido('escaparates', () => new Escaparates(this.trazos().flatMap(t => t.fachadas), REFLEJO.pared));
  const yo = this.calleActual.p, { distancia, desvanece, opacidad } = REFLEJO;
  for (const m of [this.muneco, ...this.policias.map(x => x.muneco), ...[...this.peatones.values()].map(x => x.muneco), ...(this.ajenos?.munecos ?? []), ...(this.policiaAjena?.munecos ?? [])]) {
   if (!m.grupo.visible) continue;
   const p: Punto = [m.grupo.position.x, m.grupo.position.z];
   const o = opacidad * (1 + (AJUSTES.atmosfera.noche.reflejo - 1) * this.cielo.noche) * Math.min(1, Math.max(0, (distancia - Math.hypot(p[0] - yo[0], p[1] - yo[1])) / desvanece));
   m.reflejo.poner(o > 0 ? e.cercana(p) : null, p, o);
  }
 }

 destruir() {
  this.destruida = true;
  this.patrulla?.sinHelicoptero();
  this.fx?.rotor(null);
  this.helicoptero?.dispose();
  this.probador?.dispose(); this.probador = null;
  this.dejarDePegar();
  cancelAnimationFrame(this.raf);
  clearTimeout(this.temporizador);
  clearTimeout(this.fondo);
  this.maqueta.destruir();
  this.marcas?.destruir();
  this.farolas?.dispose();
  this.observador.disconnect();
  this.lienzo.removeEventListener('webglcontextrestored', this.alRestaurar);
  this.posteres.destruir();
  this.pegatinas.destruir();
  this.piezas.destruir();
  this.bocetos.destruir();
  this.nombres.vaciar();
  this.frases.vaciar();
  this.escupitajos.vaciar();
  this.carteles?.destruir();
  this.rotulosSedes?.dispose();
  this.vida.destruir();
  this.monumentos.destruir();
  this.bocas?.dispose();
  this.dibujoTrenes?.dispose();
  this.estacion?.dispose();
  this.quitarMarco();
  this.coche?.dispose();
  for (const x of this.motos) x.dispose();
  this.dibujoBicis?.dispose();
  for (const x of [...this.policias, ...this.peatones.values(), ...this.libres, ...this.vigilantes.map(v => v.figura), ...this.deMetro()]) x.dispose();
  this.ajenos?.dispose();
  this.policiaAjena?.dispose();
  this.flota?.dispose();
  this.lata?.dispose();
  this.mochila?.dispose();
  this.dibujoLatas?.dispose();
  this.bichos?.dispose();
  this.delBalcon?.figura.dispose();
  if (this.cosas) for (const d of [this.cosas.dibujoValvulas, this.cosas.dibujoBotes, this.cosas.dibujoExtintores]) d.dispose();
  this.manos?.dispose();
  this.boquilla?.dispose();
  this.aCuestas?.geometry.dispose();
  (this.aCuestas?.material as THREE.Material | undefined)?.dispose();
  this.dibujoPizza?.dispose();
  this.borde?.dispose();
  this.escaleras?.dispose();
  this.cornisas?.dispose();
  this.cabo?.dispose();
  this.rayas?.dispose();
  this.proyectil?.dispose();
  for (const x of [...this.latasLibres, ...this.regaladas.map(r => r.lata)]) x.dispose();
  ((this.muneco?.grupo.getObjectByName('mochila') as THREE.Mesh | undefined)?.material as THREE.Material | undefined)?.dispose(); // la forma es de todos (Figuras)
  if (this.muneco) figurasDe(this.muneco).dispose();
  soltarSignos();
  this.libreta?.destruir();
  this.muneco?.dispose();
  if (this.muestras) soltarMuestras(this.muestras);
  this.escena.traverse(o => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
  for (const m of Object.values(this.materiales)) m.dispose();
  this.contornos.dispose();
  this.renderer.dispose();
 }
}
