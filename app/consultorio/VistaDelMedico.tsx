'use client'

/**
 * La vista del medico (SPEC-45), sin red: recibe el escritorio y las
 * acciones. La usan `ConsultorioClient` (contra el Backend) y la muestra sin
 * Backend (`/muestra-consultorio`).
 *
 * Atajos: S llama al siguiente (o termina y llama), R repite el llamado,
 * A termina la consulta, N "no se presento". No actuan escribiendo en un
 * campo, con una ventana abierta ni con Ctrl/Alt/Cmd.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { EscritorioDelBackend } from '@/lib/contratos/consultorio-del-medico'
import type { NegocioDelMedico } from '@/lib/consultorio/pin-nuevo'
import { CabeceraDelMedico, LugarDelMedico, type ConexionDelMedico } from './CabeceraDelMedico'
import { PacienteEnConsulta, type AccionesEnConsulta } from './PacienteEnConsulta'
import { EnviadasPorAdmisiones, PacientesDeHoy, type AccionesDeLaFila } from './PacientesDeHoy'

export type AccionesDelMedico = AccionesEnConsulta & AccionesDeLaFila & { salir: () => void }

/** La hora de ahora, al minuto: para "Esperando hace 12 min". */
function useAhora(): number {
  const [ahora, setAhora] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setAhora(Date.now()), 30_000)
    return () => clearInterval(id)
  }, [])
  return ahora
}

function escribiendo(objetivo: EventTarget | null): boolean {
  if (!(objetivo instanceof HTMLElement)) return false
  return objetivo.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(objetivo.tagName)
}

function useAtajos(escritorio: EscritorioDelBackend, ocupado: boolean, acciones: AccionesDelMedico) {
  const ultimo = useRef({ escritorio, ocupado, acciones })
  useEffect(() => {
    ultimo.current = { escritorio, ocupado, acciones }
  })
  useEffect(() => {
    function alTeclear(evento: KeyboardEvent) {
      if (evento.repeat || evento.ctrlKey || evento.altKey || evento.metaKey || escribiendo(evento.target)) return
      if (document.querySelector('[role="dialog"]')) return
      const { escritorio: e, ocupado: o, acciones: a } = ultimo.current
      if (o) return
      const tecla = evento.key.toLowerCase()
      const actual = e.currentTicket
      const apagado = e.outOfUse !== null
      let accion: (() => void) | null = null
      if (tecla === 's' && !apagado && e.queue.length > 0) accion = a.llamarSiguiente
      else if (tecla === 'r' && actual && !apagado) accion = a.repetir
      else if (tecla === 'a' && actual) accion = a.terminar
      else if (tecla === 'n' && actual) accion = a.noSePresento
      if (!accion) return
      evento.preventDefault()
      accion()
    }
    window.addEventListener('keydown', alTeclear)
    return () => window.removeEventListener('keydown', alTeclear)
  }, [])
}

export function VistaDelMedico({
  escritorio,
  negocio,
  conexion,
  ocupado,
  acciones,
  avisos,
  sinLeerDeSoporte,
}: {
  escritorio: EscritorioDelBackend
  negocio: NegocioDelMedico | null
  conexion: ConexionDelMedico
  ocupado: boolean
  acciones: AccionesDelMedico
  /** Fuera de uso, error de lectura, cierres sin red. */
  avisos?: ReactNode
  sinLeerDeSoporte?: number
}) {
  const ahora = useAhora()
  useAtajos(escritorio, ocupado, acciones)

  return (
    <div className="min-h-screen" style={{ backgroundColor: '#F6F6F4' }}>
      <CabeceraDelMedico escritorio={escritorio} negocio={negocio} alSalir={acciones.salir} sinLeer={sinLeerDeSoporte} />
      <main className="mx-auto max-w-[1520px] space-y-4 px-4 py-4 md:px-7 md:py-5">
        <LugarDelMedico escritorio={escritorio} conexion={conexion} />
        {avisos}
        <PacienteEnConsulta escritorio={escritorio} ahora={ahora} ocupado={ocupado} acciones={acciones} />
        <EnviadasPorAdmisiones escritorio={escritorio} ahora={ahora} ocupado={ocupado} acciones={acciones} />
        <PacientesDeHoy escritorio={escritorio} ahora={ahora} ocupado={ocupado} acciones={acciones} />
        <p className="hidden pb-2 text-center text-xs text-slate-400 lg:block">
          Atajos: <kbd className="font-sans font-semibold">S</kbd> llamar al siguiente · <kbd className="font-sans font-semibold">R</kbd> repetir llamado ·{' '}
          <kbd className="font-sans font-semibold">A</kbd> marcar como atendido · <kbd className="font-sans font-semibold">N</kbd> no se presentó
        </p>
      </main>
    </div>
  )
}
