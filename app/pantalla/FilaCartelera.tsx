'use client'

/**
 * Una fila de la CARTELERA, con las columnas que eligio el administrador (ver
 * `lib/turnos/columnas-cartelera.ts`).
 *
 * TERCERA IMAGEN DEL DUEÑO (18-dic-2026): cada turno es una TARJETA. Arriba,
 * una franja azul con el consultorio («Consultorio 1»); debajo, en blanco, el
 * nombre del paciente en grande y centrado y, si hay más columnas (médico,
 * especialidad…), una línea con ellas. Una ventanilla de admisiones lleva
 * «Admisiones» en la franja y la ventanilla debajo del nombre. Lo de abajo
 * (SPEC-24) era el diseño anterior, en columnas; se cambió por este.
 *
 * Diseño de SPEC-24: cada fila es una tarjeta blanca con sombra; el paciente
 * con su icono de persona y el nombre en mayusculas, una linea entre columnas
 * y la cajita del consultorio en azul vivo. La fila recien llamada va en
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
import { iconoDelServicioEnConsultorio, textoDeCelda, type Abreviatura, type CampoCartelera, type ColumnaCartelera } from '@/lib/turnos/columnas-cartelera'
import type { PlanDeCartelera } from '@/lib/turnos/distribucion-pantalla'
import { leerLugarYNumero } from '@/lib/turnos/nombre-consultorio'
import type { CasillaPantalla } from '@/lib/turnos/types'
import { cn } from '@/lib/ui'
import { EtiquetaNuevo } from './EtiquetaNuevo'
import { AZUL_PROFUNDO, BORDE_FILA_LLAMADA, FONDO_FILA_LLAMADA } from './colores-cartelera'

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

type FilaProps = {
  casilla: CasillaPantalla
  columnas: ColumnaCartelera[]
  abreviaturas: Abreviatura[]
  plan: PlanDeCartelera
  /** El ancho de la tarjeta, en pixeles (para que el nombre quepa). */
  ancho: number
  /** El turno en curso: la tarjeta en azul claro. */
  destacada: boolean
  /** Recien llamado: se resalta unos segundos. */
  resaltada: boolean
  /** Llamado en el ultimo minuto: lleva la etiqueta "NUEVO". */
  nueva: boolean
}

/** La franja de arriba: del azul vivo al profundo, como en la imagen. */
const FRANJA = 'linear-gradient(90deg, #1668D9 0%, #0F4FAE 55%, #0B3B8C 100%)'
const FRANJA_LLAMADA = 'linear-gradient(90deg, #0F4FAE 0%, #0B3B7A 100%)'

/**
 * La franja: «Consultorio 1». El número sale de la columna del consultorio (o
 * del nombre partido, `leerLugarYNumero`); un consultorio sin número
 * («ECOGRAFIA») va con su nombre. Una ventanilla de admisiones: «Admisiones».
 */
function textoDeLaFranja(casilla: CasillaPantalla, columnas: readonly ColumnaCartelera[], abreviaturas: readonly Abreviatura[]): string {
  if (casilla.esAdmision) return casilla.servicioNombre
  const { lugar, numero } = leerLugarYNumero(casilla.moduloNombre)
  const columna = columnas.find((c) => c.campo === 'consultorio')
  const valor = (columna ? textoDeCelda('consultorio', casilla, [...abreviaturas], columna) : numero ?? '').trim()
  if (/^\d+$/.test(valor)) return `${lugar.trim() || 'Consultorio'} ${valor}`
  return valor || lugar.trim() || casilla.moduloNombre
}

/** Un turno viejo que quedo sin nombre: se dice que hay alguien, nunca un codigo. */
const SIN_NOMBRE = 'Paciente en atención'

/**
 * El nombre grande es SIEMPRE el del paciente, aunque su columna este apagada
 * (SPEC-48): es lo unico que dice a quien llaman. Las demas columnas, debajo.
 */
function textosDelCuerpo(casilla: CasillaPantalla, columnas: readonly ColumnaCartelera[], abreviaturas: readonly Abreviatura[]): { nombre: string; detalle: string } {
  const nombre = casilla.nombrePaciente?.trim() || SIN_NOMBRE
  if (casilla.esAdmision) return { nombre, detalle: casilla.moduloNombre }
  const detalle = columnas
    .filter((c) => c.campo !== 'consultorio' && c.campo !== 'paciente')
    .map((c) => textoDeCelda(c.campo, casilla, [...abreviaturas], c).trim())
    .filter(Boolean)
    .join(' · ')
  return { nombre, detalle }
}

/**
 * La destacada y las demas son EL MISMO componente con distinto tono: si
 * estuvieran escritas aparte, bastaria tocar una para que se viera torcida
 * desde la sala.
 */
export function FilaCartelera({ casilla, columnas, abreviaturas, plan, ancho, destacada, resaltada, nueva }: FilaProps) {
  const alto = plan.altoFila
  const franja = Math.round(alto * 0.33)
  const cuerpo = alto - franja
  const { nombre, detalle } = textosDelCuerpo(casilla, columnas, abreviaturas)
  // El nombre en una linea: tan grande como deje el alto y, si es largo, lo que deje el ancho (~0,62 em por letra).
  const porAncho = (ancho * 0.9) / Math.max(8, nombre.length * 0.66)
  const letraNombre = Math.max(12, Math.min(cuerpo * (detalle ? 0.46 : 0.56), porAncho))
  const letraDetalle = Math.max(10, Math.min(cuerpo * 0.2, ((ancho * 0.9) / Math.max(10, detalle.length * 0.58))))
  const radio = Math.max(8, Math.round(alto * 0.13))
  return (
    <div
      className={cn('resalte-tv relative flex h-full min-h-0 flex-col overflow-hidden border-2 transition-[background-color,border-color] duration-700 ease-[var(--curva)]', resaltada && 'llamado-tv')}
      style={{
        borderRadius: radio,
        backgroundColor: destacada ? FONDO_FILA_LLAMADA : '#FFFFFF',
        borderColor: destacada ? BORDE_FILA_LLAMADA : '#E6EEF9',
        boxShadow: '0 2px 6px rgba(11,59,122,.06), 0 10px 24px rgba(11,59,122,.10)',
      }}
    >
      <div
        className="grid shrink-0 place-items-center text-white"
        style={{ height: franja, paddingInline: '4%', background: destacada ? FRANJA_LLAMADA : FRANJA }}
      >
        <p className="max-w-full truncate font-bold leading-none" style={{ fontSize: Math.round(franja * 0.56), letterSpacing: '-0.01em' }}>
          {textoDeLaFranja(casilla, columnas, abreviaturas)}
        </p>
      </div>
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center text-center" style={{ paddingInline: '4%' }}>
        <p className="max-w-full truncate whitespace-nowrap font-extrabold uppercase" style={{ fontSize: Math.round(letraNombre), lineHeight: 1.1, letterSpacing: '-0.015em', color: AZUL_PROFUNDO }}>
          {nombre}
        </p>
        {detalle ? (
          <p className="max-w-full truncate whitespace-nowrap font-semibold leading-tight" style={{ fontSize: Math.round(letraDetalle), marginTop: '0.15em', color: '#2B4366' }}>
            {detalle}
          </p>
        ) : null}
      </div>
      {nueva ? <EtiquetaNuevo tamano={plan.letra * 0.42} className="left-[0.5rem] top-[0.3rem]" /> : null}
    </div>
  )
}
