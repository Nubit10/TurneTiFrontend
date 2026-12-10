/**
 * Seccion "Inicio" (SPEC-06, mejorada en SPEC-11): portada con la sala de
 * espera, franja de aliados, "Asi funciona" en 3 pasos, la plataforma con el
 * portatil y la banda de contacto. Pocos bloques: la portada no se recarga.
 */
import Image from 'next/image'
import Link from 'next/link'
import {
  ArrowRight,
  ArrowsLeftRight,
  Browsers,
  CalendarCheck,
  CheckCircle,
  ClipboardText,
  ListChecks,
  MagnifyingGlass,
  Monitor,
  Play,
  SpeakerHigh,
  Stethoscope,
  Television,
} from '@phosphor-icons/react/dist/ssr'
import { BandaDeContacto, Etiqueta, EstadoChip, LogoMini, TURNOS_DE_EJEMPLO, Titulo } from './piezas'
import { CintaDeInstituciones } from './nosotros/CintaDeInstituciones'

/** Lo que nos diferencia, en una linea bajo los botones de la portada. */
const DATOS_PORTADA = [
  { icono: Browsers, texto: '100 % web, sin instalar' },
  { icono: SpeakerHigh, texto: 'Llamado con voz en la sala' },
  { icono: ArrowsLeftRight, texto: 'Integración con tu sistema de salud' },
]

/** El recorrido real del paciente, en 3 pasos (SPEC-11). */
const PASOS = [
  {
    icono: ClipboardText,
    titulo: 'Admisión registra la llegada',
    texto: 'El paciente llega, admisiones lo registra y entra a la fila del servicio y del profesional que lo atiende.',
  },
  {
    icono: Stethoscope,
    titulo: 'El médico llama desde su consultorio',
    texto: 'Con su PIN, el médico ve su fila y llama al siguiente paciente con un clic. También puede repetir el llamado.',
  },
  {
    icono: Television,
    titulo: 'La sala de espera lo ve y lo escucha',
    texto: 'El televisor muestra el nombre y el consultorio, suena la campana y una voz lo anuncia.',
  },
]

const FUNCIONES = [
  'Turnos en curso y filas por servicio, en tiempo real',
  'Citas por jornada, consultorios y profesionales',
  'Pantallas de sala por grupos, con tu logo',
]

