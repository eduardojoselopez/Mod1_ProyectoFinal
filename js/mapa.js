// Panel de mapa: muestra las sucursales con el embed de Google Maps (sin API key).
// Solo se envían coordenadas públicas a Google; nunca datos del usuario (RNF-010).
import { h, vaciar } from './ui.js';
import { anunciar } from './a11y.js';

const BASE_EMBED = 'https://www.google.com/maps';
const centro = { lat: -17.3895, lng: -66.1568 }; // Cochabamba

const urlEmbed = (lat, lng, z) => `${BASE_EMBED}?q=${lat},${lng}&z=${z}&hl=es&output=embed`;
const urlAbrir = (lat, lng) => `${BASE_EMBED}/search/?api=1&query=${lat},${lng}`;

export function iniciarMapa({ select, iframe, detalle, sucursales }) {
  vaciar(select);
  select.append(
    h('option', { value: '', texto: 'Cochabamba (vista general)' }),
    ...sucursales.map((s) => h('option', { value: s.sucursal_id, texto: `${s.nombre.replace('BotaniMarket ', '')} — ${s.zona}` })));

  const mostrar = (id, anuncio = false) => {
    const s = sucursales.find((x) => x.sucursal_id === id);
    vaciar(detalle);
    if (!s) {
      iframe.src = urlEmbed(centro.lat, centro.lng, 11);
      detalle.append(h('p', { class: 'nota', texto: `${sucursales.length} sucursales en Cochabamba. Elige una para ver su ubicación.` }));
      return;
    }
    iframe.src = urlEmbed(s.lat, s.lng, 16);
    detalle.append(
      h('h3', { class: 'mapa__nombre', texto: s.nombre }),
      h('dl', { class: 'mapa__datos' },
        h('dt', { texto: 'Dirección' }), h('dd', { texto: `${s.direccion}, ${s.zona}` }),
        h('dt', { texto: 'Teléfono' }), h('dd', { texto: s.telefono }),
        h('dt', { texto: 'Horario' }), h('dd', { texto: s.horario })),
      h('a', { class: 'btn', href: urlAbrir(s.lat, s.lng), target: '_blank', rel: 'noopener noreferrer', texto: 'Abrir en Google Maps ↗' }));
    if (anuncio) anunciar(`Mostrando ${s.nombre} en el mapa.`);
  };

  select.addEventListener('change', () => mostrar(select.value, true));
  mostrar('');
}
