// El servidor de una zona: guarda las marcas por cuadros de 200 m, las reparte a quien los mira y las borra. No sabe nada
// de Cloudflare: recibe la base de datos, el reloj y las conexiones.
import { aplicar, copia, type Cuadro, cuadroDe, type Novedad, vacio } from '../../source/src/comun/cuadros.ts';
import { idFirma, idMarca, ladoImagen, LIMITES, type Marca, type MarcaTrazo } from '../../source/src/comun/marcas.ts';
import { type DelNavegador, type DelServidor, idDePeticion, leerDelNavegador, VERSION } from '../../source/src/comun/protocolo.ts';
import { type Indice, posicionDe } from '../../source/src/comun/sitio.ts';
import type { Entrada } from './cuenta.ts';
import { coger, dado, type Envio, lata, mover, type Presente, repartir } from './vecinos.ts';

/** Una sentencia por llamada. `transaccion` lo deshace todo si `f` lanza. */
export interface Sql { exec(sql: string, ...valores: (string | number | Uint8Array | null)[]): Record<string, unknown>[]; transaccion<T>(f: () => T): T }
/** Lo que sobrevive a que el objeto se duerma. */
export type Ficha = { autor: string | null; cuadros: string[]; ip: string;
 /** Lo que lleva puesto, si entró con cuenta. */
 aspecto?: string;
 /** Si se le ve por la calle: null hasta que dice dónde está, o si ya hay demasiada gente. */
 presente: Presente | null };
/** Mientras el objeto esté despierto, cada socket tiene que ser siempre el mismo objeto `Conexion`. */
export interface Conexion { ficha: Ficha; guardarFicha(): void; enviar(m: DelServidor): void; cerrar(): void }
type Opciones = { clave: string | null; ahora: () => number; conexiones: () => Conexion[];
 /** Con cuentas: quién es el del token. Entonces la clave no se pide, y sin token bueno no se entra. Si lanza, que vuelva a conectar. */
 cuentas?: (token: string) => Promise<Entrada>;
 /** Otro tope para un cuadro y otro azar (de 0 a 1), en las pruebas. */
 maxCuadro?: number; azar?: () => number };

const TABLAS = [
 'marcas (cuadro TEXT, n INTEGER, tipo TEXT, id TEXT, autor TEXT, fecha INTEGER, datos TEXT, PRIMARY KEY (cuadro, n))',
 'cuadros (cuadro TEXT, parte INTEGER, hasta INTEGER, datos TEXT, PRIMARY KEY (cuadro, parte))',
 'firmas (id TEXT PRIMARY KEY, imagen BLOB)',
 'autores (autor TEXT PRIMARY KEY, cupo TEXT, vetado INTEGER)',
 'ajustes (clave TEXT PRIMARY KEY, valor TEXT)',
];

const SUELTAS = 50;                    // filas sin meter en el cuadro hecho
const PARTE = 1_000_000;               // bytes de cada parte de un cuadro hecho
const EN_MEMORIA = 40 * 2 ** 20;       // de texto, entre todos los cuadros leídos
const MAX_CUADRO = 8 * 2 ** 20;        // de texto, en lo que se ve de un cuadro
const SOBRE = 100;                     // lo que ocupan, en el cuadro hecho, la n y el autor de una marca
const PESO_VACIO = 500;                // lo que se cuenta por un cuadro sin nada
const BLOQUE = 100;                    // cuántas n se reservan de una vez
const APUNTE = 50;                     // de cuántos en cuántos se apuntan los mensajes del día
const PRISA = { mensajes: 60, ms: 10_000 };
const MAX_PRESENTES = 50;               // los que se ven unos a otros; los demás solo comparten marcas
const REINTENTO = 60;                  // segundos, si no se ha podido guardar
const HORA = 3_600_000, DIA = 24 * HORA;

