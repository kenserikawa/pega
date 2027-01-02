// El servidor de una zona: guarda las marcas por cuadros de 200 m, las reparte a quien los mira y las borra. No sabe nada
// de Cloudflare: recibe la base de datos, el reloj y las conexiones.
import { AJUSTES } from '../../source/src/calle/ajustes.ts';
import { deFrente } from '../../source/src/calle/pisado.ts';
import { esDelMetro } from '../../source/src/calle/noviciado.ts';
import { tramoDe } from '../../source/src/calle/pared.ts';
import { type Calle, coinciden, cuantas, duenaDe, type EnPie, medir, PARTE_EN_PIE, seTocan } from '../../source/src/comun/calles.ts';
import { aplicar, copia, type Cuadro, cuadroDe, type Novedad, vacio } from '../../source/src/comun/cuadros.ts';
import { idFirma, idMarca, ladoImagen, LIMITES, type Marca, type MarcaTrazo } from '../../source/src/comun/marcas.ts';
import { type ComoQueda, type DelNavegador, type DelServidor, idDePeticion, leerDelNavegador, type Motivo, VERSION } from '../../source/src/comun/protocolo.ts';
import type { Punto } from '../../source/datos/lib/tipos.ts';
import { GESTOS, type Gesto } from '../../source/src/comun/recorrido.ts';
import { type Indice, posicionDe } from '../../source/src/comun/sitio.ts';
import { type Dia, diaVacio, momento, nadaNuevo, type Nuevas, rato, sumarNuevas, sumarRato } from './actividad.ts';
import type { Entrada } from './cuenta.ts';
import { coger, dado, type Envio, JUNTOS, lata, mover, type Presente, repartir } from './vecinos.ts';

/** Una sentencia por llamada. `transaccion` lo deshace todo si `f` lanza. */
export interface Sql {
 /** Las leídas y escritas desde que se creó. */
 filas(): Filas;
 exec(sql: string, ...valores: (string | number | Uint8Array | null)[]): Record<string, unknown>[];
 transaccion<T>(f: () => T): T;
}
export type Filas = { leidas: number; escritas: number };
/** Lo que sobrevive a que el objeto se duerma. */
export type Ficha = { autor: string | null; cuadros: string[]; ip: string;
 /** De esta conexión, al azar, y cuándo llegó (ms): para la moderación. */
 id?: string; desde?: number;
 /** Lo que lleva puesto, si entró con cuenta. */
 aspecto?: string;
 /** Su nombre para los demás, si entró con cuenta. */
 apodo?: string;
 /** Su crew, si entró con cuenta. */
 crew?: string;
 /** Si se le ve por la calle: null hasta que dice dónde está, o si ya hay demasiada gente. */
 presente: Presente | null;
 /** Las filas que ha hecho leer en esa hora. */
 leido?: { hora: number; filas: number };
 /** Los trazos de su autor en esa hora, también los de sus otras conexiones. A la base van al irse: escribirlos con cada uno costaría más que guardarlos. */
 trazos?: { hora: number; van: number };
 /** Las cuentas que había al llegar, y lo que ha pintado desde entonces. */
 pico?: number; nuevas?: Nuevas;
 /** Se le ha dicho que mande los trazos juntos. */
 ahorra?: boolean };
/** Una cuenta conectada, para la moderación. `autor`: el principio del suyo. `calle` y `gesto`: null si no se sabe, que es lo normal si no tiene a nadie cerca. `cupo`: lo gastado en esta hora. */
export type Conectado = { id: string; autor: string; apodo: string; crew: string; desde: number; cuadros: string[]; calle: string | null; gesto: Gesto | null; huye: boolean; conexiones: number; cupo: { trazos: number; leidas: number } };
/** Los trazos de alguien en un graffiti, en orden: lo que hace falta para pintarlo. */
export type Dibujo = Pick<MarcaTrazo, 'color' | 'grosor' | 'puntos'>[];
/** Lo que se pide para verlo: por `autor:cuadro:pieza`. `null`: no cabía con lo demás; si falta, ya no está. */
export type Dibujos = { dibujos: Record<string, Dibujo | null>; firmas: Record<string, string | null> };
/** Algo que se puede quitar: un póster, una pegatina o un graffiti entero. `de`: con lo que se quita. `cuando`: null si ya no se guarda. `trazos`: los suyos en ese graffiti. */
export type Pintada = { tipo: Marca['tipo']; de: string; cuadro: string; cuando: number | null; calle: string | null; firma?: string; trazos?: number; color?: string; /** Solo en las de una cuenta; null si no cabe con las demás o no se ha leído entero. */ dibujo?: Dibujo | null; sitio: { en: string; tramo?: number; s?: number; y: number; ancho?: number; alto?: number } };
export type Pintadas = { vetado: number; pintadas: Pintada[]; /** En base64; null si ya no está. */ firmas: Record<string, string | null>; historial: { cuando: number; que: string; motivo: string }[] };
/** Para el panel: lo de los últimos días, cómo van las crews, y a quién se ha moderado. `autor`: el principio del suyo. */
export type Resumen = { dias: (Dia & { dia: string })[]; dentro: number; limite: number; crews: { crew: string; calles: number; piezas: number }[]; calles: { nombre: string; duena: string; piezas: Record<string, number> }[];
 vetados: { autor: string; hasta: number }[]; registro: { cuando: number; que: string; autor: string; motivo: string }[]; ultimas: (Pintada & { autor: string })[];
 /** Lo que está sin revisar, lo más urgente primero. `quienes`: los que han avisado. `avisada`: la primera vez. */
 denuncias: (Pintada & { autor: string; quienes: string[]; avisada: number; oculta: boolean })[] };
type Grupo = { n: number; cuando: number | null; cuadro: string; marca: Marca; /** Por su id. */ marcas: Map<string, { n: number; marca: Marca }> };
/** `borrar`: todo lo que ha pintado; al vetar puede ir `conTodo`. `cuenta`: la parte de aquí de borrar una cuenta, que la echa y lo borra todo. `restaurar`: dejar lo denunciado. */
const ACCIONES = ['expulsar', 'vetar', 'levantar', 'quitar', 'borrar', 'restaurar', 'cuenta'] as const;
type Accion = { que: typeof ACCIONES[number]; id: string | null; autor: string; motivo: string; horas: number; de: string; cuadro: string; conTodo: boolean };
/** Mientras el objeto esté despierto, cada socket tiene que ser siempre el mismo objeto `Conexion`. */
export interface Conexion { ficha: Ficha; guardarFicha(): void; enviar(m: DelServidor): void; cerrar(): void }
type Opciones = { clave: string | null; ahora: () => number; conexiones: () => Conexion[];
 /** Mientras haya algo puesto, el objeto no se puede dormir. */
 reloj: { poner(f: () => void, ms: number): unknown; quitar(id: unknown): void };
 /** Con cuentas: quién es el del token. Entonces la clave no se pide, y sin token bueno no se entra. Si lanza, que vuelva a conectar. */
 cuentas?: (token: string) => Promise<Entrada>;
 /** Con crews: en qué calle cae un punto (null, en ninguna) y si una crew sigue en juego. Sin `calleDe`, las calles no son de nadie. */
 calleDe?: (p: Punto) => string | null; vale?: (crew: string) => boolean;
 /** Otro tope para un cuadro y otro azar (de 0 a 1), en las pruebas. */
 maxCuadro?: number; azar?: () => number;
 /** Otros topes de filas, en las pruebas. */
 tope?: Filas; maxLeidas?: number };

const TABLAS = [
 'marcas (cuadro TEXT, n INTEGER, tipo TEXT, id TEXT, autor TEXT, fecha INTEGER, datos TEXT, PRIMARY KEY (cuadro, n))',
 // los trazos que aún no están en el cuadro hecho, en una fila que se reescribe: `n`, la última que ha tenido
 'lotes (cuadro TEXT PRIMARY KEY, n INTEGER, datos TEXT)',
 'cuadros (cuadro TEXT, parte INTEGER, hasta INTEGER, datos TEXT, PRIMARY KEY (cuadro, parte))',
 'firmas (id TEXT PRIMARY KEY, imagen BLOB)',
 'autores (autor TEXT PRIMARY KEY, cupo TEXT, vetado INTEGER)',
 'calles (calle TEXT PRIMARY KEY, datos TEXT)',
 'ajustes (clave TEXT PRIMARY KEY, valor TEXT)',
 // lo que ha hecho quien modera, y a quién
 'moderacion (n INTEGER PRIMARY KEY, cuando INTEGER, que TEXT, autor TEXT, motivo TEXT)',
 // lo denunciado: `aviso` mientras sean pocos, y se ve; `oculta`, desde que son LIMITES.ocultar y hasta que se revise; `vale`, si se dejó, para
 // que no se denuncie otra vez. `quien`: los que han avisado, separados por comas. `cuando`: la primera vez. `datos`: la Pintada
 'denuncias (cuadro TEXT, de TEXT, autor TEXT, cuando INTEGER, quien TEXT, estado TEXT, datos TEXT, PRIMARY KEY (cuadro, de, autor))',
 // lo de cada día (actividad.ts)
 'actividad (dia TEXT PRIMARY KEY, datos TEXT)',
];

const SUELTAS = 50;                    // filas sin meter en el cuadro hecho
/** Los trazos se reparten al momento y se guardan juntos: al rato del primero, o antes si son muchos. */
const GUARDAR = { ms: 30_000, trazos: 100, letras: 256 * 1024 };
const PARTE = 1_000_000;               // bytes de cada parte de un cuadro hecho
const EN_MEMORIA = 40 * 2 ** 20;       // de texto, entre todos los cuadros leídos
const MAX_CUADRO = 8 * 2 ** 20;        // de texto, en lo que se ve de un cuadro
const SOBRE = 100;                     // lo que ocupan, en el cuadro hecho, la n y el autor de una marca
const PESO_VACIO = 500;                // lo que se cuenta por un cuadro sin nada
const BLOQUE = 100;                    // cuántas n se reservan de una vez
const APUNTE = 50;                     // de cuántos en cuántos se apuntan los mensajes del día
const APUNTE_FILAS: Filas = { leidas: 1000, escritas: 50 }; // y las filas: apuntar también escribe
const TOPE: Filas = { leidas: 4_000_000, escritas: 80_000 }; // al día: el 80 % de lo que da el plan gratuito
const MAX_LEIDAS = 5000;               // filas por conexión y hora; entrar de cero en lo más lleno son unas 600
const HUECO = 0.02;                    // lo que se vacía de un cuadro lleno, para no tener que hacerlo con cada marca
const LIMPIEZA = 7;                    // días entre repasos de las firmas sin uso
const MAX_BORRAR = 5000;               // firmas por repaso
const PRISA = { mensajes: 60, ms: 10_000 };
export const MAX_PRESENTES = 50;               // los que se ven unos a otros; los demás solo comparten marcas
/** Las piezas terminadas que cuentan, por persona y hora. */
const MAX_PIEZAS = 60;
const MIN_CELDAS = AJUSTES.boceto.ocupa * AJUSTES.boceto.columnas * AJUSTES.boceto.filas;
const AHORRO = 10;                    // segundos entre un envío de trazos y otro, con el cupo casi gastado
const REINTENTO = 60;                  // segundos, si no se ha podido guardar
const HORA = 3_600_000, DIA = 24 * HORA;
/** De la moderación: las pintadas que se enseñan, los cuadros en los que se buscan sus graffitis, las horas que puede durar un veto, los días que se guarda lo hecho, y lo que se ve de un autor. */
const MAX_PINTADAS = 50, MAX_ABRIR = 12, VETOS = [1, 24, 168], RECUERDO = 90, CORTO = 8;
/** Las letras que ocupan como mucho los trazos de una respuesta; el primer graffiti va siempre. */
const MAX_DIBUJOS = 2_000_000;
const MODERADOR = 'moderacion';
/** Del panel: los días que se enseñan, lo moderado, las calles, lo último pintado, y de cuánta gente se busca. */
const PANEL = { dias: 90, registro: 50, calles: 30, ultimas: 30, denuncias: 30, autores: 30, deCada: 10 };

