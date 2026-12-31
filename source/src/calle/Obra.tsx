// Lo que se ve de la obra: en la calle, qué calle toca y hacia dónde queda; en el menú, la lista; y la lección de las rejas, en dibujos.
import React, { useEffect, useState } from 'react';
import type { Calle } from '../../datos/lib/tipos.ts';
import { AJUSTES } from './ajustes.ts';
import type { Escena } from './escena.ts';
import { haciaCalle } from './obra.ts';

/** La calle que toca: una flecha hacia ella y a cuántos metros queda; en ella, «aquí». Se mira dos veces por segundo, no en cada fotograma. */
export function ObraEnCalle({ escena, calles, calle, hechas, total, racha }: { escena: Escena; calles: Calle[]; calle: string; hechas: number; total: number; racha: number }) {
 const [x, setX] = useState<{ giro: number; metros: number } | null>(null);
 useEffect(() => {
  const mirar = () => {
   const p = escena.enMapa.p, h = escena.bajoTierra ? null : haciaCalle(calles, calle, p);
   if (!h) { setX(null); return; }
   const metros = h.d <= AJUSTES.obra.cerca ? 0 : Math.max(10, Math.round(h.d / 10) * 10);
   // En octavos de vuelta: la flecha no tiembla al andar.
   const giro = metros ? Math.round((escena.rumboCamara() - Math.atan2(h.q[0] - p[0], h.q[1] - p[1])) / (Math.PI / 4)) * (Math.PI / 4) : 0;
   setX(a => (a && a.giro === giro && a.metros === metros ? a : { giro, metros }));
  };
  mirar();
  const t = setInterval(mirar, 500);
  return () => clearInterval(t);
 }, [escena, calles, calle]);
 if (!x) return null;
 return <p className={x.metros ? 'calle-obra' : 'calle-obra calle-obra-aqui'} aria-label={`Obra: calle ${hechas + 1} de ${total}, ${calle}${x.metros ? `, a ${x.metros} metros` : ', estás en ella'}${racha ? `. Racha de ${racha}` : ''}`}>
  <b aria-hidden="true">{hechas + 1}/{total}</b>
  <span aria-hidden="true">{calle}</span>
  <i aria-hidden="true">{x.metros ? <><span className="calle-flecha" style={{ transform: `rotate(${x.giro}rad)` }}>↑</span> {x.metros} m</> : 'pinta aquí'}</i>
  {racha > 0 && <em aria-hidden="true">Racha {racha}</em>}
 </p>;
}

/** `piezas`: las que han contado para la racha (con el récord y las obras, lo que abre el armario). */
export type DatosObra = { numero: number; calles: string[]; hechas: number; racha: number; record: number; piezas: number; alOtra: () => void };
/** En el libro: la calle que toca y la cuenta, y al desplegarlo, la lista con las hechas tachadas. Terminada, el botón de empezar otra. */
export function ObraEnLibro({ numero, calles, hechas, racha, record, alOtra }: DatosObra) {
 if (!calles.length) return <p>Preparando la obra…</p>;
 const terminada = hechas >= calles.length;
 return <section className="calle-libro-obra" aria-label={`Obra ${numero + 1}`}>
  <h2>Obra {numero + 1}</h2>
  <details>
   <summary><b>{hechas}/{calles.length}</b><span>{terminada ? 'Terminada' : calles[hechas]}</span></summary>
   <p>{terminada ? 'Una pieza en cada calle. Hecho.' : 'Deja una pieza en cada calle, en este orden.'}</p>
   <ol>{calles.map((c, i) => <li key={c} className={i < hechas ? 'calle-hecha' : i === hechas ? 'calle-toca' : undefined} aria-current={i === hechas ? 'step' : undefined}>{c}</li>)}</ol>
   {record > 0 && <p>Racha {racha} · Récord {record}</p>}
  </details>
  {terminada && <button className="calle-boton calle-libro-jugar" type="button" onClick={alOtra}>Otra obra</button>}
 </section>;
}

const TRAZO = { fill: 'none', stroke: '#16151c', strokeWidth: 2.5, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
/** La primera reja, explicada sin letras: se trepa, dentro hay quien mira, y agachado no te ve. */
export const LeccionRejas = () => <div className="calle-leccion" role="img" aria-label="Las rejas se trepan. Dentro hay quien vigila; agachado te ve menos.">
 <svg viewBox="0 0 48 40" aria-hidden="true" {...TRAZO}><path d="M6 8v28M15 8v28M24 8v28M33 8v28M42 8v28M3 13h42M3 31h42" strokeWidth="2" /><path d="M24 36V5M16 13l8-8 8 8" stroke="#fff" strokeWidth="7" /><path d="M24 36V5M16 13l8-8 8 8" strokeWidth="3" /></svg>
 <span aria-hidden="true">→</span>
 <svg viewBox="0 0 48 40" aria-hidden="true" {...TRAZO}><path d="M4 20Q24 4 44 20Q24 36 4 20Z" fill="#fff" /><circle cx="24" cy="20" r="6" fill="#16151c" /></svg>
 <span aria-hidden="true">→</span>
 <svg viewBox="0 0 48 40" aria-hidden="true" {...TRAZO}><g transform="translate(2 12) scale(1.1)"><circle cx="16" cy="6" r="2.5" /><path d="M13 9 7 13l6 2-3 6M7 13l-2 6M13 10l3 4h3" /></g><path d="M27 9Q36 16 45 9M30 12l-2 3M36 13.500v3.500M42 12l2 3" strokeWidth="2" /></svg>
</div>;
