'use client'

/**
 * Admisión (SPEC-39, SPEC-55): el portero (o la admisionista que tambien
 * registra) anota a quien llega sin cita y elige a que ventanilla va (SPEC-75). A la izquierda el
 * formulario y a la derecha (abajo en el celular), como en Atención, "Mis registros de hoy" en vivo por el canal del personal
 * (`admissions.changed`), sin relecturas por reloj.
 */

import { useCallback, useEffect, useState } from 'react'
import { ArrowClockwise, WifiSlash } from '@phosphor-icons/react/dist/ssr'
import { Button } from '@/components/ui/Button'
import EmptyState from '@/components/ui/EmptyState'
import { Skeleton } from '@/components/ui/Loader'
import { IndicadorConexion } from '@/components/ui/IndicadorConexion'
import FormularioDeRegistro from '@/components/admisiones/FormularioDeRegistro'
import MisRegistros from '@/components/admisiones/MisRegistros'
import { mensajeDeError, pedir } from '@/lib/api/cliente'
import { useRecargaEnVivo } from '@/lib/hooks'
import { cn } from '@/lib/ui'
import { RUTA_MIS_REGISTROS, RUTA_SALAS_PARA_REGISTRAR } from '@/lib/contratos/admisiones'
import {
  interesaAAdmisiones,
  personasDesdeBackend,
  salasParaRegistrarDesdeBackend,
  type PersonaEnAdmision,
  type SalaParaRegistrar,
} from '@/lib/admisiones/backend'
import estilos from '../llamar/admisiones.module.css'

export default function RegistrarClient() {
  const [salas, setSalas] = useState<SalaParaRegistrar[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [mios, setMios] = useState<PersonaEnAdmision[] | null>(null)

  const cargarSalas = useCallback(async () => {
    try {
      setSalas(salasParaRegistrarDesdeBackend(await pedir<unknown>(RUTA_SALAS_PARA_REGISTRAR)))
      setError(null)
    } catch (e) {
      setError(mensajeDeError(e) ?? 'No hubo respuesta del servidor.')
    }
  }, [])

  const cargarMios = useCallback(async () => {
    try {
      setMios(personasDesdeBackend(await pedir<unknown>(RUTA_MIS_REGISTROS)))
    } catch {
      // La lista es de apoyo: si falla, se queda la anterior y el canal la trae despues.
      setMios((antes) => antes ?? [])
    }
  }, [])

  const recargar = useCallback(() => {
    void cargarSalas()
    void cargarMios()
  }, [cargarSalas, cargarMios])

  useEffect(() => {
    recargar()
  }, [recargar])

  const salaIds = (salas ?? []).map((s) => s.id)
  const conexion = useRecargaEnVivo(recargar, { interesa: (evento) => interesaAAdmisiones(evento, salaIds) })

  if (salas === null) {
    return error ? (
      <EmptyState
        icon={WifiSlash}
        title="No se pudieron cargar las ventanillas"
        description={error}
        action={
          <Button variant="secondary" onClick={recargar}>
            <ArrowClockwise size={16} weight="bold" aria-hidden="true" />
            Intentar de nuevo
          </Button>
        }
      />
    ) : (
      <Skeleton className="h-80 rounded-2xl" />
    )
  }

  return (
    <div className={cn(estilos.escritorio, estilos.parejo)}>
      <div className="min-w-0 rounded-2xl border border-borde bg-superficie p-4 sm:p-6">
        <FormularioDeRegistro salas={salas} alCambiar={recargar} estado={<IndicadorConexion estado={conexion} />} />
      </div>
      <MisRegistros personas={mios} salas={salas} alCambiar={recargar} />
    </div>
  )
}