/** Lo que pide quien modera, o null si no se entiende. */
function leerAccion(x: unknown): Accion | null {
 const { accion, id, autor, motivo = '', horas = 24, de, cuadro, borrar = false } = (x ?? {}) as Record<string, unknown>;
 const que = ACCIONES.find(a => a === accion);
 if (!que || typeof borrar !== 'boolean') return null;
 const esa = typeof id === 'string' && /^[0-9a-f]{16}$/.test(id) ? id : null, suyo = typeof autor === 'string' && /^[0-9a-f]{8,64}$/.test(autor) ? autor : '';
 if (!(esa || suyo) || typeof motivo !== 'string' || motivo.length > 200 || !VETOS.includes(horas as number)) return null;
 const r: Accion = { que, id: esa, autor: suyo, motivo, horas: horas as number, de: '', cuadro: '', conTodo: que === 'borrar' || que === 'cuenta' || (que === 'vetar' && borrar) };
 if (que !== 'quitar' && que !== 'restaurar') return r;
 const q = leerDelNavegador(JSON.stringify({ t: 'quitar', id: 'm', de, cuadro }));
 return q?.t === 'quitar' ? { ...r, de: q.de, cuadro: q.cuadro } : null;
}

/** Para ir metiendo dibujos en una respuesta hasta que no quepan más. */
function dibujante() {
 let van = 0;
 return (marcas: Iterable<{ n: number; marca: Marca }>): Dibujo | null => {
  const d = [...marcas].sort((x, y) => x.n - y.n).flatMap(({ marca: m }) => (m.tipo === 'trazo' ? [{ color: m.color, grosor: m.grosor, puntos: m.puntos }] : []));
  const ocupa = JSON.stringify(d).length;
  if (van && van + ocupa > MAX_DIBUJOS) return null;
  van += ocupa;
  return d;
 };
}

/** Un cuadro en memoria. `vivo` no lleva autores, así que se puede enviar tal cual. */
type Abierto = {
 n: number; vivo: Cuadro;
 /** Hasta qué n llega el cuadro hecho de la base, y las novedades de después: todas son marcas, porque quitar algo lo rehace. */
 hasta: number; sueltas: Novedad[];
 /** Las vivas, por su id. */
 deQuien: Map<string, Puesta>;
 /** Lo que han denunciado bastantes y está sin revisar, por `autor pieza`: sigue en `vivo` y cuenta en las calles, pero no se le enseña a nadie. */
 ocultas: Set<string>;
 /** Las que han salido por un tope desde que se hizo: siguen en la base, y se borran al rehacerlo. */
 tapadas: Puesta[];
 /** Los trazos de después de `hasta` que no tienen fila propia: los de su fila en `lotes` y, al final, los que están por guardar. */
 lote: DeLote[];
 /** Todo lo que se ha quitado aquí, si ha hecho falta leerlo: las marcas, y por autor y pieza, la n del último borrado. */
 quitas?: Quitas;
 /** Lo que ocupa en memoria, y lo que ocuparía hecho (sin las tapadas), en caracteres. */
 peso: number; texto: number;
};
type Quitas = { ids: Set<string>; piezas: Map<string, number> };
function sumarQuita(q: Quitas, n: number, de: string, autor: string, quita: string[]) {
 for (const id of quita) q.ids.add(id);
 if (de) q.piezas.set(`${autor} ${de}`, Math.max(n, q.piezas.get(`${autor} ${de}`) ?? 0));
}
type DeLote = { n: number; autor: string; fecha: number; marca: Marca };
type Puesta = { autor: string; n: number; marca: Marca };
/** Lo gastado hoy, y qué día se repasaron las firmas. */
type Gasto = { dia: number; mensajes: number; leidas: number; escritas: number; limpia?: number };
type Estado = { cola: Promise<void>; tiempos: number[]; expulsada: boolean; cerrada: boolean };
/** Lo gastado en esa hora y en ese día, contados desde 1970 (UTC). */
type Cupo = { hora: number; pegar: number; trazos: number; dia: number; firmas: number; denuncias?: number; piezas?: number };
/** Lo que se contesta y, si algo ha cambiado, lo que se reparte. */
type Resultado = { respuesta: DelServidor;
 /** Lo que suma a lo pintado hoy. */
 nueva?: keyof Nuevas;
 /** Las calles que cambian de dueña. */
 duenas?: Record<string, string>; reparto?: { cuadro: string; novedad: Novedad;
 /** Lo que ha salido antes para hacerle sitio. */
 antes?: Novedad } };

const todas = (c: Cuadro): Marca[] => [...c.posters, ...c.pegatinas, ...c.trazos];
/** Lo que hay que quitar para quitarla: su pieza o ella misma. */
const grupo = (m: Marca) => (m.tipo === 'trazo' ? m.pieza : m.id);
/** El cuadro tal como se enseña: una copia sin lo oculto. */
function aLaVista(a: Abierto): Cuadro {
 if (!a.ocultas.size) return copia(a.vivo);
 const quedan = <T extends Marca>(lista: T[]) => lista.filter(m => !a.ocultas.has(`${a.deQuien.get(m.id)!.autor} ${grupo(m)}`));
 return { posters: quedan(a.vivo.posters), pegatinas: quedan(a.vivo.pegatinas), trazos: quedan(a.vivo.trazos) };
}
/** Con unos centímetros de margen: al retomar una pieza, su capa va encima. */
const enElSitio = (a: MarcaTrazo, b: MarcaTrazo) =>
 a.edificio === b.edificio && a.tramo === b.tramo && Math.abs(a.s - b.s) < 0.1 && Math.abs(a.y - b.y) < 0.1 && Math.abs(a.ancho - b.ancho) < 0.01 && Math.abs(a.alto - b.alto) < 0.01;
const mismoSitio = (a: MarcaTrazo, b: MarcaTrazo) =>
 a.edificio === b.edificio && a.tramo === b.tramo && a.s === b.s && a.y === b.y && a.ancho === b.ancho && a.alto === b.alto;

export async function hash(texto: string): Promise<string> {
 const b = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto)));
 return Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
}

function deBase64(texto: string): Uint8Array | null {
 try { return Uint8Array.from(atob(texto), c => c.charCodeAt(0)); } catch { return null; }
}
function aBase64(bytes: Uint8Array): string {
 let s = '';
 for (const b of bytes) s += String.fromCharCode(b);
 return btoa(s);
}

export class Barrio {
 private sql: Sql;
 private zona: Indice;
 private opciones: Opciones;
 private estados = new WeakMap<Conexion, Estado>();
 /** Los leídos, el que hace más que no se usa el primero. */
 private abiertos = new Map<string, Abierto>();
 /** La última n dada y hasta cuál están reservadas; iguales, hay que reservar más. */
 private n = 0;
 private tope = 0;
 /** Se lee como mucho una vez cada vez que despierta, y al presentarse alguien: para lo demás no hace falta. */
 private quien: string | null = null;
 private gasto: Gasto | null = null;
 /** Las calles con piezas en pie, por su nombre: se leen todas de una vez al despertar, y se tiran si algo falla al escribir. */
 private calles: Map<string, Calle> | null = null;
 /** Las que han cambiado de piezas en esta escritura, por guardar. */
 private tocadas = new Set<string>();
 private contadas: Filas;
 /** Lo repartido que aún no está en la base: en qué cuadros, desde qué n, cuánto y de quién. Se guarda todo a la vez. */
 private porGuardar = { cuadros: new Set<string>(), desde: 0, trazos: 0, letras: 0, autores: new Set<string>() };
 private alarma: unknown = null;
 /** La última vez no se pudo guardar en grupo: hasta que se pueda, cada trazo se guarda antes de aceptarlo, y si falla solo espera su autor. */
 private probar = false;
 /** Lo que se acaba de guardar, por decir a sus autores. */
 private guardado: { hasta: number; autores: Set<string> } | null = null;

 constructor(sql: Sql, zona: Indice, opciones: Opciones) {
  this.sql = sql;
  this.zona = zona;
  this.opciones = opciones;
  this.contadas = { ...sql.filas() };
  for (const t of TABLAS) sql.exec(`CREATE TABLE IF NOT EXISTS ${t} WITHOUT ROWID`);
  // para ver lo de uno sin recorrer lo de todos; cada marca cuesta con él una fila escrita más
  sql.exec('CREATE INDEX IF NOT EXISTS marcas_autor ON marcas (autor, n)');
 }

 /**
  * Mensajes que han llegado hoy (el día acaba a las 00:00 UTC, como el cupo de Cloudflare), más o menos: hacia los 80.000 se
  * equivoca en unos 2.000. Se lee de la base una vez cada vez que despierta; después, está en memoria.
  */
 get gastado(): number { return this.hoy().mensajes; }

 private hoy(): Gasto {
  const dia = Math.floor(this.opciones.ahora() / DIA);
  if (!this.gasto) {
   const [fila] = this.sql.exec("SELECT valor FROM ajustes WHERE clave = 'gasto'");
   this.gasto = fila ? { leidas: 0, escritas: 0, ...JSON.parse(String(fila.valor)) as Omit<Gasto, keyof Filas> } : { dia, mensajes: 0, leidas: 0, escritas: 0 };
  }
  if (this.gasto.dia !== dia) this.gasto = { ...this.gasto, dia, mensajes: 0, leidas: 0, escritas: 0 };
  return this.gasto;
 }

 private guardarGasto() {
  this.sql.exec("INSERT INTO ajustes (clave, valor) VALUES ('gasto', ?) ON CONFLICT (clave) DO UPDATE SET valor = excluded.valor", JSON.stringify(this.gasto));
 }

 /** Las filas gastadas desde la última vez, redondeadas al azar a un múltiplo de lo que se apunta: a la larga acierta. No lanza nunca. */
 private contarFilas() {
  const ahora = this.sql.filas(), redondo = (que: keyof Filas) => {
   const paso = APUNTE_FILAS[que], van = (ahora[que] - this.contadas[que]) / paso, enteras = Math.floor(van);
   return (enteras + ((this.opciones.azar ?? Math.random)() < van - enteras ? 1 : 0)) * paso;
  };
  const leidas = redondo('leidas'), escritas = redondo('escritas');
  this.contadas = { ...ahora };
  if (!leidas && !escritas) return;
  try {
   const g = this.hoy();
   g.leidas += leidas;
   g.escritas += escritas;
   this.guardarGasto();
  } catch { /* como en `contar` */ }
 }

 /** Los segundos que faltan para que haya filas otra vez, o 0 si quedan. */
 private agotadas(que: keyof Filas): number {
  if (this.hoy()[que] < (this.opciones.tope ?? TOPE)[que]) return 0;
  const ahora = this.opciones.ahora();
  return Math.ceil(((Math.floor(ahora / DIA) + 1) * DIA - ahora) / 1000);
 }

 /**
  * Un mensaje, o alguien que conecta. Se apuntan 50 de golpe una de cada 50 veces, al azar: escribir cada uno gastaría el cupo de
  * filas, y lo que se llevara en memoria se perdería cada vez que el objeto se duerme. No lanza nunca.
  */
 contar(): void {
  if ((this.opciones.azar ?? Math.random)() >= 1 / APUNTE) return;
  try {
   this.hoy().mensajes += APUNTE;
   this.guardarGasto();
  } catch { /* sin base no hay cuenta, pero lo demás sigue */ }
 }

 /** Los de una conexión se atienden de uno en uno y en orden. No lanza nunca. */
 recibir(c: Conexion, texto: string): Promise<void> {
  this.contar();
  const e = this.estado(c);
  if (e.expulsada) return Promise.resolve();
  const m = leerDelNavegador(texto);
  if (this.conPrisa(e)) {
   this.echar(c, 'prisa');
   return Promise.resolve();
  }
  return e.cola = e.cola.then(() => (e.expulsada ? undefined : this.atender(c, m, texto))).catch(error => this.fallo(c, texto, error)).then(() => this.contarFilas());
 }

