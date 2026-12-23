'use client'

/**
 * El modal de un servicio, que se abre al hacer clic en su fila; sin servicio
 * es el alta (SPEC-07 T-07.9).
 *
 * - Por orden de llegada: una sola pantalla con sus datos, sin programas ni
 *   especialidades.
 * - Con medico y cita: pestañas Datos, Programas y Especialidades, que salen al
 *   elegirlo (T-07.12). Mientras no este guardado como consultorio, las otras
 *   dos pestañas piden guardar primero; al guardar, la ventana sigue abierta.
 *
 * Programas y especialidades se guardan solos, cada cambio al momento; los
 * datos del servicio, con el boton del pie.
 */

import { useId, useState } from 'react'
import Link from 'next/link'
import { flushSync } from 'react-dom'
import { CheckCircle, FirstAidKit, Info, SlidersHorizontal, Stack } from '@phosphor-icons/react/dist/ssr'
import Modal from '@/components/ui/Modal'
import { idDePanel, idDePestana, PanelDePestana, Pestanas } from '@/components/ui/Pestanas'
import { Button } from '@/components/ui/Button'
import { toast } from '@/components/ui/toast'
import { mensajeDeError, pedir } from '@/lib/api/cliente'
import { contarDelServicio, cuantosDelCatalogo } from '@/lib/ui/resumen-plegable'
import { cambiosDelServicio } from '@/lib/turnos/cambios-del-servicio'
import { SECCION_MODULOS_DE_ADMISIONES } from '@/lib/permissions/rutas'
import { RUTA_SERVICIOS } from '@/lib/contratos/catalogo-de-servicios'
import { cuerpoDeServicio, serviciosDesdeBackend } from '@/lib/catalogo-del-medico/backend'
import type { ElementoDelCatalogo } from '@/lib/catalogo-del-medico/elemento'
import type { Servicio } from '@/lib/turnos/types'
import EliminarServicio from './EliminarServicio'
import EspecialidadesDelServicio from './EspecialidadesDelServicio'
import FormularioDelServicio, { DATOS_VACIOS, ETIQUETA_MODO, type DatosDelServicio } from './FormularioDelServicio'
import ProgramasDelServicio from './ProgramasDelServicio'

type Pestana = 'datos' | 'programas' | 'especialidades'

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
  return { nombre: servicio.nombre, modoFila: servicio.modoFila, activo: servicio.activo }
}

/** Guarda y devuelve el servicio como quedo; `null` si la respuesta del alta no lo trae. */
async function enviarDatos(servicio: Servicio | null, datos: DatosDelServicio): Promise<Servicio | null> {
  if (!servicio) {
    const creado = await pedir<unknown>(RUTA_SERVICIOS, { method: 'POST', body: JSON.stringify(cuerpoDeServicio({ ...datos, activo: true })) })
    return serviciosDesdeBackend([creado])[0] ?? null
  }
  const cambios = cambiosDelServicio(servicio, datos)
  // Sin cambios no se llama al servidor: no hay nada que guardar ni que auditar.
  if (Object.keys(cambios).length > 0) {
    await pedir(`${RUTA_SERVICIOS}/${servicio.id}`, { method: 'PATCH', body: JSON.stringify(cuerpoDeServicio(cambios)) })
  }
  return { ...servicio, ...datos }
}

