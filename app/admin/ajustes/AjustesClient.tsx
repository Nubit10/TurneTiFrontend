'use client'

/**
 * Ajustes del sistema, solo del administrador (ver `soloAdministrador` en
 * `lib/permissions/rutas.ts` y `cambiosPermitidos` en la API).
 *
 * UN INDICE Y UNA PAGINA POR SECCION, SIN VENTANAS (SPEC-27, como los Ajustes
 * de CliqCut). El indice muestra el hospital y los grupos; cada fila dice como
 * esta su seccion y la abre EN ESTA MISMA PAGINA, con su propia direccion
 * (`?seccion=sala&parte=sonido`, ver `lib/ajustes/secciones.ts`): "atras"
 * vuelve al indice, recargar deja la misma seccion y el enlace se comparte.
 *
 * Lo que va junto esta junto (prueba de usabilidad de SPEC-27):
 * - Sala de espera: cartelera (logo, columnas, abreviaturas, fondo), sonido y
 *   voz (campana, volumen, voz del llamado) y televisores, en tres pestanas
 *   de una pagina (`SeccionSala`).
 * - Agenda: horarios de atencion y cierre automatico de turnos.
 * - Sistema: nombres del sistema y red del hospital.
 *
 * Lo que tiene menu propio se gestiona SOLO alli y aqui no se ofrece:
 * especialidades y servicios, PIN de los medicos y profesionales.
 *
 * Los ajustes del negocio (`useAjustesDelNegocio`) y la cartelera
 * (`useCarteleraDelNegocio`) se leen UNA vez aqui y se pasan a las secciones,
 * asi el indice y la seccion comparten la misma `version` y no chocan.
 */

import type { ReactNode } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import {
  ArrowSquareOut,
  Clock,
  ClockCountdown,
  MonitorPlay,
  PlugsConnected,
  SpeakerHigh,
  SpeakerSlash,
  Television,
  Textbox,
  WifiHigh,
} from '@phosphor-icons/react/dist/ssr'
import Link from 'next/link'
import { Skeleton } from '@/components/ui/Loader'
import { toast } from '@/components/ui/toast'
import { Isotipo } from '@/components/brand/Marca'
import { columnasActivas, type ColumnaCartelera } from '@/lib/turnos/columnas-cartelera'
import type { NombresSecciones } from '@/lib/permissions/nombres-secciones'
import type { ConfiguracionSistema } from '@/lib/turnos/types'
import { direccionDeSeccion, leerSeccion, type ParteDeLaSala, type SeccionDeAjustes } from '@/lib/ajustes/secciones'
import { useAjustesDelNegocio } from './useAjustesDelNegocio'
import { useCarteleraDelNegocio } from './useCarteleraDelNegocio'
import { resumenDelFondo } from './PanelFondoDeLaCartelera'
import SeccionSala, { BotonVerCartelera } from './SeccionSala'
import SeccionHorarios from './SeccionHorarios'
import SeccionNombres from './SeccionNombres'
import SeccionCierreAutomatico from './SeccionCierreAutomatico'
import SeccionRedDelHospital from './SeccionRedDelHospital'
import { CabeceraDeSeccion, GrupoDelIndice, OpcionDelIndice } from './piezas'

type AjustesProps = {
  esDemostracion: boolean
  /** `TURNOS_CODIGO_DEL_NEGOCIO`: se dicta al televisor junto con su PIN (SPEC-34). */
  codigoDelNegocio: string
}

/** Titulo y para que sirve cada seccion, arriba de la seccion abierta. */
const TITULOS: Record<SeccionDeAjustes, { titulo: string; descripcion: string }> = {
  sala: { titulo: 'Sala de espera', descripcion: 'Lo que se ve y se oye en el televisor de la sala, y los televisores vinculados.' },
  horarios: { titulo: 'Horarios de atención', descripcion: 'Las jornadas del hospital y cuánto dura cada consulta.' },
  cierre: {
    titulo: 'Cierre automático de turnos',
    descripcion: 'Hasta qué hora se cierran solos los turnos que un médico deja abiertos al terminar su jornada.',
  },
  nombres: { titulo: 'Nombres del sistema', descripcion: 'Cómo se llama cada sección en el menú y en los títulos.' },
  red: {
    titulo: 'Red del hospital',
    descripcion: 'La IP pública por la que el hospital sale a internet. Con ella, un bloqueo de PIN dice si vino de adentro.',
  },
}

/** Lo que la cuenta de demostracion no abre. */
const SOLO_DEL_HOSPITAL: ReadonlySet<SeccionDeAjustes> = new Set(['nombres', 'red'])

