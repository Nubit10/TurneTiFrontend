'use client'

/**
 * Una TARJETA de la CARTELERA: un turno.
 *
 * Tercera imagen del dueño (18-dic-2026): arriba, una franja azul con el
 * consultorio («Consultorio 1»); debajo, en blanco, el nombre del paciente en
 * grande y centrado. La recien llamada va en azul claro con la franja oscura.
 *
 * COMPACTA (22-dic-2026, T-24.10): las demas columnas que eligio el
 * administrador (especialidad, medico...) van en la franja junto al lugar y
 * solo bajan al cuerpo si no caben; una ventanilla dice «Admisiones ·
 * Ventanilla 1». Delante del consultorio va su dibujo (SPEC-65): un diente en
 * odontologia, un fonendoscopio en las demas consultas. Asi el blanco queda entero para el nombre, que se parte en dos
 * lineas antes que achicarse.
 *
 * Las medidas salen del plan (`planDeTarjetas`), en pixeles: aqui solo se pinta.
 */
import { textoDeCelda, type Abreviatura, type CampoCartelera, type ColumnaCartelera } from '@/lib/turnos/columnas-cartelera'
import { ALTO_DE_RENGLON, DIBUJO_EM, letraDeFranja, repartirNombre, SEPARADOR, type PlanDeTarjetas, type TextosDeTarjeta } from '@/lib/turnos/distribucion-tarjetas'
import { iconoDelLugar } from '@/lib/turnos/icono-del-lugar'
import { leerLugarYNumero } from '@/lib/turnos/nombre-consultorio'
import type { CasillaPantalla } from '@/lib/turnos/types'
import { cn } from '@/lib/ui'
import { DibujoDelLugar } from './DibujoDelLugar'
import { EtiquetaNuevo } from './EtiquetaNuevo'
import { AZUL_PROFUNDO, BORDE_FILA_LLAMADA, FONDO_FILA_LLAMADA } from './colores-cartelera'

type FilaProps = {
  textos: TextosDeTarjeta
  plan: PlanDeTarjetas
  /** El turno en curso: la tarjeta en azul claro. */
  destacada: boolean
  /** Recien llamado: se resalta unos segundos. */
  resaltada: boolean
  /** Llamado en el ultimo minuto: lleva la etiqueta "NUEVO". */
  nueva: boolean
}

/** La franja de arriba: del azul vivo al profundo, como en la imagen. */
export const FRANJA = 'linear-gradient(90deg, #1668D9 0%, #0F4FAE 55%, #0B3B8C 100%)'
const FRANJA_LLAMADA = 'linear-gradient(90deg, #0F4FAE 0%, #0B3B7A 100%)'

/**
 * El lugar: «Consultorio 1». El número sale de la columna del consultorio (o
 * del nombre partido, `leerLugarYNumero`); un consultorio sin número
 * («ECOGRAFIA») va con su nombre. Una ventanilla: «Admisiones · Ventanilla 1».
 */
function lugarDe(casilla: CasillaPantalla, columnas: readonly ColumnaCartelera[], abreviaturas: readonly Abreviatura[]): string {
  if (casilla.esAdmision) return [casilla.servicioNombre, casilla.moduloNombre].filter(Boolean).join(SEPARADOR)
  const { lugar, numero } = leerLugarYNumero(casilla.moduloNombre)
  const columna = columnas.find((c) => c.campo === 'consultorio')
  const valor = (columna ? textoDeCelda('consultorio', casilla, [...abreviaturas], columna) : numero ?? '').trim()
  if (/^\d+$/.test(valor)) return `${lugar.trim() || 'Consultorio'} ${valor}`
  return valor || lugar.trim() || casilla.moduloNombre
}

/** Un turno viejo que quedo sin nombre: se dice que hay alguien, nunca un codigo. */
const SIN_NOMBRE = 'Paciente en atención'

