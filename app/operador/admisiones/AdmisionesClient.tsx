'use client'

/**
 * Registro de llegada en admisiones.
 *
 * Es el paso que convierte una cita de la agenda en un turno en espera: el
 * paciente llega, da su documento, el funcionario confirma que se presento y
 * desde ese momento aparece en la fila de su profesional.
 *
 * El documento y el nombre completo solo se ven aqui, en una pantalla con
 * sesion: hacia la pantalla de la sala de espera no viaja ningun dato del
 * paciente, ni siquiera abreviado.
 *
 * Por eso esta pantalla termina en un COMPROBANTE con la hora, el consultorio
 * y el doctor: es lo que el funcionario le dicta al paciente. El codigo de
 * turno solo aparece si la sala trabaja con la cartelera de turno; con la de
 * nombres no se maneja y no se muestra.
 *
 * DISEÑO: las tres piezas (buscar, comprobante, citas) son secciones del mismo
 * ancho con la banda de titulo de todo el panel. Nada decorativo: es una
 * pantalla de mostrador, se lee de arriba abajo con el paciente enfrente.
 */

import { useCallback, useEffect, useState } from 'react'
import {
  ArrowClockwise,
  CheckCircle,
  FileText,
  IdentificationCard,
  Info,
  MagnifyingGlass,
  Prohibit,
  UserFocus,
  WifiSlash,
} from '@phosphor-icons/react/dist/ssr'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import EmptyState from '@/components/ui/EmptyState'
import { Skeleton } from '@/components/ui/Loader'
import { toast } from '@/components/ui/toast'
import { useCargaConReintento, useUltimaPeticion, useValorConRetraso } from '@/lib/hooks'
import { esReintentable, type ResultadoDeCarga } from '@/lib/api/reintento'
// El cliente COMPARTIDO, no una copia local. Esta pantalla tenia la suya, y por
// eso se quedaba fuera del manejo de sesion caducada: el funcionario seguia
// viendo la busqueda de siempre y creia haber registrado llegadas que la API
// estaba rechazando con un 401. Justo aqui es donde peor duele.
import { horaCorta, mensajeDeError, pedir } from '@/lib/api/cliente'
import { rotuloDeConsultorio } from '@/lib/turnos/nombre-consultorio'
import type { Cita, ComprobanteLlegada, Turno } from '@/lib/turnos/types'
import { useSinCodigoDeTurno } from '@/lib/api/diseno-sala'
import { cn } from '@/lib/ui'

/** Digitos minimos antes de consultar: menos que esto da media EPS. */
const MINIMO_DIGITOS = 4

/** "jueves, 11 de septiembre" — para que no haya duda de que no es hoy. */
function fechaLarga(iso: string) {
  return new Intl.DateTimeFormat('es-CO', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'America/Bogota',
  }).format(new Date(iso))
}

/**
 * El comprobante, mas la hora en que el paciente quedo en la fila. Esa hora
 * es la del turno (`fechaGeneracion`): el turno nace al registrar la llegada.
 */
type ComprobanteEnPantalla = ComprobanteLlegada & { horaLlegada: string | null }

/**
 * Lo que hay que decirle al paciente si su turno ya se cerro. Sin esto, "Ver
 * comprobante" dictaba un turno que ya no lo van a llamar.
 */
const AVISO_TURNO_CERRADO: Partial<Record<ComprobanteLlegada['estadoTurno'], string>> = {
  ATENDIDO: 'Este paciente ya fue atendido: su turno esta cerrado.',
  AUSENTE: 'A este paciente se le marco ausente cuando lo llamaron. Agendale una cita nueva.',
  CANCELADO: 'Este turno fue cancelado. Agendale una cita nueva.',
}

/** En que va el paciente que sigue abierto. */
const ESTADO_ABIERTO: Partial<Record<ComprobanteLlegada['estadoTurno'], string>> = {
  EN_ESPERA: 'En la fila de atencion',
  LLAMADO: 'Lo estan llamando a consulta',
  EN_ATENCION: 'En consulta ahora',
}

const etiquetaEstado: Record<Cita['estado'], { texto: string; tono: 'blue' | 'green' | 'amber' | 'red' }> = {
  PROGRAMADA: { texto: 'Programada', tono: 'blue' },
  PRESENTADO: { texto: 'Ya registro llegada', tono: 'green' },
  ATENDIDA: { texto: 'Atendida', tono: 'green' },
  CANCELADA: { texto: 'Cancelada', tono: 'red' },
}