export default function AjustesClient({ esDemostracion, codigoDelNegocio }: AjustesProps) {
  const { ajustes: configuracion, guardar: guardarAjustes } = useAjustesDelNegocio()
  const { cartelera, error: errorDeCartelera, guardar: guardarCartelera, recargar: recargarCartelera } = useCarteleraDelNegocio()
  const consulta = useSearchParams()
  const pedida = leerSeccion(consulta)
  const abierta = pedida && esDemostracion && SOLO_DEL_HOSPITAL.has(pedida.seccion) ? null : pedida

  function ir(seccion: SeccionDeAjustes | null, parte?: ParteDeLaSala) {
    window.history.pushState(null, '', direccionDeSeccion(seccion, parte))
    window.scrollTo({ top: 0 })
  }

  /** Cambiar de pestana no llena el "atras": reemplaza la direccion. */
  function cambiarParte(parte: ParteDeLaSala) {
    window.history.replaceState(null, '', direccionDeSeccion('sala', parte))
  }

  if (!configuracion) return <AjustesCargando />

  if (!abierta) {
    return (
      <Indice
        configuracion={configuracion}
        columnas={cartelera?.columnas ?? null}
        abreviaturas={cartelera?.abreviaturas.length ?? null}
        fondo={cartelera?.fondo ?? null}
        errorDeCartelera={errorDeCartelera}
        esDemostracion={esDemostracion}
        ir={ir}
      />
    )
  }

  const { seccion } = abierta
  let contenido: ReactNode
  if (seccion === 'sala') {
    contenido = (
      <SeccionSala
        parte={abierta.parte ?? 'cartelera'}
        alCambiarParte={cambiarParte}
        ajustes={configuracion}
        guardarAjustes={guardarAjustes}
        cartelera={cartelera}
        errorDeCartelera={errorDeCartelera}
        guardarCartelera={guardarCartelera}
        recargarCartelera={recargarCartelera}
        esDemostracion={esDemostracion}
        codigoDelNegocio={codigoDelNegocio}
      />
    )
  } else if (seccion === 'horarios') {
    contenido = <SeccionHorarios ajustes={configuracion} guardar={guardarAjustes} />
  } else if (seccion === 'cierre') {
    contenido = <SeccionCierreAutomatico />
  } else if (seccion === 'nombres') {
    contenido = <SeccionNombres ajustes={configuracion} guardar={guardarAjustes} />
  } else {
    contenido = <SeccionRedDelHospital />
  }

  return (
    <div className="max-w-[1180px] space-y-6">
      <CabeceraDeSeccion
        titulo={TITULOS[seccion].titulo}
        descripcion={TITULOS[seccion].descripcion}
        alVolver={() => ir(null)}
        accion={seccion === 'sala' ? <BotonVerCartelera /> : undefined}
      />
      {contenido}
    </div>
  )
}

type IndiceProps = {
  configuracion: ConfiguracionSistema
  columnas: ColumnaCartelera[] | null
  abreviaturas: number | null
  fondo: string | null
  errorDeCartelera: string | null
  esDemostracion: boolean
  ir: (seccion: SeccionDeAjustes, parte?: ParteDeLaSala) => void
}

