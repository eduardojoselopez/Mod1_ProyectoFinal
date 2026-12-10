// Anuncios para lectores de pantalla
let region = null;
export function anunciar(mensaje) {
  region ??= document.getElementById('anuncios');
  if (!region) return;
  region.textContent = '';
  // El retardo fuerza a los lectores a detectar el cambio aunque el texto se repita
  setTimeout(() => { region.textContent = mensaje; }, 50);
}
