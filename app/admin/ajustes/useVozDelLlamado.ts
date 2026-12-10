'use client'

/**
 * Lo que pide y guarda la ventana "Voz del llamado" de Ajustes contra el
 * Backend (SPEC-26): `GET/PUT /api/settings/voice` con `version`, la vista
 * previa sin guardar (`/preview`, a los 400 ms de cada cambio) y "Probar en
 * los TV" (`/test`). Tambien los servicios y consultorios activos, para la
 * frase por servicio y como se dice cada consultorio.
 *
 * El texto lo arma el Backend; los errores traen su `message` y se muestran
 * tal cual. 409: otro administrador guardo antes, se recarga.
 */
import { useCallback, useEffect, useState } from 'react'
import { toast } from '@/components/ui/toast'
import { ErrorApi, mensajeDeError, pedir, pedirAudio } from '@/lib/api/cliente'
import { useValorConRetraso } from '@/lib/hooks'
import { serviciosDesdeBackend } from '@/lib/catalogo-del-medico/backend'
import { modulosDesdeBackend } from '@/lib/citas/backend'
import { RUTA_SERVICIOS } from '@/lib/contratos/catalogo-de-servicios'
import { RUTA_CONSULTORIOS } from '@/lib/contratos/agenda-y-consultorios'
import { RUTA_ESCUCHAR_LA_VOZ, RUTA_PRUEBA_DE_LA_VOZ, RUTA_VISTA_PREVIA_DE_LA_VOZ, RUTA_VOZ_DEL_LLAMADO } from '@/lib/contratos/voz-del-llamado'
import { decirEnEsteEquipo, sonarAudioEnEsteEquipo } from './escuchar-en-este-equipo'
import { ordenarModulos } from '@/lib/turnos/orden-consultorios'
import { rotuloDeConsultorio } from '@/lib/turnos/nombre-consultorio'
import {
  errorDeLaVoz,
  vistasDesdeElBackend,
  vozDesdeElBackend,
  vozHaciaElBackend,
  type AjustesDeVoz,
  type LecturaDeLaVoz,
  type VistasPrevias,
} from '@/lib/voz/backend'

export interface ElementoDeLaVoz {
  id: string
  nombre: string
}

export interface CatalogoDeLaVoz {
  servicios: ElementoDeLaVoz[]
  consultorios: ElementoDeLaVoz[]
}

const MS_VISTA_PREVIA = 400

async function leerCatalogo(): Promise<CatalogoDeLaVoz> {
  const [crudosServicios, crudosConsultorios] = await Promise.all([
    pedir<unknown>(`${RUTA_SERVICIOS}?all=true`),
    pedir<unknown>(`${RUTA_CONSULTORIOS}?all=true`),
  ])
  const servicios = serviciosDesdeBackend(crudosServicios).filter((s) => s.activo)
  const nombreDe = new Map(servicios.map((s) => [s.id, s.nombre]))
  const consultorios = ordenarModulos(modulosDesdeBackend(crudosConsultorios).filter((m) => m.activo), servicios).map((m) => ({
    id: m.id,
    nombre: `${rotuloDeConsultorio(m)}${m.servicioId && nombreDe.get(m.servicioId) ? ` · ${nombreDe.get(m.servicioId)}` : ''}`,
  }))
  return { servicios: servicios.map((s) => ({ id: s.id, nombre: s.nombre })), consultorios }
}

/** La vista previa de lo que hay en pantalla, sin guardar. Un error la deja como estaba. */
function useVistaPrevia(borrador: AjustesDeVoz | null, inicial: VistasPrevias | null) {
  const [vistas, setVistas] = useState<VistasPrevias | null>(inicial)
  const conRetraso = useValorConRetraso(borrador, MS_VISTA_PREVIA)

  useEffect(() => setVistas(inicial), [inicial])

  useEffect(() => {
    if (!conRetraso || errorDeLaVoz(conRetraso)) return
    let vigente = true
    pedir<unknown>(RUTA_VISTA_PREVIA_DE_LA_VOZ, { method: 'POST', body: JSON.stringify(vozHaciaElBackend(conRetraso)) })
      .then((respuesta) => {
        if (vigente) setVistas(vistasDesdeElBackend((respuesta as { previews?: unknown } | null)?.previews))
      })
      .catch(() => undefined)
    return () => {
      vigente = false
    }
  }, [conRetraso])

  return vistas
}

