'use client'

/**
 * UN turno del televisor, de cerca (SPEC-59): en la pantalla completa los datos
 * agregados salen tan pequeños que no se leen. Mismos textos y azules que
 * `FilaCartelera`; aqui cada dato va suelto, para verlo entrar, moverse y
 * resaltarse. Las medidas van en `cqw`: se agranda con su caja.
 */
import { AZUL_PROFUNDO, BORDE_FILA_LLAMADA, FONDO_DE_LA_SALA, FONDO_FILA_LLAMADA } from '@/app/pantalla/colores-cartelera'
import { DibujoDelLugar } from '@/app/pantalla/DibujoDelLugar'
import { FRANJA, detallesDeLaTarjeta, textosDeLaTarjeta } from '@/app/pantalla/FilaCartelera'
import type { Abreviatura, CampoCartelera, ColumnaCartelera } from '@/lib/turnos/columnas-cartelera'
import type { CasillaPantalla } from '@/lib/turnos/types'
import { cn } from '@/lib/ui'
import { useMovimiento } from './useMovimiento'

interface TurnoDeCercaProps {
  casilla: CasillaPantalla
  /** Solo las activas, en su orden. */
  columnas: readonly ColumnaCartelera[]
  abreviaturas: readonly Abreviatura[]
  realce: CampoCartelera | null
}

const RESALTADO = 'bg-amber-200 shadow-[0_0_0_0.18em_#fde68a]'

export function TurnoDeCerca({ casilla, columnas, abreviaturas, realce }: TurnoDeCercaProps) {
  const { lugar, nombre, icono } = textosDeLaTarjeta(casilla, columnas, abreviaturas)
  const detalles = detallesDeLaTarjeta(casilla, columnas, abreviaturas)
  const caja = useMovimiento<HTMLDivElement>(detalles.map((detalle) => detalle.campo).join())
  const zona = 'rounded-[0.2em] transition-[background-color,box-shadow] duration-300'
  return (
    <div className="flex h-full w-full p-[4%]" style={{ backgroundColor: FONDO_DE_LA_SALA }}>
      <div className="flex min-h-0 w-full flex-col overflow-hidden rounded-[3cqw] border-2" style={{ backgroundColor: FONDO_FILA_LLAMADA, borderColor: BORDE_FILA_LLAMADA }}>
        <div className="flex shrink-0 items-center justify-center gap-[1.4cqw] px-[3%] py-[2.6cqw] text-white" style={{ background: FRANJA }}>
          {icono ? <DibujoDelLugar icono={icono} tamano="7cqw" /> : null}
          <span className={cn('px-[0.3em] text-center text-[5.4cqw] font-bold leading-[1.15]', zona, realce === 'consultorio' && cn(RESALTADO, 'text-slate-950'))}>{lugar}</span>
        </div>
        <div ref={caja} className="relative flex min-h-0 flex-1 flex-col items-center justify-center gap-[2cqw] px-[3%] text-center">
          <span className={cn('px-[0.2em] text-[7.4cqw] font-extrabold uppercase leading-[1.08] tracking-[-0.015em]', zona, realce === 'paciente' && RESALTADO)} style={{ color: AZUL_PROFUNDO }}>
            {nombre}
          </span>
          {detalles.length ? (
            <span className="flex flex-wrap items-center justify-center gap-x-[1.6cqw] gap-y-[1cqw] text-[4.4cqw] font-semibold leading-[1.2] text-[#2B4366]">
              {detalles.map(({ campo, texto }, i) => (
                <span key={campo} data-mueve={campo} className="inline-flex items-center gap-[1.6cqw]">
                  {i > 0 ? <span aria-hidden>·</span> : null}
                  <span className={cn('px-[0.2em]', zona, realce === campo && RESALTADO)}>{texto}</span>
                </span>
              ))}
            </span>
          ) : (
            <span className="rounded-[1.6cqw] border border-dashed border-[#7FA6D6] px-[3cqw] py-[1.4cqw] text-[3.4cqw] font-medium text-[#3F5F8C]">Aquí aparecen los datos que agregues</span>
          )}
        </div>
      </div>
    </div>
  )
}
