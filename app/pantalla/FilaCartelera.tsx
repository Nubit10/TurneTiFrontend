'use client'

/**
 * Una fila de la CARTELERA y el encabezado de su bloque, con las columnas que
 * eligio el administrador (ver `lib/turnos/columnas-cartelera.ts`).
 *
 * Diseño de SPEC-24: cada fila es una tarjeta blanca con sombra; el paciente
 * con su icono de persona y el nombre en mayusculas, una linea entre columnas
 * y la cajita (consultorio o turno) en azul vivo. La fila recien llamada va en
 * azul claro con borde, su cajita en azul oscuro y, bajo el nombre, la
 * pastilla verde "En atencion".
 *
 * SIN FILA DE TITULOS (pedido del dueño, 9-dic-2026): el titulo de cada
 * columna que no es un nombre va DENTRO de la tarjeta, en letra chica sobre
 * su dato ("Consultorio" sobre el 1). El plan ya le hizo sitio (`ETIQUETA_EM`).
 *
 * EN UNA SOLA COLUMNA (hasta 7 turnos, `ancha`), segunda imagen del dueño:
 * el titulo va DENTRO de la cajita, en blanco sobre el numero, y la cajita
 * toma el ancho de su columna (cabe "ECOGRAFIA"); la persona va en un
 * cuadro azul claro (azul vivo con la persona blanca en la recien llamada).
 *
 * Las medidas salen del plan (`planDeCartelera`), en pixeles: aqui solo se
 * pinta. Lo que cada celda pinta ademas del texto (avatar, icono, pastilla) se
 * declara en `adornoDeColumna` para que el plan lo mida igual que se pinta.
 */
import type { CSSProperties, ReactNode } from 'react'
import { Stethoscope, User } from '@phosphor-icons/react/dist/ssr'
import { iconoDeServicio, tonoDeServicio } from '@/components/ui/iconos-servicio'
import { CAMPOS, iconoDelServicioEnConsultorio, textoDeCelda, type Abreviatura, type CampoCartelera, type ColumnaCartelera } from '@/lib/turnos/columnas-cartelera'
import { ALTO_ETIQUETA_EM, ALTO_LINEA_EM, CAJITA_ALTO_EM, CAJITA_ESCALA, ETIQUETA_EM, type PlanDeCartelera } from '@/lib/turnos/distribucion-pantalla'
import { leerLugarYNumero } from '@/lib/turnos/nombre-consultorio'
import type { CasillaPantalla } from '@/lib/turnos/types'
import { cn } from '@/lib/ui'
import { EtiquetaNuevo } from './EtiquetaNuevo'
import { AZUL_FILA_ACTUAL, AZUL_OSCURO_FONDO, AZUL_PROFUNDO, AZUL_VIVO_FONDO, BORDE_FILA_LLAMADA, FONDO_FILA_LLAMADA, GRIS_AZULADO } from './colores-cartelera'

/** El circulo del avatar y del icono de especialidad, en em de la letra de la celda. */
const CIRCULO_EM = 1.75
const HUECO_EM = 0.55
/** El relleno derecho de la pastilla de la especialidad. */
const PASTILLA_EM = 0.9

/** Lo que cada celda pinta ademas de su texto, a lo ancho, en em de su letra. */
const ADORNO_EM: Partial<Record<CampoCartelera, number>> = {
  paciente: CIRCULO_EM + HUECO_EM,
  medico: CIRCULO_EM + HUECO_EM,
  especialidad: CIRCULO_EM + HUECO_EM + PASTILLA_EM,
}

/**
 * El adorno de una columna con las que se pintan (ver `adornoEm` en
 * `planDeCartelera`): el del campo y, en el consultorio, el icono del servicio
 * si la opcion esta encendida y su columna no esta (ver `iconoDelServicioEnConsultorio`).
 */
export function adornoDeColumna(campo: CampoCartelera, columnas: readonly ColumnaCartelera[]): number | undefined {
  if (campo === 'consultorio' && iconoDelServicioEnConsultorio(columnas)) return CIRCULO_EM + HUECO_EM
  return ADORNO_EM[campo]
}

type Reja = Pick<PlanDeCartelera, 'reja' | 'rellenoX' | 'separacionCeldas'>

/** La reja de una fila. Una sola para el encabezado y las filas, o se desalinean. */
/**
 * En UNA columna, la cajita con su titulo dentro mide LO QUE LLEVA ADENTRO en
 * esa fila (el numero, o "ECOGRAFIA"), no lo del consultorio mas largo del
 * dia: su columna va en `auto` y el nombre toma el resto (`1fr`). Antes, un
 * consultorio sin numero en el dia estiraba la cajita media fila y el nombre
 * se partia en dos lineas. Las demas columnas, con el ancho del plan.
 */
