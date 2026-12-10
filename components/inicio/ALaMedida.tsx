/**
 * Turnetix a la medida (SPEC-13): deja claro que el sistema se arma segun lo
 * que necesita cada institucion.
 *
 * - `AreasDeLaInstitucion` (Servicios): cada area con su fila, su televisor
 *   y su voz. Es real: servicios, consultorios/ventanillas, grupos de
 *   televisores y voz por consultorio ya existen en el sistema.
 * - `ArmaTuPlan` (Planes): lo que se suma a cualquier plan. Integraciones y
 *   modulos nuevos se desarrollan por proyecto: sin fechas ni precios.
 */
import Link from 'next/link'
import {
  ArrowRight,
  ArrowsLeftRight,
  CurrencyCircleDollar,
  DoorOpen,
  FileText,
  Flask,
  Headset,
  Play,
  Plus,
  PuzzlePiece,
  Stethoscope,
  Syringe,
  Television,
  Tooth,
  WhatsappLogo,
} from '@phosphor-icons/react/dist/ssr'
import type { Icon } from '@phosphor-icons/react'
import { Etiqueta, Titulo } from './piezas'

const FOCO = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-inicio-azul'

const enlaceWhatsapp = (texto: string) => `https://wa.me/573205685222?text=${encodeURIComponent(texto)}`

const AREAS: { icono: Icon; nombre: string; lugar: string }[] = [
  { icono: Stethoscope, nombre: 'Consulta externa', lugar: 'Consultorios' },
  { icono: Flask, nombre: 'Toma de exámenes y laboratorio', lugar: 'Salas de toma' },
  { icono: FileText, nombre: 'Entrega de resultados', lugar: 'Ventanillas' },
  { icono: CurrencyCircleDollar, nombre: 'Facturación y caja', lugar: 'Ventanillas' },
  { icono: Syringe, nombre: 'Vacunación', lugar: 'Salas' },
  { icono: Tooth, nombre: 'Odontología', lugar: 'Consultorios' },
]

/** Servicios: "Se adapta a cada area de tu institucion". */
export function AreasDeLaInstitucion() {
  return (
    <div className="mt-16">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-[640px]">
          <Etiqueta>A la medida</Etiqueta>
          <Titulo texto="Se adapta a cada área de" resaltado="tu institución" className="mt-4 text-3xl leading-tight sm:text-[2.4rem]" />
          <p className="mt-3 text-lg leading-relaxed text-inicio-tinta-suave">
            Activa las áreas que necesitas. Cada una tiene su propia fila, su televisor y su voz que anuncia el
            consultorio, la sala o la ventanilla.
          </p>
        </div>
        <Link
          href="/demo"
          className={`inline-flex shrink-0 items-center gap-2 rounded-xl border border-inicio-borde bg-white px-4 py-2.5 font-semibold text-inicio-tinta transition-colors hover:border-inicio-azul hover:text-inicio-azul ${FOCO}`}
        >
          <Play size={16} weight="fill" className="text-inicio-azul" /> Pruébalo en la demo
        </Link>
      </div>

      <ul className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {AREAS.map(({ icono: Icono, nombre, lugar }) => (
          <li
            key={nombre}
            className="flex items-center gap-4 rounded-2xl border border-inicio-borde bg-white p-4 shadow-[0_10px_30px_-24px_rgba(24,23,53,0.35)]"
          >
            <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-inicio-azul-suave text-inicio-azul">
              <Icono size={26} />
            </span>
            <span className="min-w-0">
              <span className="block font-bold leading-snug text-inicio-tinta">{nombre}</span>
              <span className="mt-0.5 flex items-center gap-1.5 text-sm text-inicio-tinta-suave">
                <Television size={15} className="shrink-0" /> Su televisor · {lugar}
              </span>
            </span>
          </li>
        ))}
        <li className="sm:col-span-2 lg:col-span-2">
          <a
            href={enlaceWhatsapp('Hola, quiero saber si Turnetix se puede configurar para un área de mi institución.')}
            target="_blank"
            rel="noreferrer"
            className={`flex h-full items-center gap-4 rounded-2xl border-2 border-dashed border-inicio-azul/40 bg-inicio-azul-suave/40 p-4 transition-colors hover:border-inicio-azul hover:bg-inicio-azul-suave ${FOCO}`}
          >
            <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-inicio-azul text-white">
              <Plus size={24} weight="bold" />
            </span>
            <span>
              <span className="block font-bold text-inicio-tinta">¿Otra área o un módulo nuevo?</span>
              <span className="mt-0.5 block text-sm text-inicio-tinta-suave">
                Cuéntanos cómo trabajas y lo configuramos o lo desarrollamos para ti.
              </span>
            </span>
          </a>
        </li>
      </ul>
    </div>
  )
}