export default function ModalDelServicio({ servicio: inicial, programas, especialidades, puedeEditar, onClose, recargar }: Props) {
  /** Como esta guardado. Cambia sin cerrar la ventana al crear un consultorio. */
  const [servicio, setServicio] = useState(inicial)
  const [datos, setDatos] = useState<DatosDelServicio>(() => datosDe(inicial))
  const [guardando, setGuardando] = useState(false)
  const [pestana, setPestana] = useState<Pestana>('datos')
  const idFormulario = useId()
  const idPestanas = useId()

  /** Sus ventanillas viven en Admisiones: aqui solo cambia de nombre (SPEC-52). */
  const esAdmisiones = servicio?.esAdmisiones === true
  const eraConsultorio = servicio?.modoFila === 'POR_PROFESIONAL'
  const esConsultorio = datos.modoFila === 'POR_PROFESIONAL'
  /** Los programas solo se agregan a un consultorio ya guardado: al guardar, la ventana sigue abierta para agregarlos. */
  const sigueConProgramas = esConsultorio && !eraConsultorio
  const sinGuardar = !servicio || Object.keys(cambiosDelServicio(servicio, datos)).length > 0
  const usos = {
    programas: servicio ? contarDelServicio(programas, servicio.id) : 0,
    especialidades: servicio ? contarDelServicio(especialidades, servicio.id) : 0,
  }

  async function guardar() {
    // Los programas y las especialidades ya se guardaron solos: no hay nada que enviar.
    if (!sinGuardar) return onClose()
    setGuardando(true)
    try {
      const guardado = await enviarDatos(servicio, datos)
      toast.success(servicio ? 'Servicio actualizado' : 'Servicio creado', datos.nombre)
      if (guardado && sigueConProgramas) {
        setServicio(guardado)
        setDatos(datosDe(guardado))
        // Recien creado sigue en Programas; al cambiar uno que ya existia, se queda donde estaba.
        if (!servicio) setPestana((actual) => (actual === 'datos' ? 'programas' : actual))
      } else {
        onClose()
      }
      await recargar.servicios()
    } catch (error) {
      toast.error('No se pudo guardar', mensajeDeError(error))
    } finally {
      setGuardando(false)
    }
  }

  /**
   * Antes de enviar: si falta un dato, muestra Datos ya mismo. El navegador no
   * puede señalar un campo que esta en una pestaña oculta.
   */
  function mostrarLoQueFalta(formulario: HTMLFormElement | null) {
    if (formulario && !formulario.checkValidity()) flushSync(() => setPestana('datos'))
  }

  async function alEliminar() {
    onClose()
    await recargar.servicios()
  }

  const formulario = (
    <div className="space-y-5">
      <fieldset disabled={!puedeEditar} className="contents">
        <FormularioDelServicio
          id={idFormulario}
          datos={datos}
          esNuevo={servicio === null}
          soloNombre={esAdmisiones}
          onChange={(cambio) => setDatos((previos) => ({ ...previos, ...cambio }))}
          onSubmit={() => void guardar()}
        />
      </fieldset>
      {servicio && !esConsultorio ? (
        <CatalogoSobrante
          servicio={servicio}
          usos={usos}
          programas={programas}
          especialidades={especialidades}
          puedeQuitar={puedeEditar && !eraConsultorio}
          recargar={recargar}
        />
      ) : null}
      {esAdmisiones ? (
        <Nota>
          Es el servicio de las ventanillas de admisiones. Sus ventanillas se crean, se activan y se quitan en{' '}
          <Link href={SECCION_MODULOS_DE_ADMISIONES} className="font-semibold text-brand-700 hover:underline">
            Admisiones
          </Link>
          .
        </Nota>
      ) : null}
      {servicio && puedeEditar && !esAdmisiones ? <EliminarServicio servicio={servicio} usos={usos} alEliminar={alEliminar} /> : null}
    </div>
  )

  return (
    <Modal
      open
      onClose={() => {
        if (!guardando) onClose()
      }}
      size="xl"
      title={servicio ? servicio.nombre : 'Nuevo servicio'}
      description={esAdmisiones ? 'Ventanillas de admisiones' : servicio ? ETIQUETA_MODO[servicio.modoFila] : 'Elige cómo atiende y ponle un nombre.'}
      footer={
        puedeEditar ? (
          <>
            {sinGuardar ? (
              <Button type="button" variant="secondary" onClick={onClose} disabled={guardando}>
                Cancelar
              </Button>
            ) : null}
            {/* Sin nada que guardar (recien creado, o solo se vieron sus programas), «Listo» cierra. */}
            <Button type="submit" form={idFormulario} loading={guardando} onClick={(evento) => mostrarLoQueFalta(evento.currentTarget.form)}>
              {!servicio ? 'Crear servicio' : sinGuardar ? 'Guardar cambios' : 'Listo'}
            </Button>
          </>
        ) : (
          <Button type="button" onClick={onClose}>
            Cerrar
          </Button>
        )
      }
    >
      {esConsultorio ? (
        <Pestanas<Pestana>
          anchoCompleto
          idBase={idPestanas}
          etiqueta="Partes del servicio"
          activa={pestana}
          alCambiar={setPestana}
          pestanas={[
            { id: 'datos', etiqueta: 'Datos', icono: SlidersHorizontal },
            { id: 'programas', etiqueta: 'Programas', icono: Stack, contador: usos.programas },
            { id: 'especialidades', etiqueta: 'Especialidades', icono: FirstAidKit, contador: usos.especialidades },
          ]}
        />
      ) : null}
      {/* Siempre el mismo elemento: si cambiara al elegir Consultorio, el
          formulario se volveria a montar y perderia el foco. */}
      <div
        {...(esConsultorio ? { role: 'tabpanel', id: idDePanel(idPestanas, 'datos'), 'aria-labelledby': idDePestana(idPestanas, 'datos'), tabIndex: 0 } : {})}
        hidden={esConsultorio && pestana !== 'datos'}
        className={esConsultorio ? 'pt-5' : undefined}
      >
        {formulario}
      </div>
      {esConsultorio ? (
        <>
          <PanelDePestana idBase={idPestanas} id="programas" activa={pestana}>
            {servicio && eraConsultorio ? (
              <>
                <ProgramasDelServicio servicio={servicio} programas={programas} puedeEditar={puedeEditar} alCambiar={recargar.programas} />
                {puedeEditar ? <SeGuardaSolo /> : null}
              </>
            ) : (
              <FaltaGuardar que="programas" esNuevo={!servicio} />
            )}
          </PanelDePestana>
          <PanelDePestana idBase={idPestanas} id="especialidades" activa={pestana}>
            {servicio && eraConsultorio ? (
              <>
                <EspecialidadesDelServicio servicio={servicio} especialidades={especialidades} puedeEditar={puedeEditar} alCambiar={recargar.especialidades} />
                {puedeEditar ? <SeGuardaSolo /> : null}
              </>
            ) : (
              <FaltaGuardar que="especialidades" esNuevo={!servicio} />
            )}
          </PanelDePestana>
        </>
      ) : null}
    </Modal>
  )
}