export function plantillaDeUnaColumna(reja: readonly number[], formas: readonly string[]): string {
  const nombre = formas.indexOf('nombre')
  return formas
    .map((forma, i) => (i === nombre ? 'minmax(0,1fr)' : forma === 'cajita' ? 'auto' : `${reja[i]}px`))
    .join(' ')
}

/** El ancho minimo de esa cajita: "Consultorio" holgado. */
const CAJITA_MINIMA_EM = 5

function estiloDeReja({ reja, rellenoX, separacionCeldas }: Reja): CSSProperties {
  return {
    gridTemplateColumns: reja.map((ancho) => `${ancho}px`).join(' '),
    columnGap: separacionCeldas,
    paddingInline: rellenoX,
  }
}

type FilaProps = {
  casilla: CasillaPantalla
  columnas: ColumnaCartelera[]
  abreviaturas: Abreviatura[]
  plan: PlanDeCartelera
  /** El turno en curso: la unica fila con fondo de color. */
  destacada: boolean
  /** Recien llamado: se resalta unos segundos. */
  resaltada: boolean
  /** Llamado en el ultimo minuto: lleva la etiqueta "NUEVO". */
  nueva: boolean
  /** Una sola columna de turnos: titulo dentro de la cajita y persona en su cuadro. */
  ancha?: boolean
}

/**
 * La destacada y las demas son EL MISMO componente con distinto tono, no dos
 * bloques parecidos: si estuvieran escritas aparte, bastaria tocar una para
 * que la tabla se viera torcida desde la sala.
 */
export function FilaCartelera({ casilla, columnas, abreviaturas, plan, destacada, resaltada, nueva, ancha = false }: FilaProps) {
  if (casilla.esAdmision) return <FilaDeAdmision casilla={casilla} plan={plan} destacada={destacada} resaltada={resaltada} nueva={nueva} />
  const conIcono = iconoDelServicioEnConsultorio(columnas)
  const formas = columnas.map((c) => CAMPOS[c.campo].forma)
  return (
    <div
      className={cn(
        'resalte-tv relative grid h-full min-h-0 items-center overflow-hidden rounded-[0.7rem] border-2 shadow-[0_2px_8px_rgba(11,59,122,.08)] transition-[background-color,border-color] duration-700 ease-[var(--curva)]',
        resaltada && 'llamado-tv',
      )}
      style={{
        ...estiloDeReja(plan),
        ...(ancha ? { gridTemplateColumns: plantillaDeUnaColumna(plan.reja, formas) } : {}),
        backgroundColor: destacada ? FONDO_FILA_LLAMADA : '#FFFFFF',
        borderColor: destacada ? BORDE_FILA_LLAMADA : '#EEF2F8',
      }}
    >
      {/* Arriba a la izquierda, sobre el borde del avatar: a la derecha tapaba el numero del consultorio. */}
      {nueva ? <EtiquetaNuevo tamano={plan.letra * 0.42} className="left-[0.4rem] top-[0.2rem]" /> : null}
      {columnas.map((columna, i) => {
        const forma = CAMPOS[columna.campo].forma
        const tituloDentro = ancha && forma === 'cajita'
        return (
          <div
            key={columna.campo}
            className={cn(
              'relative flex h-full min-w-0 flex-col justify-center',
              forma === 'cajita' || forma === 'cifra' ? 'items-center' : 'items-stretch',
            )}
          >
            {/* La linea fina entre columnas, a mitad del hueco que las separa. */}
            {i > 0 ? (
              <span aria-hidden className="absolute bottom-[22%] top-[22%] w-[2px] rounded-full bg-slate-200" style={{ left: -plan.separacionCeldas / 2 - 1 }} />
            ) : null}
            {forma !== 'nombre' && !tituloDentro ? (
              <span
                className="max-w-full truncate whitespace-nowrap font-bold leading-tight tracking-[-0.005em]"
                style={{ fontSize: plan.letra * ETIQUETA_EM, color: AZUL_PROFUNDO, marginBottom: plan.letra * 0.12 }}
              >
                {columna.titulo}
              </span>
            ) : null}
            <Celda
              campo={columna.campo}
              texto={textoDeCelda(columna.campo, casilla, abreviaturas, columna)}
              // El icono y el color salen de la especialidad ENTERA, no de su abreviatura.
              especialidad={`${casilla.servicioNombre} ${leerLugarYNumero(casilla.moduloNombre).lugar}`}
              tamano={plan.fuentes[i]}
              // Con el titulo dentro, la cajita mide lo suyo (`null`; ver `plantillaDeUnaColumna`).
              ancho={tituloDentro && !(conIcono && columna.campo === 'consultorio') ? null : plan.anchosDeDato[i]}
              destacada={destacada}
              conIcono={conIcono}
              titulo={tituloDentro ? columna.titulo : undefined}
              letra={plan.letra}
              ancha={ancha}
            />
          </div>
        )
      })}
    </div>
  )
}

