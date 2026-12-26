import React, {useEffect,useMemo,useRef,useState} from 'react';
import { useBrowserState } from './local';
import { loadCrossings, type Crossing } from './crossings';
import { roads } from './roads';
import { ruta } from './calle/ruta.ts';
import { LimiteDeError } from './LimiteDeError.ts';
import { cargarZona, precargarCalle } from './calle/precarga.ts';

const districts = ['','Centro','Arganzuela','Retiro','Salamanca','Chamartín','Tetuán','Chamberí','Fuencarral-El Pardo','Moncloa-Aravaca','Latina','Carabanchel','Usera','Puente de Vallecas','Moratalaz','Ciudad Lineal','Hortaleza','Villaverde','Villa de Vallecas','Vicálvaro','San Blas-Canillejas','Barajas'];
const zones = [['Malasaña',1071],['Lavapiés',383],['Chamberí',91],['Gran Vía',47]] as const;
const source='https://datos.madrid.es/dataset/300275-0-cruces-semaforizados/resource/300275-0-cruces-semaforizados-csv';
const license='https://creativecommons.org/licenses/by/4.0/';
const cName=(p:Crossing)=>p[2].toLocaleLowerCase('es').split(/\s*-\s*/).filter(Boolean).map(s=>s.replace(/(^|\s)(\p{L})/gu,(_,a,b)=>a+b.toUpperCase()).replace(/\b(De|Del|La|El|Las|Los|Y)\b/g, m=>m.toLowerCase())).join(' × ').replace(/\bGran Via\b/g,'Gran Vía').replace(/\bAlcala\b/g,'Alcalá');
const fold=(s:string)=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9 ]/g,' ');
const projected=(lon:number,lat:number)=>[(4096*(lon+180)/360-2005.85)*2200,(2048*(1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)-1544.39)*2200] as const;
type Spot={p:Crossing;xy:readonly [number,number];query:string};
// Se rellenan una sola vez con los datos del portal, antes de montar <Estrato/>.
let crossings:Crossing[]=[], byId=new Map<number,Crossing>(), spots:Spot[]=[], opening:Crossing, base:readonly [number,number]=[0,0];
function setData(list:Crossing[]){
 crossings=list;
 byId=new Map(list.map(p=>[p[0],p]));
 spots=list.map(p=>({p, xy:projected(p[3],p[4]), query:fold(`${p[2]} ${districts[p[1]]??''} ${p[0]}`)}));
 opening=byId.get(47)??list[0];
 base=projected(opening[3],opening[4]);
}
const thousands=(n:number)=>String(n).replace(/\B(?=(\d{3})+(?!\d))/g,'.');
const areaLabels=[['MALASAÑA',-3.7060,40.4264],['CHUECA',-3.6963,40.4234],['SOL',-3.7052,40.4161],['LAVAPIÉS',-3.7019,40.4086],['CHAMBERÍ',-3.7010,40.4358],['SALESAS',-3.6906,40.4247],['RETIRO',-3.6831,40.4145],['LA LATINA',-3.7111,40.4105]] as const;

