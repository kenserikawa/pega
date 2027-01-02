// La cuenta, en la página de ajustes del cuaderno: el apodo, la crew y el marcador. El menú es la tapa (Libro.tsx); lo que lleva puesto el muñeco, el armario (Armario.tsx).
import React, { useEffect, useState } from 'react';
import { crewActiva } from '../comun/crews.ts';
import type { Puesto } from '../cuenta/perfil.ts';
import type { MiCuenta } from '../cuenta/useCuenta.ts';
import { ElegirCrew } from './ElegirCrew.tsx';
import type { Textos } from './idioma.ts';
import { useTextos } from './useTextos.ts';

export const Candado = () => <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="5" y="11" width="14" height="9" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>;

function Apodo({ cuenta }: { cuenta: MiCuenta }) {
 const { cuenta: C } = useTextos(), [texto, setTexto] = useState(''), [no, setNo] = useState<keyof Textos['cuenta']['noApodo'] | null>(null), [guardando, setGuardando] = useState(false);
 const guardar = async (e: React.FormEvent) => {
  e.preventDefault();
  setGuardando(true);
  const r = await cuenta.ponerApodo(texto.trim());
  setGuardando(false);
  setNo(r);
 };
 return <form className="calle-menu-apodo" onSubmit={guardar}>
  <label htmlFor="calle-apodo">{C.elige}</label>
  <div>
   <input id="calle-apodo" value={texto} onChange={e => { setTexto(e.target.value); setNo(null); }} maxLength={16} autoComplete="off" autoCapitalize="off" spellCheck={false} placeholder={C.apodo} aria-describedby={no ? 'calle-apodo-no' : undefined} />
   <button className="calle-boton" type="submit" disabled={guardando || texto.trim().length < 3}>{C.guardar}</button>
  </div>
  {no && <p id="calle-apodo-no" role="alert">{C.noApodo[no]}</p>}
 </form>;
}

function Marcador({ cuenta }: { cuenta: MiCuenta }) {
 const { cuenta: C } = useTextos(), [filas, setFilas] = useState<Puesto[] | null>(null);
 useEffect(() => { let vivo = true; void cuenta.marcador().then(f => { if (vivo) setFilas(f); }); return () => { vivo = false; }; }, [cuenta.marcador]);
 if (!filas) return <p className="calle-menu-nota">{C.cargandoMarcador}</p>;
 if (!filas.length) return <p className="calle-menu-nota">{C.sinRachas}</p>;
 return <ol className="calle-menu-marcador">
  {filas.map(f => <li key={f.apodo} className={f.yo ? 'calle-yo' : undefined} aria-current={f.yo ? 'true' : undefined}><b>{f.puesto}</b><span>{f.apodo}</span><i>{f.record}</i></li>)}
 </ol>;
}

export { ElegirCrew };

/** Lo de la cuenta. `alEntrar`: ya tiene todo lo que hace falta para jugar online. */
export function Cuenta({ cuenta, porEnviar, alEntrar }: { cuenta: MiCuenta; porEnviar: number; alEntrar: () => void }) {
 const { cuenta: C } = useTextos(), [panel, setPanel] = useState<'marcador' | 'crew' | null>(null);
 if (!cuenta.lista) return <p className="calle-menu-nota">{C.cargando}</p>;
 if (!cuenta.dentro) return <>
  <button className="calle-boton" type="button" onClick={cuenta.entrar}>{C.entrar}</button>
  {cuenta.fallo && <p className="calle-menu-nota" role="alert">{C.fallo}</p>}
 </>;
 if (!cuenta.perfil) return <p className="calle-menu-nota" role="alert">{C.noSeLee} <button type="button" className="calle-menu-enlace" onClick={cuenta.salir}>{C.salir}</button></p>;
 if (!cuenta.perfil.apodo) return <Apodo cuenta={cuenta} />;
 const crew = crewActiva(cuenta.perfil.crew);
 const abrir = (cual: 'marcador' | 'crew') => setPanel(p => (p === cual ? null : cual));
 return <section className="calle-menu-cuenta" aria-label={C.tuya}>
  <p><b>{cuenta.perfil.apodo}</b>{cuenta.perfil.record > 0 && <> · {C.record(cuenta.perfil.record)}</>} <button type="button" className="calle-menu-enlace" onClick={cuenta.salir}>{C.salir}</button></p>
  {crew ? <button className="calle-boton" type="button" aria-expanded={panel === 'crew'} onClick={() => abrir('crew')}>{C.tuCrew}<span className="calle-crew-chapa" style={{ borderColor: crew.color }}>{crew.siglas}</span></button>
   : <ElegirCrew cuenta={cuenta} porEnviar={porEnviar} alElegir={alEntrar} />}
  {crew && panel === 'crew' && <ElegirCrew cuenta={cuenta} porEnviar={porEnviar} alElegir={() => setPanel(null)} />}
  <button className="calle-boton" type="button" aria-expanded={panel === 'marcador'} onClick={() => abrir('marcador')}>{C.marcador}</button>
  {panel === 'marcador' && <Marcador cuenta={cuenta} />}
 </section>;
}
