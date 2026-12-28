# Patrulla más justa: resultado

Rama local `patrulla-justa`, con `main` (524bae2, con tráfico, teclas y cristales) dentro. Sin push ni despliegue.

## Qué cambia

- **Los policías llegan a cualquier pared.** Si la pared no se ve desde donde para el coche, durante el aviso se busca el camino a pie y lo siguen. No empiezan a rendirse hasta que han mirado ahí. Antes iban en línea recta, se quedaban lejos y a los 8 s se iban mientras seguías pintando.
- **Recargar ya no borra el castigo**, ni abrir otra pestaña. La zona vigilada se guarda con la hora real, así que también corre en la vista aérea. Recargar con la patrulla encima cuenta como que te cojan. También se guarda lo que faltaba para la siguiente patrulla, 10 minutos como mucho.
- **Al salir de «Pintar» con la patrulla encima**, la cámara mira a lo largo de la pared, hacia el lado contrario a ellos: correr hacia delante ya aleja. En un entrante sin salida a los lados, mira hacia fuera.

## Medidas

Con `source/herramientas/simular-patrulla.ts`, que juega sin navegador con el código real.

| | Antes | Ahora |
|---|---|---|
| Paredes donde te quedas quieto y no te cogen nunca | 16 de 347 | 1 de 347 |
| Escapar reaccionando en 1 s (90 huidas, 15 paredes) | 79 % | 79 % |
| Escapar reaccionando en 2 s (90 huidas, 15 paredes) | 36 % | 36 % |

Las 347 son una muestra de todo el barrio, sin contar los patios cerrados, a los que no se llega. Las huidas se midieron antes de traer la zona de pintar variable y el tráfico de `main`; el tráfico no está en el simulador. Aparte, si un coche parado corta el paso a la patrulla y los policías se bajan antes, también llegan: 64 de 64 casos.

## Pendiente, para decidir

- **Una pared sigue siendo segura** (en -23, -28): el coche para a 15 m en línea recta, pero hay que dar 245 m de vuelta. Haría falta elegir la parada por lo que se anda.
- **Cambiar la dirección a otro cruce en plena persecución** (`#/3d/<cruce>`) te saca de allí. Lo ve el revisor en el código; sin probar ni arreglar.
- **Dos pestañas pintando a la vez** siguen teniendo cada una su patrulla.
- **Valores de `ajustes.ts` sin tocar**: `policia.maximo` 30 → 15 y el segundo que se te sigue notando → 0,3 s. Mejor decidirlo jugando.
- **Sin probar en un móvil de verdad.** Además, los tiempos de las pruebas en navegador no valen: el equipo iba muy cargado.
- `cuerpo.test.ts`, «se monta en tareas cortas», mide milisegundos y falla a veces con el equipo cargado. No es de esta rama.
