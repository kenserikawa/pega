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
import { Idiomas } from './Idiomas.tsx';
import { useTextos } from './useTextos.ts';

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
 const jugar = useRef<HTMLButtonElement>(null), [aviso, setAviso] = useState<'eligeCrew' | 'eligeApodo' | null>(null), { tapa: T, cuenta: C } = useTextos();
 useEffect(() => { jugar.current?.focus({ preventScroll: true }); }, []);
 const perfil = cuenta?.dentro ? cuenta.perfil : null, conApodo = !!perfil?.apodo, crew = crewActiva(perfil?.crew), puede = conApodo && !!perfil!.crew;
 const apagado = calabozo ? { 'aria-disabled': true, 'aria-describedby': 'calle-libro-calabozo' } : {};
 const quiereOnline = () => (calabozo ? alJugar(true) : puede ? alJugar(true) : !cuenta?.dentro ? cuenta?.entrar() : alAbrir ? alAbrir('cuenta') : setAviso(conApodo ? 'eligeCrew' : 'eligeApodo'));
 return <div className={`calle-libro-tapa${alAbrir ? ' calle-libro-abrible' : ''}`} inert={oculta} onClick={e => { if (alAbrir && !(e.target as Element).closest('button,a')) alAbrir('cuaderno'); }}>
  <h1>Paint <i>&amp;</i> Run</h1>
  {(parado || noche) && <div className="calle-libro-fila">
   {parado && <p className="calle-libro-pausa">{T.enPausa}</p>}
   {noche && <button className="calle-boton calle-libro-noche" type="button" onClick={noche.al}>{noche.si ? T.deDia : T.deNoche}</button>}
  </div>}
  {!cuenta ? <button ref={jugar} className="calle-boton calle-libro-jugar" type="button" onClick={() => alJugar(null)} {...apagado}>{enCalle ? T.seguir : T.jugar}</button> : <>
   <button ref={online ? undefined : jugar} className={`calle-boton${online ? '' : ' calle-libro-jugar'}`} type="button" onClick={() => alJugar(false)}>{enCalle ? (online ? T.pasarALocal : T.seguirEnLocal) : T.jugarEnLocal}</button>
   <button ref={online ? jugar : undefined} className={`calle-boton${online ? ' calle-libro-jugar' : ''}`} type="button" onClick={quiereOnline} aria-describedby={puede && !basicos ? undefined : 'calle-menu-candado'} {...apagado}>
    {enCalle ? (online ? T.seguirOnline : T.pasarAOnline) : T.jugarOnline}{(!puede || basicos > 0) && <Candado />}
   </button>
   {(!puede || basicos > 0) && cuenta.lista && <p id="calle-menu-candado" className="calle-libro-nota" role="status">{aviso ? T[aviso] : puede ? T.faltanPasos(basicos) : conApodo ? T.faltaCrew : cuenta.dentro ? T.faltaApodo : T.faltaSesion}</p>}
  </>}
  {calabozo && <p id="calle-libro-calabozo" className="calle-libro-calabozo">{calabozo}</p>}
  {alAbrir && <button className="calle-boton" type="button" onClick={() => alAbrir('cuaderno')}>{T.cuaderno}</button>}
  {alAbrir && <button className="calle-boton" type="button" onClick={() => alAbrir('obra')}>{T.obra}</button>}
  {alRopa && <button className="calle-boton" type="button" onClick={() => alRopa(true)}>{T.ropa}</button>}
  {alTutorial && <button className="calle-boton" type="button" onClick={alTutorial}>{porVer ? `${T.tutorial} · ${porVer}` : T.tutorial}</button>}
  {alAbrir && <button className="calle-boton" type="button" onClick={() => alAbrir('cuenta')}>{T.ajustes}</button>}
  {alMapa && <button className="calle-boton" type="button" onClick={alMapa}>{T.alMapa}</button>}
  {alTerminar && <button className="calle-boton" type="button" onClick={alTerminar}>{T.terminar}</button>}
  {cuenta && (!cuenta.lista ? <p className="calle-libro-nota">{C.cargando}</p>
   : !cuenta.dentro ? <><button className="calle-libro-cuenta" type="button" onClick={cuenta.entrar}>{C.entrar}</button>{cuenta.fallo && <p className="calle-libro-nota" role="alert">{C.fallo}</p>}</>
   : !alAbrir ? <div className="calle-libro-pagina"><Cuenta cuenta={cuenta} porEnviar={porEnviar} alEntrar={() => { if (!calabozo) alJugar(true); }} /></div>
   : <button className="calle-libro-cuenta" type="button" aria-label={C.tuya} onClick={() => alAbrir('cuenta')}>{!perfil ? C.tuya : !conApodo ? T.tuApodo : <>{perfil.apodo} · {crew ? crew.siglas : T.tuCrew}</>}</button>)}
  <p className="calle-libro-pie"><span><a href="./privacy/">{T.privacidad}</a> · <a href="./service/">{T.condiciones}</a></span><Idiomas /></p>
 </div>;
}

const Interruptor = ({ nombre, si, fijo = false, nota, al }: { nombre: string; si: boolean; fijo?: boolean; nota?: string; al: (si: boolean) => void }) => <label className="calle-libro-interruptor">
 <input type="checkbox" role="switch" checked={si} disabled={fijo} onChange={e => al(e.target.checked)} /><span>{nombre}{nota && <small>{nota}</small>}</span>
</label>;

/** Las obras cerradas: las de antes y la de ahora, si ya tiene todas sus calles. */
export const obrasCerradas = (o: Pick<DatosObra, 'numero' | 'calles' | 'hechas'>): number => o.numero + (o.calles.length > 0 && o.hechas >= o.calles.length ? 1 : 0);

