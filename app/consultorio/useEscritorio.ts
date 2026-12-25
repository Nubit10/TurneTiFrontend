'use client'

/**
 * La pantalla del consultorio y sus acciones contra el Backend (SPEC-19).
 *
 * - `GET /doctor/desk` al abrir, despues de cada accion y cuando el canal en
 *   vivo del medico (`/doctor/stream`, SPEC-21) avisa algo de SU consultorio o
 *   SU fila. Sin canal, cada 15 s. Siempre la agenda de hoy (SPEC-45).
 * - `session.closed` o 401 del canal: a la entrada con PIN.
 * - Cada accion se envia una vez; las respuestas especiales las traduce
 *   `interpretarFallo` (`lib/consultorio/escritorio.ts`).
 * - Un 401 en cualquier momento vuelve a la entrada con PIN.
 * - "Atendido" / "No se presentó" sin red se guardan y se reenvian solos;
 *   "Siguiente" manda lo pendiente como `pendingCloses` (SPEC-20).
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { toast } from '@/components/ui/toast'
import { ErrorApi, mensajeDeError, pedir } from '@/lib/api/cliente'
import { RUTA_ACTIVIDAD_DEL_MEDICO, RUTA_ESCRITORIO, RUTA_SESION_DEL_MEDICO } from '@/lib/contratos/consultorio-del-medico'
import type { ConfirmacionDeLlamado, EscritorioDelBackend } from '@/lib/contratos/consultorio-del-medico'
import { escritorioDesdeBackend, interpretarFallo } from '@/lib/consultorio/escritorio'
import { clasificarFallo } from '@/lib/consultorio/cola-sin-red'
import { RUTA_CANAL_DEL_MEDICO } from '@/lib/contratos/canal-en-vivo'
import { interesaAlMedico } from '@/lib/tiempo-real/mensajes'
import { useRecargaEnVivo } from '@/lib/hooks'
import { useColaSinRed, type CierreDelMedico } from './useColaSinRed'

/** Cada cuanto, como mucho, se avisa al Backend que el medico sigue usando la pantalla. */
const MS_ENTRE_AVISOS_DE_ACTIVIDAD = 60_000
const SIN_LOGIN = { sinRedirigirAlLogin: true } as const

export function volverAlPin() {
  window.location.replace('/medico')
}

export async function salirDelConsultorio() {
  await pedir(RUTA_SESION_DEL_MEDICO, { method: 'DELETE', ...SIN_LOGIN }).catch(() => {})
  volverAlPin()
}

/** Una accion lista para enviarse (y para repetirse tal cual con `confirmedFor`). */
export interface PeticionDelMedico {
  url: string
  cuerpo?: Record<string, unknown>
  /** "Llamar siguiente": su 404 es "No hay pacientes en espera". */
  esSiguiente?: boolean
  /** Lo que se dice si sale bien. */
  exito: string
  /** "Atendido" / "No se presentó": si falla por red o por el servidor, se guarda y se reenvia solo. */
  cierre?: CierreDelMedico
}

const NOMBRE_DEL_CIERRE = { atendido: 'Atendido', ausente: 'No se presentó' } as const

/** Sin respuesta, o el servidor pidio esperar o fallo: el cierre se guarda. Un 4xx no. */
function seGuardaSinRed(falla: unknown): boolean {
  const desenlace = clasificarFallo(falla)
  return desenlace === 'reintentar' || desenlace === 'fallo-del-servidor'
}

export interface PreguntaDeLlamado {
  mensaje: string
  confirmacion: ConfirmacionDeLlamado
  peticion: PeticionDelMedico
}

function useLecturaDelEscritorio() {
  const [escritorio, setEscritorio] = useState<EscritorioDelBackend | null>(null)
  const [error, setError] = useState<string | null>(null)
  const enCurso = useRef(false)
  // Pedida con otra lectura en curso (p. ej. justo tras una accion): se hace al terminar esa.
  const pendiente = useRef(false)
  const otraLectura = useRef<() => void>(() => {})

  const recargar = useCallback(async (): Promise<void> => {
    if (enCurso.current) {
      pendiente.current = true
      return
    }
    enCurso.current = true
    pendiente.current = false
    try {
      const leido = escritorioDesdeBackend(await pedir<unknown>(RUTA_ESCRITORIO, SIN_LOGIN))
      if (!leido) throw new Error('El servidor respondió algo que no es la pantalla del consultorio. Vuelve a intentarlo.')
      setEscritorio(leido)
      setError(null)
    } catch (falla) {
      if (falla instanceof ErrorApi && falla.status === 401) return volverAlPin()
      setError(mensajeDeError(falla) ?? 'No se pudo leer la pantalla del consultorio.')
    } finally {
      enCurso.current = false
      if (pendiente.current) otraLectura.current()
    }
  }, [])

  useEffect(() => {
    otraLectura.current = () => void recargar()
  }, [recargar])

  useEffect(() => {
    void recargar()
  }, [recargar])

  const consultorioId = escritorio?.office?.id ?? null
  const profesionalId = escritorio?.professional.id ?? null
  const conexion = useRecargaEnVivo(() => void recargar(), {
    ruta: RUTA_CANAL_DEL_MEDICO,
    interesa: (evento) => interesaAlMedico(evento, { consultorioId, profesionalId }),
    alSesionCerrada: volverAlPin,
    alNoAutorizado: volverAlPin,
  })

  return { escritorio, error, recargar, conexion }
}

