'use client'

/**
 * La ventana de un consultorio o ventanilla: como se llama, que numero tiene
 * la puerta (si tiene), de que servicio es y en que sala esta.
 *
 * Lo que ve el paciente sale en este orden, el del Backend: el nombre en la
 * pantalla, el numero escrito, el que venga en el nombre, y si no, el nombre.
 * La muestra de la franja usa la misma regla que la cartelera
 * (`rotuloEnElTelevisor`), asi lo que se ve aqui es lo que ve el paciente.
 */
import { useId, useState } from 'react'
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
import type { Sala } from '@/lib/pantallas/salas-del-backend'

export interface DatosDelConsultorio {
  nombre: string
  servicioId: string | null
  /** Puesto a mano; `null` = el del nombre, si trae. */
  numero: number | null
  /** Lo que ve el paciente en lugar del numero; `undefined` = no se toca (ventanilla de admision). */
  nombreEnPantalla?: string | null
  /** `undefined` = no se toca (sin salas, o es un puesto de admision). */
  salaId?: string | null
}

interface Props {
  /** `null`: consultorio nuevo. */
  modulo: Modulo | null
  /** Todos, para avisar si el paciente veria dos iguales. */
  modulos: readonly Modulo[]
  servicios: readonly Servicio[]
  salas: readonly Sala[]
  /** Puesto de admision: sin sala aqui, y en el televisor sale «Admisiones». */
  esPuesto: boolean
  guardando: boolean
  ocupantes: readonly OcupanteDeConsultorio[] | null
  errorDeOcupacion: boolean
  onGuardar: (datos: DatosDelConsultorio) => void
  onClose: () => void
}

