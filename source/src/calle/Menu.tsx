// El menú: sale sobre la maqueta en cuanto el barrio está listo y, en la calle, es la pausa. Sin animación. Con cuentas, aquí se elige
// entre jugar en local y online, se inicia sesión y se ven el marcador y lo que lleva puesto el muñeco.
import React, { useEffect, useRef, useState } from 'react';
import { ATUENDO, escribirAspecto, leerAspecto, PARTES, SIN_ASPECTO } from '../comun/aspecto.ts';
import { crewActiva } from '../comun/crews.ts';
import type { Puesto } from '../cuenta/perfil.ts';
import type { MiCuenta } from '../cuenta/useCuenta.ts';
import { ElegirCrew } from './ElegirCrew.tsx';

const Candado = () => <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="5" y="11" width="14" height="9" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>;
const NO_APODO = { forma: 'De 3 a 16 letras, números o _', cogido: 'Ese apodo ya lo tiene alguien', fallo: 'No se ha podido guardar. Prueba otra vez.' };
const PARTE = { gorro: 'En la cabeza', mochila: 'En la mochila', extra: 'Y además' };

function Apodo({ cuenta }: { cuenta: MiCuenta }) {
 const [texto, setTexto] = useState(''), [no, setNo] = useState<string | null>(null), [guardando, setGuardando] = useState(false);
 const guardar = async (e: React.FormEvent) => {
  e.preventDefault();
  setGuardando(true);
  const r = await cuenta.ponerApodo(texto.trim());
  setGuardando(false);
  setNo(r && NO_APODO[r]);
 };
 return <form className="calle-menu-apodo" onSubmit={guardar}>
  <label htmlFor="calle-apodo">Elige tu apodo: es lo único tuyo que verán los demás.</label>
  <div>
   <input id="calle-apodo" value={texto} onChange={e => { setTexto(e.target.value); setNo(null); }} maxLength={16} autoComplete="off" autoCapitalize="off" spellCheck={false} placeholder="apodo" aria-describedby={no ? 'calle-apodo-no' : undefined} />
   <button className="calle-boton" type="submit" disabled={guardando || texto.trim().length < 3}>Guardar</button>
  </div>
  {no && <p id="calle-apodo-no" role="alert">{no}</p>}
 </form>;
}

function Marcador({ cuenta }: { cuenta: MiCuenta }) {
 const [filas, setFilas] = useState<Puesto[] | null>(null);
 useEffect(() => { let vivo = true; void cuenta.marcador().then(f => { if (vivo) setFilas(f); }); return () => { vivo = false; }; }, [cuenta.marcador]);
 if (!filas) return <p className="calle-menu-nota">Cargando…</p>;
 if (!filas.length) return <p className="calle-menu-nota">Todavía no hay rachas. Pinta online sin que te pillen y estrena el marcador.</p>;
 return <ol className="calle-menu-marcador">
  {filas.map(f => <li key={f.apodo} className={f.yo ? 'calle-yo' : undefined} aria-current={f.yo ? 'true' : undefined}><b>{f.puesto}</b><span>{f.apodo}</span><i>{f.record}</i></li>)}
 </ol>;
}

function Aspecto({ cuenta }: { cuenta: MiCuenta }) {
 const pago = cuenta.perfil?.pago ?? false, puesto = leerAspecto(cuenta.perfil?.aspecto ?? '') ?? SIN_ASPECTO;
 const [no, setNo] = useState(false);
 const cambiar = async (parte: keyof typeof ATUENDO, n: number) => setNo(!(await cuenta.ponerAspecto(escribirAspecto({ ...puesto, [parte]: n }))));
 return <div className="calle-menu-aspecto">
  {!pago && <p className="calle-menu-nota"><Candado /> Gorros, cosas para la mochila y alguna tontería. No cambian cómo se juega. De pago: pronto.</p>}
  {PARTES.map(parte => <label key={parte}>{PARTE[parte]}
   <select value={puesto[parte]} disabled={!pago} onChange={e => void cambiar(parte, Number(e.target.value))}>
    {ATUENDO[parte].map((nombre, i) => <option key={nombre} value={i}>{nombre}</option>)}
   </select>
  </label>)}
  {no && <p role="alert">No se ha podido guardar. Prueba otra vez.</p>}
 </div>;
}

export { ElegirCrew };

/** Lo de la cuenta, debajo de los botones de jugar. `alEntrar`: ya tiene todo lo que hace falta para jugar online. */
function Cuenta({ cuenta, porEnviar, alEntrar }: { cuenta: MiCuenta; porEnviar: number; alEntrar: () => void }) {
 const [panel, setPanel] = useState<'marcador' | 'aspecto' | 'crew' | null>(null);
 if (!cuenta.lista) return <p className="calle-menu-nota">Cargando tu cuenta…</p>;
 if (!cuenta.dentro) return <>
  <button className="calle-boton" type="button" onClick={cuenta.entrar}>Iniciar sesión con Google</button>
  {cuenta.fallo && <p className="calle-menu-nota" role="alert">No se ha podido iniciar sesión. Prueba otra vez.</p>}
 </>;
 if (!cuenta.perfil) return <p className="calle-menu-nota" role="alert">No se ha podido leer tu cuenta. <button type="button" className="calle-menu-enlace" onClick={cuenta.salir}>Cerrar sesión</button></p>;
 if (!cuenta.perfil.apodo) return <Apodo cuenta={cuenta} />;
 const crew = crewActiva(cuenta.perfil.crew);
 const abrir = (cual: 'marcador' | 'aspecto' | 'crew') => setPanel(p => (p === cual ? null : cual));
 return <section className="calle-menu-cuenta" aria-label="Tu cuenta">
  <p><b>{cuenta.perfil.apodo}</b>{cuenta.perfil.record > 0 && <> · récord online {cuenta.perfil.record}</>} <button type="button" className="calle-menu-enlace" onClick={cuenta.salir}>Cerrar sesión</button></p>
  {crew ? <button className="calle-boton" type="button" aria-expanded={panel === 'crew'} onClick={() => abrir('crew')}>Tu crew<span className="calle-crew-chapa" style={{ borderColor: crew.color }}>{crew.siglas}</span></button>
   : <ElegirCrew cuenta={cuenta} porEnviar={porEnviar} alElegir={alEntrar} />}
  {crew && panel === 'crew' && <ElegirCrew cuenta={cuenta} porEnviar={porEnviar} alElegir={() => setPanel(null)} />}
  <div className="calle-menu-pestanas">
   <button className="calle-boton" type="button" aria-expanded={panel === 'marcador'} onClick={() => abrir('marcador')}>Marcador</button>
   <button className="calle-boton" type="button" aria-expanded={panel === 'aspecto'} onClick={() => abrir('aspecto')}>Aspecto{!cuenta.perfil.pago && <Candado />}</button>
  </div>
  {panel === 'marcador' && <Marcador cuenta={cuenta} />}
  {panel === 'aspecto' && <Aspecto cuenta={cuenta} />}
 </section>;
}