 /** Vale llamarlo más de una vez, y con la conexión todavía en la lista o ya no. */
 alCerrar(c: Conexion): void {
  const e = this.estado(c);
  if (e.cerrada) return;
  e.cerrada = true;
  if (!c.ficha.autor) return;
  this.apuntarTrazos(c.ficha);
  this.apuntarVisita(c.ficha);
  this.contarGente();
  if (c.ficha.presente) this.animar(repartir);
  if (this.dentro().length) return;
  this.guardar();
  this.limpiar();
 }

 private estado(c: Conexion): Estado {
  let e = this.estados.get(c);
  if (!e) this.estados.set(c, e = { cola: Promise.resolve(), tiempos: [], expulsada: false, cerrada: false });
  return e;
 }

 private conPrisa(e: Estado): boolean {
  const ahora = this.opciones.ahora();
  e.tiempos = e.tiempos.filter(t => ahora - t < PRISA.ms);
  e.tiempos.push(ahora);
  return e.tiempos.length > PRISA.mensajes;
 }

 /** La cierra y no la atiende más. Sin `motivo` no se le dice nada: que vuelva a conectar. */
 private echar(c: Conexion, motivo?: Motivo) {
  const e = this.estado(c);
  if (e.expulsada) return;
  e.expulsada = true;
  if (motivo) this.enviar(c, { t: 'fuera', motivo });
  try { c.cerrar(); } catch { /* ya lo estaba */ }
  this.alCerrar(c);
 }

 private masTarde(c: Conexion, id: string, error: unknown) {
  this.quejarse(error);
  this.enviar(c, { t: 'cupo', id, espera: REINTENTO });
 }
 /** Ni el mensaje recibido ni quién lo manda. */
 private quejarse(error: unknown) { console.error('No se ha podido atender un mensaje:', error instanceof Error ? error.message : 'error desconocido'); }

 private fallo(c: Conexion, texto: string, error: unknown) {
  const id = idDePeticion(texto);
  if (id) this.masTarde(c, id, error);
  else this.quejarse(error);
  if (!id) this.echar(c); // sin saber qué se ha perdido, que vuelva a empezar
 }

 /** A una conexión rota no se le puede mandar nada, y las demás tienen que seguir recibiendo. */
 private enviar(c: Conexion, m: DelServidor) {
  try { c.enviar(m); } catch { this.echar(c); }
 }

 private dentro(): Conexion[] {
  return this.opciones.conexiones().filter(c => c.ficha.autor && !this.estado(c).cerrada);
 }

 private contarGente() {
  const dentro = this.dentro();
  for (const c of dentro) {
   this.enviar(c, { t: 'gente', cuantos: dentro.length });
   if (this.estado(c).cerrada) return; // estaba rota: al cerrarla ya se ha contado de nuevo
  }
 }

 /** Aplica un cambio a los que se ven, guarda lo que ha cambiado de cada uno (el objeto se puede dormir ya) y dice a cada cual lo suyo. */
 private animar(cambio: (todos: Presente[], gastado: number) => Envio[]) {
  let gastado;
  // sin base no hay cuenta: lo que falte por decir sale con el siguiente cambio
  try { gastado = this.gastado; } catch { return; }
  const estan = this.dentro().filter(c => c.ficha.presente), antes = estan.map(c => JSON.stringify(c.ficha.presente));
  const envios = cambio(estan.map(c => c.ficha.presente!), gastado);
  estan.forEach((c, i) => { if (JSON.stringify(c.ficha.presente) !== antes[i]) c.guardarFicha(); });
  const deQuien = new Map(estan.map(c => [c.ficha.presente!.quien, c]));
  for (const { a, m } of envios) this.enviar(deQuien.get(a)!, m);
 }

 /** Dice por qué cuadros anda; si aún no se le veía y hay sitio, empieza a verse. */
 private situar(c: Conexion) {
  const { ficha } = c;
  if (ficha.presente) ficha.presente.cuadros = ficha.cuadros;
  else if (this.dentro().filter(x => x.ficha.presente).length < MAX_PRESENTES) {
   ficha.presente = { quien: crypto.getRandomValues(new Uint32Array(1))[0], cuadros: ficha.cuadros, donde: null, cada: 0, ve: [], ...(ficha.aspecto && { aspecto: ficha.aspecto }), ...(ficha.apodo && { apodo: ficha.apodo }) };
  }
  c.guardarFicha();
  if (ficha.presente) this.animar(repartir);
 }

 private async atender(c: Conexion, m: DelNavegador | null, texto: string): Promise<void> {
  const { autor } = c.ficha;
  if (!autor) return m?.t === 'hola' ? this.entrar(c, m) : this.echar(c, 'clave');
  switch (m?.t) {
   case 'ver': return this.leyendo(c, () => this.ver(c, m.cuadros));
   case 'ruta': {
    const { presente } = c.ficha, { t: _, tramo, ...mas } = m;
    if (presente) this.animar((todos, gastado) => mover(todos, presente, tramo, gastado, mas));
    return;
   }
   case 'lata': case 'coger': case 'dado': {
    const { presente } = c.ficha;
    if (presente) this.animar(todos => (m.t === 'dado' ? dado(todos, presente, m.a, m.poli, m.si) : (m.t === 'lata' ? lata : coger)(todos, presente, m.a, m.poli)));
    return;
   }
   case 'firmas': return this.leyendo(c, () => this.mandarFirmas(c, m.ids));
   case 'firma': return this.enviar(c, await this.guardarFirma(autor, m.id, m.imagen));
   case 'marca':
    this.avisarAhorro(c);
    return this.contestar(c, this.marcar(autor, m.marca, c.ficha.crew, m.otra));
   case 'marcas':
    this.avisarAhorro(c);
    for (const id of m.malas ?? []) this.enviar(c, { t: 'no', id, motivo: 'formato' });
    for (const marca of m.marcas) {
     if (this.estado(c).expulsada) return;
     try { this.contestar(c, this.marcar(autor, marca, c.ficha.crew, m.otras?.[marca.id])); } catch (error) { this.masTarde(c, marca.id, error); }
    }
    return;
   case 'quitar': return this.contestar(c, this.quitar(autor, m.id, m.de, m.cuadro));
   case 'denunciar': return this.contestar(c, this.denunciar(autor, m.id, m.de, m.cuadro));
   case undefined: {
    const id = idDePeticion(texto);
    if (id) this.enviar(c, { t: 'no', id, motivo: 'formato' });
   }
  }
 }

 /** Al pasar por el último tramo del cupo del día, y al empezar otro día. */
 private avisarAhorro(c: Conexion) {
  const ahorra = this.gastado >= JUNTOS;
  if (ahorra === !!c.ficha.ahorra) return;
  c.ficha.ahorra = ahorra;
  c.guardarFicha();
  this.enviar(c, { t: 'ahorro', segundos: ahorra ? AHORRO : 0 });
 }

 /** Lo que más lee: a quien pasa de su tope en una hora se le echa. Va en la ficha, para que dormirse no lo ponga a cero. */
 private leyendo(c: Conexion, f: () => void) {
  const hora = Math.floor(this.opciones.ahora() / HORA), antes = this.sql.filas().leidas;
  const van = c.ficha.leido?.hora === hora ? c.ficha.leido.filas : 0;
  if (van >= (this.opciones.maxLeidas ?? MAX_LEIDAS)) return this.echar(c, 'prisa');
  f();
  const filas = this.sql.filas().leidas - antes;
  if (!filas) return;
  c.ficha.leido = { hora, filas: van + filas };
  if (!this.estado(c).expulsada) c.guardarFicha();
 }

 private async entrar(c: Conexion, m: Extract<DelNavegador, { t: 'hola' }>) {
  const { clave, cuentas } = this.opciones;
  if (m.version !== VERSION) return this.echar(c, 'version');
  let autor: string;
  if (cuentas) {
   if (this.agotadas('leidas')) return this.echar(c, 'lleno');
   const quien = await cuentas(m.token ?? '');
   if (!quien.si) return this.echar(c, quien.motivo);
   autor = await hash(quien.autor); // como el del secreto: en la base no queda de qué cuenta es
   if (quien.apodo) c.ficha.apodo = quien.apodo;
   if (quien.aspecto) c.ficha.aspecto = quien.aspecto;
   if (quien.crew) c.ficha.crew = quien.crew;
  } else {
   if (clave !== null && (!clave || m.clave !== clave)) return this.echar(c, 'clave');
   if (this.agotadas('leidas')) return this.echar(c, 'lleno');
   autor = await hash(m.secreto);
  }
  const servidor = this.quienSoy(); // si falla la base, que vuelva a conectar
  if (this.estado(c).expulsada) return;
  if (this.vetado(autor) > this.opciones.ahora()) return this.echar(c, 'moderado');
  c.ficha.autor = autor;
  // si ya está dentro con otra conexión, su cuenta de trazos es la misma
  const suya = this.dentro().find(x => x.ficha.autor === autor && x.ficha.trazos);
  if (suya) c.ficha.trazos = suya.ficha.trazos;
  c.ficha.pico = new Set(this.dentro().map(x => x.ficha.autor)).size;
  c.guardarFicha();
  this.enviar(c, { t: 'hola', servidor });
  this.avisarAhorro(c);
  if (c.ficha.crew) this.enviar(c, { t: 'calles', todas: true, crew: c.ficha.crew, duenas: this.duenas() });
  this.contarGente();
 }

 /** Sorteado una sola vez, con la base: si se vacía o se cambia por otra, los navegadores tiran lo que tenían de la anterior. */
 private quienSoy(): string {
  if (this.quien) return this.quien;
  const [fila] = this.sql.exec("SELECT valor FROM ajustes WHERE clave = 'servidor'"), quien = fila ? String(fila.valor) : idMarca('p').slice(1);
  if (!fila) this.sql.exec("INSERT INTO ajustes (clave, valor) VALUES ('servidor', ?)", quien);
  return this.quien = quien;
 }

 private ver(c: Conexion, cuadros: Record<string, number>) {
  // de uno en uno, para no tener los nueve en memoria a la vez; sin ningún await, no se cuela una novedad entre medias
  for (const [k, n] of Object.entries(cuadros)) {
   // para decirle a quien ya lo tiene todo que no hay nada nuevo, no hace falta leer el cuadro
   if (!this.abiertos.has(k) && n === this.ultima(k)) {
    this.enviar(c, { t: 'cuadro', cuadro: k, n, completo: null, novedades: [] });
    continue;
   }
   const a = this.abrir(k), alDia = n === a.hasta || a.sueltas.some(x => x.n === n); // otra n la vio en algo que no llegó a guardarse
   this.enviar(c, { t: 'cuadro', cuadro: k, n: a.n, completo: alDia ? null : aLaVista(a), novedades: alDia ? a.sueltas.filter(x => x.n > n) : [] });
  }
  c.ficha.cuadros = Object.keys(cuadros);
  this.situar(c);
 }

 /** La n de lo último que cambió en un cuadro, o 0, leyendo dos filas como mucho. Esa no se borra nunca: un tope siempre se lleva otra más antigua. */
 private ultima(k: string): number {
  const de = (sql: string) => Number(this.sql.exec(sql, k)[0]?.n ?? 0);
  return Math.max(de('SELECT n FROM marcas WHERE cuadro = ? ORDER BY n DESC LIMIT 1'), de('SELECT n FROM lotes WHERE cuadro = ?'));
 }

 /** Las que no están no se contestan: una marca solo se acepta con su firma ya guardada. */
 private mandarFirmas(c: Conexion, ids: string[]) {
  for (const id of new Set(ids)) {
   const [fila] = this.sql.exec('SELECT imagen FROM firmas WHERE id = ?', id);
   // según la base, llega como Uint8Array o como ArrayBuffer
   if (fila) this.enviar(c, { t: 'firma', id, imagen: aBase64(new Uint8Array(fila.imagen as ArrayBuffer)) });
  }
 }