/**
 * Un PUESTO DE ADMISION (SPEC-39): quien llega sin cita no tiene turno que
 * leer, asi que va su NOMBRE en grande y debajo "Admisiones · Puesto 1". No
 * usa las columnas de la cartelera: ocupa la fila entera. El servidor ya
 * filtra que solo lleguen los puestos de la sala de este televisor.
 */
function FilaDeAdmision({ casilla, plan, destacada, resaltada, nueva }: Pick<FilaProps, 'casilla' | 'plan' | 'destacada' | 'resaltada' | 'nueva'>) {
  const nombre = casilla.nombrePaciente ?? casilla.codigo ?? ''
  const lugar = `${casilla.servicioNombre} · ${casilla.moduloNombre}`
  return (
    <div
      className={cn(
        'resalte-tv relative flex h-full min-h-0 items-center overflow-hidden rounded-[0.7rem] border-2 shadow-[0_2px_8px_rgba(11,59,122,.08)] transition-[background-color,border-color] duration-700 ease-[var(--curva)]',
        resaltada && 'llamado-tv',
      )}
      style={{
        paddingInline: plan.rellenoX,
        gap: plan.letra * HUECO_EM,
        backgroundColor: destacada ? FONDO_FILA_LLAMADA : '#FFFFFF',
        borderColor: destacada ? BORDE_FILA_LLAMADA : '#EEF2F8',
      }}
    >
      {nueva ? <EtiquetaNuevo tamano={plan.letra * 0.42} className="left-[0.4rem] top-[0.2rem]" /> : null}
      <span
        aria-hidden
        className="grid shrink-0 place-items-center rounded-[0.3em]"
        style={{
          fontSize: plan.letra,
          width: `${CIRCULO_EM}em`,
          height: `${CIRCULO_EM}em`,
          color: destacada ? '#FFFFFF' : AZUL_FILA_ACTUAL,
          backgroundColor: destacada ? AZUL_FILA_ACTUAL : '#E3EDFB',
        }}
      >
        <User size="1.5em" weight="fill" />
      </span>
      <div className="flex min-w-0 flex-1 flex-col justify-center">
        <p
          className="truncate font-extrabold uppercase tracking-[-0.01em]"
          style={{ fontSize: plan.letra * 1.15, lineHeight: ALTO_LINEA_EM, color: AZUL_PROFUNDO }}
        >
          {nombre}
        </p>
        <p className="truncate font-bold" style={{ fontSize: plan.letra * ETIQUETA_EM, lineHeight: ALTO_LINEA_EM, color: '#1E3A5F' }}>
          {lugar}
        </p>
      </div>
      {destacada ? <span style={{ fontSize: plan.letra }}><EnAtencion /></span> : null}
    </div>
  )
}

type CeldaProps = {
  campo: CampoCartelera
  texto: string
  especialidad: string
  tamano: number
  /** `null`: a la medida de lo que lleva (cajita con titulo en una columna). */
  ancho: number | null
  destacada: boolean
  /** El icono del servicio va junto al N.º del consultorio (sin la columna del servicio). */
  conIcono: boolean
  /** El titulo de la columna, dentro de la cajita (una sola columna de turnos). */
  titulo?: string
  /** La letra base de la fila, en pixeles. */
  letra: number
  ancha: boolean
}

