'use client'

/**
 * Los pisos del negocio (SPEC-74): `GET /rooms` trae todo en una peticion, las
 * salas con sus consultorios y ventanillas, los televisores con sus aparatos y
 * su diseño, y los consultorios que llegaron con la agenda y siguen sin sala.
 *
 * Se relee: al abrir, tras cada accion, cada 30 s con la pestaña a la vista
 * (el punto "En linea" no lo avisa el canal) y tras `screen.changed` (el canal
 * ya junta los avisos seguidos). `cambiar` pinta un cambio antes de que
 * responda el servidor (arrastrar); si falla, se relee.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { pedir } from '@/lib/api/cliente'
import { useRecargaEnVivo } from '@/lib/hooks'
import { RUTA_SALAS } from '@/lib/contratos/salas'
import { consultoriosDelCatalogo, type ConsultorioQueLlama } from '@/lib/pantallas/que-muestra'
import { SIN_PISOS, pisosDesdeElBackend, type PisosDelNegocio } from '@/lib/pantallas/salas-del-backend'
import type { Modulo, Servicio } from '@/lib/turnos/types'

export const MS_REFRESCO_DE_SALAS = 30_000

export interface CatalogoDeTelevisores {
  servicios: Servicio[]
  /** `GET /offices?all=true`, con las ventanillas (se quitan). */
  consultorios: Modulo[]
}

export type EstadoDeSalas = { tipo: 'cargando' } | { tipo: 'error'; mensaje: string } | { tipo: 'listo' }

/** A los que puede enviar una admisionista (SPEC-47): sin ventanillas ni servicios por orden de llegada (la API los rechaza). */
export function consultoriosParaEnviar(catalogo: CatalogoDeTelevisores): ConsultorioQueLlama[] {
  const porOrden = new Set(catalogo.servicios.filter((s) => s.modoFila === 'COMPARTIDA').map((s) => s.id))
  const fuera = new Set(catalogo.consultorios.filter((c) => c.servicioId && porOrden.has(c.servicioId)).map((c) => c.id))
  return consultoriosDelCatalogo(catalogo.consultorios, catalogo.servicios).filter((c) => !fuera.has(c.id))
}

export function useSalas() {
  const [estado, setEstado] = useState<EstadoDeSalas>({ tipo: 'cargando' })
  const [pisos, setPisos] = useState<PisosDelNegocio>(SIN_PISOS)
  const vigente = useRef(0)

  const recargar = useCallback(async () => {
    const numero = ++vigente.current
    try {
      const respuesta = await pedir<unknown>(RUTA_SALAS, { cache: 'no-store' })
      if (numero !== vigente.current) return
      setPisos(pisosDesdeElBackend(respuesta))
      setEstado({ tipo: 'listo' })
    } catch (error) {
      if (numero !== vigente.current) return
      // Con salas ya pintadas, un fallo de refresco no las borra.
      setEstado((actual) => (actual.tipo === 'listo' ? actual : { tipo: 'error', mensaje: error instanceof Error ? error.message : 'No se pudieron cargar las salas.' }))
    }
  }, [])

  useEffect(() => {
    void recargar()
  }, [recargar])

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
  const cambiar = useCallback((cambio: (actuales: PisosDelNegocio) => PisosDelNegocio) => {
    vigente.current++
    setPisos(cambio)
  }, [])

  return { estado, ...pisos, recargar, cambiar }
}
