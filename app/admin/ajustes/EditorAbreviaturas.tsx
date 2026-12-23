'use client'

/**
 * Las abreviaturas de la cartelera ("Medicina interna" -> "M. INT."), SPEC-59:
 * una fila por cada nombre de lo que HOY se muestra —programas, especialidades o
 * los dos— y solo se escribe la abreviatura; la vista previa va mostrando la de
 * la fila en que se esta. En blanco, sale el nombre completo. "Sugerir" llena
 * las que faltan (`sugerir-abreviatura.ts`) para revisarlas antes de guardar.
 * Edita una copia; la guarda `ParteCartelera`.
 */
import { useState } from 'react'
import Link from 'next/link'
import { MagicWand } from '@phosphor-icons/react'
import { Button } from '@/components/ui/Button'
import { Skeleton } from '@/components/ui/Loader'
import { Entrada } from '@/components/admin/Campos'
import { conAbreviatura, filasDeAbreviaturas } from '@/lib/cartelera/abreviaturas-por-nombre'
import type { DatoQueSeAbrevia } from '@/lib/cartelera/datos-de-la-tarjeta'
import { MAXIMO_ABREVIATURA, MAXIMO_ABREVIATURAS, normalizarTexto, type Abreviatura } from '@/lib/turnos/columnas-cartelera'
import { conSugeridas } from '@/lib/turnos/sugerir-abreviatura'
import { BloqueDeApartado, ListaConDesplazamiento, NotaDeApartado } from './PanelPorApartados'
import { nombresPorAbreviar, type NombresDelNegocio } from './useNombresDelNegocio'

/** Desde aqui sale el buscador. */
const MUCHAS = 8

const DE_QUE_ES: Record<DatoQueSeAbrevia, string> = { especialidadMedico: 'Especialidad', programa: 'Programa' }

/** "las especialidades", "los programas" o los dos. */
function losNombres(datos: readonly DatoQueSeAbrevia[]): string {
  if (datos.length > 1) return 'los programas y las especialidades'
  return datos[0] === 'programa' ? 'los programas' : 'las especialidades'
}

interface EditorAbreviaturasProps {
  nombres: NombresDelNegocio | null
  /** Lo que hoy se muestra y se puede abreviar; al menos uno. */
  datos: readonly DatoQueSeAbrevia[]
  abreviaturas: Abreviatura[]
  onChange: (abreviaturas: Abreviatura[]) => void
  /** La fila en que se esta: la vista previa muestra ese nombre. */
  alEditar: (fila: { dato: DatoQueSeAbrevia; nombre: string }) => void
}

export default function EditorAbreviaturas({ nombres, datos, abreviaturas, onChange, alEditar }: EditorAbreviaturasProps) {
  const [busqueda, setBusqueda] = useState('')
  if (!nombres) return <Skeleton className="h-64 w-full" />

  const filas = filasDeAbreviaturas(nombresPorAbreviar(nombres, datos), abreviaturas)
  const conSugerencias = conSugeridas(abreviaturas, filas.map((fila) => fila.nombre), MAXIMO_ABREVIATURAS)
  const faltan = conSugerencias.length - abreviaturas.length
  const buscado = normalizarTexto(busqueda)
  const visibles = buscado ? filas.filter((fila) => normalizarTexto(fila.nombre).includes(buscado)) : filas
  const comoSeLlaman = losNombres(datos)

  return (
    <BloqueDeApartado
      titulo={`¿Cómo se abrevian ${comoSeLlaman}?`}
      detalle="Si dejas el campo vacío, se muestra el nombre completo."
      accion={
        faltan > 0 ? (
          <Button type="button" variant="secondary" size="sm" onClick={() => onChange(conSugerencias)} title="Completa solo los campos vacíos">
            <MagicWand size={16} weight="bold" />
            Sugerir {faltan === 1 ? 'la que falta' : `las ${faltan} que faltan`}
          </Button>
        ) : null
      }
    >
      <div className="space-y-4">
        {nombres.fallo ? <NotaDeApartado>No se pudieron cargar todos los nombres. Vuelve a abrir Ajustes para intentarlo.</NotaDeApartado> : null}

        {filas.length > MUCHAS ? <Entrada type="search" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar por nombre" aria-label="Buscar por nombre" /> : null}

        {filas.length === 0 && !nombres.fallo ? (
          <p className="text-sm leading-6 text-tinta-suave">
            Aún no se han creado {comoSeLlaman}. Se crean en{' '}
            <Link href="/admin/servicios" className="font-medium text-brand-700 underline-offset-2 hover:underline">
              Servicios
            </Link>
            .
          </p>
        ) : null}
        {filas.length > 0 && visibles.length === 0 ? <p className="text-sm text-tinta-suave">No hay resultados.</p> : null}

        {visibles.length ? (
          <ListaConDesplazamiento>
            {visibles.map((fila) => (
              <li key={fila.nombre} onMouseEnter={() => alEditar({ dato: fila.datos[0], nombre: fila.nombre })} className="flex items-center gap-4 py-2 transition-colors hover:bg-slate-50">
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium text-tinta">{fila.nombre}</span>
                  {datos.length > 1 ? <span className="block text-xs leading-4 text-tinta-suave">{fila.datos.map((dato) => DE_QUE_ES[dato]).join(' y ')}</span> : null}
                </span>
                <span className="w-40 shrink-0">
                  <Entrada
                    value={fila.abreviatura}
                    maxLength={MAXIMO_ABREVIATURA}
                    placeholder={fila.sinLaSuya === fila.nombre ? 'Nombre completo' : fila.sinLaSuya}
                    aria-label={`Abreviatura de ${fila.nombre}`}
                    onFocus={() => alEditar({ dato: fila.datos[0], nombre: fila.nombre })}
                    onChange={(e) => onChange(conAbreviatura(abreviaturas, fila.nombre, e.target.value))}
                  />
                </span>
              </li>
            ))}
          </ListaConDesplazamiento>
        ) : null}
      </div>
    </BloqueDeApartado>
  )
}
