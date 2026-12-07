'use client'

/**
 * Seccion "Servicios" (SPEC-06): la lista de modulos cambia el detalle de la
 * derecha, y debajo "Todos los modulos de Turnetix".
 */
import { useState } from 'react'
import {
  CalendarBlank,
  CalendarCheck,
  Check,
  Door,
  GearSix,
  IdentificationBadge,
  Monitor,
  SpeakerHigh,
  type Icon,
} from '@phosphor-icons/react'
import { TarjetaTurnosDelDia, Titulo } from './piezas'

type Modulo = {
  id: string
  icono: Icon
  nombre: string
  resumen: string
  detalle: string
  puntos: string[]
}

const MODULOS: Modulo[] = [
  {
    id: 'turnos',
    icono: CalendarBlank,
    nombre: 'Gestión de turnos',
    resumen: 'Organiza el flujo de atención.',
    detalle: 'Registra, organiza y controla los turnos de tus pacientes de forma simple y eficiente.',
    puntos: ['Registro de turnos', 'Control del estado de atención', 'Visualización en tiempo real', 'Integración con los demás módulos'],
  },
  {
    id: 'citas',
    icono: CalendarCheck,
    nombre: 'Citas',
    resumen: 'Programa, gestiona y da seguimiento a las citas.',
    detalle: 'Agenda las citas por profesional y jornada, y conviértelas en turnos cuando el paciente llega.',
    puntos: ['Agenda por profesional', 'Jornadas de mañana y tarde', 'Citas para el mismo día', 'Seguimiento de asistencia'],
  },
  {
    id: 'admisiones',
    icono: IdentificationBadge,
    nombre: 'Admisiones',
    resumen: 'Registra el ingreso de pacientes y gestiona su atención.',
    detalle: 'Recibe al paciente, verifica sus datos y asígnale el servicio y el consultorio que le corresponde.',
    puntos: ['Ingreso rápido del paciente', 'Asignación de servicio', 'Prioridades de atención', 'Historial del día'],
  },
  {
    id: 'llamado',
    icono: SpeakerHigh,
    nombre: 'Llamado de pacientes',
    resumen: 'Notifica y dirige al consultorio.',
    detalle: 'Llama a cada paciente por su nombre, con voz y en pantalla, y dile a qué consultorio pasar.',
    puntos: ['Llamado por voz', 'Repetir llamado', 'Marcar ausentes', 'Aviso en las pantallas'],
  },
  {
    id: 'pantallas',
    icono: Monitor,
    nombre: 'Pantallas de atención',
    resumen: 'Visualiza el avance de la atención.',
    detalle: 'Muestra en los televisores de la sala quién está siendo llamado y a qué consultorio debe ir.',
    puntos: ['Grupos de televisores', 'Contenido por sala', 'Actualización en tiempo real', 'Imagen de tu institución'],
  },
  {
    id: 'consultorios',
    icono: Door,
    nombre: 'Consultorios',
    resumen: 'Administra y asigna los consultorios.',
    detalle: 'Define los consultorios, asígnalos a cada profesional y conoce su estado durante la jornada.',
    puntos: ['Asignación por profesional', 'Estado de cada consultorio', 'Filtros por servicio', 'Acceso del médico con PIN'],
  },
  {
    id: 'administracion',
    icono: GearSix,
    nombre: 'Administración',
    resumen: 'Configura usuarios, permisos y operación.',
    detalle: 'Configura quién entra, qué puede hacer cada rol y cómo opera tu institución.',
    puntos: ['Usuarios y roles', 'Permisos por módulo', 'Profesionales y especialidades', 'Ajustes de la institución'],
  },
]

