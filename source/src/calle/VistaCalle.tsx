// Malasaña en 3D: carga la zona, monta la escena y pone la barra, el selector de tinta y los créditos.
import React, { useEffect, useRef, useState } from 'react';
import type { Cruce, Zona } from '../../datos/lib/tipos.ts';
import { caja } from '../../datos/lib/plano.ts';
import { centroDeCaja, cruceMasCercano, vistaMovida, volverAUltima } from './aire.ts';
import { Controles } from './controles.ts';
import { Escena, type Modo } from './escena.ts';
import { type Mundo, bajadaALaCalle, poseCruce } from './mundo.ts';
import { esFalloDeWebgl } from './webgl.ts';
import { type NombreTema, TEMAS, temaInicial } from './temas.ts';

type Estado = { tipo: 'cargando' } | { tipo: 'sinWebgl' } | { tipo: 'error'; mensaje: string } | { tipo: 'lista' };

const clave = () => `estrato.v2:${location.pathname.replace(/\/index\.html$/, '/').replace(/\/?$/, '/')}:tinta`;
function leerTinta(): string | null { try { return localStorage.getItem(clave()); } catch { return null; } }
function guardarTinta(t: NombreTema) { try { localStorage.setItem(clave(), t); } catch { /* sin almacenamiento: solo esta visita */ } }

/** Sin crear un contexto de prueba (crear uno cuesta lo suyo): si el navegador tiene WebGL 2 pero no lo da, lo avisa la escena. */
function hayWebgl2(): boolean {
 return typeof WebGL2RenderingContext === 'function';
}


/** «Ayuntamiento de Madrid: Señalización…» → «Ayuntamiento de Madrid»; quita también los paréntesis finales. */
const nombreCorto = (n: string) => n.split(':')[0].replace(/\s*\(.*\)$/, '');

const MEDIR = new URLSearchParams(location.search).get('medir') === '1';
const PISTA = {
 calle: matchMedia('(pointer: coarse)').matches ? 'Arrastra para mirar · toca el suelo para andar' : 'Arrastra para mirar · WASD o flechas para andar',
 aire: 'Arrastra para girar · toca una calle para bajar',
};

/** La pose para ver un cruce con sus semáforos dentro del encuadre de esta pantalla (con un 10 % de margen). */
function poseDeCruce(e: Escena, mundo: Mundo, zona: Zona, c: Cruce) {
 const focos = zona.pegables.flatMap(x => (x.tipo === 'semaforo' && x.cruce === c.id ? [x.p] : []));
 return poseCruce(mundo, c.p, focos, e.semiAnchoVista() * 0.9);
}

/** El cruce de la zona más cercano al centro (para «Bajar a la calle» sin cruce elegido). */
export function cruceCentral(zona: Zona): Cruce | null {
 return cruceMasCercano(zona.cruces, centroDeCaja(caja(zona.limite, 0)));
}

