'use client'

/**
 * «Aparatos (N/3)» del editor del televisor (SPEC-43; antes «Vinculación»).
 *
 * Un televisor del sistema se ve en hasta 3 aparatos a la vez. Una fila por
 * aparato: nombre (se cambia en la fila), «Conectado» o «Visto hace X»,
 * versión, equipo e IP, interruptor «Con voz» (`PATCH /screen-devices/:id`) y
 * «Desvincular» con confirmación (`DELETE /screen-devices/:id`). Debajo,
 * «+ Agregar aparato» (apagado con 3). Al final, el PIN para televisores
 * viejos y «Borrar televisor». «Desvincular todos» va en «Más» del pie.
 *
 * Tras cada acción se releen las salas: lo vivo del televisor (aparatos,
 * conexión, PIN) viene siempre de ahí.
 */
import { useEffect, useState } from 'react'
import { PencilSimple, Plus, SpeakerHigh, SpeakerSlash, Television } from '@phosphor-icons/react'
import ConfirmModal from '@/components/ui/ConfirmModal'
import { Button } from '@/components/ui/Button'
import { Entrada, Interruptor } from '@/components/admin/Campos'
import { toast } from '@/components/ui/toast'
import { mensajeDeError, pedir } from '@/lib/api/cliente'
import { MAXIMO_DE_APARATOS, rutaDelAparato, rutaDelPinDelTelevisor, rutaDelTelevisor } from '@/lib/contratos/salas'
import { MAXIMO_NOMBRE_DEL_TELEVISOR, haceCuanto } from '@/lib/pantallas/diseno-del-televisor'
import { televisorRespondido, type AparatoDelTelevisor, type TelevisorDeLaSala } from '@/lib/pantallas/salas-del-backend'
import { dondeSaleElCodigo, textoDelAparato } from '@/lib/pantallas/vinculacion'
import { cn } from '@/lib/ui'
import { fechaCorta } from './compartido'
import { PasosParaConectar } from './VentanasDeSalas'
import { VentanaAgregarAparato } from './VincularTelevisor'

function useAhora(): number | null {
  const [ahora, setAhora] = useState<number | null>(null)
  useEffect(() => {
    setAhora(Date.now())
    const id = setInterval(() => setAhora(Date.now()), 60_000)
    return () => clearInterval(id)
  }, [])
  return ahora
}