const COMPLEMENTOS: { icono: Icon; titulo: string; texto: string }[] = [
  {
    icono: Television,
    titulo: 'Televisores para otras áreas',
    texto: 'Suma un televisor para toma de exámenes, entrega de resultados o cualquier sala de espera.',
  },
  {
    icono: DoorOpen,
    titulo: 'Más consultorios y ventanillas',
    texto: 'Agrega puntos de atención cuando crezcas, sin cambiar de plan.',
  },
  {
    icono: ArrowsLeftRight,
    titulo: 'Integración con tu sistema',
    texto: 'Conectamos Turnetix con Salud Plus o con el sistema de salud que ya usas.',
  },
  {
    icono: PuzzlePiece,
    titulo: 'Módulos a la medida',
    texto: '¿Necesitas algo que no está? Lo desarrollamos para tu institución.',
  },
]

/** Planes: "Arma tu plan a la medida". */
export function ArmaTuPlan() {
  return (
    <div className="mt-16 rounded-3xl border border-inicio-borde bg-gradient-to-br from-[#eef5fe] via-white to-[#e7f0ff] p-6 sm:p-10">
      <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-[620px]">
          <Etiqueta>A la medida</Etiqueta>
          <Titulo texto="Arma tu plan" resaltado="a la medida" className="mt-4 text-3xl leading-tight sm:text-[2.4rem]" />
          <p className="mt-3 text-lg leading-relaxed text-inicio-tinta-suave">
            Los planes son la base. A partir de ahí, sumas solo lo que tu institución necesita.
          </p>
        </div>
        <a
          href={enlaceWhatsapp('Hola, quiero armar un plan de Turnetix a la medida de mi institución.')}
          target="_blank"
          rel="noreferrer"
          className={`inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-inicio-azul px-6 py-3.5 font-semibold text-white shadow-[0_10px_24px_-10px_rgba(5,89,244,0.8)] transition-colors hover:bg-inicio-azul-hover ${FOCO}`}
        >
          <WhatsappLogo size={20} weight="fill" /> Arma tu plan <ArrowRight size={18} weight="bold" />
        </a>
      </div>

      <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {COMPLEMENTOS.map(({ icono: Icono, titulo, texto }) => (
          <li
            key={titulo}
            className="flex gap-4 rounded-2xl border border-inicio-borde bg-white p-4 shadow-[0_10px_30px_-24px_rgba(24,23,53,0.35)] sm:block sm:p-5"
          >
            <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-inicio-azul-suave text-inicio-azul">
              <Icono size={26} />
            </span>
            <div>
              <h3 className="text-lg font-bold tracking-tight text-inicio-tinta sm:mt-4">{titulo}</h3>
              <p className="mt-1 text-[15px] leading-relaxed text-inicio-tinta-suave sm:mt-1.5">{texto}</p>
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-6 flex items-center gap-2 text-sm text-inicio-tinta-suave">
        <Headset size={18} className="shrink-0 text-inicio-azul" />
        Todos los planes incluyen implementación, capacitación y soporte.
      </p>
    </div>
  )
}
