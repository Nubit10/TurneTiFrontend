'use client'

/**
 * Una fila de la CARTELERA y el encabezado de su bloque, con las columnas que
 * eligio el administrador (ver `lib/turnos/columnas-cartelera.ts`).
 *
 * Cada fila es una tarjeta: el paciente con su avatar, la especialidad con el
 * icono y el color de su servicio (ver `components/ui/iconos-servicio.ts`) y el
 * NUMERO DEL CONSULTORIO grande, en su cajita azul, que es lo que el paciente
 * busca en la puerta.
 *
 * Las medidas salen del plan (`planDeCartelera`), en pixeles: aqui solo se
 * pinta. Lo que cada celda pinta ademas del texto (avatar, icono, pastilla) se
 * declara en `adornoDeColumna` para que el plan lo mida igual que se pinta.
 */
import type { CSSProperties, ReactNode } from 'react'
import { Clock, IdentificationCard, Stethoscope, Ticket, User } from '@phosphor-icons/react/dist/ssr'
import { iconoDeServicio, tonoDeServicio } from '@/components/ui/iconos-servicio'
import { CAMPOS, iconoDelServicioEnConsultorio, textoDeCelda, type Abreviatura, type CampoCartelera, type ColumnaCartelera } from '@/lib/turnos/columnas-cartelera'
import { ALTO_LINEA_EM, CAJITA_ALTO_EM, CAJITA_ESCALA, ICONO_TITULO_EM, tituloConIcono, type PlanDeCartelera } from '@/lib/turnos/distribucion-pantalla'
import { leerLugarYNumero } from '@/lib/turnos/nombre-consultorio'
import type { CasillaPantalla } from '@/lib/turnos/types'
import { cn } from '@/lib/ui'
import { EtiquetaNuevo } from './EtiquetaNuevo'
import { AZUL_CLARO, AZUL_FILA_ACTUAL, AZUL_MEDIO, AZUL_PROFUNDO, FONDO_AZUL } from './colores-cartelera'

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
function estiloDeReja({ reja, rellenoX, separacionCeldas }: Reja): CSSProperties {
  return {
    gridTemplateColumns: reja.map((ancho) => `${ancho}px`).join(' '),
    columnGap: separacionCeldas,
    paddingInline: rellenoX,
  }
}

/** Los iconos de los titulos del encabezado. */
const ICONOS: Partial<Record<CampoCartelera, typeof User>> = {
  paciente: User,
  medico: Stethoscope,
  especialidad: Stethoscope,
  documento: IdentificationCard,
  horaLlamado: Clock,
  turno: Ticket,
}

/**
 * Los titulos de un bloque, en blanco sobre el degradado azul, TODOS con la
 * misma letra. Su letra, su alto y donde va cada uno los decide el plan (ver
 * `fuenteDeTitulo`, `altoDeEncabezado` y `titulos`), que ya los desconto del
 * espacio de las filas: aqui no se mide nada.
 */
export function EncabezadoDeColumna({ columnas, plan }: { columnas: ColumnaCartelera[]; plan: PlanDeCartelera }) {
  return (
    <div className="grid items-center" style={{ ...estiloDeReja(plan), fontSize: plan.fuenteTitulo, height: plan.altoEncabezado }}>
      {columnas.map((columna, i) => {
        const forma = CAMPOS[columna.campo].forma
        const Icono = ICONOS[columna.campo]
        return tituloConIcono(forma) ? (
          <div key={columna.campo} className="flex min-w-0 items-center text-white" style={{ gap: `${ICONO_TITULO_EM - 1.3}em` }}>
            {Icono ? <Icono size="1.3em" weight={columna.campo === 'paciente' ? 'fill' : 'bold'} className="shrink-0" /> : null}
            <span className="truncate font-semibold leading-tight tracking-[0.01em]">{columna.titulo}</span>
          </div>
        ) : (
          <TituloCorrido key={columna.campo} titulo={columna.titulo} posicion={plan.titulos[i]} />
        )
      })}
    </div>
  )
}

/**
 * El titulo de una columna angosta (la cajita del consultorio, una cifra):
 * centrado sobre su dato o, si no cabe, corrido sobre el espacio libre de la
 * columna de la izquierda, donde diga el plan. No ensancha su celda.
 */
function TituloCorrido({ titulo, posicion }: { titulo: string; posicion: PlanDeCartelera['titulos'][number] }) {
  return (
    <div className="relative h-full min-w-0">
      <span
        className="absolute top-1/2 -translate-y-1/2 truncate whitespace-nowrap text-center font-semibold leading-tight tracking-[0.01em] text-white"
        style={{ left: posicion.desde, width: posicion.ancho }}
      >
        {titulo}
      </span>
    </div>
  )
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
}

/**
 * La destacada y las demas son EL MISMO componente con distinto tono, no dos
 * bloques parecidos: si estuvieran escritas aparte, bastaria tocar una para
 * que la tabla se viera torcida desde la sala.
 */