type Mark={id:string;post:number;author:string;note:string;x:number;y:number;art:string};
type Pad={home:number;current:string;art:Record<string,string>;marks:Mark[]};
const initial:Pad={home:0,current:'',art:{},marks:[]};
const owns=(object:object,key:PropertyKey)=>Object.prototype.hasOwnProperty.call(object,key);
function validPad(raw:unknown):raw is Pad{
 if(!raw||typeof raw!=='object')return false;
 const d=raw as Pad;
 // Los cruces llegan en directo: no se exige que home/post sigan existiendo, para no
 // descartar todo lo guardado si el Ayuntamiento retira un cruce. Se ignoran al mostrarse.
 if(!Number.isInteger(d.home)||typeof d.current!=='string'||!d.art||typeof d.art!=='object'||Array.isArray(d.art)||!Array.isArray(d.marks))return false;
 if(Object.entries(d.art).some(([k,v])=>!/^f[\w-]+$/.test(k)||typeof v!=='string'||!/^data:image\/(webp|png);base64,[A-Za-z0-9+/]+={0,2}$/.test(v)))return false;
 if(d.current&&!owns(d.art,d.current))return false;
 const idSet=new Set<string>();
 return d.marks.every(m=>{
  if(!m||typeof m.id!=='string'||!/^p[\w-]+$/.test(m.id)||idSet.has(m.id)||!Number.isInteger(m.post)||m.author!=='Tú'||!owns(d.art,m.art)||typeof m.note!=='string'||!m.note.trim()||m.note.length>140||!Number.isFinite(m.x)||m.x<34||m.x>66||!Number.isFinite(m.y)||m.y<32||m.y>84)return false;
  idSet.add(m.id);return true;
 });
}
const samples:Mark[]=[
 {id:'s1',post:47,author:'Gata Sucia',note:'Este rojo da para un café y media tostada.',x:48,y:46,art:'cat'},
 {id:'s2',post:47,author:'Mala Señal',note:'Aquí crucé corriendo y llegué al otro lado andando.',x:62,y:68,art:'bolt'},
 {id:'s3',post:47,author:'La Mancha',note:'Si miras arriba mientras esperas, hay otro Madrid.',x:43,y:82,art:'flower'},
 {id:'s4',post:1071,author:'Gata Sucia',note:'Acera estrecha. Buen sitio para ensayar el baile de ceder el paso.',x:52,y:60,art:'cat'},
 {id:'s5',post:383,author:'La Mancha',note:'El ruido baja un montón dos esquinas más allá.',x:49,y:57,art:'flower'},
];
function Tag({art,img}:{art:string;img?:string}) {
 if(img)return <img className="pega-userart" src={img} alt="" draggable={false}/>;
 if(art==='cat')return <svg aria-hidden="true" viewBox="0 0 80 80"><path d="M12 13 28 22Q41 17 52 22L67 11 70 34Q79 55 60 68L43 76 22 69Q5 58 10 34Z" fill="#f7e9c6"/><path d="M14 18 30 28Q40 24 51 28L64 17 65 36Q71 54 57 63L42 71 25 64Q11 54 15 36Z" fill="#252128" stroke="#262129" strokeWidth="2"/><path d="M20 44Q28 32 38 45 26 56 20 44M44 44Q54 33 62 44 54 55 44 44" fill="#ed71fe"/><path d="M32 56l9 5 9-6" fill="none" stroke="#f7e9c6" strokeWidth="2.7" strokeLinecap="round"/></svg>;
 if(art==='bolt')return <svg aria-hidden="true" viewBox="0 0 80 80"><path d="M38 4L67 6L56 29L74 28L30 76L31 51L11 57Z" fill="#e1fa57" stroke="#191819" strokeWidth="5" strokeLinejoin="round"/><path d="m34 30l8 2m7-9l7 2m-16 19l8-4" stroke="#151718" strokeWidth="3" strokeLinecap="round"/></svg>;
 return <svg aria-hidden="true" viewBox="0 0 80 80"><path d="M31 20Q39-4 52 8Q59 13 53 26Q75 13 77 29Q79 41 60 42Q81 53 68 65Q58 71 49 56Q50 78 37 76Q24 75 30 56Q9 70 5 54Q3 45 22 40Q2 32 11 20Q19 11 31 20Z" fill="#ff825c" stroke="#301c19" strokeWidth="3.5"/><circle fill="#fcf0d6" cx="41" cy="40" r="13"/><path d="M35 39h.1m11 0h.1m-9 7q5 4 8 0" stroke="#211b19" strokeWidth="2.5" strokeLinecap="round" fill="none"/></svg>;
}
function Traffic({mini=false}:{mini?:boolean}){return <svg aria-hidden="true" viewBox="0 0 40 62" className={mini?'pega-mini':'pega-signal'}><rect x="8" width="24" height="54" rx="6" fill="#111114" stroke="#66635c" strokeWidth="1.7"/><path d="M20 54v8" stroke="#222" strokeWidth="5"/><circle fill="#f56c61" cx="20" cy="12" r="5"/><circle fill="#54483a" cx="20" cy="27" r="5"/><circle fill="#35412f" cx="20" cy="42" r="5"/></svg>}
const palettes=['#16151c','#f7f0d9','#deff39','#f96358','#d46bff','#4adbd7','#2258e3'];
function Paint({onNext,onBack,revise}:{onNext:(img:string)=>void;onBack:()=>void;revise:boolean}){
 const ref=useRef<HTMLCanvasElement>(null),last=useRef<[number,number]|null>(null), undo=useRef<ImageData[]>([]);
 const [ink,S]=useState(palettes[0]),[width,W]=useState(13),[eraser,E]=useState(false),[marked,M]=useState(false),[tick,T]=useState(0);
 const canvas=()=>ref.current!; const ctx=()=>canvas().getContext('2d',{willReadFrequently:true})!;
 const update=()=>{const a=ctx().getImageData(0,0,220,220).data; M(a.some((v,i)=>i%4===3&&v>0));T(n=>n+1)};
 const remember=()=>{undo.current.push(ctx().getImageData(0,0,220,220));if(undo.current.length>24)undo.current.shift();T(n=>n+1)};
 const point=(e:React.PointerEvent<HTMLCanvasElement>):[number,number]=>{const r=canvas().getBoundingClientRect();return [(e.clientX-r.left)*220/r.width,(e.clientY-r.top)*220/r.height]};
 const draw=(e:React.PointerEvent<HTMLCanvasElement>,start=false)=>{const p=point(e),old=last.current;if(!old&&!start)return;const c=ctx();c.globalCompositeOperation=eraser?'destination-out':'source-over';c.strokeStyle=ink;c.fillStyle=ink;c.lineCap='round';c.lineJoin='round';c.lineWidth=eraser?width*2:width;c.beginPath();if(start){c.arc(p[0],p[1],c.lineWidth/2,0,Math.PI*2);c.fill()}else if(old){c.moveTo(...old);c.lineTo(...p);c.stroke()}last.current=p};
 const svgImage=(picture:HTMLCanvasElement)=>{let img='';for(const n of [112,84,64,48,36]){const c=document.createElement('canvas');c.width=c.height=n;c.getContext('2d')!.drawImage(picture,0,0,n,n);img=c.toDataURL('image/webp',.78);if(img.length<4600)break;}return img};
 return <div className="pega-editor">
  <div className="pega-rubric"><span>PAINT INTEGRADO</span><span>01 / {revise?'REDISEÑAR':'DIBUJAR'}</span></div>
  <h3>{revise?'Cambia de firma.':'Dibuja tu firma.'}</h3><p>{revise?'Las pegatinas ya puestas conservan su dibujo.':'Esto será tu ID en cada poste. Empieza desde cero.'}</p>
  <div className="pega-paint" data-revision={tick}><canvas width="220" height="220" ref={ref} aria-label="Lienzo transparente para dibujar" onPointerDown={e=>{if(last.current || e.button>0)return;e.currentTarget.setPointerCapture(e.pointerId);remember();draw(e,true)}} onPointerMove={e=>draw(e)} onLostPointerCapture={()=>{if(last.current){last.current=null;update()}}} /></div>
  <div className="pega-colors" aria-label="Colores">{palettes.map((p,i)=><button key={p} type="button" aria-label={['Negro','Crema','Lima','Coral','Violeta','Menta','Azul'][i]} aria-pressed={ink===p&&!eraser} style={{background:p}} onClick={()=>{S(p);E(false)}}/>)}<label className="pega-colorpick" aria-label="Color libre"><input aria-label="Color libre" type="color" value={ink} onChange={e=>{S(e.target.value);E(false)}}/><span>+</span></label></div>
  <div className="pega-tools"><button type="button" aria-pressed={!eraser} onClick={()=>E(false)}>Pincel</button><button type="button" aria-pressed={eraser} onClick={()=>E(true)}>Goma</button><button type="button" disabled={!undo.current.length} onClick={()=>{const a=undo.current.pop();if(a)ctx().putImageData(a,0,0);update()}}>Deshacer</button><button type="button" disabled={!marked} onClick={()=>{remember();ctx().clearRect(0,0,220,220);update()}}>Borrar todo</button></div>
  <label className="pega-width">Trazo <input type="range" aria-label="Grosor del trazo" min="4" max="30" value={width} onChange={e=>W(Number(e.target.value))}/></label>
  <div className="pega-actions"><button onClick={onBack}>Cancelar</button><button className="pega-cta" disabled={!marked} onClick={()=>onNext(svgImage(canvas()))}>{revise?'Guardar firma':'Usar mi firma'} ↗</button></div>
 </div>
}

