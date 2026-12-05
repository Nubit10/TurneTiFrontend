'use client'

/**
 * Las especialidades en la pantalla de Profesionales: el catalogo, las
 * vigentes de cada medico (para la lista) y la eleccion del medico abierto.
 * Sigue las mismas reglas que los programas de la ficha (ver
 * `lib/catalogo-del-medico/eleccion.ts`): sin una lectura buena del MISMO
 * medico no se ofrece elegir ni se guarda nada.
 *
 * Sin especialidades (o sin las tablas aun) todo viene vacio y la ficha queda
 * igual que antes; por eso un fallo al cargar el catalogo no avisa.
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { toast } from '@/components/ui/toast'
import { mensajeDeError, pedir } from '@/lib/api/cliente'
import {
  elegibles,
  estadoDeLaLectura,
  hayQueLeer,
  idsAGuardar,
  type LecturaDeLaFicha,
} from '@/lib/catalogo-del-medico/eleccion'
import type { Especialidad } from '@/lib/especialidades/repository'

const NINGUNA: string[] = []

const rutaDelMedico = (profesionalId: string) => `/api/turnos/profesionales/${profesionalId}/especialidades`

async function leerEspecialidadesDe(profesionalId: string): Promise<LecturaDeLaFicha> {
  try {
    const { especialidades } = await pedir<{ especialidades: Especialidad[] }>(rutaDelMedico(profesionalId))
    const ids = especialidades.map((e) => e.id)
    return { profesionalId, estado: 'lista', antes: ids, elegidos: ids }
  } catch {
    return { profesionalId, estado: 'fallida', antes: NINGUNA, elegidos: NINGUNA }
  }
}

function useCatalogoDeEspecialidades() {
  const [catalogo, setCatalogo] = useState<Especialidad[]>([])
  const [vigentes, setVigentes] = useState<Record<string, Especialidad[]>>({})

  const recargar = useCallback(async () => {
    try {
      const [todas, porMedico] = await Promise.all([
        pedir<{ especialidades: Especialidad[] }>('/api/turnos/especialidades'),
        pedir<{ especialidades: Record<string, Especialidad[]> }>('/api/turnos/especialidades/por-profesional'),
      ])
      setCatalogo(todas.especialidades)
      setVigentes(porMedico.especialidades)
    } catch {
      setCatalogo([])
      setVigentes({})
    }
  }, [])

  useEffect(() => {
    void recargar()
  }, [recargar])

  return { catalogo, vigentes, recargar }
}

/** `vigente` descarta la respuesta tardia de un medico que ya se cerro. */
function useLecturaDelMedico(profesionalId: string | null, hayCatalogo: boolean) {
  const [lectura, setLectura] = useState<LecturaDeLaFicha | null>(null)

  useEffect(() => {
    if (!profesionalId || !hayQueLeer({ hayCatalogo, profesionalId, lectura })) return
    let vigente = true
    void leerEspecialidadesDe(profesionalId).then((leida) => {
      if (vigente) setLectura(leida)
    })
    return () => {
      vigente = false
    }
  }, [hayCatalogo, profesionalId, lectura])

  return { lectura, setLectura }
}

export function useEspecialidadesDeLaFicha(profesionalId: string | null, servicioId: string) {
  const { catalogo, vigentes, recargar } = useCatalogoDeEspecialidades()
  const { lectura, setLectura } = useLecturaDelMedico(profesionalId, catalogo.length > 0)

  const estado = estadoDeLaLectura(lectura, profesionalId ?? '')
  const antes = estado === 'lista' ? (lectura?.antes ?? NINGUNA) : NINGUNA
  const elegidas = estado === 'lista' ? (lectura?.elegidos ?? NINGUNA) : NINGUNA
  const ofrecidas = useMemo(() => elegibles(catalogo, { servicioId, actuales: antes }), [catalogo, servicioId, antes])

  /** Solo si la eleccion cambio: un fallo aqui no deshace la ficha, ya guardada. */
  async function guardar(idDelMedico: string) {
    const especialidadIds = idsAGuardar(ofrecidas, lectura, idDelMedico)
    if (especialidadIds === null) return
    try {
      await pedir(rutaDelMedico(idDelMedico), { method: 'PUT', body: JSON.stringify({ especialidadIds }) })
      setLectura({ profesionalId: idDelMedico, estado: 'lista', antes: especialidadIds, elegidos: especialidadIds })
    } catch (error) {
      toast.error('La ficha se guardo, pero las especialidades no', mensajeDeError(error))
    }
  }

  return {
    vigentes,
    recargar,
    guardar,
    olvidarLectura: () => setLectura(null),
    casillas: {
      ofrecidos: ofrecidas,
      elegidos: elegidas,
      estado,
      onReintentar: () => setLectura(null),
      onChange: (elegidos: string[]) => setLectura((actual) => (actual ? { ...actual, elegidos } : actual)),
    },
  }
}