/** Un dato del comprobante: rotulo en versalitas y el valor que se dicta. */
function Dato({ etiqueta, valor, destacado = false }: { etiqueta: string; valor: string; destacado?: boolean }) {
  return (
    <div className="min-w-0 px-6 py-4">
      <dt className="text-[13px] font-medium text-slate-700">{etiqueta}</dt>
      <dd
        className={cn(
          'mt-1 truncate font-semibold leading-tight tabular-nums',
          destacado ? 'text-2xl text-brand-700' : 'text-lg text-slate-900',
        )}
      >
        {valor}
      </dd>
    </div>
  )
}

export default function AdmisionesClient() {
  const [documento, setDocumento] = useState('')
  // El documento que de verdad se consulta. Lo pone la pausa al escribir o,
  // sin esperar, el boton Buscar / la tecla Enter.
  const [consulta, setConsulta] = useState('')
  const [citas, setCitas] = useState<Cita[] | null>(null)
  // Citas del paciente en otros dias. No se les registra la llegada; estan
  // para poder decirle "su cita es el jueves" en vez de "no tiene citas".
  const [otras, setOtras] = useState<Cita[]>([])
  const [buscando, setBuscando] = useState(false)
  const [registrando, setRegistrando] = useState<string | null>(null)
  const [comprobante, setComprobante] = useState<ComprobanteEnPantalla | null>(null)
  /*
   * QUE SE LE DICE AL PACIENTE DEPENDE DE LA PANTALLA DE LA SALA.
   *
   * Si la cartelera tiene activa la columna "Turno", el paciente va a buscar
   * su codigo en el televisor: hay que dictarselo. Si no, el codigo no se
   * maneja y no se muestra en ninguna parte: se le dice que este pendiente de
   * su nombre (ver `muestraCodigoDeTurno`).
   */
  const conNombreEnPantalla = useSinCodigoDeTurno()

  // Si la ultima busqueda fallo. Mientras tanto no se muestra ninguna cita:
  // antes quedaban a la vista las del paciente ANTERIOR, con su boton de
  // "Registrar llegada", bajo el documento del nuevo.
  // Y si se reintenta sola: un 400 o un 403 no, y decirlo seria mentirle.
  const [falloBusqueda, setFalloBusqueda] = useState<{ mensaje: string; reintentable: boolean } | null>(null)

  // Busca sola al dejar de escribir.
  const documentoDiferido = useValorConRetraso(documento, 400)
  useEffect(() => {
    setConsulta(documentoDiferido.trim())
  }, [documentoDiferido])

  // La ultima busqueda gana: la respuesta de un documento que el operador ya
  // reemplazo al seguir escribiendo se descarta.
  const busquedas = useUltimaPeticion()

  const buscar = useCallback(async (): Promise<ResultadoDeCarga> => {
    const buscado = consulta
    const peticion = busquedas.iniciar()
    setCitas(null)
    setOtras([])
    setFalloBusqueda(null)
    if (buscado.length < MINIMO_DIGITOS) {
      setBuscando(false)
      return
    }
    setBuscando(true)
    setComprobante(null)
    try {
      // Por POST y en el cuerpo: en la URL, la cedula quedaba en el log del servidor.
      const encontradas = await pedir<{ citas: Cita[]; otras: Cita[] }>('/api/turnos/citas', {
        method: 'POST',
        body: JSON.stringify({ documento: buscado }),
        signal: peticion.signal,
      })
      if (!peticion.esVigente()) return 'reemplazada'
      setCitas(encontradas.citas)
      setOtras(encontradas.otras ?? [])
    } catch (error) {
      if (!peticion.esVigente()) return 'reemplazada'
      setFalloBusqueda({
        mensaje: mensajeDeError(error) ?? 'No hubo respuesta del servidor.',
        reintentable: esReintentable(error),
      })
      // Se relanza para que `useCargaConReintento` lo reintente solo si el
      // fallo es pasajero (sin red, 429, 500).
      throw error
    } finally {
      if (peticion.esVigente()) setBuscando(false)
    }
  }, [consulta, busquedas])

  // Con reintento: un corte de red no deja al operador esperando a que vuelva
  // a escribir el mismo documento, que antes no buscaba de nuevo.
  const reintentarBusqueda = useCargaConReintento(buscar)

  useEffect(() => {
    void reintentarBusqueda()
  }, [buscar, reintentarBusqueda])

  /** Buscar ya, sin esperar la pausa. Con el mismo documento, vuelve a consultar. */
  function buscarAhora(evento: React.FormEvent) {
    evento.preventDefault()
    const buscado = documento.trim()
    if (buscado.length < MINIMO_DIGITOS) {
      toast.info('Documento incompleto', `Escribe al menos ${MINIMO_DIGITOS} digitos.`)
      return
    }
    if (buscado === consulta) void reintentarBusqueda()
    else setConsulta(buscado)
  }

  /**
   * Registra la llegada, o recupera el comprobante si ya estaba registrada.
   *
   * El servidor es idempotente: si la respuesta de la primera vez se perdio por
   * la red, el reintento devuelve el MISMO turno (`yaRegistrada`) en vez de un
   * error. Antes el funcionario leia "esta cita ya registro la llegada" y el
   * turno y el consultorio que tenia que dictarle al paciente no aparecian
   * nunca. El mismo camino sirve para volver a ver el comprobante.
   */
  async function registrarLlegada(cita: Cita) {
    setRegistrando(cita.id)
    try {
      const { turno, comprobante: entregado, yaRegistrada } = await pedir<{
        turno: Turno
        comprobante: ComprobanteLlegada
        yaRegistrada?: boolean
      }>('/api/turnos/citas/llegada', {
        method: 'POST',
        body: JSON.stringify({ citaId: cita.id }),
      })
      setComprobante({ ...entregado, horaLlegada: turno?.fechaGeneracion ?? null })
      setCitas((previas) =>
        previas?.map((c) =>
          c.id === cita.id ? { ...c, estado: 'PRESENTADO', codigoTurno: entregado.codigo } : c,
        ) ?? null,
      )
      if (yaRegistrada) {
        toast.info(
          'La llegada ya estaba registrada',
          conNombreEnPantalla ? `${cita.nombrePaciente} ya esta en la fila.` : `Su turno es el ${entregado.codigo}.`,
        )
      } else {
        toast.success(
          'Llegada registrada',
          conNombreEnPantalla ? `${cita.nombrePaciente} quedo en la fila.` : `Turno ${entregado.codigo} para ${cita.nombrePaciente}.`,
        )
      }
    } catch (error) {
      toast.error('No se pudo registrar la llegada', error instanceof Error ? error.message : undefined)
    } finally {
      setRegistrando(null)
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <Card padded={false}>
        <CardHeader>
          <div className="min-w-0">
            <CardTitle>Buscar al paciente</CardTitle>
            <CardDescription>Las citas del dia aparecen solas al escribir el documento.</CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={buscarAhora}>
            <label
              htmlFor="documento-paciente"
              className="mb-1.5 block text-[13px] font-medium text-slate-700"
            >
              Numero de documento
            </label>
            <div className="flex flex-col gap-3 sm:flex-row">
              <div className="relative min-w-0 flex-1">
                <IdentificationCard
                  size={20}
                 
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  id="documento-paciente"
                  type="text"
                  inputMode="numeric"
                  maxLength={20}
                  autoComplete="off"
                  autoFocus
                  value={documento}
                  onChange={(e) => setDocumento(e.target.value)}
                  placeholder="Cedula del paciente"
                  className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-11 pr-4 text-base font-semibold tabular-nums text-slate-900 outline-none transition placeholder:font-medium placeholder:text-slate-400 focus:border-brand-500 focus:ring-4 focus:ring-brand-100"
                />
              </div>
              <Button type="submit" loading={buscando} className="sm:w-36">
                {buscando ? null : <MagnifyingGlass size={17} weight="bold" />}
                Buscar
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {comprobante && AVISO_TURNO_CERRADO[comprobante.estadoTurno] ? (
        <div role="status" className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 px-5 py-4">
          <Info size={22} weight="fill" className="mt-0.5 shrink-0 text-amber-600" aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-amber-800">
              {conNombreEnPantalla ? (comprobante.nombrePaciente ?? 'Paciente') : `Turno ${comprobante.codigo}`}
            </p>
            <p className="mt-0.5 text-sm font-medium text-amber-900">{AVISO_TURNO_CERRADO[comprobante.estadoTurno]}</p>
          </div>
        </div>
      ) : comprobante ? (
        /*
          EL COMPROBANTE, COMO UNA FICHA.

          Banda verde con el estado, el nombre del paciente y debajo una fila de
          datos separados por lineas finas: lo que se le dicta, en el orden en
          que se dice. El color se queda en la banda; el resto es blanco.
        */
        <section
          aria-label="Comprobante de llegada"
          className="overflow-hidden rounded-lg border border-emerald-200 bg-white shadow-[var(--sombra-md)]"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-6 py-3.5">
            <p className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <CheckCircle size={18} weight="fill" className="text-emerald-600" aria-hidden="true" />
              Llegada registrada
            </p>
            <p className="text-xs font-medium text-emerald-800">
              {comprobante.horaLlegada ? `A las ${horaCorta(comprobante.horaLlegada)}` : null}
              {comprobante.horaLlegada && ESTADO_ABIERTO[comprobante.estadoTurno] ? ' · ' : null}
              {ESTADO_ABIERTO[comprobante.estadoTurno] ?? null}
            </p>
          </div>

          <div className="px-6 pb-2 pt-5">
            <p className="text-[13px] font-medium text-slate-700">Paciente</p>
            <p className="mt-1 text-2xl font-semibold leading-tight tracking-[-0.02em] text-slate-900">
              {comprobante.nombrePaciente ?? 'Paciente en la fila'}
            </p>
          </div>

          <dl
            className={cn(
              'grid divide-y divide-slate-100 border-t border-slate-100 sm:divide-x sm:divide-y-0',
              conNombreEnPantalla ? 'sm:grid-cols-3' : 'sm:grid-cols-4',
            )}
          >
            <Dato etiqueta="Hora de la cita" valor={comprobante.horaCita ? horaCorta(comprobante.horaCita) : 'Sin hora'} />
            <Dato etiqueta="Consultorio" valor={comprobante.moduloNombre ? rotuloDeConsultorio({ nombre: comprobante.moduloNombre, numero: comprobante.moduloNumero }) : 'Se indica en pantalla'} />
            <Dato etiqueta="Profesional" valor={comprobante.profesionalNombre ?? comprobante.servicioNombre} />
            {/* Con la cartelera de turno, el codigo es lo que el paciente va a ver en el televisor. */}
            {conNombreEnPantalla ? null : <Dato etiqueta="Turno" valor={comprobante.codigo} destacado />}
          </dl>

          <div className="flex items-start gap-3 border-t border-slate-100 bg-slate-50/70 px-6 py-3.5">
            <Info size={18} weight="fill" className="mt-0.5 shrink-0 text-brand-500" aria-hidden="true" />
            {conNombreEnPantalla ? (
              <p className="text-sm leading-6 text-slate-600">
                Indiquele que espere en la sala: cuando lo llamen, la pantalla mostrara{' '}
                <strong className="font-semibold text-slate-900">su nombre</strong> y el consultorio. No necesita
                recordar ningun numero de turno.
              </p>
            ) : (
              <p className="text-sm leading-6 text-slate-600">
                Indiquele que espere en la sala: la pantalla mostrara{' '}
                <strong className="font-semibold text-slate-900">solo su turno {comprobante.codigo}</strong> y el
                consultorio; su nombre no se muestra ni se dice en voz alta.
              </p>
            )}
          </div>
        </section>
      ) : null}

      {buscando ? (
        <Card padded={false}>
          <CardHeader>
            <Skeleton className="h-4 w-36" />
          </CardHeader>
          <ul className="divide-y divide-slate-100" aria-busy="true" aria-label="Buscando citas">
            {Array.from({ length: 2 }).map((_, i) => (
              <li key={i} className="flex items-center gap-4 px-6 py-4">
                <Skeleton className="h-5 w-20 shrink-0" />
                <div className="min-w-0 flex-1">
                  <Skeleton className="h-4 w-48 max-w-full" />
                  <Skeleton className="mt-2 h-3 w-36 max-w-full" />
                </div>
                <Skeleton className="h-9 w-36 shrink-0" />
              </li>
            ))}
          </ul>
        </Card>
      ) : falloBusqueda ? (
        <EmptyState
          icon={WifiSlash}
          title="No se pudo buscar"
          description={
            falloBusqueda.reintentable
              ? `${falloBusqueda.mensaje} La busqueda se reintenta sola.`
              : falloBusqueda.mensaje
          }
          action={
            <Button variant="secondary" onClick={() => void reintentarBusqueda()}>
              <ArrowClockwise size={17} weight="bold" />
              Reintentar
            </Button>
          }
        />
      ) : citas === null ? (
        <EmptyState
          icon={UserFocus}
          title="Busca por documento"
          description="Escribe el numero de documento del paciente para ver sus citas de hoy y registrar su llegada."
        />
      ) : citas.length === 0 ? (
        <EmptyState
          icon={UserFocus}
          title="No tiene cita para hoy"
          description={
            otras.length > 0
              ? 'Este paciente si tiene cita, pero en otra fecha. Mirala abajo y confirmasela; hoy no se le puede registrar la llegada.'
              : 'Verifica el numero. Si el paciente no tiene cita, atiendelo por la fila de ventanilla.'
          }
        />
      ) : (
        <Card padded={false}>
          <CardHeader>
            <div className="min-w-0">
              <CardTitle>Citas de hoy ({citas.length})</CardTitle>
              <CardDescription>Confirma la llegada de la cita que corresponda.</CardDescription>
            </div>
          </CardHeader>
          <ul className="divide-y divide-slate-100">
            {citas.map((cita) => {
              const estado = etiquetaEstado[cita.estado]
              // Medico, consultorio o servicio fuera de uso: no se ofrece el
              // boton que el servidor rechazaria; se dice por que.
              const fueraDeUso = cita.estado === 'PROGRAMADA' ? cita.noSeAdmisionaPorque : null
              const puedeRegistrar = cita.estado === 'PROGRAMADA' && !fueraDeUso
              // Ya llego: se le puede volver a dictar su comprobante sin crear otro turno.
              const puedeVerComprobante = cita.estado === 'PRESENTADO'

              return (
                <li key={cita.id} className="flex flex-wrap items-center gap-x-6 gap-y-3 px-6 py-5">
                  {/* La hora nunca se parte: "01:45 p. m." en una sola linea. */}
                  <span className="shrink-0 whitespace-nowrap border-r border-slate-100 pr-6 text-lg font-semibold tabular-nums text-slate-900">
                    {horaCorta(cita.horaCita)}
                  </span>
                  <div className="min-w-[12rem] flex-1">
                    <p className="truncate text-base font-semibold text-slate-900">{cita.nombrePaciente}</p>
                    <p className="mt-1 text-sm tabular-nums text-slate-500">
                      Documento {cita.documentoPaciente}
                      {cita.codigoTurno && !conNombreEnPantalla ? (
                        <>
                          {' · Turno '}
                          <strong className="font-semibold text-slate-900">{cita.codigoTurno}</strong>
                        </>
                      ) : null}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-3">
                    <Badge tone={estado.tono}>{estado.texto}</Badge>
                    {fueraDeUso ? (
                      <p className="flex max-w-sm items-start gap-2 text-sm text-slate-600">
                        <Prohibit size={16} weight="bold" className="mt-0.5 shrink-0 text-slate-500" />
                        {fueraDeUso}
                      </p>
                    ) : null}
                    {puedeRegistrar ? (
                      <Button size="sm" loading={registrando === cita.id} onClick={() => registrarLlegada(cita)}>
                        <CheckCircle size={16} weight="bold" />
                        Registrar llegada
                      </Button>
                    ) : null}
                    {puedeVerComprobante ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        loading={registrando === cita.id}
                        onClick={() => registrarLlegada(cita)}
                      >
                        <FileText size={16} weight="bold" />
                        Ver comprobante
                      </Button>
                    ) : null}
                  </div>
                </li>
              )
            })}
          </ul>
        </Card>
      )}

      {/*
        Citas de OTROS dias: sin boton, a proposito.

        Antes la busqueda devolvia las citas de cualquier fecha y la lista se
        mostraba solo con la hora, asi que una cita de la semana entrante se
        veia igual que una de hoy y se le podia registrar la llegada: el
        paciente entraba a la fila de un dia que no era el suyo y quemaba la
        cita. Aqui salen aparte, con la fecha bien visible, para poder decirle
        cuando le toca.
      */}
      {otras.length > 0 ? (
        <Card padded={false}>
          <CardHeader>
            <div className="min-w-0">
              <CardTitle>Tiene cita en otra fecha ({otras.length})</CardTitle>
              <CardDescription>
                No son de hoy, asi que no se les registra la llegada. Confirmale al paciente el dia y la hora.
              </CardDescription>
            </div>
          </CardHeader>
          <ul className="divide-y divide-slate-100">
            {otras.map((cita) => (
              <li key={cita.id} className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
                <div className="min-w-0">
                  <p className="truncate text-base font-semibold text-slate-900">{cita.nombrePaciente}</p>
                  <p className="mt-1 whitespace-nowrap text-sm font-medium capitalize text-amber-700">
                    {fechaLarga(cita.horaCita)} · {horaCorta(cita.horaCita)}
                  </p>
                </div>
                <Badge tone="amber">Otra fecha</Badge>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
    </div>
  )
}
