'use client'

/**
 * La franja que marca una cartelera del HOSPITAL DE DEMOSTRACION.
 *
 * Fija abajo, a todo lo ancho y en el amarillo de los avisos, para que nadie en
 * la sala la confunda con la real. Tapa el pie de la cartelera a proposito: en
 * demostracion el mensaje institucional no importa, el aviso si.
 *
 * Con `alSalir` (el televisor con PIN de demostracion) lleva el boton para
 * volver al PIN; se alcanza con las flechas del control remoto y OK.
 */
import { cn } from '@/lib/ui'

export default function FranjaDemostracion({ alSalir }: { alSalir?: () => void }) {
  return (
    <div
      role="status"
      className={cn(
        'fixed inset-x-0 bottom-0 z-50 flex items-center justify-center gap-[2vmin] bg-amber-400 px-[2vmin] py-[0.9vmin] text-slate-950',
        !alSalir && 'pointer-events-none',
      )}
    >
      <p className="text-[max(1rem,2.4vmin)] font-black tracking-[0.12em]">
        DEMOSTRACIÓN <span className="font-bold tracking-normal">· datos de prueba, no es la sala real</span>
      </p>
      {alSalir ? (
        <button
          type="button"
          onClick={alSalir}
          className="rounded-full bg-slate-950 px-[2vmin] py-[0.6vmin] text-[max(0.9rem,1.9vmin)] font-bold text-white focus:outline focus:outline-[0.5vmin] focus:outline-offset-[0.4vmin] focus:outline-slate-950"
        >
          Salir de la demostración
        </button>
      ) : null}
    </div>
  )
}
