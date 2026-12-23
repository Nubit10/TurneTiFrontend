'use client'

/**
 * Ajustes → Sala de espera → Cartelera (SPEC-59): Datos del turno, Abreviaturas,
 * Fondo y Logo, uno a la vez, con el televisor al lado. Lo que se señala, se
 * agrega o se escribe se ve en la vista previa. Datos, abreviaturas y fondo los
 * guarda junto el Backend (`PUT /api/settings/board`): van con UNA barra de
 * guardado que sale solo con cambios. El logo se guarda al subirlo (`EditorLogo`).
 */
import { useState } from 'react'
import { ImageSquare, ListBullets, SealCheck, TextAa, WarningCircle } from '@phosphor-icons/react'
import EmptyState from '@/components/ui/EmptyState'
import { Skeleton } from '@/components/ui/Loader'
import { toast } from '@/components/ui/toast'
import { useLogoDelNegocio } from '@/components/brand/useLogoDelNegocio'
import { mensajeDeError } from '@/lib/api/cliente'
import { filasDeAbreviaturas } from '@/lib/cartelera/abreviaturas-por-nombre'
import type { AjustesDeCartelera } from '@/lib/cartelera/backend'
import {
  DATOS_DE_LA_TARJETA,
  MAXIMO_DE_DATOS,
  NOMBRE_DEL_DATO,
  conDatos,
  datosElegidos,
  datosPorAbreviar,
  problemaDeLosDatos,
  resumenDeLosDatos,
  type DatoQueSeAbrevia,
} from '@/lib/cartelera/datos-de-la-tarjeta'
import { problemaDeAbreviaturas, type CampoCartelera } from '@/lib/turnos/columnas-cartelera'
import EditorAbreviaturas from './EditorAbreviaturas'
import EditorLogo from './EditorLogo'
import { ListaOrdenable } from './ListaOrdenable'
import PanelFondoDeLaCartelera, { problemaDelFondo, resumenDelFondo } from './PanelFondoDeLaCartelera'
import { BloqueDeApartado, NotaDeApartado, PanelPorApartados, type Apartado } from './PanelPorApartados'
import VistaPreviaDeLaCartelera, { type VistaDelTelevisor } from './VistaPreviaDeLaCartelera'
import { BarraDeGuardado } from './piezas'
import type { ResultadoDeGuardarCartelera } from './useCarteleraDelNegocio'
import { nombresPorAbreviar, useNombresDelNegocio } from './useNombresDelNegocio'
import { useRealce } from './useRealce'

type Diseno = Pick<AjustesDeCartelera, 'columnas' | 'abreviaturas' | 'fondo'>
type ApartadoDeCartelera = 'datos' | 'abreviaturas' | 'fondo' | 'logo'

const SIEMPRE = [
  { id: 'consultorio', nombre: 'Consultorio o ventanilla', detalle: 'Lugar al que debe ir' },
  { id: 'paciente', nombre: 'Nombre del paciente', detalle: 'Persona a la que se llama' },
] as const
const OPCIONES_DE_DATOS = DATOS_DE_LA_TARJETA.map((id) => ({ id, ...NOMBRE_DEL_DATO[id] }))

/** Con cual vista previa abre cada apartado: los datos se leen de cerca. */
const VISTA_DE_ENTRADA: Record<ApartadoDeCartelera, VistaDelTelevisor> = { datos: 'turno', abreviaturas: 'turno', fondo: 'pantalla', logo: 'pantalla' }

const iguales = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

interface ParteCarteleraProps {
  cartelera: AjustesDeCartelera | null
  error: string | null
  guardar: (cambios: Partial<Omit<AjustesDeCartelera, 'version'>>) => Promise<ResultadoDeGuardarCartelera>
  alCerrarGuia: (() => void) | null
}