export function SeccionServicios() {
  const [elegido, setElegido] = useState(MODULOS[0].id)
  const modulo = MODULOS.find((m) => m.id === elegido) ?? MODULOS[0]

  return (
    <section id="servicios" className="scroll-mt-[72px] bg-gradient-to-b from-[#f4f8ff] to-white">
      <div className="mx-auto max-w-[1200px] px-5 py-16 sm:px-8">
        <Titulo
          texto="Soluciones para una atención"
          resaltado="más organizada"
          className="max-w-[720px] text-[2.4rem] leading-[1.05] sm:text-[3.2rem]"
        />
        <p className="mt-4 max-w-[620px] text-lg leading-relaxed text-inicio-tinta-suave">
          Módulos que se complementan para gestionar de forma integral el flujo de atención en tu institución.
        </p>

        <div className="mt-10 grid grid-cols-1 gap-5 lg:grid-cols-[300px_1fr]">
          <div role="tablist" aria-label="Módulos" aria-orientation="vertical" className="self-start overflow-hidden rounded-2xl border border-inicio-borde bg-white">
            {MODULOS.map(({ id, icono: Icono, nombre }) => {
              const activo = id === elegido
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  id={`tab-${id}`}
                  aria-selected={activo}
                  aria-controls="detalle-modulo"
                  onClick={() => setElegido(id)}
                  className={`flex w-full items-center gap-3 border-b border-l-[3px] border-b-inicio-borde/70 px-4 py-3 text-left text-[17px] transition-colors last:border-b-0 ${
                    activo
                      ? 'border-l-inicio-azul bg-inicio-azul-suave font-semibold text-inicio-azul'
                      : 'border-l-transparent text-inicio-tinta hover:bg-[#f6f9ff]'
                  }`}
                >
                  <Icono size={24} className={activo ? 'text-inicio-azul' : 'text-inicio-tinta'} />
                  {nombre}
                </button>
              )
            })}
          </div>

          <div
            id="detalle-modulo"
            role="tabpanel"
            aria-labelledby={`tab-${modulo.id}`}
            className="grid grid-cols-1 items-center gap-6 rounded-2xl border border-inicio-borde bg-white p-6 sm:p-8 md:grid-cols-[1fr_auto]"
          >
            <div key={modulo.id} className="animate-fade-in">
              <h3 className="text-3xl font-bold tracking-tight text-inicio-tinta">{modulo.nombre}</h3>
              <p className="mt-2 text-lg leading-relaxed text-inicio-tinta-suave">{modulo.detalle}</p>
              <ul className="mt-5 space-y-2.5">
                {modulo.puntos.map((p) => (
                  <li key={p} className="flex items-center gap-3 text-lg text-inicio-tinta">
                    <Check size={22} weight="bold" className="shrink-0 text-inicio-azul" />
                    {p}
                  </li>
                ))}
              </ul>
            </div>
            <div className="justify-self-center">
              <TarjetaTurnosDelDia />
            </div>
          </div>
        </div>

        <Titulo texto="Todos los módulos de Turnetix" className="mt-16 text-3xl sm:text-[2.4rem]" />
        <ul className="mt-8 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-12">
          {MODULOS.map(({ id, icono: Icono, nombre, resumen }, i) => (
            <li key={id} className={i < 4 ? 'lg:col-span-3' : i === MODULOS.length - 1 ? 'col-span-2 lg:col-span-4' : 'lg:col-span-4'}>
              <button
                type="button"
                onClick={() => {
                  setElegido(id)
                  document.getElementById('detalle-modulo')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
                }}
                className="flex h-full w-full flex-col items-center rounded-2xl border border-inicio-borde bg-white px-3 py-5 text-center sm:px-5 sm:py-6 shadow-[0_10px_30px_-22px_rgba(24,23,53,0.35)] transition-transform duration-200 hover:-translate-y-1 hover:border-inicio-azul/50"
              >
                <Icono size={40} className="size-8 text-inicio-azul sm:size-10" />
                <span className="mt-3 text-base font-bold leading-tight sm:text-xl tracking-tight text-inicio-tinta">{nombre}</span>
                <span className="mt-1 text-sm text-inicio-tinta-suave sm:text-base">{resumen}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