/** Los demas datos de la tarjeta, en el orden elegido y sin los que vienen vacios. */
export function detallesDeLaTarjeta(casilla: CasillaPantalla, columnas: readonly ColumnaCartelera[], abreviaturas: readonly Abreviatura[]): { campo: CampoCartelera; texto: string }[] {
  if (casilla.esAdmision) return []
  return columnas
    .filter((c) => c.campo !== 'consultorio' && c.campo !== 'paciente')
    .map((c) => ({ campo: c.campo, texto: textoDeCelda(c.campo, casilla, [...abreviaturas], c).trim() }))
    .filter((detalle) => detalle.texto)
}

/**
 * Lo que dice la tarjeta. El nombre grande es SIEMPRE el del paciente, aunque su
 * columna este apagada (SPEC-48): es lo unico que dice a quien llaman.
 */
export function textosDeLaTarjeta(casilla: CasillaPantalla, columnas: readonly ColumnaCartelera[], abreviaturas: readonly Abreviatura[]): TextosDeTarjeta {
  const detalle = detallesDeLaTarjeta(casilla, columnas, abreviaturas)
    .map(({ texto }) => texto)
    .join(SEPARADOR)
  return { nombre: casilla.nombrePaciente?.trim() || SIN_NOMBRE, lugar: lugarDe(casilla, columnas, abreviaturas), detalle, icono: iconoDelLugar(casilla) }
}

/**
 * La destacada y las demas son EL MISMO componente con distinto tono: si
 * estuvieran escritas aparte, bastaria tocar una para que se viera torcida
 * desde la sala.
 */
export function FilaCartelera({ textos, plan, destacada, resaltada, nueva }: FilaProps) {
  const nombre = repartirNombre(textos.nombre, plan)
  const letraLugar = letraDeFranja(textos, plan, nueva)
  return (
    <div
      className={cn('resalte-tv relative flex h-full min-h-0 flex-col overflow-hidden border-2 transition-[background-color,border-color] duration-700 ease-[var(--curva)]', resaltada && 'llamado-tv')}
      style={{
        // Medido contra la franja: igual de redonda con 1 turno que con 12.
        borderRadius: Math.round(Math.max(8, plan.altoFranja * 0.34)),
        backgroundColor: destacada ? FONDO_FILA_LLAMADA : '#FFFFFF',
        borderColor: destacada ? BORDE_FILA_LLAMADA : '#D9E5F5',
        boxShadow: '0 1px 3px rgba(11,59,122,.08), 0 4px 12px rgba(11,59,122,.08)',
      }}
    >
      <div
        className="flex shrink-0 items-center justify-center text-white"
        style={{ height: plan.altoFranja, gap: letraLugar * 0.4, paddingInline: '3%', background: destacada ? FRANJA_LLAMADA : FRANJA }}
      >
        {nueva ? <EtiquetaNuevo tamano={letraLugar * 0.55} className="shrink-0" /> : null}
        {textos.icono ? <DibujoDelLugar icono={textos.icono} tamano={letraLugar * DIBUJO_EM} /> : null}
        <p className="min-w-0 truncate font-bold" style={{ fontSize: letraLugar, lineHeight: 1.2, letterSpacing: '-0.01em' }}>
          {textos.lugar}
          {plan.detalleEnFranja && textos.detalle ? <span style={{ fontWeight: 500, color: '#D6E6FB' }}>{SEPARADOR + textos.detalle}</span> : null}
        </p>
      </div>
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center text-center" style={{ paddingInline: '3%' }}>
        <p className="max-w-full font-extrabold uppercase" style={{ fontSize: nombre.letra, lineHeight: ALTO_DE_RENGLON, letterSpacing: '-0.015em', color: AZUL_PROFUNDO }}>
          {nombre.lineas.map((linea, i) => (
            <span key={i} className="block truncate">
              {/* El espacio: que un lector de pantalla no pegue las dos lineas. */}
              {i > 0 ? ' ' : ''}
              {linea}
            </span>
          ))}
        </p>
        {!plan.detalleEnFranja && textos.detalle ? (
          <p className="max-w-full truncate font-semibold" style={{ fontSize: plan.letraDetalle, lineHeight: 1.2, color: '#2B4366' }}>
            {textos.detalle}
          </p>
        ) : null}
      </div>
    </div>
  )
}
