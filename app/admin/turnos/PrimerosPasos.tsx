'use client'

/**
 * «Para empezar» (SPEC-54): en un negocio nuevo, el tablero vacio no decia que
 * hacer ni en que orden. Sale solo mientras falte algo sin lo que no se puede
 * atender; con todo creado no ocupa lugar. Si algo no se puede leer, tampoco
 * sale: es una ayuda, no una pantalla.
 */
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowRight, CheckCircle, Circle } from '@phosphor-icons/react/dist/ssr'
import { Badge } from '@/components/ui/Badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card'
import { direccionDeSeccion } from '@/lib/ajustes/secciones'
import { pedirConsultorios, pedirProfesionales, pedirServicios } from '@/lib/api/catalogos-del-backend'
import { pedir } from '@/lib/api/cliente'
import { pedirUsuarios } from '@/lib/api/usuarios-del-backend'
import { RUTA_PINES_DE_MEDICOS, pinesDesdeBackend } from '@/lib/consultorio/pines-del-backend'
import { RUTA_SALAS } from '@/lib/contratos/salas'
import { salasDesdeElBackend } from '@/lib/pantallas/salas-del-backend'
import { SECCION_MODULOS_DE_ADMISIONES } from '@/lib/permissions/rutas'
import { faltaParaAtender, pasoQueSigue, primerosPasos, type ClaveDelPaso, type LoQueHay, type PasoInicial } from '@/lib/turnos/primeros-pasos'
import { cn } from '@/lib/ui'

const DONDE: Record<ClaveDelPaso, string> = {
  servicio: '/admin/servicios',
  consultorio: '/admin/modulos',
  medico: '/admin/profesionales',
  pin: '/admin/pines',
  admision: SECCION_MODULOS_DE_ADMISIONES,
  cuentas: '/admin/usuarios',
  televisor: direccionDeSeccion('sala', 'televisores'),
}

async function leerLoQueHay(signal: AbortSignal): Promise<LoQueHay> {
  const [servicios, consultorios, profesionales, pines, salas, usuarios] = await Promise.all([
    pedirServicios({ signal }),
    pedirConsultorios({ signal }),
    pedirProfesionales({ signal }),
    pedir<unknown>(RUTA_PINES_DE_MEDICOS, { signal }).then(pinesDesdeBackend),
    pedir<unknown>(RUTA_SALAS, { signal }).then(salasDesdeElBackend),
    pedirUsuarios({ signal }),
  ])
  return {
    servicios,
    consultorios,
    profesionales,
    medicosConPin: pines.medicos.filter((m) => m.pin?.activo).length,
    ventanillas: salas.flatMap((s) => s.puestos).filter((p) => p.activo).length,
    cuentasDeAdmisiones: usuarios.filter((u) => u.activo && (u.rol === 'ADMISIONISTA' || u.rol === 'PORTERO')).length,
    televisoresVinculados: salas.flatMap((s) => s.televisores).filter((t) => t.aparatos.length > 0).length,
  }
}

export default function PrimerosPasos() {
  const [pasos, setPasos] = useState<PasoInicial[] | null>(null)

  useEffect(() => {
    const control = new AbortController()
    leerLoQueHay(control.signal)
      .then((hay) => setPasos(primerosPasos(hay)))
      .catch(() => {
        // Sin alguna lectura no se sabe que falta: mejor no decir nada.
      })
    return () => control.abort()
  }, [])

  if (!pasos || !faltaParaAtender(pasos)) return null
  const sigue = pasoQueSigue(pasos)
  const hechos = pasos.filter((p) => p.hecho).length

  return (
    <Card padded={false}>
      <CardHeader>
        <div className="min-w-0">
          <CardTitle>Para empezar</CardTitle>
          <CardDescription>
            Sigue este orden: cada paso usa lo del anterior. Llevas {hechos} de {pasos.length}.
          </CardDescription>
        </div>
      </CardHeader>
      <CardContent padded={false}>
        <ol className="divide-y divide-slate-100">
          {pasos.map((p) => (
            <li key={p.clave}>
              <Link
                href={DONDE[p.clave]}
                aria-current={p.clave === sigue ? 'step' : undefined}
                className={cn(
                  'flex min-h-14 items-center gap-3 px-5 py-3 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500',
                  p.clave === sigue && 'bg-brand-50 hover:bg-brand-50',
                )}
              >
                {p.hecho ? (
                  <CheckCircle size={22} weight="fill" className="shrink-0 text-emerald-600" aria-label="Hecho" />
                ) : (
                  <Circle size={22} className={cn('shrink-0', p.clave === sigue ? 'text-brand-600' : 'text-slate-300')} aria-label="Pendiente" />
                )}
                <span className="min-w-0 flex-1">
                  <span className={cn('block text-sm font-semibold', p.hecho ? 'text-slate-500' : 'text-slate-900')}>{p.titulo}</span>
                  <span className="block text-[13px] leading-5 text-slate-500">{p.detalle}</span>
                </span>
                {p.opcional && !p.hecho ? <Badge tone="slate">Opcional</Badge> : null}
                <ArrowRight size={16} weight="bold" className="shrink-0 text-slate-400" aria-hidden />
              </Link>
            </li>
          ))}
        </ol>
      </CardContent>
    </Card>
  )
}
