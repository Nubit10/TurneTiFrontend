/**
 * Seccion "Inicio" (SPEC-06): portada con la sala de espera, beneficios y
 * "Todo el flujo de atencion en un solo lugar" con el portatil.
 */
import Image from 'next/image'
import {
  CalendarBlank,
  House,
  Lightning,
  MagnifyingGlass,
  Monitor,
  ShieldCheck,
  UsersThree,
} from '@phosphor-icons/react/dist/ssr'
import { Etiqueta, EstadoChip, LogoMini, TURNOS_DE_EJEMPLO, Titulo } from './piezas'

const BENEFICIOS = [
  {
    icono: UsersThree,
    titulo: 'Mejor experiencia del paciente',
    texto: 'Procesos más ágiles, claros y con menos tiempos de espera.',
  },
  {
    icono: Lightning,
    titulo: 'Operación más eficiente',
    texto: 'Organiza el flujo de atención y optimiza la gestión del equipo de salud.',
  },
  {
    icono: ShieldCheck,
    titulo: 'Mayor control y trazabilidad',
    texto: 'Centraliza la información de turnos, consultorios y estado de atención.',
  },
]

export function SeccionInicio() {
  return (
    <section id="inicio" className="scroll-mt-[72px]">
      {/* Portada */}
      <div className="relative overflow-hidden bg-gradient-to-b from-[#eaf2fe] to-[#f4f8ff]">
        <div className="absolute inset-y-0 right-0 hidden w-[58%] xl:block">
          <Image
            src="/img/inicio/sala-espera-sala.webp"
            alt="Sala de espera con la pantalla de Turnetix que muestra cada paciente y su consultorio."
            fill
            priority
            sizes="58vw"
            className="object-cover object-[0%_40%]"
          />
          {/* Funde la foto con el fondo hacia el texto. */}
          <div className="absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-[#eef4fe] to-transparent" />
        </div>

        <div className="relative mx-auto max-w-[1200px] px-5 pb-14 pt-12 sm:px-8 xl:min-h-[480px] lg:pb-16 lg:pt-14">
          <div className="max-w-[500px] animate-fade-up">
            <Etiqueta>Gestión de atención en salud</Etiqueta>
            <Titulo
              como="h1"
              texto="Transformamos la manera"
              resaltado="de atender"
              className="mt-5 text-[2.6rem] leading-[1.02] sm:text-[3.4rem]"
            />
            <p className="mt-5 text-lg leading-relaxed text-inicio-tinta-suave">
              Plataforma integral para la gestión de turnos, llamado de pacientes y control de la atención en
              hospitales, clínicas, IPS y centros médicos.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <a
                href="/contacto"
                className="rounded-xl bg-inicio-azul px-6 py-3.5 font-semibold text-white shadow-[0_10px_24px_-10px_rgba(5,89,244,0.8)] transition-colors hover:bg-inicio-azul-hover"
              >
                Solicitar demostración
              </a>
              <a
                href="/servicios"
                className="rounded-xl border border-inicio-borde bg-white px-6 py-3.5 font-semibold text-inicio-tinta transition-colors hover:border-inicio-azul hover:text-inicio-azul"
              >
                Conocer servicios
              </a>
            </div>
          </div>

          <div className="relative mt-10 aspect-[1448/841] overflow-hidden rounded-2xl xl:hidden">
            <Image
              src="/img/inicio/sala-espera-sala.webp"
              alt=""
              fill
              sizes="100vw"
              className="object-cover"
            />
          </div>
        </div>
      </div>

      {/* Beneficios */}
      <div className="mx-auto max-w-[1200px] px-5 py-14 sm:px-8">
        <p className="text-sm font-bold uppercase tracking-wide text-inicio-azul">Beneficios</p>
        <Titulo texto="Una atención más ordenada y eficiente" className="mt-1 text-3xl sm:text-[2.4rem] leading-tight" />
        <ul className="mt-8 grid gap-5 md:grid-cols-3">
          {BENEFICIOS.map(({ icono: Icono, titulo, texto }) => (
            <li
              key={titulo}
              className="rounded-2xl border border-inicio-borde bg-white p-6 shadow-[0_10px_30px_-22px_rgba(24,23,53,0.35)] transition-transform duration-200 hover:-translate-y-1"
            >
              <span className="grid size-12 place-items-center rounded-xl bg-inicio-azul-suave text-inicio-azul">
                <Icono size={28} weight="regular" />
              </span>
              <h3 className="mt-4 text-xl font-bold tracking-tight text-inicio-tinta">{titulo}</h3>
              <p className="mt-2 leading-relaxed text-inicio-tinta-suave">{texto}</p>
            </li>
          ))}
        </ul>
      </div>

      {/* La plataforma */}
      <div className="relative overflow-hidden bg-gradient-to-b from-white to-inicio-fondo">
        <Onda />
        <div className="relative mx-auto grid max-w-[1200px] grid-cols-1 items-center gap-12 px-5 py-16 sm:px-8 lg:grid-cols-[1fr_1.1fr]">
          <div>
            <Etiqueta mayusculas>La plataforma</Etiqueta>
            <Titulo texto="Todo el flujo de atención en un solo lugar" className="mt-4 text-3xl leading-tight sm:text-[2.4rem]" />
            <p className="mt-4 max-w-[460px] text-lg leading-relaxed text-inicio-tinta-suave">
              Gestiona turnos, llama a tus pacientes, visualiza la atención en tiempo real y administra los
              consultorios de forma simple y segura.
            </p>
          </div>
          <Portatil />
        </div>
      </div>
    </section>
  )
}