export default function ModalDelConsultorio({ modulo, modulos, servicios, salas, esPuesto, guardando, ocupantes, errorDeOcupacion, onGuardar, onClose }: Props) {
  const id = useId()
  /** Un numero igual al del nombre no cuenta como puesto a mano: si se renombra, cambia con el. */
  const numeroGuardado = modulo?.numero && modulo.numero !== numeroDelNombre(modulo.nombre) ? modulo.numero : null
  const [nombre, setNombre] = useState(modulo?.nombre ?? '')
  /** `null`: nadie lo ha escrito, asi que sigue al del nombre mientras se edita. */
  const [numeroEscrito, setNumeroEscrito] = useState<string | null>(numeroGuardado === null ? null : String(numeroGuardado))
  const [enPantalla, setEnPantalla] = useState(modulo?.nombreEnPantalla ?? '')
  const [servicioId, setServicioId] = useState(modulo?.servicioId ?? '')
  const [salaId, setSalaId] = useState(modulo?.salaId ?? '')

  const delNombre = numeroDelNombre(nombre)
  const numeroVisible = numeroEscrito ?? (delNombre === null ? '' : String(delNombre))
  const leido = numeroDelFormulario(numeroVisible, nombre)
  const error = 'error' in leido ? leido.error : null
  const numero = 'numero' in leido ? leido.numero : null
  const nombreLeido = nombreEnPantallaDelFormulario(esPuesto ? '' : enPantalla)
  const errorDelNombre = 'error' in nombreLeido ? nombreLeido.error : null
  const nombreEnPantalla = 'nombre' in nombreLeido ? nombreLeido.nombre : null
  const conSala = salas.length > 0 && !esPuesto

  const sinCambios =
    modulo !== null &&
    !error &&
    !errorDelNombre &&
    (esPuesto || nombreEnPantalla === (modulo.nombreEnPantalla ?? null)) &&
    nombre.trim() === modulo.nombre &&
    servicioId === (modulo.servicioId ?? '') &&
    numero === numeroGuardado &&
    (!conSala || salaId === (modulo.salaId ?? ''))

  const repetido = nombre.trim() ? consultorioQueSeConfunde({ id: modulo?.id, nombre: nombre.trim(), servicioId, numero, nombreEnPantalla }, modulos) : null

  function enviar(evento: React.FormEvent) {
    evento.preventDefault()
    if (error) return document.getElementById(`${id}-numero`)?.focus()
    if (errorDelNombre) return document.getElementById(`${id}-pantalla`)?.focus()
    if (sinCambios) return onClose()
    onGuardar({ nombre: nombre.trim(), servicioId: servicioId || null, numero, ...(esPuesto ? {} : { nombreEnPantalla }), ...(conSala ? { salaId: salaId || null } : {}) })
  }

  return (
    <Modal
      open
      onClose={() => {
        if (!guardando) onClose()
      }}
      size="xl"
      title={modulo ? modulo.nombre : 'Nuevo consultorio'}
      description="El lugar al que se dirige el paciente: un consultorio o una ventanilla."
      footer={
        <>
          <Button type="button" variant="secondary" onClick={onClose} disabled={guardando}>
            {sinCambios ? 'Cerrar' : 'Cancelar'}
          </Button>
          <Button type="submit" form={`${id}-form`} loading={guardando}>
            {modulo ? 'Guardar cambios' : 'Crear consultorio'}
          </Button>
        </>
      }
    >
      <form id={`${id}-form`} onSubmit={enviar} className="space-y-5">
        <div className="grid items-start gap-4 sm:grid-cols-[11rem_minmax(0,1fr)]">
          <Campo etiqueta="Nombre" className="sm:col-span-2" ayuda="Escríbelo igual que en la agenda, para que al cargarla no se cree otro. Es el que ve el personal.">
            <Entrada value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Ej.: CONS 05 - OBSTETRICIA" required minLength={3} autoFocus={!modulo} />
          </Campo>
          <Campo etiqueta="Número (opcional)" className={esPuesto ? 'sm:col-span-2' : undefined}>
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
          {esPuesto ? null : (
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
          )}
          <p id={`${id}-ayuda-numero`} className="-mt-2 text-xs leading-5 text-slate-500 sm:col-span-2">
            {error || errorDelNombre ? (
              <span role="alert" className="flex items-center gap-1.5 font-medium text-red-700">
                <WarningCircle size={15} weight="fill" className="shrink-0" aria-hidden />
                {error ?? errorDelNombre}
              </span>
            ) : esPuesto ? (
              'El paciente ve el nombre de la ventanilla. Se cambia en Salas, en «Ventanillas».'
            ) : nombreEnPantalla ? (
              'El paciente ve y oye este nombre, no el número. Si lo borras, vuelve a salir el número.'
            ) : numeroVisible.trim() === '' && delNombre !== null ? (
              `Como el nombre trae el ${delNombre}, se usa ese número. Para que salga un nombre, escríbelo en «Nombre en la pantalla».`
            ) : (
              'El número es el de la puerta. Si el paciente lo conoce por un nombre, escríbelo en «Nombre en la pantalla».'
            )}
          </p>
        </div>

        {esPuesto ? null : <EnElTelevisor nombre={nombre} numero={numero} nombreEnPantalla={nombreEnPantalla} servicioId={servicioId} servicios={servicios} repetido={repetido} />}

        <div className="grid items-start gap-4 sm:grid-cols-2">
          <Campo etiqueta="Servicio" className={conSala ? undefined : 'sm:col-span-2'} ayuda={servicioId ? undefined : 'Atiende cualquier fila por orden de llegada.'}>
            <Seleccion value={servicioId} onChange={(e) => setServicioId(e.target.value)}>
              <option value="">Ventanilla general</option>
              {/* Solo los activos; el que ya tiene se queda en la lista aunque este apagado, para no cambiarselo sin querer. */}
              {servicios
                .filter((s) => s.activo || s.id === servicioId)
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nombre}
                    {s.activo ? '' : ' (inactivo)'}
                  </option>
                ))}
            </Seleccion>
          </Campo>

          {conSala ? (
            <Campo etiqueta="Sala de espera" ayuda={salaId ? 'Sus llamados salen en los televisores de esta sala.' : 'Sin sala, puede que no salga en ningún televisor.'}>
              <Seleccion value={salaId} onChange={(e) => setSalaId(e.target.value)}>
                <option value="">Sin sala</option>
                {salas.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.piso ? `${s.piso} · ${s.nombre}` : s.nombre}
                  </option>
                ))}
              </Seleccion>
            </Campo>
          ) : null}
        </div>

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
  repetido,
}: {
  nombre: string
  numero: number | null
  nombreEnPantalla: string | null
  servicioId: string
  servicios: readonly Servicio[]
  repetido: Modulo | null
}) {
  const servicio = servicios.find((s) => s.id === servicioId)
  // Una ventanilla general muestra el servicio del turno que llama: se enseña con uno de ejemplo.
  const deEjemplo = servicio?.nombre ?? servicios.find((s) => s.activo && s.modoFila === 'COMPARTIDA')?.nombre ?? 'Caja'
  const rotulo = nombre.trim() || nombreEnPantalla ? rotuloEnElTelevisor({ nombre: nombre.trim(), servicio: deEjemplo, numero, nombreEnPantalla }) : null
  const conNumero = !nombreEnPantalla && (numero ?? numeroDelNombre(nombre)) !== null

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
          {rotulo ?? 'Escribe el nombre'}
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
            : servicio
              ? 'Sale el servicio y el número. '
              : `Sale el servicio que esté llamando y el número. Aquí, un ejemplo con «${deEjemplo}». `}
          Lo que dice la voz se cambia en Ajustes → Sala de espera → Sonido y voz.
        </span>
      </p>
    </section>
  )
}
