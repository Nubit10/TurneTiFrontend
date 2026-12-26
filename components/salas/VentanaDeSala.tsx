'use client'

/**
 * La UNICA ventana para crear o editar una sala de espera (SPEC-74): nombre y
 * piso, iguales desde «Salas y televisores», Consultorios, Ventanillas y al
 * vincular un televisor. «Agregar piso» es la misma: un piso existe cuando tiene
 * su primera sala.
 *
 * Desde el chip de la sala (SPEC-75) trae ademas lo que hay en ella, los
 * televisores que la muestran, para marcarlos sin arrastrar, y «Eliminar sala».
 */
import { useId, useState } from 'react'
import { Trash } from '@phosphor-icons/react'
import { Campo, Entrada } from '@/components/admin/Campos'
import { Button } from '@/components/ui/Button'
import { Casilla } from '@/components/ui/casilla'
import Modal from '@/components/ui/Modal'
import { BOTONES_DEL_PIE } from '@/components/ui/PasosDeVentana'
import { toast } from '@/components/ui/toast'
import { mensajeDeError, pedir } from '@/lib/api/cliente'
import { RUTA_SALAS, rutaDeLaSala, rutaDelTelevisor } from '@/lib/contratos/salas'
import { MAXIMO_NOMBRE_DE_SALA, errorDelNombreDeSala } from '@/lib/pantallas/diseno-del-televisor'
import { pisoSiguiente, pisoYSala } from '@/lib/pantallas/pisos'
import { cambiarSala, esLaUnicaDelTelevisor, loQueHayEnPalabras, porQueNoSeElimina, salasDelPiso } from '@/lib/pantallas/que-muestra'
import { salaRespondida, type Sala, type TelevisorDelPiso } from '@/lib/pantallas/salas-del-backend'
import { cn } from '@/lib/ui'
import SelectorDePiso from './SelectorDePiso'

interface Props {
  /** null = nueva. */
  sala?: Sala | null
  /** «Agregar piso»: propone el que sigue y pide el nombre de su primera sala. */
  pisoNuevo?: boolean
  /** El piso desde donde se crea. */
  pisoInicial?: number | null
  /** Los pisos que ya tienen salas o televisores. */
  enUso: readonly number[]
  /** Al editar desde «Salas y televisores»: los del negocio, para marcar cuáles la muestran. */
  televisores?: readonly TelevisorDelPiso[]
  /** Todas las del negocio: el orden de lo que muestra cada televisor. */
  salas?: readonly Sala[]
  alEliminar?: (sala: Sala) => void
  onClose: () => void
  /** Con lo que respondio el servidor. */
  alGuardar: (sala: Sala) => void
}

const SIN_LEER = 'El servidor respondió algo que no se entiende. Revisa si la sala quedó guardada.'

