/**
 * Sesiones del personal cerradas a mano (boton "Cerrar sesion").
 *
 * El token de sesion es un JWT: borrar la cookie no lo invalida, y una copia
 * (otro navegador, un respaldo del perfil) seguia entrando hasta vencer. Al
 * cerrar sesion su `jti` entra aqui y el callback `jwt` lo rechaza.
 *
 * EN MEMORIA, Y CON SU LIMITE: hay una sola instancia en la VPS y esta lista es
 * la que se consulta en cada peticion. La respalda la tabla
 * `sesiones_revocadas` (ver `revocados-persistentes.ts`), que la vuelve a
 * llenar tras un reinicio. Cada entrada se olvida al vencer el token que
 * revoca, y la lista tiene techo para no crecer sin fin.
 */
const TECHO_POR_DEFECTO = 10_000

export interface ListaDeRevocados {
  revocar(jti: string, hasta: number, ahora: number): void
  contiene(jti: string, ahora: number): boolean
  tamano(): number
}

export function crearListaDeRevocados(techo = TECHO_POR_DEFECTO): ListaDeRevocados {
  const vencen = new Map<string, number>()

  function olvidarVencidos(ahora: number) {
    for (const [jti, hasta] of vencen) if (hasta <= ahora) vencen.delete(jti)
  }

  // Map conserva el orden de entrada: lo primero que sale es lo mas viejo.
  function hacerEspacio() {
    while (vencen.size >= techo) {
      const masViejo = vencen.keys().next().value
      if (masViejo === undefined) return
      vencen.delete(masViejo)
    }
  }

  return {
    revocar(jti, hasta, ahora) {
      olvidarVencidos(ahora)
      hacerEspacio()
      vencen.set(jti, hasta)
    },
    contiene(jti, ahora) {
      const hasta = vencen.get(jti)
      return hasta !== undefined && hasta > ahora
    },
    tamano: () => vencen.size,
  }
}

declare global {
  var __turnosSesionesRevocadas: ListaDeRevocados | undefined
}

// En `globalThis`: el proxy y las rutas pueden cargar este modulo por separado
// y una lista a medias dejaria pasar el token por la otra puerta.
const revocadas: ListaDeRevocados = globalThis.__turnosSesionesRevocadas ?? crearListaDeRevocados()
globalThis.__turnosSesionesRevocadas = revocadas

export function revocarSesion(jti: string, hasta: number): void {
  revocadas.revocar(jti, hasta, Date.now())
}

export function estaRevocada(jti: string): boolean {
  return revocadas.contiene(jti, Date.now())
}