/** Onda suave del fondo, como en el bosquejo. */
function Onda() {
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 top-6 h-40 w-full text-[#e3eefd]"
      viewBox="0 0 1440 160"
      preserveAspectRatio="none"
    >
      <path fill="currentColor" d="M0 70C240 10 420 10 720 60s520 70 720 10v90H0z" />
    </svg>
  )
}

const MENU_PORTATIL = [
  { icono: House, texto: 'Inicio' },
  { icono: CalendarBlank, texto: 'Turnos' },
  { icono: UsersThree, texto: 'Pacientes' },
  { icono: Monitor, texto: 'Consultorios' },
]

/** Portatil dibujado con la pantalla de gestion de turnos. */
function Portatil() {
  return (
    <div className="mx-auto w-full max-w-[560px]" aria-hidden="true">
      <div className="rounded-t-[18px] border-[10px] border-b-[14px] border-[#15161d] bg-white shadow-[0_30px_60px_-30px_rgba(24,23,53,0.6)]">
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2.5">
          <LogoMini alto={18} />
          <span className="flex items-center gap-1.5 rounded-full border border-slate-200 px-3 py-1 text-[10px] text-slate-400">
            <MagnifyingGlass size={11} /> Buscar
          </span>
        </div>
        <div className="grid grid-cols-[110px_1fr] sm:grid-cols-[130px_1fr]">
          <ul className="space-y-1 border-r border-slate-100 p-2 text-[11px] text-slate-600">
            {MENU_PORTATIL.map(({ icono: Icono, texto }, i) => (
              <li
                key={texto}
                className={`flex items-center gap-2 rounded-md px-2 py-1.5 ${i === 0 ? 'bg-[#f1f5fb] font-semibold text-inicio-tinta' : ''}`}
              >
                <Icono size={13} className="text-inicio-azul" /> {texto}
              </li>
            ))}
          </ul>
          <div className="bg-[#f8fafd] p-3">
            <p className="text-sm font-bold text-inicio-tinta">Gestión de turnos</p>
            <div className="mt-2 rounded-lg border border-slate-100 bg-white">
              <p className="border-b border-slate-100 px-3 py-1.5 text-[10px] text-slate-500">En atención</p>
              <ul className="text-[11px]">
                {TURNOS_DE_EJEMPLO.map((t) => (
                  <li key={t.nombre} className="flex items-center justify-between gap-2 px-3 py-2">
                    <span className="truncate font-medium text-inicio-tinta">• {t.nombre}</span>
                    <EstadoChip estado={t.estado} className="text-[10px]" />
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
      <div className="relative mx-auto h-3.5 w-[108%] -translate-x-[3.7%] rounded-b-2xl bg-gradient-to-b from-[#d9dce3] to-[#a9adb7]">
        <span className="absolute left-1/2 top-0 h-1.5 w-20 -translate-x-1/2 rounded-b-md bg-[#c3c7cf]" />
      </div>
    </div>
  )
}
