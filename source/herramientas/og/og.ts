// La imagen para compartir (assets/og.png): el muñeco sale corriendo con la lata, dos policías detrás y «Paint & Run» recién pintado en el muro.
// Todo son las figuras, la luz y los contornos del juego; solo el muro y su pintada se hacen aquí. La saca og.mjs.
import * as THREE from 'three';
import { Contornos, dosTonos } from '../../src/calle/estilo.ts';
import { figurasDe } from '../../src/calle/figuras.ts';
import { Lata } from '../../src/calle/lata.ts';
import { Muneco } from '../../src/calle/muneco.ts';
import { CALZADA, SOMBRA, SUELO, TINTA } from '../../src/calle/paleta.ts';
import { Policia } from '../../src/calle/policia.ts';
import { Animador } from '../../src/calle/poses.ts';

const q = new URLSearchParams(location.search), num = (n: string, d: number) => Number(q.get(n) ?? d);
const LETRAS = num('letras', -0.2);                                // m que las letras se corren del centro
/** Lo que se pinta, el cuerpo de la letra y el hueco entre palabras (m): el espacio de la fuente es demasiado ancho. */
const PALABRAS = ['Paint', '&', 'Run'], CUERPO = num('cuerpo', 2.7), HUECO = num('hueco', 0.2);
const ROJO = '#ff6052', NOCHE = '#18234f';
const MURO = { ancho: 22, alto: 7, px: 280 };     // m, m y píxeles por metro

/** Azar con semilla: la imagen sale siempre igual. */
let semilla = 7;
const azar = () => { semilla = (semilla * 16807) % 2147483647; return semilla / 2147483647; };

/** El muro azul con la pintada: neblina del spray, letras con filo blanco, chorretones y salpicaduras. `x`, `y` en m desde la esquina de abajo. */
function pintarMuro(): THREE.CanvasTexture {
 const c = document.createElement('canvas'), P = MURO.px;
 c.width = MURO.ancho * P; c.height = MURO.alto * P;
 const g = c.getContext('2d', { willReadFrequently: true })!;
 g.fillStyle = TINTA; g.fillRect(0, 0, c.width, c.height);
 const letras = document.createElement('canvas');
 letras.width = c.width; letras.height = c.height;
 const l = letras.getContext('2d', { willReadFrequently: true })!;
 l.font = `${CUERPO * P}px Mano`; l.textBaseline = 'alphabetic';
 l.translate((11 + LETRAS) * P, c.height - num('base', 2.2) * P); l.rotate(-0.035);
 l.fillStyle = l.strokeStyle = ROJO; l.lineJoin = l.lineCap = 'round';
 l.lineWidth = 0.09 * P;
 l.textAlign = 'left';
 const anchos = PALABRAS.map(t => l.measureText(t).width + HUECO * P);
 let en = -(anchos.reduce((x, y) => x + y) - HUECO * P) / 2;
 PALABRAS.forEach((t, k) => { l.fillText(t, en, 0); l.strokeText(t, en, 0); en += anchos[k]; });
 l.setTransform(1, 0, 0, 1, 0, 0);
 // Los chorretones salen de los bordes de abajo de las letras.
 const d = l.getImageData(0, 0, c.width, c.height).data, hay = (x: number, y: number) => d[(Math.round(y) * c.width + Math.round(x)) * 4 + 3] > 128;
 for (let x = 5 * P; x < 17 * P; x += (0.3 + 0.75 * azar()) * P) {
  let y = c.height - 1;
  while (y > 0 && !hay(x, y)) y--;
  if (y <= 0 || !hay(x - 0.06 * P, y - 0.1 * P) || !hay(x + 0.06 * P, y - 0.1 * P)) continue;
  const largo = (0.12 + 0.7 * azar() ** 1.6) * P, r = (0.03 + 0.022 * azar()) * P;
  l.lineWidth = 2 * r; l.beginPath(); l.moveTo(x, y - 0.12 * P); l.lineTo(x, y + largo); l.stroke();
  l.beginPath(); l.ellipse(x, y + largo, r * 1.2, r * 1.7, 0, 0, 7); l.fill();
 }
 // Detrás, el filo blanco (la silueta de las letras, engordada).
 const filo = document.createElement('canvas'); filo.width = c.width; filo.height = c.height;
 const f = filo.getContext('2d')!;
 for (let k = 0; k < 40; k++) f.drawImage(letras, Math.cos(k / 40 * 2 * Math.PI) * 0.07 * P, Math.sin(k / 40 * 2 * Math.PI) * 0.07 * P);
 f.globalCompositeOperation = 'source-in'; f.fillStyle = '#fff'; f.fillRect(0, 0, c.width, c.height);
 const sombra = document.createElement('canvas'); sombra.width = c.width; sombra.height = c.height;
 const s = sombra.getContext('2d')!;
 s.drawImage(filo, 0, 0); s.globalCompositeOperation = 'source-in'; s.fillStyle = NOCHE; s.fillRect(0, 0, c.width, c.height);
 for (let k = 1; k <= 20; k++) g.drawImage(sombra, k * 0.011 * P, k * 0.011 * P);
 g.drawImage(filo, 0, 0); g.drawImage(letras, 0, 0);
 // Salpicaduras.
 g.fillStyle = ROJO;
 for (let k = 0; k < 170; k++) {
  const x = (6 + 10.6 * azar()) * P, y = c.height - (1.5 + 4 * azar()) * P, r = (0.008 + 0.035 * azar() ** 4) * P;
  g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
 }
 const t = new THREE.CanvasTexture(c);
 t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16;
 return t;
}

