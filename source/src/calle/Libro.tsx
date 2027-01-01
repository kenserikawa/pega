// El menú (sobre la maqueta) y la pausa (en la calle) son la tapa del cuaderno. Solo se abre jugando: el de dibujar es de la escena (Cuaderno.tsx); aquí, además, el panel de la obra y los ajustes.
// Lo que se decide está en libro.ts. Aquí, lo que se ve: el frente es `Tapa` y las reglas `.calle-libro*` de style.css, y se puede vestir sin tocar nada más.
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { crewActiva } from '../comun/crews.ts';
import type { MiCuenta } from '../cuenta/useCuenta.ts';
import { AJUSTES } from './ajustes.ts';
import { Armario, type PropsArmario, Retrato } from './Armario.tsx';
import { Cuaderno, type PropsCuaderno, rodear } from './Cuaderno.tsx';
import { estaAbierto, type EstadoLibro, type Motivo, type Pagina, PAGINAS } from './libro.ts';
import { Candado, Cuenta } from './Menu.tsx';
import { sinMovimiento } from './movimiento.ts';
import { type DatosObra, ObraEnLibro } from './Obra.tsx';
import { logros } from './skins.ts';

const NOMBRE: Record<Pagina, string> = { dibujar: 'Dibujar', obra: 'Obra', ajustes: 'Ajustes' };

export type PropsLibro = {
 /** El cuaderno cerrado está puesto. */
 tapa: boolean; estado: EstadoLibro; enCalle: boolean; /** Con el juego parado; en la calle compartida, no. */ parado: boolean;
 /** null si esta web no tiene cuentas: entonces hay un solo «Jugar». */ cuenta: MiCuenta | null; online: boolean; /** Lo pintado online que aún no ha salido. */ porEnviar: number;
 /** `online`: null, como se estaba. */ alJugar: (online: boolean | null) => void; /** Abrir el cuaderno; sin él (en el menú inicial), no se puede, y la cuenta va en la propia tapa. */ alAbrir?: (motivo: Motivo) => void; alPagina: (p: Pagina) => void;
 /** Abrir o cerrar la ropa: un panel aparte, que no es el cuaderno (que solo se abre jugando). Sin él, no sale el botón. */ alRopa?: (si: boolean) => void;
 /** Hacer de noche o de día; sin él (sobre la maqueta, que es siempre de día), no sale el botón. */ noche?: { si: boolean; al: () => void };
 /** Abrir el tutorial; sin él, no sale. `porVer`: los pasos que faltan, para decirlo en el botón. */ alTutorial?: () => void; porVer?: number; /** Los pasos obligatorios que le faltan a esta cuenta para jugar online. */ basicos?: number;
 /** La ropa está a la vista, en lugar de la tapa. */ ropa?: boolean;
 /** Con la hoja de dibujo que se estaba viendo, si se ha visto alguna. */ alCerrar: (hoja: number | null) => void; /** Volver al mapa; sin él, no sale el botón. */ alMapa?: () => void; /** Acabar la partida y ver el expediente; sin él, no sale. */ alTerminar?: () => void;
 /** La nota de que hoy no se puede jugar online: sus botones salen apagados, pero avisan igual a `alJugar`. En local se juega igual; sin cuentas, el único botón también se apaga. */ calabozo?: string | null;
 cuaderno: Omit<PropsCuaderno, 'alCerrar'>; obra: DatosObra;
 /** Lo que lleva puesto el muñeco y cómo cambiarlo; lo hecho sale de `obra` y del récord de la cuenta. */ armario: Omit<PropsArmario, 'logros'>;
 sonido: { si: boolean; al: () => void }; /** `sistema`: lo pide el sistema, y desde aquí no se quita. `sinGuardar`: no se ha podido guardar. */ quieto: { si: boolean; sistema: boolean; sinGuardar?: boolean; al: (si: boolean) => void };
};

