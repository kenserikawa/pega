// Cuánto cuesta el dibujo del suelo y la noche, en la misma página y con el mismo fotograma (el juego, congelado): alterna los materiales y compara medianas,
// así importa poco lo que esté haciendo el ordenador a la vez. `colorSinEstorbos` es el decil más rápido: lo que hagan otros programas con la tarjeta solo puede sumar. Desde source/: node herramientas/rendimiento.mjs [--movil] --parametros noche=1 --pose x,z,rumbo --consulta herramientas/atmosfera-ab.js
const e = estrato, M = __m, SUELOS = ['calzada', 'suelo', 'peatonal', 'cebra'], SEGUNDOS = 22, CUADROS = 5;
const cuadro = () => new Promise(r => requestAnimationFrame(() => { e.pedirDibujo(); r(); }));
const pose = { p: [...e.calleActual.p], rumbo: e.calleActual.rumbo };
// Sin el sombreador del suelo: el material de antes (al clonar no se copia onBeforeCompile).
const lisos = new Map(SUELOS.map(k => { const m = e.materiales[k].clone(); m.gradientMap = e.materiales[k].gradientMap; return [e.materiales[k], m]; })), deVuelta = new Map([...lisos].map(([a, b]) => [b, a]));
const poner = mapa => { for (const x of e.grafico.ciudad) x.material = mapa.get(x.material) ?? x.material; };
const CASOS = {
 // Con la noche ya puesta, ponerNoche no hace nada: por eso las farolas se encienden y se apagan aquí a mano.
 antes: () => { e.ponerNoche(false); poner(lisos); },
 pavimento: () => { poner(deVuelta); e.ponerNoche(false); },
 noche: () => { poner(deVuelta); e.ponerNoche(true); e.farolas.malla.visible = true; },
 'noche sin farolas': () => { poner(deVuelta); e.ponerNoche(true); e.farolas.malla.visible = false; },
};
const mediana = l => l.sort((a, b) => a - b)[l.length >> 1], d = x => Math.round(x * 1000) / 1000, salida = {};
for (const [vista, cabeceo] of [['de frente', 0], ['mirando al suelo', -0.9]]) {
 e.calle(pose, cabeceo);
 await new Promise(r => setTimeout(r, 1500));
 e.congelar(true);
 const gpu = {}, color = {}, dibujos = {}, rondas = [];
 for (let r = 0, t0 = performance.now(); performance.now() - t0 < SEGUNDOS * 1000; r++) for (const n of r % 2 ? Object.keys(CASOS) : Object.keys(CASOS).reverse()) {
  if (n === (r % 2 ? 'antes' : Object.keys(CASOS).at(-1))) rondas.push({});
  CASOS[n]();
  for (let i = 0; i < 2; i++) await cuadro();
  M.empezar();
  for (let i = 0; i < CUADROS; i++) await cuadro();
  const c = M.cuadros; M.cuadros = null;
  for (let i = 0; i < 3; i++) await cuadro(); // que lleguen los tiempos de la tarjeta
  const suyos = c.filter(x => x.gpu.color).map(x => x.gpu.color);
  if (suyos.length) rondas.at(-1)[n] = mediana(suyos);
  for (const x of c) if (x.gpu.color && x.gpu.normales) { (color[n] ??= []).push(x.gpu.color); (gpu[n] ??= []).push(Object.values(x.gpu).reduce((a, b) => a + b, 0)); dibujos[n] = Object.values(x.dibujos).reduce((a, b) => a + b, 0); }
 }
 e.congelar(false);
 // Lo que cuesta de más: la diferencia con «antes» en cada ronda, y de todas la mediana y los cuartiles.
 const mas = n => { const l = rondas.filter(x => x[n] && x.antes).map(x => x[n] - x.antes).sort((a, b) => a - b); return [0.25, 0.5, 0.75].map(q => d(l[Math.floor(q * l.length)])); };
 salida[vista] = Object.fromEntries(Object.keys(CASOS).map(n => [n, { cuadros: gpu[n].length, gpu: d(mediana(gpu[n])), color: d(mediana(color[n])), colorSinEstorbos: d(color[n].sort((a, b) => a - b)[Math.floor(color[n].length / 10)]), masQueAntes: mas(n), dibujos: dibujos[n] }]));
}
return Object.entries(salida).map(([v, x]) => `${v}\n${Object.entries(x).map(([n, y]) => `  ${n}: ${JSON.stringify(y)}`).join("\n")}`).join("\n");
