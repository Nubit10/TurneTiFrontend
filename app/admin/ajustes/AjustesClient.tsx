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
 * - Sala de espera: cartelera (datos, abreviaturas, fondo, logo), sonido y
 *   voz (campana, volumen, voz del llamado) y televisores, en tres pestanas
 *   de una pagina (`SeccionSala`).
 * - Agenda: horarios de atencion, cierre automatico de turnos y formatos de
 *   archivo de citas.
 * - Sistema: nombres del sistema.
 *
 * Lo que tiene menu propio se gestiona SOLO alli y aqui no se ofrece:
 * especialidades y servicios, PIN de los medicos y profesionales.
 *
 * Los ajustes del negocio (`useAjustesDelNegocio`) y la cartelera
 * (`useCarteleraDelNegocio`) se leen UNA vez aqui y se pasan a las secciones,
 * asi el indice y la seccion comparten la misma `version` y no chocan.
 */

import type { ReactNode } from 'react'
import { useSearchParams } from 'next/navigation'
import {
  ArrowSquareOut,
  Clock,
  ClockCountdown,
  FileXls,
  MonitorPlay,
  SpeakerHigh,
  SpeakerSlash,
  Television,
  Textbox,
} from '@phosphor-icons/react/dist/ssr'
import Link from 'next/link'
import { Skeleton } from '@/components/ui/Loader'
import { toast } from '@/components/ui/toast'
import { Isotipo } from '@/components/brand/Marca'
import { resumenDeLosDatos } from '@/lib/cartelera/datos-de-la-tarjeta'
import type { ColumnaCartelera } from '@/lib/turnos/columnas-cartelera'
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
import SeccionFormatos from './SeccionFormatos'
import { CabeceraDeSeccion, GrupoDelIndice, OpcionDelIndice } from './piezas'

type AjustesProps = {
  esDemostracion: boolean
  /** Nombre del negocio de la cuenta. */
  negocio: string
  /** `TURNOS_CODIGO_DEL_NEGOCIO`: se dicta al televisor junto con su PIN (SPEC-34). */
  codigoDelNegocio: string
}

/** Titulo y para que sirve cada seccion, arriba de la seccion abierta. */
const TITULOS: Record<SeccionDeAjustes, { titulo: string; descripcion: string }> = {
  sala: { titulo: 'Sala de espera', descripcion: 'Lo que se ve y se oye en el televisor de la sala, y los televisores vinculados.' },
  horarios: { titulo: 'Horarios de atención', descripcion: 'Las jornadas y cuánto dura cada consulta.' },
  cierre: {
    titulo: 'Cierre automático de turnos',
    descripcion: 'Hasta qué hora se cierran solos los turnos que un médico deja abiertos al terminar su jornada.',
  },
  formatos: { titulo: 'Formatos de archivo', descripcion: 'Cómo se leen los archivos de citas de otros sistemas.' },
  nombres: { titulo: 'Nombres del sistema', descripcion: 'Cómo se llama cada sección en el menú y en los títulos.' },
}

/** Lo que la cuenta de demostracion no abre. */
const SOLO_DEL_HOSPITAL: ReadonlySet<SeccionDeAjustes> = new Set(['nombres'])

export default function AjustesClient({ esDemostracion, negocio, codigoDelNegocio }: AjustesProps) {
  const { ajustes: configuracion, guardar: guardarAjustes } = useAjustesDelNegocio()
  const { cartelera, error: errorDeCartelera, guardar: guardarCartelera } = useCarteleraDelNegocio()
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
        negocio={negocio}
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
        esDemostracion={esDemostracion}
        codigoDelNegocio={codigoDelNegocio}
      />
    )
  } else if (seccion === 'horarios') {
    contenido = <SeccionHorarios ajustes={configuracion} guardar={guardarAjustes} />
  } else if (seccion === 'cierre') {
    contenido = <SeccionCierreAutomatico />
  } else if (seccion === 'formatos') {
    contenido = <SeccionFormatos />
  } else {
    contenido = <SeccionNombres ajustes={configuracion} guardar={guardarAjustes} />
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
  negocio: string
  configuracion: ConfiguracionSistema
  columnas: ColumnaCartelera[] | null
  abreviaturas: number | null
  fondo: string | null
  errorDeCartelera: string | null
  esDemostracion: boolean
  ir: (seccion: SeccionDeAjustes, parte?: ParteDeLaSala) => void
}