/** `cargar` da la zona ya validada y expandida: la descarga empieza en App al entrar en #/3d (precarga.ts). */
export function VistaCalle({ cruce, cargar }: { cruce: number | null; cargar: () => Promise<Zona> }) {
 const lienzo = useRef<HTMLCanvasElement>(null);
 const escena = useRef<Escena | null>(null);
 const [estado, setEstado] = useState<Estado>({ tipo: 'cargando' });
 const [zona, setZona] = useState<Zona | null>(null);
 const [intento, setIntento] = useState(0);
 const [tema, setTema] = useState<NombreTema>(() => temaInicial(location.search, leerTinta()));
 // La tinta elegida ahora: se puede cambiar mientras se monta la ciudad, antes de que exista `escena.current`.
 const temaActual = useRef(tema);
 temaActual.current = tema;
 const [modo, setModo] = useState<Modo>('aire');
 const [aviso, setAviso] = useState<string | null>(null);
 const [pista, setPista] = useState<Record<Modo, boolean>>({ aire: true, calle: true });
 const [medida, setMedida] = useState<string | null>(null);
 const [nota, setNota] = useState<string | null>(null);
 useEffect(() => { if (!nota) return; const t = setTimeout(() => setNota(null), 3000); return () => clearTimeout(t); }, [nota]);

 useEffect(() => {
  if (!hayWebgl2()) { setEstado({ tipo: 'sinWebgl' }); return; }
  let vivo = true;
  setEstado({ tipo: 'cargando' });
  cargar()
   .then(z => { if (vivo) setZona(z); })
   .catch(e => { if (vivo) setEstado({ tipo: 'error', mensaje: e instanceof TypeError ? 'Comprueba tu conexión e inténtalo de nuevo.' : e instanceof Error ? e.message : String(e) }); });
  return () => { vivo = false; };
 }, [intento, cargar]);

 useEffect(() => {
  if (!zona || !lienzo.current) return;
  let e: Escena | null = null, c: Controles | null = null, vivo = true;
  const fallo = (err: unknown) => {
   if (!vivo) return;
   if (esFalloDeWebgl(err)) setEstado({ tipo: 'sinWebgl' });
   else setEstado({ tipo: 'error', mensaje: err instanceof Error ? err.message : String(err) });
  };
  // Se monta tras pintar «Cargando…», en tareas cortas: la pantalla no se congela mientras se construye la ciudad.
  const t = setTimeout(() => {
   const temaDeMontaje = temaActual.current;
   try {
    e = new Escena(lienzo.current!, zona, temaDeMontaje);
   } catch (err) { fallo(err); return; }
   e.alCambiarModo = setModo;
   if (MEDIR) e.alDibujar = medidor(setMedida);
   e.montar().then(() => {
    if (!vivo || !e) return;
    if (temaActual.current !== temaDeMontaje) e.ponerTema(temaActual.current);
    c = new Controles(e, lienzo.current!);
    c.alInteractuar = () => setPista(x => ({ ...x, [e!.modo]: false }));
    c.alAvisar = setNota;
    escena.current = e;
    setEstado({ tipo: 'lista' });
   }, fallo);
  }, 30);
  return () => { vivo = false; clearTimeout(t); c?.destruir(); e?.destruir(); escena.current = null; };
  // `intento`: la zona llega ya guardada (la misma), así que «Reintentar» tras un fallo de la escena la vuelve a montar.
 }, [zona, intento]);

 useEffect(() => {
  if (estado.tipo !== 'lista' || !zona || cruce === null) { setAviso(null); return; }
  const c = zona.cruces.find(k => k.id === cruce);
  if (!c) { setAviso('Ese cruce todavía no está en 3D.'); return; }
  setAviso(null);
  // Con #/3d/<id> la escena empieza en el aire y baja sola al cruce.
  if (escena.current) escena.current.bajarA(poseDeCruce(escena.current, escena.current.mundo(), zona, c));
 }, [cruce, estado.tipo, zona]);

 const elegirTema = (t: NombreTema) => { setTema(t); guardarTinta(t); escena.current?.ponerTema(t); };
 const bajar = () => {
  const e = escena.current;
  if (!e || !zona) return;
  // Con la vista acercada a otra parte del barrio, a la acera más cercana a lo que se mira, mirando a lo largo de la calle (sin acera a mano, al cruce
  // más cercano); pero si donde estabas está igual o más cerca, allí (tras subir sin tocar la vista, lo mirado es donde estabas).
  // Con la vista centrada, vuelve a donde estabas; si nunca bajaste, al cruce de la dirección o al más céntrico.
  if (vistaMovida(e.aireActual, e.cajaZona)) {
   const centro = e.aireActual.centro;
   const acera = bajadaALaCalle(e.mundo(), centro, e.rumboCamara());
   const k = acera ? null : cruceMasCercano(zona.cruces, centro);
   if (e.ultimaCalle && volverAUltima(centro, e.ultimaCalle.p, acera?.p ?? k?.p ?? null)) { e.bajarA(e.ultimaCalle); return; }
   if (acera) { e.bajarA(acera); return; }
   if (k) { e.bajarA(poseDeCruce(e, e.mundo(), zona, k)); return; }
  }
  if (e.ultimaCalle) { e.bajarA(e.ultimaCalle); return; }
  const c = zona.cruces.find(k => k.id === cruce) ?? cruceCentral(zona);
  if (c) e.bajarA(poseDeCruce(e, e.mundo(), zona, c));
 };

 const tinta = TEMAS[tema].tinta;
 return <div className="calle" style={{ '--tinta': tinta } as React.CSSProperties}>
  <canvas ref={lienzo} className="calle-lienzo" aria-label="Malasaña en 3D" />
  <header className="calle-barra">
   {estado.tipo === 'lista' && (modo === 'aire'
    ? <button className="calle-boton" type="button" onClick={bajar}>Bajar a la calle</button>
    : <button className="calle-boton" type="button" onClick={() => escena.current?.subir()}>Vista aérea</button>)}
   {medida && <span className="calle-medida">{medida}</span>}
   <div className="calle-tinta" role="group" aria-label="Tinta">
    <span>Tinta:</span>
    {(['azul', 'negro'] as const).map(t => <button key={t} type="button" aria-pressed={tema === t} onClick={() => elegirTema(t)}>{t}</button>)}
   </div>
  </header>
  {estado.tipo === 'cargando' && <p className="calle-mensaje" role="status">Cargando Malasaña…</p>}
  {estado.tipo === 'sinWebgl' && <p className="calle-mensaje" role="alert">Tu navegador no puede mostrar la calle en 3D (necesita WebGL2).</p>}
  {estado.tipo === 'error' && <div className="calle-mensaje" role="alert"><p>No se pudo cargar Malasaña. {estado.mensaje}</p><button className="calle-boton" type="button" onClick={() => setIntento(i => i + 1)}>Reintentar</button></div>}
  {aviso && <p className="calle-aviso" role="status">{aviso}</p>}
  {nota && !aviso && <p className="calle-aviso" role="status">{nota}</p>}
  {estado.tipo === 'lista' && pista[modo] && <p className="calle-pista">{PISTA[modo]}</p>}
  {zona && <footer className="calle-creditos">Datos: {zona.fuentes.map((f, i) => <React.Fragment key={f.url}>{i ? ' · ' : ''}<a href={f.url} target="_blank" rel="noreferrer">{nombreCorto(f.nombre)}</a> ({f.licencia})</React.Fragment>)}</footer>}
 </div>;
}

/** Con ?medir=1: fotogramas por segundo mientras hay movimiento y dibujos del último fotograma. */
function medidor(poner: (s: string) => void) {
 const tiempos: number[] = [];
 let ultimoAviso = 0;
 return (_ms: number, dibujos: number) => {
  const ahora = performance.now();
  if (tiempos.length && ahora - tiempos[tiempos.length - 1] > 250) tiempos.length = 0; // quieto: no cuenta
  tiempos.push(ahora);
  if (tiempos.length > 30) tiempos.shift();
  if (ahora - ultimoAviso < 250) return;
  ultimoAviso = ahora;
  const fps = tiempos.length > 1 ? Math.round(((tiempos.length - 1) * 1000) / (ahora - tiempos[0])) : null;
  poner(`${fps === null ? '—' : fps} fps · ${dibujos} dibujos`);
 };
}
