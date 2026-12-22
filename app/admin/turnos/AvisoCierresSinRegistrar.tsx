'use client'

/**
 * Aviso al administrador (SPEC-20): un consultorio sin red dejo un cierre
 * ("Atendido" / "No se presentó") que lleva mas de 10 minutos sin llegar.
 * `GET /tickets/unrecorded-closes` al abrir y cada 30 s; "Ya lo revisé" lo
 * descarta. Cuando el cierre por fin entra, el Backend lo quita solo.
 */
import { useCallback, useEffect, useState } from 'react'
import { Warning } from '@phosphor-icons/react'
import { Button } from '@/components/ui/Button'
import { toast } from '@/components/ui/toast'
import { mensajeDeError, pedir } from '@/lib/api/cliente'
import { horaColombiana } from '@/app/pantalla/Reloj'
import { RUTA_CIERRES_SIN_REGISTRAR, rutaDelAvisoDeCierre, type AvisoDeCierreSinRegistrar } from '@/lib/contratos/cierres-sin-registrar'
import { avisosDesdeBackend, nombreDelCierre } from '@/lib/consultorio/cierres-sin-registrar'

const MS_ENTRE_LECTURAS = 30_000

function useAvisosDeCierres() {
  const [avisos, setAvisos] = useState<AvisoDeCierreSinRegistrar[]>([])
  const leer = useCallback(async () => {
    try {
      setAvisos(avisosDesdeBackend(await pedir<unknown>(RUTA_CIERRES_SIN_REGISTRAR)))
    } catch {
      // Se reintenta en la proxima lectura; el tablero no se llena de errores por esto.
    }
  }, [])
  useEffect(() => {
    void leer()
    const id = setInterval(() => void leer(), MS_ENTRE_LECTURAS)
    return () => clearInterval(id)
  }, [leer])
  const descartar = useCallback(async (aviso: AvisoDeCierreSinRegistrar) => {
    try {
      await pedir(rutaDelAvisoDeCierre(aviso.ticketId), { method: 'DELETE' })
      setAvisos((actuales) => actuales.filter((a) => a.ticketId !== aviso.ticketId))
    } catch (error) {
      toast.error('No se pudo marcar como revisado', mensajeDeError(error))
    }
  }, [])
  return { avisos, descartar }
}

function FilaDeAviso({ aviso, alDescartar }: { aviso: AvisoDeCierreSinRegistrar; alDescartar: () => void }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-white/70 px-3 py-2">
      <p>
        {aviso.office} · {aviso.professional}: <span className="font-semibold">{aviso.patientName ?? 'Un paciente sin nombre'}</span> se marcó como{' '}
        {nombreDelCierre(aviso.type)} a las {horaColombiana(new Date(aviso.queuedAt))}, pero el cierre no llegó por un corte de
        conexión. Revísalo con el médico.
      </p>
      <Button variant="secondary" size="sm" onClick={alDescartar}>
        Ya lo revisé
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
        <ul className="space-y-2">
          {avisos.map((aviso) => (
            <FilaDeAviso key={aviso.ticketId} aviso={aviso} alDescartar={() => void descartar(aviso)} />
          ))}
        </ul>
      </div>
    </div>
  )
}
