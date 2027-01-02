// Los textos del paquete principal: los de antes de que llegue la calle 3D, y por qué no ha llegado. Los demás, en calle/textos/.
import { type Idioma, idiomas } from './idioma.ts';

const es = {
 cargando: 'Cargando Malasaña…',
 que: 'Paint & Run es un juego gratuito para pintar y pegar pósters por Malasaña en 3D sin que te pille la patrulla. Con tu cuenta de Google puedes jugar online.',
 privacidad: 'Política de privacidad', condiciones: 'Condiciones del servicio',
 sinCalle: 'No se pudo cargar la calle 3D. Comprueba tu conexión e inténtalo de nuevo.', reintentar: 'Reintentar',
 servidor: (estado: number) => `El servidor respondió ${estado}.`, zonaRota: 'El fichero de la zona no es válido.',
};
export type TextosCarga = typeof es;
const en: TextosCarga = {
 cargando: 'Loading Malasaña…',
 que: 'Paint & Run is a free game about painting and putting up posters around Malasaña in 3D without getting caught by the patrol. Sign in with Google to play online.',
 privacidad: 'Privacy Policy', condiciones: 'Terms of Service',
 sinCalle: 'Couldn’t load the 3D street. Check your connection and try again.', reintentar: 'Try again',
 servidor: estado => `The server answered ${estado}.`, zonaRota: 'The map file isn’t valid.',
};
export const CARGA: Record<Idioma, TextosCarga> = { es, en };
export const textosCarga = (): TextosCarga => CARGA[idiomas.actual];
