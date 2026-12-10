/**
 * Lee un flujo SSE por trozos (como llegan de `fetch`) y entrega cada mensaje
 * completo. TypeScript puro: sin red ni React.
 *
 * Sigue la norma de `text/event-stream`: lineas separadas por `\n`, `\r\n` o
 * `\r`; una linea en blanco cierra el mensaje; `:` al inicio es comentario;
 * `id`, `data` y `retry` son los campos que importan. El `id` se recuerda
 * entre mensajes (es el "ultimo id" que se manda al reconectar).
 */

export interface MensajeSse {
  /** El ultimo `id` recibido hasta este mensaje, o `null` si nunca llego uno. */
  id: string | null
  datos: string
}

export interface LectorSse {
  leer(trozo: string): void
}

export function crearLectorSse(alMensaje: (mensaje: MensajeSse) => void, alReintento?: (ms: number) => void): LectorSse {
  let pendiente = ''
  let datos: string[] = []
  let ultimoId: string | null = null

  function cerrarMensaje() {
    if (datos.length === 0) return
    const mensaje = { id: ultimoId, datos: datos.join('\n') }
    datos = []
    alMensaje(mensaje)
  }

  function procesarLinea(linea: string) {
    if (linea === '') return cerrarMensaje()
    if (linea.startsWith(':')) return
    const dosPuntos = linea.indexOf(':')
    const campo = dosPuntos === -1 ? linea : linea.slice(0, dosPuntos)
    let valor = dosPuntos === -1 ? '' : linea.slice(dosPuntos + 1)
    if (valor.startsWith(' ')) valor = valor.slice(1)
    if (campo === 'data') datos.push(valor)
    else if (campo === 'id' && !valor.includes('\0')) ultimoId = valor
    else if (campo === 'retry' && /^\d+$/.test(valor)) alReintento?.(Number(valor))
  }

  return {
    leer(trozo: string) {
      pendiente += trozo
      let inicio = 0
      for (let i = 0; i < pendiente.length; i++) {
        const caracter = pendiente[i]
        if (caracter !== '\n' && caracter !== '\r') continue
        // Un `\r` al final del trozo puede ser la mitad de un `\r\n`: se espera al siguiente.
        if (caracter === '\r' && i === pendiente.length - 1) break
        procesarLinea(pendiente.slice(inicio, i))
        if (caracter === '\r' && pendiente[i + 1] === '\n') i++
        inicio = i + 1
      }
      pendiente = pendiente.slice(inicio)
    },
  }
}