 private async guardarFirma(autor: string, id: string, imagen: string): Promise<DelServidor> {
  const no = (motivo: string): DelServidor => ({ t: 'no', id, motivo });
  if (imagen.length > Math.ceil(LIMITES.firmaBytes / 3) * 4) return no('peso');
  const bytes = deBase64(imagen);
  if (!bytes) return no('formato');
  if (bytes.length > LIMITES.firmaBytes) return no('peso');
  const lado = ladoImagen(bytes);
  if (lado === null) return no('formato');
  if (lado > LIMITES.firmaLado) return no('lado');
  if (await idFirma(bytes) !== id) return no('id');
  return this.escribir(null, () => {
   if (!this.hayFirma(id)) {
    const espera = this.agotadas('escritas') || this.gastar(autor, 'firmas');
    if (espera) return { t: 'cupo', id, espera };
    this.sql.exec('INSERT INTO firmas (id, imagen) VALUES (?, ?)', id, bytes);
   }
   return { t: 'hecho', id, cuadro: '', novedad: null };
  });
 }

 private hayFirma(id: string): boolean {
  return this.sql.exec('SELECT id FROM firmas WHERE id = ?', id).length > 0;
 }

 /** Contesta a quien lo pidió y reparte la novedad a los demás que miran ese cuadro. Sin ningún await desde que se escribió: así a todos les llegan por orden de n. */
 private contestar(c: Conexion, { respuesta, reparto, duenas, nueva }: Resultado) {
  const pieza = respuesta.t === 'hecho' && !!respuesta.calle;
  if (nueva || pieza) {
   const n = c.ficha.nuevas ??= nadaNuevo();
   if (nueva) n[nueva]++;
   if (pieza) n.piezas++;
   c.guardarFicha();
  }
  // si no sigue el cuadro no se le manda la novedad: creería tener las que hay entre medias
  const { antes, ...ultima } = reparto ?? {};
  if (reparto && antes)
   for (const una of this.dentro()) if (una.ficha.cuadros.includes(reparto.cuadro)) this.enviar(una, { t: 'novedad', cuadro: reparto.cuadro, novedad: antes });
  if (respuesta.t === 'hecho' && reparto && c.ficha.cuadros.includes(reparto.cuadro)) this.enviar(c, { ...respuesta, novedad: reparto.novedad });
  else this.enviar(c, respuesta);
  if (reparto) this.difundir(ultima as { cuadro: string; novedad: Novedad }, duenas, c);
 }

 /** A todos los que miran ese cuadro, menos a `menos`. */
 private difundir(x: { cuadro: string; novedad: Novedad }, duenas?: Record<string, string>, menos?: Conexion) {
  for (const otra of this.dentro()) if (otra !== menos && otra.ficha.cuadros.includes(x.cuadro)) this.enviar(otra, { t: 'novedad', cuadro: x.cuadro, novedad: x.novedad });
  if (duenas) for (const una of this.dentro()) if (una.ficha.crew) this.enviar(una, { t: 'calles', todas: false, duenas });
 }

 private marcar(autor: string, marca: Marca, crew?: string, otra?: number): Resultado {
  const { id } = marca, no = (motivo: string): Resultado => ({ respuesta: { t: 'no', id, motivo } });
  const p = posicionDe(this.zona, marca);
  if (!p) return no('sitio');
  const cuadro = cuadroDe(p), hecho: DelServidor = { t: 'hecho', id, cuadro, novedad: null };
  return this.escribir(cuadro, () => {
   const a = this.abrir(cuadro), ya = a.deQuien.get(id);
   if (ya) return ya.autor === autor ? { respuesta: this.conPronto(hecho, ya.n) } : no('ajena');
   if (a.tapadas.some(t => t.marca.id === id && t.autor === autor)) return { respuesta: hecho }; // llegó, y ya no cabe: que no vuelva a entrar
   if (otra !== undefined && this.seFue(cuadro, a, autor, marca, otra)) return { respuesta: hecho };
   let primero = false;
   if (marca.tipo === 'trazo') {
    if (a.ocultas.has(`${autor} ${marca.pieza}`)) return no('oculta');
    const otro = a.vivo.trazos.find(t => t.pieza === marca.pieza);
    if (otro && !mismoSitio(otro, marca)) return no('pieza');
    primero = !otro;
   } else if (!this.hayFirma(marca.firma)) return no('firma');
   const cuenta = marca.tipo === 'trazo' && marca.fin ? this.cuentaPara(a, autor, marca, p, crew) : null;
   if (marca.tipo === 'trazo' && !cuenta) delete marca.fin;
   const datos = JSON.stringify(marca);
   const max = this.opciones.maxCuadro ?? MAX_CUADRO, ocupa = datos.length + SOBRE;
   if (ocupa > max * (1 - HUECO)) return no('lleno');
   const espera = this.agotadas('escritas') || (marca.tipo === 'trazo' ? this.gastarTrazo(autor, cuenta !== null) : this.gastar(autor, 'pegar'));
   if (espera) return { respuesta: { t: 'cupo', id, espera } };
   const antes = a.texto + ocupa > max ? this.hacerSitio(cuadro, a, max * (1 - HUECO) - ocupa) : undefined;
   if (marca.tipo !== 'trazo') this.volcar();
   const novedad = { n: this.siguiente(), marca };
   if (marca.tipo === 'trazo') this.dejar(cuadro, a, { n: novedad.n, autor, fecha: this.opciones.ahora(), marca }, datos.length);
   else this.apuntar(cuadro, novedad.n, marca.tipo, id, autor, datos);
   this.poner(a, novedad, autor, datos.length);
   const salen = antes && 'quita' in antes ? new Set(antes.quita) : null, c = marca.tipo !== 'trazo' && !salen ? undefined : this.enCalles(() => {
    if (salen) this.repasar(cuadro, a, e => e.cuadro === cuadro);
    if (marca.tipo !== 'trazo') return;
    if (cuenta) this.levantar(cuenta, a, autor, marca, cuadro);
    this.repasar(cuadro, a, e => e.id !== marca.id && seTocan(e, marca));
   });
   if (marca.tipo !== 'trazo') { if (a.sueltas.length >= SUELTAS) this.rehacer(cuadro, a); }
   // las calles dicen qué piezas cuentan: no pueden ir por delante de sus trazos
   else if (cuenta || this.tocadas.size || this.probar || this.porGuardar.trazos >= GUARDAR.trazos || this.porGuardar.letras >= GUARDAR.letras) this.volcar();
   const queda = this.conPronto(hecho, novedad.n);
   return { respuesta: cuenta ? { ...queda, calle: this.comoQueda(cuenta) } : queda, reparto: { cuadro, novedad, antes }, duenas: c, nueva: marca.tipo === 'poster' ? 'posters' : marca.tipo === 'pegatina' ? 'pegatinas' : primero ? 'graffitis' : undefined };
  });
 }

 /** Quita lo más antiguo hasta que el cuadro ocupe `hasta` como mucho, y sus filas de la base. */
 private hacerSitio(cuadro: string, a: Abierto, hasta: number): Novedad {
  this.volcar();
  const quita: string[] = [];
  for (const m of todas(a.vivo).map(m => a.deQuien.get(m.id)!).sort((x, y) => x.n - y.n)) {
   if (a.texto <= hasta) break;
   a.texto -= JSON.stringify(m.marca).length + SOBRE;
   a.tapadas.push(m);
   quita.push(m.marca.id);
  }
  const novedad = { n: this.siguiente(), quita };
  this.apuntarQuita(cuadro, a, novedad.n, '', '', quita);
  for (const id of quita) a.deQuien.delete(id);
  aplicar(a.vivo, novedad);
  a.n = novedad.n;
  this.rehacer(cuadro, a, true);
  return novedad;
 }

 /** Lo de `autor` en `de`. `quien`: a nombre de quién se apunta, si no lo quita su autor. */
 private quitar(autor: string, id: string, de: string, cuadro: string, quien = autor): Resultado {
  const hecho: DelServidor = { t: 'hecho', id, cuadro, novedad: null };
  return this.escribir(cuadro, () => {
   this.volcar();
   const a = this.abrir(cuadro);
   const hay = todas(a.vivo).filter(m => grupo(m) === de);
   const mias = hay.filter(m => a.deQuien.get(m.id)!.autor === autor);
   if (!mias.length) {
    // lo suyo ya no se ve, pero sigue en la base: se borra, y para los demás no cambia nada
    if (a.tapadas.some(t => t.autor === autor && grupo(t.marca) === de)) this.rehacer(cuadro, a);
    else if (hay.length) return { respuesta: { t: 'no', id, motivo: 'ajena' } };
    return { respuesta: hecho };
   }
   const novedad = this.sacar(cuadro, a, mias, de, quien);
   return { respuesta: hecho, reparto: { cuadro, novedad }, duenas: hay[0].tipo !== 'trazo' ? undefined : this.enCalles(() => this.repasar(cuadro, a, e => e.piezas.includes(de))) };
  });
 }

 /** Saca esas marcas del cuadro y de la base. */
 private sacar(cuadro: string, a: Abierto, marcas: Marca[], de: string, quien: string): { n: number; quita: string[] } {
  const novedad = { n: this.siguiente(), quita: marcas.map(m => m.id) };
  this.apuntarQuita(cuadro, a, novedad.n, de, quien, novedad.quita);
  for (const m of novedad.quita) {
   this.sql.exec('UPDATE marcas SET datos = NULL WHERE cuadro = ? AND n = ?', cuadro, a.deQuien.get(m)!.n);
   a.deQuien.delete(m);
  }
  aplicar(a.vivo, novedad);
  a.n = novedad.n;
  // siempre: rehecho desde las filas que quedan, lo que salió por un tope volvería a caber
  this.rehacer(cuadro, a);
  return novedad;
 }

 /** Una n nueva sin que cambie ninguna marca: quien tenga el cuadro de antes lo recibe entero al volver. */
 private renovar(cuadro: string, a: Abierto): number {
  const n = this.siguiente();
  this.apuntarQuita(cuadro, a, n, '', '', []);
  a.n = n;
  this.rehacer(cuadro, a);
  return n;
 }

 /**
  * Apunta quién avisa de lo que otros tienen en `de`. Cuando lo han hecho LIMITES.ocultar personas distintas, deja de verse para todos hasta que
  * se revise. No se borra ni cae de su calle: denunciar no puede servir para quitarle calles a otra crew. Ocupa su sitio en los topes, así que alguien puede ver una marca de más hasta que vuelva a entrar.
  */
 private denunciar(autor: string, id: string, de: string, cuadro: string): Resultado {
  const no = (motivo: string): Resultado => ({ respuesta: { t: 'no', id, motivo } }), hecho: DelServidor = { t: 'hecho', id, cuadro, novedad: null };
  return this.escribir(cuadro, () => {
   this.volcar();
   const a = this.abrir(cuadro), hay = todas(a.vivo).filter(m => grupo(m) === de), deOtros = Map.groupBy(hay.filter(m => a.deQuien.get(m.id)!.autor !== autor), m => a.deQuien.get(m.id)!.autor);
   if (!deOtros.size) return hay.length ? no('propia') : { respuesta: hecho };
   const ya = new Map(this.sql.exec('SELECT autor, quien, estado FROM denuncias WHERE cuadro = ? AND de = ?', cuadro, de).map(f => [String(f.autor), { quienes: String(f.quien).split(','), estado: String(f.estado) }]));
   const nuevas = [...deOtros].filter(([x]) => { const d = ya.get(x); return !d || (d.estado === 'aviso' && !d.quienes.includes(autor)); });
   if (!nuevas.length) return [...deOtros.keys()].every(x => ya.get(x)!.estado === 'vale') ? no('revisada') : { respuesta: hecho };
   const espera = this.agotadas('escritas') || this.gastar(autor, 'denuncias');
   if (espera) return { respuesta: { t: 'cupo', id, espera } };
   const ocultar: string[] = [];
   for (const [x, marcas] of nuevas) {
    const puestas = marcas.map(m => a.deQuien.get(m.id)!), ultima = puestas.reduce((p, q) => (q.n > p.n ? q : p));
    const [fila] = this.sql.exec('SELECT fecha FROM marcas WHERE cuadro = ? AND n = ?', cuadro, ultima.n);
    const pintada = this.descrita({ n: ultima.n, cuando: fila ? Number(fila.fecha) : a.lote.find(y => y.n === ultima.n)?.fecha ?? null, cuadro, marca: ultima.marca, marcas: new Map(puestas.map(y => [y.marca.id, y])) });
    const quienes = [...ya.get(x)?.quienes ?? [], autor], basta = quienes.length >= LIMITES.ocultar;
    this.sql.exec('INSERT INTO denuncias (cuadro, de, autor, cuando, quien, estado, datos) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT (cuadro, de, autor) DO UPDATE SET quien = excluded.quien, estado = excluded.estado, datos = excluded.datos',
     cuadro, de, x, this.opciones.ahora(), quienes.join(), basta ? 'oculta' : 'aviso', JSON.stringify(pintada));
    if (!basta) continue;
    a.ocultas.add(`${x} ${de}`);
    ocultar.push(...marcas.map(m => m.id));
   }
   if (!ocultar.length) return { respuesta: hecho };
   const n = this.renovar(cuadro, a);
   return { respuesta: hecho, reparto: { cuadro, novedad: { n, quita: ocultar } } };
  });
 }

