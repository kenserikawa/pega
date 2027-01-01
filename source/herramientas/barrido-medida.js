// Cuánto tarda en salir cada fotograma al cambiar entre el día y la noche desde la pausa: los dos primeros cambios y los siguientes. Desde source/: node herramientas/rendimiento.mjs [--movil] --consulta herramientas/barrido-medida.js
Object.defineProperty(MediaQueryList.prototype, 'matches', { get: () => false }); // esta herramienta pide reducir el movimiento
const espera = ms => new Promise(r => setTimeout(r, ms)), boton = t => [...document.querySelectorAll('button')].find(b => b.offsetParent && `${b.textContent}|${b.ariaLabel}`.includes(t)), salida = {};
const fotogramas = async ms => { const l = []; let a = performance.now(); const fin = a + ms; while (a < fin) { const b = await new Promise(requestAnimationFrame); l.push(b - a); a = b; } return l.slice(1); };
const resumen = l => { const o = [...l].sort((a, b) => a - b), d = x => Math.round(x * 10) / 10; return { fotogramas: l.length, p50: d(o[o.length >> 1]), p95: d(o[Math.floor(o.length * 0.95)]), peor: d(o.at(-1)) }; };
salida['jugando, para comparar'] = resumen(await fotogramas(1600));
boton('Menú').click();
await espera(1200);
salida['en pausa, sin cambiar'] = resumen(await fotogramas(1600));
for (const n of ['1.º, a noche', '2.º, a día', '3.º, a noche', '4.º, a día']) {
 const programas = estrato.renderer.info.programs.length;
 boton('Hacer de').click();
 salida[n] = { ...resumen(await fotogramas(1700)), programasNuevos: estrato.renderer.info.programs.length - programas, quedan: document.querySelectorAll('.calle-barrido').length };
 await espera(400);
}
return salida;