/** El Backend cierra la sesion por inactividad: un toque o una tecla cuentan como uso. */
export function useAvisoDeActividad() {
  useEffect(() => {
    let ultimo = 0
    const avisar = () => {
      const ahora = Date.now()
      if (ahora - ultimo < MS_ENTRE_AVISOS_DE_ACTIVIDAD) return
      ultimo = ahora
      pedir(RUTA_ACTIVIDAD_DEL_MEDICO, { method: 'POST', ...SIN_LOGIN }).catch((falla: unknown) => {
        if (falla instanceof ErrorApi && falla.status === 401) volverAlPin()
      })
    }
    window.addEventListener('pointerdown', avisar)
    window.addEventListener('keydown', avisar)
    return () => {
      window.removeEventListener('pointerdown', avisar)
      window.removeEventListener('keydown', avisar)
    }
  }, [])
}

export function useEscritorio() {
  const { escritorio, error, recargar, conexion } = useLecturaDelEscritorio()
  const [ocupado, setOcupado] = useState(false)
  const ocupadoRef = useRef(false)
  const [pregunta, setPregunta] = useState<PreguntaDeLlamado | null>(null)
  useAvisoDeActividad()
  const { pendientes: cierresPendientes, encolar, pendingCloses: cierresPorReportar } = useColaSinRed(escritorio?.professional.id ?? null, () => void recargar(), volverAlPin)

  /** Envia una accion. `true` si el Backend la hizo (para encadenar "terminar y llamar al siguiente"). */
  const enviar = useCallback(
    async (peticion: PeticionDelMedico): Promise<boolean> => {
      if (ocupadoRef.current) return false
      ocupadoRef.current = true
      setOcupado(true)
      const pendingCloses = peticion.esSiguiente ? cierresPorReportar() : undefined
      const cuerpo = pendingCloses ? { ...peticion.cuerpo, pendingCloses } : (peticion.cuerpo ?? {})
      try {
        await pedir<unknown>(peticion.url, { method: 'POST', body: JSON.stringify(cuerpo), ...SIN_LOGIN })
        // `alreadyApplied: true` tambien es exito: ya estaba hecho.
        toast.success(peticion.exito)
        return true
      } catch (falla) {
        if (peticion.cierre && seGuardaSinRed(falla) && encolar(peticion.cierre)) {
          toast.warning(
            `${NOMBRE_DEL_CIERRE[peticion.cierre.tipo]} de ${peticion.cierre.nombre} quedó guardado`,
            'No hubo conexión. Se enviará solo cuando vuelva la red.',
          )
          return false
        }
        if (!(falla instanceof ErrorApi)) {
          toast.error('No se pudo hacer', mensajeDeError(falla) ?? undefined)
          return false
        }
        const fallo = interpretarFallo(falla.status, falla.cuerpo, { esSiguiente: peticion.esSiguiente })
        if (fallo.tipo === 'volver-al-pin') {
          volverAlPin()
          return false
        }
        if (fallo.tipo === 'confirmar') setPregunta({ mensaje: fallo.mensaje, confirmacion: fallo.confirmacion, peticion })
        else if (fallo.tipo === 'sin-pacientes') toast.info(fallo.mensaje)
        else if (fallo.tipo === 'desactualizada') toast.warning('La pantalla no estaba al día', fallo.mensaje)
        else if (fallo.tipo === 'ocupado') toast.warning(fallo.mensaje)
        else toast.error('No se pudo hacer', fallo.mensaje)
        return false
      } finally {
        ocupadoRef.current = false
        setOcupado(false)
        void recargar()
      }
    },
    [recargar, encolar, cierresPorReportar],
  )

  /** Acepta la pregunta de `confirm_call`: la MISMA peticion con `confirmedFor`. */
  const confirmar = useCallback(() => {
    if (!pregunta) return
    setPregunta(null)
    const { peticion, confirmacion } = pregunta
    void enviar({ ...peticion, cuerpo: { ...peticion.cuerpo, confirmedFor: confirmacion.ticketId } })
  }, [pregunta, enviar])

  return {
    escritorio,
    error,
    recargar,
    ocupado,
    enviar,
    pregunta,
    confirmar,
    cancelarPregunta: () => setPregunta(null),
    cierresPendientes,
    conexion,
  }
}