function Nota({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-start gap-2 rounded-xl bg-slate-50 px-3.5 py-3 text-xs leading-5 text-slate-600">
      <Info size={15} weight="fill" className="mt-0.5 shrink-0 text-slate-400" aria-hidden="true" />
      <span>{children}</span>
    </p>
  )
}

/** En Programas y Especialidades, mientras el servicio no este guardado como consultorio. */
function FaltaGuardar({ que, esNuevo }: { que: 'programas' | 'especialidades'; esNuevo: boolean }) {
  return (
    <Nota>
      {esNuevo ? `Primero crea el servicio con el botón «Crear servicio». Aquí mismo podrás agregar sus ${que}, si los usa.` : `Primero guarda el cambio con el botón «Guardar cambios». Aquí mismo podrás agregar sus ${que}.`}
    </Nota>
  )
}

function SeGuardaSolo() {
  return (
    <p className="mt-4 flex items-center gap-1.5 text-xs text-slate-500">
      <CheckCircle size={14} weight="fill" className="shrink-0 text-emerald-500" aria-hidden="true" />
      Cada cambio de esta lista se guarda al momento.
    </p>
  )
}

/**
 * Un servicio por orden de llegada no usa programas ni especialidades, pero puede tenerlos de
 * antes. No se borran solos: se avisa y se dejan quitar, porque mientras los
 * tenga el servidor no deja eliminar el servicio.
 */
function CatalogoSobrante({
  servicio,
  usos,
  programas,
  especialidades,
  puedeQuitar,
  recargar,
}: {
  servicio: Servicio
  usos: { programas: number; especialidades: number }
  programas: ElementoDelCatalogo[]
  especialidades: ElementoDelCatalogo[]
  puedeQuitar: boolean
  recargar: Props['recargar']
}) {
  const [abierto, setAbierto] = useState(false)
  const cuantos = cuantosDelCatalogo(usos)
  if (!cuantos) return null
  return (
    <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50/60 p-3.5">
      <div className="flex flex-wrap items-center gap-3">
        <p className="min-w-0 flex-1 basis-60 text-xs leading-5 text-amber-900">
          <strong className="font-semibold">Tiene {cuantos}.</strong> Un servicio por orden de llegada no usa programas ni especialidades.{puedeQuitar ? '' : ' Si guardas el cambio, no se borran, pero dejan de usarse.'}
        </p>
        {puedeQuitar ? (
          <Button type="button" size="sm" variant="secondary" aria-expanded={abierto} onClick={() => setAbierto((v) => !v)}>
            {abierto ? 'Ocultar' : 'Ver y quitar'}
          </Button>
        ) : null}
      </div>
      {abierto && puedeQuitar ? (
        <>
          <ProgramasDelServicio soloQuitar servicio={servicio} programas={programas} puedeEditar alCambiar={recargar.programas} />
          <EspecialidadesDelServicio soloQuitar servicio={servicio} especialidades={especialidades} puedeEditar alCambiar={recargar.especialidades} />
        </>
      ) : null}
    </div>
  )
}
