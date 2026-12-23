/**
 * Quien ve la seccion «Simulación» (SPEC-62): los usuarios escritos en
 * `TURNOS_USUARIOS_DE_PRUEBA`, separados por comas. Sin la variable, nadie.
 *
 * Se resuelve en el servidor (`lib/auth.ts`) en cada lectura de la sesion: al
 * navegador solo le llega si o no.
 *
 * TypeScript puro. Pruebas en `tests/simulacion.test.mjs`.
 */

const limpio = (usuario: string) => usuario.trim().toLocaleLowerCase('es')

export function esUsuarioDePrueba(usuario: string | null | undefined, lista: string | null | undefined): boolean {
  const buscado = limpio(usuario ?? '')
  return buscado !== '' && (lista ?? '').split(',').some((uno) => limpio(uno) === buscado)
}
