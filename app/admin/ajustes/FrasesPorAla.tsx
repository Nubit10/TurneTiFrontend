'use client'

/**
 * Ajustes > Voz del llamado: la frase de cada ala, armada con piezas en el
 * orden que se elija. Las reglas (traducir una voz vieja, que falta, la vista
 * previa) viven en `lib/turnos/ajustes-de-voz.ts` y `voz-del-llamado.ts`.
 */
import { useState } from 'react'
import { Copy, Plus } from '@phosphor-icons/react/dist/ssr'
import { Button } from '@/components/ui/Button'
import { Campo, Entrada } from '@/components/admin/Campos'
import {
  NOMBRE_DE_LA_PIEZA,
  NOMBRE_DEL_ALA,
  alternarCampo,
  conLaMismaFraseEnOdontologia,
  moverCampo,
  piezasQueFaltan,
  vecinaTrasQuitar,
  vistaPreviaDelAla,
} from '@/lib/turnos/ajustes-de-voz'
import {
  ALAS_DEL_CONSULTORIO,
  CAMPO_DE_LA_FRASE,
  FRASE_POR_DEFECTO,
  LARGO_MAXIMO_DE_FRASE,
  conPiezasDelAla,
  fraseDelAla,
  piezasDelAla,
  type AlaDelConsultorio,
  type CampoVoz,
  type VozDelLlamado,
} from '@/lib/turnos/voz-del-llamado'
import { BotonEscuchar } from './BotonEscuchar'
import { ejemploDelAla } from './escuchar-voz'
import { PastillaDePieza, type AccionDePastilla } from './PastillaDePieza'
import { useFocoPendiente } from './useFocoPendiente'

const ALCANCE_DEL_ALA: Record<AlaDelConsultorio, string> = {
  consultaExterna: 'Todo consultorio que no es de odontología (PYM, Crónicos, etc.) y las ventanillas.',
  odontologia: 'Los consultorios de odontología.',
}

const SELECTOR_AGREGAR = '[data-accion="agregar"]'
const selectorDe = (pieza: CampoVoz, accion: AccionDePastilla) => `[data-pieza="${pieza}"][data-accion="${accion}"]`

/** Tras mover, el mismo boton; si quedo deshabilitado (primera o ultima), su hermano. */
function focoTrasMover(pieza: CampoVoz, direccion: -1 | 1): string[] {
  const [mismo, hermano]: AccionDePastilla[] = direccion < 0 ? ['antes', 'despues'] : ['despues', 'antes']
  return [selectorDe(pieza, mismo), selectorDe(pieza, hermano)]
}

/** Tras quitar, la pastilla vecina; si no hay ninguna, el primer boton "+". */
function focoTrasQuitar(piezas: CampoVoz[], quitada: CampoVoz): string[] {
  const vecina = vecinaTrasQuitar(piezas, quitada)
  const deLaVecina = vecina ? (['quitar', 'antes', 'despues'] as const).map((accion) => selectorDe(vecina, accion)) : []
  return [...deLaVecina, SELECTOR_AGREGAR]
}

type FrasesPorAlaProps = { voz: VozDelLlamado; cambiar: (voz: VozDelLlamado) => void }

export function FrasesPorAla({ voz, cambiar }: FrasesPorAlaProps) {
  return (
    <fieldset className="space-y-4">
      <legend className="mb-1 text-[13px] font-medium text-slate-700">Qué se dice, en este orden</legend>
      {ALAS_DEL_CONSULTORIO.map((ala) => (
        <TarjetaDelAla key={ala} ala={ala} voz={voz} cambiar={cambiar} />
      ))}
    </fieldset>
  )
}

type TarjetaDelAlaProps = FrasesPorAlaProps & { ala: AlaDelConsultorio }

