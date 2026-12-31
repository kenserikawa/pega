// El panel del mapa de revisión de la regla de la calle (`?huecos=1`; `?huecos=antes`, el barrio sin tapar): herramienta de desarrollo, no es del juego.
// Enseña lo que el detector encontró, deja marcar excepciones y las copia para pegarlas en source/datos/huecos.json.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { Escena, Modo } from './escena.ts';
import { claveLocal } from './guardado.ts';
import type { Excepcion, Hueco, Mano } from './huecos.ts';
import { AMBAR, ROJO } from './paleta.ts';
import type { Revisado } from './revision.ts';

/** Lo que trae el módulo generado de la zona. */
export type DatosHuecos = { HUECOS: Hueco[]; MANOS: Mano[]; SIN_VUELTA: { id: string; alto: number }[]; EXCEPCIONES: Record<string, Excepcion>; ANTES: { huecos: number; m2: number; tejados: number } };

/** Lo único que esta herramienta guarda en el navegador: las excepciones marcadas y aún sin pasar a huecos.json. */
const CLAVE = claveLocal(location.pathname, 'huecos');
const ROTULOS = 40;      // los huecos mayores que llevan sus m² a la vista; los demás, al tocarlos
const n = (v: number) => v.toLocaleString('es-ES');
const VALIDAS: readonly Excepcion[] = ['dejar', 'tapar', 'salida'];

function leer(): Record<string, Excepcion> {
 try {
  const x: unknown = JSON.parse(localStorage.getItem(CLAVE) ?? '{}');
  return x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).filter((e): e is [string, Excepcion] => VALIDAS.includes(e[1] as Excepcion))) : {};
 } catch { return {}; }
}