function CityMap({map,setMap,selected,choose,active}:{map:{x:number;y:number;z:number};setMap:(m:{x:number;y:number;z:number})=>void;selected:number;choose:(p:Crossing,focus?:boolean)=>void;active:Set<number>}){
 const frame=useRef<HTMLDivElement>(null),[size,SS]=useState({w:820,h:350});
 const drag=useRef<{id:number;x:number;y:number;mx:number;my:number;moved:boolean}|null>(null), ignore=useRef(false);
 useEffect(()=>{const el=frame.current!;const r=new ResizeObserver(([a])=>SS({w:a.contentRect.width,h:a.contentRect.height})); r.observe(el);return ()=>r.disconnect()},[]);
 const z=map.z, scale=z*size.w/720, screen=(p:readonly[number,number])=>[size.w/2+(p[0]-map.x)*scale,size.h/2+(p[1]-map.y)*scale];
 const inView=spots.map(o=>({...o,s:screen(o.xy)})).filter(o=>o.s[0]>=-6&&o.s[0]<=size.w+6&&o.s[1]>=-6&&o.s[1]<=size.h+6);
 const interactive=inView.filter(o=>o.p[0]===selected||active.has(o.p[0]));
 const remaining=inView.filter(o=>!interactive.includes(o));
 const move=(x:number,y:number)=>setMap({...map,x:Math.max(-2700,Math.min(4000,x)),y:Math.max(-4200,Math.min(4000,y))});
 return <div className="pega-map" ref={frame} tabIndex={0} aria-label="Mapa esquemático de cruces de Madrid. Usa las flechas para moverte." onKeyDown={e=>{if(e.target!==e.currentTarget)return;const a={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];if(a){e.preventDefault();move(map.x+a[0]*60/scale,map.y+a[1]*60/scale)}}} onPointerDown={e=>{if(e.button>0)return;ignore.current=false;if((e.target as Element).closest('button'))return;drag.current={id:e.pointerId,x:e.clientX,y:e.clientY,mx:map.x,my:map.y,moved:false}}} onPointerMove={e=>{const d=drag.current;if(!d||d.id!==e.pointerId)return;if(!d.moved&&Math.hypot(e.clientX-d.x,e.clientY-d.y)<7)return;if(!d.moved){e.currentTarget.setPointerCapture(e.pointerId);d.moved=true;ignore.current=true;}move(d.mx-(e.clientX-d.x)/scale,d.my-(e.clientY-d.y)/scale)}} onPointerUp={()=>{drag.current=null}} onPointerCancel={()=>{drag.current=null}} onLostPointerCapture={()=>{drag.current=null}}>
  <svg width="100%" height="100%" aria-hidden="true" viewBox={`0 0 ${size.w} ${size.h}`} className="pega-gridmap">
   <g transform={`translate(${size.w/2-map.x*scale} ${size.h/2-map.y*scale}) scale(${scale})`} fill="none">
    <path d={roads.minor} stroke="#303235" strokeWidth="3" vectorEffect="non-scaling-stroke"/><path d={roads.major} stroke="#585345" strokeWidth="4.1" vectorEffect="non-scaling-stroke"/>
   </g>
   {z>.45&&areaLabels.map(([n,lo,la])=>{const [x,y]=screen(projected(lo,la));return <text x={x} y={y} key={n} className="pega-maplabel" textAnchor="middle">{n}</text>})}
   <g fill="#928b7a">{remaining.map(({p,s:[x,y]})=><circle key={p[0]} cx={x} cy={y} r={z<.6?1.45:2}/>)}</g>
  </svg>
  {inView.map(({p,s:[x,y]})=>{const a=active.has(p[0]),sel=p[0]===selected;if(z<.6&&!a&&!sel)return null;return <button tabIndex={a||sel?0:-1} type="button" title={cName(p)} aria-label={`Abrir ${cName(p)}`} aria-pressed={sel} key={p[0]} className={`pega-point ${a?'has-mark':''} ${sel?'is-point':''}`} style={{left:x,top:y,zIndex:sel?4:a?3:2}} onClick={()=>{if(!ignore.current)choose(p,false)}}>{a||sel?<span>{sel?<Traffic mini/>:'✳'}</span>:null}</button>})}
  <div className="pega-map-top"><span><i/> CRUCES / MADRID</span><span aria-hidden="true">N ↑</span></div>
  <div className="pega-zoom"><button type="button" onClick={()=>setMap({...map,z:Math.min(8,z*1.5)})} aria-label="Acercar">+</button><button type="button" onClick={()=>setMap({...map,z:Math.max(.15,z/1.5)})} aria-label="Alejar">−</button><button type="button" onClick={()=>setMap({x:base[0]+260,y:base[1]-100,z:.15})} aria-label="Vista de todo Madrid" title="Todo Madrid">⌗</button></div>
  <span className="pega-map-bottom">ESQUEMA · NO ES PARA NAVEGAR</span>
 </div>
}