export default function VentanaDeSala({ sala = null, pisoNuevo = false, pisoInicial = null, enUso, televisores = [], salas = [], alEliminar, onClose, alGuardar }: Props) {
  const id = useId()
  const [nombre, setNombre] = useState(sala?.nombre ?? '')
  const [piso, setPiso] = useState<number>(() => sala?.piso ?? pisoInicial ?? (pisoNuevo ? pisoSiguiente(enUso) : (enUso[0] ?? 1)))
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const problema = errorDelNombreDeSala(nombre)
  const cambiaDePiso = sala !== null && piso !== sala.piso
  const suyos = sala ? televisores.filter((t) => t.piso === sala.piso && !t.publicidad) : []
  const [marcados, setMarcados] = useState<string[]>(() => (sala ? suyos.filter((t) => t.salaIds.includes(sala.id)).map((t) => t.id) : []))
  const impedimento = sala ? porQueNoSeElimina(sala, televisores) : null

  /** Los televisores que se marcaron o se desmarcaron; al cambiar de piso, no se tocan. */
  async function guardarTelevisores(id: string) {
    if (cambiaDePiso) return
    for (const t of suyos) {
      const mostrar = marcados.includes(t.id)
      if (mostrar === t.salaIds.includes(id)) continue
      await pedir<unknown>(rutaDelTelevisor(t.id), { method: 'PATCH', body: JSON.stringify({ roomIds: cambiarSala(t.salaIds, id, mostrar, salasDelPiso(salas, t.piso)) }) })
    }
  }

  async function guardar() {
    if (problema || guardando) return
    setGuardando(true)
    setError(null)
    try {
      const respuesta = await pedir<unknown>(sala ? rutaDeLaSala(sala.id) : RUTA_SALAS, {
        method: sala ? 'PATCH' : 'POST',
        body: JSON.stringify({ name: nombre.trim(), floor: piso }),
      })
      const guardada = salaRespondida(respuesta)
      if (!guardada) throw new Error(SIN_LEER)
      await guardarTelevisores(guardada.id)
      toast.success(sala ? 'Sala guardada' : 'Sala de espera creada', pisoYSala(guardada.piso, guardada.nombre) ?? undefined)
      alGuardar(guardada)
    } catch (falla) {
      setError(mensajeDeError(falla) ?? 'No hubo respuesta del servidor.')
    } finally {
      setGuardando(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={sala ? 'Editar sala de espera' : pisoNuevo ? 'Agregar piso' : 'Nueva sala de espera'}
      description={pisoNuevo ? 'Elige el piso y ponle nombre a su primera sala de espera. Después puedes agregarle más.' : 'Donde esperan los pacientes hasta que los llaman.'}
      footer={
        <div className={`flex ${BOTONES_DEL_PIE}`}>
          <Button type="button" variant="secondary" onClick={onClose} disabled={guardando}>
            Cancelar
          </Button>
          <Button type="submit" form={id} loading={guardando} disabled={Boolean(problema)}>
            {sala ? 'Guardar cambios' : pisoNuevo ? 'Agregar piso' : 'Crear sala'}
          </Button>
        </div>
      }
    >
      <form
        id={id}
        className="space-y-4"
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          // Se abre encima de otros formularios: sin esto, React enviaria tambien el de abajo.
          e.stopPropagation()
          void guardar()
        }}
      >
        <SelectorDePiso valor={piso} onChange={setPiso} enUso={enUso} />
        <Campo etiqueta={pisoNuevo ? 'Nombre de su primera sala' : 'Nombre'} ayuda="Es el que se le dice al paciente. Por ejemplo, «Laboratorio» o «Consulta externa».">
          <Entrada autoFocus value={nombre} maxLength={MAXIMO_NOMBRE_DE_SALA} onChange={(e) => setNombre(e.target.value)} placeholder="Consulta externa" />
        </Campo>
        {cambiaDePiso ? (
          <p role="status" className="rounded-xl bg-amber-50 px-4 py-3 text-sm leading-5 text-amber-900">
            Sus consultorios y ventanillas se van con ella. Los televisores que solo muestran esta sala también; los que muestran otras se quedan en su piso y dejan de mostrarla.
          </p>
        ) : null}
        {sala && alEliminar ? (
          <>
            {suyos.length && !cambiaDePiso ? (
              <fieldset className="min-w-0">
                <legend className="mb-1.5 text-[13px] font-medium leading-5 text-slate-700">Televisores que la muestran</legend>
                <ul className="space-y-2">
                  {suyos.map((t) => {
                    const unica = esLaUnicaDelTelevisor(sala.id, t)
                    return (
                      <li key={t.id}>
                        <label className={cn('flex min-h-11 items-center gap-3 rounded-xl border border-slate-200 bg-white px-3.5 py-2 has-[:checked]:border-violet-400 has-[:checked]:bg-violet-50', unica ? 'cursor-default' : 'cursor-pointer hover:bg-slate-50')}>
                          <Casilla
                            checked={marcados.includes(t.id)}
                            disabled={unica}
                            onChange={(e) => setMarcados((antes) => (e.target.checked ? [...antes, t.id] : antes.filter((x) => x !== t.id)))}
                          />
                          <span className="min-w-0 flex-1 text-sm leading-5">
                            <span className="block break-words font-semibold text-tinta">{t.nombre}</span>
                            {unica ? <span className="block text-[13px] text-tinta-suave">Es la única sala que muestra. Para quitarla, ponle otra antes.</span> : null}
                          </span>
                        </label>
                      </li>
                    )
                  })}
                </ul>
              </fieldset>
            ) : null}
            <div className="rounded-xl bg-canvas px-4 py-3 text-sm leading-5">
              <p className="font-semibold text-tinta">Qué hay en esta sala</p>
              <p className="mt-0.5 break-words text-slate-700">{loQueHayEnPalabras(sala)}</p>
              {sala.admisionesEsperando > 0 ? <p className="mt-0.5 text-slate-700">{sala.admisionesEsperando === 1 ? '1 persona espera' : `${sala.admisionesEsperando} personas esperan`} ahora en sus ventanillas.</p> : null}
            </div>
            <div className="border-t border-borde pt-3">
              <Button type="button" size="sm" variant="ghost" className="-ml-2 text-red-600 hover:bg-red-50 hover:text-red-700" disabled={guardando || Boolean(impedimento)} onClick={() => alEliminar(sala)}>
                <Trash size={16} aria-hidden /> Eliminar sala
              </Button>
              {impedimento ? <p className="mt-0.5 text-[13px] leading-5 text-tinta-suave">{impedimento}</p> : null}
            </div>
          </>
        ) : null}
        {error ? (
          <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
            {error}
          </p>
        ) : null}
      </form>
    </Modal>
  )
}
