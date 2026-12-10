'use client'

/**
 * El administrador maneja los PIN de los medicos: los sortea, los vuelve a
 * ver para dictarselos, los cambia, los desactiva o los elimina.
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { ArrowsClockwise, Key, MagnifyingGlass, PencilSimple, Trash } from '@phosphor-icons/react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import EmptyState from '@/components/ui/EmptyState'
import { PanelDeJornada, PestanasDeJornada } from '@/components/ui/PestanasDeJornada'
import ConfirmModal from '@/components/ui/ConfirmModal'
import { Entrada, Interruptor, Tabla, TablaSkeleton } from '@/components/admin/Campos'
import { toast } from '@/components/ui/toast'
import { mensajeDeError, pedir } from '@/lib/api/cliente'
import type { Jornada, ModoAccesoProfesional } from '@/lib/turnos/types'
import {
  pinesDesdeBackend,
  pinSorteadoDesdeBackend,
  rutaPinDelMedico,
  RUTA_PINES_DE_MEDICOS,
  type MedicoConPin,
} from '@/lib/consultorio/pines-del-backend'
import { jornadaDeAhora, repartirPorJornada, type JornadaDePestana, type RangoDePestana } from '@/lib/turnos/pestanas-de-jornada'
import AvisoFrenoGlobal, { type FrenoGlobal } from './AvisoFrenoGlobal'
import CeldaDelPin from './CeldaDelPin'
import EscribirPin from './EscribirPin'

type Medico = MedicoConPin

const COLUMNAS = ['Medico', 'Consultorio', 'PIN', 'Activo', '']

const ETIQUETA_JORNADA: Record<Jornada, string> = { MANANA: 'Mañana', TARDE: 'Tarde', COMPLETA: 'Día completo' }

const MEDICOS_CONTADOS = { singular: 'médico', plural: 'médicos' }

type PinesClientProps = {
  puedeGestionar?: boolean
  /** Titulo y horario de cada pestaña de jornada, leidos de la configuracion por la pagina. */
  jornadas: readonly RangoDePestana[]
}

/**
 * `puedeGestionar`: la llave `ACCION_GESTIONAR_PINES` (el administrador la
 * tiene siempre). Sin ella no se ofrece ni sortear, ni escribir, ni activar o
 * desactivar, ni eliminar: el servidor lo vuelve a exigir y responde 403.
 */