export function useVozDelLlamado(abierta: boolean) {
  const [lectura, setLectura] = useState<LecturaDeLaVoz | null>(null)
  const [catalogo, setCatalogo] = useState<CatalogoDeLaVoz | null>(null)
  const [borrador, setBorrador] = useState<AjustesDeVoz | null>(null)
  const [fallo, setFallo] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false)
  const [probando, setProbando] = useState(false)
  const vistas = useVistaPrevia(borrador, lectura?.vistas ?? null)

  const cargar = useCallback(async () => {
    setFallo(null)
    try {
      const [respuesta, leido] = await Promise.all([pedir<unknown>(RUTA_VOZ_DEL_LLAMADO), leerCatalogo()])
      const nueva = vozDesdeElBackend(respuesta)
      setLectura(nueva)
      setBorrador(nueva.ajustes)
      setCatalogo(leido)
    } catch (error) {
      setFallo(mensajeDeError(error) ?? 'Revisa la conexión e intenta de nuevo.')
    }
  }, [])

  useEffect(() => {
    if (abierta) void cargar()
  }, [abierta, cargar])

  const guardar = useCallback(async (): Promise<boolean> => {
    if (!borrador || !lectura) return false
    setGuardando(true)
    try {
      const guardada = vozDesdeElBackend(
        await pedir<unknown>(RUTA_VOZ_DEL_LLAMADO, {
          method: 'PUT',
          body: JSON.stringify({ ...vozHaciaElBackend(borrador), version: lectura.version }),
        }),
      )
      setLectura(guardada)
      setBorrador(guardada.ajustes)
      toast.success('Voz guardada', 'Los televisores ya dicen el llamado así.')
      return true
    } catch (error) {
      if (error instanceof ErrorApi && error.status === 409) {
        toast.error('Otro administrador guardó antes', 'Se cargó lo que hay ahora. Revisa y vuelve a guardar.')
        await cargar()
      } else {
        toast.error('No se pudo guardar la voz', mensajeDeError(error))
      }
      return false
    } finally {
      setGuardando(false)
    }
  }, [borrador, lectura, cargar])

  const probar = useCallback(async () => {
    if (!borrador) return
    setProbando(true)
    try {
      await pedir(RUTA_PRUEBA_DE_LA_VOZ, { method: 'POST', body: JSON.stringify(vozHaciaElBackend(borrador)) })
      toast.success('Prueba enviada', 'Los televisores y pantallas encendidos deberían decirla en unos segundos.')
    } catch (error) {
      toast.error('No se pudo probar la voz', mensajeDeError(error))
    } finally {
      setProbando(false)
    }
  }, [borrador])

  /**
   * "Escuchar" (SPEC-28): el audio del servidor con lo que hay en pantalla,
   * sin guardar, en ESTE navegador. Con `officeId`, el ejemplo dicho en ese
   * consultorio. 503: se avisa y se dice con la voz del navegador.
   */
  const [escuchando, setEscuchando] = useState<string | null>(null)
  const escuchar = useCallback(
    async (consultorio?: { id: string; textoDeRespaldo: string }) => {
      if (!borrador) return
      const clave = consultorio?.id ?? 'ejemplo'
      setEscuchando(clave)
      try {
        const ruta = consultorio ? `${RUTA_ESCUCHAR_LA_VOZ}?officeId=${encodeURIComponent(consultorio.id)}` : RUTA_ESCUCHAR_LA_VOZ
        const audio = await pedirAudio(ruta, { method: 'POST', body: JSON.stringify(vozHaciaElBackend(borrador)) })
        await sonarAudioEnEsteEquipo(audio, borrador.volumen)
      } catch (error) {
        if (error instanceof ErrorApi && error.status === 503) {
          toast.error('La voz del servidor no está disponible', 'Se dice con la voz de este navegador.')
          decirEnEsteEquipo(consultorio?.textoDeRespaldo ?? vistas?.ejemplo ?? '', borrador)
        } else {
          toast.error('No se pudo escuchar la voz', mensajeDeError(error))
        }
      } finally {
        setEscuchando(null)
      }
    },
    [borrador, vistas],
  )

  return { lectura, catalogo, borrador, cambiar: setBorrador, vistas, fallo, guardando, probando, guardar, probar, escuchar, escuchando, reintentar: cargar }
}
