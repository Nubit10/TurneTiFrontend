'use client'

/**
 * Los datos de la pestaña Televisores (SPEC-34, SPEC-43): `GET /rooms` (todo:
 * salas, sus consultorios, televisores, aparatos, PIN, diseño), el aviso de
 * consultorios sin televisor y el catalogo (servicios y consultorios) para
 * «Qué muestra» y «Agregar consultorios».
 *
 * Se relee: al abrir, tras cada accion, cada 30 s con la pestaña a la vista
 * (el punto "En linea" no lo avisa el canal) y tras `screen.changed` (el canal
 * ya junta los avisos seguidos). `cambiarSalas` pinta un cambio antes de que
 * responda el servidor (arrastrar); si falla, se relee.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { pedir } from '@/lib/api/cliente'
import { useRecargaEnVivo } from '@/lib/hooks'
import { pedirConsultorios, pedirServicios } from '@/lib/api/catalogos-del-backend'
import { RUTA_CONSULTORIOS_SIN_TELEVISOR, RUTA_SALAS } from '@/lib/contratos/salas'
import {
  avisoDesdeElBackend,
  salaDeCadaConsultorio,
  salasDesdeElBackend,
  type AvisoDeConsultoriosSinTelevisor,
  type Sala,
} from '@/lib/pantallas/salas-del-backend'
import type { Modulo, Servicio } from '@/lib/turnos/types'
import type { ConsultorioElegible } from './SelectorDeConsultorios'

export const MS_REFRESCO_DE_SALAS = 30_000

const SIN_AVISO: AvisoDeConsultoriosSinTelevisor = { aplica: false, consultorios: [] }

export interface CatalogoDeTelevisores {
  servicios: Servicio[]
  /** `GET /offices?all=true`, con las ventanillas de admisiones (se quitan al elegir). */
  consultorios: Modulo[]
}

const CATALOGO_VACIO: CatalogoDeTelevisores = { servicios: [], consultorios: [] }

export type EstadoDeSalas = { tipo: 'cargando' } | { tipo: 'error'; mensaje: string } | { tipo: 'listo' }

async function leerCatalogo(): Promise<CatalogoDeTelevisores> {
  const [servicios, consultorios] = await Promise.all([pedirServicios({ todos: true }), pedirConsultorios({ todos: true })])
  return { servicios, consultorios }
}

/** Los consultorios que se pueden poner en una sala o un televisor: sin las ventanillas de admisiones, con su sala. */
export function consultoriosElegibles(catalogo: CatalogoDeTelevisores, salas: readonly Sala[]): ConsultorioElegible[] {
  const deAdmisiones = new Set(catalogo.servicios.filter((s) => s.esAdmisiones).map((s) => s.id))
  const salaDe = salaDeCadaConsultorio(salas)
  const nombreDeSala = new Map(salas.map((s) => [s.id, s.nombre]))
  return catalogo.consultorios
    .filter((c) => !c.esVentanilla && !(c.servicioId && deAdmisiones.has(c.servicioId)))
    .map((c) => {
      const sala = salaDe.get(c.id) ?? (c.salaId && nombreDeSala.has(c.salaId) ? { id: c.salaId, nombre: nombreDeSala.get(c.salaId) ?? '' } : null)
      return {
        id: c.id,
        nombre: c.nombre,
        numero: c.numero ?? null,
        servicio: catalogo.servicios.find((s) => s.id === c.servicioId)?.nombre ?? null,
        activo: c.activo,
        sala,
      }
    })
}

/** A los que puede enviar una admisionista (SPEC-47): sin ventanillas ni servicios por orden de llegada (la API los rechaza). */
export function consultoriosParaEnviar(catalogo: CatalogoDeTelevisores, salas: readonly Sala[]): ConsultorioElegible[] {
  const porOrden = new Set(catalogo.servicios.filter((s) => s.modoFila === 'COMPARTIDA').map((s) => s.id))
  const fuera = new Set(catalogo.consultorios.filter((c) => c.servicioId && porOrden.has(c.servicioId)).map((c) => c.id))
  return consultoriosElegibles(catalogo, salas).filter((c) => !fuera.has(c.id))
}

export function useSalas() {
  const [estado, setEstado] = useState<EstadoDeSalas>({ tipo: 'cargando' })
  const [salas, setSalas] = useState<Sala[]>([])
  const [aviso, setAviso] = useState<AvisoDeConsultoriosSinTelevisor>(SIN_AVISO)
  const [catalogo, setCatalogo] = useState<CatalogoDeTelevisores>(CATALOGO_VACIO)
  const vigente = useRef(0)

  const recargar = useCallback(async () => {
    const numero = ++vigente.current
    try {
      const [respuesta, sinTelevisor] = await Promise.all([
        pedir<unknown>(RUTA_SALAS, { cache: 'no-store' }),
        pedir<unknown>(RUTA_CONSULTORIOS_SIN_TELEVISOR).catch(() => null),
      ])
      if (numero !== vigente.current) return
      setSalas(salasDesdeElBackend(respuesta))
      setAviso(sinTelevisor === null ? SIN_AVISO : avisoDesdeElBackend(sinTelevisor))
      setEstado({ tipo: 'listo' })
    } catch (error) {
      if (numero !== vigente.current) return
      // Con salas ya pintadas, un fallo de refresco no las borra.
      setEstado((actual) => (actual.tipo === 'listo' ? actual : { tipo: 'error', mensaje: error instanceof Error ? error.message : 'No se pudieron cargar las salas.' }))
    }
  }, [])

  /** El catalogo se relee tras mover consultorios entre salas (cambia su `roomId`). */
  const recargarCatalogo = useCallback(async () => {
    try {
      setCatalogo(await leerCatalogo())
    } catch {
      // Sin catalogo, «Elegir consultorios» dice que no hay; lo demas sigue.
    }
  }, [])

  useEffect(() => {
    void recargar()
    void recargarCatalogo()
  }, [recargar, recargarCatalogo])

  // Cada 30 s con la pestaña a la vista; al volver a ella, enseguida.
  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') void recargar()
    }, MS_REFRESCO_DE_SALAS)
    const alVolver = () => {
      if (document.visibilityState === 'visible') void recargar()
    }
    document.addEventListener('visibilitychange', alVolver)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', alVolver)
    }
  }, [recargar])

  useRecargaEnVivo(() => void recargar(), {
    interesa: (evento) => evento.tipo === 'televisor.cambiado' || evento.tipo === 'configuracion.cambiada',
  })

  /** Pinta un cambio ya (arrastrar); quien lo llama relee si el servidor falla. */
  const cambiarSalas = useCallback((cambio: (actuales: Sala[]) => Sala[]) => {
    vigente.current++
    setSalas(cambio)
  }, [])

  const elegibles = useMemo(() => consultoriosElegibles(catalogo, salas), [catalogo, salas])

  return { estado, salas, aviso, catalogo, consultorios: elegibles, recargar, recargarCatalogo, cambiarSalas }
}