function Indice({ configuracion, columnas, abreviaturas, fondo, errorDeCartelera, esDemostracion, ir }: IndiceProps) {
  const router = useRouter()
  const soloDelHospital = (seccion: SeccionDeAjustes, que: string) => () =>
    esDemostracion ? toast.info('No disponible en la demostración', `${que} solo lo cambia el administrador del hospital.`) : ir(seccion)

  return (
    <div className="max-w-[1180px] space-y-7">
      <Resumen configuracion={configuracion} />

      <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
        <GrupoDelIndice titulo="Sala de espera" descripcion="El televisor de la sala: lo que se ve, lo que se oye y los equipos vinculados">
          <OpcionDelIndice
            icono={<MonitorPlay size={19} />}
            titulo="Cartelera"
            detalle={
              columnas && abreviaturas !== null && fondo !== null
                ? `Logo · ${resumenDeColumnas(columnas)} · ${resumenDeAbreviaturas(abreviaturas)} · Fondo: ${resumenDelFondo(fondo).toLowerCase()}`
                : errorDeCartelera
                  ? `No se pudo leer: ${errorDeCartelera}`
                  : 'Logo, columnas, abreviaturas y fondo'
            }
            onClick={() => ir('sala', 'cartelera')}
          />
          <OpcionDelIndice
            icono={configuracion.audioActivo ? <SpeakerHigh size={19} /> : <SpeakerSlash size={19} />}
            titulo="Sonido y voz"
            detalle={
              configuracion.audioActivo
                ? `Campana al ${Math.round(configuracion.volumen * 100)}% · qué dice la voz al llamar`
                : 'Sonido apagado: ni campana ni voz'
            }
            apagado={!configuracion.audioActivo}
            onClick={() => ir('sala', 'sonido')}
          />
          <OpcionDelIndice
            icono={<Television size={19} />}
            titulo="Televisores"
            detalle="Vincular con PIN, grupos y televisores conectados"
            onClick={() => ir('sala', 'televisores')}
          />
        </GrupoDelIndice>

        <div className="space-y-6">
          <GrupoDelIndice titulo="Agenda" descripcion="En qué horario se atiende y cómo se cierra el día">
            <OpcionDelIndice
              icono={<Clock size={19} />}
              titulo="Horarios de atención"
              detalle={`Mañana ${configuracion.jornadaMananaInicio}–${configuracion.jornadaMananaFin} · Tarde ${configuracion.jornadaTardeInicio}–${configuracion.jornadaTardeFin} · consultas de ${configuracion.duracionCitaMinutos} min`}
              onClick={() => ir('horarios')}
            />
            <OpcionDelIndice
              icono={<ClockCountdown size={19} />}
              titulo="Cierre automático de turnos"
              detalle="Los turnos abiertos al terminar la jornada se cierran solos como Sin confirmar"
              onClick={() => ir('cierre')}
            />
          </GrupoDelIndice>

          <GrupoDelIndice titulo="Sistema" descripcion="Cómo se llaman las cosas y desde dónde se entra">
            <OpcionDelIndice
              icono={<Textbox size={19} />}
              titulo="Nombres del sistema"
              detalle={esDemostracion ? 'No disponible en la cuenta de demostración' : resumenDeNombres(configuracion.nombresSecciones)}
              apagado={esDemostracion}
              onClick={soloDelHospital('nombres', 'Los nombres del sistema')}
            />
            <OpcionDelIndice
              icono={<WifiHigh size={19} />}
              titulo="Red del hospital"
              detalle={esDemostracion ? 'No disponible en la cuenta de demostración' : 'La IP pública del hospital, para los bloqueos de PIN'}
              apagado={esDemostracion}
              onClick={soloDelHospital('red', 'La red del hospital')}
            />
            <OpcionDelIndice
              icono={<PlugsConnected size={19} />}
              titulo="Integraciones"
              detalle="Conexiones con el sistema del negocio (Salud Plus u otro): llaves, permisos y webhooks"
              onClick={() => router.push('/admin/integraciones')}
            />
          </GrupoDelIndice>
        </div>
      </div>
    </div>
  )
}

/** De un vistazo: si se usan los de fabrica, o cuales se cambiaron. */
function resumenDeColumnas(columnas: ColumnaCartelera[]): string {
  const activas = columnasActivas(columnas)
  return activas.length ? activas.map((columna) => columna.titulo).join(', ') : 'sin columnas activas'
}

function resumenDeAbreviaturas(cuantas: number): string {
  if (cuantas === 0) return 'sin abreviaturas'
  return cuantas === 1 ? '1 abreviatura' : `${cuantas} abreviaturas`
}

function resumenDeNombres(nombres: NombresSecciones): string {
  const cambiados = Object.values(nombres)
  return cambiados.length ? `${cambiados.length} renombrada(s): ${cambiados.join(' · ')}` : 'Nombres de fábrica en menus y títulos'
}

/** La franja de arriba: el hospital y, de un vistazo, como esta configurado. */
function Resumen({ configuracion }: { configuracion: ConfiguracionSistema }) {
  const estado = [
    'Cartelera con pacientes',
    configuracion.audioActivo ? 'Sonido encendido' : 'Sonido apagado',
    'Médicos con PIN',
  ]
  return (
    <section className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-[var(--sombra-sm)] sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 items-center gap-4">
        <Isotipo size={56} />
        <div className="min-w-0">
          <p className="text-base font-semibold tracking-[-0.012em] text-slate-900">ESE Hospital San Rafael de Chinú</p>
          <p className="mt-0.5 text-[13px] leading-5 text-slate-500">{estado.join(' · ')}</p>
        </div>
      </div>
      <Link
        href="/pantalla"
        target="_blank"
        rel="noopener"
        className="inline-flex h-9 shrink-0 items-center justify-center gap-2 self-start rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 sm:self-auto"
      >
        Ver cartelera
        <ArrowSquareOut size={15} weight="bold" />
      </Link>
    </section>
  )
}

function AjustesCargando() {
  return (
    <div className="max-w-[1180px] space-y-7" aria-busy="true" aria-label="Cargando ajustes">
      <Skeleton className="h-[88px] w-full rounded-lg" />
      <div className="grid gap-6 lg:grid-cols-2">
        {[3, 2].map((filas, columna) => (
          <div key={columna}>
            <Skeleton className="mb-3 h-3 w-36" />
            <div className="space-y-px overflow-hidden rounded-lg border border-slate-200/70 bg-white">
              {Array.from({ length: filas }).map((_, fila) => (
                <div key={fila} className="flex items-center gap-3.5 px-4 py-3.5">
                  <Skeleton className="h-10 w-10 rounded-xl" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-3.5 w-40" />
                    <Skeleton className="h-3 w-56" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
