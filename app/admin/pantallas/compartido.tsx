/**
 * Lo que comparten el panel de televisores real y el de demostracion: como se
 * ve el PIN y como se escriben las fechas.
 */
const formatoFecha = new Intl.DateTimeFormat('es-CO', {
  timeZone: 'America/Bogota',
  day: '2-digit',
  month: 'short',
  hour: 'numeric',
  minute: '2-digit',
})

export function fechaCorta(iso: string | null) {
  return iso ? formatoFecha.format(new Date(iso)) : '—'
}

/** El PIN en grande, para dictarlo o copiarlo al televisor. */
export function NumeroDePin({ texto }: { texto: string }) {
  return <span className="min-w-[7rem] font-mono text-5xl font-bold tracking-[0.3em] text-slate-900">{texto}</span>
}

/** Que es la pestana de televisores, segun sea la cuenta real o la de demostracion. */
export const DESCRIPCION_TELEVISORES = {
  real: 'Cada piso tiene sus salas de espera y sus televisores, y cada televisor muestra las salas que le marques. Para vincular un televisor, toca «Vincular televisor» y escribe el código que aparece en su pantalla.',
  demostracion:
    'Genera un código de demostración y escríbelo en un televisor con la app: mostrará el hospital de demostración, sin quedar vinculado.',
} as const