/** El texto de una celda, pintado segun su campo. */
function Celda({ campo, texto, especialidad, tamano, ancho, destacada, conIcono, titulo, letra, ancha }: CeldaProps) {
  const enLineas = (clase: string, color: string, comoNombre = false): ReactNode => (
    <p className={cn('line-clamp-2 min-w-0 break-words tracking-[-0.005em]', comoNombre && 'uppercase', clase)} style={{ lineHeight: ALTO_LINEA_EM, color }}>
      {/* Los nombres EN MAYUSCULAS, como en la pieza de SPEC-24. Solo se pinta asi; el dato no cambia. */}
      {texto}
    </p>
  )
  switch (CAMPOS[campo].forma) {
    case 'nombre':
      // El paciente, en negrita: es lo que se busca. El medico, un punto menos.
      return (
        <div className="flex min-w-0 items-center" style={{ fontSize: tamano, gap: `${HUECO_EM}em` }}>
          {/* La persona sola, sin circulo; en la fila recien llamada, en azul. En una columna, en su cuadro. */}
          <span
            aria-hidden
            className={cn('grid shrink-0 place-items-center', ancha && 'rounded-[0.3em]')}
            style={{
              width: `${CIRCULO_EM}em`,
              height: `${CIRCULO_EM}em`,
              color: ancha ? (destacada ? '#FFFFFF' : AZUL_FILA_ACTUAL) : destacada ? AZUL_FILA_ACTUAL : GRIS_AZULADO,
              backgroundColor: ancha ? (destacada ? AZUL_FILA_ACTUAL : '#E3EDFB') : undefined,
            }}
          >
            {campo === 'paciente' ? <User size="1.5em" weight="fill" /> : <Stethoscope size="1.35em" weight="bold" />}
          </span>
          <div className="flex min-w-0 flex-col items-start">
            {enLineas(campo === 'paciente' ? 'font-extrabold' : 'font-bold', campo === 'paciente' ? AZUL_PROFUNDO : '#1E3A5F', true)}
            {campo === 'paciente' && destacada ? <EnAtencion /> : null}
          </div>
        </div>
      )
    case 'texto':
      return (
        <div
          className="flex min-w-0 items-center rounded-full"
          style={{ fontSize: tamano, gap: `${HUECO_EM}em`, paddingRight: `${PASTILLA_EM}em`, backgroundColor: destacada ? 'rgba(255,255,255,.75)' : '#F3F6FB' }}
        >
          <CirculoDeServicio especialidad={especialidad} destacada={destacada} />
          {enLineas('font-bold', '#1E3A5F')}
        </div>
      )
    case 'cajita': {
      const cajita = titulo !== undefined ? (
        <CajitaConTitulo titulo={titulo} texto={texto} tamano={tamano} ancho={ancho} letra={letra} destacada={destacada} />
      ) : (
        <Cajita texto={texto} tamano={tamano} ancho={ancho ?? undefined} destacada={destacada} />
      )
      if (campo !== 'consultorio' || !conIcono) return cajita
      // El circulo a la izquierda y la cajita con su ancho de siempre: el plan ya le hizo sitio a los dos.
      return (
        <div className="flex min-w-0 items-center" style={{ fontSize: tamano, gap: `${HUECO_EM}em` }}>
          <CirculoDeServicio especialidad={especialidad} destacada={destacada} />
          {cajita}
        </div>
      )
    }
    case 'cifra':
      return (
        <span
          data-cifras
          className="min-w-0 whitespace-nowrap font-bold tabular-nums tracking-[-0.01em]"
          style={{ fontSize: tamano, lineHeight: ALTO_LINEA_EM, color: AZUL_PROFUNDO }}
        >
          {texto}
        </span>
      )
  }
}

/** La pastilla verde bajo el nombre de la fila recien llamada. Cabe en el alto de la fila (ver `ALTO_ETIQUETA_EM`). */
function EnAtencion() {
  return (
    <span
      className="mt-[0.12em] inline-flex items-center gap-[0.35em] whitespace-nowrap rounded-full font-bold leading-none"
      style={{ fontSize: '0.55em', padding: '0.3em 0.75em', backgroundColor: '#DDF5E6', color: '#14783C' }}
    >
      <span aria-hidden className="inline-block h-[0.65em] w-[0.65em] rounded-full bg-[#22B35A]" />
      En atención
    </span>
  )
}

/** El icono del servicio (estetoscopio, diente...) en su circulo, con el tono del servicio. */
function CirculoDeServicio({ especialidad, destacada }: { especialidad: string; destacada: boolean }) {
  const tono = tonoDeServicio(especialidad)
  return (
    <Circulo destacada={destacada} fondo={tono.fondo} color={tono.color}>
      {iconoDeServicio(especialidad, '1.05em')}
    </Circulo>
  )
}

/**
 * El circulo del avatar o del icono, con sus colores de siempre tambien en la
 * fila recien llamada: sobre el azul se ven igual de bien, y la fila no
 * cambia de cara entera, solo de fondo.
 */
