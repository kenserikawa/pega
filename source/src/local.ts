import { useState } from 'react';
import { CLAVE_CRUCES } from './crossings.ts';

/** Guarda el texto; si no cabe, borra la copia de los cruces (se vuelve a descargar) y lo intenta otra vez. */
export function escribir(almacen: Storage, clave: string, texto: string): 'saved' | 'full' | 'error' {
 for (let intento = 0; intento < 2; intento++) {
  try { almacen.setItem(clave, texto); return 'saved'; }
  catch (e) {
   if (!(e instanceof DOMException && e.name === 'QuotaExceededError')) return 'error';
   if (intento || almacen.getItem(CLAVE_CRUCES) === null) return 'full';
   almacen.removeItem(CLAVE_CRUCES);
  }
 }
 return 'full';
}

type Mode = 'available' | 'unavailable' | 'recovered';
export function useBrowserState<T>(fallback:T, isValid:(candidate:unknown)=>candidate is T){
 // Pages projects on the same hostname share an origin, so scope the key to this deployment path.
 const path=location.pathname.replace(/\/index\.html$/,'/').replace(/\/?$/,'/');
 const key=`estrato.v1:${path}`;
 const [{data,mode}, setState]=useState<{data:T;mode:Mode}>(()=>{
  let raw:string|null;
  try { raw=localStorage.getItem(key); } catch { return {data:fallback,mode:'unavailable'}; }
  if(raw===null)return {data:fallback,mode:'available'};
  try { const data:unknown=JSON.parse(raw); if(isValid(data))return {data,mode:'available'}; } catch { /* invalid copy */ }
  return {data:fallback,mode:'recovered'};
 });
 function save(next:T):'saved'|'memory'|'full'{
  if(mode==='unavailable'){setState({data:next,mode});return 'memory';}
  let result:'saved'|'full'|'error';
  try{result=escribir(localStorage,key,JSON.stringify(next));}catch{result='error';}
  if(result==='full')return 'full';
  if(result==='error'){setState({data:next,mode:'unavailable'});return 'memory';}
  setState({data:next,mode:'available'});return 'saved';
 }
 return {data,mode,save};
}