/** El frente. En la pausa, tocarlo fuera de un botón abre el cuaderno; en el menú inicial, no. */
export function Tapa({ enCalle, parado, cuenta, online, porEnviar, oculta = false, alJugar, alAbrir, alRopa, alTutorial, porVer = 0, basicos = 0, alMapa, alTerminar, noche, calabozo = null }: Pick<PropsLibro, 'noche' | 'alRopa' | 'alTutorial' | 'porVer' | 'basicos' | 'alTerminar' | 'calabozo' | 'enCalle' | 'parado' | 'cuenta' | 'online' | 'porEnviar' | 'alJugar' | 'alAbrir' | 'alMapa'> & { oculta?: boolean }) {
 const jugar = useRef<HTMLButtonElement>(null), [aviso, setAviso] = useState<string | null>(null);
 useEffect(() => { jugar.current?.focus({ preventScroll: true }); }, []);
 const perfil = cuenta?.dentro ? cuenta.perfil : null, conApodo = !!perfil?.apodo, crew = crewActiva(perfil?.crew), puede = conApodo && !!perfil!.crew;
 const apagado = calabozo ? { 'aria-disabled': true, 'aria-describedby': 'calle-libro-calabozo' } : {};
 const quiereOnline = () => (calabozo ? alJugar(true) : puede ? alJugar(true) : !cuenta?.dentro ? cuenta?.entrar() : alAbrir ? alAbrir('cuenta') : setAviso(conApodo ? 'Elige tu crew para entrar.' : 'Elige un apodo para entrar.'));
 return <div className={`calle-libro-tapa${alAbrir ? ' calle-libro-abrible' : ''}`} inert={oculta} onClick={e => { if (alAbrir && !(e.target as Element).closest('button,a')) alAbrir('cuaderno'); }}>
  <h1>Paint <i>&amp;</i> Run</h1>
  {(parado || noche) && <div className="calle-libro-fila">
   {parado && <p className="calle-libro-pausa">En pausa</p>}
   {noche && <button className="calle-boton calle-libro-noche" type="button" onClick={noche.al}>{noche.si ? 'Hacer de día' : 'Hacer de noche'}</button>}
  </div>}
  {!cuenta ? <button ref={jugar} className="calle-boton calle-libro-jugar" type="button" onClick={() => alJugar(null)} {...apagado}>{enCalle ? 'Seguir' : 'Jugar'}</button> : <>
   <button ref={online ? undefined : jugar} className={`calle-boton${online ? '' : ' calle-libro-jugar'}`} type="button" onClick={() => alJugar(false)}>{enCalle ? (online ? 'Pasar a local' : 'Seguir en local') : 'Jugar en local'}</button>
   <button ref={online ? jugar : undefined} className={`calle-boton${online ? ' calle-libro-jugar' : ''}`} type="button" onClick={quiereOnline} aria-describedby={puede && !basicos ? undefined : 'calle-menu-candado'} {...apagado}>
    {enCalle ? (online ? 'Seguir online' : 'Pasar a online') : 'Jugar online'}{(!puede || basicos > 0) && <Candado />}
   </button>
   {(!puede || basicos > 0) && cuenta.lista && <p id="calle-menu-candado" className="calle-libro-nota" role="status">{aviso ?? (puede ? `Antes de jugar online, el tutorial: te falta${basicos === 1 ? '' : 'n'} ${basicos} paso${basicos === 1 ? '' : 's'}.` : conApodo ? 'Te falta elegir crew para jugar online.' : cuenta.dentro ? 'Te falta el apodo para jugar online.' : 'Inicia sesión para jugar online.')}</p>}
  </>}
  {calabozo && <p id="calle-libro-calabozo" className="calle-libro-calabozo">{calabozo}</p>}
  {alAbrir && <button className="calle-boton" type="button" onClick={() => alAbrir('cuaderno')}>Cuaderno</button>}
  {alAbrir && <button className="calle-boton" type="button" onClick={() => alAbrir('obra')}>Obra</button>}
  {alRopa && <button className="calle-boton" type="button" onClick={() => alRopa(true)}>Ropa</button>}
  {alTutorial && <button className="calle-boton" type="button" onClick={alTutorial}>{porVer ? `Tutorial · ${porVer}` : 'Tutorial'}</button>}
  {alAbrir && <button className="calle-boton" type="button" onClick={() => alAbrir('cuenta')}>Ajustes</button>}
  {alMapa && <button className="calle-boton" type="button" onClick={alMapa}>Volver al mapa</button>}
  {alTerminar && <button className="calle-boton" type="button" onClick={alTerminar}>Terminar la partida</button>}
  {cuenta && (!cuenta.lista ? <p className="calle-libro-nota">Cargando tu cuenta…</p>
   : !cuenta.dentro ? <><button className="calle-libro-cuenta" type="button" onClick={cuenta.entrar}>Iniciar sesión con Google</button>{cuenta.fallo && <p className="calle-libro-nota" role="alert">No se ha podido iniciar sesión. Prueba otra vez.</p>}</>
   : !alAbrir ? <div className="calle-libro-pagina"><Cuenta cuenta={cuenta} porEnviar={porEnviar} alEntrar={() => { if (!calabozo) alJugar(true); }} /></div>
   : <button className="calle-libro-cuenta" type="button" aria-label="Tu cuenta" onClick={() => alAbrir('cuenta')}>{!perfil ? 'Tu cuenta' : !conApodo ? 'Elige tu apodo' : <>{perfil.apodo} · {crew ? crew.siglas : 'elige tu crew'}</>}</button>)}
  <p className="calle-libro-pie"><a href="./privacy/">Privacidad</a> · <a href="./service/">Condiciones del servicio</a></p>
 </div>;
}