export function FilaCartelera({ casilla, columnas, abreviaturas, plan, destacada, resaltada, nueva }: FilaProps) {
  const conIcono = iconoDelServicioEnConsultorio(columnas)
  return (
    <div
      className={cn(
        'resalte-tv relative grid h-full min-h-0 items-center overflow-hidden rounded-[0.8rem] border transition-[background-color,box-shadow] duration-700 ease-[var(--curva)]',
        // Filas planas con borde fino: la tabla es la unica superficie con sombra.
        destacada ? 'border-transparent' : 'border-slate-200',
        resaltada && 'llamado-tv ring-[0.3rem] ring-inset ring-amber-300',
      )}
      style={{ ...estiloDeReja(plan), backgroundColor: destacada ? AZUL_FILA_ACTUAL : '#FFFFFF' }}
    >
      {/* Arriba a la izquierda, sobre el borde del avatar: a la derecha tapaba el numero del consultorio. */}
      {nueva ? <EtiquetaNuevo tamano={plan.letra * 0.42} className="left-[0.4rem] top-[0.2rem]" /> : null}
      {columnas.map((columna, i) => (
        <Celda
          key={columna.campo}
          campo={columna.campo}
          texto={textoDeCelda(columna.campo, casilla, abreviaturas, columna)}
          // El icono y el color salen de la especialidad ENTERA, no de su abreviatura.
          especialidad={`${casilla.servicioNombre} ${leerLugarYNumero(casilla.moduloNombre).lugar}`}
          tamano={plan.fuentes[i]}
          ancho={plan.anchosDeDato[i]}
          destacada={destacada}
          conIcono={conIcono}
        />
      ))}
    </div>
  )
}

type CeldaProps = {
  campo: CampoCartelera
  texto: string
  especialidad: string
  tamano: number
  ancho: number
  destacada: boolean
  /** El icono del servicio va junto al N.º del consultorio (sin la columna del servicio). */
  conIcono: boolean
}

/** El texto de una celda, pintado segun su campo. */
function Celda({ campo, texto, especialidad, tamano, ancho, destacada, conIcono }: CeldaProps) {
  const enLineas = (clase: string, color: string, comoNombre = false): ReactNode => (
    <p className={cn('line-clamp-2 min-w-0 break-words tracking-[-0.005em]', comoNombre && 'capitalize', clase)} style={{ lineHeight: ALTO_LINEA_EM, color }}>
      {/* Los nombres en mayusculas y minusculas (spec del TV): de lejos se leen
          mejor que todo en mayusculas. Solo se pinta asi; el dato no cambia. */}
      {comoNombre ? texto.toLocaleLowerCase('es') : texto}
    </p>
  )
  switch (CAMPOS[campo].forma) {
    case 'nombre':
      // El paciente, en negrita: es lo que se busca. El medico, un punto menos.
      return (
        <div className="flex min-w-0 items-center" style={{ fontSize: tamano, gap: `${HUECO_EM}em` }}>
          <Circulo destacada={destacada} fondo="#E6EFFC" color={AZUL_MEDIO}>
            {campo === 'paciente' ? <User size="1.05em" weight="fill" /> : <Stethoscope size="1.05em" weight="bold" />}
          </Circulo>
          {enLineas(campo === 'paciente' ? 'font-bold' : 'font-semibold', destacada ? '#FFFFFF' : campo === 'paciente' ? AZUL_PROFUNDO : '#334155', true)}
        </div>
      )
    case 'texto':
      return (
        <div
          className="flex min-w-0 items-center rounded-full"
          style={{ fontSize: tamano, gap: `${HUECO_EM}em`, paddingRight: `${PASTILLA_EM}em`, backgroundColor: destacada ? 'rgba(255,255,255,.14)' : '#F3F6FB' }}
        >
          <CirculoDeServicio especialidad={especialidad} destacada={destacada} />
          {enLineas('font-semibold', destacada ? '#FFFFFF' : '#1E3A5F')}
        </div>
      )
    case 'cajita': {
      const cajita = <Cajita texto={texto} tamano={tamano} ancho={ancho} destacada={destacada} oscura={campo === 'consultorio'} />
      if (campo !== 'consultorio' || !conIcono) return cajita
      // El circulo a la izquierda y la cajita con su ancho de siempre: el plan ya le hizo sitio a los dos.
      return (
        <div className="flex min-w-0 items-center justify-self-center" style={{ fontSize: tamano, gap: `${HUECO_EM}em` }}>
          <CirculoDeServicio especialidad={especialidad} destacada={destacada} />
          {cajita}
        </div>
      )
    }
    case 'cifra':
      return (
        <span
          data-cifras
          className="min-w-0 justify-self-center whitespace-nowrap font-semibold tabular-nums tracking-[-0.01em]"
          style={{ fontSize: tamano, lineHeight: ALTO_LINEA_EM, color: destacada ? '#FFFFFF' : '#334155' }}
        >
          {texto}
        </span>
      )
  }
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
function Cajita({ texto, tamano, ancho, destacada, oscura }: { texto: string; tamano: number; ancho: number; destacada: boolean; oscura: boolean }) {
  // La del consultorio, SIEMPRE azul con el numero en blanco: en la fila recien
  // llamada se le suma un borde blanco para que se despegue del fondo azul,
  // en vez de volverse blanca (que se leia como un hueco vacio).
  const estilo: CSSProperties = oscura
    ? {
        backgroundColor: FONDO_AZUL,
        color: '#FFFFFF',
        // Plana; en la fila en curso, su borde blanco para despegarse del azul.
        boxShadow: destacada ? '0 0 0 0.09em #FFFFFF' : undefined,
      }
    : destacada
      ? { backgroundColor: AZUL_PROFUNDO, color: '#FFFFFF' }
      : { backgroundColor: AZUL_CLARO, color: AZUL_PROFUNDO }
  return (
    <span
      data-cifras
      className="grid justify-self-center place-items-center whitespace-nowrap rounded-[0.28em] font-bold tabular-nums tracking-[-0.02em]"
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
