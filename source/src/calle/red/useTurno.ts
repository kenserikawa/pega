import { useEffect, useState } from 'react';
import { type DeQuien, Turno } from './turno.ts';

/** De quién es el juego en este navegador: lo pide en cuanto la escena está lista, y lo tiene hasta que se cierra o se lo quita otra pestaña. */
export function useTurno(lista: boolean): { deQuien: DeQuien; jugarAqui: () => void } {
 const [turno] = useState(() => new Turno()), [deQuien, setDeQuien] = useState<DeQuien>('libre');
 useEffect(() => {
  if (!lista) return;
  turno.alCambiar = setDeQuien;
  turno.pedir();
  return () => turno.soltar();
 }, [lista, turno]);
 return { deQuien, jugarAqui: () => turno.quitar() };
}
