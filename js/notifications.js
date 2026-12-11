const clases = { popup: 'bm-alerta', confirmButton: 'btn btn--primario', cancelButton: 'btn' };

export const disponible = () => typeof globalThis.Swal?.fire === 'function';

async function mostrar(icon, titleText, { texto, etiqueta = 'Aceptar', confirmar = false, peligro = false, foco = document.activeElement } = {}) {
  if (!disponible()) return { isConfirmed: confirmar && window.confirm([titleText, texto].filter(Boolean).join('\n')) };
  let finalizar;
  const cerrado = new Promise(resolve => { finalizar = resolve; });
  const resultado = await globalThis.Swal.fire({
    icon, titleText, text: texto, confirmButtonText: etiqueta, cancelButtonText: 'Cancelar',
    position: 'center', toast: false, showCancelButton: confirmar, focusCancel: peligro,
    customClass: peligro ? { ...clases, confirmButton: 'btn btn--destructivo' } : clases,
    buttonsStyling: false, allowOutsideClick: !confirmar && icon === 'success',
    timer: icon === 'success' ? 1800 : undefined, timerProgressBar: icon === 'success',
    showClass: { popup: 'bm-alerta-entrada', backdrop: 'bm-fondo-entrada' },
    hideClass: { popup: 'bm-alerta-salida', backdrop: 'bm-fondo-salida' },
    returnFocus: false, didDestroy: finalizar,
  });
  // El diálogo nativo puede abrirse otra vez cuando termine la animación y se retire el popup.
  await cerrado;
  if (foco?.isConnected && !globalThis.Swal?.isVisible()) foco.focus();
  return resultado;
}

export const exito = (titulo, opciones) => mostrar('success', titulo, opciones);
export const error = (titulo, opciones) => mostrar('error', titulo, opciones);
export const advertencia = (titulo, opciones) => mostrar('warning', titulo, opciones);
export const informar = (titulo, opciones) => mostrar('info', titulo, opciones);
export const confirmar = (titulo, opciones) => mostrar(opciones?.peligro ? 'warning' : 'question', titulo, { ...opciones, confirmar: true });