function Circulo({ fondo, color, destacada, children }: { fondo: string; color: string; destacada: boolean; children: ReactNode }) {
  return (
    <span
      aria-hidden
      className="grid shrink-0 place-items-center rounded-full"
      style={{
        width: `${CIRCULO_EM}em`,
        height: `${CIRCULO_EM}em`,
        backgroundColor: fondo,
        color,
        boxShadow: destacada ? '0 0 0 0.08em rgba(255,255,255,.9)' : undefined,
      }}
    >
      {children}
    </span>
  )
}

/**
 * Lo que se busca de un vistazo (el numero del consultorio, el codigo del
 * turno), grande y en su cajita. Cifras de ancho fijo: todas las cajitas miden
 * lo mismo y el texto no baila. Sin dato, la cajita queda en blanco: nunca se
 * pone otro numero en su lugar (ver `textoDeCelda`). Mide lo suyo (`ancho`),
 * centrada en su columna: un titulo largo se corre (ver `TituloCorrido`) y,
 * si alguna vez ensancha la columna, ensancha la columna, no la cajita.
 */
function Cajita({ texto, tamano, ancho, destacada }: { texto: string; tamano: number; ancho?: number; destacada: boolean }) {
  // Azul vivo con el texto en blanco; en la fila recien llamada, azul oscuro
  // con su borde blanco, como en la pieza de SPEC-24.
  const estilo: CSSProperties = destacada
    ? { background: AZUL_OSCURO_FONDO, color: '#FFFFFF', boxShadow: '0 0 0 0.08em #FFFFFF, 0 0.08em 0.25em rgba(11,59,122,.35)' }
    : { background: AZUL_VIVO_FONDO, color: '#FFFFFF', boxShadow: '0 0.06em 0.2em rgba(20,120,214,.25)' }
  return (
    <span
      data-cifras
      className="grid place-items-center whitespace-nowrap rounded-[0.3em] font-extrabold tabular-nums tracking-[-0.02em]"
      style={{
        ...estilo,
        width: ancho,
        fontSize: tamano * CAJITA_ESCALA,
        height: `${CAJITA_ALTO_EM}em`,
        lineHeight: ALTO_LINEA_EM,
        // Con texto, la hereda: un 'visible' explicito se colaba por encima de la
        // tabla aun sin medir (`invisible`) y dejaba numeros sueltos sobre la foto.
        visibility: texto ? undefined : 'hidden',
      }}
    >
      {texto || '0'}
    </span>
  )
}

/**
 * La cajita de una sola columna (segunda imagen del dueño): el titulo en
 * blanco ARRIBA y el numero (o "ECOGRAFIA") debajo, dentro del mismo azul.
 * Mide lo que el plan dio a la fila: su alto ya cuenta el titulo (`ALTO_ETIQUETA_EM`).
 */
function CajitaConTitulo({
  titulo,
  texto,
  tamano,
  ancho,
  letra,
  destacada,
}: {
  titulo: string
  texto: string
  tamano: number
  ancho: number | null
  letra: number
  destacada: boolean
}) {
  const estilo: CSSProperties = destacada
    ? { background: AZUL_OSCURO_FONDO, boxShadow: '0 0 0 0.08em #FFFFFF, 0 0.08em 0.25em rgba(11,59,122,.35)' }
    : { background: AZUL_VIVO_FONDO, boxShadow: '0 0.06em 0.2em rgba(20,120,214,.25)' }
  return (
    <span
      className="flex flex-col items-center justify-center overflow-hidden rounded-[0.35em] text-white"
      style={{
        ...estilo,
        width: ancho ?? undefined,
        minWidth: Math.round(CAJITA_MINIMA_EM * letra),
        // Un nombre de consultorio muy largo se corta con puntos antes que comerse la fila.
        maxWidth: Math.round(16 * letra),
        paddingInline: Math.round(0.45 * letra),
        height: Math.round((CAJITA_ALTO_EM * CAJITA_ESCALA + ALTO_ETIQUETA_EM * 0.6) * letra),
      }}
    >
      <span className="max-w-full truncate whitespace-nowrap font-bold leading-none" style={{ fontSize: letra * ETIQUETA_EM * 1.1 }}>
        {titulo}
      </span>
      <span
        data-cifras
        className="max-w-full truncate whitespace-nowrap font-extrabold tabular-nums tracking-[-0.02em]"
        style={{ fontSize: tamano * CAJITA_ESCALA, lineHeight: 1.05, visibility: texto ? undefined : 'hidden' }}
      >
        {texto || '0'}
      </span>
    </span>
  )
}
