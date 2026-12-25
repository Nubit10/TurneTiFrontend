'use client'

/**
 * Aviso al administrador: el plan de su institucion vence pronto o ya vencio
 * (SPEC-67). Sin precios. Por vencer se dice solo al entrar y en «Mis sedes»;
 * vencido, en todas las pantallas.
 */
import { usePathname, useRouter } from 'next/navigation'
import { CalendarX } from '@phosphor-icons/react'
import { PAGINA_DE_SOPORTE } from '@/components/soporte/useSoporteEnElMarco'
import FranjaDeAviso from '@/components/ui/FranjaDeAviso'
import type { MiPlan } from '@/lib/contratos/plataforma'
import { SECCION_MIS_SEDES } from '@/lib/permissions/rutas'
import { avisoDeMiPlan } from '@/lib/plataforma/textos'

export default function AvisoDelPlan({ plan }: { plan: MiPlan | null }) {
  const ruta = usePathname()
  const router = useRouter()
  const aviso = plan ? avisoDeMiPlan(plan) : null
  if (!plan || !aviso) return null
  if (plan.status === 'EXPIRING' && ruta !== '/admin/turnos' && ruta !== SECCION_MIS_SEDES) return null
  return <FranjaDeAviso className="mb-5" icono={CalendarX} titulo={aviso.titulo} descripcion={aviso.descripcion} accion={{ texto: 'Escribir a soporte', onClick: () => router.push(PAGINA_DE_SOPORTE) }} />
}
