// La zona real de Malasaña tal como la usa la web: el fichero (versión 2, compacto) expandido.
import { readFileSync } from 'node:fs';
import { expandirZona } from '../../datos/lib/compacto.ts';
import type { Zona } from '../../datos/lib/tipos.ts';

export const zonaReal = (): Zona => expandirZona(JSON.parse(readFileSync(new URL('../../../assets/zonas/malasana.json', import.meta.url), 'utf8')));
