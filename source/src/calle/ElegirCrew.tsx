// Elegir crew la primera vez, o cambiarla. Las que hay salen de comun/crews.ts; cuánta gente tienen, de la cuenta, y solo al abrir esto.
import React, { useEffect, useState } from 'react';
import { activas, type Crew, crewActiva } from '../comun/crews.ts';
import { piezaDe } from '../comun/piezasCrew.ts';
import type { MiCuenta } from '../cuenta/useCuenta.ts';

const Pieza = ({ crew }: { crew: Crew }) => <svg className="calle-crew-pieza" viewBox="-1000 -750 2000 1500" role="img" aria-label={`La pieza de ${crew.siglas}`} fill="none" strokeLinecap="round" strokeLinejoin="round">
 {piezaDe(crew.id).map(({ color, grosor, puntos }, i) => <polyline key={i} stroke={color} strokeWidth={grosor} points={puntos.map((v, k) => (k % 2 ? -v : v)).join(' ')} />)}
</svg>;

/** `porEnviar`: lo pintado que aún no ha salido; hasta que salga no se cambia, o se firmaría con otra. `alElegir`: ya está guardada. */
export function ElegirCrew({ cuenta, porEnviar, alElegir }: { cuenta: MiCuenta; porEnviar: number; alElegir: () => void }) {
 const mia = crewActiva(cuenta.perfil?.crew), [cual, setCual] = useState<Crew>(mia ?? activas()[0]);
 const [gente, setGente] = useState<Record<string, number>>({}), [no, setNo] = useState(false), [guardando, setGuardando] = useState(false);
 useEffect(() => { let vivo = true; void cuenta.crews().then(g => { if (vivo) setGente(g); }); return () => { vivo = false; }; }, [cuenta.crews]);
 const espera = !!mia && porEnviar > 0;
 const elegir = async () => {
  setGuardando(true);
  const si = await cuenta.ponerCrew(cual.id);
  setGuardando(false);
  setNo(!si);
  if (si) alElegir();
 };
 return <div className="calle-crews">
  {!mia && <h2>Elige tu crew</h2>}
  <p>{mia ? 'Lo que has hecho por tu crew se queda en ella aunque te cambies.' : 'Pintáis juntos para quedaros con las calles del barrio. Podrás cambiarte.'}</p>
  <div role="radiogroup" aria-label="Crews">
   {activas().map(c => <label key={c.id} className="calle-crew">
    <input type="radio" name="crew" value={c.id} checked={c.id === cual.id} onChange={() => { setCual(c); setNo(false); }} />
    <i aria-hidden="true" style={{ background: c.color }} /><b>{c.siglas}</b><span>{c.significado}</span>
    <em aria-label={gente[c.id] === 1 ? '1 persona' : `${gente[c.id] ?? 0} personas`}>{gente[c.id] ?? 0}</em>
   </label>)}
  </div>
  <Pieza crew={cual} />
  <button className="calle-boton" type="button" disabled={guardando || espera || cual.id === mia?.id} onClick={() => void elegir()}>{mia ? 'Cambiar a' : 'Entrar con'} {cual.siglas}</button>
  {espera && <p>Tienes pintura online sin enviar: podrás cambiar en cuanto salga.</p>}
  {no && <p role="alert">No se ha podido guardar. Prueba otra vez.</p>}
 </div>;
}
