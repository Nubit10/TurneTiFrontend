'use client'

/**
 * Aviso al administrador: el plan de su institucion vence pronto o ya vencio
 * (SPEC-67). Sin precios. Por vencer se dice solo al entrar y en «Mis sedes»;
 * vencido, en todas las pantallas. Lee `GET /api/my-plan` al entrar y cada hora.
 */
import { useEffect, useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { CalendarX } from '@phosphor-icons/react'
import { PAGINA_DE_SOPORTE } from '@/components/soporte/useSoporteEnElMarco'
import FranjaDeAviso from '@/components/ui/FranjaDeAviso'
import { pedir } from '@/lib/api/cliente'
import { RUTA_MI_PLAN, type MiPlan } from '@/lib/contratos/plataforma'
import { SECCION_MIS_SEDES } from '@/lib/permissions/rutas'
import { avisoDeMiPlan } from '@/lib/plataforma/textos'

const MS_RELECTURA = 60 * 60_000

export default function AvisoDelPlan() {
  const ruta = usePathname()
  const router = useRouter()
  const [plan, setPlan] = useState<MiPlan | null>(null)

  useEffect(() => {
    let vigente = true
    const leer = async () => {
      try {
        const leido = await pedir<MiPlan>(RUTA_MI_PLAN, { sinRedirigirAlLogin: true })
        if (vigente) setPlan(leido)
      } catch {
        // Sin Backend no hay nada que avisar.
      }
    }
    void leer()
    const id = setInterval(() => void leer(), MS_RELECTURA)
    return () => {
      vigente = false
      clearInterval(id)
    }
  }, [])

  const aviso = plan ? avisoDeMiPlan(plan) : null
  if (!plan || !aviso) return null
  if (plan.status === 'EXPIRING' && ruta !== '/admin/turnos' && ruta !== SECCION_MIS_SEDES) return null
  return <FranjaDeAviso className="mb-5" icono={CalendarX} titulo={aviso.titulo} descripcion={aviso.descripcion} accion={{ texto: 'Escribir a soporte', onClick: () => router.push(PAGINA_DE_SOPORTE) }} />
}
