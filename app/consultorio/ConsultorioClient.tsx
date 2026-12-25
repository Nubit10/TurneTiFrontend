'use client'

/**
 * Pantalla del consultorio del medico contra el Backend (SPEC-19, vista de
 * SPEC-45).
 *
 * Se entra con el PIN (`/medico`); el token del medico vive en una cookie
 * `HttpOnly` que pone `proxy.ts` y esta pantalla no lo ve. Lo que se ve lo
 * arma `VistaDelMedico`; aqui solo se traduce cada boton a su peticion.
 *
 * Toda llamada manda `openTicketId` (el paciente en atencion que ve ESTA
 * pantalla): si otra pestaña ya llamo a otro, el Backend responde
 * `stale_screen` y aqui solo se avisa y se recarga.
 */
import { useEffect, useState } from 'react'
import { useSoporteDelUsuario } from '@/components/soporte/useSoporteEnElMarco'
import { pedir } from '@/lib/api/cliente'
import { RUTA_SOPORTE_DEL_MEDICO } from '@/lib/contratos/soporte'
import { RUTA_LLAMAR_SIGUIENTE, RUTA_SESION_DEL_MEDICO, rutaDelTicket } from '@/lib/contratos/consultorio-del-medico'
import type { FilaDeLaAgendaDelMedico, TicketDelMedico } from '@/lib/contratos/consultorio-del-medico'
import { cuerpoDeLlamado } from '@/lib/consultorio/escritorio'
import { negocioDelIngreso, type NegocioDelMedico } from '@/lib/consultorio/pin-nuevo'
import { nombreLegible } from '@/lib/consultorio/vista-del-medico'
import { AvisoDeLectura, AvisoFueraDeUso, PreguntaAntesDeLlamar } from './PiezasDelConsultorio'
import { salirDelConsultorio, useEscritorio, type PeticionDelMedico } from './useEscritorio'
import { VistaDelMedico, type AccionesDelMedico } from './VistaDelMedico'

/** El negocio de la sesion del medico (logo y nombre), si el Backend lo trae. */
function useNegocioDelMedico(): NegocioDelMedico | null {
  const [negocio, setNegocio] = useState<NegocioDelMedico | null>(null)
  useEffect(() => {
    let vigente = true
    pedir<unknown>(RUTA_SESION_DEL_MEDICO, { sinRedirigirAlLogin: true })
      .then((datos) => vigente && setNegocio(negocioDelIngreso(datos)))
      .catch(() => {})
    return () => {
      vigente = false
    }
  }, [])
  return negocio
}

const quien = (t: { patientName: string }) => nombreLegible(t.patientName) || 'Paciente sin nombre'

const terminar = (t: TicketDelMedico): PeticionDelMedico => ({
  url: rutaDelTicket(t.id, 'attended'),
  exito: `${quien(t)}: consulta terminada`,
  cierre: { turnoId: t.id, tipo: 'atendido', nombre: quien(t) },
})

export default function ConsultorioClient() {
  const { escritorio, error, recargar, ocupado, enviar, pregunta, confirmar, cancelarPregunta, cierresPendientes, conexion } = useEscritorio()
  const negocio = useNegocioDelMedico()
  const sinLeerDeSoporte = useSoporteDelUsuario(RUTA_SOPORTE_DEL_MEDICO)

  if (!escritorio) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#F4F7FB] px-4">
        {error ? (
          <div className="w-full max-w-md">
            <AvisoDeLectura texto={error} alReintentar={() => void recargar()} />
          </div>
        ) : (
          <p className="text-sm text-slate-500">Cargando tu consultorio…</p>
        )}
      </main>
    )
  }

  const enAtencion = escritorio.currentTicket
  const siguiente = escritorio.queue[0] ?? null
  const llamarSiguiente = () =>
    enviar({
      url: RUTA_LLAMAR_SIGUIENTE,
      cuerpo: cuerpoDeLlamado(enAtencion),
      esSiguiente: true,
      exito: siguiente ? `Llamaste a ${quien(siguiente)}` : 'Paciente llamado',
    })

  const acciones: AccionesDelMedico = {
    salir: () => void salirDelConsultorio(),
    repetir: () =>
      enAtencion &&
      void enviar({
        url: rutaDelTicket(enAtencion.id, 'repeat'),
        cuerpo: { timesCalledSeen: enAtencion.timesCalled },
        exito: `Se repitió el llamado de ${quien(enAtencion)}`,
      }),
    terminar: () => enAtencion && void enviar(terminar(enAtencion)),
    noSePresento: () =>
      enAtencion &&
      void enviar({
        url: rutaDelTicket(enAtencion.id, 'absent'),
        exito: `${quien(enAtencion)} quedó como «No se presentó»`,
        cierre: { turnoId: enAtencion.id, tipo: 'ausente', nombre: quien(enAtencion) },
      }),
    // Con alguien en consulta: primero queda atendido (no "por confirmar") y luego se llama al siguiente.
    llamarSiguiente: () => {
      if (!enAtencion) return void llamarSiguiente()
      void (async () => {
        if (!(await enviar(terminar(enAtencion)))) return
        await enviar({
          url: RUTA_LLAMAR_SIGUIENTE,
          cuerpo: cuerpoDeLlamado(null),
          esSiguiente: true,
          exito: siguiente ? `Llamaste a ${quien(siguiente)}` : 'Paciente llamado',
        })
      })()
    },
    llamar: (fila: FilaDeLaAgendaDelMedico) =>
      fila.ticket && void enviar({ url: rutaDelTicket(fila.ticket.id, 'call'), cuerpo: cuerpoDeLlamado(enAtencion), exito: `Llamaste a ${quien(fila.ticket)}` }),
    confirmarCierre: (fila, entro) =>
      fila.ticket &&
      void enviar({
        url: rutaDelTicket(fila.ticket.id, 'confirm-close'),
        cuerpo: { result: entro ? 'ATTENDED' : 'ABSENT' },
        exito: entro ? `${quien(fila.ticket)} quedó atendido` : `${quien(fila.ticket)} quedó como «No se presentó»`,
      }),
    volverALlamar: (fila) =>
      fila.ticket &&
      void enviar({ url: rutaDelTicket(fila.ticket.id, 'recall'), cuerpo: { openTicketId: enAtencion?.id ?? null }, exito: `Llamaste otra vez a ${quien(fila.ticket)}` }),
  }

  return (
    <>
      <VistaDelMedico
        escritorio={escritorio}
        negocio={negocio}
        conexion={conexion}
        ocupado={ocupado}
        acciones={acciones}
        sinLeerDeSoporte={sinLeerDeSoporte}
        avisos={
          <>
            {escritorio.outOfUse && <AvisoFueraDeUso texto={escritorio.outOfUse} />}
            {error && <AvisoDeLectura texto={error} alReintentar={() => void recargar()} />}
            {cierresPendientes > 0 && (
              <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-900">
                Sin conexión: {cierresPendientes === 1 ? '1 paciente marcado quedó guardado' : `${cierresPendientes} pacientes marcados quedaron guardados`} en
                este equipo y se enviarán solos cuando vuelva la red.
              </p>
            )}
          </>
        }
      />
      <PreguntaAntesDeLlamar pregunta={pregunta} alAceptar={confirmar} alCancelar={cancelarPregunta} />
    </>
  )
}
