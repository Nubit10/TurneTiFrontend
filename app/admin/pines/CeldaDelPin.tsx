'use client'

/**
 * El PIN de un medico en la tabla. Sin la llave el servidor no lo manda
 * (`pinParaElPanel`): se ve tapado y sin el boton de mostrarlo.
 */
import { Eye, EyeSlash } from '@phosphor-icons/react'
import { Badge } from '@/components/ui/Badge'
import type { PinDelPanel } from '@/lib/consultorio/pin-del-panel'

const PIN_TAPADO = '••••••'
const PIN_SIN_LLAVE = '●●●●●●'

const CLASE_PIN = 'min-w-[5.5rem] font-mono text-base font-semibold tracking-[0.25em] text-slate-900'

export default function CeldaDelPin(props: {
  nombre: string
  pin: PinDelPanel | null
  visible: boolean
  onAlternar: () => void
}) {
  const { nombre, pin, visible, onAlternar } = props
  if (!pin) return <Badge tone="amber">Sin PIN</Badge>
  if (!('pin' in pin)) {
    return (
      <span className={CLASE_PIN} aria-label="PIN oculto">
        {PIN_SIN_LLAVE}
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-2">
      <span className={CLASE_PIN}>{visible ? (pin.pin ?? 'ilegible') : PIN_TAPADO}</span>
      <button
        type="button"
        onClick={onAlternar}
        className="grid h-8 w-8 place-items-center rounded-lg text-slate-500 hover:bg-slate-100"
        aria-label={visible ? `Ocultar el PIN de ${nombre}` : `Ver el PIN de ${nombre}`}
      >
        {visible ? <EyeSlash size={17} /> : <Eye size={17} />}
      </button>
    </span>
  )
}