 /** Lo denunciado se queda: si estaba oculto vuelve a verse, y ya no se puede denunciar. Falso si no había nada por revisar. */
 private restaurar(autor: string, de: string, cuadro: string): boolean {
  let habia = false;
  const vuelve = this.escribir(cuadro, () => {
   this.volcar();
   const [d] = this.sql.exec("SELECT estado FROM denuncias WHERE cuadro = ? AND de = ? AND autor = ? AND estado <> 'vale'", cuadro, de, autor);
   if (!d) return null;
   habia = true;
   const a = this.abrir(cuadro);
   this.sql.exec("UPDATE denuncias SET estado = 'vale' WHERE cuadro = ? AND de = ? AND autor = ?", cuadro, de, autor);
   if (d.estado !== 'oculta') return null; // se seguía viendo
   a.ocultas.delete(`${autor} ${de}`);
   return { n: this.renovar(cuadro, a), completo: aLaVista(a) };
  });
  // entero: lo que vuelve es de antes, y como novedad quedaría por encima de lo que se ha pintado después
  if (vuelve) for (const c of this.dentro()) if (c.ficha.cuadros.includes(cuadro)) this.enviar(c, { t: 'cuadro', cuadro, ...vuelve, novedades: [] });
  return habia;
 }

 /** Los cuadros en los que tiene algo. */
 private dondePinta(autor: string): string[] {
  const suyos = new Set<string>();
  for (const [k, a] of this.abiertos) if ([...a.deQuien.values(), ...a.tapadas].some(x => x.autor === autor)) suyos.add(k);
  for (const sql of ['SELECT DISTINCT cuadro FROM cuadros WHERE instr(datos, ?) > 0', 'SELECT cuadro FROM lotes WHERE instr(datos, ?) > 0', "SELECT DISTINCT cuadro FROM marcas WHERE autor = ? AND tipo <> 'quita' AND datos IS NOT NULL"])
   for (const f of this.sql.exec(sql, autor)) suyos.add(String(f.cuadro));
  return [...suyos];
 }

 /** Cuántos pósters, pegatinas y graffitis suyos hay en la calle. */
 cuantas(corto: string): number | null {
  const autor = /^[0-9a-f]{8,64}$/.test(corto) ? this.deQuienEs(corto) : null;
  if (!autor) return null;
  const n = this.dondePinta(autor).reduce((s, k) => s + new Set([...this.abrir(k).deQuien.values()].filter(x => x.autor === autor).map(x => grupo(x.marca))).size, 0);
  this.contarFilas();
  return n;
 }

 /** Borra todo lo suyo, de cuadro en cuadro: si falla a medias, lo ya borrado lo está, y se puede repetir. */
 private borrarTodo(autor: string): number {
  let van = 0;
  for (const cuadro of this.dondePinta(autor)) {
   const hecho = this.escribir(cuadro, () => {
    this.volcar();
    const a = this.abrir(cuadro), suyas = todas(a.vivo).filter(m => a.deQuien.get(m.id)!.autor === autor);
    if (!suyas.length) { if (a.tapadas.some(x => x.autor === autor)) this.rehacer(cuadro, a); return null; }
    const novedad = this.sacar(cuadro, a, suyas, '', MODERADOR);
    for (const k of a.ocultas) if (k.startsWith(autor)) a.ocultas.delete(k);
    return { novedad, piezas: new Set(suyas.map(grupo)).size, duenas: this.enCalles(() => this.repasar(cuadro, a, e => e.autor === autor)) };
   });
   if (!hecho) continue;
   van += hecho.piezas;
   this.difundir({ cuadro, novedad: hecho.novedad }, hecho.duenas);
  }
  this.sql.exec('DELETE FROM denuncias WHERE autor = ?', autor);
  return van;
 }

 private apuntar(cuadro: string, n: number, tipo: string, id: string, autor: string, datos: string) {
  this.sql.exec('INSERT INTO marcas (cuadro, n, tipo, id, autor, fecha, datos) VALUES (?, ?, ?, ?, ?, ?, ?)',
   cuadro, n, tipo, id, autor, this.opciones.ahora(), datos);
 }

 private apuntarQuita(cuadro: string, a: Abierto, n: number, de: string, autor: string, quita: string[]) {
  this.apuntar(cuadro, n, 'quita', de, autor, JSON.stringify({ quita }));
  if (a.quitas) sumarQuita(a.quitas, n, de, autor, quita);
 }

 /** Una marca que se reenvía y que ya estuvo y se quitó, o que es de una pieza que su autor borró después de hacerla. Lo quitado se lee solo si hace falta. */
 private seFue(cuadro: string, a: Abierto, autor: string, marca: Marca, n: number): boolean {
  if (!a.quitas) {
   a.quitas = { ids: new Set(), piezas: new Map() };
   for (const f of this.sql.exec("SELECT n, id, autor, datos FROM marcas WHERE cuadro = ? AND tipo = 'quita' AND datos IS NOT NULL", cuadro))
    sumarQuita(a.quitas, Number(f.n), String(f.id), String(f.autor), (JSON.parse(String(f.datos)) as { quita: string[] }).quita);
  }
  return a.quitas.ids.has(marca.id) || (n > 0 && n < (a.quitas.piezas.get(`${autor} ${grupo(marca)}`) ?? 0));
 }

 private conPronto(hecho: Extract<DelServidor, { t: 'hecho' }>, n: number): Extract<DelServidor, { t: 'hecho' }> {
  return this.porGuardar.trazos && n >= this.porGuardar.desde ? { ...hecho, pronto: n } : hecho;
 }

 /** Un trazo que se guardará con los demás. */
 private dejar(cuadro: string, a: Abierto, x: DeLote, letras: number) {
  const p = this.porGuardar;
  a.lote.push(x);
  if (!p.trazos++) {
   p.desde = x.n;
   this.alarma = this.opciones.reloj.poner(() => this.guardar(), GUARDAR.ms);
  }
  p.letras += letras;
  p.cuadros.add(cuadro);
  p.autores.add(x.autor);
 }

 /** Guarda ya lo que haya. No lanza: si falla, se corta a todos y cada cual reenvía lo suyo. */
 guardar(): void {
  if (!this.porGuardar.trazos) return;
  try {
   this.escribir(null, () => this.volcar());
   this.contarFilas();
  } catch (error) {
   console.error('No se ha podido guardar lo pintado:', error instanceof Error ? error.message : 'error desconocido');
  }
 }

 /** Lo que hay por guardar, dentro de una transacción: una fila por cuadro. */
 private volcar() {
  const { cuadros, autores, trazos } = this.porGuardar;
  if (!trazos) return;
  for (const k of cuadros) {
   const a = this.abiertos.get(k)!;
   if (a.sueltas.length >= SUELTAS) this.rehacer(k, a);
   else this.ponerLote(k, a.lote[a.lote.length - 1].n, a.lote);
  }
  this.guardado = { hasta: this.n, autores: new Set([...this.guardado?.autores ?? [], ...autores]) }; // en una escritura puede haber dos
  this.vaciar();
 }

 private ponerLote(k: string, n: number, lote: DeLote[]) {
  this.sql.exec('INSERT INTO lotes (cuadro, n, datos) VALUES (?, ?, ?) ON CONFLICT (cuadro) DO UPDATE SET n = excluded.n, datos = excluded.datos', k, n, JSON.stringify(lote));
 }

 private vaciar() {
  this.porGuardar = { cuadros: new Set(), desde: 0, trazos: 0, letras: 0, autores: new Set() };
  if (this.alarma !== null) this.opciones.reloj.quitar(this.alarma);
  this.alarma = null;
 }

 /** Lo repartido sin guardar ya no se puede guardar: se olvida todo y se corta a todos. Al volver, cada cual reenvía lo suyo y ve lo que hay. */
 private abandonar() {
  this.vaciar();
  this.abiertos.clear();
  for (const c of this.dentro()) this.echar(c);
 }

 /** Una transacción. Si falla, lo que hay en memoria puede ir por delante de la base: se tira y se vuelve a leer. */
 private escribir<T>(cuadro: string | null, f: () => T): T {
  const habia = this.porGuardar.trazos > 0;
  try {
   const r = this.sql.transaccion(f);
   this.aligerar();
   const { guardado } = this;
   this.guardado = null;
   if (guardado) this.probar = false;
   if (guardado) for (const c of this.dentro()) if (guardado.autores.has(c.ficha.autor!)) this.enviar(c, { t: 'guardado', hasta: guardado.hasta });
   return r;
  } catch (error) {
   this.guardado = null;
   if (habia) { this.probar = true; this.abandonar(); } else this.vaciar();
   if (cuadro !== null) this.abiertos.delete(cuadro);
   this.n = this.tope = 0;
   this.calles = null;
   throw error;
  }
 }

 /** Tras un reinicio o un fallo se sigue en el bloque siguiente: quedan huecos, pero ninguna se repite. */
 private siguiente(): number {
  if (this.n === this.tope) {
   const [fila] = this.sql.exec("SELECT valor FROM ajustes WHERE clave = 'n'");
   this.n = Number(fila?.valor ?? 0);
   this.tope = this.n + BLOQUE;
   this.sql.exec("INSERT INTO ajustes (clave, valor) VALUES ('n', ?) ON CONFLICT (clave) DO UPDATE SET valor = excluded.valor", String(this.tope));
  }
  return ++this.n;
 }

 /** Lo que lleva gastado en esta hora y este día. */
 private cupo(autor: string): Cupo {
  const ahora = this.opciones.ahora(), hora = Math.floor(ahora / HORA), dia = Math.floor(ahora / DIA);
  const [fila] = this.sql.exec('SELECT cupo FROM autores WHERE autor = ?', autor);
  const cupo: Cupo = fila ? JSON.parse(String(fila.cupo)) : { hora, pegar: 0, trazos: 0, dia, firmas: 0 };
  if (cupo.hora !== hora) Object.assign(cupo, { hora, pegar: 0, trazos: 0, piezas: 0 });
  if (cupo.dia !== dia) Object.assign(cupo, { dia, firmas: 0, denuncias: 0 });
  return cupo;
 }

 // ——— la actividad de cada día ———
 // Lo de cada visita va en la ficha, que no cuesta filas y sobrevive a que el objeto se duerma, y a la base va al irse. Es para mirarla: si no
 // se puede apuntar, el juego sigue igual; y al desplegar se pierden las visitas que estuvieran a medias.

 private estuvo(d: Dia, autor: string) {
  const el = autor.slice(0, CORTO);
  if (Array.isArray(d.gente) && !d.gente.includes(el)) d.gente.push(el);
 }

 /** Suma a sus días lo de una visita. */
 private sumarVisita(el: (dia: string) => Dia, { autor, desde, pico = 1, nuevas }: Ficha) {
  const ahora = this.opciones.ahora();
  for (const [dia, minutos] of rato(desde ?? ahora, ahora)) { this.estuvo(el(dia), autor!); sumarRato(el(dia), minutos); }
  const llego = el(momento(desde ?? ahora).dia);
  this.estuvo(llego, autor!);
  llego.pico = Math.max(llego.pico, pico);
  if (nuevas) sumarNuevas(el(momento(ahora).dia), nuevas);
 }