/** `antes`: se mira el barrio sin tapar. `hueco`: el que se pide ver, contando desde 1. `rescates`: las veces que ha saltado la red de seguridad. */
export function RevisionHuecos({ escena, modo, datos, antes, hueco, rescates }: { escena: Escena; modo: Modo; datos: DatosHuecos; antes: boolean; hueco: number | null; rescates: number }) {
 const [locales, setLocales] = useState(leer);
 const [elegido, setElegido] = useState<Revisado | null>(null);
 const [copiado, setCopiado] = useState<string | null>(null);
 const marcas = useMemo(() => ({ ...datos.EXCEPCIONES, ...locales }), [datos, locales]);
 const capa = useRef<HTMLDivElement>(null);

 useEffect(() => {
  const r = escena.revisar(datos.HUECOS, datos.SIN_VUELTA);
  escena.alRevisar = setElegido;
  const pedido = hueco === null ? undefined : r.cosas.find(x => x.tipo === 'hueco' && x.n === hueco);
  if (pedido) { setElegido(pedido); escena.mirarDesdeElAire(pedido.c); }
  return () => { escena.alRevisar = undefined; };
 }, [escena, datos, hueco]);
 useEffect(() => { escena.revision?.pintar(marcas, elegido?.clave ?? null); escena.pedirDibujo(); }, [escena, marcas, elegido]);

 // Los rótulos siguen a la cámara: se recolocan en cada fotograma, sin pasar por React.
 const rotulados = useMemo(() => { const l = escena.revision?.cosas ?? []; return [...l.filter(x => x.tipo === 'tejado'), ...l.filter(x => x.tipo === 'hueco').slice(0, ROTULOS)]; }, [escena, escena.revision]);
 const conRotulo = elegido && !rotulados.includes(elegido) ? [...rotulados, elegido] : rotulados;
 useEffect(() => {
  if (modo !== 'aire') return;
  let cuadro = 0;
  const poner = () => {
   const hijos = capa.current?.children ?? [];
   conRotulo.forEach((x, k) => { const e = hijos[k] as HTMLElement | undefined, q = escena.enPantalla(x.c[0], x.y, x.c[1]); if (e) { e.style.display = q ? '' : 'none'; if (q) e.style.transform = `translate(${Math.round(q[0])}px, ${Math.round(q[1])}px) translate(-50%, -50%)`; } });
   cuadro = requestAnimationFrame(poner);
  };
  poner();
  return () => cancelAnimationFrame(cuadro);
 }, [escena, modo, conRotulo]);

 const marcar = (clave: string, m: Excepcion | null) => setLocales(l => {
  const { [clave]: _, ...resto } = l, sig = m === null || datos.EXCEPCIONES[clave] === m ? resto : { ...resto, [clave]: m };
  // Volver a lo de siempre lo que el fichero deja: hay que decirlo, o al pegar seguiría dejándose.
  const fin = m === null && datos.EXCEPCIONES[clave] && datos.EXCEPCIONES[clave] !== 'tapar' ? { ...resto, [clave]: 'tapar' as const } : sig;
  try { localStorage.setItem(CLAVE, JSON.stringify(fin)); } catch { /* sin sitio: se queda en esta visita */ }
  return fin;
 });
 const copiar = () => {
  // Lo que es «lo de siempre» no hace falta escribirlo.
  const texto = JSON.stringify(Object.fromEntries(Object.entries(marcas).filter(([, v]) => v !== 'tapar').sort(([a], [b]) => a.localeCompare(b))), null, 1) + '\n';
  navigator.clipboard?.writeText(texto).then(() => setCopiado('Copiado: pégalo en source/datos/huecos.json y ejecuta npm --prefix source run datos:huecos.'), () => setCopiado(texto));
  if (!navigator.clipboard) setCopiado(texto);
 };

 const huecos = datos.HUECOS.filter(h => antes || h.deja), tejados = antes ? datos.SIN_VUELTA.length : Math.max(0, datos.SIN_VUELTA.length - datos.MANOS.length);
 const pendientes = Object.keys(locales).length, marca = elegido ? marcas[elegido.clave] : undefined;
 const estado = !elegido ? '' : elegido.tipo === 'tejado' ? 'tejado del que no se vuelve' : elegido.deja ? 'se deja como está' : antes ? 'sin tapar' : 'tapado';
 const opciones: [Excepcion | null, string][] = elegido?.tipo === 'tejado' ? [['salida', 'dar salida'], ['dejar', 'dejar'], [null, 'sin marca']] : [['dejar', 'dejar'], ['tapar', 'tapar a mano'], ['salida', 'dar salida'], [null, 'sin marca']];
 return <>
  {modo === 'aire' && <div ref={capa} className="calle-huecos-rotulos" aria-hidden="true">
   {conRotulo.map(x => <span key={x.clave} className={x === elegido ? 'calle-huecos-elegido' : undefined} style={{ borderColor: x.tipo === 'tejado' ? ROJO : AMBAR }}>{x.tipo === 'tejado' ? `${n(Math.round(x.m * 10) / 10)} m` : `${n(x.m)} m²`}</span>)}
  </div>}
  <aside className="calle-huecos" aria-label="Revisión de huecos sin salida">
   <p><strong>sin salida: {n(huecos.length)} huecos · {n(huecos.reduce((s, h) => s + h.m2, 0))} m² · {n(tejados)} tejados</strong></p>
   <p>{antes ? 'barrio sin tapar' : `tapados: ${n(datos.HUECOS.length - huecos.length)} de ${n(datos.ANTES.huecos)} · escaleras de mano: ${datos.MANOS.length}`} · red de seguridad: {rescates}</p>
   {elegido && <div className="calle-huecos-ficha">
    <p>{elegido.tipo === 'hueco' ? `Hueco ${elegido.n} · ${n(elegido.m)} m²` : `Tejado · ${n(Math.round(elegido.m * 10) / 10)} m de alto`} · {estado}</p>
    <p><code>{elegido.clave}</code></p>
    <p>{opciones.map(([v, texto]) => <button key={texto} type="button" className="calle-boton" aria-pressed={marca === (v ?? undefined)} onClick={() => marcar(elegido.clave, v)}>{texto}</button>)}</p>
   </div>}
   <p><button type="button" className="calle-boton" onClick={copiar}>copiar JSON</button> {pendientes ? `${pendientes} sin pasar al fichero` : 'nada pendiente'}</p>
   {copiado && <p className="calle-huecos-copiado" role="status">{copiado}</p>}
  </aside>
 </>;
}