function Head(){return <header className="pega-head"><div className="pega-brand"><span>✳</span> estrato<span>.</span></div><div className="pega-meta"><span>CUADERNO DE CALLE</span><b>PROTOTIPO / 01</b></div></header>}

const failure=(e:unknown)=>e instanceof DOMException&&e.name==='AbortError'?'El portal tardó demasiado en responder.':e instanceof TypeError?'Comprueba tu conexión e inténtalo de nuevo.':e instanceof Error?e.message:'';
function Mapa2D(){
 const [state,setState]=useState<{status:'loading'}|{status:'ready'}|{status:'error';message:string}>({status:'loading'}),[attempt,A]=useState(0);
 useEffect(()=>{
  let live=true;
  setState({status:'loading'});
  loadCrossings().then(list=>{if(!live)return;setData(list);setState({status:'ready'})},e=>{if(live)setState({status:'error',message:failure(e)})});
  return ()=>{live=false};
 },[attempt]);
 if(state.status==='ready')return <Estrato/>;
 return <div className="pega-frame"><main className="pega-app">
  <Head/>
  <section className="pega-status" role="status" aria-live="polite">{state.status==='loading'?<p>Cargando los cruces de Madrid desde el portal de datos abiertos del Ayuntamiento…</p>:<><p>No se pudieron cargar los cruces del Ayuntamiento de Madrid. {state.message}</p><div><button type="button" className="pega-cta" onClick={()=>A(n=>n+1)}>Reintentar</button><a href={source} target="_blank" rel="noopener noreferrer">Ver los datos en el portal</a></div></>}</section>
 </main></div>;
}

