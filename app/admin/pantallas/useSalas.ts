'use client'

/**
 * Los datos de la pestaña Televisores (SPEC-34, SPEC-43): `GET /rooms` (todo:
 * salas, sus ventanillas, televisores, aparatos, PIN, diseño), el aviso de lo
 * que no sale en ningun televisor y el catalogo (servicios y consultorios) para
 * «Qué muestra».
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
import { consultoriosDelCatalogo, lugaresSinTelevisor, ventanillasDeLasSalas, type LugarQueLlama } from '@/lib/pantallas/que-muestra'
import { avisoDesdeElBackend, salasDesdeElBackend, type AvisoSinTelevisor, type Sala } from '@/lib/pantallas/salas-del-backend'
import type { Modulo, Servicio } from '@/lib/turnos/types'

export const MS_REFRESCO_DE_SALAS = 30_000

const SIN_AVISO: AvisoSinTelevisor = { aplica: false, lugares: [] }

export interface CatalogoDeTelevisores {
  servicios: Servicio[]
  /** `GET /offices?all=true`, con las ventanillas (se quitan: salen de sus salas). */
  consultorios: Modulo[]
}

const CATALOGO_VACIO: CatalogoDeTelevisores = { servicios: [], consultorios: [] }

export type EstadoDeSalas = { tipo: 'cargando' } | { tipo: 'error'; mensaje: string } | { tipo: 'listo' }

async function leerCatalogo(): Promise<CatalogoDeTelevisores> {
  const [servicios, consultorios] = await Promise.all([pedirServicios({ todos: true }), pedirConsultorios({ todos: true })])
  return { servicios, consultorios }
}

/** A los que puede enviar una admisionista (SPEC-47): sin ventanillas ni servicios por orden de llegada (la API los rechaza). */
export function consultoriosParaEnviar(catalogo: CatalogoDeTelevisores): LugarQueLlama[] {
  const porOrden = new Set(catalogo.servicios.filter((s) => s.modoFila === 'COMPARTIDA').map((s) => s.id))
  const fuera = new Set(catalogo.consultorios.filter((c) => c.servicioId && porOrden.has(c.servicioId)).map((c) => c.id))
  return consultoriosDelCatalogo(catalogo.consultorios, catalogo.servicios).filter((c) => !fuera.has(c.id))
}

export function useSalas() {
  const [estado, setEstado] = useState<EstadoDeSalas>({ tipo: 'cargando' })
  const [salas, setSalas] = useState<Sala[]>([])
  const [aviso, setAviso] = useState<AvisoSinTelevisor>(SIN_AVISO)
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

  const recargarCatalogo = useCallback(async () => {
    try {
      setCatalogo(await leerCatalogo())
    } catch {
      // Sin catalogo, «Qué muestra» solo ofrece las ventanillas; lo demas sigue.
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

  /** Todo lo que puede mostrar un televisor: los consultorios y las ventanillas del negocio. */
  const lugares = useMemo(() => [...consultoriosDelCatalogo(catalogo.consultorios, catalogo.servicios), ...ventanillasDeLasSalas(salas)], [catalogo, salas])
  const sinTelevisor = useMemo(() => new Set(lugaresSinTelevisor(lugares, salas).map((l) => l.id)), [lugares, salas])

  return { estado, salas, aviso, lugares, sinTelevisor, recargar, cambiarSalas }
}
