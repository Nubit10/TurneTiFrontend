'use client'

/**
 * Lo que pide y guarda la voz de Ajustes → Sonido y voz contra el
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
import { numeroEfectivo, rotuloDeConsultorio } from '@/lib/turnos/nombre-consultorio'
import { conElNumero, ejemploEn, fraseDelServicio, lugarDicho, type ConsultorioDelAnuncio, type LugarDelAnuncio } from '@/lib/voz/frase-del-consultorio'
import {
  errorDeLaVoz,
  vistasDesdeElBackend,
  vozDesdeElBackend,
  vozHaciaElBackend,
  type AjustesDeVoz,
  type LecturaDeLaVoz,
  type VistasPrevias,
} from '@/lib/voz/backend'

export interface ServicioDeLaVoz {
  id: string
  nombre: string
}

export interface ConsultorioDeLaVoz extends ConsultorioDelAnuncio {
  /** Como lo conoce el personal: "Consultorio 1". */
  rotulo: string
  /** El nombre de su servicio. */
  servicio: string | null
  esVentanilla: boolean
}

export interface CatalogoDeLaVoz {
  servicios: ServicioDeLaVoz[]
  consultorios: ConsultorioDeLaVoz[]
}

/** El numero del anuncio de ejemplo del Backend. */
const NUMERO_DEL_EJEMPLO = 3

const MS_VISTA_PREVIA = 400

/** Con que voz se oyo aqui; `ninguna`: este navegador no pudo. */
export type VozDeAqui = 'servidor' | 'navegador' | 'ninguna'

export interface OpcionesDeEscuchar {
  /** El servicio o consultorio en que se dice; sin el, el ejemplo general. */
  lugar: LugarDelAnuncio | null
  automatico?: boolean
  /** Si todavia se quiere oir: el audio del servidor puede llegar tarde. */
  sigue: () => boolean
  /** La fraccion dicha, de 0 a 1. */
  alAvanzar: (fraccion: number) => void
}

async function leerCatalogo(): Promise<CatalogoDeLaVoz> {
  const [crudosServicios, crudosConsultorios] = await Promise.all([
    pedir<unknown>(`${RUTA_SERVICIOS}?all=true`),
    pedir<unknown>(`${RUTA_CONSULTORIOS}?all=true`),
  ])
  const servicios = serviciosDesdeBackend(crudosServicios).filter((s) => s.activo)
  const nombreDe = new Map(servicios.map((s) => [s.id, s.nombre]))
  const consultorios = ordenarModulos(modulosDesdeBackend(crudosConsultorios).filter((m) => m.activo), servicios).map((m) => ({
    id: m.id,
    nombre: m.nombre,
    numero: numeroEfectivo(m),
    nombreEnPantalla: m.nombreEnPantalla ?? null,
    servicioId: m.servicioId ?? null,
    rotulo: m.esVentanilla ? m.nombre : rotuloDeConsultorio(m),
    servicio: (m.servicioId && nombreDe.get(m.servicioId)) || null,
    esVentanilla: Boolean(m.esVentanilla),
  }))
  return { servicios: servicios.map((s) => ({ id: s.id, nombre: s.nombre })), consultorios }
}

/**
 * La vista previa de lo que hay en pantalla, sin guardar. Un error la deja como
 * estaba. `alDia`: ya es la de lo ultimo que se cambio.
 */
function useVistaPrevia(borrador: AjustesDeVoz | null, inicial: VistasPrevias | null) {
  const [vistas, setVistas] = useState<VistasPrevias | null>(inicial)
  /** De que borrador son esas vistas. */
  const [de, setDe] = useState<AjustesDeVoz | null>(null)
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
      .finally(() => {
        if (vigente) setDe(conRetraso)
      })
    return () => {
      vigente = false
    }
  }, [conRetraso])

  return { vistas, alDia: borrador !== null && de === borrador }
}