function Estrato(){
 const {data:db,save,mode}=useBrowserState(initial,validPad);
 const [map,setMap]=useState({x:base[0],y:base[1],z:.83}),[selected,S]=useState(opening[0]),[focused,F]=useState('s1'),[q,Q]=useState(''),[search,SS]=useState(false),[onlyMine,OM]=useState(false),[stage,ST]=useState<'see'|'paint'|'revision'|'place'>('see'),[draft,D]=useState(''),[note,N]=useState(''),[pos,P]=useState([50,62]),[info,I]=useState(''),[trail,TR]=useState('');
 const initialized=useRef(false),postRef=useRef<HTMLElement>(null),board=useRef<HTMLDivElement>(null),placement=useRef(false);
 const marklist=[...samples,...db.marks],active=new Set(marklist.filter(m=>!onlyMine||m.author==='Tú').map(m=>m.post)),chosen=byId.get(selected)!;
 const postMarks=marklist.filter(m=>m.post===selected),focus=postMarks.find(m=>m.id===focused)||postMarks.at(-1);
 const currentImg=db.art[db.current]||'',paintMode=stage==='paint'||stage==='revision';
 const nearby=useMemo(()=>{const [xx,yy]=projected(chosen[3],chosen[4]);return [...spots].sort((a,b)=>Math.hypot(a.xy[0]-xx,a.xy[1]-yy)-Math.hypot(b.xy[0]-xx,b.xy[1]-yy)).slice(1,5).map(x=>x.p)},[selected]);
 const options=useMemo(()=>{const v=fold(q).trim();if(!v)return []; const parts=v.split(/\s+/); return spots.filter(o=>parts.every(t=>o.query.includes(t))).sort((a,b)=>Number(!a.query.startsWith(v))-Number(!b.query.startsWith(v))||Math.hypot(a.xy[0]-map.x,a.xy[1]-map.y)-Math.hypot(b.xy[0]-map.x,b.xy[1]-map.y)).slice(0,8).map(o=>o.p)},[q,map.x,map.y]);
 const choose=(p:Crossing,focusMap=true)=>{S(p[0]);F('');ST('see');TR('');I('');if(focusMap){const [x,y]=projected(p[3],p[4]);setMap({x,y,z:.83})}};
 useEffect(()=>{if(initialized.current)return;initialized.current=true;const p=byId.get(db.home);if(p)choose(p);},[db.home]);
 const into=(id:number)=>{const p=byId.get(id);if(p)choose(p);};
 const submitSearch=(p:Crossing)=>{choose(p);Q('');SS(false)};
 const writable=true;
 const store=(next:Pad,message:string)=>{const result=save(next);if(result==='full'){I('No queda espacio para guardar el cambio. Tus pegatinas anteriores siguen intactas.');return false;}I(result==='memory'?`${message} El navegador no permite guardar: el cambio solo dura hasta cerrar o recargar la página.`:message);return true;};
 const start=()=>{I('');TR('');N('');P([50,62]);D(currentImg);ST(currentImg?'place':'paint')};
 const onDraw=(img:string)=>{if(stage==='revision'){const id=`f${Date.now()}`;const art={...db.art,[id]:img};if(db.current&&!db.marks.some(m=>m.art===db.current))delete art[db.current];if(store({...db,current:id,art},'Firma nueva lista. Las anteriores no cambian.'))ST('see');}else {D(img);ST('place');}};
 const paste=()=>{if(!note.trim()||!draft||!writable)return;const id=`p${Date.now()}`;const artId=currentImg===draft?db.current:`f${Date.now()}`;if(store({...db,current:artId,art:{...db.art,[artId]:draft},marks:[...db.marks,{id,post:selected,author:'Tú',art:artId,note:note.trim(),x:pos[0],y:pos[1]}]},'Pegatina puesta en tu copia.')){F(id);ST('see');}};
 const moveSticker=(x:number,y:number)=>{const r=board.current!.getBoundingClientRect();P([Math.min(66,Math.max(34,(x-r.left)/r.width*100)),Math.min(84,Math.max(32,(y-r.top)/r.height*100))]);};
 return <div className="pega-frame"><main className="pega-app">
  <Head/>
  <section className="pega-intro"><div className="pega-kicker">MADRID, POSTE A POSTE <span>↯</span></div><h1>Deja<br/> tu <em>marca.</em></h1><p>Busca una zona, cotillea sus postes y deja una pegatina con tu firma.</p><div className="pega-hero-mark" aria-hidden="true"><Tag art="cat"/></div></section>
  <section className="pega-explore" aria-label="Explorar el mapa">
   <div className="pega-search"><label><span aria-hidden="true">⌕</span><input aria-label="Busca una calle o distrito" placeholder="Calle o distrito" value={q} onFocus={()=>SS(true)} onChange={e=>{Q(e.target.value);SS(true)}} onKeyDown={e=>{if(e.key==='Enter'&&options[0])submitSearch(options[0]);if(e.key==='Escape')SS(false)}}/></label><button type="button" onClick={()=>{if(db.home){into(db.home);I('Tu zona guardada.');}else {I('Elige un cruce y toca «Guardar zona». No necesito tu ubicación.');postRef.current?.scrollIntoView({block:'start'});}}} aria-label="Mi zona">◎ Mi zona</button>
   {search&&q.trim()&&<div className="pega-search-results" aria-label="Resultados de búsqueda">{options.length?options.map(p=><button key={p[0]} type="button" onClick={()=>submitSearch(p)}><b>{cName(p)}</b><small>{districts[p[1]]}</small></button>):<p>No hay cruces que coincidan. Prueba con otra calle, distrito o ID.</p>}<button type="button" onClick={()=>SS(false)}>Cerrar resultados ×</button></div>}</div>
   <div className="pega-zones" aria-label="Zonas para explorar">{zones.filter(([,id])=>byId.has(id)).map(([n,id])=><button key={id} type="button" aria-pressed={selected===id} onClick={()=>into(id)}>{n}</button>)}</div>
   <CityMap map={map} setMap={setMap} selected={selected} choose={(p, center)=>{choose(p,center);postRef.current?.scrollIntoView({block:'start'});}} active={active}/>
   <div className="pega-map-foot"><button type="button" className="pega-jump" onClick={()=>postRef.current?.scrollIntoView({block:'start'})}>Ver poste ↓</button><span><i/> {thousands(crossings.length)} cruces reales</span><button type="button" aria-pressed={onlyMine} onClick={()=>OM(v=>!v)}>{onlyMine?'✳ Resaltando mis marcas':'✳ Resaltar solo mis marcas'}</button><a href={source} target="_blank" rel="noopener noreferrer">Datos: Ayuntamiento de Madrid</a></div>
  </section>
  <section ref={postRef} className="pega-post" aria-label="Poste virtual">
   <div className="pega-post-head"><div><span className="pega-kicker">POSTE VIRTUAL / {String(selected).padStart(4,'0')}</span><h2>{cName(chosen)}</h2><p>{districts[chosen[1]]} · {postMarks.length===1?'1 pegatina':`${postMarks.length} pegatinas`}</p></div><button type="button" disabled={!writable} onClick={()=>{store({...db,home:db.home===selected?0:selected},db.home===selected?'Zona quitada.':'Zona elegida.');}}>{db.home===selected?'★ Mi zona':'☆ Guardar zona'}</button></div>
   {info&&<p className="pega-notice" role="status">{info}</p>}
   <div className={`pega-post-layout ${paintMode?'show-paint':''}`}>
    <div className="pega-pole" ref={board} aria-label="Tablero de pegatinas" onPointerDown={e=>{if(stage!=='place'||e.button>0)return;placement.current=true;e.currentTarget.setPointerCapture(e.pointerId);moveSticker(e.clientX,e.clientY)}} onPointerMove={e=>{if(placement.current&&stage==='place')moveSticker(e.clientX,e.clientY)}} onLostPointerCapture={()=>{placement.current=false}}>
      <div className="pega-pole-deco"/><Traffic/>
      {postMarks.map((m,i)=><button key={m.id} type="button" disabled={stage==='place'} className="pega-sticker" aria-label={`Ver pegatina de ${m.author}${m.id.startsWith('s')?', ejemplo':''}`} aria-pressed={focus?.id===m.id} onClick={()=>{F(m.id);TR('');}} style={{left:m.x+'%',top:m.y+'%',transform:`translate(-50%,-50%) rotate(${[12,-13,6,2][i%4]}deg)`}}><Tag art={m.art} img={db.art[m.art]}/></button>)}
      {stage==='place'&&<div className="pega-sticker pega-draft" style={{left:pos[0]+'%',top:pos[1]+'%'}}><Tag art="" img={draft}/></div>}
      <div className="pega-pole-label">{stage==='place'?'TOCA O ARRASTRA':'POSTE · INTERACTIVO'}</div>
    </div>
    {paintMode?<Paint onNext={onDraw} revise={stage==='revision'} onBack={()=>ST('see')}/>:stage==='place'?<div className="pega-editor"><div className="pega-rubric"><span>DEJA RASTRO</span><span>02 / PEGAR</span></div><h3>¿Qué pasa en este cruce?</h3><p>Toca el poste o arrastra tu pegatina. Puedes ajustar la posición con estos mandos.</p><div className="pega-position"><button aria-label="Izquierda" onClick={()=>P([Math.max(34,pos[0]-5),pos[1]])}>←</button><button aria-label="Arriba" onClick={()=>P([pos[0],Math.max(32,pos[1]-5)])}>↑</button><button aria-label="Abajo" onClick={()=>P([pos[0],Math.min(84,pos[1]+5)])}>↓</button><button aria-label="Derecha" onClick={()=>P([Math.min(66,pos[0]+5),pos[1]])}>→</button></div><label className="pega-note">Tu nota<textarea rows={3} maxLength={140} value={note} onChange={e=>N(e.target.value)} placeholder="Algo que solo sepas si pasas por aquí…"/></label><span className="pega-count">{note.length}/140</span><div className="pega-actions"><button onClick={()=>ST(currentImg?'see':'paint')}>{currentImg?'Cancelar':'Volver al Paint'}</button><button className="pega-cta" disabled={!note.trim()||!writable} onClick={paste}>Pegar en el poste ↗</button></div></div>:<div className="pega-editor">
      <div className="pega-rubric"><span>LO QUE DICE EL POSTE</span><span>{focus?(focus.id.startsWith('s')?'EJEMPLO':'TU COPIA'):'SIN MARCAS'}</span></div>
      {focus?<><blockquote>«{focus.note}»</blockquote><button className="pega-author" type="button" onClick={()=>TR(trail===focus.author?'':focus.author)}>↳ {focus.author} <small>{trail===focus.author?'Cerrar rastro':'Ver rastro'}</small></button>{trail&&<div className="pega-trail">{[...new Set(marklist.filter(m=>m.author===trail).map(m=>m.post))].filter(id=>byId.has(id)).map(id=><button type="button" key={id} onClick={()=>into(id)}>{cName(byId.get(id)!)}</button>)}</div>}</>:<><h3>Aquí no hay nada pegado.</h3><p>Este cruce está en el mapa. Si lo conoces, deja la primera nota de tu copia.</p></>}
      <div className="pega-actions"><button className="pega-cta" disabled={!writable} onClick={start}>✳ Pegar la mía</button>{currentImg&&<button disabled={!writable} onClick={()=>{I('');ST('revision')}}>Redibujar firma</button>}</div>
    </div>}
   </div>
   <div className="pega-near"><span className="pega-kicker">OTROS CRUCES CERCA</span>{nearby.map(p=><button type="button" key={p[0]} onClick={()=>into(p[0])}>{cName(p)} <span aria-hidden="true">↗</span></button>)}</div>
  </section>
  <footer className="pega-bottom"><b>✳ ESTRATO / MADRID</b><p>Las pegatinas de ejemplo son ficticias. Las tuyas no se comparten ni se sincronizan. El poste es virtual y las líneas del mapa son un esquema, no el trazado de las calles ni datos de tráfico en directo.</p><p>Origen de los datos: Ayuntamiento de Madrid, <a href={source} target="_blank" rel="noopener noreferrer">Tráfico. Cruces semaforizados</a>, <a href={license} target="_blank" rel="noopener noreferrer">CC BY 4.0</a>. Los cruces se descargan del portal de datos abiertos como mucho una vez al día (este navegador guarda una copia) y se proyectan para dibujar el mapa. Las líneas esquemáticas se generaron a partir de los datos de diciembre de 2026.</p><p role="status">{mode==='available'?'Tu zona, tu firma y tus pegatinas se guardan en este navegador.':mode==='recovered'?'No se pudo leer la copia anterior. Al guardar un nuevo cambio, se creará otra.':'El navegador no permite guardar. Los cambios se perderán al recargar o cerrar la página.'}</p></footer>
 </main></div>;
}

// La calle 3D se carga aparte (con Three.js) solo al entrar en #/3d; el mapa de siempre no la descarga.
// Al entrar, la zona y Three.js empiezan a bajar a la vez que el trozo de la calle (precargarCalle es idempotente).
const VistaCalle=React.lazy(()=>import('./calle/VistaCalle.tsx').then(m=>({default:m.VistaCalle})));
export function App(){
 const [hash,setHash]=useState(location.hash);
 useEffect(()=>{const f=()=>setHash(location.hash);addEventListener('hashchange',f);return ()=>removeEventListener('hashchange',f);},[]);
 const r=ruta(hash);
 if(r.vista==='3d'){precargarCalle();return <LimiteDeError><React.Suspense fallback={<div className="calle"><p className="calle-mensaje" role="status">Cargando Malasaña…</p></div>}><VistaCalle cruce={r.cruce} cargar={cargarZona}/></React.Suspense></LimiteDeError>;}
 return <Mapa2D/>;
}