/** Abierto. Está entero desde el primer fotograma: la animación va por encima. */
export function Abierto(x: PropsLibro) {
 const { estado: { paso, pagina }, alPagina } = x, T = useTextos(), L = T.libro;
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
 return <div ref={raiz} className={`calle-paint calle-libro calle-libro-${paso}`} role="dialog" aria-modal="true" aria-label={L.titulo}
  style={{ '--abre': `${AJUSTES.libro.abre}ms`, '--pasa': `${AJUSTES.libro.pasa}ms` } as React.CSSProperties}>
  {/* Cerrándose, el libro no responde, pero sigue parando los toques: si no, un segundo clic bajaría a la calle de detrás. */}
  <div className="calle-libro-cuerpo" ref={cuerpo} inert={!vivo}>
   <div className="calle-paint-panel" ref={panel} tabIndex={-1}>
    <div className="calle-libro-cabeza">
     <div className="calle-libro-pestanas" role="tablist" aria-label={L.paginas}>{PAGINAS.map(p => <button key={p} type="button" role="tab" aria-selected={p === pagina} onClick={() => pasar(p)}>{L.pagina[p]}</button>)}</div>
     <button type="button" className="calle-boton" onClick={cerrar}>{T.cerrar}</button>
    </div>
    {pagina === 'obra' ? <div className="calle-libro-pagina"><ObraEnLibro {...x.obra} /></div>
     : <div className="calle-libro-pagina">
      <h2>{T.tapa.ajustes}</h2>
      <Interruptor nombre={L.sonido} si={x.sonido.si} al={x.sonido.al} />
      <Interruptor nombre={L.quieto} si={x.quieto.si || x.quieto.sistema} fijo={x.quieto.sistema} nota={x.quieto.sistema ? L.loPideElSistema : x.quieto.sinGuardar ? L.sinGuardar : undefined} al={x.quieto.al} />
      <div className="calle-libro-interruptor calle-libro-idioma"><span>{T.idioma}</span><Idiomas /></div>
      {/* La ropa no es del cuaderno: se cierra este y sale su panel, sobre la pausa. */}
      {x.alRopa && x.tapa && <button className="calle-boton" type="button" onClick={() => x.alRopa!(true)}>{T.tapa.ropa}</button>}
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
 const raiz = useRef<HTMLDivElement>(null), volver = useRef<HTMLButtonElement>(null), alCerrarse = useRef(x.alCerrar), { ropa: R, volver: atras } = useTextos();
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
 return <div ref={raiz} className="calle-ropa-panel" role="dialog" aria-modal="true" aria-label={R.titulo}>
  <div className="calle-ropa-caja">
   <div className="calle-ropa-cabeza"><h2>{R.titulo}</h2><button ref={volver} type="button" className="calle-boton" onClick={x.alCerrar}>{atras}</button></div>
   <div className="calle-ropa-cuerpo">
    {x.armario.retrato && <div className="calle-ropa-figura"><Retrato de={x.armario.retrato} puesto={x.armario.puesto} /><p className="calle-armario-nota">{R.gira}</p></div>}
    <div className="calle-ropa-lista">
     <p className="calle-armario-nota">{R.como}</p>
     <Armario {...x.armario} logros={logros({ piezas: x.obra.piezas, record: x.obra.record, cuenta: x.cuenta?.perfil?.record, obras: obrasCerradas(x.obra) })} />
    </div>
   </div>
  </div>
 </div>;
}

export function Libro(x: PropsLibro) {
 const { tapa, enCalle, estado } = x, cerrado = estado.paso === 'cerrado', ropa = !!x.ropa && tapa && cerrado && !!x.alRopa, marco = useRef<HTMLDivElement>(null), modal = tapa && enCalle, { tapa: T } = useTextos();
 // En la pausa el tabulador no sale de la tapa; sobre la maqueta, sí: se usa todo.
 useEffect(() => {
  if (!modal || !cerrado || ropa) return;
  const tecla = (e: KeyboardEvent) => { if (e.key === 'Tab') rodear(e, marco.current!); };
  document.addEventListener('keydown', tecla, true);
  return () => document.removeEventListener('keydown', tecla, true);
 }, [modal, cerrado, ropa]);
 return <>
  {tapa && <div ref={marco} className={`calle-libro-cerrado${enCalle ? ' calle-libro-en-calle' : ''}${cerrado && !ropa ? '' : ' calle-libro-oculto'}`} role={enCalle ? 'dialog' : 'region'} aria-modal={enCalle || undefined} aria-label={x.parado ? T.pausa : T.menu}>
   <Tapa enCalle={enCalle} parado={x.parado} cuenta={x.cuenta} online={x.online} porEnviar={x.porEnviar} oculta={estaAbierto(estado) || ropa} alJugar={x.alJugar} alAbrir={x.alAbrir} alRopa={x.alRopa} alTutorial={x.alTutorial} porVer={x.porVer} basicos={x.basicos} alMapa={x.alMapa} alTerminar={x.alTerminar} noche={x.noche} calabozo={x.calabozo} />
  </div>}
  {ropa && <Ropa armario={x.armario} obra={x.obra} cuenta={x.cuenta} alCerrar={() => x.alRopa!(false)} />}
  {!cerrado && (estado.pagina !== 'dibujar' ? <Abierto {...x} /> : estaAbierto(estado) && <Cuaderno {...x.cuaderno} alCerrar={x.alCerrar} />)}
 </>;
}
