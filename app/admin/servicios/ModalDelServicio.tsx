'use client'

/**
 * El modal de un servicio, que se abre al hacer clic en su fila: sus datos,
 * sus programas y especialidades (plegados: se abren cuando se necesitan) y,
 * al final y aparte, eliminarlo. Sin servicio es el alta: solo los datos.
 *
 * Programas y especialidades se guardan solos, cada cambio al momento; los
 * datos del servicio, con el boton del pie.
 */

import { useId, useState } from 'react'
import Modal from '@/components/ui/Modal'
import SeccionPlegable from '@/components/ui/SeccionPlegable'
import { PasosDeVentana, SeccionDeVentana } from '@/components/ui/PasosDeVentana'
import { CaretLeft, CaretRight } from '@phosphor-icons/react/dist/ssr'
import { Button } from '@/components/ui/Button'
import { toast } from '@/components/ui/toast'
import { mensajeDeError, pedir } from '@/lib/api/cliente'
import { contarDelServicio, tituloConContador } from '@/lib/ui/resumen-plegable'
import { cambiosDelServicio } from '@/lib/turnos/cambios-del-servicio'
import { RUTA_SERVICIOS } from '@/lib/contratos/catalogo-de-servicios'
import { cuerpoDeServicio } from '@/lib/catalogo-del-medico/backend'
import type { ElementoDelCatalogo } from '@/lib/catalogo-del-medico/elemento'
import type { Servicio } from '@/lib/turnos/types'
import EspecialidadesDelServicio from './EspecialidadesDelServicio'
import FormularioDelServicio, { DATOS_VACIOS, type DatosDelServicio } from './FormularioDelServicio'
import ProgramasDelServicio from './ProgramasDelServicio'
import ZonaDePeligroDelServicio from './ZonaDePeligroDelServicio'

interface Props {
  /** `null`: servicio nuevo. */
  servicio: Servicio | null
  programas: ElementoDelCatalogo[]
  especialidades: ElementoDelCatalogo[]
  /** Sin la seccion `services`: se ve todo, pero no se cambia nada. */
  puedeEditar: boolean
  onClose: () => void
  recargar: { servicios: () => Promise<void>; programas: () => Promise<void>; especialidades: () => Promise<void> }
}

function datosDe(servicio: Servicio | null): DatosDelServicio {
  if (!servicio) return DATOS_VACIOS
  return { nombre: servicio.nombre, prefijo: servicio.prefijo, modoFila: servicio.modoFila, activo: servicio.activo }
}

async function enviarDatos(servicio: Servicio | null, datos: DatosDelServicio) {
  if (servicio) return enviarCambios(servicio.id, cambiosDelServicio(servicio, datos))
  return pedir(RUTA_SERVICIOS, { method: 'POST', body: JSON.stringify(cuerpoDeServicio({ ...datos, activo: true })) })
}

/** Sin cambios no se llama al servidor: no hay nada que guardar ni que auditar. */
async function enviarCambios(servicioId: string, cambios: Partial<DatosDelServicio>) {
  if (Object.keys(cambios).length === 0) return null
  return pedir(`${RUTA_SERVICIOS}/${servicioId}`, { method: 'PATCH', body: JSON.stringify(cuerpoDeServicio(cambios)) })
}