 /** Lo que llevan juntas las conexiones de una cuenta. */
 private visita(fichas: Ficha[]): Ficha {
  const nuevas = nadaNuevo();
  for (const f of fichas) if (f.nuevas) for (const k of Object.keys(nuevas) as (keyof Nuevas)[]) nuevas[k] += f.nuevas[k];
  const desde = fichas.flatMap(f => f.desde ?? []);
  return { ...fichas[0], desde: desde.length ? Math.min(...desde) : undefined, pico: Math.max(...fichas.map(f => f.pico ?? 1)), nuevas };
 }

 /** Al irse: una fila escrita, o dos si ha pasado la medianoche. Si le queda otra conexión, la visita sigue en ella. */
 private apuntarVisita(ficha: Ficha) {
  const otra = this.dentro().find(c => c.ficha.autor === ficha.autor);
  if (otra) {
   const { desde, pico, nuevas } = this.visita([otra.ficha, ficha]);
   Object.assign(otra.ficha, { desde, pico, nuevas });
   otra.guardarFicha();
   return;
  }
  try {
   const dias = new Map<string, Dia>();
   this.sumarVisita(dia => {
    let d = dias.get(dia);
    if (!d) {
     const [fila] = this.sql.exec('SELECT datos FROM actividad WHERE dia = ?', dia);
     dias.set(dia, d = fila ? JSON.parse(String(fila.datos)) as Dia : diaVacio());
    }
    return d;
   }, ficha);
   for (const [dia, d] of dias) this.sql.exec('INSERT INTO actividad (dia, datos) VALUES (?, ?) ON CONFLICT (dia) DO UPDATE SET datos = excluded.datos', dia, JSON.stringify(d));
  } catch { /* se pierde esa visita, y nada más */ }
 }

 /** Los últimos días, el más antiguo primero, con lo que aún no está apuntado. */
 private losDias(): Resumen['dias'] {
  const dias = new Map(this.sql.exec('SELECT dia, datos FROM actividad ORDER BY dia DESC LIMIT ?', PANEL.dias).reverse().map(f => [String(f.dia), { ...diaVacio(), ...JSON.parse(String(f.datos)) as Dia }]));
  const el = (dia: string) => { let d = dias.get(dia); if (!d) dias.set(dia, d = diaVacio()); return d; };
  for (const suyas of Map.groupBy(this.dentro(), c => c.ficha.autor!).values()) this.sumarVisita(el, this.visita(suyas.map(c => c.ficha)));
  return [...dias].map(([dia, d]) => ({ dia, ...d })).sort((a, b) => (a.dia < b.dia ? -1 : 1));
 }

 /** Lo último que se ha pintado, de quien ha jugado esta semana. De los graffitis, los que aún no están en los cuadros hechos: los demás no llevan fecha. */
 private ultimas(dias: Resumen['dias']): Resumen['ultimas'] {
  const grupos = new Map<string, Grupo & { autor: string }>();
  const sumar = (autor: string, cuadro: string, marca: Marca, n: number, cuando: number) => {
   const k = `${autor} ${cuadro} ${grupo(marca)}`, g = grupos.get(k);
   if (!g) { grupos.set(k, { autor, n, cuando, cuadro, marca, marcas: new Map([[marca.id, { n, marca }]]) }); return; }
   g.marcas.set(marca.id, { n, marca });
   if (n > g.n) { g.n = n; g.cuando = cuando; }
  };
  for (const [k, a] of this.abiertos) for (const x of a.lote) if (a.deQuien.has(x.marca.id)) sumar(x.autor, k, x.marca, x.n, x.fecha);
  for (const f of this.sql.exec('SELECT cuadro, datos FROM lotes')) {
   if (this.abiertos.has(String(f.cuadro))) continue;
   for (const x of JSON.parse(String(f.datos)) as DeLote[]) sumar(x.autor, String(f.cuadro), x.marca, x.n, x.fecha);
  }
  const gente = new Set(dias.slice(-7).reverse().flatMap(d => (Array.isArray(d.gente) ? d.gente : [])));
  for (const el of [...gente].slice(0, PANEL.autores)) {
   const autor = this.deQuienEs(el);
   if (!autor) continue;
   for (const f of this.sql.exec("SELECT n, cuadro, fecha, datos FROM marcas WHERE autor = ? AND tipo <> 'quita' AND datos IS NOT NULL ORDER BY n DESC LIMIT ?", autor, PANEL.deCada))
    sumar(autor, String(f.cuadro), JSON.parse(String(f.datos)) as Marca, Number(f.n), Number(f.fecha));
  }
  return [...grupos.values()].sort((x, y) => y.n - x.n).slice(0, PANEL.ultimas).map(g => ({ ...this.descrita(g), autor: g.autor.slice(0, CORTO) }));
 }

 /** Todo lo del panel que sabe la zona. */
 resumen(): Resumen {
  const ahora = this.opciones.ahora(), dias = this.losDias(), crews = new Map<string, { calles: number; piezas: number }>();
  const de = (crew: string) => { let c = crews.get(crew); if (!c) crews.set(crew, c = { calles: 0, piezas: 0 }); return c; };
  const calles = [...this.lasCalles()].map(([nombre, c]) => {
   const piezas: Record<string, number> = {};
   for (const e of c.piezas) if (this.vale(e.crew)) { piezas[e.crew] = (piezas[e.crew] ?? 0) + 1; de(e.crew).piezas++; }
   if (c.duena) de(c.duena).calles++;
   return { nombre, duena: c.duena, piezas, n: c.piezas.length };
  }).sort((a, b) => b.n - a.n).slice(0, PANEL.calles).map(({ n: _, ...c }) => c);
  const r: Resumen = {
   dias, dentro: new Set(this.dentro().map(c => c.ficha.autor)).size, limite: MAX_PRESENTES, crews: [...crews].map(([crew, c]) => ({ crew, ...c })), calles,
   vetados: this.sql.exec('SELECT autor, vetado FROM autores WHERE vetado > ? ORDER BY vetado', ahora).map(f => ({ autor: String(f.autor).slice(0, CORTO), hasta: Number(f.vetado) })),
   registro: this.sql.exec('SELECT cuando, que, autor, motivo FROM moderacion ORDER BY n DESC LIMIT ?', PANEL.registro).map(f => ({ cuando: Number(f.cuando), que: String(f.que), autor: String(f.autor).slice(0, CORTO), motivo: String(f.motivo) })),
   ultimas: this.ultimas(dias),
   // primero lo oculto; después, lo que han denunciado más personas (cada una ocupa lo mismo en `quien`), y de eso, lo que más lleva esperando
   denuncias: this.sql.exec("SELECT autor, cuando, quien, estado, datos FROM denuncias WHERE estado <> 'vale' ORDER BY estado = 'oculta' DESC, length(quien) DESC, cuando LIMIT ?", PANEL.denuncias)
    .map(f => ({ ...JSON.parse(String(f.datos)) as Pintada, autor: String(f.autor).slice(0, CORTO), quienes: String(f.quien).split(',').map(q => q.slice(0, CORTO)), avisada: Number(f.cuando), oculta: f.estado === 'oculta' })),
  };
  this.contarFilas();
  return r;
 }

 // ——— la moderación ———
 // Quién pregunta lo ha comprobado ya el Worker (moderacion.ts).

 /** Hasta cuándo no puede entrar (ms), o 0. */
 private vetado(autor: string): number {
  return Number(this.sql.exec('SELECT vetado FROM autores WHERE autor = ?', autor)[0]?.vetado ?? 0);
 }

 /** Quién hay, una fila por cuenta. Sale de las conexiones: no lee ninguna fila. */
 conectados(): { conectados: Conectado[]; limite: number } {
  const hora = Math.floor(this.opciones.ahora() / HORA), cuentas = Map.groupBy(this.dentro(), c => c.ficha.autor!);
  return { limite: MAX_PRESENTES, conectados: [...cuentas].map(([autor, suyas]) => {
   const fichas = suyas.map(c => c.ficha), con = fichas.find(f => f.presente?.donde) ?? fichas[0], { presente } = con, donde = presente?.donde;
   const gastado = (f: (x: Ficha) => number) => Math.max(...fichas.map(f));
   return {
    id: con.id ?? '', autor: autor.slice(0, CORTO), apodo: con.apodo ?? '', crew: con.crew ?? '', desde: Math.min(...fichas.map(f => f.desde ?? this.opciones.ahora())), cuadros: con.cuadros,
    calle: donde ? this.opciones.calleDe?.([donde[1] / 100, donde[3] / 100]) ?? null : null, gesto: donde ? GESTOS[donde[5]] ?? null : null,
    huye: !!donde && !!presente?.huye, // sin nadie cerca deja de contarlo, y lo último que dijo puede ser viejo
    conexiones: suyas.length, cupo: { trazos: gastado(f => (f.trazos?.hora === hora ? f.trazos.van : 0)), leidas: gastado(f => (f.leido?.hora === hora ? f.leido.filas : 0)) },
   };
  }) };
 }

 /** El autor que empieza así, conectado o no; null si no hay ninguno, o si hay varios. El entero vale aunque no haya hecho nunca nada. */
 private deQuienEs(corto: string): string | null {
  if (corto.length === 64) return corto;
  const dentro = new Set(this.dentro().map(c => c.ficha.autor!).filter(a => a.startsWith(corto)));
  // 'g' va detrás de todo lo hexadecimal
  const suyos = dentro.size ? [...dentro] : this.sql.exec('SELECT autor FROM autores WHERE autor >= ? AND autor < ? LIMIT 2', corto, corto + 'g').map(f => String(f.autor));
  return suyos.length === 1 ? suyos[0] : null;
 }

 /**
  * Lo último de uno, esté o no. Pósters y pegatinas, de sus filas. Los graffitis no tienen fila propia: salen de lo que aún no está en los cuadros
  * hechos y de los últimos cuadros en los que sale. Cuáles son lo busca la base, sin traerlos: abrirlos todos serían megas.
  */
 pintadas(corto: string): Pintadas | null {
  const autor = /^[0-9a-f]{8,64}$/.test(corto) ? this.deQuienEs(corto) : null;
  if (!autor) return null;
  const grupos = new Map<string, Grupo>();
  const sumar = (cuadro: string, marca: Marca, n: number, cuando: number | null) => {
   const k = `${cuadro} ${grupo(marca)}`, g = grupos.get(k);
   if (!g) { grupos.set(k, { n, cuando, cuadro, marca, marcas: new Map([[marca.id, { n, marca }]]) }); return; }
   g.marcas.set(marca.id, { n, marca });
   g.n = Math.max(g.n, n);
   if (cuando !== null) g.cuando = Math.max(g.cuando ?? 0, cuando);
  };
  const deAbierto = (k: string, a: Abierto) => {
   const fechas = new Map(a.lote.map(x => [x.marca.id, x.fecha]));
   for (const x of a.deQuien.values()) if (x.autor === autor && x.marca.tipo === 'trazo') sumar(k, x.marca, x.n, fechas.get(x.marca.id) ?? null);
  };
  const vistos = new Set<string>();
  // antes de abrir ninguno más, que puede soltar otro
  for (const [k, a] of this.abiertos) { deAbierto(k, a); vistos.add(k); }
  for (const f of this.sql.exec('SELECT cuadro, MAX(hasta) AS h FROM cuadros WHERE instr(datos, ?) > 0 GROUP BY cuadro ORDER BY h DESC LIMIT ?', autor, MAX_ABRIR)) {
   const k = String(f.cuadro);
   if (vistos.has(k)) continue;
   deAbierto(k, this.abrir(k));
   vistos.add(k);
  }
  for (const f of this.sql.exec('SELECT cuadro, datos FROM lotes')) {
   if (vistos.has(String(f.cuadro))) continue;
   for (const x of JSON.parse(String(f.datos)) as DeLote[]) if (x.autor === autor) sumar(String(f.cuadro), x.marca, x.n, x.fecha);
  }
  for (const f of this.sql.exec("SELECT n, cuadro, fecha, datos FROM marcas WHERE autor = ? AND tipo <> 'quita' AND datos IS NOT NULL ORDER BY n DESC LIMIT ?", autor, MAX_PINTADAS))
   sumar(String(f.cuadro), JSON.parse(String(f.datos)) as Marca, Number(f.n), Number(f.fecha));
  const firmas: Pintadas['firmas'] = {}, dibujar = dibujante();
  const pintadas = [...grupos.values()].sort((x, y) => y.n - x.n).slice(0, MAX_PINTADAS).map(g => {
   const p = this.descrita(g);
   // de un cuadro sin abrir solo se tiene lo último: entero no está
   return p.tipo === 'trazo' ? { ...p, dibujo: vistos.has(g.cuadro) ? dibujar(g.marcas.values()) : null } : p;
  });
  for (const { firma } of pintadas) if (firma && !(firma in firmas)) firmas[firma] = this.imagenDe(firma);
  const historial = this.sql.exec('SELECT cuando, que, motivo FROM moderacion WHERE autor = ? ORDER BY n DESC LIMIT 10', autor).map(f => ({ cuando: Number(f.cuando), que: String(f.que), motivo: String(f.motivo) }));
  const vetado = this.vetado(autor);
  this.contarFilas();
  return { vetado: vetado > this.opciones.ahora() ? vetado : 0, pintadas, firmas, historial };
 }