const Interruptor = ({ nombre, si, fijo = false, nota, al }: { nombre: string; si: boolean; fijo?: boolean; nota?: string; al: (si: boolean) => void }) => <label className="calle-libro-interruptor">
 <input type="checkbox" role="switch" checked={si} disabled={fijo} onChange={e => al(e.target.checked)} /><span>{nombre}{nota && <small>{nota}</small>}</span>
</label>;

/** Las obras cerradas: las de antes y la de ahora, si ya tiene todas sus calles. */
export const obrasCerradas = (o: Pick<DatosObra, 'numero' | 'calles' | 'hechas'>): number => o.numero + (o.calles.length > 0 && o.hechas >= o.calles.length ? 1 : 0);

/** Abierto. Está entero desde el primer fotograma: la animación va por encima. */
export function Abierto(x: PropsLibro) {
 const { estado: { paso, pagina }, alPagina } = x;
 const raiz = useRef<HTMLDivElement>(null), cuerpo = useRef<HTMLDivElement>(null), panel = useRef<HTMLDivElement>(null);
 const [vuelta, setVuelta] = useState<{ n: number; atras: boolean } | null>(null);
 const cerrar = () => x.alCerrar(null);
 const alCerrarse = useRef(cerrar);
 alCerrarse.current = cerrar;
 const pasar = (p: Pagina) => {
  if (p === pagina) return;
  if (!sinMovimiento()) setVuelta(v => ({ n: (v?.n ?? 0) + 1, atras: PAGINAS.indexOf(p) < PAGINAS.indexOf(pagina) }));
  alPagina(p);
 };
 useEffect(() => { if (!vuelta) return; const t = setTimeout(() => setVuelta(null), AJUSTES.libro.pasa); return () => clearTimeout(t); }, [vuelta]);
 // De dónde sale y adónde vuelve: el sitio de la tapa; sin ella, abajo a la derecha.
 useLayoutEffect(() => {
  if (paso !== 'abriendose' && paso !== 'cerrandose') return;
  const c = cuerpo.current!, t = document.querySelector('.calle-libro-tapa')?.getBoundingClientRect(), ancho = c.offsetWidth, alto = c.offsetHeight;
  const de = t ?? { left: innerWidth - ancho * 0.4 - 24, top: innerHeight - alto * 0.4 - 24, width: ancho * 0.4, height: alto * 0.4 };
  for (const [k, v] of [['--x', `${de.left - c.offsetLeft}px`], ['--y', `${de.top - c.offsetTop}px`], ['--sx', `${de.width / ancho}`], ['--sy', `${de.height / alto}`]]) c.style.setProperty(k, v);
 }, [paso]);
 const vivo = estaAbierto(x.estado);
 useEffect(() => {
  if (!vivo) return;
  panel.current?.focus({ preventScroll: true });
  const tecla = (e: KeyboardEvent) => {
   if (e.key !== 'Escape' && e.key !== 'Tab') return;
   e.stopPropagation();
   if (e.key === 'Escape') { e.preventDefault(); if (!e.repeat) alCerrarse.current(); } else rodear(e, raiz.current!);
  };
  document.addEventListener('keydown', tecla, true);
  return () => document.removeEventListener('keydown', tecla, true);
 }, [vivo]);
 return <div ref={raiz} className={`calle-paint calle-libro calle-libro-${paso}`} role="dialog" aria-modal="true" aria-label="La obra y los ajustes"
  style={{ '--abre': `${AJUSTES.libro.abre}ms`, '--pasa': `${AJUSTES.libro.pasa}ms` } as React.CSSProperties}>
  {/* Cerrándose, el libro no responde, pero sigue parando los toques: si no, un segundo clic bajaría a la calle de detrás. */}
  <div className="calle-libro-cuerpo" ref={cuerpo} inert={!vivo}>
   <div className="calle-paint-panel" ref={panel} tabIndex={-1}>
    <div className="calle-libro-cabeza">
     <div className="calle-libro-pestanas" role="tablist" aria-label="Páginas">{PAGINAS.map(p => <button key={p} type="button" role="tab" aria-selected={p === pagina} onClick={() => pasar(p)}>{NOMBRE[p]}</button>)}</div>
     <button type="button" className="calle-boton" onClick={cerrar}>Cerrar</button>
    </div>
    {pagina === 'obra' ? <div className="calle-libro-pagina"><ObraEnLibro {...x.obra} /></div>
     : <div className="calle-libro-pagina">
      <h2>Ajustes</h2>
      <Interruptor nombre="Sonido" si={x.sonido.si} al={x.sonido.al} />
      <Interruptor nombre="Reducir movimiento" si={x.quieto.si || x.quieto.sistema} fijo={x.quieto.sistema} nota={x.quieto.sistema ? 'Lo pide tu sistema.' : x.quieto.sinGuardar ? 'No se puede guardar en este navegador: vale hasta recargar.' : undefined} al={x.quieto.al} />
      {/* La ropa no es del cuaderno: se cierra este y sale su panel, sobre la pausa. */}
      {x.alRopa && x.tapa && <button className="calle-boton" type="button" onClick={() => x.alRopa!(true)}>Ropa</button>}
      {x.cuenta && <Cuenta cuenta={x.cuenta} porEnviar={x.porEnviar} alEntrar={() => x.alJugar(true)} />}
     </div>}
   </div>
   {vuelta && <div key={vuelta.n} className={`calle-libro-vuelta${vuelta.atras ? ' calle-libro-atras' : ''}`} aria-hidden="true" />}
   {(paso === 'abriendose' || paso === 'cerrandose') && <div className="calle-libro-cubierta" aria-hidden="true"><b>Paint <i>&amp;</i> Run</b></div>}
  </div>
 </div>;
}

