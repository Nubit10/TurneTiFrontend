'use client'

/** «Inicio» de quien administra varias sedes: como va cada una hoy y abrir la que quiera (SPEC-68, SPEC-79). Sin precios ni datos de pacientes. */
import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowRight, CheckCircle, Hourglass, MapPinArea, Television, Users } from '@phosphor-icons/react'
import { CargandoPanel, Falla } from '@/components/plataforma/piezas'
import { useSedesDelMarco } from '@/components/sedes/useSedesDeLaCuenta'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card'
import FranjaDeAviso from '@/components/ui/FranjaDeAviso'
import { TarjetaIndicador, TONOS_INDICADOR } from '@/components/ui/TarjetaIndicador'
import type { MiSede } from '@/lib/contratos/plataforma'
import { RUTA_VINCULAR_EN_EL_PANEL } from '@/lib/pantallas/vinculacion'
import { SECCION_MIS_SEDES } from '@/lib/permissions/rutas'
import { resumenDeLasSedes } from '@/lib/plataforma/mis-sedes'
import { cuantos } from '@/lib/plataforma/textos'
import { cn } from '@/lib/utils'
import { minutosLegibles } from '@/lib/ventanilla/backend'

function Cifra({ etiqueta, valor, nota, alerta = false }: { etiqueta: string; valor: number | string; nota?: string; alerta?: boolean }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-slate-500">{etiqueta}</dt>
      <dd className="mt-0.5 text-lg font-semibold leading-6 tabular-nums tracking-[-0.02em] text-slate-900">{valor}</dd>
      {nota ? <dd className={cn('text-xs', alerta ? 'font-medium text-amber-700' : 'text-slate-500')}>{nota}</dd> : null}
    </div>
  )
}

function FilaDeLaSede({ sede, abriendo, alAbrir }: { sede: MiSede; abriendo: string | null; alAbrir: () => void }) {
  const { today: hoy } = sede
  const sinConectar = sede.linkedScreens - sede.connectedScreens
  return (
    // Se abre tocando en cualquier parte de la fila: el boton la cubre entera.
    <li
      className={cn(
        'relative grid items-center gap-x-6 gap-y-4 px-5 py-4 transition-colors lg:grid-cols-[minmax(0,1.2fr)_minmax(0,2fr)_9rem]',
        sede.isActive ? (abriendo === null ? 'hover:bg-slate-50' : abriendo === sede.id ? 'bg-brand-50/50' : 'opacity-60') : 'bg-slate-50/60',
      )}
    >
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className={cn('min-w-0 break-words text-[15px] font-semibold', sede.isActive ? 'text-slate-900' : 'text-slate-600')}>{sede.name}</span>
          {sede.isActive ? null : <Badge tone="slate">Apagada</Badge>}
        </p>
        <p className="mt-0.5 text-[13px] text-slate-500">
          {[sede.city, sede.department].filter(Boolean).join(', ') || 'Sin municipio'}
          {sede.activeUsers ? ` · ${cuantos(sede.activeUsers, 'usuario', 'usuarios')}` : ''}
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
            nota={sede.linkedScreens ? (sinConectar ? `${sinConectar} sin conexión` : 'Conectados') : 'Sin vincular'}
            alerta={sinConectar > 0}
          />
        </dl>
      ) : (
        <p className="text-[13px] text-slate-600 lg:col-span-2">Nadie puede entrar a esta sede. Para encenderla, escríbenos por Soporte técnico.</p>
      )}
      {sede.isActive ? (
        <div className="lg:text-right">
          <Button
            size="sm"
            className="w-full after:absolute after:inset-0 after:content-[''] sm:w-auto"
            loading={abriendo === sede.id}
            disabled={abriendo !== null}
            onClick={alAbrir}
            aria-label={`Abrir ${sede.name}`}
          >
            Abrir
            <ArrowRight size={15} weight="bold" aria-hidden="true" />
          </Button>
        </div>
      ) : null}
    </li>
  )
}

export default function InicioDeLasSedes({ vinculando }: { vinculando: { codigo: string | null } | null }) {
  const router = useRouter()
  const sedes = useSedesDelMarco()
  const elegirPara = sedes?.elegirPara
  const codigo = vinculando?.codigo ?? ''
  const porVincular = vinculando !== null

  // Del QR de un televisor: la sede que elija, aqui o en el menu, se abre para vincularlo.
  useEffect(() => {
    if (!elegirPara || !porVincular) return
    elegirPara((sedeId) => `${RUTA_VINCULAR_EN_EL_PANEL}?${new URLSearchParams({ ...(codigo ? { codigo } : {}), sede: sedeId })}`)
    return () => elegirPara(null)
  }, [elegirPara, porVincular, codigo])

  if (!sedes || (!sedes.datos && !sedes.error)) return <CargandoPanel />
  const { datos, error, releer, abriendo, abrir } = sedes
  if (!datos) return <Falla icono={MapPinArea} titulo="No se pudieron cargar tus sedes" error={error ?? ''} alReintentar={() => void releer()} />

  const total = resumenDeLasSedes(datos.sites)
  const queAbre = datos.sites.find((s) => s.id === abriendo)

  return (
    // En el celular y la tableta van primero las sedes: abrir una es a lo que viene.
    <div className="flex flex-col gap-5">
      <p role="status" className="sr-only">
        {queAbre ? `Abriendo ${queAbre.name}` : ''}
      </p>
      {porVincular ? (
        <FranjaDeAviso
          tono="info"
          icono={Television}
          titulo="¿En qué sede está el televisor?"
          descripcion={codigo ? 'Toca la sede: el código que escaneaste ya queda puesto.' : 'Toca la sede y escribe el código que muestra el televisor.'}
          accion={{ texto: 'Ahora no', onClick: () => router.replace(SECCION_MIS_SEDES) }}
        />
      ) : null}
      {porVincular ? null : (
        <div className="order-last grid grid-cols-2 gap-3 lg:order-none sm:gap-4 xl:grid-cols-4">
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
      )}

      <Card padded={false}>
        <CardHeader className="px-5">
          <div className="min-w-0">
            <CardTitle>Tus sedes ({datos.sites.length})</CardTitle>
            <CardDescription>Toca una para ver y cambiar lo suyo: turnos, citas, usuarios y televisores.</CardDescription>
          </div>
        </CardHeader>
        <ul className="divide-y divide-slate-100">
          {datos.sites.map((s) => (
            <FilaDeLaSede key={s.id} sede={s} abriendo={abriendo} alAbrir={() => void abrir(s)} />
          ))}
        </ul>
      </Card>
    </div>
  )
}
