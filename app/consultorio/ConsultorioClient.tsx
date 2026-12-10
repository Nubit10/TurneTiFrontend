'use client'

/**
 * Pantalla del consultorio del medico contra el Backend (SPEC-19).
 *
 * Se entra con el codigo del hospital y el PIN (`/medico`); el token del
 * medico vive en una cookie `HttpOnly` que pone `proxy.ts` y esta pantalla no
 * lo ve. Arriba el medico, el consultorio y el servicio; luego el paciente en
 * atencion (siempre el de hoy), la fila de espera y la agenda por grupos.
 *
 * Toda llamada manda `openTicketId` (el paciente en atencion que ve ESTA
 * pantalla): si otra pestaña ya llamo a otro, el Backend responde
 * `stale_screen` y aqui solo se avisa y se recarga.
 */
import { useState } from 'react'
import { CalendarBlank } from '@phosphor-icons/react/dist/ssr'
import { Button } from '@/components/ui/Button'
import { hoyEnColombia, pedir } from '@/lib/api/cliente'
import { RUTA_LLAMAR_SIGUIENTE, RUTA_SESION_DEL_MEDICO, rutaDelTicket } from '@/lib/contratos/consultorio-del-medico'
import type { FilaDeLaAgendaDelMedico, TicketDelMedico } from '@/lib/contratos/consultorio-del-medico'
import { cuerpoDeLlamado, type AccionDelPanel } from '@/lib/consultorio/escritorio'
import { AgendaDelMedico } from './AgendaDelMedico'
import { AvisoDeLectura, AvisoFueraDeUso, Encabezado, FilaDeEspera, PacienteEnAtencion, PreguntaAntesDeLlamar } from './PiezasDelConsultorio'
import { useEscritorio, volverAlPin, type PeticionDelMedico } from './useEscritorio'

async function salir() {
  await pedir(RUTA_SESION_DEL_MEDICO, { method: 'DELETE', sinRedirigirAlLogin: true }).catch(() => {})
  volverAlPin()
}

/** La peticion de cada boton del panel de una fila de la agenda. */
function peticionDelPanel(accion: AccionDelPanel, fila: FilaDeLaAgendaDelMedico, abierto: TicketDelMedico | null): PeticionDelMedico | null {
  const ticket = fila.ticket
  if (!ticket) return null
  switch (accion) {
    case 'llamar':
      return { url: rutaDelTicket(ticket.id, 'call'), cuerpo: cuerpoDeLlamado(abierto), exito: `Llamado ${ticket.code}` }
    case 'si-vino':
      return { url: rutaDelTicket(ticket.id, 'confirm-close'), cuerpo: { result: 'ATTENDED' }, exito: `${ticket.code} quedó atendido` }
    case 'no-vino':
      return { url: rutaDelTicket(ticket.id, 'confirm-close'), cuerpo: { result: 'ABSENT' }, exito: `${ticket.code} quedó como ausente` }
    case 'volver-a-llamar':
      return { url: rutaDelTicket(ticket.id, 'recall'), cuerpo: { openTicketId: abierto?.id ?? null }, exito: `Llamado otra vez ${ticket.code}` }
  }
}

export default function ConsultorioClient() {
  const hoy = hoyEnColombia()
  const [fecha, setFecha] = useState<string | null>(null)
  const { escritorio, error, recargar, ocupado, enviar, pregunta, confirmar, cancelarPregunta, cierresPendientes } = useEscritorio(fecha)

  if (!escritorio) {
    return (
      <main className="grid min-h-screen place-items-center bg-canvas px-4">
        {error ? (
          <div className="w-full max-w-md">
            <AvisoDeLectura texto={error} alReintentar={() => void recargar()} />
          </div>
        ) : (
          <p className="text-sm text-tinta-suave">Cargando tu consultorio...</p>
        )}
      </main>
    )
  }

  const enAtencion = escritorio.currentTicket
  const apagado = escritorio.outOfUse !== null
  const esHoy = fecha === null || fecha === hoy

  return (
    <main className="min-h-screen bg-canvas px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl space-y-5">
        <Encabezado escritorio={escritorio} alSalir={() => void salir()} />
        {escritorio.outOfUse && <AvisoFueraDeUso texto={escritorio.outOfUse} />}
        {error && <AvisoDeLectura texto={error} alReintentar={() => void recargar()} />}
        {cierresPendientes > 0 && (
          <p role="status" className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-900">
            {cierresPendientes === 1 ? '1 cierre espera la conexión' : `${cierresPendientes} cierres esperan la conexión`}: se enviará
            solo cuando vuelva la red.
          </p>
        )}

        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
          <PacienteEnAtencion
            ticket={enAtencion}
            apagado={apagado}
            ocupado={ocupado}
            alRepetir={() =>
              enAtencion &&
              void enviar({
                url: rutaDelTicket(enAtencion.id, 'repeat'),
                cuerpo: { timesCalledSeen: enAtencion.timesCalled },
                exito: `Se repitió el llamado de ${enAtencion.code}`,
              })
            }
            alAtendido={() =>
              enAtencion && void enviar({
                url: rutaDelTicket(enAtencion.id, 'attended'),
                exito: `${enAtencion.code} quedó atendido`,
                cierre: { turnoId: enAtencion.id, tipo: 'atendido', codigo: enAtencion.code },
              })
            }
            alAusente={() =>
              enAtencion && void enviar({
                url: rutaDelTicket(enAtencion.id, 'absent'),
                exito: `${enAtencion.code} quedó como ausente`,
                cierre: { turnoId: enAtencion.id, tipo: 'ausente', codigo: enAtencion.code },
              })
            }
          />
          <FilaDeEspera
            fila={escritorio.queue}
            apagado={apagado}
            ocupado={ocupado}
            alLlamarSiguiente={() =>
              void enviar({ url: RUTA_LLAMAR_SIGUIENTE, cuerpo: cuerpoDeLlamado(enAtencion), esSiguiente: true, exito: 'Paciente llamado' })
            }
          />
        </div>

        <section aria-labelledby="titulo-agenda" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="titulo-agenda" className="text-base font-semibold text-tinta">
              {esHoy ? 'Agenda de hoy' : `Agenda del ${escritorio.date}`}
            </h2>
            <div className="flex items-center gap-2">
              <label className="inline-flex items-center gap-2 text-sm text-tinta-suave">
                <CalendarBlank size={16} />
                <span className="sr-only">Ver la agenda de otro día</span>
                <input
                  type="date"
                  value={fecha ?? hoy}
                  onChange={(e) => setFecha(e.target.value && e.target.value !== hoy ? e.target.value : null)}
                  className="h-9 rounded-lg border border-borde bg-superficie px-2.5 text-sm text-tinta"
                />
              </label>
              {!esHoy && (
                <Button variant="secondary" size="sm" onClick={() => setFecha(null)}>
                  Volver a hoy
                </Button>
              )}
            </div>
          </div>
          <AgendaDelMedico
            agenda={escritorio.agenda}
            apagado={apagado}
            ocupado={ocupado}
            esHoy={esHoy}
            alAccion={(accion, fila) => {
              const peticion = peticionDelPanel(accion, fila, enAtencion)
              if (peticion) void enviar(peticion)
            }}
          />
        </section>
      </div>

      <PreguntaAntesDeLlamar pregunta={pregunta} alAceptar={confirmar} alCancelar={cancelarPregunta} />
    </main>
  )
}