export default function ModalDelServicio({ servicio, programas, especialidades, puedeEditar, onClose, recargar }: Props) {
  const [datos, setDatos] = useState<DatosDelServicio>(() => datosDe(servicio))
  const [guardando, setGuardando] = useState(false)
  const idFormulario = useId()
  /** Al editar, la ficha va en pasos: 1 datos, 2 programas y especialidades, 3 zona de peligro. */
  const [paso, setPaso] = useState(1)
  const pasos = !servicio ? PASOS_DEL_SERVICIO.slice(0, 1) : puedeEditar ? PASOS_DEL_SERVICIO : PASOS_DEL_SERVICIO.slice(0, 2)

  async function guardar() {
    setGuardando(true)
    try {
      await enviarDatos(servicio, datos)
      toast.success(servicio ? 'Servicio actualizado' : 'Servicio creado', datos.nombre)
      onClose()
      await recargar.servicios()
    } catch (error) {
      toast.error('No se pudo guardar', mensajeDeError(error))
    } finally {
      setGuardando(false)
    }
  }

  return (
    <Modal
      open
      onClose={() => {
        if (!guardando) onClose()
      }}
      size={servicio ? 'xl' : 'lg'}
      title={servicio ? servicio.nombre : 'Nuevo servicio'}
      description="El prefijo forma el codigo del turno, por ejemplo A-025 para Admisiones."
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          {paso > 1 ? (
            <Button type="button" variant="secondary" onClick={() => setPaso((actual) => actual - 1)} disabled={guardando}>
              <CaretLeft size={16} weight="bold" aria-hidden="true" />
              Atras
            </Button>
          ) : (
            <Button type="button" variant="secondary" onClick={onClose} disabled={guardando}>
              Cancelar
            </Button>
          )}
          <div className="flex flex-wrap items-center gap-2">
            {paso < pasos.length ? (
              <Button type="button" variant="ghost" onClick={() => setPaso((actual) => actual + 1)}>
                Siguiente
                <CaretRight size={16} weight="bold" aria-hidden="true" />
              </Button>
            ) : null}
            {puedeEditar ? (
              <Button type="submit" form={idFormulario} loading={guardando}>
                {servicio ? 'Guardar cambios' : 'Crear servicio'}
              </Button>
            ) : null}
          </div>
        </div>
      }
    >
      <div className="space-y-5">
        {servicio ? <PasosDeVentana pasos={pasos} actual={paso} alElegir={setPaso} /> : null}
        {/* Los campos obligatorios estan en "Datos": si falta uno, se vuelve ahi. */}
        <div hidden={paso !== 1} onInvalidCapture={() => setPaso(1)}>
        <SeccionDeVentana titulo="Datos del servicio" descripcion="Nombre, prefijo del turno y como se forma su fila.">
          <fieldset disabled={!puedeEditar} className="contents">
          <FormularioDelServicio
            id={idFormulario}
            datos={datos}
            esNuevo={!servicio}
            onChange={(cambio) => setDatos((previos) => ({ ...previos, ...cambio }))}
            onSubmit={() => void guardar()}
          />
          </fieldset>
        </SeccionDeVentana>
        </div>
        {servicio ? (
          <CatalogosYPeligro paso={paso} servicio={servicio} programas={programas} especialidades={especialidades} puedeEditar={puedeEditar} onClose={onClose} recargar={recargar} />
        ) : null}
      </div>
    </Modal>
  )
}

const PASOS_DEL_SERVICIO = ['Datos', 'Programas y especialidades', 'Zona de peligro']

function CatalogosYPeligro({ paso, servicio, programas, especialidades, puedeEditar, onClose, recargar }: Props & { paso: number; servicio: Servicio }) {
  const usos = { programas: contarDelServicio(programas, servicio.id), especialidades: contarDelServicio(especialidades, servicio.id) }

  async function alEliminar() {
    onClose()
    await recargar.servicios()
  }

  return (
    <>
      <SeccionDeVentana className={paso === 2 ? 'border-t-0 pt-0' : 'hidden'} titulo="Programas y especialidades" descripcion="Lo que se atiende dentro de este servicio. Se guardan al momento.">
      <div className="space-y-3">
        <SeccionPlegable titulo={tituloConContador('Programas', usos.programas)} detalle="PYM, Cronicos, Ruta materna...">
          <ProgramasDelServicio servicio={servicio} programas={programas} puedeEditar={puedeEditar} alCambiar={recargar.programas} />
        </SeccionPlegable>
        <SeccionPlegable titulo={tituloConContador('Especialidades', usos.especialidades)} detalle="Pediatria, Ginecologia...">
          <EspecialidadesDelServicio servicio={servicio} especialidades={especialidades} puedeEditar={puedeEditar} alCambiar={recargar.especialidades} />
        </SeccionPlegable>
      </div>
      </SeccionDeVentana>
      {puedeEditar ? (
        <SeccionDeVentana className={paso === 3 ? 'border-t-0 pt-0' : 'hidden'} titulo="Zona de peligro" descripcion="Eliminar el servicio no se puede deshacer.">
          <ZonaDePeligroDelServicio servicio={servicio} usos={usos} alEliminar={alEliminar} />
        </SeccionDeVentana>
      ) : null}
    </>
  )
}