/** La ropa: un panel propio, en lugar de la tapa del menú o de la pausa. No es el cuaderno ni se abre como él. */
export function Ropa(x: Pick<PropsLibro, 'armario' | 'obra' | 'cuenta'> & { alCerrar: () => void }) {
 const raiz = useRef<HTMLDivElement>(null), volver = useRef<HTMLButtonElement>(null), alCerrarse = useRef(x.alCerrar);
 alCerrarse.current = x.alCerrar;
 useEffect(() => {
  volver.current?.focus({ preventScroll: true });
  const tecla = (e: KeyboardEvent) => {
   if (e.key !== 'Escape' && e.key !== 'Tab') return;
   e.stopPropagation();
   if (e.key === 'Escape') { e.preventDefault(); if (!e.repeat) alCerrarse.current(); } else rodear(e, raiz.current!);
  };
  document.addEventListener('keydown', tecla, true);
  return () => document.removeEventListener('keydown', tecla, true);
 }, []);
 return <div ref={raiz} className="calle-ropa-panel" role="dialog" aria-modal="true" aria-label="Ropa">
  <div className="calle-ropa-caja">
   <div className="calle-ropa-cabeza"><h2>Ropa</h2><button ref={volver} type="button" className="calle-boton" onClick={x.alCerrar}>Volver</button></div>
   <div className="calle-ropa-cuerpo">
    {x.armario.retrato && <div className="calle-ropa-figura"><Retrato de={x.armario.retrato} puesto={x.armario.puesto} /><p className="calle-armario-nota">Arrastra para girar</p></div>}
    <div className="calle-ropa-lista">
     <p className="calle-armario-nota">Toca algo para ponértelo y otra vez para quitártelo. Las skins se ganan jugando y no cambian cómo se juega.</p>
     <Armario {...x.armario} logros={logros({ piezas: x.obra.piezas, record: x.obra.record, cuenta: x.cuenta?.perfil?.record, obras: obrasCerradas(x.obra) })} />
    </div>
   </div>
  </div>
 </div>;
}

