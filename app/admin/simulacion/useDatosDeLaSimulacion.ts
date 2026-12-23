'use client'

/**
 * Lo que la Simulacion (SPEC-62) lee del negocio, una vez y sin escribir nada:
 * como se ve la cartelera, que suena y como se dice (Ajustes), y los consultorios,
 * ventanillas, medicos y pacientes con cita hoy, para «Los míos».
 *
 * Cada parte llega por su cuenta: si una falla, las demas sirven y lo que falta
 * sale con lo de fabrica o con inventados.
 */
import { useEffect, useMemo, useState } from 'react'
import { useAjustesDelNegocio } from '@/app/admin/ajustes/useAjustesDelNegocio'
import { useCarteleraDelNegocio } from '@/app/admin/ajustes/useCarteleraDelNegocio'
import { pedirConsultorios, pedirProfesionales, pedirServicios } from '@/lib/api/catalogos-del-backend'
import { mensajeDeError, pedir } from '@/lib/api/cliente'
import { citaDesdeBackend } from '@/lib/citas/backend'
import { RUTA_CITAS } from '@/lib/contratos/agenda-y-consultorios'
import { RUTA_SALAS } from '@/lib/contratos/salas'
import { RUTA_VOZ_DEL_LLAMADO } from '@/lib/contratos/voz-del-llamado'
import { salasDesdeElBackend } from '@/lib/pantallas/salas-del-backend'
import { consultorioDelNegocio, ventanillaDeAdmision, type DatosDelNegocio } from '@/lib/simulacion/sala'
import { documentoParcial } from '@/lib/turnos/columnas-cartelera'
import { CONFIGURACION_INICIAL } from '@/lib/turnos/configuracion-inicial'
import { ordenarModulos } from '@/lib/turnos/orden-consultorios'
import { diaColombia } from '@/lib/turnos/tiempo'
import { AJUSTES_DE_PARTIDA, vozDesdeElBackend, type AjustesDeVoz } from '@/lib/voz/backend'
import { queSuena } from '@/lib/voz/que-suena'

async function leerDatos(): Promise<DatosDelNegocio> {
  const hoy = diaColombia(new Date())
  const [servicios, modulos, medicos, salas, citas] = await Promise.all([
    pedirServicios(),
    pedirConsultorios(),
    pedirProfesionales({ fecha: hoy }),
    pedir<unknown>(RUTA_SALAS),
    pedir<unknown>(`${RUTA_CITAS}?date=${hoy}`),
  ])
  const nombreDelServicio = new Map(servicios.map((s) => [s.id, s.nombre]))
  return {
    consultorios: ordenarModulos(modulos.filter((m) => m.activo && !m.esVentanilla), servicios).map((m) =>
      consultorioDelNegocio(m, nombreDelServicio.get(m.servicioId ?? '') ?? '', medicos.find((d) => d.moduloId === m.id)?.nombre ?? null),
    ),
    ventanillas: salasDesdeElBackend(salas).flatMap((sala) => sala.puestos.filter((p) => p.activo).map((p) => ventanillaDeAdmision(p.id, p.nombre, sala.id))),
    personas: (Array.isArray(citas) ? citas : []).flatMap((dto) => {
      const cita = citaDesdeBackend(dto)
      return cita && cita.estado !== 'CANCELADA' ? [{ nombre: cita.nombrePaciente, documentoParcial: documentoParcial(cita.documentoPaciente) }] : []
    }),
  }
}

export function useDatosDeLaSimulacion() {
  const { cartelera } = useCarteleraDelNegocio()
  const { ajustes } = useAjustesDelNegocio()
  const [voz, setVoz] = useState<AjustesDeVoz | null>(null)
  const [datos, setDatos] = useState<DatosDelNegocio | null>(null)
  const [fallo, setFallo] = useState<string | null>(null)

  useEffect(() => {
    let vigente = true
    pedir<unknown>(RUTA_VOZ_DEL_LLAMADO)
      .then((respuesta) => vigente && setVoz(vozDesdeElBackend(respuesta).ajustes))
      .catch(() => undefined)
    leerDatos()
      .then((leidos) => vigente && setDatos(leidos))
      .catch((error) => vigente && setFallo(mensajeDeError(error) ?? 'Revisa la conexión con el servidor.'))
    return () => {
      vigente = false
    }
  }, [])

  const configuracion = useMemo(
    () => ({
      ...CONFIGURACION_INICIAL,
      ...(cartelera ? { columnasCartelera: cartelera.columnas, abreviaturas: cartelera.abreviaturas, fondoPantalla: cartelera.fondo } : null),
    }),
    [cartelera],
  )

  return {
    configuracion,
    voz: voz ?? AJUSTES_DE_PARTIDA,
    /** Lo que suena hoy en los televisores; `null` mientras se lee. */
    queSuena: ajustes && voz ? queSuena({ sonido: ajustes.audioActivo, voz: voz.activa, campana: voz.campana }) : null,
    volumenDeLaCampana: ajustes?.volumen ?? CONFIGURACION_INICIAL.volumen,
    datos,
    fallo,
  }
}
