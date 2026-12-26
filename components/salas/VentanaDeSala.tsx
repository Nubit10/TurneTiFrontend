'use client'

/**
 * La UNICA ventana para crear o editar una sala de espera (SPEC-74): nombre y
 * piso, iguales desde «Salas y televisores», Consultorios, Ventanillas y al
 * vincular un televisor. «Agregar piso» es la misma: un piso existe cuando tiene
 * su primera sala.
 */
import { useId, useState } from 'react'
import { Campo, Entrada } from '@/components/admin/Campos'
import { Button } from '@/components/ui/Button'
import Modal from '@/components/ui/Modal'
import { BOTONES_DEL_PIE } from '@/components/ui/PasosDeVentana'
import { toast } from '@/components/ui/toast'
import { mensajeDeError, pedir } from '@/lib/api/cliente'
import { RUTA_SALAS, rutaDeLaSala } from '@/lib/contratos/salas'
import { MAXIMO_NOMBRE_DE_SALA, errorDelNombreDeSala } from '@/lib/pantallas/diseno-del-televisor'
import { pisoSiguiente, pisoYSala } from '@/lib/pantallas/pisos'
import { salaRespondida, type Sala } from '@/lib/pantallas/salas-del-backend'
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
  onClose: () => void
  /** Con lo que respondio el servidor. */
  alGuardar: (sala: Sala) => void
}

const SIN_LEER = 'El servidor respondió algo que no se entiende. Revisa si la sala quedó guardada.'

export default function VentanaDeSala({ sala = null, pisoNuevo = false, pisoInicial = null, enUso, onClose, alGuardar }: Props) {
  const id = useId()
  const [nombre, setNombre] = useState(sala?.nombre ?? '')
  const [piso, setPiso] = useState<number>(() => sala?.piso ?? pisoInicial ?? (pisoNuevo ? pisoSiguiente(enUso) : (enUso[0] ?? 1)))
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const problema = errorDelNombreDeSala(nombre)
  const cambiaDePiso = sala !== null && piso !== sala.piso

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
        {error ? (
          <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
            {error}
          </p>
        ) : null}
      </form>
    </Modal>
  )
}
