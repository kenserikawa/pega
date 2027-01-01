// La cuenta, para React: quién hay dentro, su perfil y lo que puede hacer. Sin cuentas configuradas (config.ts) no hace nada.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { claveLocal } from '../calle/guardado.ts';
import { type Base, deCuenta } from './base.ts';
import { BocetosDeCuenta } from './bocetos.ts';
import { HAY_CUENTAS, SUPABASE_CLAVE, SUPABASE_URL } from './config.ts';
import { type NoApodo, type Perfil, Perfiles, type Puesto } from './perfil.ts';
import { Cuenta } from './sesion.ts';

const almacen = (cual: 'localStorage' | 'sessionStorage'): Storage | null => { try { return window[cual]; } catch { return null; } };

/** Una por página: la sesión es de todas las pestañas. */
let partes: { cuenta: Cuenta; perfiles: Perfiles; base: Base; vuelta: Promise<boolean> } | null = null;
function montar() {
 if (partes || !HAY_CUENTAS) return partes;
 const traer = (url: string, init: RequestInit) => fetch(url, init);
 const cuenta = new Cuenta({
  url: SUPABASE_URL, clave: SUPABASE_CLAVE, almacen: almacen('localStorage'), temporal: almacen('sessionStorage'), nombre: claveLocal(location.pathname, 'sesion'),
  traer, ahora: () => Date.now(), azar: b => crypto.getRandomValues(b), resumir: t => crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)),
 });
 const base = { url: SUPABASE_URL, clave: SUPABASE_CLAVE, traer, token: () => cuenta.token() }, perfiles = new Perfiles(base);
 // si se vuelve de Google, se termina de entrar y se quita el código de la barra; lo que se resuelve es si ha fallado
 const vuelta = cuenta.volver(location.href).then(r => {
  if (r) history.replaceState(history.state, '', r.limpia);
  return r?.fallo ?? false;
 }, () => true);
 return partes = { cuenta, perfiles, base, vuelta };
}

export type MiCuenta = {
 /** Si esta web tiene cuentas. Sin ellas, lo demás no cuenta. */
 hay: boolean;
 /** Ya se sabe si hay sesión y, si la hay, se ha intentado leer el perfil. */
 lista: boolean;
 dentro: boolean;
 id: string | null;
 /** null hasta leerlo, o si no se ha podido. */
 perfil: Perfil | null;
 /** No se ha podido entrar al volver de Google. */
 fallo: boolean;
 entrar(): void;
 salir(): void;
 ponerApodo(apodo: string): Promise<NoApodo | null>;
 ponerAspecto(aspecto: string): Promise<boolean>;
 ponerCrew(crew: string): Promise<boolean>;
 /** Ha hecho los pasos obligatorios del tutorial: se apunta en la cuenta. Si no se puede, vuelve a probar en la próxima visita. */
 tutorialHecho(): void;
 /** La crew que dice el servidor de la calle: se ha cambiado en otro aparato. */
 traerCrew(crew: string): void;
 /** Cuánta gente tiene cada crew. */
 crews(): Promise<Record<string, number>>;
 marcador(): Promise<Puesto[]>;
 /** Una pieza más en la racha online, y que se ha perdido (`detenido`: te han cogido). No esperan a nada ni fallan. */
 pieza(): void;
 perdida(detenido: boolean): void;
 token(): Promise<string | null>;
 /** Su cuaderno y sus piezas a medias; null sin sesión. */
 bocetos: BocetosDeCuenta | null;
};

export function useCuenta(): MiCuenta {
 const [p] = useState(montar);
 const [lista, setLista] = useState(!p), [dentro, setDentro] = useState(p?.cuenta.dentro ?? false), [perfil, setPerfil] = useState<Perfil | null>(null), [fallo, setFallo] = useState(false);

 useEffect(() => {
  if (!p) return;
  let vivo = true;
  const leer = async () => {
   const { id } = p.cuenta, perfil = id ? await p.perfiles.leer(id) : null;
   if (!vivo) return;
   setDentro(p.cuenta.dentro); setPerfil(p.cuenta.dentro ? perfil : null); setLista(true);
  };
  p.cuenta.alCambiar = () => { setDentro(p.cuenta.dentro); if (!p.cuenta.dentro) setPerfil(null); void leer(); };
  void p.vuelta.then(f => { if (vivo) setFallo(f); return leer(); });
  const otraPestana = (e: StorageEvent) => { if (e.key === null || e.key.endsWith(':sesion')) p.cuenta.mirar(); };
  window.addEventListener('storage', otraPestana);
  return () => { vivo = false; p.cuenta.alCambiar = () => {}; window.removeEventListener('storage', otraPestana); };
 }, [p]);

 const entrar = useCallback(() => {
  if (!p) return;
  const vuelta = new URL(location.href);
  vuelta.hash = '';
  void p.cuenta.irAGoogle(vuelta.href).then(u => location.assign(u));
 }, [p]);
 const salir = useCallback(() => p?.cuenta.salir(), [p]);
 const ponerApodo = useCallback(async (apodo: string) => {
  const id = p?.cuenta.id;
  if (!p || !id) return 'fallo' as const;
  const no = await p.perfiles.ponerApodo(id, apodo);
  if (!no) setPerfil(x => x && { ...x, apodo });
  return no;
 }, [p]);
 const ponerAspecto = useCallback(async (aspecto: string) => {
  const id = p?.cuenta.id;
  if (!p || !id || !(await p.perfiles.ponerAspecto(id, aspecto))) return false;
  setPerfil(x => x && { ...x, aspecto });
  return true;
 }, [p]);
 const ponerCrew = useCallback(async (crew: string) => {
  const id = p?.cuenta.id;
  if (!p || !id || !(await p.perfiles.ponerCrew(id, crew))) return false;
  setPerfil(x => x && { ...x, crew });
  return true;
 }, [p]);
 const tutorialHecho = useCallback(() => {
  const id = p?.cuenta.id;
  if (p && id) void p.perfiles.tutorialHecho(id).then(si => { if (si && p.cuenta.id === id) setPerfil(x => x && { ...x, tutorial: true }); });
 }, [p]);
 const traerCrew = useCallback((crew: string) => setPerfil(x => (!x || x.crew === crew ? x : { ...x, crew })), []);
 const crews = useCallback(async () => (p ? p.perfiles.crews() : {}), [p]);
 const marcador = useCallback(async () => (p ? p.perfiles.marcador() : []), [p]);
 const pieza = useCallback(() => { void p?.perfiles.pieza().then(r => { if (r) setPerfil(x => x && { ...x, ...r }); }); }, [p]);
 const perdida = useCallback((detenido: boolean) => { void p?.perfiles.perdida(detenido).then(() => setPerfil(x => x && { ...x, racha: 0 })); }, [p]);
 const token = useCallback(async () => { try { return await p?.cuenta.token() ?? null; } catch (e) { throw e instanceof Error ? e : new Error('sin red'); } }, [p]);

 const id = dentro ? p?.cuenta.id ?? null : null, bocetos = useMemo(() => (p && id ? new BocetosDeCuenta(deCuenta(p.base, id, () => p.cuenta.id)) : null), [p, id]);

 return { hay: !!p, lista, dentro, id, perfil, fallo, entrar, salir, ponerApodo, ponerAspecto, ponerCrew, tutorialHecho, traerCrew, crews, marcador, pieza, perdida, token, bocetos };
}
