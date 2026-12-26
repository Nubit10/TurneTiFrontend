'use client'

/**
 * La ventana de un consultorio: como se llama, que numero tiene
 * la puerta (si tiene), de que servicio es y en que sala esperan sus pacientes
 * (SPEC-74). El televisor sale de la sala: aqui se dice en cuales se vera.
 *
 * Lo que ve el paciente sale en este orden, el del Backend: el nombre en la
 * pantalla, el numero escrito, el que venga en el nombre, y si no, el nombre.
 * La muestra de la franja usa la misma regla que la cartelera
 * (`rotuloEnElTelevisor`), asi lo que se ve aqui es lo que ve el paciente.
 */
import { useId, useState } from 'react'
import Link from 'next/link'
import { Info, Television, WarningCircle } from '@phosphor-icons/react'
import Modal from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { Campo, Entrada, Seleccion } from '@/components/admin/Campos'
import { HoyEnEsteConsultorio } from '@/components/admin/OcupacionDeConsultorios'
import type { OcupanteDeConsultorio } from '@/lib/turnos/ocupacion-de-consultorios'
import {
  consultorioQueSeConfunde,
  nombreEnPantallaDelFormulario,
  numeroDelFormulario,
  numeroDelNombre,
  rotuloEnElTelevisor,
} from '@/lib/turnos/nombre-consultorio'
import type { Modulo, Servicio } from '@/lib/turnos/types'
import { NOMBRE_SIN_SERVICIO } from '@/lib/turnos/filtro-de-consultorios'
import { salaDeEntrada } from '@/lib/pantallas/que-muestra'
import type { Sala } from '@/lib/pantallas/salas-del-backend'
import ElegirSala from '@/components/salas/ElegirSala'

export interface DatosDelConsultorio {
  nombre: string
  servicioId: string | null
  /** Puesto a mano; `null` = el del nombre, si trae. */
  numero: number | null
  /** Lo que ve el paciente en lugar del numero. */
  nombreEnPantalla?: string | null
  /** La sala donde esperan sus pacientes; solo falta en uno viejo que sigue sin sala. */
  salaId?: string
}

interface Props {
  /** `null`: consultorio nuevo. */
  modulo: Modulo | null
  /** Todos, para avisar si el paciente veria dos iguales. */
  modulos: readonly Modulo[]
  servicios: readonly Servicio[]
  /** null: no se pudieron leer, y entonces no se pueden elegir ni cambiar. */
  salas: readonly Sala[] | null
  /** Tras crear una sala desde aqui. */
  alCrearSala: () => void | Promise<void>
  guardando: boolean
  ocupantes: readonly OcupanteDeConsultorio[] | null
  errorDeOcupacion: boolean
  onGuardar: (datos: DatosDelConsultorio) => void
  onClose: () => void
}