export function useVozDelLlamado(abierta: boolean) {
  const [lectura, setLectura] = useState<LecturaDeLaVoz | null>(null)
  const [catalogo, setCatalogo] = useState<CatalogoDeLaVoz | null>(null)
  const [borrador, setBorrador] = useState<AjustesDeVoz | null>(null)
  const [fallo, setFallo] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false)
  const [probando, setProbando] = useState(false)
  const { vistas, alDia } = useVistaPrevia(borrador, lectura?.vistas ?? null)

  /** Cuantas veces se ha leido: tras otra lectura, lo que se escribia ya no vale. */
  const [lecturas, setLecturas] = useState(0)
  const cargar = useCallback(async () => {
    setFallo(null)
    try {
      const [respuesta, leido] = await Promise.all([pedir<unknown>(RUTA_VOZ_DEL_LLAMADO), leerCatalogo()])
      const nueva = vozDesdeElBackend(respuesta)
      setLectura(nueva)
      setBorrador(nueva.ajustes)
      setLecturas((n) => n + 1)
      setCatalogo(leido)
    } catch (error) {
      setFallo(mensajeDeError(error) ?? 'Revisa la conexión e intenta de nuevo.')
    }
  }, [])

  useEffect(() => {
    if (abierta) void cargar()
  }, [abierta, cargar])

  /** `true` si quedo guardada; el aviso de que todo salio bien lo da quien llama. */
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

  /** El anuncio de ejemplo dicho en ese lugar: el del Backend o, si no lo trae, armado con el general. */
  const fraseEn = useCallback(
    (lugar: LugarDelAnuncio | null): string => {
      if (!borrador || !vistas) return ''
      if (!lugar) return vistas.ejemplo
      if (lugar.de === 'servicio') return vistas.porServicio[lugar.id] ?? ejemploEn(vistas.ejemplo, borrador, conElNumero(fraseDelServicio(borrador, lugar.id), NUMERO_DEL_EJEMPLO))
      const consultorio = catalogo?.consultorios.find(({ id }) => id === lugar.id)
      return vistas.porConsultorio[lugar.id] ?? (consultorio ? ejemploEn(vistas.ejemplo, borrador, lugarDicho(borrador, consultorio)) : vistas.ejemplo)
    },
    [borrador, vistas, catalogo],
  )

  /**
   * Oir el anuncio (SPEC-28) en ESTE navegador, con lo que hay en pantalla y sin
   * guardar: el audio del servidor o, si no lo tiene (503), la voz del
   * navegador (`vozDeAqui` lo dice en pantalla). Se cumple al terminar.
   * Con `lugar`, el ejemplo dicho en ese: el Backend solo recibe el consultorio,
   * asi que la frase de un servicio se le manda como la general. `automatico`:
   * suena por un cambio, no por un boton; si falla no interrumpe con un aviso.
   */
  const [vozDeAqui, setVozDeAqui] = useState<VozDeAqui>('servidor')
  const escuchar = useCallback(
    async ({ lugar, automatico = false, sigue, alAvanzar }: OpcionesDeEscuchar) => {
      if (!borrador) return
      let audio: Blob | null = null
      try {
        const ruta = lugar?.de === 'consultorio' ? `${RUTA_ESCUCHAR_LA_VOZ}?officeId=${encodeURIComponent(lugar.id)}` : RUTA_ESCUCHAR_LA_VOZ
        const ajustes = lugar?.de === 'servicio' ? { ...borrador, fraseDelConsultorio: fraseDelServicio(borrador, lugar.id) } : borrador
        audio = await pedirAudio(ruta, { method: 'POST', body: JSON.stringify(vozHaciaElBackend(ajustes)) })
      } catch (error) {
        // Solo sin la voz del servidor se dice aqui: con otro error, el texto que hay puede ser el de antes.
        if (!(error instanceof ErrorApi && error.status === 503)) {
          if (!automatico) toast.error('No se pudo reproducir la voz', mensajeDeError(error))
          return
        }
      }
      if (!sigue()) return
      setVozDeAqui(audio ? 'servidor' : 'navegador')
      if (!audio) {
        if (!(await decirEnEsteEquipo(fraseEn(lugar), borrador, alAvanzar))) setVozDeAqui('ninguna')
        return
      }
      try {
        await sonarAudioEnEsteEquipo(audio, borrador.volumen, alAvanzar)
      } catch (error) {
        if (!automatico) toast.error('No se pudo reproducir la voz', mensajeDeError(error))
      }
    },
    [borrador, fraseEn],
  )

  return { lectura, lecturas, catalogo, borrador, cambiar: setBorrador, vistas, alDia, fallo, guardando, probando, guardar, probar, fraseEn, escuchar, vozDeAqui, reintentar: cargar }
}
