'use client'

/**
 * El soporte en el marco de cada pantalla (SPEC-66): el numero de «Soporte» y el
 * aviso de que llego algo. En la propia pantalla de soporte no avisa: ya se ve.
 */
import { usePathname } from 'next/navigation'
import { toast } from '@/components/ui/toast'
import { RUTA_CANAL_DE_SOPORTE, RUTA_SOPORTE, RUTA_SOPORTE_DE_LA_PLATAFORMA, type BaseDeSoporte } from '@/lib/contratos/soporte'
import { useRecargaEnVivo } from '@/lib/hooks'
import { SECCION_SOPORTE } from '@/lib/permissions/rutas'
import { avisarSoporteCambiado } from '@/lib/soporte/aviso'
import { desbloquearAudio, sonarCampana } from '@/lib/turnos/anuncio'
import type { RolUsuario } from '@/lib/usuarios/types'
import { useResumenDeSoporte } from './useSoporte'

export const PAGINA_DE_SOPORTE = '/soporte'
/** Desde Inicio, para quien lleva varias sedes: conserva el menú de toda la institución. */
export const SOPORTE_DESDE_INICIO = `${PAGINA_DE_SOPORTE}?desde=inicio`
export const PAGINA_DE_SOPORTE_DEL_MEDICO = '/medico/soporte'
export const PAGINA_DE_SOPORTE_DE_LA_PLATAFORMA = SECCION_SOPORTE

/** Quien pide ayuda: cuantas respuestas tiene sin leer. */
export function useSoporteDelUsuario(base: BaseDeSoporte | null): number {
  const ruta = usePathname()
  const resumen = useResumenDeSoporte(base, () => {
    if (ruta !== PAGINA_DE_SOPORTE && ruta !== PAGINA_DE_SOPORTE_DEL_MEDICO) toast.info('Soporte te respondió', 'Ábrelo en «Soporte técnico».')
  })
  return resumen?.unread ?? 0
}

/** El dueño de Turnetix: un canal en vivo en todo su panel, con campana. */
function useSoporteDeLaPlataforma(activo: boolean): number {
  const ruta = usePathname()
  useRecargaEnVivo(() => avisarSoporteCambiado(), { activo, ruta: RUTA_CANAL_DE_SOPORTE, interesa: () => false })
  const resumen = useResumenDeSoporte(activo ? RUTA_SOPORTE_DE_LA_PLATAFORMA : null, () => {
    void desbloquearAudio()
      .then(() => sonarCampana(0.5))
      .catch(() => {})
    if (ruta !== PAGINA_DE_SOPORTE_DE_LA_PLATAFORMA) toast.info('Mensaje nuevo en Soporte', 'Una institución necesita ayuda.')
  })
  return resumen?.unread ?? 0
}

/** El dueño de una institucion no escribe tickets: los lleva quien administra la sede. */
export const tieneSoporte = (rol: RolUsuario) => rol !== 'DUENO'

export function useSoporteDelMarco(rol: RolUsuario): number {
  const deLaPlataforma = rol === 'PLATAFORMA'
  const propios = useSoporteDelUsuario(tieneSoporte(rol) && !deLaPlataforma ? RUTA_SOPORTE : null)
  const deTodos = useSoporteDeLaPlataforma(deLaPlataforma)
  return deLaPlataforma ? deTodos : propios
}
