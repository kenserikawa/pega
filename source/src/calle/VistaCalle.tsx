// Malasaña en 3D: carga la zona, monta la escena y pone la barra, el selector de tinta y los créditos.
import React, { useEffect, useRef, useState } from 'react';
import type { Cruce, Punto, Zona } from '../../datos/lib/tipos.ts';
import { caja } from '../../datos/lib/plano.ts';
import { Escena, type Modo } from './escena.ts';
import { type NombreTema, TEMAS, temaInicial } from './temas.ts';

type Estado = { tipo: 'cargando' } | { tipo: 'sinWebgl' } | { tipo: 'error'; mensaje: string } | { tipo: 'lista' };

const clave = () => `estrato.v2:${location.pathname.replace(/\/index\.html$/, '/').replace(/\/?$/, '/')}:tinta`;
function leerTinta(): string | null { try { return localStorage.getItem(clave()); } catch { return null; } }
function guardarTinta(t: NombreTema) { try { localStorage.setItem(clave(), t); } catch { /* sin almacenamiento: solo esta visita */ } }

function hayWebgl2(): boolean {
 const c = document.createElement('canvas');
 const gl = c.getContext('webgl2');
 gl?.getExtension('WEBGL_lose_context')?.loseContext();
 return !!gl;
}

function esZona(x: unknown): x is Zona {
 const z = x as Zona;
 return !!z && z.version === 1 && Array.isArray(z.edificios) && Array.isArray(z.pegables) && Array.isArray(z.cruces);
}

/** «Ayuntamiento de Madrid: Señalización…» → «Ayuntamiento de Madrid»; quita también los paréntesis finales. */
const nombreCorto = (n: string) => n.split(':')[0].replace(/\s*\(.*\)$/, '');

/** El cruce de la zona más cercano al centro (para «Bajar a la calle» sin cruce elegido). */
export function cruceCentral(zona: Zona): Cruce | null {
 const [[x0, z0], [x1, z1]] = caja(zona.limite, 0);
 const c: Punto = [(x0 + x1) / 2, (z0 + z1) / 2];
 let mejor: Cruce | null = null;
 for (const k of zona.cruces) if (!mejor || Math.hypot(k.p[0] - c[0], k.p[1] - c[1]) < Math.hypot(mejor.p[0] - c[0], mejor.p[1] - c[1])) mejor = k;
 return mejor;
}

export function VistaCalle({ cruce }: { cruce: number | null }) {
 const lienzo = useRef<HTMLCanvasElement>(null);
 const escena = useRef<Escena | null>(null);
 const [estado, setEstado] = useState<Estado>({ tipo: 'cargando' });
 const [zona, setZona] = useState<Zona | null>(null);
 const [intento, setIntento] = useState(0);
 const [tema, setTema] = useState<NombreTema>(() => temaInicial(location.search, leerTinta()));
 const [modo, setModo] = useState<Modo>('aire');
 const [aviso, setAviso] = useState<string | null>(null);

 useEffect(() => {
  if (!hayWebgl2()) { setEstado({ tipo: 'sinWebgl' }); return; }
  let vivo = true;
  setEstado({ tipo: 'cargando' });
  fetch(new URL('assets/zonas/malasana.json', document.baseURI))
   .then(r => { if (!r.ok) throw new Error(`El servidor respondió ${r.status}.`); return r.json(); })
   .then(j => { if (!esZona(j)) throw new Error('El fichero de la zona no es válido.'); if (vivo) setZona(j); })
   .catch(e => { if (vivo) setEstado({ tipo: 'error', mensaje: e instanceof TypeError ? 'Comprueba tu conexión e inténtalo de nuevo.' : e instanceof Error ? e.message : String(e) }); });
  return () => { vivo = false; };
 }, [intento]);

 useEffect(() => {
  if (!zona || !lienzo.current) return;
  let e: Escena | null = null;
  // Se monta tras pintar «Cargando…»: construir la ciudad lleva un momento.
  const t = setTimeout(() => {
   try {
    e = new Escena(lienzo.current!, zona, tema);
    e.alCambiarModo = setModo;
    escena.current = e;
    setEstado({ tipo: 'lista' });
   } catch (err) {
    setEstado({ tipo: 'error', mensaje: err instanceof Error ? err.message : String(err) });
   }
  }, 30);
  return () => { clearTimeout(t); e?.destruir(); escena.current = null; };
 }, [zona]);

 useEffect(() => {
  if (estado.tipo !== 'lista' || !zona || cruce === null) { setAviso(null); return; }
  if (!zona.cruces.some(c => c.id === cruce)) setAviso('Ese cruce todavía no está en 3D.');
  else setAviso(null);
 }, [cruce, estado.tipo, zona]);

 const elegirTema = (t: NombreTema) => { setTema(t); guardarTinta(t); escena.current?.ponerTema(t); };
 const bajar = () => {
  const e = escena.current;
  if (!e || !zona) return;
  const c = zona.cruces.find(k => k.id === cruce) ?? cruceCentral(zona);
  if (c) e.bajarA({ p: c.p, rumbo: 0 });
 };

 const tinta = TEMAS[tema].tinta;
 return <div className="calle" style={{ '--tinta': tinta } as React.CSSProperties}>
  <canvas ref={lienzo} className="calle-lienzo" aria-label="Malasaña en 3D" />
  <header className="calle-barra">
   <a className="calle-boton" href="#/">← Mapa</a>
   {estado.tipo === 'lista' && (modo === 'aire'
    ? <button className="calle-boton" type="button" onClick={bajar}>Bajar a la calle</button>
    : <button className="calle-boton" type="button" onClick={() => escena.current?.subir()}>Vista aérea</button>)}
   <div className="calle-tinta" role="group" aria-label="Tinta">
    <span>Tinta:</span>
    {(['azul', 'negro'] as const).map(t => <button key={t} type="button" aria-pressed={tema === t} onClick={() => elegirTema(t)}>{t}</button>)}
   </div>
  </header>
  {estado.tipo === 'cargando' && <p className="calle-mensaje" role="status">Cargando Malasaña…</p>}
  {estado.tipo === 'sinWebgl' && <p className="calle-mensaje" role="alert">Tu navegador no puede mostrar la calle en 3D (necesita WebGL2). <a href="#/">Volver al mapa</a></p>}
  {estado.tipo === 'error' && <div className="calle-mensaje" role="alert"><p>No se pudo cargar Malasaña. {estado.mensaje}</p><button className="calle-boton" type="button" onClick={() => setIntento(i => i + 1)}>Reintentar</button></div>}
  {aviso && <p className="calle-aviso" role="status">{aviso}</p>}
  {zona && <footer className="calle-creditos">Datos: {zona.fuentes.map((f, i) => <React.Fragment key={f.url}>{i ? ' · ' : ''}<a href={f.url} target="_blank" rel="noreferrer">{nombreCorto(f.nombre)}</a> ({f.licencia})</React.Fragment>)}</footer>}
 </div>;
}
