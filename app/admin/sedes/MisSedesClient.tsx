'use client'

/** Todas las sedes del dueño, una al lado de la otra, y entrar a cualquiera (SPEC-68). Sin precios ni datos de pacientes. */
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowRight, CheckCircle, Hourglass, MapPinArea, Television, Users } from '@phosphor-icons/react'
import { entrarASede } from '@/app/actions/auth'
import { CargandoPanel, Falla } from '@/components/plataforma/piezas'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card'
import { TarjetaIndicador, TONOS_INDICADOR } from '@/components/ui/TarjetaIndicador'
import { toast } from '@/components/ui/toast'
import { abrirLaOtraSede, useLectura } from '@/lib/api/plataforma'
import { RUTA_MIS_SEDES, type MiSede, type MisSedes } from '@/lib/contratos/plataforma'
import { resumenDeLasSedes } from '@/lib/plataforma/mis-sedes'
import { cuantos } from '@/lib/plataforma/textos'
import { cn } from '@/lib/utils'
import { minutosLegibles } from '@/lib/ventanilla/backend'

const MS_RELECTURA = 30_000

function Cifra({ etiqueta, valor, nota, alerta = false }: { etiqueta: string; valor: number | string; nota?: string; alerta?: boolean }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-slate-500">{etiqueta}</dt>
      <dd className="mt-0.5 text-lg font-semibold leading-6 tabular-nums tracking-[-0.02em] text-slate-900">{valor}</dd>
      {nota ? <dd className={cn('text-xs', alerta ? 'font-medium text-amber-700' : 'text-slate-500')}>{nota}</dd> : null}
    </div>
  )
}

function FilaDeLaSede({ sede, entrando, alEntrar }: { sede: MiSede; entrando: string | null; alEntrar: () => void }) {
  const { today: hoy } = sede
  const router = useRouter()
  const sinConectar = sede.linkedScreens - sede.connectedScreens
  return (
    <li className={cn('grid items-center gap-x-6 gap-y-4 px-5 py-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,2fr)_9rem]', sede.isCurrent && 'bg-brand-50/50')}>
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-[15px] font-semibold text-slate-900">{sede.name}</span>
          {sede.isCurrent ? <Badge tone="blue">Estás aquí</Badge> : null}
          {sede.isActive ? null : <Badge tone="slate">Apagada</Badge>}
        </p>
        <p className="mt-0.5 text-[13px] text-slate-500">
          {[sede.city, sede.department].filter(Boolean).join(', ') || 'Sin municipio'} · {cuantos(sede.activeUsers, 'usuario', 'usuarios')}
        </p>
      </div>
      {sede.isActive ? (
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
          <Cifra etiqueta="En espera" valor={hoy.waiting} nota={hoy.longestWait === null ? 'Nadie espera' : `Hasta ${minutosLegibles(hoy.longestWait)}`} />
          <Cifra etiqueta="Atendidos hoy" valor={hoy.attended} nota={hoy.absent ? cuantos(hoy.absent, 'no se presentó', 'no se presentaron') : undefined} />
          <Cifra etiqueta="Espera promedio" valor={hoy.waitAvg === null ? '—' : minutosLegibles(hoy.waitAvg)} nota={hoy.waitAvg === null ? 'Sin llamados hoy' : 'Hasta el llamado'} />
          <Cifra
            etiqueta="Televisores"
            valor={sede.linkedScreens ? `${sede.connectedScreens} de ${sede.linkedScreens}` : '—'}
            nota={sede.linkedScreens ? (sinConectar ? cuantos(sinConectar, 'sin conexión', 'sin conexión') : 'Conectados') : 'Sin vincular'}
            alerta={sinConectar > 0}
          />
        </dl>
      ) : (
        <p className="text-[13px] text-slate-500">Nadie puede entrar a esta sede. Para encenderla, escríbenos por Soporte técnico.</p>
      )}
      <div className="lg:text-right">
        {sede.isCurrent ? (
          <Button variant="secondary" size="sm" className="w-full sm:w-auto" onClick={() => router.push('/admin/turnos')} aria-label={`Ver los turnos de ${sede.name}`}>
            Ver turnos
          </Button>
        ) : sede.isActive ? (
          <Button size="sm" className="w-full sm:w-auto" loading={entrando === sede.id} disabled={entrando !== null} onClick={alEntrar} aria-label={`Entrar a ${sede.name}`}>
            Entrar
            <ArrowRight size={15} weight="bold" aria-hidden="true" />
          </Button>
        ) : null}
      </div>
    </li>
  )
}

