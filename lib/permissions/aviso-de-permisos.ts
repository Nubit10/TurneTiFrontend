/**
 * El aviso, dentro del navegador, de que el Backend nego algo por permisos
 * (403). Lo dispara `lib/api/cliente.ts` y lo escucha `PermisosAlDia`, que
 * vuelve a leer el menu: puede que el administrador acabe de cambiarlos.
 */
const EVENTO = 'turnos:permiso-negado'

export function avisarPermisoNegado(): void {
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') window.dispatchEvent(new Event(EVENTO))
}

/** Devuelve con que dejar de escuchar. */
export function alNegarseUnPermiso(hacer: () => void): () => void {
  window.addEventListener(EVENTO, hacer)
  return () => window.removeEventListener(EVENTO, hacer)
}