function Indice({ negocio, configuracion, columnas, abreviaturas, fondo, errorDeCartelera, esDemostracion, ir }: IndiceProps) {
  const soloDelHospital = (seccion: SeccionDeAjustes, que: string) => () =>
    esDemostracion ? toast.info('No disponible en la demostración', `${que} solo se cambian en un negocio real.`) : ir(seccion)

  return (
    <div className="max-w-[1180px] space-y-7">
      <Resumen negocio={negocio} configuracion={configuracion} />

      <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
        <GrupoDelIndice titulo="Sala de espera" descripcion="El televisor de la sala: lo que se ve, lo que se oye y los equipos vinculados">
          <OpcionDelIndice
            icono={<MonitorPlay size={19} />}
            titulo="Cartelera"
            detalle={
              columnas && abreviaturas !== null && fondo !== null
                ? `Turno: ${resumenDeLosDatos(columnas).toLocaleLowerCase('es')} · Fondo: ${resumenDelFondo(fondo).toLocaleLowerCase('es')} · Logo`
                : errorDeCartelera
                  ? `No se pudo leer: ${errorDeCartelera}`
                  : 'Datos del turno, fondo y logo'
            }
            onClick={() => ir('sala', 'cartelera')}
          />
          <OpcionDelIndice
            icono={configuracion.audioActivo ? <SpeakerHigh size={19} /> : <SpeakerSlash size={19} />}
            titulo="Sonido y voz"
            detalle={
              configuracion.audioActivo
                ? 'Tipo de aviso, voz y texto del anuncio'
                : 'Los televisores están sin sonido'
            }
            apagado={!configuracion.audioActivo}
            onClick={() => ir('sala', 'sonido')}
          />
          <OpcionDelIndice
            icono={<Television size={19} />}
            titulo="Televisores"
            detalle="Salas, televisores vinculados y qué muestra cada uno"
            onClick={() => ir('sala', 'televisores')}
          />
        </GrupoDelIndice>

        <div className="space-y-6">
          <GrupoDelIndice titulo="Agenda" descripcion="Horario de atención, cierre del día y archivos de citas">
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
            <OpcionDelIndice
              icono={<FileXls size={19} />}
              titulo="Formatos de archivo"
              detalle="Los archivos de citas de otros sistemas que ya configuraste"
              onClick={() => ir('formatos')}
            />
          </GrupoDelIndice>

          <GrupoDelIndice titulo="Sistema" descripcion="Cómo se llaman las cosas en el menú">
            <OpcionDelIndice
              icono={<Textbox size={19} />}
              titulo="Nombres del sistema"
              detalle={esDemostracion ? 'No disponible en la cuenta de demostración' : resumenDeNombres(configuracion.nombresSecciones)}
              apagado={esDemostracion}
              onClick={soloDelHospital('nombres', 'Los nombres del sistema')}
            />
          </GrupoDelIndice>
        </div>
      </div>
    </div>
  )
}

function resumenDeNombres(nombres: NombresSecciones): string {
  const cambiados = Object.values(nombres)
  return cambiados.length ? `${cambiados.length} renombrada(s): ${cambiados.join(' · ')}` : 'Nombres de fábrica en menús y títulos'
}

/** La franja de arriba: el hospital y, de un vistazo, como esta configurado. */
function Resumen({ negocio, configuracion }: { negocio: string; configuracion: ConfiguracionSistema }) {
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
          <p className="text-base font-semibold tracking-[-0.012em] text-slate-900">{negocio}</p>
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
