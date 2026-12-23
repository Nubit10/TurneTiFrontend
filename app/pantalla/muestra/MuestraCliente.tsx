'use client'

import { CONFIGURACION_INICIAL } from '@/lib/turnos/configuracion-inicial'
import type { ColumnaCartelera } from '@/lib/turnos/columnas-cartelera'
import { SIN_RESALTES, type Resaltes } from '@/lib/turnos/pantalla-tv'
import { casillasDeEjemplo } from '@/lib/turnos/casillas-de-ejemplo'
import Cartelera from '../Cartelera'
import ControlesPantalla from '../ControlesPantalla'

type MuestraProps = {
  cantidad: number
  nombresLargos: boolean
  /** Resalta el ultimo llamado, como si acabara de sonar. */
  resaltar: boolean
  columnas: ColumnaCartelera[]
  /** Ventanillas de admisiones de ejemplo (SPEC-39) al final de la cartelera. */
  puestosDeAdmision?: number
}

const NOMBRES_DE_ADMISION = ['Jesús Álvarez', 'María Gómez', 'Luis Fernando Arrieta', 'Ana Ruiz', 'Carlos Díaz', 'Sofía Martínez', 'Pedro Pablo León', 'Luz Marina Arrieta', 'José Mendoza', 'Rosa Elena Montes', 'Iván Petro', 'Daniela Patiño']

export default function MuestraCliente({ cantidad, nombresLargos, resaltar, columnas, puestosDeAdmision = 0 }: MuestraProps) {
  const casillas = [
    ...casillasDeEjemplo(cantidad, nombresLargos, false),
    ...NOMBRES_DE_ADMISION.slice(0, puestosDeAdmision).map((nombre, i) => ({
      moduloId: `puesto-${i + 1}`,
      moduloNombre: `Ventanilla ${i + 1}`,
      servicioId: 'adm',
      servicioNombre: 'Admisiones',
      turnoId: `admision-${i + 1}`,
      nombrePaciente: nombre,
      horaLlamado: new Date().toISOString(),
      vecesLlamado: 1,
      esAdmision: true,
      salaId: 'sala-1',
    })),
  ]
  // Como si acabaran de llamar los dos ultimos: los dos resaltados y "NUEVO".
  const llamados = casillas.filter((casilla) => casilla.turnoId).slice(-2).map((casilla) => casilla.moduloId)
  const resaltes: Resaltes = resaltar
    ? { ultimo: llamados.at(-1) ?? null, contador: 1, resaltados: new Set(llamados), nuevos: new Set(llamados) }
    : SIN_RESALTES
  const configuracion = { ...CONFIGURACION_INICIAL, mensajePie: 'Mensaje de prueba al pie de la pantalla', columnasCartelera: columnas }

  return (
    <>
      {/* Marcada a la vista: que nadie la confunda con la pantalla real de la sala. */}
      <p className="fixed left-1/2 top-2 z-50 -translate-x-1/2 rounded-full bg-red-600 px-4 py-1 text-sm font-bold text-white">
        MUESTRA CON DATOS SIMULADOS · solo desarrollo
      </p>
      <Cartelera
        casillas={casillas}
        configuracion={configuracion}
        resaltes={resaltes}
        hora="08:30 a. m."
        conexion="en-vivo"
        mensajeSinLlamados="Aun no se ha llamado ningun turno."
        controles={
          <ControlesPantalla
            conexion="en-vivo"
            avisoSonido="tocar_para_activar"
            activarSonido={() => {}}
            sonidoActivo
            alternarSonido={() => {}}
            pantallaCompleta={false}
            alternarPantallaCompleta={() => {}}
            tono="oscuro"
          />
        }
      />
    </>
  )
}