export default function ParteCartelera({ cartelera, error, guardar, alCerrarGuia }: ParteCarteleraProps) {
  const [elegido, setElegido] = useState<ApartadoDeCartelera>('datos')
  const [vista, setVista] = useState<VistaDelTelevisor>('turno')
  /** La copia que se edita; `null` = igual a lo guardado. */
  const [borrador, setBorrador] = useState<Diseno | null>(null)
  const [guardando, setGuardando] = useState(false)
  const [enEdicion, setEnEdicion] = useState<{ dato: DatoQueSeAbrevia; nombre: string } | null>(null)
  const { realce, senalar, senalarUnMomento } = useRealce<CampoCartelera>()
  const nombres = useNombresDelNegocio()
  const logo = useLogoDelNegocio()

  if (!cartelera) {
    return error ? <EmptyState icon={WarningCircle} title="No se pudo cargar la cartelera" description={error} /> : <Skeleton className="h-96 w-full rounded-2xl" />
  }

  const guardado: Diseno = { columnas: cartelera.columnas, abreviaturas: cartelera.abreviaturas, fondo: cartelera.fondo }
  const diseno = borrador ?? guardado
  const cambiar = (cambios: Partial<Diseno>) => setBorrador({ ...diseno, ...cambios })
  const datos = datosElegidos(diseno.columnas)
  // Sin programa ni especialidad a la vista no hay nada que abreviar: el apartado no sale.
  const porAbreviar = datosPorAbreviar(diseno.columnas)
  const conAbreviaturas = porAbreviar.length > 0
  const apartado = elegido === 'abreviaturas' && !conAbreviaturas ? 'datos' : elegido

  const problemas = { datos: problemaDeLosDatos(diseno.columnas), abreviaturas: problemaDeAbreviaturas(diseno.abreviaturas), fondo: problemaDelFondo(diseno.fondo) }
  const cambiados = {
    datos: !iguales(diseno.columnas, guardado.columnas),
    abreviaturas: !iguales(diseno.abreviaturas, guardado.abreviaturas),
    fondo: diseno.fondo !== guardado.fondo,
  }
  const hayCambios = cambiados.datos || cambiados.abreviaturas || cambiados.fondo
  const marca = (clave: keyof typeof cambiados): Apartado<ApartadoDeCartelera>['marca'] => (hayCambios && problemas[clave] ? 'problema' : cambiados[clave] ? 'cambiado' : null)

  function abrir(id: ApartadoDeCartelera) {
    setElegido(id)
    setVista(VISTA_DE_ENTRADA[id])
    setEnEdicion(null)
    senalar(null)
  }

  function editarAbreviatura(fila: { dato: DatoQueSeAbrevia; nombre: string }) {
    setEnEdicion(fila)
    senalar(fila.dato)
  }

  async function alGuardar() {
    if (!borrador) return
    setGuardando(true)
    try {
      const resultado = await guardar(borrador)
      if (resultado === 'conflicto') return
      setBorrador(null)
      toast.success('Cartelera guardada', 'Los televisores se actualizan en unos segundos.')
    } catch (fallo) {
      toast.error('No se pudo guardar', mensajeDeError(fallo))
    } finally {
      setGuardando(false)
    }
  }

  const abreviadas = nombres ? filasDeAbreviaturas(nombresPorAbreviar(nombres, porAbreviar), diseno.abreviaturas).filter((fila) => fila.abreviatura).length : 0
  const apartados: Apartado<ApartadoDeCartelera>[] = [
    {
      id: 'datos',
      etiqueta: 'Datos del turno',
      icono: ListBullets,
      // Con tres no caben los nombres en una linea y la fila de apartados saltaria.
      resumen: datos.length > 2 ? `${datos.length} datos agregados` : resumenDeLosDatos(diseno.columnas),
      guia: 'elige qué se muestra de cada paciente, además de su nombre y el consultorio. Agrega un dato y míralo aparecer en la vista previa.',
      marca: marca('datos'),
    },
    ...(conAbreviaturas
      ? [
          {
            id: 'abreviaturas' as const,
            etiqueta: 'Abreviaturas',
            icono: TextAa,
            resumen: abreviadas ? `${abreviadas} ${abreviadas === 1 ? 'configurada' : 'configuradas'}` : 'Nombres completos',
            guia: 'acorta los nombres largos para que se lean mejor. Escribe la abreviatura y mira cómo queda en el turno.',
            marca: marca('abreviaturas'),
          },
        ]
      : []),
    {
      id: 'fondo',
      etiqueta: 'Fondo',
      icono: ImageSquare,
      resumen: resumenDelFondo(diseno.fondo),
      guia: 'elige si los turnos van acompañados de una imagen. Los televisores con fotos o videos propios muestran los suyos.',
      marca: marca('fondo'),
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
        alCambiar={abrir}
        alCerrarGuia={alCerrarGuia}
        apartados={apartados}
        resultado={
          <VistaPreviaDeLaCartelera
            diseno={diseno}
            programas={nombres?.programas ?? []}
            especialidades={nombres?.especialidades ?? []}
            vista={vista}
            alCambiarVista={setVista}
            realce={realce}
            enEdicion={apartado === 'abreviaturas' ? enEdicion : null}
          />
        }
      >
        {apartado === 'datos' ? (
          <BloqueDeApartado titulo="¿Qué datos se muestran en cada turno?" detalle={`Puedes agregar hasta ${MAXIMO_DE_DATOS}. Con menos datos, la letra se ve más grande.`}>
            <ListaOrdenable
              fijos={SIEMPRE}
              opciones={OPCIONES_DE_DATOS}
              elegidos={datos}
              maximo={MAXIMO_DE_DATOS}
              alSenalar={senalar}
              alCambiar={(elegidos, tocado) => {
                cambiar({ columnas: conDatos(diseno.columnas, elegidos) })
                setVista('turno')
                if (tocado) senalarUnMomento(tocado)
              }}
            />
            {datos.includes('documento') ? <NotaDeApartado className="mt-4">Los últimos 4 dígitos del documento quedarán a la vista de toda la sala.</NotaDeApartado> : null}
          </BloqueDeApartado>
        ) : apartado === 'abreviaturas' ? (
          <EditorAbreviaturas
            nombres={nombres}
            datos={porAbreviar}
            abreviaturas={diseno.abreviaturas}
            onChange={(abreviaturas) => cambiar({ abreviaturas })}
            alEditar={editarAbreviatura}
          />
        ) : apartado === 'fondo' ? (
          <PanelFondoDeLaCartelera fondo={diseno.fondo} alCambiar={(fondo) => cambiar({ fondo })} />
        ) : (
          <EditorLogo />
        )}
      </PanelPorApartados>
      <BarraDeGuardado
        visible={hayCambios}
        guardando={guardando}
        bloqueo={problemas.datos ?? problemas.abreviaturas ?? problemas.fondo}
        alDescartar={() => setBorrador(null)}
        alGuardar={() => void alGuardar()}
      />
    </>
  )
}
