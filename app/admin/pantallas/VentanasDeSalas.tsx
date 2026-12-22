'use client'

/**
 * Las ventanas de la pestaña Televisores (SPEC-34): crear o editar una sala,
 * la entrada vieja del televisor (PIN de 3 digitos, hasta el 2026-12-28) y el
 * nombre nuevo cuando al mover un televisor el suyo ya esta ocupado.
 * Vincular con el codigo de 6 digitos esta en `VincularTelevisor.tsx` (SPEC-40).
 *
 * Los errores del servidor se muestran tal cual (`mensajeDeError`).
 */
import { useId, useState } from 'react'
import Modal from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { BOTONES_DEL_PIE } from '@/components/ui/PasosDeVentana'
import { Campo, Entrada } from '@/components/admin/Campos'
import { toast } from '@/components/ui/toast'
import { mensajeDeError, pedir } from '@/lib/api/cliente'
import { RUTA_SALAS, rutaDeLaSala } from '@/lib/contratos/salas'
import {
  MAXIMO_NOMBRE_DE_SALA,
  MAXIMO_NOMBRE_DEL_TELEVISOR,
  MAXIMO_PISO,
  errorDelNombreDeSala,
  errorDelNombreDelTelevisor,
  siguienteNombreDeTelevisor,
} from '@/lib/pantallas/diseno-del-televisor'
import { salaRespondida, type Sala, type TelevisorDeLaSala } from '@/lib/pantallas/salas-del-backend'

// --- Sala --------------------------------------------------------------------------------

export function VentanaDeSala({
  sala,
  pisos,
  onClose,
  alGuardar,
}: {
  /** null = sala nueva. */
  sala: Sala | null
  pisos: string[]
  onClose: () => void
  alGuardar: (sala: Sala | null) => void
}) {
  const [nombre, setNombre] = useState(sala?.nombre ?? '')
  const [piso, setPiso] = useState(sala?.piso ?? '')
  const [guardando, setGuardando] = useState(false)
  const idLista = useId()
  const problema = errorDelNombreDeSala(nombre)

  async function guardar() {
    if (problema) return
    setGuardando(true)
    try {
      const cuerpo = sala
        ? { name: nombre.trim(), floor: piso.trim() || null }
        : { name: nombre.trim(), ...(piso.trim() ? { floor: piso.trim() } : {}) }
      const respuesta = await pedir<unknown>(sala ? rutaDeLaSala(sala.id) : RUTA_SALAS, {
        method: sala ? 'PATCH' : 'POST',
        body: JSON.stringify(cuerpo),
      })
      toast.success(sala ? 'Sala guardada' : 'Sala creada', nombre.trim())
      alGuardar(salaRespondida(respuesta))
    } catch (error) {
      toast.error(sala ? 'No se pudo guardar la sala' : 'No se pudo crear la sala', mensajeDeError(error))
    } finally {
      setGuardando(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={sala ? 'Editar sala' : 'Nueva sala'}
      description="Por ejemplo «Sala de espera» o «Odontología». El piso es opcional y agrupa las salas."
      footer={
        <div className={`flex ${BOTONES_DEL_PIE}`}>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form={`${idLista}-form`} loading={guardando} disabled={Boolean(problema)}>
            {sala ? 'Guardar cambios' : 'Crear sala'}
          </Button>
        </div>
      }
    >
      <form
        id={`${idLista}-form`}
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault()
          void guardar()
        }}
      >
        <Campo etiqueta="Nombre">
          <Entrada autoFocus value={nombre} maxLength={MAXIMO_NOMBRE_DE_SALA} onChange={(e) => setNombre(e.target.value)} placeholder="Sala de espera" />
        </Campo>
        <Campo etiqueta="Piso (opcional)" ayuda="Elige uno que ya exista para que no queden «Piso 1» y «piso 1».">
          <Entrada value={piso} maxLength={MAXIMO_PISO} list={idLista} onChange={(e) => setPiso(e.target.value)} placeholder="Piso 1" />
          <datalist id={idLista}>
            {pisos.map((p) => (
              <option key={p} value={p} />
            ))}
          </datalist>
        </Campo>
      </form>
    </Modal>
  )
}

// --- Codigo de vinculacion ------------------------------------------------------------------------------------

/**
 * La entrada VIEJA del televisor (SPEC-23): codigo del negocio + PIN de 3
 * digitos. Sigue hasta el 2026-12-28 solo para los televisores con la app de
 * antes (SPEC-40); los nuevos se vinculan con el codigo de 6 digitos.
 */
export function PasosParaConectar({ pin, codigoDelNegocio }: { pin: string; codigoDelNegocio: string }) {
  return (
    <details className="group rounded-xl border border-borde bg-canvas px-4 py-3 text-sm">
      <summary className="cursor-pointer select-none font-semibold text-tinta-suave marker:text-slate-400">
        Solo para televisores viejos (hasta el 28 de diciembre)
      </summary>
      <div className="mt-3 space-y-2 text-slate-700">
        <p>Si el televisor todavía pide «código del negocio» y PIN, escribe:</p>
        <p>
          Código del negocio:{' '}
          {codigoDelNegocio ? <strong className="font-mono font-semibold">{codigoDelNegocio}</strong> : <span>el de tu negocio (pídelo a soporte)</span>}
        </p>
        <p>
          PIN: <strong className="font-mono text-base font-bold tracking-[0.2em]">{pin}</strong>
        </p>
        <p className="text-xs text-tinta-suave">Después de esa fecha la entrada vieja deja de servir: actualiza la app o abre /tv en el navegador del televisor.</p>
      </div>
    </details>
  )
}

// --- Nombre ocupado al mover ------------------------------------------------------------------

export function VentanaDeNombreAlMover({
  televisor,
  destino,
  mensaje,
  onClose,
  alReintentar,
}: {
  televisor: TelevisorDeLaSala
  destino: Sala
  mensaje: string
  onClose: () => void
  alReintentar: (nombre: string) => Promise<void>
}) {
  const [nombre, setNombre] = useState(() => siguienteNombreDeTelevisor(destino.televisores.map((t) => t.nombre)))
  const [guardando, setGuardando] = useState(false)
  const id = useId()
  const problema = errorDelNombreDelTelevisor(nombre)

  return (
    <Modal
      open
      onClose={onClose}
      title={`Mover ${televisor.nombre} a ${destino.nombre}`}
      description={mensaje}
      footer={
        <div className={`flex ${BOTONES_DEL_PIE}`}>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form={`${id}-form`} loading={guardando} disabled={Boolean(problema)}>
            Mover con este nombre
          </Button>
        </div>
      }
    >
      <form
        id={`${id}-form`}
        onSubmit={(e) => {
          e.preventDefault()
          if (problema) return
          setGuardando(true)
          void alReintentar(nombre.trim()).finally(() => setGuardando(false))
        }}
      >
        <Campo etiqueta="Nombre nuevo en esa sala">
          <Entrada autoFocus value={nombre} maxLength={MAXIMO_NOMBRE_DEL_TELEVISOR} onChange={(e) => setNombre(e.target.value)} />
        </Campo>
      </form>
    </Modal>
  )
}

