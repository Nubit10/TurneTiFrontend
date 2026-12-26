'use client'

/**
 * Aviso al administrador: el plan de su institucion vence pronto o ya vencio
 * (SPEC-67), o esta en su periodo gratuito (SPEC-78). Sin precios. Mientras todo
 * funciona se dice solo al entrar y en «Inicio»; vencido, en todas las pantallas.
 */
import { usePathname, useRouter } from 'next/navigation'
import { CalendarX, Gift } from '@phosphor-icons/react'
import { PAGINA_DE_SOPORTE, SOPORTE_DESDE_INICIO } from '@/components/soporte/useSoporteEnElMarco'
import FranjaDeAviso from '@/components/ui/FranjaDeAviso'
import type { MiPlan } from '@/lib/contratos/plataforma'
import { PAGINA_DE_MI_PLAN, SECCION_MIS_SEDES } from '@/lib/permissions/rutas'
import { avisoDeMiPlan } from '@/lib/plataforma/textos'

export default function AvisoDelPlan({ plan, dentroDeUnaSede = false }: { plan: MiPlan | null; dentroDeUnaSede?: boolean }) {
  const ruta = usePathname()
  const router = useRouter()
  const aviso = plan ? avisoDeMiPlan(plan) : null
  if (!plan || !aviso) return null
  // Quien lleva varias sedes lo lee en «Inicio», y no otra vez en cada una.
  const alEntrar = ruta === SECCION_MIS_SEDES || (ruta === '/admin/turnos' && !dentroDeUnaSede)
  if ((plan.status === 'EXPIRING' || plan.status === 'TRIAL') && !alEntrar) return null
  return (
    <FranjaDeAviso
      className="mb-5"
      tono={aviso.informa ? 'info' : 'alerta'}
      icono={aviso.informa ? Gift : CalendarX}
      titulo={aviso.titulo}
      descripcion={aviso.descripcion}
      accion={aviso.informa ? { texto: 'Ver mi plan', onClick: () => router.push(PAGINA_DE_MI_PLAN) } : { texto: 'Escribir a soporte', onClick: () => router.push(ruta === SECCION_MIS_SEDES ? SOPORTE_DESDE_INICIO : PAGINA_DE_SOPORTE) }}
    />
  )
}