export function Libro(x: PropsLibro) {
 const { tapa, enCalle, estado } = x, cerrado = estado.paso === 'cerrado', ropa = !!x.ropa && tapa && cerrado && !!x.alRopa, marco = useRef<HTMLDivElement>(null), modal = tapa && enCalle;
 // En la pausa el tabulador no sale de la tapa; sobre la maqueta, sí: se usa todo.
 useEffect(() => {
  if (!modal || !cerrado || ropa) return;
  const tecla = (e: KeyboardEvent) => { if (e.key === 'Tab') rodear(e, marco.current!); };
  document.addEventListener('keydown', tecla, true);
  return () => document.removeEventListener('keydown', tecla, true);
 }, [modal, cerrado, ropa]);
 return <>
  {tapa && <div ref={marco} className={`calle-libro-cerrado${enCalle ? ' calle-libro-en-calle' : ''}${cerrado && !ropa ? '' : ' calle-libro-oculto'}`} role={enCalle ? 'dialog' : 'region'} aria-modal={enCalle || undefined} aria-label={x.parado ? 'Pausa' : 'Menú'}>
   <Tapa enCalle={enCalle} parado={x.parado} cuenta={x.cuenta} online={x.online} porEnviar={x.porEnviar} oculta={estaAbierto(estado) || ropa} alJugar={x.alJugar} alAbrir={x.alAbrir} alRopa={x.alRopa} alTutorial={x.alTutorial} porVer={x.porVer} basicos={x.basicos} alMapa={x.alMapa} alTerminar={x.alTerminar} noche={x.noche} calabozo={x.calabozo} />
  </div>}
  {ropa && <Ropa armario={x.armario} obra={x.obra} cuenta={x.cuenta} alCerrar={() => x.alRopa!(false)} />}
  {!cerrado && (estado.pagina !== 'dibujar' ? <Abierto {...x} /> : estaAbierto(estado) && <Cuaderno {...x.cuaderno} alCerrar={x.alCerrar} />)}
 </>;
}
