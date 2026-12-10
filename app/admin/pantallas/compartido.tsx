/**
 * Lo que comparten el panel de televisores real y el de demostracion: como se
 * ve el PIN y como se escriben las fechas.
 */
const formatoFecha = new Intl.DateTimeFormat('es-CO', {
  timeZone: 'America/Bogota',
  day: '2-digit',
  month: 'short',
  hour: '2-digit',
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
  real: 'Los televisores con la app de la sala de espera. Para vincular uno, crea un PIN y escribelo en el televisor con el control remoto, junto con el codigo del negocio: queda conectado para siempre, hasta que lo desvincules.',
  demostracion:
    'Genera un PIN de demostracion y escribelo en un televisor con la app: mostrara el hospital de demostracion, sin quedar vinculado.',
} as const