const toon = (o: THREE.MeshToonMaterialParameters) => new THREE.MeshToonMaterial({ gradientMap: dosTonos(), ...o });

async function dibujar(): Promise<void> {
 await document.fonts.load('100px Mano', 'Paint & Run');
 const lienzo = document.getElementById('lienzo') as HTMLCanvasElement;
 const renderer = new THREE.WebGLRenderer({ canvas: lienzo, antialias: false, preserveDrawingBuffer: true });
 renderer.setPixelRatio(devicePixelRatio); renderer.setSize(1200, 630, false);
 renderer.toneMapping = THREE.NoToneMapping; renderer.shadowMap.enabled = true;
 const escena = new THREE.Scene();
 escena.background = new THREE.Color(TINTA);
 const sol = new THREE.DirectionalLight('#ffffff', 0.55 * Math.PI);
 sol.position.set(-5, 9, 8); sol.castShadow = true; sol.shadow.mapSize.set(4096, 4096);
 Object.assign(sol.shadow.camera, { left: -12, right: 12, top: 10, bottom: -10, near: 1, far: 40 });
 sol.shadow.bias = -0.0003; sol.shadow.normalBias = 0.025;
 escena.add(new THREE.AmbientLight(SOMBRA, Math.PI), sol, sol.target);
 const pon = (g: THREE.BufferGeometry, m: THREE.Material, p: THREE.Vector3Tuple) => { const x = new THREE.Mesh(g, m); x.position.set(...p); x.receiveShadow = true; escena.add(x); return x; };
 // El muro, la acera, el bordillo y la calzada.
 pon(new THREE.PlaneGeometry(MURO.ancho, MURO.alto), new THREE.MeshBasicMaterial({ map: pintarMuro() }), [0, MURO.alto / 2, 0]);
 pon(new THREE.BoxGeometry(40, 0.14, 3.4), toon({ color: SUELO }), [0, -0.07, 1.7]);
 pon(new THREE.PlaneGeometry(40, 12).rotateX(-Math.PI / 2), toon({ color: CALZADA }), [0, -0.14, 9]);

 const antes = escena.children.length;
 const g = Muneco.crear(toon({ color: '#ffffff' }));
 let r = g.next(); while (!r.done) r = g.next();
 const yo = r.value, cosas = figurasDe(yo), R = Math.PI / 2;
 escena.add(yo.grupo);
 // El muñeco a la carrera, con su mochila y la lata en la mano.
 const a = new Animador();
 let pose = a.avanzar({ velocidad: 7, vy: 0, estado: 'suelo', t: 0 }, 0);
 for (let k = 0; k < num('yo', 66); k++) pose = a.avanzar({ velocidad: 7, vy: 0, estado: 'suelo', t: 0 }, 1 / 60);
 yo.poner(pose); yo.colocar([num('x', 3.45), 0, 2.3], R - 0.25);
 yo.llevar('pecho', Object.assign(new THREE.Mesh(cosas.complemento(1)!.geometria, cosas.cosas), { castShadow: true }));
 const lata = new Lata(cosas.cosas);
 lata.sacar(ROJO, 1, true);
 lata.grupo.visible = true; lata.grupo.scale.setScalar(2.1);
 const mano = yo.hueso('manoD');
 mano.updateWorldMatrix(true, false);
 lata.grupo.position.set(0, -0.07, 0).applyMatrix4(mano.matrixWorld); lata.grupo.rotation.set(0, R, -0.25, 'ZYX');
 escena.add(lata.grupo);
 // Los dos policías, con la porra en alto.
 [[num('p1', -0.9), 2.5, num('f1', 70)], [num('p2', -2.75), 1.7, num('f2', 81)]].forEach(([x, z, pasos], i) => {
  const p = new Policia(yo);
  escena.add(p.grupo);
  for (let k = 0; k < pasos; k++) p.poner({ p: [x, z], y: 0, v: [6.5, 0], vy: 0, rumbo: R, estado: 'suelo', t: 0, bufer: 0, porra: i ? 0.55 : num('porra', 0.7), golpe: 0 } as never, 1 / 60);
  p.opacidad(1);
 });
 const gente = escena.children.slice(antes);

 const camara = new THREE.PerspectiveCamera(num('fov', 30), 1200 / 630, 0.2, 200);
 camara.position.set(num('camx', 1.6), num('camy', 1.15), num('camz', 11.6)); camara.lookAt(num('mx', 0), num('my', 2.36), 0);
 escena.updateMatrixWorld(true);
 const contornos = new Contornos(TINTA);
 (contornos as unknown as { composicion: THREE.ShaderMaterial }).composicion.uniforms.thick.value = 2.6;
 contornos.render(renderer, escena, camara, false);
 const foto = copia(lienzo);
 // Solo las figuras, en blanco sobre negro: de ahí sale el filo de pegatina que las despega del muro.
 for (const x of escena.children) if (!gente.includes(x) && !(x instanceof THREE.Light)) x.visible = false;
 escena.background = new THREE.Color('#000'); escena.overrideMaterial = new THREE.MeshBasicMaterial({ color: '#fff' });
 renderer.setRenderTarget(null); renderer.render(escena, camara);
 const mascara = copia(lienzo), m = mascara.getContext('2d')!, px = m.getImageData(0, 0, mascara.width, mascara.height);
 for (let i = 0; i < px.data.length; i += 4) px.data[i + 3] = px.data[i];
 m.putImageData(px, 0, 0);
 const f = foto.getContext('2d')!, dentro = engordar(mascara, 3), figuras = copia(foto), k = figuras.getContext('2d')!;
 k.globalCompositeOperation = 'destination-in'; k.drawImage(dentro, 0, 0);
 f.drawImage(engordar(mascara, 13), 0, 0); f.drawImage(figuras, 0, 0);
 foto.id = 'lienzo'; lienzo.replaceWith(foto);
 document.title = 'lista';
}
function copia(de: HTMLCanvasElement): HTMLCanvasElement {
 const c = document.createElement('canvas'); c.width = de.width; c.height = de.height;
 c.getContext('2d')!.drawImage(de, 0, 0);
 return c;
}
/** La misma silueta, `r` píxeles más gorda. */
function engordar(de: HTMLCanvasElement, r: number): HTMLCanvasElement {
 const c = copia(de), g = c.getContext('2d')!;
 for (let k = 0; k < 48; k++) g.drawImage(de, Math.cos(k / 24 * Math.PI) * r, Math.sin(k / 24 * Math.PI) * r);
 return c;
}
dibujar().catch(e => { document.title = 'error: ' + (e as Error).stack; });
