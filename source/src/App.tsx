import React, {useEffect,useState,useSyncExternalStore} from 'react';
import { ruta } from './calle/ruta.ts';
import { LimiteDeError } from './LimiteDeError.ts';
import { cargarZona, precargarCalle } from './calle/precarga.ts';
import { Carga } from './calle/Carga.tsx';
import { idiomas } from './comun/idioma.ts';

// La calle 3D va en su propio trozo (con Three.js), que se carga al arrancar: así el aviso «Cargando Malasaña…» sale enseguida.
// El idioma también se le pasa: si importara comun/idioma.ts, habría que bajar un tercer trozo.
// La zona y Three.js empiezan a bajar a la vez que ese trozo (precargarCalle es idempotente).
const VistaCalle=React.lazy(()=>import('./calle/VistaCalle.tsx').then(m=>{m.conectarIdioma(idiomas);return {default:m.VistaCalle};}));
export function App(){
 const [hash,setHash]=useState(location.hash);
 useEffect(()=>{const f=()=>setHash(location.hash);addEventListener('hashchange',f);return ()=>removeEventListener('hashchange',f);},[]);
 useSyncExternalStore(f=>idiomas.alCambiar(f),()=>idiomas.actual); // LimiteDeError y la carga se vuelven a pintar
 precargarCalle();
 return <LimiteDeError><React.Suspense fallback={<div className="calle calle-aire"><Carga/></div>}><VistaCalle cruce={ruta(hash).cruce} cargar={cargarZona} carga={<Carga/>}/></React.Suspense></LimiteDeError>;
}