export default function ModalDelConsultorio({ modulo, modulos, servicios, salas, alCrearSala, guardando, ocupantes, errorDeOcupacion, onGuardar, onClose }: Props) {
  const id = useId()
  /** Un numero igual al del nombre no cuenta como puesto a mano: si se renombra, cambia con el. */
  const numeroGuardado = modulo?.numero && modulo.numero !== numeroDelNombre(modulo.nombre) ? modulo.numero : null
  const [nombre, setNombre] = useState(modulo?.nombre ?? '')
  /** `null`: nadie lo ha escrito, asi que sigue al del nombre mientras se edita. */
  const [numeroEscrito, setNumeroEscrito] = useState<string | null>(numeroGuardado === null ? null : String(numeroGuardado))
  const [enPantalla, setEnPantalla] = useState(modulo?.nombreEnPantalla ?? '')
  /** Los que puede tener un consultorio; las de admisiones se crean en Ventanillas. */
  const elegibles = servicios.filter((s) => s.activo && !s.esAdmisiones)
  // Al crearlo hay que elegir el servicio (SPEC-54); si solo hay uno, ya viene puesto.
  const [servicioId, setServicioId] = useState(modulo ? (modulo.servicioId ?? '') : elegibles.length === 1 ? elegibles[0].id : '')
  const salaGuardada = modulo?.sala?.id ?? null
  const [salaId, setSalaId] = useState<string | null>(() => (modulo ? salaGuardada : salaDeEntrada(salas ?? [])))
  const [faltoLaSala, setFaltoLaSala] = useState(false)

  const delNombre = numeroDelNombre(nombre)
  const numeroVisible = numeroEscrito ?? (delNombre === null ? '' : String(delNombre))
  const leido = numeroDelFormulario(numeroVisible, nombre)
  const error = 'error' in leido ? leido.error : null
  const numero = 'numero' in leido ? leido.numero : null
  const nombreLeido = nombreEnPantallaDelFormulario(enPantalla)
  const errorDelNombre = 'error' in nombreLeido ? nombreLeido.error : null
  const nombreEnPantalla = 'nombre' in nombreLeido ? nombreLeido.nombre : null

  /** Se intento crear sin elegirlo: se dice junto al campo. */
  const [faltoElegir, setFaltoElegir] = useState(false)
  /** Un consultorio nuevo sin ningun servicio que darle: primero se crea el servicio. */
  const faltaElServicio = modulo === null && elegibles.length === 0

  const sinCambios =
    modulo !== null &&
    !error &&
    !errorDelNombre &&
    nombreEnPantalla === (modulo.nombreEnPantalla ?? null) &&
    nombre.trim() === modulo.nombre &&
    servicioId === (modulo.servicioId ?? '') &&
    numero === numeroGuardado &&
    salaId === salaGuardada

  const repetido = nombre.trim() ? consultorioQueSeConfunde({ id: modulo?.id, nombre: nombre.trim(), servicioId, numero, nombreEnPantalla }, modulos) : null

  function enviar(evento: React.FormEvent) {
    evento.preventDefault()
    if (error) return document.getElementById(`${id}-numero`)?.focus()
    if (errorDelNombre) return document.getElementById(`${id}-pantalla`)?.focus()
    if (sinCambios) return onClose()
    if (!servicioId && (!modulo || modulo.servicioId)) {
      setFaltoElegir(true)
      return document.getElementById(`${id}-servicio`)?.focus()
    }
    if (!salaId && (!modulo || salaGuardada)) {
      setFaltoLaSala(true)
      return document.getElementById(`${id}-sala`)?.scrollIntoView({ block: 'center' })
    }
    onGuardar({ nombre: nombre.trim(), servicioId: servicioId || null, numero, nombreEnPantalla, ...(salaId && salaId !== salaGuardada ? { salaId } : {}) })
  }

  return (
    <Modal
      open
      onClose={() => {
        if (!guardando) onClose()
      }}
      size="xl"
      title={modulo ? modulo.nombre : 'Nuevo consultorio'}
      description="El lugar donde el médico atiende al paciente."
      footer={
        <>
          <Button type="button" variant="secondary" onClick={onClose} disabled={guardando}>
            {sinCambios ? 'Cerrar' : 'Cancelar'}
          </Button>
          <Button type="submit" form={`${id}-form`} loading={guardando} disabled={faltaElServicio || (modulo === null && salas === null)}>
            {modulo ? 'Guardar cambios' : 'Crear consultorio'}
          </Button>
        </>
      }
    >
      <form id={`${id}-form`} onSubmit={enviar} className="space-y-5">
        {faltaElServicio ? (
          <p role="status" className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-sm leading-6 text-amber-900">
            <WarningCircle size={18} weight="fill" className="mt-0.5 shrink-0 text-amber-600" aria-hidden />
            <span>
              Todavía no hay servicios, y cada consultorio es de uno.{' '}
              <Link href="/admin/servicios" className="font-semibold underline">
                Crea primero el servicio
              </Link>{' '}
              y vuelve.
            </span>
          </p>
        ) : null}
        <div className="grid items-start gap-4 sm:grid-cols-[11rem_minmax(0,1fr)]">
          <Campo etiqueta="Nombre" className="sm:col-span-2" ayuda="Escríbelo igual que en la agenda, para que al cargarla no se cree otro. Es el que ve el personal.">
            <Entrada value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Ej.: CONS 05 - OBSTETRICIA" required minLength={3} autoFocus={!modulo} />
          </Campo>
          <Campo etiqueta="Número (opcional)">
            <Entrada
              id={`${id}-numero`}
              inputMode="numeric"
              maxLength={3}
              value={numeroVisible}
              onChange={(e) => setNumeroEscrito(e.target.value)}
              placeholder="Sin número"
              aria-invalid={error ? true : undefined}
              aria-describedby={`${id}-ayuda-numero`}
            />
          </Campo>
          <Campo etiqueta="Nombre en la pantalla (opcional)">
            <Entrada
              id={`${id}-pantalla`}
              value={enPantalla}
              onChange={(e) => setEnPantalla(e.target.value)}
              placeholder="Ej.: Obstetricia"
              autoComplete="off"
              aria-invalid={errorDelNombre ? true : undefined}
              aria-describedby={`${id}-ayuda-numero`}
            />
          </Campo>
          <p id={`${id}-ayuda-numero`} className="-mt-2 text-xs leading-5 text-slate-500 sm:col-span-2">
            {error || errorDelNombre ? (
              <span role="alert" className="flex items-center gap-1.5 font-medium text-red-700">
                <WarningCircle size={15} weight="fill" className="shrink-0" aria-hidden />
                {error ?? errorDelNombre}
              </span>
            ) : nombreEnPantalla ? (
              'El paciente ve y oye este nombre, no el número. Si lo borras, vuelve a salir el número.'
            ) : numeroVisible.trim() === '' && delNombre !== null ? (
              `Como el nombre trae el ${delNombre}, se usa ese número. Para que salga un nombre, escríbelo en «Nombre en la pantalla».`
            ) : (
              'El número es el de la puerta. Si el paciente lo conoce por un nombre, escríbelo en «Nombre en la pantalla».'
            )}
          </p>
        </div>

        <Campo etiqueta="Servicio">
            <Seleccion
              id={`${id}-servicio`}
              value={servicioId}
              onChange={(e) => {
                setServicioId(e.target.value)
                setFaltoElegir(false)
              }}
              aria-invalid={faltoElegir ? true : undefined}
            >
              {/* Solo el que ya esta sin servicio se puede quedar asi. */}
              {modulo && !modulo.servicioId ? (
                <option value="">{NOMBRE_SIN_SERVICIO}</option>
              ) : (
                <option value="" disabled>
                  Elige el servicio
                </option>
              )}
              {/* Solo los activos; el que ya tiene se queda en la lista aunque este apagado, para no cambiarselo sin querer. */}
              {servicios
                // Las de admisiones se crean en Ventanillas (el servidor no las acepta aqui).
                .filter((s) => (s.activo && !s.esAdmisiones) || s.id === servicioId)
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nombre}
                    {s.activo ? '' : ' (inactivo)'}
                  </option>
                ))}
            </Seleccion>
            {faltoElegir ? (
              <span role="alert" className="mt-1.5 block text-xs font-medium text-red-700">
                Elige el servicio que se atiende aquí.
              </span>
            ) : null}
          </Campo>

        <div id={`${id}-sala`}>
          {salas ? (
            <ElegirSala
              salas={salas}
              valor={salaId}
              onChange={(nueva) => {
                setSalaId(nueva)
                if (nueva) setFaltoLaSala(false)
              }}
              alCrearSala={alCrearSala}
              error={faltoLaSala ? 'Elige la sala donde esperan sus pacientes.' : null}
            />
          ) : (
            <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-sm leading-6 text-amber-900">
              No se pudieron leer las salas de espera. Cierra esta ventana y vuelve a abrirla para {modulo ? 'cambiar la suya' : 'elegir la de este consultorio'}.
            </p>
          )}
        </div>

        {/* Despues del servicio: el rotulo lo lleva. */}
        <EnElTelevisor nombre={nombre} numero={numero} nombreEnPantalla={nombreEnPantalla} servicioId={servicioId} servicios={servicios} sinElegir={modulo === null && !servicioId} repetido={repetido} />

        {/* Si no se pudo preguntar, no se ocupa sitio con dos «Sin dato». */}
        {modulo && !errorDeOcupacion ? <HoyEnEsteConsultorio modulo={modulo} ocupantes={ocupantes} error={false} /> : null}
      </form>
    </Modal>
  )
}