/** Un cuadro en memoria. `vivo` no lleva autores, así que se puede enviar tal cual. */
type Abierto = {
 n: number; vivo: Cuadro;
 /** Hasta qué n llega el cuadro hecho de la base, y las novedades de después: todas son marcas, porque quitar algo lo rehace. */
 hasta: number; sueltas: Novedad[];
 /** Las vivas, por su id. */
 deQuien: Map<string, Puesta>;
 /** Las que han salido por un tope desde que se hizo: siguen en la base, y se borran al rehacerlo. */
 tapadas: Puesta[];
 /** Lo que ocupa en memoria, y lo que ocuparía hecho (sin las tapadas), en caracteres. */
 peso: number; texto: number;
};
type Puesta = { autor: string; n: number; marca: Marca };
type Estado = { cola: Promise<void>; tiempos: number[]; expulsada: boolean; cerrada: boolean };
/** Lo gastado en esa hora y en ese día, contados desde 1970 (UTC). */
type Cupo = { hora: number; pegar: number; trazos: number; dia: number; firmas: number };
/** Lo que se contesta y, si algo ha cambiado, lo que se reparte. */
type Resultado = { respuesta: DelServidor; reparto?: { cuadro: string; novedad: Novedad } };

const todas = (c: Cuadro): Marca[] => [...c.posters, ...c.pegatinas, ...c.trazos];
/** Lo que hay que quitar para quitarla: su pieza o ella misma. */
const grupo = (m: Marca) => (m.tipo === 'trazo' ? m.pieza : m.id);
const mismoSitio = (a: MarcaTrazo, b: MarcaTrazo) =>
 a.edificio === b.edificio && a.tramo === b.tramo && a.s === b.s && a.y === b.y && a.ancho === b.ancho && a.alto === b.alto;