export default function AparatosDelTelevisor({
  televisor,
  publicidad,
  nombreDeLaSala,
  codigoDelNegocio,
  recargar,
  alBorrar,
}: {
  televisor: TelevisorDeLaSala
  /** Sin turnos no hay nada que anunciar: el interruptor de la voz no sale (SPEC-52). */
  publicidad: boolean
  nombreDeLaSala: string
  codigoDelNegocio: string
  recargar: () => Promise<void>
  alBorrar: () => void
}) {
  const [agregando, setAgregando] = useState(false)
  const [desvincular, setDesvincular] = useState<AparatoDelTelevisor | null>(null)
  const [confirmar, setConfirmar] = useState<'pin' | 'borrar' | null>(null)
  const [ocupado, setOcupado] = useState<string | null>(null)
  const lleno = televisor.aparatos.length >= MAXIMO_DE_APARATOS

  async function cambiarAparato(aparato: AparatoDelTelevisor, cambio: { name?: string; voice?: boolean }, exito: string) {
    setOcupado(aparato.id)
    try {
      await pedir<unknown>(rutaDelAparato(aparato.id), { method: 'PATCH', body: JSON.stringify(cambio) })
      toast.success(exito)
      await recargar()
    } catch (error) {
      toast.error('No se pudo cambiar el dispositivo', mensajeDeError(error))
    } finally {
      setOcupado(null)
    }
  }

  async function quitar(aparato: AparatoDelTelevisor) {
    setOcupado(aparato.id)
    try {
      await pedir<unknown>(rutaDelAparato(aparato.id), { method: 'DELETE' })
      toast.info('Dispositivo desvinculado', `${aparato.nombre} vuelve a mostrar su código de vinculación. Los demás siguen funcionando.`)
      await recargar()
    } catch (error) {
      toast.error('No se pudo desvincular', mensajeDeError(error))
      void recargar()
    } finally {
      setOcupado(null)
    }
  }

  async function hacer(tipo: 'pin' | 'borrar') {
    setOcupado(tipo)
    try {
      if (tipo === 'borrar') {
        await pedir<unknown>(rutaDelTelevisor(televisor.id), { method: 'DELETE' })
        toast.info('Televisor borrado', `${televisor.nombre} ya no está en la sala.`)
        alBorrar()
        return
      }
      const { pin } = televisorRespondido(await pedir<unknown>(rutaDelPinDelTelevisor(televisor.id), { method: 'POST' }))
      toast.success('PIN nuevo', `El PIN para televisores viejos de ${televisor.nombre} es ${pin ?? 'nuevo'}.`)
      await recargar()
    } catch (error) {
      toast.error('No se pudo hacer', mensajeDeError(error))
    } finally {
      setOcupado(null)
    }
  }

  return (
    <div className="space-y-5">
      {televisor.aparatos.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 px-5 py-8 text-center">
          <Television size={32} weight="duotone" className="mx-auto text-slate-400" aria-hidden />
          <p className="mt-2 text-sm font-semibold text-tinta">Sin dispositivos vinculados</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-tinta-suave">
            {dondeSaleElCodigo(typeof window === 'undefined' ? null : window.location.host)} Escríbelo con «Agregar dispositivo».
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {televisor.aparatos.map((a) => (
            <FilaDelAparato
              key={a.id}
              aparato={a}
              publicidad={publicidad}
              ocupado={ocupado === a.id}
              alRenombrar={(nombre) => void cambiarAparato(a, { name: nombre }, `Dispositivo renombrado a «${nombre}»`)}
              alCambiarVoz={(voz) => void cambiarAparato(a, { voice: voz }, voz ? `${a.nombre} anuncia los turnos en voz alta` : `${a.nombre} ya no anuncia los turnos en voz alta`)}
              alDesvincular={() => setDesvincular(a)}
            />
          ))}
        </ul>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={() => setAgregando(true)} disabled={lleno}>
          <Plus size={16} weight="bold" aria-hidden /> Agregar dispositivo
        </Button>
        <span className="text-sm text-tinta-suave">{lleno ? `Máximo ${MAXIMO_DE_APARATOS} dispositivos por televisor.` : 'Todos los dispositivos muestran la misma información.'}</span>
      </div>
      {televisor.aparatos.length > 1 && !publicidad ? (
        <p className="flex items-start gap-2 rounded-xl border border-brand-100 bg-brand-50/60 px-3.5 py-2.5 text-sm text-tinta">
          <SpeakerHigh size={18} className="mt-0.5 shrink-0 text-brand-700" aria-hidden />
          Si hay dos dispositivos en la misma sala, deja la voz activa solo en uno para que los anuncios no se escuchen dos veces.
        </p>
      ) : null}

      {televisor.pin ? <PasosParaConectar pin={televisor.pin} codigoDelNegocio={codigoDelNegocio} /> : null}

      <div className="flex flex-wrap items-center gap-2 border-t border-borde pt-4">
        <Button variant="ghost" loading={ocupado === 'pin'} onClick={() => setConfirmar('pin')}>
          {televisor.pin ? 'Cambiar PIN viejo' : 'PIN para televisor viejo'}
        </Button>
        <Button variant="ghost" className="ml-auto text-red-600 hover:bg-red-50 hover:text-red-700" onClick={() => setConfirmar('borrar')} disabled={ocupado !== null}>
          Borrar televisor
        </Button>
      </div>

      {agregando ? (
        <VentanaAgregarAparato televisor={televisor} sala={nombreDeLaSala} onClose={() => setAgregando(false)} alAgregar={() => void recargar()} />
      ) : null}
      <ConfirmModal
        open={desvincular !== null}
        onClose={() => setDesvincular(null)}
        onConfirm={() => {
          const a = desvincular
          setDesvincular(null)
          if (a) void quitar(a)
        }}
        title={`Desvincular ${desvincular?.nombre ?? 'el dispositivo'}`}
        description="Este dispositivo deja de mostrar los turnos y vuelve a mostrar su código de vinculación. Los demás dispositivos de este televisor siguen funcionando."
        confirmLabel="Desvincular"
        danger
      />
      <ConfirmModal
        open={confirmar !== null}
        onClose={() => setConfirmar(null)}
        onConfirm={() => {
          const tipo = confirmar
          setConfirmar(null)
          if (tipo) void hacer(tipo)
        }}
        title={confirmar === 'borrar' ? 'Borrar el televisor' : televisor.pin ? 'Cambiar el PIN para televisores viejos' : 'Crear el PIN para televisores viejos'}
        description={
          confirmar === 'borrar'
            ? `Se quita «${televisor.nombre}» de la sala con su diseño y contenido, y todos sus dispositivos dejan de mostrar los turnos. No se puede deshacer.`
            : televisor.pin
              ? 'Los dispositivos vinculados siguen funcionando; el PIN anterior deja de ser válido.'
              : 'Se crea el PIN de 3 dígitos para un televisor con la app de antes.'
        }
        confirmLabel={confirmar === 'borrar' ? 'Borrar televisor' : televisor.pin ? 'Cambiar PIN' : 'Crear PIN'}
        danger={confirmar === 'borrar'}
      />
    </div>
  )
}

function FilaDelAparato({
  aparato,
  publicidad,
  ocupado,
  alRenombrar,
  alCambiarVoz,
  alDesvincular,
}: {
  aparato: AparatoDelTelevisor
  publicidad: boolean
  ocupado: boolean
  alRenombrar: (nombre: string) => void
  alCambiarVoz: (voz: boolean) => void
  alDesvincular: () => void
}) {
  const [editando, setEditando] = useState(false)
  const [nombre, setNombre] = useState(aparato.nombre)
  const ahora = useAhora()
  const visto = ahora !== null ? haceCuanto(aparato.ultimaConexion, ahora) : null
  const equipo = textoDelAparato(aparato)

  function terminar(guardar: boolean) {
    setEditando(false)
    const limpio = nombre.trim()
    if (guardar && limpio && limpio !== aparato.nombre) alRenombrar(limpio)
    else setNombre(aparato.nombre)
  }

  return (
    <li className={cn('rounded-2xl border border-borde bg-superficie p-4', ocupado && 'opacity-60')}>
      <div className="flex flex-wrap items-center gap-3">
        <span className="min-w-0 flex-1 basis-48">
          {editando ? (
            <Entrada
              autoFocus
              aria-label="Nombre del dispositivo"
              value={nombre}
              maxLength={MAXIMO_NOMBRE_DEL_TELEVISOR}
              onChange={(e) => setNombre(e.target.value)}
              onBlur={() => terminar(true)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  terminar(true)
                }
                if (e.key === 'Escape') {
                  e.stopPropagation()
                  terminar(false)
                }
              }}
            />
          ) : (
            <button type="button" onClick={() => setEditando(true)} disabled={ocupado} className="group flex items-center gap-1.5 text-left" aria-label={`Cambiar el nombre de ${aparato.nombre}`}>
              <span className="text-sm font-bold text-tinta">{aparato.nombre}</span>
              <PencilSimple size={14} className="text-slate-400 group-hover:text-brand-700" aria-hidden />
            </button>
          )}
          <span className={cn('mt-0.5 flex items-center gap-1.5 text-xs font-semibold', aparato.enLinea ? 'text-emerald-700' : 'text-slate-500')}>
            <span aria-hidden className={cn('h-2 w-2 rounded-full', aparato.enLinea ? 'bg-emerald-500' : 'border-2 border-slate-400')} />
            {aparato.enLinea ? 'Conectado' : visto ? `Sin conexión · última vez ${visto}` : 'Sin conexión'}
          </span>
        </span>
        {publicidad ? (
          <span className="flex items-center gap-2 text-sm text-tinta-suave">
            <SpeakerSlash size={16} className="text-slate-400" aria-hidden />
            Sin anuncios: es de publicidad
          </span>
        ) : (
          <span className="flex items-center gap-2 text-sm font-medium text-slate-700">
            {aparato.conVoz ? <SpeakerHigh size={16} aria-hidden /> : <SpeakerSlash size={16} className="text-slate-400" aria-hidden />}
            Anunciar en voz alta
            <Interruptor activo={aparato.conVoz} disabled={ocupado} onChange={alCambiarVoz} etiqueta={`Anunciar en voz alta en ${aparato.nombre}`} />
          </span>
        )}
        <Button size="sm" variant="secondary" className="text-red-600" onClick={alDesvincular} disabled={ocupado}>
          Desvincular
        </Button>
      </div>
      <dl className="mt-3 grid gap-x-4 gap-y-1 text-xs text-tinta-suave sm:grid-cols-3">
        <div>
          <dt className="inline">Versión de la app: </dt>
          <dd className="inline font-mono text-tinta">{aparato.versionApp ?? '—'}</dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="inline">Navegador o app: </dt>
          <dd className="inline text-tinta">{equipo || '—'}</dd>
        </div>
        <div className="sm:col-span-3">
          <dt className="inline">Vinculado el: </dt>
          <dd className="inline text-tinta">{fechaCorta(aparato.vinculadoEn)}</dd>
        </div>
      </dl>
    </li>
  )
}
