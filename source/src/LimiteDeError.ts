// Si la calle 3D no llega a cargarse (sin conexión, esm.sh caído, un hash que no cuadra) o falla al montarse,
// se dice en pantalla en vez de dejar la página en blanco. Va en el paquete principal, no en el trozo 3D.
import React from 'react';

type Props = { children?: React.ReactNode };
type Estado = { fallo: boolean };

export class LimiteDeError extends React.Component<Props, Estado> {
 state: Estado = { fallo: false };

 static getDerivedStateFromError(): Estado {
  return { fallo: true };
 }

 componentDidCatch(error: unknown) {
  console.error('Estrato: no se pudo cargar la calle 3D', error);
 }

 render(): React.ReactNode {
  if (!this.state.fallo) return this.props.children;
  const h = React.createElement;
  // Un import fallido queda guardado por React.lazy: reintentar es volver a cargar la página.
  return h('div', { className: 'calle' },
   h('div', { className: 'calle-mensaje', role: 'alert' },
    h('p', null, 'No se pudo cargar la calle 3D. Comprueba tu conexión e inténtalo de nuevo.'),
    h('button', { className: 'calle-boton', type: 'button', onClick: () => location.reload() }, 'Reintentar'),
    ' ',
    h('a', { className: 'calle-boton', href: '#/' }, 'Volver al mapa')));
 }
}
