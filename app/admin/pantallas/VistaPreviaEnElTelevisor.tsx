'use client'

/**
 * "Ver en pantalla completa" (SPEC-35): el televisor como quedaria con lo que
 * se esta editando (diseño, videos e imagenes, aunque no este guardado),
 * dibujado con la MISMA cartelera de `/tv` y turnos de ejemplo. Las columnas,
 * abreviaturas y fondo son los de Ajustes → Cartelera (se leen al abrir): si el
 * hospital deja solo Paciente y N.º, asi se ve. No guarda nada. Abajo, una
 * franja deja cambiar cuantos turnos se ven, probar nombres largos y cerrar
 * (tambien con Esc).
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { X } from '@phosphor-icons/react'
import Cartelera from '@/app/pantalla/Cartelera'
import { casillasDeEjemplo } from '@/lib/turnos/casillas-de-ejemplo'
import { CONFIGURACION_INICIAL } from '@/lib/turnos/configuracion-inicial'
import { useCarteleraDelNegocio } from '@/app/admin/ajustes/useCarteleraDelNegocio'
import type { PantallaDelTelevisor } from '@/lib/pantallas/salas-del-backend'
import type { Resaltes } from '@/lib/turnos/pantalla-tv'
import { cn } from '@/lib/ui'

const CANTIDADES = [3, 6, 8, 9, 10, 12, 14] as const

export default function VistaPreviaEnElTelevisor({ pantalla, onClose }: { pantalla: PantallaDelTelevisor; onClose: () => void }) {
  const [cantidad, setCantidad] = useState<number>(6)
  const [largos, setLargos] = useState(false)
  // Lo guardado en Ajustes → Cartelera. Mientras llega (o si falla), las columnas de fabrica.
  const { cartelera } = useCarteleraDelNegocio()
  const configuracion = useMemo(
    () =>
      cartelera
        ? { ...CONFIGURACION_INICIAL, columnasCartelera: cartelera.columnas, abreviaturas: cartelera.abreviaturas, fondoPantalla: cartelera.fondo }
        : CONFIGURACION_INICIAL,
    [cartelera],
  )
  const [hora, setHora] = useState<string | null>(null)
  const franja = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const ponerHora = () => setHora(new Date().toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' }))
    ponerHora()
    const id = setInterval(ponerHora, 30_000)
    // En captura y sin seguir: Esc cierra solo la vista previa, no el editor de debajo.
    // Tab da la vuelta entre los botones de la franja (el editor de debajo no lo atrapa).
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onClose()
        return
      }
      if (e.key !== 'Tab') return
      e.stopPropagation()
      const botones = Array.from(franja.current?.querySelectorAll<HTMLButtonElement>('button') ?? [])
      if (!botones.length) return
      const actual = botones.indexOf(document.activeElement as HTMLButtonElement)
      const siguiente = actual === -1 ? 0 : (actual + (e.shiftKey ? -1 : 1) + botones.length) % botones.length
      e.preventDefault()
      botones[siguiente].focus()
    }
    window.addEventListener('keydown', alTeclear, true)
    const antes = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      clearInterval(id)
      window.removeEventListener('keydown', alTeclear, true)
      document.body.style.overflow = antes
    }
  }, [onClose])

  const casillas = casillasDeEjemplo(cantidad, largos, false)
  const ultimo = casillas.filter((c) => c.turnoId).at(-1)?.moduloId ?? null
  const resaltes: Resaltes = { ultimo, contador: 1, resaltados: new Set(ultimo ? [ultimo] : []), nuevos: new Set(ultimo ? [ultimo] : []) }

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={`Vista previa de ${pantalla.nombre}`} className="fixed inset-0 bg-slate-900" style={{ zIndex: 200 }}>
      <Cartelera
        pantallaDelTelevisor={pantalla}
        casillas={casillas}
        configuracion={configuracion}
        resaltes={resaltes}
        hora={hora}
        conexion="en-vivo"
        mensajeSinLlamados="Aún no se ha llamado ningún turno."
        controles={null}
      />
      <div
        ref={franja}
        // En linea a proposito: queda encima de la cartelera, que pinta en vmin y capas propias.
        style={{ zIndex: 210, bottom: 16, background: 'rgba(15, 23, 42, 0.88)' }}
        className="fixed left-1/2 flex -translate-x-1/2 items-center gap-3 rounded-full py-1.5 pl-4 pr-1.5 text-sm text-white shadow-xl backdrop-blur"
      >
        <span className="whitespace-nowrap font-semibold">Vista previa · {pantalla.nombre}</span>
        {pantalla.publicidad ? (
          <span className="whitespace-nowrap text-white/70">Pantalla de publicidad: sin turnos</span>
        ) : (
          <>
            <span className="hidden whitespace-nowrap text-white/70 sm:inline">con turnos de ejemplo</span>
            <span className="flex items-center gap-1 rounded-full bg-white/10 p-0.5" role="group" aria-label="Cuántos turnos de ejemplo">
              {CANTIDADES.map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-pressed={cantidad === n}
                  aria-label={`${n} turnos`}
                  onClick={() => setCantidad(n)}
                  className={cn('rounded-full px-2.5 py-1 text-xs font-semibold transition', cantidad === n ? 'bg-white text-slate-900' : 'text-white/80 hover:text-white')}
                >
                  {n}
                </button>
              ))}
              <span className="pr-2 text-xs text-white/70">turnos</span>
            </span>
            <button
              type="button"
              aria-pressed={largos}
              onClick={() => setLargos((v) => !v)}
              className={cn('whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold transition', largos ? 'bg-white text-slate-900' : 'bg-white/10 text-white/85 hover:text-white')}
            >
              Nombres largos
            </button>
          </>
        )}
        <button
          type="button"
          onClick={onClose}
          autoFocus
          className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-bold text-slate-900 transition hover:bg-slate-100"
        >
          <X size={14} weight="bold" aria-hidden /> Cerrar
        </button>
      </div>
    </div>,
    document.body,
  )
}