function TarjetaDelAla({ ala, voz, cambiar }: TarjetaDelAlaProps) {
  const [editandoConsultorio, setEditandoConsultorio] = useState(false)
  const { raiz, pedirFoco } = useFocoPendiente<HTMLElement>()
  const piezas = piezasDelAla(voz, ala)
  const cambiarPiezas = (nuevas: CampoVoz[]) => cambiar(conPiezasDelAla(voz, ala, nuevas))
  const mover = (pieza: CampoVoz, direccion: -1 | 1) => {
    pedirFoco(focoTrasMover(pieza, direccion))
    cambiarPiezas(moverCampo(piezas, pieza, direccion))
  }
  const quitar = (pieza: CampoVoz) => {
    pedirFoco(focoTrasQuitar(piezas, pieza))
    cambiarPiezas(alternarCampo(piezas, pieza))
  }
  return (
    <section ref={raiz} aria-label={`Frase de ${NOMBRE_DEL_ALA[ala]}`} className="space-y-3 rounded-xl border border-slate-200 px-4 py-3">
      <EncabezadoDelAla ala={ala} voz={voz} cambiar={cambiar} />
      <ul className="flex flex-wrap gap-2 rounded-xl bg-brand-50/60 p-2" aria-label={`Piezas de la frase de ${NOMBRE_DEL_ALA[ala]}, en el orden en que se dicen`}>
        {piezas.map((pieza, posicion) => (
          <PastillaDePieza
            key={pieza}
            pieza={pieza}
            texto={pieza === 'consultorio' ? fraseDelAla(voz, ala) : NOMBRE_DE_LA_PIEZA[pieza]}
            nombre={NOMBRE_DE_LA_PIEZA[pieza]}
            esPrimera={posicion === 0}
            esUltima={posicion === piezas.length - 1}
            esLaUnica={piezas.length === 1}
            mover={(direccion) => mover(pieza, direccion)}
            quitar={() => quitar(pieza)}
            editar={pieza === 'consultorio' ? { abierto: editandoConsultorio, alternar: () => setEditandoConsultorio(!editandoConsultorio) } : undefined}
          />
        ))}
      </ul>
      {editandoConsultorio && piezas.includes('consultorio') ? <TextoDelConsultorio ala={ala} voz={voz} cambiar={cambiar} /> : null}
      <BotonesParaAgregar piezas={piezas} agregar={(pieza) => cambiarPiezas(alternarCampo(piezas, pieza))} />
      <EjemploDelAla ala={ala} voz={voz} />
    </section>
  )
}

function EncabezadoDelAla({ ala, voz, cambiar }: TarjetaDelAlaProps) {
  const yaEsLaMisma = piezasDelAla(voz, 'odontologia').join() === piezasDelAla(voz, 'consultaExterna').join()
  return (
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div>
        <p className="text-sm font-semibold text-slate-800">{NOMBRE_DEL_ALA[ala]}</p>
        <p className="text-xs text-slate-500">{ALCANCE_DEL_ALA[ala]}</p>
      </div>
      {ala === 'odontologia' ? (
        <Button variant="ghost" size="sm" disabled={yaEsLaMisma} onClick={() => cambiar(conLaMismaFraseEnOdontologia(voz))}>
          <Copy size={16} weight="bold" />
          Copiar de Consulta externa
        </Button>
      ) : null}
    </div>
  )
}

function TextoDelConsultorio({ ala, voz, cambiar }: TarjetaDelAlaProps) {
  const campo = CAMPO_DE_LA_FRASE[ala]
  return (
    <Campo etiqueta="Texto del consultorio" ayuda={`Escribe {numero} donde va el número. Vacío, se usa el de siempre. Hasta ${LARGO_MAXIMO_DE_FRASE} caracteres.`}>
      <Entrada
        type="text"
        value={voz[campo]}
        maxLength={LARGO_MAXIMO_DE_FRASE}
        placeholder={FRASE_POR_DEFECTO[ala]}
        onChange={(e) => cambiar({ ...voz, [campo]: e.target.value })}
      />
    </Campo>
  )
}

function BotonesParaAgregar({ piezas, agregar }: { piezas: CampoVoz[]; agregar: (pieza: CampoVoz) => void }) {
  const faltan = piezasQueFaltan(piezas)
  if (faltan.length === 0) return null
  const conNota = faltan.includes('programa') || faltan.includes('especialidad')
  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap gap-2">
        {faltan.map((pieza) => (
          <Button key={pieza} variant="secondary" size="sm" onClick={() => agregar(pieza)} aria-label={`Agregar: ${NOMBRE_DE_LA_PIEZA[pieza]}`} data-accion="agregar">
            <Plus size={14} weight="bold" />
            {NOMBRE_DE_LA_PIEZA[pieza]}
          </Button>
        ))}
      </div>
      {conNota ? <p className="text-xs text-slate-500">Programa y Especialidad: si el médico tiene uno solo; si no, dice el servicio.</p> : null}
    </div>
  )
}

function EjemploDelAla({ ala, voz }: { ala: AlaDelConsultorio; voz: VozDelLlamado }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2">
      <p className="min-w-0 text-sm text-slate-800">
        <span className="text-xs font-medium text-slate-500">Ejemplo: </span>«{vistaPreviaDelAla(voz, ala)}»
      </p>
      <BotonEscuchar voz={voz} ejemplo={ejemploDelAla(voz, ala)} nombre={NOMBRE_DEL_ALA[ala]} />
    </div>
  )
}
