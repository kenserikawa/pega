import { useState } from 'react';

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
  try{localStorage.setItem(key,JSON.stringify(next));}
  catch(e){
   if(e instanceof DOMException && e.name==='QuotaExceededError')return 'full';
   setState({data:next,mode:'unavailable'});
   return 'memory';
  }
  setState({data:next,mode:'available'});return 'saved';
 }
 return {data,mode,save};
}
