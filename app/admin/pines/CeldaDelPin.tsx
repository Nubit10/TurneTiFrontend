'use client'

/**
 * El PIN de un medico en la tabla. Sin la llave el servidor no lo manda
 * (`pinParaElPanel`): se ve tapado y sin el boton de mostrarlo.
 */
import { Eye, EyeSlash } from '@phosphor-icons/react'
import type { PinDelPanel } from '@/lib/consultorio/pin-del-panel'

/** Tapado con la forma de su PIN: `•••-••••••` el nuevo (SPEC-40), `••••••` el viejo. */
const tapado = (pin: PinDelPanel) => (pin.formato === 'v1' ? '••••••' : '•••-••••••')
const PIN_SIN_LLAVE = '●●●-●●●●●●'

const CLASE_PIN = 'min-w-[7.5rem] font-mono text-base font-semibold tracking-[0.08em] text-slate-900'

export default function CeldaDelPin(props: {
  nombre: string
  pin: PinDelPanel | null
  visible: boolean
  onAlternar: () => void
}) {
  const { nombre, pin, visible, onAlternar } = props
  if (!pin) return <span className="text-sm font-medium text-slate-400">Sin asignar</span>
  if (!('pin' in pin)) {
    return (
      <span className={CLASE_PIN} aria-label="PIN oculto">
        {PIN_SIN_LLAVE}
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-2">
      <span className={CLASE_PIN}>{visible ? (pin.pin ?? 'ilegible') : tapado(pin)}</span>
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
