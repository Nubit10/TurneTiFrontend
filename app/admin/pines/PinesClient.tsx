'use client'

/**
 * El administrador maneja los PIN de los medicos: los sortea, los vuelve a
 * ver para dictarselos o imprimirlos, los cambia, los desactiva o los elimina.
 *
 * SPEC-40: el PIN nuevo es `AAA-999999` (`v2`) y lo genera el sistema (ya no
 * se escribe a mano: el `PUT` da 410). Los PIN viejos (`v1`, 6 digitos) se
 * marcan con «PIN viejo» y se pasan al nuevo uno a uno o todos con
 * «Generar los PIN nuevos».
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { ArrowsClockwise, Copy, DotsThree, Key, MagnifyingGlass, Plus, Printer, Sparkle, Trash } from '@phosphor-icons/react'
import FranjaDeAviso from '@/components/ui/FranjaDeAviso'
import Modal from '@/components/ui/Modal'
import { BOTONES_DEL_PIE } from '@/components/ui/PasosDeVentana'
import { Popover, PopoverClose, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from '@/lib/ui'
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
  pinesPasadosDesdeBackend,
  pinSorteadoDesdeBackend,
  rutaPinDelMedico,
  RUTA_PASAR_AL_PIN_NUEVO,
  RUTA_PINES_DE_MEDICOS,
  type MedicoConPin,
} from '@/lib/consultorio/pines-del-backend'
import { jornadaDeAhora, repartirPorJornada, type JornadaDePestana, type RangoDePestana } from '@/lib/turnos/pestanas-de-jornada'
import AvisoFrenoGlobal, { type FrenoGlobal } from './AvisoFrenoGlobal'
import CeldaDelPin from './CeldaDelPin'
import { imprimirPines } from './imprimir-pines'

type Medico = MedicoConPin

const COLUMNAS = ['Médico', 'Consultorio', 'PIN', 'Acceso', '']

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
  const [confirmarPasarTodos, setConfirmarPasarTodos] = useState(false)
  const [pasandoTodos, setPasandoTodos] = useState(false)
  const [confirmarTodos, setConfirmarTodos] = useState(false)
  const [generandoTodos, setGenerandoTodos] = useState<{ hechos: number; total: number } | null>(null)
  const [generados, setGenerados] = useState<{ nombre: string; pin: string | null; error?: string }[] | null>(null)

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
  const sinPinDeLaJornada = deLaJornada.filter((m) => !m.pin)
  // En todas las jornadas: «Generar los PIN nuevos» los pasa a todos de una vez.
  const conPinViejo = (medicos ?? []).filter((m) => m.activo && m.pin?.formato === 'v1')

  /** `POST /professional-pins/upgrade`: todos los PIN viejos pasan al nuevo y esos medicos salen. */
  async function pasarTodosAlPinNuevo() {
    setPasandoTodos(true)
    try {
      const pasados = pinesPasadosDesdeBackend(await pedir<unknown>(RUTA_PASAR_AL_PIN_NUEVO, { method: 'POST' }))
      toast.success(
        pasados === 1 ? '1 PIN nuevo' : `${pasados} PIN nuevos`,
        'Míralos en la tabla con el ojo, o imprímelos, y entrégaselos a cada médico.',
      )
      await cargar()
    } catch (error) {
      toast.error('No se pudieron generar los PIN nuevos', mensajeDeError(error))
    } finally {
      setPasandoTodos(false)
    }
  }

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

  /** Uno tras otro (no en paralelo): el servidor frena las rafagas de PIN. */
  async function generarTodos(pendientes: Medico[]) {
    const resultado: { nombre: string; pin: string | null; error?: string }[] = []
    setGenerandoTodos({ hechos: 0, total: pendientes.length })
    for (const medico of pendientes) {
      try {
        const pin = pinSorteadoDesdeBackend(await pedir<unknown>(rutaPinDelMedico(medico.profesionalId), { method: 'POST' }))
        resultado.push({ nombre: medico.nombre, pin })
      } catch (error) {
        resultado.push({ nombre: medico.nombre, pin: null, error: mensajeDeError(error) })
      }
      setGenerandoTodos({ hechos: resultado.length, total: pendientes.length })
    }
    setGenerandoTodos(null)
    setGenerados(resultado)
    await cargar()
  }

  async function copiarGenerados() {
    const texto = (generados ?? []).filter((g) => g.pin).map((g) => `${g.nombre}: ${g.pin}`).join('\n')
    try {
      await navigator.clipboard.writeText(texto)
      toast.success('Lista copiada', 'Pégala donde la necesites para entregar cada PIN.')
    } catch {
      toast.error('No se pudo copiar', 'Copia los PIN a mano desde la lista.')
    }
  }

  async function cambiarEstado(medico: Medico, activo: boolean) {
    try {
      await pedir(rutaPinDelMedico(medico.profesionalId), { method: 'PATCH', body: JSON.stringify({ isActive: activo }) })
      toast.info(activo ? 'Acceso habilitado' : 'Acceso deshabilitado', activo ? `${medico.nombre} ya puede entrar con su PIN.` : `${medico.nombre} no podrá entrar hasta que lo habilites.`)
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
          Los médicos entran <strong className="font-semibold">solo con su PIN</strong> (3 letras y 6 números, como{' '}
          <span className="font-mono font-semibold">ABC-123456</span>), desde el botón{' '}
          <strong className="font-semibold">¿Eres médico?</strong> del inicio de sesión o en{' '}
          <span className="font-mono">/medico</span>. No necesitan el código del hospital. Cada PIN abre únicamente la agenda de su médico.
        </p>
      </div>
      {puedeGestionar && conPinViejo.length > 0 ? (
        <FranjaDeAviso
          icono={Sparkle}
          cuenta={conPinViejo.length}
          titulo={conPinViejo.length === 1 ? '1 médico tiene el PIN viejo' : `${conPinViejo.length} médicos tienen el PIN viejo`}
          descripcion="Los PIN de 6 números dejan de servir el 28 de diciembre. Genera los nuevos y entrégaselos."
          elementos={conPinViejo.map((m) => m.nombre)}
          accion={{ texto: pasandoTodos ? 'Generando…' : 'Generar los PIN nuevos', onClick: () => setConfirmarPasarTodos(true) }}
        />
      ) : null}

      <Card padded={false}>
        <CardHeader>
          <CardTitle>
            Médicos {medicos ? `(${deLaJornada.length})` : ''}
          </CardTitle>
          <label className="relative block w-full max-w-xs">
            <Entrada
              type="search"
              value={buscar}
              onChange={(e) => setBuscar(e.target.value)}
              placeholder="Buscar médico"
              aria-label="Buscar médico"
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
        {puedeGestionar && sinPinDeLaJornada.length > 0 ? (
          <div className="px-6 pt-3">
            <FranjaDeAviso
              icono={Key}
              cuenta={sinPinDeLaJornada.length}
              titulo={sinPinDeLaJornada.length === 1 ? '1 médico de esta jornada no tiene PIN' : `${sinPinDeLaJornada.length} médicos de esta jornada no tienen PIN`}
              descripcion="Sin PIN no pueden abrir su consultorio. Genera los que faltan de una vez y entrégaselos."
              elementos={sinPinDeLaJornada.map((m) => m.nombre)}
              accion={{ texto: sinPinDeLaJornada.length === 1 ? 'Generar el PIN' : `Generar los ${sinPinDeLaJornada.length} PIN`, onClick: () => setConfirmarTodos(true) }}
            />
          </div>
        ) : null}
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
                        <div className="flex items-center gap-3">
                          <span aria-hidden className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand-50 text-xs font-bold text-brand-700">
                            {iniciales(medico.nombre)}
                          </span>
                          <span className="min-w-0">
                            <span className="block font-medium text-slate-900">{medico.nombre}</span>
                            <span className="block text-xs font-medium text-slate-500">{ETIQUETA_JORNADA[medico.jornada]}</span>
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-600">{medico.consultorio ?? '—'}</td>
                      <td className="px-4 py-3">
                        <span className="inline-flex flex-wrap items-center gap-2">
                          <CeldaDelPin
                            nombre={medico.nombre}
                            pin={medico.pin}
                            visible={visible}
                            onAlternar={() => alternarVer(medico.profesionalId)}
                          />
                          {medico.pin?.formato === 'v1' ? <Badge tone="amber">PIN viejo</Badge> : null}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        {medico.pin && puedeGestionar ? (
                          <span className="inline-flex items-center gap-2.5">
                            <Interruptor
                              activo={medico.pin.activo}
                              onChange={(valor) => cambiarEstado(medico, valor)}
                              etiqueta={`PIN activo de ${medico.nombre}`}
                            />
                            <span className={cn('text-xs font-semibold', medico.pin.activo ? 'text-emerald-700' : 'text-slate-500')}>
                              {medico.pin.activo ? 'Habilitado' : 'Deshabilitado'}
                            </span>
                          </span>
                        ) : null}
                        {!medico.pin ? <span className="text-xs font-medium text-slate-400">Sin acceso</span> : null}
                        {medico.pin && !puedeGestionar ? (
                          <Badge tone={medico.pin.activo ? 'green' : 'slate'}>{medico.pin.activo ? 'Habilitado' : 'Deshabilitado'}</Badge>
                        ) : null}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end">
                          {puedeGestionar && !medico.pin ? (
                            <Button
                              size="sm"
                              variant="secondary"
                              loading={ocupado === medico.profesionalId}
                              onClick={() => void generar(medico)}
                              aria-label={`Generar PIN para ${medico.nombre}`}
                              className="border-brand-200 text-brand-700 hover:bg-brand-50"
                            >
                              {ocupado === medico.profesionalId ? null : <Plus size={16} weight="bold" />} Generar PIN
                            </Button>
                          ) : null}
                          {puedeGestionar && medico.pin ? (
                            <MenuDelPin
                              nombre={medico.nombre}
                              ocupado={ocupado === medico.profesionalId}
                              viejo={medico.pin.formato === 'v1'}
                              puedeImprimir={Boolean(medico.pin.pin)}
                              alCambiar={() => setConfirmar({ tipo: 'cambiar', medico })}
                              alImprimir={() => medico.pin?.pin && imprimirPines([{ nombre: medico.nombre, pin: medico.pin.pin }])}
                              alQuitar={() => setConfirmar({ tipo: 'eliminar', medico })}
                            />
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

      <ConfirmModal
        open={confirmarTodos}
        onClose={() => setConfirmarTodos(false)}
        onConfirm={() => {
          setConfirmarTodos(false)
          void generarTodos(sinPinDeLaJornada)
        }}
        title={sinPinDeLaJornada.length === 1 ? 'Generar el PIN que falta' : `Generar ${sinPinDeLaJornada.length} PIN`}
        description="El sistema crea un PIN para cada médico de esta jornada que no tiene. Al terminar verás la lista para entregárselos."
        confirmLabel="Generar"
      />

      <Modal
        open={generandoTodos !== null || generados !== null}
        onClose={() => (generandoTodos ? undefined : setGenerados(null))}
        size="lg"
        title={generandoTodos ? 'Generando PIN…' : 'PIN generados'}
        description={
          generandoTodos
            ? `${generandoTodos.hechos} de ${generandoTodos.total}. No cierres esta ventana.`
            : 'Entrégale a cada médico su PIN. También los puedes ver después en la tabla.'
        }
        headerIcon={
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700">
            <Key size={20} weight="bold" />
          </span>
        }
        footer={
          generados ? (
            <div className={BOTONES_DEL_PIE}>
              <div className="flex">
                <Button variant="secondary" onClick={() => void copiarGenerados()} disabled={!generados.some((g) => g.pin)}>
                  <Copy size={16} weight="bold" /> Copiar lista
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => imprimirPines(generados.flatMap((g) => (g.pin ? [{ nombre: g.nombre, pin: g.pin }] : [])))}
                  disabled={!generados.some((g) => g.pin)}
                >
                  <Printer size={16} weight="bold" /> Imprimir
                </Button>
                <Button onClick={() => setGenerados(null)}>Listo</Button>
              </div>
            </div>
          ) : null
        }
      >
        {generandoTodos ? (
          <div className="h-2 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuemin={0} aria-valuemax={generandoTodos.total} aria-valuenow={generandoTodos.hechos}>
            <div className="h-full rounded-full bg-brand-600 transition-[width]" style={{ width: `${(generandoTodos.hechos / Math.max(1, generandoTodos.total)) * 100}%` }} />
          </div>
        ) : (
          <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
            {(generados ?? []).map((g) => (
              <li key={g.nombre} className="flex items-center justify-between gap-3 px-4 py-2.5">
                <span className="min-w-0 truncate text-sm font-medium text-slate-900">{g.nombre}</span>
                {g.pin ? (
                  <span className="shrink-0 font-mono text-lg font-semibold tracking-[0.12em] text-slate-900">{g.pin}</span>
                ) : g.error ? (
                  <span className="shrink-0 text-xs font-semibold text-red-600" title={g.error}>No se pudo generar</span>
                ) : (
                  <span className="shrink-0 text-xs text-slate-500">Míralo en la tabla</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </Modal>

      <ConfirmModal
        open={confirmarPasarTodos}
        onClose={() => setConfirmarPasarTodos(false)}
        onConfirm={() => {
          setConfirmarPasarTodos(false)
          void pasarTodosAlPinNuevo()
        }}
        title={conPinViejo.length === 1 ? 'Generar el PIN nuevo' : `Generar ${conPinViejo.length} PIN nuevos`}
        description="Cada médico con PIN viejo recibe uno nuevo (3 letras y 6 números). Su PIN viejo deja de servir en el acto y, si está dentro de su consultorio, la sesión se cierra. Después entrégale a cada uno su PIN nuevo."
        confirmLabel="Generar los PIN nuevos"
      />

      <ConfirmModal
        open={nuevo !== null}
        onClose={() => setNuevo(null)}
        onConfirm={() => setNuevo(null)}
        title="PIN generado"
        description={nuevo ? `Entrégaselo a ${nuevo.nombre}. Lo podrás volver a ver en esta pantalla.` : undefined}
        confirmLabel="Listo"
      >
        <p className="my-2 rounded-lg border border-slate-200 bg-slate-50 py-4 text-center font-mono text-4xl font-semibold tracking-[0.12em] text-slate-900">{nuevo?.pin}</p>
        <Button variant="secondary" size="sm" className="w-full" onClick={() => nuevo && imprimirPines([nuevo])}>
          <Printer size={16} weight="bold" /> Imprimir
        </Button>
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
        title={confirmar?.tipo === 'cambiar' ? (confirmar.medico.pin?.formato === 'v1' ? 'Cambiar al PIN nuevo' : 'Generar un PIN nuevo') : 'Eliminar el PIN'}
        description={
          confirmar?.tipo === 'cambiar'
            ? `Se genera un PIN nuevo para ${confirmar.medico.nombre} y el actual deja de servir en el acto (si está en su consultorio, tendrá que volver a entrar).`
            : `${confirmar?.medico.nombre ?? ''} no podrá entrar con PIN hasta que le generes uno nuevo.`
        }
        confirmLabel={confirmar?.tipo === 'cambiar' ? (confirmar.medico.pin?.formato === 'v1' ? 'Cambiar al PIN nuevo' : 'Generar PIN nuevo') : 'Eliminar PIN'}
        danger={confirmar?.tipo === 'eliminar'}
      />
    </div>
  )
}

function iniciales(nombre: string): string {
  const partes = nombre.trim().split(/\s+/)
  const segunda = partes.length >= 3 ? partes[2] : partes[1]
  return ((partes[0]?.[0] ?? '') + (segunda?.[0] ?? '')).toLocaleUpperCase('es')
}

/**
 * Lo que se hace con un PIN que ya existe, en un solo menú "⋯": antes eran
 * tres botones por fila y la tabla se veía cargada. Cada opción dice en una
 * línea qué pasa.
 */
function OpcionDelMenu({ icono, titulo, ayuda, alElegir, peligro = false }: { icono: React.ReactNode; titulo: string; ayuda: string; alElegir: () => void; peligro?: boolean }) {
  return (
    <PopoverClose asChild>
      <button
        type="button"
        onClick={alElegir}
        className={cn('flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left outline-none transition-colors focus-visible:bg-slate-100', peligro ? 'hover:bg-red-50' : 'hover:bg-slate-100')}
      >
        <span className={cn('mt-0.5 shrink-0', peligro ? 'text-red-600' : 'text-slate-500')}>{icono}</span>
        <span className="min-w-0">
          <span className={cn('block text-sm font-semibold', peligro ? 'text-red-600' : 'text-slate-800')}>{titulo}</span>
          <span className="block text-xs leading-4 text-slate-500">{ayuda}</span>
        </span>
      </button>
    </PopoverClose>
  )
}

function MenuDelPin({
  nombre,
  ocupado,
  viejo,
  puedeImprimir,
  alCambiar,
  alImprimir,
  alQuitar,
}: {
  nombre: string
  ocupado: boolean
  viejo: boolean
  puedeImprimir: boolean
  alCambiar: () => void
  alImprimir: () => void
  alQuitar: () => void
}) {
  const opcion = (icono: React.ReactNode, titulo: string, ayuda: string, alElegir: () => void, peligro = false) => (
    <OpcionDelMenu icono={icono} titulo={titulo} ayuda={ayuda} alElegir={alElegir} peligro={peligro} />
  )
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button size="sm" variant="secondary" loading={ocupado} aria-label={`Opciones del PIN de ${nombre}`}>
          {ocupado ? null : <DotsThree size={18} weight="bold" />} Opciones
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72 p-1.5">
        {viejo
          ? opcion(<Sparkle size={18} weight="bold" />, 'Cambiar al PIN nuevo', 'Le da uno de 3 letras y 6 números; el viejo deja de funcionar.', alCambiar)
          : opcion(<ArrowsClockwise size={18} weight="bold" />, 'Generar un PIN nuevo', 'El sistema crea otro y el actual deja de funcionar.', alCambiar)}
        {puedeImprimir ? opcion(<Printer size={18} weight="bold" />, 'Imprimir', 'Una tarjeta con su nombre, su PIN y cómo entrar.', alImprimir) : null}
        <div className="my-1 border-t border-slate-100" />
        {opcion(<Trash size={18} weight="bold" />, 'Eliminar PIN', 'Perderá el acceso hasta que se le asigne otro.', alQuitar, true)}
      </PopoverContent>
    </Popover>
  )
}
