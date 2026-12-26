'use client'

/**
 * Ajustes → Sala de espera → Cartelera (SPEC-59): Fondo y Logo, uno a la vez, con
 * el televisor al lado. Cada turno muestra el lugar y el nombre, y nada mas: que
 * datos se ven ya no se elige (T-59.9). El fondo va con la barra de guardado, que
 * sale solo con cambios; el logo se guarda al subirlo (`EditorLogo`).
 */
import { useState } from 'react'
import { ImageSquare, SealCheck, WarningCircle } from '@phosphor-icons/react'
import EmptyState from '@/components/ui/EmptyState'
import { Skeleton } from '@/components/ui/Loader'
import { toast } from '@/components/ui/toast'
import { useLogoDelNegocio } from '@/components/brand/useLogoDelNegocio'
import { mensajeDeError } from '@/lib/api/cliente'
import type { AjustesDeCartelera } from '@/lib/cartelera/backend'
import EditorLogo from './EditorLogo'
import PanelFondoDeLaCartelera, { problemaDelFondo, resumenDelFondo } from './PanelFondoDeLaCartelera'
import { PanelPorApartados, type Apartado } from './PanelPorApartados'
import VistaPreviaDeLaCartelera from './VistaPreviaDeLaCartelera'
import { BarraDeGuardado } from './piezas'
import type { ResultadoDeGuardarCartelera } from './useCarteleraDelNegocio'

type ApartadoDeCartelera = 'fondo' | 'logo'

interface ParteCarteleraProps {
  cartelera: AjustesDeCartelera | null
  error: string | null
  guardar: (cambios: Partial<Omit<AjustesDeCartelera, 'version'>>) => Promise<ResultadoDeGuardarCartelera>
  alCerrarGuia: (() => void) | null
}

export default function ParteCartelera({ cartelera, error, guardar, alCerrarGuia }: ParteCarteleraProps) {
  const [apartado, setApartado] = useState<ApartadoDeCartelera>('fondo')
  /** El fondo que se edita; `null` = igual al guardado. */
  const [borrador, setBorrador] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false)
  const logo = useLogoDelNegocio()

  if (!cartelera) {
    return error ? <EmptyState icon={WarningCircle} title="No se pudo cargar la cartelera" description={error} /> : <Skeleton className="h-96 w-full rounded-2xl" />
  }

  const fondo = borrador ?? cartelera.fondo
  const hayCambios = fondo !== cartelera.fondo
  const problema = problemaDelFondo(fondo)

  async function alGuardar() {
    if (borrador === null) return
    setGuardando(true)
    try {
      const resultado = await guardar({ fondo: borrador })
      if (resultado === 'conflicto') return
      setBorrador(null)
      toast.success('Cartelera guardada', 'Los televisores se actualizan en unos segundos.')
    } catch (fallo) {
      toast.error('No se pudo guardar', mensajeDeError(fallo))
    } finally {
      setGuardando(false)
    }
  }

  const apartados: Apartado<ApartadoDeCartelera>[] = [
    {
      id: 'fondo',
      etiqueta: 'Fondo',
      icono: ImageSquare,
      resumen: resumenDelFondo(fondo),
      guia: 'elige si los turnos van acompañados de una imagen. Los televisores con fotos o videos propios muestran los suyos.',
      marca: hayCambios ? (problema ? 'problema' : 'cambiado') : null,
    },
    {
      id: 'logo',
      etiqueta: 'Logo',
      icono: SealCheck,
      resumen: logo ? 'De tu institución' : 'Predeterminado',
      guia: 'sube el logo de tu institución. Aparece en los televisores, el menú, el ingreso y los reportes.',
    },
  ]

  return (
    <>
      <PanelPorApartados
        idBase="cartelera"
        etiqueta="Opciones de la cartelera"
        activo={apartado}
        alCambiar={setApartado}
        alCerrarGuia={alCerrarGuia}
        apartados={apartados}
        resultado={<VistaPreviaDeLaCartelera cartelera={{ ...cartelera, fondo }} />}
      >
        {apartado === 'fondo' ? <PanelFondoDeLaCartelera fondo={fondo} alCambiar={setBorrador} /> : <EditorLogo />}
      </PanelPorApartados>
      <BarraDeGuardado visible={hayCambios} guardando={guardando} bloqueo={problema} alDescartar={() => setBorrador(null)} alGuardar={() => void alGuardar()} />
    </>
  )
}
