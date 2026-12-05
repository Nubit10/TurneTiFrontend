'use client'

/**
 * Aviso al administrador: un consultorio sin red dejo un cierre ("Atendido" /
 * "No se presentó") que lleva mas de diez minutos sin llegar. El turno quedo
 * con el cierre automatico; hay que revisarlo con el medico. Ver
 * `lib/consultorio/cierres-sin-registrar.ts`.
 *
 * Va en "Turnos en curso" porque es la primera pantalla del administrador al
 * entrar. Se relee cada minuto: el aviso nace por tiempo, no por un evento.
 */
import { useCallback, useEffect, useState } from 'react'
import { Warning } from '@phosphor-icons/react'
import { Button } from '@/components/ui/Button'
import { toast } from '@/components/ui/toast'
import { mensajeDeError, pedir } from '@/lib/api/cliente'
import { horaColombiana } from '@/app/pantalla/Reloj'
import type { TipoDeCierrePendiente } from '@/lib/consultorio/cierres-sin-registrar'

interface AvisoDeCierre {
  turnoId: string
  codigo: string
  tipo: TipoDeCierrePendiente
  encoladoEn: string
  medico: string
  consultorio: string | null
}

const URL_AVISOS = '/api/turnos/cierres-sin-registrar'
const MS_ENTRE_LECTURAS = 60_000
const NOMBRE_DEL_CIERRE: Record<TipoDeCierrePendiente, string> = { atendido: 'Atendido', ausente: 'No se presentó' }

function useAvisosDeCierres() {
  const [avisos, setAvisos] = useState<AvisoDeCierre[]>([])
  const leer = useCallback(async () => {
    try {
      setAvisos((await pedir<{ avisos: AvisoDeCierre[] }>(URL_AVISOS)).avisos)
    } catch {
      // Se reintenta en la proxima lectura; el tablero no se llena de errores por esto.
    }
  }, [])
  useEffect(() => {
    void leer()
    const id = setInterval(() => void leer(), MS_ENTRE_LECTURAS)
    return () => clearInterval(id)
  }, [leer])
  const descartar = useCallback(async (aviso: AvisoDeCierre) => {
    try {
      await pedir(`${URL_AVISOS}?turnoId=${encodeURIComponent(aviso.turnoId)}`, { method: 'DELETE' })
      setAvisos((actuales) => actuales.filter((a) => a.turnoId !== aviso.turnoId))
    } catch (error) {
      toast.error('No se pudo descartar el aviso', mensajeDeError(error))
    }
  }, [])
  return { avisos, descartar }
}

function FilaDeAviso({ aviso, alDescartar }: { aviso: AvisoDeCierre; alDescartar: () => void }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-white/70 px-3 py-2">
      <p>
        <span className="font-semibold">{aviso.consultorio ?? 'Consultorio sin asignar'} / {aviso.medico}:</span> el turno{' '}
        <span className="font-semibold">{aviso.codigo}</span> estuvo en atención, pero el registro final (
        {NOMBRE_DEL_CIERRE[aviso.tipo]}) no llegó por un corte de conexión. Guardado a las{' '}
        {horaColombiana(new Date(aviso.encoladoEn))}.
      </p>
      <Button variant="secondary" size="sm" onClick={alDescartar}>
        Descartar
      </Button>
    </li>
  )
}

export default function AvisoCierresSinRegistrar() {
  const { avisos, descartar } = useAvisosDeCierres()
  if (avisos.length === 0) return null
  return (
    <div role="alert" className="flex gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">
      <Warning size={20} weight="fill" className="mt-0.5 shrink-0 text-amber-600" />
      <div className="min-w-0 flex-1 space-y-2">
        <p className="font-semibold">Hay cierres de consultorio que no llegaron.</p>
        <p>El turno quedó cerrado solo al llamar al siguiente. Revísalo con el médico y descarta el aviso.</p>
        <ul className="space-y-2">
          {avisos.map((aviso) => (
            <FilaDeAviso key={aviso.turnoId} aviso={aviso} alDescartar={() => void descartar(aviso)} />
          ))}
        </ul>
      </div>
    </div>
  )
}