 private imagenDe(firma: string): string | null {
  const [fila] = this.sql.exec('SELECT imagen FROM firmas WHERE id = ?', firma);
  return fila ? aBase64(new Uint8Array(fila.imagen as ArrayBuffer)) : null;
 }

 /** Los graffitis y las imágenes que se piden, para verlos. null si no se entiende. Cada cuadro se abre una vez. */
 dibujos(ver: string, ids: string): Dibujos | null {
  const pedidas = ver ? ver.split(';') : [], firmas = ids ? [...new Set(ids.split(','))] : [];
  if (pedidas.length > PANEL.ultimas || firmas.length > PANEL.ultimas || !firmas.every(f => /^f[\w-]{43}$/.test(f))) return null;
  const lista = pedidas.map(clave => {
   const [autor, cuadro, de, ...mas] = clave.split(':'), q = leerDelNavegador(JSON.stringify({ t: 'quitar', id: 'm', de, cuadro }));
   return q?.t === 'quitar' && /^[0-9a-f]{8}$/.test(autor) && !mas.length ? { clave, autor, cuadro: q.cuadro, de: q.de } : null;
  });
  if (!lista.every(x => x !== null)) return null;
  const r: Dibujos = { dibujos: {}, firmas: {} }, dibujar = dibujante();
  [...Map.groupBy(lista, x => x.cuadro)].forEach(([cuadro, suyas], i) => {
   const a = i < MAX_ABRIR ? this.abrir(cuadro) : null;
   for (const { clave, autor, de } of suyas) {
    if (!a) { r.dibujos[clave] = null; continue; }
    const marcas = [...a.deQuien.values()].filter(x => x.marca.tipo === 'trazo' && x.marca.pieza === de && x.autor.startsWith(autor));
    if (marcas.length) r.dibujos[clave] = dibujar(marcas);
   }
  });
  for (const f of firmas) r.firmas[f] = this.imagenDe(f);
  this.contarFilas();
  return r;
 }

 private descrita({ marca: m, cuadro, cuando, marcas }: Grupo): Pintada {
  const p = posicionDe(this.zona, m), comun = { tipo: m.tipo, de: grupo(m), cuadro, cuando, calle: m.tipo !== 'pegatina' && esDelMetro(m.edificio) ? 'Metro de Noviciado' : p && this.opciones.calleDe?.(p) || null };
  if (m.tipo === 'trazo') return { ...comun, trazos: marcas.size, color: m.color, sitio: { en: m.edificio, tramo: m.tramo, s: m.s, y: m.y, ancho: m.ancho, alto: m.alto } };
  return { ...comun, firma: m.firma, sitio: m.tipo === 'poster' ? { en: m.edificio, tramo: m.tramo, s: m.s, y: m.y } : { en: m.objeto, y: m.v } };
 }

 /** Echa, veta, levanta un veto o quita. Si la base falla, lanza, y no se ha echado a nadie. */
 moderar(x: unknown): { hecho: true; borradas?: number; estado?: undefined } | { error: string; estado: number } {
  const p = leerAccion(x);
  if (!p) return { error: 'No se entiende', estado: 400 };
  const esa = p.id ? this.dentro().find(c => c.ficha.id === p.id) : undefined, autor = p.id ? esa?.ficha.autor : this.deQuienEs(p.autor);
  const suyas = p.que === 'expulsar' && esa ? [esa] : this.dentro().filter(c => c.ficha.autor === autor);
  if (!autor || (p.que === 'expulsar' && !suyas.length)) return { error: 'Ya no está', estado: 404 };
  if (p.que === 'levantar' && this.vetado(autor) <= this.opciones.ahora()) return { error: 'No tiene ningún veto', estado: 404 };
  if (p.que === 'quitar') {
   const { reparto, duenas } = this.quitar(autor, 'm', p.de, p.cuadro, MODERADOR);
   // si estaba denunciada y ya no está, queda resuelta igual
   const denunciada = this.sql.exec('DELETE FROM denuncias WHERE cuadro = ? AND de = ? AND autor = ? RETURNING de', p.cuadro, p.de, autor).length > 0;
   this.abiertos.get(p.cuadro)?.ocultas.delete(`${autor} ${p.de}`);
   if (reparto) this.difundir(reparto, duenas);
   else if (!denunciada) return { error: 'Esa pintada ya no está', estado: 404 };
  }
  if (p.que === 'restaurar' && !this.restaurar(autor, p.de, p.cuadro)) return { error: 'Esa denuncia ya no está', estado: 404 };
  this.escribir(null, () => {
   const ahora = this.opciones.ahora();
   if (p.que === 'vetar') this.sql.exec('INSERT INTO autores (autor, cupo, vetado) VALUES (?, ?, ?) ON CONFLICT (autor) DO UPDATE SET vetado = excluded.vetado', autor, JSON.stringify(this.cupo(autor)), ahora + p.horas * HORA);
   if (p.que === 'levantar') this.sql.exec('UPDATE autores SET vetado = 0 WHERE autor = ?', autor);
   const [ultima] = this.sql.exec('SELECT n FROM moderacion ORDER BY n DESC LIMIT 1');
   this.sql.exec('INSERT INTO moderacion (n, cuando, que, autor, motivo) VALUES (?, ?, ?, ?, ?)', Number(ultima?.n ?? 0) + 1, ahora, p.que === 'vetar' ? `vetar ${p.horas} h${p.conTodo ? ' y borrar todo lo suyo' : ''}` : p.que === 'levantar' ? 'levantar el veto' : p.que === 'borrar' ? 'borrar todo lo suyo' : p.que === 'cuenta' ? 'borrar la cuenta' : p.que === 'restaurar' ? 'dejar lo denunciado' : p.que, autor, p.motivo);
  });
  if (p.que === 'expulsar' || p.que === 'vetar' || p.que === 'cuenta') for (const c of suyas) this.echar(c, 'moderado');
  // después de echarle, para que no siga pintando mientras
  const borradas = p.conTodo ? this.borrarTodo(autor) : undefined;
  if (p.que === 'cuenta') this.sql.exec('DELETE FROM autores WHERE autor = ?', autor);
  this.contarFilas();
  return { hecho: true, ...(borradas !== undefined && { borradas }) };
 }

 // ——— las calles ———

 private vale = (crew: string): boolean => this.opciones.vale?.(crew) ?? true;

 private lasCalles(): Map<string, Calle> {
  if (this.calles) return this.calles;
  const calles = new Map<string, Calle>();
  for (const f of this.sql.exec('SELECT calle, datos FROM calles')) {
   const c = JSON.parse(String(f.datos)) as Calle;
   c.duena = duenaDe(c, this.vale); // una crew retirada deja libres las suyas
   calles.set(String(f.calle), c);
  }
  return this.calles = calles;
 }

 private duenas(): Record<string, string> {
  return Object.fromEntries([...this.lasCalles()].filter(([, c]) => c.duena).map(([k, c]) => [k, c.duena]));
 }

 private comoQueda(nombre: string): ComoQueda {
  const c = this.lasCalles().get(nombre) ?? { duena: '', piezas: [] };
  return { nombre, duena: c.duena, cuantas: cuantas(c, this.vale) };
 }

 /** La calle en la que cuenta la pieza que cierra `marca`, o null si no cuenta. */
 private cuentaPara(a: Abierto, autor: string, marca: MarcaTrazo, p: Punto, crew?: string): string | null {
  // lo del metro no es de la calle que tiene encima
  const { fin } = marca, calle = esDelMetro(marca.edificio) ? null : this.opciones.calleDe?.(p) ?? null;
  if (!fin || !calle || !crew || fin.crew !== crew || !this.vale(crew)) return null;
  const { trazos } = a.vivo;
  // la firma, donde un boceto y con sus medidas; cada pieza, con algo suyo y en ese mismo sitio; y ninguna que ya cerrara, aunque haya caído
  if (Math.abs(marca.ancho - AJUSTES.zona.ancho) > 0.01 || Math.abs(marca.alto - AJUSTES.zona.alto) > 0.01) return null;
  const mios = trazos.filter(t => fin.piezas.includes(t.pieza) && a.deQuien.get(t.id)?.autor === autor);
  if (!fin.piezas.every(g => mios.some(t => t.pieza === g && enElSitio(t, marca)))) return null;
  if (mios.some(t => t.fin)) return null;
  // si llega tarde: lo que se terminó encima después de su último trazo se queda, y lo ya tapado no se levanta
  const ultimo = Math.max(...mios.map(t => a.deQuien.get(t.id)!.n));
  if ([...this.lasCalles().values()].some(c => c.piezas.some(e => coinciden(e, marca) && (a.deQuien.get(e.id)?.n ?? 0) > ultimo))) return null;
  const m = this.medida(a, { autor, piezas: fin.piezas });
  if (!m || m.metros < AJUSTES.boceto.metros || m.celdas < MIN_CELDAS || (this.cupo(autor).piezas ?? 0) >= MAX_PIEZAS) return null;
  return m.celdas >= (this.medida(a, { autor, piezas: fin.piezas }, mios)?.celdas ?? 0) * PARTE_EN_PIE ? calle : null;
 }

 private medida(a: Abierto, e: Pick<EnPie, 'autor' | 'piezas'>, trazos = a.vivo.trazos) {
  return medir(e, trazos, id => a.deQuien.get(id)?.autor, x => {
   const t = tramoDe(this.zona.edificios, x.edificio, x.tramo);
   return t ? deFrente(t, x.s, x.y) : [x.s, x.y];
  });
 }

 /** Pone en pie la que cierra `marca`, ya puesta, y tumba las que le quedan debajo, sean de quien sean. */
 private levantar(calle: string, a: Abierto, autor: string, { id, fin, edificio, tramo, s, y, ancho, alto }: MarcaTrazo, cuadro: string) {
  const calles = this.lasCalles(), e: EnPie = { id, piezas: fin!.piezas, crew: fin!.crew, autor, cuadro, celdas: this.medida(a, { autor, piezas: fin!.piezas })?.celdas ?? 0, edificio, tramo, s, y, ancho, alto };
  this.tumbar(x => coinciden(x, e));
  this.tocadas.add(calle);
  const c = calles.get(calle);
  if (c) c.piezas.push(e); else calles.set(calle, { duena: '', piezas: [e] });
 }

 /** De las de este cuadro que digan `cuales`, tumba las que ya se ven poco. Casi nunca hay ninguna, y entonces no se mide nada. */
 private repasar(cuadro: string, a: Abierto, cuales: (e: EnPie) => boolean) {
  this.tumbar(e => e.cuadro === cuadro && cuales(e) && (this.medida(a, e)?.celdas ?? 0) < e.celdas * PARTE_EN_PIE);
 }

 private tumbar(cae: (e: EnPie) => boolean) {
  for (const [k, c] of this.lasCalles()) {
   if (!c.piezas.some(cae)) continue;
   c.piezas = c.piezas.filter(e => !cae(e));
   this.tocadas.add(k);
  }
 }

