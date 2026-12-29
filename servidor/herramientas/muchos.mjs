// Muchos jugadores a la vez, andando por el mismo cuadro, contra un servidor en marcha (npm run dev, en servidor/).
// Uso: node herramientas/muchos.mjs ws://localhost:8787/malasana --clave local [--cuantos 50] [--segundos 60]
// En Cloudflare gastaría el cupo del día: solo en local.
const args = process.argv.slice(2), opcion = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const url = args[0], clave = opcion('--clave', ''), cuantos = Number(opcion('--cuantos', 50)), segundos = Number(opcion('--segundos', 60));
if (!/^ws:\/\/(localhost|127\.0\.0\.1)[:/]/.test(url ?? '')) { console.error('Solo contra un servidor local: ws://localhost:…/malasana'); process.exit(2); }
const espera = ms => new Promise(r => setTimeout(r, ms));
const cuadros = Object.fromEntries([0, -1, 1].flatMap(a => [0, -1, 1].map(b => [`${a},${b}`, 0])));
const mal = [], tardan = [];
let mandados = 0, recibidos = 0, bytes = 0;

const gente = await Promise.all(Array.from({ length: cuantos }, async (_, i) => {
 const ws = new WebSocket(url, { headers: { origin: 'http://localhost' } }), yo = { ws, cada: 0, van: 0, vistos: new Set() };
 const dice = m => ws.send(JSON.stringify(m));
 await new Promise((si, no) => { ws.onopen = si; ws.onerror = () => no(new Error('no conecta')); });
 ws.onclose = () => { if (!yo.acaba) mal.push(`${i}: se ha cortado`); };
 ws.onmessage = e => {
  const m = JSON.parse(e.data);
  if (m.t === 'fuera') mal.push(`${i}: ${m.motivo}`);
  if (m.t === 'ritmo') yo.cada = m.cada;
  if (m.t === 'ruta') { recibidos++; bytes += e.data.length; yo.vistos.add(m.quien); if (yo.midiendo) tardan.push(Date.now() - m.tramo.at(-6)); }
  if (m.t === 'sefue') yo.vistos.delete(m.quien);
 };
 dice({ t: 'hola', version: 1, secreto: String(i).padStart(22, 'x'), clave });
 dice({ t: 'ver', cuadros });
 yo.manda = () => {
  // diez muestras cada 2 s, como alguien que no para de girar
  const t = Date.now(), n = yo.cada * 5;
  dice({ t: 'ruta', tramo: Array.from({ length: n }, (_, k) => { const s = t - (n - 1 - k) * 200, a = s / 3000 + i; return [s, Math.round(10000 + 3000 * Math.cos(a)), 0, Math.round(10000 + 3000 * Math.sin(a)), Math.round(Math.atan2(Math.sin(a), Math.cos(a)) * 1000), 0]; }).flat() });
  yo.van++; mandados++;
 };
 return yo;
}));
await espera(2000);
const fin = Date.now() + segundos * 1000;
await Promise.all(gente.map(async yo => {
 await espera(Math.random() * 2000);
 yo.midiendo = true;
 while (Date.now() < fin) { if (yo.cada) yo.manda(); await espera((yo.cada || 1) * 1000); }
}));
await espera(500);
const ven = gente.map(g => g.vistos.size);
for (const g of gente) { g.acaba = true; g.ws.close(); }
tardan.sort((a, b) => a - b);
console.log(`${cuantos} jugadores, ${segundos} s: ${mandados} recorridos mandados (${(mandados / cuantos / segundos * 3600).toFixed(0)} por hora y jugador) y ${recibidos} recibidos`);
console.log(`cada uno ve a ${Math.min(...ven)}–${Math.max(...ven)}; llegan en ${tardan[tardan.length >> 1]} ms (p95, ${tardan[Math.floor(tardan.length * 0.95)]}); ${(bytes / cuantos / segundos / 1000).toFixed(1)} KB/s por jugador`);
console.log(mal.length ? `MAL: ${mal.length}\n${mal.slice(0, 10).join('\n')}` : 'sin errores');
process.exit(mal.length ? 1 : 0);
