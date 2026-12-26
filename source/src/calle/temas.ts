// Temas de tinta: azul (por defecto) o negro. El resto de la paleta es común (spec §4.1.6).
export type NombreTema = 'azul' | 'negro';
export type Tema = { tinta: string; sombra: string; calzada: string; peatonal: string };

export const TEMAS: Record<NombreTema, Tema> = {
 azul: { tinta: '#1f3fae', sombra: '#dfe6f6', calzada: '#e9edf6', peatonal: '#f2f4fa' },
 negro: { tinta: '#161616', sombra: '#e2e2de', calzada: '#ececea', peatonal: '#f3f3f1' },
};
export const PAPEL = '#fcfcfa', SUELO = '#fbfbf8', BLANCO = '#ffffff';

const esTema = (t: string | null): t is NombreTema => t === 'azul' || t === 'negro';

/** El parámetro ?tinta= de la URL manda; después, lo guardado; si nada vale, azul. */
export function temaInicial(busqueda: string, guardado: string | null): NombreTema {
 const deUrl = new URLSearchParams(busqueda).get('tinta');
 if (esTema(deUrl)) return deUrl;
 return esTema(guardado) ? guardado : 'azul';
}
