// Tipos del fichero de zona (assets/zonas/<zona>.json).
// Metros locales: x hacia el este, z hacia el sur (el norte es −z), y hacia arriba.
// Rumbo: dirección hacia la que mira un objeto, en radianes; vector (sin r, cos r) en (x, z).

export type Utm = [e: number, n: number];
export type Punto = [x: number, z: number];
export type Rumbo = number;
/** El contorno y, después, sus huecos: anillos sin repetir el primer punto al final. */
export type Poligono = Punto[][];

export type Edificio = { id: string; planta: Punto[]; plantas: number; altura: number };
export type Calle = { id: string; nombre: string; eje: Punto[]; ancho: number; sentido: 'doble' | 'unico'; peatonal: boolean };

export type Placa = { codigo: string; descripcion: string; alta: string }; // alta: 'AAAA-MM-DD'
// soporte 'pared': la señal cuelga de una fachada (p a 5 cm de ella y rumbo hacia fuera), sin poste propio.
export type Senal = { id: string; tipo: 'senal'; p: Punto; rumbo: Rumbo; placas: Placa[]; soporte: 'poste' | 'pared'; posicion: 'real' };
export type Farola = { id: string; tipo: 'farola'; p: Punto; modelo: string; luz: string; posicion: 'real' };
export type Semaforo = { id: string; tipo: 'semaforo'; p: Punto; coches: Rumbo | null; peatones: Rumbo | null; pulsador: boolean; cruce: number | null; posicion: 'aproximada' };
export type Pegable = Senal | Farola | Semaforo;

/** La salida de un garaje: `p`, en la fachada, el centro del vano del portón; `rumbo`, hacia la calle; `ancho`, el del vano. */
export type Vado = { p: Punto; rumbo: Rumbo; ancho: number };

export type Cruce = { id: number; nombre: string; p: Punto }; // cruce semaforizado del Ayuntamiento

export type Fuente = { nombre: string; url: string; licencia: string; descargado: string };
/** Alturas del terreno en una rejilla (por filas, de norte a sur), en centímetros sobre `nivel` (m sobre el mar), que es y = 0. */
export type Relieve = { x0: number; z0: number; paso: number; columnas: number; nivel: number; cotas: number[] };
export type Zona = { version: 1; id: string; nombre: string; origen: Utm; limite: Punto[]; edificios: Edificio[]; calles: Calle[]; pegables: Pegable[]; cruces: Cruce[]; fuentes: Fuente[];
 /** El suelo menos la calzada (islas incluidas), y las calles peatonales, que van a ras de acera. */
 aceras: Poligono[]; peatonales: Poligono[];
 /** Los ficheros de antes no los traen. */
 vados?: Vado[];
 /** Sin él (ficheros de antes), todo es llano. */
 relieve?: Relieve };