 /** Hace `f`, que pone o quita piezas en pie; guarda las calles que han cambiado y devuelve las que cambian de dueña. */
 private enCalles(f: () => void): Record<string, string> | undefined {
  if (!this.opciones.calleDe) return undefined;
  const calles = this.lasCalles(), duenas: Record<string, string> = {};
  this.tocadas.clear();
  f();
  for (const k of this.tocadas) {
   const c = calles.get(k)!;
   const duena = duenaDe(c, this.vale);
   if (duena !== c.duena) duenas[k] = c.duena = duena;
   if (c.piezas.length) this.sql.exec('INSERT INTO calles (calle, datos) VALUES (?, ?) ON CONFLICT (calle) DO UPDATE SET datos = excluded.datos', k, JSON.stringify(c));
   else { calles.delete(k); this.sql.exec('DELETE FROM calles WHERE calle = ?', k); }
  }
  return Object.keys(duenas).length ? duenas : undefined;
 }

 /** Gasta uno del cupo del autor y devuelve 0; si no le queda, no gasta y devuelve los segundos que faltan. */
 private gastar(autor: string, que: 'pegar' | 'firmas' | 'denuncias'): number {
  const ahora = this.opciones.ahora(), cupo = this.cupo(autor), { hora, dia } = cupo;
  const van = cupo[que] ?? 0;
  if (van >= LIMITES[que]) return Math.ceil(((que !== 'pegar' ? (dia + 1) * DIA : (hora + 1) * HORA) - ahora) / 1000);
  cupo[que] = van + 1;
  this.ponerCupo(autor, cupo);
  return 0;
 }

 private ponerCupo(autor: string, cupo: Cupo) {
  this.sql.exec('INSERT INTO autores (autor, cupo, vetado) VALUES (?, ?, 0) ON CONFLICT (autor) DO UPDATE SET cupo = excluded.cupo', autor, JSON.stringify(cupo));
 }

 /** Como `gastar`, sin escribir en la base, salvo si termina una `pieza` que cuenta. */
 private gastarTrazo(autor: string, pieza: boolean): number {
  const ahora = this.opciones.ahora(), hora = Math.floor(ahora / HORA), suyas = this.dentro().filter(c => c.ficha.autor === autor);
  const apuntados = suyas.flatMap(({ ficha: { trazos } }) => (trazos?.hora === hora ? [trazos.van] : []));
  const van = apuntados.length ? Math.max(...apuntados) : this.cupo(autor).trazos;
  if (van >= LIMITES.trazos) return Math.ceil(((hora + 1) * HORA - ahora) / 1000);
  for (const c of suyas) {
   c.ficha.trazos = { hora, van: van + 1 };
   c.guardarFicha();
  }
  if (pieza) {
   const cupo = this.cupo(autor);
   this.ponerCupo(autor, { ...cupo, piezas: (cupo.piezas ?? 0) + 1 });
  }
  return 0;
 }

 /** Al irse su última conexión, para que volver a entrar no estrene cupo. No lanza nunca. */
 private apuntarTrazos({ autor, trazos }: Ficha) {
  if (!autor || trazos?.hora !== Math.floor(this.opciones.ahora() / HORA) || this.dentro().some(c => c.ficha.autor === autor)) return;
  try {
   const cupo = this.cupo(autor);
   if (trazos.van > cupo.trazos) this.ponerCupo(autor, { ...cupo, trazos: trazos.van });
  } catch { /* se le perdonan: lo que ha pintado ya está */ }
 }

 /** El cuadro, de la memoria o de la base: el hecho y, encima, las filas de después. */
 private abrir(k: string): Abierto {
  let a = this.abiertos.get(k);
  if (a) {
   this.abiertos.delete(k);
   this.abiertos.set(k, a);
   return a;
  }
  a = { n: 0, vivo: vacio(), hasta: 0, sueltas: [], deQuien: new Map(), ocultas: new Set(), tapadas: [], lote: [], peso: PESO_VACIO, texto: 0 };
  const partes = this.sql.exec('SELECT hasta, datos FROM cuadros WHERE cuadro = ? ORDER BY parte', k);
  if (partes.length) {
   const texto = partes.map(p => p.datos).join('');
   const hecho = JSON.parse(texto) as { [L in keyof Cuadro]: (Cuadro[L][number] & { autor: string })[] };
   const sinAutor = <T extends { id: string; n: number; autor: string }>(lista: T[]) => lista.map(({ autor, ...m }) => {
    a!.deQuien.set(m.id, { autor, n: m.n, marca: m as unknown as Marca });
    return m;
   });
   a.vivo = { posters: sinAutor(hecho.posters), pegatinas: sinAutor(hecho.pegatinas), trazos: sinAutor(hecho.trazos) } as Cuadro;
   a.n = a.hasta = Number(partes[0].hasta);
   a.peso += texto.length;
   a.texto = texto.length;
  }
  const [fila] = this.sql.exec('SELECT datos FROM lotes WHERE cuadro = ?', k);
  if (fila) a.lote = JSON.parse(String(fila.datos)) as DeLote[];
  const despues = this.sql.exec('SELECT n, autor, datos FROM marcas WHERE cuadro = ? AND n > ? AND datos IS NOT NULL', k, a.hasta)
   .map(f => ({ n: Number(f.n), autor: String(f.autor), marca: JSON.parse(String(f.datos)) as Marca }));
  for (const { n, autor, marca } of [...despues, ...a.lote].sort((x, y) => x.n - y.n)) this.poner(a, { n, marca }, autor, JSON.stringify(marca).length);
  for (const f of this.sql.exec("SELECT autor, de FROM denuncias WHERE cuadro = ? AND estado = 'oculta'", k)) a.ocultas.add(`${f.autor} ${f.de}`);
  this.abiertos.set(k, a);
  this.aligerar();
  return a;
 }

 /** Una marca nueva en el cuadro en memoria. */
 private poner(a: Abierto, x: { n: number; marca: Marca }, autor: string, peso: number) {
  a.n = x.n;
  a.sueltas.push(x);
  a.deQuien.set(x.marca.id, { autor, n: x.n, marca: x.marca });
  for (const id of aplicar(a.vivo, x)) {
   const t = a.deQuien.get(id)!;
   a.tapadas.push(t);
   a.deQuien.delete(id);
   a.texto -= JSON.stringify(t.marca).length + SOBRE;
  }
  a.peso += peso;
  a.texto += peso + SOBRE;
 }

 /** Guarda el cuadro como está ahora, borra las filas de lo tapado y deja de tener novedades sueltas. */
 private rehacer(k: string, a: Abierto, apuntadas = false) {
  const conAutor = <T extends { id: string }>(lista: T[]) => lista.map(m => ({ ...m, autor: a.deQuien.get(m.id)!.autor }));
  // solo ASCII: cada carácter es un byte y se puede cortar por cualquier sitio
  const texto = JSON.stringify({ posters: conAutor(a.vivo.posters), pegatinas: conAutor(a.vivo.pegatinas), trazos: conAutor(a.vivo.trazos) })
   .replace(/[\u0080-\uffff]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
  const partes = Math.ceil(texto.length / PARTE);
  for (let i = 0; i < partes; i++)
   this.sql.exec('INSERT INTO cuadros (cuadro, parte, hasta, datos) VALUES (?, ?, ?, ?) ON CONFLICT (cuadro, parte) DO UPDATE SET hasta = excluded.hasta, datos = excluded.datos',
    k, i, a.n, texto.slice(i * PARTE, (i + 1) * PARTE));
  this.sql.exec('DELETE FROM cuadros WHERE cuadro = ? AND parte >= ?', k, partes);
  for (const { n } of a.tapadas) this.sql.exec('DELETE FROM marcas WHERE cuadro = ? AND n = ?', k, n);
  // las que han salido por un tope y no por un borrado, para que tampoco vuelvan; en el sitio de una de ellas
  const salen = apuntadas ? [] : a.tapadas.map(t => t.marca.id);
  if (salen.length) this.apuntarQuita(k, a, a.tapadas[0].n, '', '', salen);
  if (a.lote.length) this.ponerLote(k, a.n, []);
  a.lote = [];
  a.hasta = a.n;
  a.sueltas = [];
  a.tapadas = [];
  a.peso = PESO_VACIO + texto.length;
  a.texto = texto.length;
 }

 /**
  * Cada semana, al irse el último: borra las firmas que no usaba ninguna marca en el repaso anterior y siguen sin usarse. Las de
  * ahora quedan apuntadas para el siguiente, así que ninguna se borra recién subida. No lanza nunca.
  */
 private limpiar() {
  try {
   const g = this.hoy();
   if (g.limpia !== undefined && g.dia - g.limpia < LIMPIEZA) return;
   if (this.agotadas('leidas') || this.agotadas('escritas')) return;
   this.sql.transaccion(() => {
    const usadas = new Set<string>(), apuntar = (texto: string) => { for (const [, id] of texto.matchAll(/"firma":"([^"]+)"/g)) usadas.add(id); };
    for (let k = ''; ;) {
     const [fila] = this.sql.exec('SELECT cuadro FROM marcas WHERE cuadro > ? ORDER BY cuadro LIMIT 1', k);
     if (!fila) break;
     k = String(fila.cuadro);
     const partes = this.sql.exec('SELECT hasta, datos FROM cuadros WHERE cuadro = ? ORDER BY parte', k);
     apuntar(partes.map(p => p.datos).join(''));
     for (const f of this.sql.exec('SELECT datos FROM marcas WHERE cuadro = ? AND n > ? AND datos IS NOT NULL', k, Number(partes[0]?.hasta ?? 0))) apuntar(String(f.datos));
    }
    const [antes] = this.sql.exec("SELECT valor FROM ajustes WHERE clave = 'sobran'"), sobraban = new Set<string>(antes ? JSON.parse(String(antes.valor)) as string[] : []);
    const sobran: string[] = [];
    for (const { id } of this.sql.exec('SELECT id FROM firmas')) {
     if (usadas.has(String(id))) continue;
     if (sobraban.has(String(id))) this.sql.exec('DELETE FROM firmas WHERE id = ?', String(id));
     else if (sobran.length < MAX_BORRAR) sobran.push(String(id));
    }
    this.sql.exec('DELETE FROM moderacion WHERE cuando < ?', this.opciones.ahora() - RECUERDO * DIA);
    this.sql.exec("DELETE FROM denuncias WHERE estado = 'vale' AND cuando < ?", this.opciones.ahora() - RECUERDO * DIA);
    // de los días antiguos queda cuánta gente jugó, y no quién
    for (const f of this.sql.exec('SELECT dia, datos FROM actividad WHERE dia < ?', momento(this.opciones.ahora() - RECUERDO * DIA).dia)) {
     const d = JSON.parse(String(f.datos)) as Dia;
     if (Array.isArray(d.gente)) this.sql.exec('UPDATE actividad SET datos = ? WHERE dia = ?', JSON.stringify({ ...d, gente: d.gente.length }), String(f.dia));
    }
    this.sql.exec("INSERT INTO ajustes (clave, valor) VALUES ('sobran', ?) ON CONFLICT (clave) DO UPDATE SET valor = excluded.valor", JSON.stringify(sobran));
    this.sql.exec("INSERT INTO ajustes (clave, valor) VALUES ('gasto', ?) ON CONFLICT (clave) DO UPDATE SET valor = excluded.valor", JSON.stringify({ ...g, limpia: g.dia }));
   });
   g.limpia = g.dia;
   this.contarFilas();
  } catch (error) {
   console.error('No se han podido repasar las firmas:', error instanceof Error ? error.message : 'error desconocido');
  }
 }

 /** Si lo leído pasa de lo que cabe, se suelta lo que hace más que no se usa; el último se queda siempre. */
 private aligerar() {
  let peso = 0;
  for (const a of this.abiertos.values()) peso += a.peso;
  const ultimo = [...this.abiertos.keys()].at(-1);
  for (const [k, a] of this.abiertos) {
   if (peso <= EN_MEMORIA || k === ultimo) return;
   if (this.porGuardar.cuadros.has(k)) continue; // lo suyo solo está aquí
   this.abiertos.delete(k);
   peso -= a.peso;
  }
 }
}
