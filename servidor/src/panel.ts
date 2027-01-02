// El resumen para la página /panel/ de la web: la actividad de cada día, las cuentas, las crews y lo moderado. Solo para el dueño
// (dueno.ts), y solo para mirar: quién está dentro ahora y lo que se puede hacer con cada cual es de moderacion.ts.
import { type Barrio, hash } from './barrio.ts';
import { momento } from './actividad.ts';
import { soloDueno } from './dueno.ts';
import { type AjustesModeracion, type Con, leerPerfiles } from './moderacion.ts';

export const RUTA = '/panel';
const VALE = 15_000, DIA = 86_400_000;
/** Las que da Supabase de una vez. */
const MAX_CUENTAS = 1000;
const PERFIL = ['id', 'apodo', 'crew', 'racha', 'record', 'detenciones', 'detenciones_dia', 'castigado_hasta', 'creado'] as const;

let ultimo: { cuando: number; texto: string } | null = null;
export const olvidarPanel = (): void => { ultimo = null; };

export async function panel(peticion: Request, env: AjustesModeracion, { zona, quien, traer = (u, i) => fetch(u, i), ahora = Date.now }: Con & { ahora?: () => number }): Promise<Response> {
 const d = await soloDueno(peticion, env, env.MODERACION_DUENO, ['GET'], quien);
 if (d instanceof Response) return d;
 const dar = (texto: string) => new Response(texto, { headers: { ...d.cabeceras, 'content-type': 'application/json' } });
 const cuando = ahora();
 if (ultimo && cuando - ultimo.cuando < VALE) return dar(ultimo.texto);
 const [r, perfiles] = await Promise.all([
  zona('/resumen').then(async x => (x.ok ? await x.json() as ReturnType<Barrio['resumen']> : null), () => null),
  // sin Supabase se ve todo lo demás, sin apodos
  leerPerfiles(d, traer, `select=${PERFIL.join()}&order=creado.desc&limit=${MAX_CUENTAS}`).catch(() => null),
 ]);
 if (!r) return d.decir(503, 'El servidor del juego no contesta');
 const hace = (dias: number) => momento(cuando - dias * DIA).dia, hoy = hace(0);
 // el id de la cuenta no sale de aquí: se dice con qué firma
 const cuentas = perfiles && await Promise.all(perfiles.map(async ({ id, ...p }) => ({ ...p, autor: await hash('u:' + id) }) as Record<string, unknown> & { autor: string }));
 const deQuien = new Map(cuentas?.map(c => [c.autor.slice(0, 8), c])), apodo = (autor: string) => (deQuien.get(autor.slice(0, 8))?.apodo as string | undefined) ?? null;
 const alta = (c?: Record<string, unknown>) => (c ? momento(Date.parse(String(c.creado))).dia : '');
 const jugaron = (desde: number, hasta: number) => new Set(r.dias.filter(x => x.dia > hace(desde) && x.dia <= hace(hasta)).flatMap(x => (Array.isArray(x.gente) ? x.gente : [])));
 const semana = jugaron(7, 0), antes = jugaron(14, 7);
 const jugados = new Map<string, string[]>();
 for (const { dia, gente } of r.dias) if (Array.isArray(gente)) for (const g of gente) jugados.set(g, [...jugados.get(g) ?? [], dia]);
 const texto = JSON.stringify({
  ...r, cuando, hoy, completas: !perfiles || perfiles.length < MAX_CUENTAS,
  dias: r.dias.map(({ gente, ...x }) => ({ ...x, gente: Array.isArray(gente) ? gente.length : gente, nuevas: Array.isArray(gente) ? gente.filter(g => alta(deQuien.get(g)) === x.dia).length : 0 })),
  semana: { ahora: semana.size, antes: antes.size, vuelven: [...antes].filter(g => semana.has(g)).length },
  cuentas: cuentas?.map(c => { const suyos = jugados.get(c.autor.slice(0, 8)) ?? []; return { ...c, detenciones: c.detenciones_dia === hoy ? c.detenciones : 0, detenciones_dia: undefined, dias: suyos.filter(x => x > hace(30)).length, visto: suyos.at(-1) ?? null }; }) ?? null,
  vetados: r.vetados.map(v => ({ ...v, apodo: apodo(v.autor) })),
  registro: r.registro.map(v => ({ ...v, apodo: apodo(v.autor) })),
  denuncias: r.denuncias.map(v => ({ ...v, apodo: apodo(v.autor), quienes: v.quienes.map(q => ({ autor: q, apodo: apodo(q) })) })),
  ultimas: r.ultimas.map(v => ({ ...v, apodo: apodo(v.autor) })),
 });
 ultimo = { cuando, texto };
 return dar(texto);
}
