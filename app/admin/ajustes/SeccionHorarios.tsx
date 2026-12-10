'use client'

/**
 * Seccion "Horarios de atencion" de Ajustes (SPEC-27): las jornadas del
 * hospital y cuanto dura cada consulta. Edita una copia y guarda solo estos
 * campos en `PUT /api/settings` con la `version` (ver `useAjustesDelNegocio`).
 */
import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { toast } from '@/components/ui/toast'
import { Campo, Entrada } from '@/components/admin/Campos'
import { mensajeDeError } from '@/lib/api/cliente'
import { DURACION_DE_CITA_MAXIMA, DURACION_DE_CITA_MINIMA, duracionDeCitaEscrita, franjasDeJornada } from '@/lib/turnos/tiempo'
import { nombreDeSeccion } from '@/lib/permissions/nombres-secciones'
import type { ConfiguracionSistema } from '@/lib/turnos/types'
import type { AjustesDelNegocio } from '@/lib/ajustes-del-negocio/backend'
import type { ResultadoDeGuardar } from './useAjustesDelNegocio'
import { TarjetaDeAjuste } from './piezas'

const CAMPOS = ['duracionCitaMinutos', 'jornadaMananaInicio', 'jornadaMananaFin', 'jornadaTardeInicio', 'jornadaTardeFin'] as const
type Horarios = Pick<ConfiguracionSistema, (typeof CAMPOS)[number]>

const horariosDe = (ajustes: ConfiguracionSistema): Horarios => Object.fromEntries(CAMPOS.map((campo) => [campo, ajustes[campo]])) as Horarios

/**
 * Cuantas consultas caben en una jornada. LO CUENTA LA REGLA DEL DOMINIO, no
 * una copia: si cambia la regla del servidor, esta cuenta cambia con ella.
 */
function cuposDelDia(horarios: Horarios) {
  const manana = franjasDeJornada(horarios.jornadaMananaInicio, horarios.jornadaMananaFin, horarios.duracionCitaMinutos).length
  const tarde = franjasDeJornada(horarios.jornadaTardeInicio, horarios.jornadaTardeFin, horarios.duracionCitaMinutos).length
  return { manana, tarde, total: manana + tarde }
}

type Props = {
  ajustes: AjustesDelNegocio
  guardar: (cambios: Partial<ConfiguracionSistema>) => Promise<ResultadoDeGuardar>
}

export default function SeccionHorarios({ ajustes, guardar }: Props) {
  const [borrador, setBorrador] = useState<Horarios>(() => horariosDe(ajustes))
  /** Cambia al descartar o guardar, para que la duracion escrita vuelva a lo que rige. */
  const [vuelta, setVuelta] = useState(0)
  const [guardando, setGuardando] = useState(false)
  const cupos = cuposDelDia(borrador)
  const cambiado = JSON.stringify(borrador) !== JSON.stringify(horariosDe(ajustes))

  function cambiar<C extends keyof Horarios>(clave: C, valor: Horarios[C]) {
    setBorrador((previo) => ({ ...previo, [clave]: valor }))
  }

  function descartar() {
    setBorrador(horariosDe(ajustes))
    setVuelta((n) => n + 1)
  }

  async function alGuardar() {
    setGuardando(true)
    try {
      const resultado = await guardar(borrador)
      if (resultado === 'conflicto') {
        setVuelta((n) => n + 1)
        return
      }
      setBorrador(horariosDe(resultado))
      toast.success('Horarios guardados', 'Los cambios ya rigen para todo el hospital.')
    } catch (error) {
      toast.error('No se pudo guardar', mensajeDeError(error))
    } finally {
      setGuardando(false)
    }
  }

  const jornadas = [
    { nombre: 'Jornada de la mañana', inicio: 'jornadaMananaInicio', fin: 'jornadaMananaFin' },
    { nombre: 'Jornada de la tarde', inicio: 'jornadaTardeInicio', fin: 'jornadaTardeFin' },
  ] as const

  return (
    <TarjetaDeAjuste
      titulo="Jornadas y duración de la consulta"
      className="max-w-3xl"
      pie={
        <>
          <Button variant="secondary" onClick={descartar} disabled={guardando || !cambiado}>
            Descartar
          </Button>
          <Button onClick={() => void alGuardar()} loading={guardando} disabled={!cambiado || cupos.total === 0}>
            Guardar
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        <DuracionDeLaConsulta key={vuelta} minutos={borrador.duracionCitaMinutos} cambiar={(minutos) => cambiar('duracionCitaMinutos', minutos)} />

        {jornadas.map((jornada) => (
          <fieldset key={jornada.nombre}>
            <legend className="mb-2 text-[13px] font-medium text-slate-700">{jornada.nombre}</legend>
            <div className="grid gap-4 sm:grid-cols-2">
              <Campo etiqueta="Desde">
                <Entrada type="time" value={borrador[jornada.inicio]} onChange={(e) => cambiar(jornada.inicio, e.target.value)} />
              </Campo>
              <Campo etiqueta="Hasta">
                <Entrada type="time" value={borrador[jornada.fin]} onChange={(e) => cambiar(jornada.fin, e.target.value)} />
              </Campo>
            </div>
          </fieldset>
        ))}

        <div className="rounded-xl bg-slate-50 px-4 py-3 text-sm leading-6 text-slate-600">
          {cupos.total > 0 ? (
            <>
              Un medico de jornada completa tiene <strong className="font-semibold text-brand-800">{cupos.total} cupos</strong>{' '}
              al dia: {cupos.manana} en la mañana y {cupos.tarde} en la tarde. La ultima cita de cada jornada es la que
              alcanza a terminar antes del cierre. En que jornada trabaja cada medico se define en{' '}
              <strong className="font-semibold">{nombreDeSeccion('/admin/profesionales', ajustes.nombresSecciones)}</strong>.
            </>
          ) : (
            <span className="font-semibold text-red-600">
              Con estas horas no cabe ninguna consulta. Revisa que cada jornada termine despues de empezar y que dure al
              menos lo que dura una consulta.
            </span>
          )}
        </div>
      </div>
    </TarjetaDeAjuste>
  )
}

/**
 * La duracion de la consulta, escrita a mano.
 *
 * Lo escrito se guarda aparte: borrar el campo para escribir "15" no debe
 * mandar un 0 al borrador. Solo un numero valido (5 a 120, lo que acepta el
 * servidor) llega al borrador; al salir del campo con algo invalido, vuelve el
 * valor que rige, asi "Guardar" nunca guarda algo distinto de lo que se ve.
 */
function DuracionDeLaConsulta({ minutos, cambiar }: { minutos: number; cambiar: (minutos: number) => void }) {
  const [texto, setTexto] = useState(String(minutos))
  const invalida = duracionDeCitaEscrita(texto) === null

  return (
    <Campo
      etiqueta="Duracion de cada consulta (minutos)"
      ayuda={
        invalida
          ? `Escribe un numero entero de ${DURACION_DE_CITA_MINIMA} a ${DURACION_DE_CITA_MAXIMA}.`
          : 'Es el alto de cada franja del horario. De aqui sale cuantos pacientes caben por medico.'
      }
    >
      <Entrada
        type="text"
        inputMode="numeric"
        autoComplete="off"
        value={texto}
        aria-invalid={invalida || undefined}
        onChange={(e) => {
          setTexto(e.target.value)
          const valida = duracionDeCitaEscrita(e.target.value)
          if (valida !== null) cambiar(valida)
        }}
        onBlur={() => {
          if (invalida) setTexto(String(minutos))
        }}
        className="max-w-[220px]"
      />
    </Campo>
  )
}
