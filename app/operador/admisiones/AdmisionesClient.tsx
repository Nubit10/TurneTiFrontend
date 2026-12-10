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
 * Por eso esta pantalla termina en un COMPROBANTE (SPEC-18): el codigo en
 * grande, el consultorio, el medico, la hora y cuantos van antes. Es la misma
 * ventana de Citas y de la Agenda (`ComprobanteDeLlegada`).
 *
 * Backend: `POST /appointments/search { document }` y
 * `POST /appointments/:id/arrival` (ver `lib/contratos/llegada.ts`).
 *
 * DISEÑO: las tres piezas (buscar, comprobante, citas) son secciones del mismo
 * ancho con la banda de titulo de todo el panel. Nada decorativo: es una
 * pantalla de mostrador, se lee de arriba abajo con el paciente enfrente.
 */

import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ArrowClockwise,
  CheckCircle,
  FileText,
  IdentificationCard,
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
import { useCargaConReintento, useRecargaEnVivo, useUltimaPeticion, useValorConRetraso } from '@/lib/hooks'
import { esReintentable, type ResultadoDeCarga } from '@/lib/api/reintento'
// El cliente COMPARTIDO, no una copia local. Esta pantalla tenia la suya, y por
// eso se quedaba fuera del manejo de sesion caducada: el funcionario seguia
// viendo la busqueda de siempre y creia haber registrado llegadas que la API
// estaba rechazando con un 401. Justo aqui es donde peor duele.
import { horaCorta, hoyEnColombia, mensajeDeError, pedir } from '@/lib/api/cliente'
import type { Cita } from '@/lib/turnos/types'
import { RUTA_BUSQUEDA_DE_CITAS } from '@/lib/contratos/llegada'
import { busquedaDesdeBackend, ETIQUETA_DEL_TURNO, type CitaDeAdmision } from '@/lib/citas/llegada'
import { useRegistroDeLlegada } from '@/components/citas/ComprobanteDeLlegada'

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

const etiquetaEstado: Record<Cita['estado'], { texto: string; tono: 'blue' | 'green' | 'amber' | 'red' }> = {
  PROGRAMADA: { texto: 'Programada', tono: 'blue' },
  PRESENTADO: { texto: 'Ya registro llegada', tono: 'green' },
  ATENDIDA: { texto: 'Atendida', tono: 'green' },
  CANCELADA: { texto: 'Cancelada', tono: 'red' },
}

export default function AdmisionesClient() {
  const [documento, setDocumento] = useState('')
  // El documento que de verdad se consulta. Lo pone la pausa al escribir o,
  // sin esperar, el boton Buscar / la tecla Enter.
  const [consulta, setConsulta] = useState('')
  const [citas, setCitas] = useState<CitaDeAdmision[] | null>(null)
  // Citas del paciente en otros dias. No se les registra la llegada; estan
  // para poder decirle "su cita es el jueves" en vez de "no tiene citas".
  const [otras, setOtras] = useState<CitaDeAdmision[]>([])
  const [buscando, setBuscando] = useState(false)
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
  const buscadoRef = useRef<string | null>(null)

  const buscar = useCallback(async (): Promise<ResultadoDeCarga> => {
    const buscado = consulta
    const peticion = busquedas.iniciar()
    // Otro documento: se vacia la lista. El mismo (recarga tras la llegada):
    // la lista se queda y se cambia sola al llegar la respuesta.
    const mismoDocumento = buscadoRef.current === buscado
    buscadoRef.current = buscado
    if (!mismoDocumento) {
      setCitas(null)
      setOtras([])
    }
    setFalloBusqueda(null)
    if (buscado.length < MINIMO_DIGITOS) {
      setBuscando(false)
      return
    }
    setBuscando(!mismoDocumento)
    try {
      // Por POST y en el cuerpo: en la URL, la cedula quedaba en el log del servidor.
      const cuerpo = await pedir<unknown>(RUTA_BUSQUEDA_DE_CITAS, {
        method: 'POST',
        body: JSON.stringify({ document: buscado }),
        signal: peticion.signal,
      })
      if (!peticion.esVigente()) return 'reemplazada'
      const encontradas = busquedaDesdeBackend(cuerpo, hoyEnColombia())
      setCitas(encontradas.citas)
      setOtras(encontradas.otras)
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

  /*
   * Registrar la llegada (SPEC-18): un clic, y sale el comprobante para
   * dictarselo. Despues se vuelve a buscar, sin vaciar la lista mientras
   * llega: la cita queda con su codigo en lugar del boton.
   */
  const rebuscar = useCallback(() => void reintentarBusqueda(), [reintentarBusqueda])
  const llegada = useRegistroDeLlegada({ alTerminar: rebuscar })

  useEffect(() => {
    void reintentarBusqueda()
  }, [buscar, reintentarBusqueda])

  // Canal en vivo (SPEC-21): con un paciente a la vista, cualquier cambio
  // (otra ventanilla le registro la llegada, lo llamaron) vuelve a buscarlo.
  useRecargaEnVivo(rebuscar, { activo: consulta.length >= MINIMO_DIGITOS })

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

      {llegada.ventana}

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
              // Solo SCHEDULED y sin turno; con `cannotAdmitReason`, deshabilitado.
              const muestraRegistrar = cita.estado === 'PROGRAMADA' && !cita.turno
              // Ya llego: su codigo en lugar del boton, y el comprobante otra vez.
              const turno = cita.turno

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
                      {cita.profesionalNombre ? ` · ${cita.profesionalNombre}` : null}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-3">
                    {turno ? (
                      <span className="inline-flex items-center gap-2">
                        <span className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-base font-semibold tabular-nums text-slate-900">
                          {turno.codigo}
                        </span>
                        {turno.estado ? (
                          <span className="text-sm font-medium text-slate-500">{ETIQUETA_DEL_TURNO[turno.estado]}</span>
                        ) : null}
                        {turno.tarde ? <Badge tone="amber">Llegó tarde</Badge> : null}
                      </span>
                    ) : (
                      <Badge tone={estado.tono}>{estado.texto}</Badge>
                    )}
                    {fueraDeUso ? (
                      <p className="flex max-w-sm items-start gap-2 text-sm text-slate-600">
                        <Prohibit size={16} weight="bold" className="mt-0.5 shrink-0 text-slate-500" />
                        {fueraDeUso}
                      </p>
                    ) : null}
                    {muestraRegistrar ? (
                      <Button
                        size="sm"
                        loading={llegada.ocupado === cita.id}
                        disabled={!!fueraDeUso}
                        title={fueraDeUso ?? undefined}
                        onClick={() => void llegada.registrar(cita.id)}
                      >
                        <CheckCircle size={16} weight="bold" />
                        Registrar llegada
                      </Button>
                    ) : null}
                    {turno?.id ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        loading={llegada.ocupado === turno.id}
                        onClick={() => turno.id && void llegada.verComprobante(turno.id)}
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
