// La cuenta, en la página de ajustes del cuaderno: el apodo, la crew, el marcador y lo que lleva puesto el muñeco. El menú es la tapa (Libro.tsx).
import React, { useEffect, useState } from 'react';
import { ATUENDO, escribirAspecto, leerAspecto, PARTES, SIN_ASPECTO } from '../comun/aspecto.ts';
import { crewActiva } from '../comun/crews.ts';
import type { Puesto } from '../cuenta/perfil.ts';
import type { MiCuenta } from '../cuenta/useCuenta.ts';
import { ElegirCrew } from './ElegirCrew.tsx';

export const Candado = () => <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="5" y="11" width="14" height="9" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>;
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

/** Lo de la cuenta. `alEntrar`: ya tiene todo lo que hace falta para jugar online. */
export function Cuenta({ cuenta, porEnviar, alEntrar }: { cuenta: MiCuenta; porEnviar: number; alEntrar: () => void }) {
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