export default function MisSedesClient() {
  const { datos, error, releer } = useLectura<MisSedes>(RUTA_MIS_SEDES)
  const [entrando, setEntrando] = useState<string | null>(null)

  useEffect(() => {
    const leer = () => {
      if (document.visibilityState === 'visible') void releer()
    }
    const id = setInterval(leer, MS_RELECTURA)
    document.addEventListener('visibilitychange', leer)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', leer)
    }
  }, [releer])

  if (error && !datos) return <Falla icono={MapPinArea} titulo="No se pudieron cargar tus sedes" error={error} alReintentar={() => void releer()} />
  if (!datos) return <CargandoPanel />

  const total = resumenDeLasSedes(datos.sites)

  async function entrar(sede: MiSede) {
    setEntrando(sede.id)
    const entro = await entrarASede(sede.id).catch(() => false)
    if (!entro) {
      setEntrando(null)
      toast.error(`No se pudo entrar a ${sede.name}`, 'Sigues en la misma sede. Intenta de nuevo en un momento.')
      void releer()
      return
    }
    abrirLaOtraSede(sede.id)
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <TarjetaIndicador icono={Users} etiqueta="En espera ahora" valor={total.esperando} detalle={`En ${cuantos(total.activas, 'sede', 'sedes')}`} tono={TONOS_INDICADOR.acento} />
        <TarjetaIndicador icono={CheckCircle} etiqueta="Atendidos hoy" valor={total.atendidos} detalle={total.enAtencion ? `${total.enAtencion} en atención ahora` : 'Nadie en atención ahora'} tono={TONOS_INDICADOR.verde} />
        <TarjetaIndicador
          icono={Hourglass}
          etiqueta="Espera más larga"
          valor={total.masLarga ? minutosLegibles(total.masLarga.minutos) : '—'}
          detalle={total.masLarga ? `En ${total.masLarga.sede}` : 'Nadie está esperando'}
          tono={TONOS_INDICADOR.ambar}
        />
        <TarjetaIndicador
          icono={Television}
          etiqueta="Televisores conectados"
          valor={total.vinculados ? `${total.conectados} de ${total.vinculados}` : '—'}
          detalle={total.vinculados ? (total.conectados < total.vinculados ? `${total.vinculados - total.conectados} sin conexión` : 'Todos funcionando') : 'Todavía no hay vinculados'}
          tono={total.conectados < total.vinculados ? TONOS_INDICADOR.rojo : TONOS_INDICADOR.pizarra}
        />
      </div>

      <Card padded={false}>
        <CardHeader className="px-5">
          <div className="min-w-0">
            <CardTitle>{datos.institution}</CardTitle>
            <CardDescription>Entra a una sede para ver y cambiar lo suyo: turnos, citas, usuarios y televisores.</CardDescription>
          </div>
        </CardHeader>
        <ul className="divide-y divide-slate-100">
          {datos.sites.map((s) => (
            <FilaDeLaSede key={s.id} sede={s} entrando={entrando} alEntrar={() => void entrar(s)} />
          ))}
        </ul>
      </Card>
      {datos.sites.length === 1 ? <p className="text-center text-[13px] text-slate-500">Cuando abras otra sede, escríbenos por Soporte técnico y aparecerá aquí.</p> : null}
    </div>
  )
}