/**
 * `pausa`: se ha abierto en la calle. `parado`: con el juego parado; en la calle compartida, no. `children`: lo que se cuenta debajo de los botones (la obra).
 * `cuenta`: null si esta web no tiene cuentas; entonces hay un solo «Jugar». `online`: si se está jugando online. `alJugar(online)`: null, como se estaba.
 * `calabozo`: la nota de que hoy no se puede jugar; los botones salen apagados, pero avisan igual a `alJugar`. `alTerminar`: acaba la partida, solo en la pausa.
 * `porEnviar`: lo pintado online que aún no ha salido. `alCuaderno`: abre el cuaderno de bocetos; sin él, no sale el botón.
 */
export function Menu({ pausa, parado, cuenta, online, porEnviar = 0, alJugar, alCerrar, alCuaderno, calabozo = null, alTerminar, children }: { calabozo?: string | null; alTerminar?: () => void; porEnviar?: number; pausa: boolean; parado: boolean; cuenta: MiCuenta | null; online: boolean; alJugar: (online: boolean | null) => void; alCerrar: () => void; alCuaderno?: () => void; children?: React.ReactNode }) {
 const jugar = useRef<HTMLButtonElement>(null);
 const [aviso, setAviso] = useState<string | null>(null);
 useEffect(() => { jugar.current?.focus({ preventScroll: true }); }, []);
 const conApodo = !!cuenta?.dentro && !!cuenta.perfil?.apodo, puede = conApodo && !!cuenta!.perfil!.crew;
 const apagado = calabozo ? { 'aria-disabled': true, 'aria-describedby': 'calle-menu-calabozo' } : {};
 const quiereOnline = () => {
  if (calabozo) return alJugar(null);
  if (puede) return alJugar(true);
  if (!cuenta?.dentro) return cuenta?.entrar();
  setAviso(conApodo ? 'Elige tu crew para entrar.' : 'Elige un apodo para entrar.');
 };
 return <div className="calle-menu" role="dialog" aria-modal="true" aria-label={parado ? 'Pausa' : 'Menú'}>
  <div className="calle-menu-caja">
   <button className="calle-menu-cerrar" type="button" aria-label="Cerrar el menú" title="Cerrar (Esc)" onClick={alCerrar}>
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
   </button>
   <h1>Paint <i>&amp;</i> Run</h1>
   {parado && <p className="calle-menu-pausa">En pausa</p>}
   {!cuenta ? <button ref={jugar} className="calle-boton calle-menu-jugar" type="button" onClick={() => alJugar(null)} {...apagado}>{pausa ? 'Seguir' : 'Jugar'}</button> : <>
    <button ref={online ? undefined : jugar} className={`calle-boton${online ? '' : ' calle-menu-jugar'}`} type="button" onClick={() => alJugar(calabozo ? null : false)} {...apagado}>{pausa ? (online ? 'Pasar a local' : 'Seguir en local') : 'Jugar en local'}</button>
    <button ref={online ? jugar : undefined} className={`calle-boton${online ? ' calle-menu-jugar' : ''}`} type="button" onClick={quiereOnline} aria-describedby={puede ? undefined : 'calle-menu-candado'} {...apagado}>
     {pausa ? (online ? 'Seguir online' : 'Pasar a online') : 'Jugar online'}{!puede && <Candado />}
    </button>
    {!puede && cuenta.lista && <p id="calle-menu-candado" className="calle-menu-nota">{aviso ?? (conApodo ? 'Te falta elegir crew para jugar online.' : cuenta.dentro ? 'Te falta el apodo para jugar online.' : 'Inicia sesión para jugar online.')}</p>}
   </>}
   {calabozo && <p id="calle-menu-calabozo" className="calle-menu-nota calle-menu-calabozo">{calabozo}</p>}
   {alCuaderno && <button className="calle-boton" type="button" onClick={alCuaderno}>Cuaderno</button>}
   {pausa && alTerminar && <button className="calle-boton" type="button" onClick={alTerminar}>Terminar la partida</button>}
   {cuenta && <Cuenta cuenta={cuenta} porEnviar={porEnviar} alEntrar={() => { if (!calabozo) alJugar(true); }} />}
   {children}
   <p className="calle-menu-nota"><a className="calle-menu-enlace" href="./privacy/">Privacidad</a> · <a className="calle-menu-enlace" href="./service/">Condiciones del servicio</a></p>
  </div>
 </div>;
}