/** La franja azul de la cartelera con lo que se esta escribiendo. */
function EnElTelevisor({
  nombre,
  numero,
  nombreEnPantalla,
  servicioId,
  servicios,
  sinElegir,
  repetido,
}: {
  nombre: string
  numero: number | null
  nombreEnPantalla: string | null
  servicioId: string
  servicios: readonly Servicio[]
  /** Consultorio nuevo, todavia sin servicio: el rotulo no se puede mostrar. */
  sinElegir: boolean
  repetido: Modulo | null
}) {
  const servicio = servicios.find((s) => s.id === servicioId)
  // El que no tiene servicio muestra el servicio del turno que llama: se enseña con uno de ejemplo.
  const deEjemplo = servicio?.nombre ?? servicios.find((s) => s.activo && !s.esAdmisiones && s.modoFila === 'COMPARTIDA')?.nombre ?? 'Caja'
  const conNumero = !nombreEnPantalla && (numero ?? numeroDelNombre(nombre)) !== null
  const faltaServicio = sinElegir && conNumero
  const rotulo = !faltaServicio && (nombre.trim() || nombreEnPantalla) ? rotuloEnElTelevisor({ nombre: nombre.trim(), servicio: deEjemplo, numero, nombreEnPantalla }) : null

  return (
    <section aria-label="Así lo ve el paciente" className="rounded-xl border border-slate-200 bg-slate-50 p-4">
      <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-700">
        <Television size={17} weight="bold" className="text-slate-500" aria-hidden />
        Así lo ve el paciente en el televisor
      </h3>
      <div className="mt-3 overflow-hidden rounded-xl border border-slate-200 bg-white text-center shadow-sm" aria-live="polite">
        <p
          className="break-words px-3 py-2 text-base font-bold text-white"
          style={{ background: 'linear-gradient(90deg, #1668D9 0%, #0F4FAE 55%, #0B3B8C 100%)' }}
        >
          {rotulo ?? (faltaServicio ? 'Elige el servicio' : 'Escribe el nombre')}
        </p>
        <p className="px-3 py-2 text-sm font-semibold text-slate-400">Nombre del paciente</p>
      </div>
      {repetido ? (
        <p role="status" className="mt-3 flex items-start gap-1.5 text-xs font-medium leading-5 text-amber-800">
          <WarningCircle size={15} weight="fill" className="mt-0.5 shrink-0" aria-hidden />
          <span>«{repetido.nombre}» se ve igual en la pantalla. El paciente no sabría a cuál de los dos ir.</span>
        </p>
      ) : null}
      <p className="mt-3 flex items-start gap-1.5 text-xs leading-5 text-slate-500">
        <Info size={15} weight="fill" className="mt-0.5 shrink-0 text-slate-400" aria-hidden />
        <span>
          {!conNumero
            ? nombreEnPantalla
              ? 'Sale ese nombre, sin número. '
              : 'Sin número, sale el nombre. '
            : servicio || faltaServicio
              ? 'Sale el servicio y el número. '
              : `Sale el servicio que esté llamando y el número. Aquí, un ejemplo con «${deEjemplo}». `}
          Lo que dice la voz se cambia en Ajustes → Sala de espera → Sonido y voz.
        </span>
      </p>
    </section>
  )
}