async function hash(texto: string): Promise<string> {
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
 private gasto: { dia: number; mensajes: number } | null = null;

 constructor(sql: Sql, zona: Indice, opciones: Opciones) {
  this.sql = sql;
  this.zona = zona;
  this.opciones = opciones;
  for (const t of TABLAS) sql.exec(`CREATE TABLE IF NOT EXISTS ${t} WITHOUT ROWID`);
 }

 /**
  * Mensajes que han llegado hoy (el día acaba a las 00:00 UTC, como el cupo de Cloudflare), más o menos: hacia los 80.000 se
  * equivoca en unos 2.000. Se lee de la base una vez cada vez que despierta; después, está en memoria.
  */
 get gastado(): number {
  const dia = Math.floor(this.opciones.ahora() / DIA);
  if (!this.gasto) {
   const [fila] = this.sql.exec("SELECT valor FROM ajustes WHERE clave = 'gasto'");
   this.gasto = fila ? JSON.parse(String(fila.valor)) as { dia: number; mensajes: number } : { dia, mensajes: 0 };
  }
  if (this.gasto.dia !== dia) this.gasto = { dia, mensajes: 0 };
  return this.gasto.mensajes;
 }

 /**
  * Un mensaje, o alguien que conecta. Se apuntan 50 de golpe una de cada 50 veces, al azar: escribir cada uno gastaría el cupo de
  * filas, y lo que se llevara en memoria se perdería cada vez que el objeto se duerme. No lanza nunca.
  */
 contar(): void {
  if ((this.opciones.azar ?? Math.random)() >= 1 / APUNTE) return;
  try {
   const mensajes = this.gastado + APUNTE;
   this.gasto!.mensajes = mensajes;
   this.sql.exec("INSERT INTO ajustes (clave, valor) VALUES ('gasto', ?) ON CONFLICT (clave) DO UPDATE SET valor = excluded.valor", JSON.stringify(this.gasto));
  } catch { /* sin base no hay cuenta, pero lo demás sigue */ }
 }

 /** Los de una conexión se atienden de uno en uno y en orden. No lanza nunca. */
 recibir(c: Conexion, texto: string): Promise<void> {
  this.contar();
  const e = this.estado(c);
  if (e.expulsada) return Promise.resolve();
  const m = leerDelNavegador(texto);
  if (m?.t !== 'nada' && this.conPrisa(e)) {
   this.echar(c, 'prisa');
   return Promise.resolve();
  }
  return e.cola = e.cola.then(() => (e.expulsada ? undefined : this.atender(c, m, texto))).catch(error => this.fallo(c, texto, error));
 }

 /** Vale llamarlo más de una vez, y con la conexión todavía en la lista o ya no. */
 alCerrar(c: Conexion): void {
  const e = this.estado(c);
  if (e.cerrada) return;
  e.cerrada = true;
  if (!c.ficha.autor) return;
  this.contarGente();
  if (c.ficha.presente) this.animar(repartir);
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
 private echar(c: Conexion, motivo?: 'clave' | 'version' | 'prisa' | 'cuenta' | 'invitado') {
  const e = this.estado(c);
  if (e.expulsada) return;
  e.expulsada = true;
  if (motivo) this.enviar(c, { t: 'fuera', motivo });
  try { c.cerrar(); } catch { /* ya lo estaba */ }
  this.alCerrar(c);
 }

 private fallo(c: Conexion, texto: string, error: unknown) {
  // ni el mensaje recibido ni quién lo manda
  console.error('No se ha podido atender un mensaje:', error instanceof Error ? error.message : 'error desconocido');
  const id = idDePeticion(texto);
  if (id) this.enviar(c, { t: 'cupo', id, espera: REINTENTO });
  else this.echar(c); // sin saber qué se ha perdido, que vuelva a empezar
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
   ficha.presente = { quien: crypto.getRandomValues(new Uint32Array(1))[0], cuadros: ficha.cuadros, donde: null, cada: 0, ve: [], ...(ficha.aspecto && { aspecto: ficha.aspecto }) };
  }
  c.guardarFicha();
  if (ficha.presente) this.animar(repartir);
 }

 private async atender(c: Conexion, m: DelNavegador | null, texto: string): Promise<void> {
  const { autor } = c.ficha;
  if (!autor) return m?.t === 'hola' ? this.entrar(c, m) : this.echar(c, 'clave');
  switch (m?.t) {
   case 'ver': return this.ver(c, m.cuadros);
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
   case 'firmas': return this.mandarFirmas(c, m.ids);
   case 'firma': return this.enviar(c, await this.guardarFirma(autor, m.id, m.imagen));
   case 'marca': return this.contestar(c, this.marcar(autor, m.marca));
   case 'quitar': return this.contestar(c, this.quitar(autor, m.id, m.de, m.cuadro));
   case undefined: {
    const id = idDePeticion(texto);
    if (id) this.enviar(c, { t: 'no', id, motivo: 'formato' });
   }
  }
 }

 private async entrar(c: Conexion, m: Extract<DelNavegador, { t: 'hola' }>) {
  const { clave, cuentas } = this.opciones;
  if (m.version !== VERSION) return this.echar(c, 'version');
  let autor: string;
  if (cuentas) {
   const quien = await cuentas(m.token ?? '');
   if (!quien.si) return this.echar(c, quien.motivo);
   autor = await hash(quien.autor); // como el del secreto: en la base no queda de qué cuenta es
   if (quien.aspecto) c.ficha.aspecto = quien.aspecto;
  } else {
   if (clave !== null && (!clave || m.clave !== clave)) return this.echar(c, 'clave');
   autor = await hash(m.secreto);
  }
  const servidor = this.quienSoy(); // si falla la base, que vuelva a conectar
  if (this.estado(c).expulsada) return;
  c.ficha.autor = autor;
  c.guardarFicha();
  this.enviar(c, { t: 'hola', servidor });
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
   const a = this.abrir(k), alDia = n >= a.hasta && n <= a.n;
   this.enviar(c, { t: 'cuadro', cuadro: k, n: a.n, completo: alDia ? null : copia(a.vivo), novedades: alDia ? a.sueltas.filter(x => x.n > n) : [] });
  }
  c.ficha.cuadros = Object.keys(cuadros);
  this.situar(c);
 }

 /** La n de lo último que cambió en un cuadro, o 0, leyendo una sola fila. Esa no se borra nunca: un tope siempre se lleva otra más antigua. */
 private ultima(k: string): number {
  return Number(this.sql.exec('SELECT n FROM marcas WHERE cuadro = ? ORDER BY n DESC LIMIT 1', k)[0]?.n ?? 0);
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
    const espera = this.gastar(autor, 'firmas');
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
 private contestar(c: Conexion, { respuesta, reparto }: Resultado) {
  // si no sigue el cuadro no se le manda la novedad: creería tener las que hay entre medias
  if (respuesta.t === 'hecho' && reparto && c.ficha.cuadros.includes(reparto.cuadro)) this.enviar(c, { ...respuesta, novedad: reparto.novedad });
  else this.enviar(c, respuesta);
  if (!reparto) return;
  for (const otra of this.dentro())
   if (otra !== c && otra.ficha.cuadros.includes(reparto.cuadro)) this.enviar(otra, { t: 'novedad', ...reparto });
 }

 private marcar(autor: string, marca: Marca): Resultado {
  const { id } = marca, no = (motivo: string): Resultado => ({ respuesta: { t: 'no', id, motivo } });
  const p = posicionDe(this.zona, marca);
  if (!p) return no('sitio');
  const cuadro = cuadroDe(p), hecho: DelServidor = { t: 'hecho', id, cuadro, novedad: null };
  return this.escribir(cuadro, () => {
   const a = this.abrir(cuadro), ya = a.deQuien.get(id);
   if (ya) return ya.autor === autor ? { respuesta: hecho } : no('ajena');
   if (marca.tipo === 'trazo') {
    const otro = a.vivo.trazos.find(t => t.pieza === marca.pieza);
    if (otro && !mismoSitio(otro, marca)) return no('pieza');
   } else if (!this.hayFirma(marca.firma)) return no('firma');
   const datos = JSON.stringify(marca);
   if (a.texto + datos.length + SOBRE > (this.opciones.maxCuadro ?? MAX_CUADRO)) return no('lleno');
   const espera = this.gastar(autor, marca.tipo === 'trazo' ? 'trazos' : 'pegar');
   if (espera) return { respuesta: { t: 'cupo', id, espera } };
   const novedad = { n: this.siguiente(), marca };
   this.apuntar(cuadro, novedad.n, marca.tipo, id, autor, datos);
   this.poner(a, novedad, autor, datos.length);
   if (a.sueltas.length >= SUELTAS) this.rehacer(cuadro, a);
   return { respuesta: hecho, reparto: { cuadro, novedad } };
  });
 }

 private quitar(autor: string, id: string, de: string, cuadro: string): Resultado {
  const hecho: DelServidor = { t: 'hecho', id, cuadro, novedad: null };
  return this.escribir(cuadro, () => {
   const a = this.abrir(cuadro);
   const hay = todas(a.vivo).filter(m => grupo(m) === de);
   const mias = hay.filter(m => a.deQuien.get(m.id)!.autor === autor);
   if (!mias.length) {
    // lo suyo ya no se ve, pero sigue en la base: se borra, y para los demás no cambia nada
    if (a.tapadas.some(t => t.autor === autor && grupo(t.marca) === de)) this.rehacer(cuadro, a);
    else if (hay.length) return { respuesta: { t: 'no', id, motivo: 'ajena' } };
    return { respuesta: hecho };
   }
   const novedad = { n: this.siguiente(), quita: mias.map(m => m.id) };
   this.apuntar(cuadro, novedad.n, 'quita', de, autor, JSON.stringify({ quita: novedad.quita }));
   for (const m of novedad.quita) {
    this.sql.exec('UPDATE marcas SET datos = NULL WHERE cuadro = ? AND n = ?', cuadro, a.deQuien.get(m)!.n);
    a.deQuien.delete(m);
   }
   aplicar(a.vivo, novedad);
   a.n = novedad.n;
   // siempre: rehecho desde las filas que quedan, lo que salió por un tope volvería a caber
   this.rehacer(cuadro, a);
   return { respuesta: hecho, reparto: { cuadro, novedad } };
  });
 }

 private apuntar(cuadro: string, n: number, tipo: string, id: string, autor: string, datos: string) {
  this.sql.exec('INSERT INTO marcas (cuadro, n, tipo, id, autor, fecha, datos) VALUES (?, ?, ?, ?, ?, ?, ?)',
   cuadro, n, tipo, id, autor, this.opciones.ahora(), datos);
 }

 /** Una transacción. Si falla, lo que hay en memoria puede ir por delante de la base: se tira y se vuelve a leer. */
 private escribir<T>(cuadro: string | null, f: () => T): T {
  try {
   const r = this.sql.transaccion(f);
   this.aligerar();
   return r;
  } catch (error) {
   if (cuadro !== null) this.abiertos.delete(cuadro);
   this.n = this.tope = 0;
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

 /** Gasta uno del cupo del autor y devuelve 0; si no le queda, no gasta y devuelve los segundos que faltan. */
 private gastar(autor: string, que: 'pegar' | 'trazos' | 'firmas'): number {
  const ahora = this.opciones.ahora(), hora = Math.floor(ahora / HORA), dia = Math.floor(ahora / DIA);
  const [fila] = this.sql.exec('SELECT cupo FROM autores WHERE autor = ?', autor);
  const cupo: Cupo = fila ? JSON.parse(String(fila.cupo)) : { hora, pegar: 0, trazos: 0, dia, firmas: 0 };
  if (cupo.hora !== hora) Object.assign(cupo, { hora, pegar: 0, trazos: 0 });
  if (cupo.dia !== dia) Object.assign(cupo, { dia, firmas: 0 });
  if (cupo[que] >= LIMITES[que]) return Math.ceil(((que === 'firmas' ? (dia + 1) * DIA : (hora + 1) * HORA) - ahora) / 1000);
  cupo[que]++;
  this.sql.exec('INSERT INTO autores (autor, cupo, vetado) VALUES (?, ?, 0) ON CONFLICT (autor) DO UPDATE SET cupo = excluded.cupo', autor, JSON.stringify(cupo));
  return 0;
 }

 /** El cuadro, de la memoria o de la base: el hecho y, encima, las filas de después. */
 private abrir(k: string): Abierto {
  let a = this.abiertos.get(k);
  if (a) {
   this.abiertos.delete(k);
   this.abiertos.set(k, a);
   return a;
  }
  a = { n: 0, vivo: vacio(), hasta: 0, sueltas: [], deQuien: new Map(), tapadas: [], peso: PESO_VACIO, texto: 0 };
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
  for (const f of this.sql.exec('SELECT n, autor, datos FROM marcas WHERE cuadro = ? AND n > ? AND datos IS NOT NULL ORDER BY n', k, a.hasta)) {
   const datos = String(f.datos);
   this.poner(a, { n: Number(f.n), marca: JSON.parse(datos) }, String(f.autor), datos.length);
  }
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
 private rehacer(k: string, a: Abierto) {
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
  a.hasta = a.n;
  a.sueltas = [];
  a.tapadas = [];
  a.peso = PESO_VACIO + texto.length;
  a.texto = texto.length;
 }

 /** Si lo leído pasa de lo que cabe, se suelta lo que hace más que no se usa; el último se queda siempre. */
 private aligerar() {
  let peso = 0;
  for (const a of this.abiertos.values()) peso += a.peso;
  for (const [k, a] of this.abiertos) {
   if (peso <= EN_MEMORIA || this.abiertos.size === 1) return;
   this.abiertos.delete(k);
   peso -= a.peso;
  }
 }
}