const FOCO = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-inicio-azul'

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
              {/*
                Sin "Solicitar demostración" (dueño, 7-dic-2026): es la frase de
                todos los proveedores. La demo de Turnetix se prueba sola, aqui mismo.
              */}
              <Link
                href="/demo"
                className={`inline-flex items-center gap-2 rounded-xl bg-inicio-azul px-6 py-3.5 font-semibold text-white shadow-[0_10px_24px_-10px_rgba(5,89,244,0.8)] transition-colors hover:bg-inicio-azul-hover ${FOCO}`}
              >
                <Play size={18} weight="fill" /> Probar la demo
              </Link>
              <Link
                href="/planes"
                className={`inline-flex items-center gap-2 rounded-xl border border-inicio-borde bg-white px-6 py-3.5 font-semibold text-inicio-tinta transition-colors hover:border-inicio-azul hover:text-inicio-azul ${FOCO}`}
              >
                Ver planes <ArrowRight size={18} weight="bold" />
              </Link>
            </div>
            <ul className="mt-7 flex flex-col gap-2.5 text-[15px] text-inicio-tinta sm:flex-row sm:flex-wrap sm:gap-x-5">
              {DATOS_PORTADA.map(({ icono: Icono, texto }) => (
                <li key={texto} className="flex items-center gap-2">
                  <Icono size={20} className="shrink-0 text-inicio-azul" />
                  {texto}
                </li>
              ))}
            </ul>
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

      {/* Aliados que usan Turnetix (SPEC-10), bajo la portada, estilo agentsapp.ar. */}
      <CintaDeInstituciones />

      {/* Asi funciona (reemplaza a Beneficios, SPEC-11) */}
      <div className="mx-auto max-w-[1200px] px-5 py-14 sm:px-8 lg:py-16">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-bold uppercase tracking-wide text-inicio-azul">Así funciona</p>
            <Titulo texto="Del registro al llamado," resaltado="en tres pasos" className="mt-1 text-3xl leading-tight sm:text-[2.4rem]" />
          </div>
          <Link
            href="/demo"
            className={`inline-flex items-center gap-1.5 rounded-lg font-semibold text-inicio-azul hover:underline ${FOCO}`}
          >
            Pruébalo en la demo <ArrowRight size={18} weight="bold" />
          </Link>
        </div>
        <ol className="mt-8 grid gap-5 md:grid-cols-3">
          {PASOS.map(({ icono: Icono, titulo, texto }, n) => (
            <li
              key={titulo}
              className="relative rounded-2xl border border-inicio-borde bg-white p-6 shadow-[0_10px_30px_-22px_rgba(24,23,53,0.35)]"
            >
              <div className="flex items-center justify-between">
                <span className="grid size-12 place-items-center rounded-xl bg-inicio-azul-suave text-inicio-azul">
                  <Icono size={28} />
                </span>
                <span className="text-4xl font-extrabold tracking-tight text-inicio-azul/15">
                  {String(n + 1).padStart(2, '0')}
                </span>
              </div>
              <h3 className="mt-4 text-xl font-bold tracking-tight text-inicio-tinta">{titulo}</h3>
              <p className="mt-2 leading-relaxed text-inicio-tinta-suave">{texto}</p>
            </li>
          ))}
        </ol>
      </div>

      {/* La plataforma */}
      <div className="relative overflow-hidden bg-gradient-to-b from-white to-inicio-fondo">
        <Onda />
        <div className="relative mx-auto grid max-w-[1200px] grid-cols-1 items-center gap-12 px-5 py-16 sm:px-8 lg:grid-cols-[1fr_1.1fr]">
          <div>
            <Etiqueta mayusculas>La plataforma</Etiqueta>
            <Titulo texto="Todo el flujo de atención en un solo lugar" className="mt-4 text-3xl leading-tight sm:text-[2.4rem]" />
            <p className="mt-4 max-w-[460px] text-lg leading-relaxed text-inicio-tinta-suave">
              Admisiones, consultorios, administración y la pantalla de la sala trabajan sobre la misma información,
              desde cualquier navegador.
            </p>
            <ul className="mt-6 space-y-3">
              {FUNCIONES.map((f) => (
                <li key={f} className="flex gap-3 text-inicio-tinta">
                  <CheckCircle size={22} weight="fill" className="mt-0.5 shrink-0 text-inicio-azul" />
                  {f}
                </li>
              ))}
            </ul>
            <Link
              href="/servicios"
              className={`mt-7 inline-flex items-center gap-1.5 rounded-lg font-semibold text-inicio-azul hover:underline ${FOCO}`}
            >
              Ver todos los servicios <ArrowRight size={18} weight="bold" />
            </Link>
          </div>
          <Portatil />
        </div>
      </div>

      <div className="bg-inicio-fondo pt-2">
        <BandaDeContacto texto="Te mostramos Turnetix funcionando en tu institución, con tus servicios y tus consultorios." />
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

/** Nombres del menu real del sistema (SPEC-11). */
const MENU_PORTATIL = [
  { icono: ListChecks, texto: 'Turnos en curso' },
  { icono: CalendarCheck, texto: 'Citas' },
  { icono: Stethoscope, texto: 'Consultorios' },
  { icono: Monitor, texto: 'Pantallas' },
]

/** Portatil dibujado con la pantalla de gestion de turnos. */
function Portatil() {
  return (
    <div className="mx-auto w-full max-w-[560px]" aria-hidden="true">
      <div className="overflow-hidden rounded-t-[18px] border-[10px] border-b-[14px] border-[#15161d] bg-white shadow-[0_30px_60px_-30px_rgba(24,23,53,0.6)]">
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2.5">
          <LogoMini alto={18} />
          <span className="flex items-center gap-1.5 rounded-full border border-slate-200 px-3 py-1 text-[10px] text-slate-400">
            <MagnifyingGlass size={11} /> Buscar
          </span>
        </div>
        <div className="grid grid-cols-[136px_1fr] sm:grid-cols-[150px_1fr]">
          <ul className="space-y-1 border-r border-slate-100 p-2 text-[11px] text-slate-600">
            {MENU_PORTATIL.map(({ icono: Icono, texto }, i) => (
              <li
                key={texto}
                className={`flex items-center gap-2 whitespace-nowrap rounded-md px-2 py-1.5 ${i === 0 ? 'bg-[#f1f5fb] font-semibold text-inicio-tinta' : ''}`}
              >
                <Icono size={13} className="shrink-0 text-inicio-azul" /> {texto}
              </li>
            ))}
          </ul>
          <div className="min-w-0 bg-[#f8fafd] p-3">
            <p className="text-sm font-bold text-inicio-tinta">Turnos en curso</p>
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