export default function PinesClient({ puedeGestionar = false, jornadas }: PinesClientProps) {
  const [medicos, setMedicos] = useState<Medico[] | null>(null)
  const [modo, setModo] = useState<ModoAccesoProfesional>('PIN')
  const [buscar, setBuscar] = useState('')
  const [jornadaActiva, setJornadaActiva] = useState<JornadaDePestana>(jornadaDeAhora)
  const [visibles, setVisibles] = useState<Set<string>>(new Set())
  const [nuevo, setNuevo] = useState<{ nombre: string; pin: string } | null>(null)
  const [confirmar, setConfirmar] = useState<{ tipo: 'cambiar' | 'eliminar'; medico: Medico } | null>(null)
  const [ocupado, setOcupado] = useState<string | null>(null)
  const [freno, setFreno] = useState<FrenoGlobal | null>(null)
  const [escribiendo, setEscribiendo] = useState<Medico | null>(null)

  const cargar = useCallback(async () => {
    try {
      const datos = pinesDesdeBackend(await pedir<unknown>(RUTA_PINES_DE_MEDICOS))
      setMedicos(datos.medicos)
      setModo(datos.modo)
      setFreno(datos.frenoGlobal)
    } catch (error) {
      toast.error('No se pudieron cargar los PIN', mensajeDeError(error))
      setMedicos([])
    }
  }, [])

  useEffect(() => {
    void cargar()
  }, [cargar])

  const filtrados = useMemo(() => {
    const texto = buscar.trim().toLowerCase()
    return (medicos ?? []).filter((m) => m.activo && (!texto || m.nombre.toLowerCase().includes(texto)))
  }, [medicos, buscar])

  // Con la jornada habitual de la ficha: el PIN no depende del dia. El dia completo sale en las dos.
  const porJornada = useMemo(() => repartirPorJornada(filtrados, { jornadaDe: (m) => m.jornada }), [filtrados])
  const deLaJornada = porJornada[jornadaActiva]
  const pestanas = jornadas.map((rango) => ({ ...rango, contador: medicos ? porJornada[rango.jornada].length : null }))
  const sinPin = deLaJornada.filter((m) => !m.pin).length

  async function generar(medico: Medico) {
    setOcupado(medico.profesionalId)
    try {
      const pin = pinSorteadoDesdeBackend(await pedir<unknown>(rutaPinDelMedico(medico.profesionalId), { method: 'POST' }))
      if (pin) setNuevo({ nombre: medico.nombre, pin })
      else toast.success('PIN generado', `${medico.nombre}: míralo en la tabla con el ojo.`)
      await cargar()
    } catch (error) {
      toast.error('No se pudo generar el PIN', mensajeDeError(error))
    } finally {
      setOcupado(null)
    }
  }

  async function cambiarEstado(medico: Medico, activo: boolean) {
    try {
      await pedir(rutaPinDelMedico(medico.profesionalId), { method: 'PATCH', body: JSON.stringify({ isActive: activo }) })
      toast.info(activo ? 'PIN activado' : 'PIN desactivado', medico.nombre)
      await cargar()
    } catch (error) {
      toast.error('No se pudo cambiar el PIN', mensajeDeError(error))
    }
  }

  async function eliminar(medico: Medico) {
    setOcupado(medico.profesionalId)
    try {
      await pedir(rutaPinDelMedico(medico.profesionalId), { method: 'DELETE' })
      toast.info('PIN eliminado', `${medico.nombre} ya no puede entrar con PIN hasta que le generes uno.`)
      await cargar()
    } catch (error) {
      toast.error('No se pudo eliminar el PIN', mensajeDeError(error))
    } finally {
      setOcupado(null)
    }
  }

  function alternarVer(id: string) {
    setVisibles((actual) => {
      const siguiente = new Set(actual)
      if (siguiente.has(id)) siguiente.delete(id)
      else siguiente.add(id)
      return siguiente
    })
  }

  return (
    <div className="space-y-6">
      {freno ? <AvisoFrenoGlobal freno={freno} /> : null}
      {/* Los medicos entran SOLO con su PIN: los enlaces de consultorio se retiraron. */}
      <div className="rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-600">
        <p>
          Los medicos entran <strong className="font-semibold">solo con su PIN</strong>, desde el boton{' '}
          <strong className="font-semibold">¿Eres medico?</strong> del inicio de sesion o en{' '}
          <span className="font-mono">/medico</span>. Cada PIN abre unicamente la agenda de su medico.
        </p>
      </div>

      <Card padded={false}>
        <CardHeader>
          <CardTitle>
            Medicos {medicos ? `(${deLaJornada.length})` : ''}
            {sinPin > 0 ? <span className="ml-2 text-xs font-semibold normal-case tracking-normal text-amber-700">{sinPin} sin PIN</span> : null}
          </CardTitle>
          <label className="relative block w-full max-w-xs">
            <Entrada
              type="search"
              value={buscar}
              onChange={(e) => setBuscar(e.target.value)}
              placeholder="Buscar medico"
              aria-label="Buscar medico"
              className="pl-9"
            />
          </label>
        </CardHeader>
        <div className="px-6 pt-2">
          <PestanasDeJornada
            idBase="pines-jornada"
            pestanas={pestanas}
            activa={jornadaActiva}
            alCambiar={setJornadaActiva}
            queSeCuenta={MEDICOS_CONTADOS}
          />
        </div>
        <PanelDeJornada idBase="pines-jornada" activa={jornadaActiva}>
          <CardContent padded={false}>
            {medicos === null ? (
              <TablaSkeleton columnas={COLUMNAS} filas={5} />
            ) : filtrados.length === 0 ? (
              <div className="p-5">
                {/* Vacio en las dos pestañas: mandar a "la otra" seria mentir. */}
                <EmptyState
                  icon={MagnifyingGlass}
                  title={buscar.trim() ? 'Ningún médico coincide' : 'No hay médicos activos'}
                  description={buscar.trim() ? 'Prueba con otro nombre.' : 'Los médicos activos aparecen aquí para asignarles su PIN.'}
                />
              </div>
            ) : deLaJornada.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  icon={MagnifyingGlass}
                  title={buscar.trim() ? 'Ningún médico coincide en esta jornada' : 'Nadie en esta jornada'}
                  description="Mira la otra pestaña: ahí están los de la otra jornada."
                />
              </div>
            ) : (
              <Tabla columnas={COLUMNAS}>
                {deLaJornada.map((medico) => {
                  const visible = visibles.has(medico.profesionalId)
                  return (
                    <tr key={medico.profesionalId} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-900">{medico.nombre}</p>
                        <p className="text-xs font-medium text-slate-500">{ETIQUETA_JORNADA[medico.jornada]}</p>
                      </td>
                      <td className="px-4 py-3 text-slate-600">{medico.consultorio ?? '—'}</td>
                      <td className="px-4 py-3">
                        <CeldaDelPin
                          nombre={medico.nombre}
                          pin={medico.pin}
                          visible={visible}
                          onAlternar={() => alternarVer(medico.profesionalId)}
                        />
                      </td>
                      <td className="px-4 py-3">
                        {medico.pin && puedeGestionar ? (
                          <Interruptor
                            activo={medico.pin.activo}
                            onChange={(valor) => cambiarEstado(medico, valor)}
                            etiqueta={`PIN activo de ${medico.nombre}`}
                          />
                        ) : null}
                        {medico.pin && !puedeGestionar ? (
                          <Badge tone={medico.pin.activo ? 'green' : 'slate'}>{medico.pin.activo ? 'Activo' : 'Desactivado'}</Badge>
                        ) : null}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-2">
                          {puedeGestionar ? (
                            <Button
                              size="sm"
                              variant={medico.pin ? 'secondary' : 'primary'}
                              loading={ocupado === medico.profesionalId}
                              onClick={() => (medico.pin ? setConfirmar({ tipo: 'cambiar', medico }) : void generar(medico))}
                            >
                              {medico.pin ? <ArrowsClockwise size={16} weight="bold" /> : <Key size={16} weight="bold" />}
                              {medico.pin ? 'Cambiar PIN' : 'Generar PIN'}
                            </Button>
                          ) : null}
                          {puedeGestionar ? (
                            <Button size="sm" variant="secondary" onClick={() => setEscribiendo(medico)} aria-label={`Escribir el PIN de ${medico.nombre}`}>
                              <PencilSimple size={16} weight="bold" />
                              Escribir PIN
                            </Button>
                          ) : null}
                          {medico.pin && puedeGestionar ? (
                            <Button size="sm" variant="secondary" onClick={() => setConfirmar({ tipo: 'eliminar', medico })} aria-label={`Eliminar el PIN de ${medico.nombre}`}>
                              <Trash size={16} weight="bold" />
                            </Button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </Tabla>
            )}
          </CardContent>
        </PanelDeJornada>
      </Card>

      <EscribirPin
        medico={escribiendo ? { profesionalId: escribiendo.profesionalId, nombre: escribiendo.nombre, tienePin: escribiendo.pin !== null } : null}
        onClose={() => setEscribiendo(null)}
        onHecho={(nombre, pin) => {
          setEscribiendo(null)
          setNuevo({ nombre, pin })
          void cargar()
        }}
      />

      <ConfirmModal
        open={nuevo !== null}
        onClose={() => setNuevo(null)}
        onConfirm={() => setNuevo(null)}
        title="PIN generado"
        description={nuevo ? `Entregaselo a ${nuevo.nombre}. Lo podras volver a ver en esta pantalla.` : undefined}
        confirmLabel="Listo"
      >
        <p className="my-2 rounded-lg border border-slate-200 bg-slate-50 py-4 text-center font-mono text-4xl font-semibold tracking-[0.3em] text-slate-900">{nuevo?.pin}</p>
      </ConfirmModal>

      <ConfirmModal
        open={confirmar !== null}
        onClose={() => setConfirmar(null)}
        onConfirm={() => {
          const pedido = confirmar
          setConfirmar(null)
          if (!pedido) return
          if (pedido.tipo === 'cambiar') void generar(pedido.medico)
          else void eliminar(pedido.medico)
        }}
        title={confirmar?.tipo === 'cambiar' ? 'Cambiar el PIN' : 'Eliminar el PIN'}
        description={
          confirmar?.tipo === 'cambiar'
            ? `Se sortea un PIN nuevo para ${confirmar.medico.nombre} y el actual deja de servir en el acto.`
            : `${confirmar?.medico.nombre ?? ''} no podra entrar con PIN hasta que le generes uno nuevo.`
        }
        confirmLabel={confirmar?.tipo === 'cambiar' ? 'Cambiar PIN' : 'Eliminar PIN'}
        danger={confirmar?.tipo === 'eliminar'}
      />
    </div>
  )
}
