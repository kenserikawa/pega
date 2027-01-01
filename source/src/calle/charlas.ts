// Lo que te cuenta la gente cuando le hablas: cada cual, una historia en tres frases, una por cada vez que le hablas. Van del barrio, las paredes
// y las firmas, con humor o con algo de misterio. Cuentas puras, sin escena.
// Al escribir más: frases cortas (`LARGO`), que se entiendan solas y sin nombres que haya que conocer, sin suponer si quien juega es él o ella y sin personas ni negocios de verdad.
import type { Rol } from './transeuntes.ts';

export type Historia = readonly [string, string, string];
/** Letras como mucho: caben en dos líneas y da tiempo a leerlas. */
export const LARGO = 38;

export const HISTORIAS: readonly Historia[] = [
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
];
/** Quien lleva algo o trabaja en la calle cuenta lo suyo. */
export const DE_OFICIO: Record<Rol, Historia> = {
 perro: ['Solo ladra a los uniformes.', 'Y siempre se para en esa pared.', 'Algo huele ahí debajo.'],
 carrito: ['Chsss, que se acaba de dormir.', '¿Que suena a lata? Serán gases.', 'Vale. Tú no has visto nada.'],
 barrendero: ['Yo no borro: paso página.', 'Hay una firma que siempre vuelve.', 'Esa ya ni la toco.'],
 turista: ['En mi guía falta esta calle.', 'Alguien arrancó la página.', '¿Tú sabes qué ponía?'],
};
/** Cuando ya te lo ha contado todo. */
export const SE_CALLA: readonly string[] = ['Ya he hablado de más.', 'Hasta ahí puedo contar.', 'Lo demás, pregúntaselo a la pared.', 'Anda, que se te seca la pintura.'];
/** Si te ha visto pintando y se lo está pensando. */
export const TE_HA_VISTO: readonly string[] = ['No he visto nada. Todavía.', 'Si preguntan, medías dos metros.', 'Hay paredes que es mejor no tocar.', 'Otra capa más, ¿no?', 'Con lo limpia que estaba. Es broma.', 'Se te oye la lata desde la plaza.', 'Yo que tú no firmaría con prisa.'];

/** Saca los números de 0 a `n` − 1 en desorden, sin repetir hasta que han salido todos ni sacar dos veces seguidas el mismo. */
function baraja(n: number, azar: () => number): () => number {
 let quedan: number[] = [], antes = -1;
 return () => {
  if (!quedan.length) quedan = Array.from({ length: n }, (_, i) => i);
  const vale = quedan.length > 1 ? quedan.filter(i => i !== antes) : quedan, i = vale[Math.min(vale.length - 1, Math.floor(azar() * vale.length))];
  quedan = quedan.filter(x => x !== i);
  return (antes = i);
 };
}

/** Por dónde va la historia que te está contando alguien. */
export type Hilo = { historia: Historia; va: number };
/** Reparte las historias: cada persona, la suya, y ninguna se repite hasta que se han contado todas. */
export class Cuentos {
 private historia: () => number; private calla: () => number; private visto: () => number;
 constructor(azar: () => number) { this.historia = baraja(HISTORIAS.length, azar); this.calla = baraja(SE_CALLA.length, azar); this.visto = baraja(TE_HA_VISTO.length, azar); }
 empezar(rol?: Rol): Hilo { return { historia: rol ? DE_OFICIO[rol] : HISTORIAS[this.historia()], va: 0 }; }
 /** La frase que toca, y pasa a la siguiente. */
 sigue(h: Hilo): string { return h.va < h.historia.length ? h.historia[h.va++] : SE_CALLA[this.calla()]; }
 teHaVisto(): string { return TE_HA_VISTO[this.visto()]; }
}
