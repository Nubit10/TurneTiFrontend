/**
 * Lee del navegador lo que `sePuedeRecargarSola` necesita saber: si hay un
 * dialogo abierto, una peticion en curso, el foco en un campo de texto, un
 * formulario con datos sin guardar y cuanto hace del ultimo clic o tecla.
 *
 * Un campo cuenta como "sin guardar" desde que se escribe en el hasta que su
 * formulario se envia o el servidor acepta un cambio, mientras siga en la
 * pantalla y no este vacio. Los buscadores no cuentan: no guardan nada.
 * Ante la duda, no se recarga: se queda la franja con "Actualizar".
 */
import { alGuardarseLosDatos, hayPeticionEnCurso } from './actividad'
import type { EstadoDeLaPantalla } from './reglas-version'

const SELECTOR_DIALOGO = '[role="dialog"], [role="alertdialog"], [aria-modal="true"], dialog[open]'
const TIPOS_QUE_NO_SON_TEXTO = new Set(['button', 'submit', 'reset', 'checkbox', 'radio', 'range', 'color', 'file', 'image', 'hidden'])

let ultimaInteraccionEn = Date.now()

type Campo = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement

const editados = new Set<Campo>()

function esCampo(elemento: EventTarget | null): elemento is Campo {
  return elemento instanceof HTMLInputElement || elemento instanceof HTMLTextAreaElement || elemento instanceof HTMLSelectElement
}

function esBuscador(campo: Campo): boolean {
  return (campo instanceof HTMLInputElement && campo.type === 'search') || campo.getAttribute('role') === 'searchbox'
}

function esCampoDeTexto(elemento: Element | null): boolean {
  if (elemento instanceof HTMLTextAreaElement) return true
  if (elemento instanceof HTMLInputElement) return !TIPOS_QUE_NO_SON_TEXTO.has(elemento.type)
  return elemento instanceof HTMLElement && elemento.isContentEditable
}

function tieneDatos(campo: Campo): boolean {
  if (campo instanceof HTMLInputElement && (campo.type === 'checkbox' || campo.type === 'radio')) return true
  if (campo instanceof HTMLInputElement && campo.type === 'file') return (campo.files?.length ?? 0) > 0
  return campo.value !== ''
}

function anotarInteraccion() {
  ultimaInteraccionEn = Date.now()
}

function anotarEdicion(evento: Event) {
  if (esCampo(evento.target) && !esBuscador(evento.target)) editados.add(evento.target)
}

function soltarLosDelFormulario(evento: Event) {
  const formulario = evento.target
  if (!(formulario instanceof HTMLFormElement)) return
  for (const campo of [...editados]) if (formulario.contains(campo)) editados.delete(campo)
}

/** Empieza a mirar la pantalla; devuelve con que dejar de mirarla. */
export function mirarLaPantalla(): () => void {
  const soltarGuardado = alGuardarseLosDatos(() => editados.clear())
  document.addEventListener('pointerdown', anotarInteraccion, true)
  document.addEventListener('keydown', anotarInteraccion, true)
  document.addEventListener('input', anotarEdicion, true)
  document.addEventListener('change', anotarEdicion, true)
  document.addEventListener('submit', soltarLosDelFormulario, true)
  return () => {
    soltarGuardado()
    for (const tipo of ['pointerdown', 'keydown'] as const) document.removeEventListener(tipo, anotarInteraccion, true)
    for (const tipo of ['input', 'change'] as const) document.removeEventListener(tipo, anotarEdicion, true)
    document.removeEventListener('submit', soltarLosDelFormulario, true)
  }
}

function hayFormularioSinGuardar(): boolean {
  return [...editados].some((campo) => campo.isConnected && tieneDatos(campo))
}

export function leerEstadoDeLaPantalla(): EstadoDeLaPantalla {
  return {
    dialogoAbierto: document.querySelector(SELECTOR_DIALOGO) !== null,
    peticionEnCurso: hayPeticionEnCurso(),
    escribiendo: esCampoDeTexto(document.activeElement),
    formularioSinGuardar: hayFormularioSinGuardar(),
    msSinInteraccion: Date.now() - ultimaInteraccionEn,
  }
}
