/**
 * Pagina "Planes" (SPEC-09): Digiturno + TV y Solo digiturno.
 *
 * Solo se lista lo que el sistema ya hace (admisiones, citas, consultorio con
 * PIN, pantallas, voz, app Android del televisor, reportes...). Nada de
 * funciones prometidas. Las fotos de cada plan salen del bosquejo del dueño
 * (6-dic-2026), en `public/img/planes/`.
 */
import {
  ChatsCircle,
  CheckCircle,
  Desktop,
  GearSix,
  Globe,
  Headset,
  Laptop,
  Minus,
  StackSimple,
  Television,
  UsersThree,
  WhatsappLogo,
} from '@phosphor-icons/react/dist/ssr'
import type { Icon } from '@phosphor-icons/react'
import Image from 'next/image'
import Link from 'next/link'
import { CONTACTO, Etiqueta, Titulo } from './piezas'

const enlaceWhatsapp = (plan: string) =>
  `https://wa.me/573205685222?text=${encodeURIComponent(`Hola, quiero información del plan ${plan} de Turnetix para mi institución.`)}`

type Plan = {
  /** Nombre corto: el que va en el mensaje de WhatsApp. */
  nombre: string
  etiqueta: string
  iconoEtiqueta: Icon
  titulo: string
  resaltado: string
  descripcion: string
  foto: { src: string; alt: string }
  destacados: { icono: Icon; texto: string }[]
  incluye: string[]
  boton: string
}

const DIGITURNO_TV: Plan = {
  nombre: 'Digiturno + TV',
  etiqueta: 'Plan completo',
  iconoEtiqueta: Television,
  titulo: 'Digiturno +',
  resaltado: 'Televisor',
  descripcion: 'Solución integral para organizar y mostrar el llamado de pacientes en tu institución.',
  foto: {
    src: '/img/planes/digiturno-tv.webp',
    alt: 'Televisor de Turnetix en la sala de espera con el nombre de cada paciente y su consultorio',
  },
  destacados: [
    { icono: Desktop, texto: 'Sistema de digiturno completo' },
    { icono: Television, texto: 'Televisor para sala de espera' },
    { icono: GearSix, texto: 'Instalación y configuración' },
    { icono: UsersThree, texto: 'Capacitación y acompañamiento' },
  ],
  incluye: [
    'Todo el sistema de digiturno',
    'Televisor para la sala de espera',
    'Llamado con nombre y consultorio al instante',
    'Voz que anuncia a cada paciente y campana de aviso',
    'App Android para el televisor',
    'Implementación y acompañamiento',
  ],
  boton: 'Solicitar información',
}

const SOLO_DIGITURNO: Plan = {
  nombre: 'Solo digiturno',
  etiqueta: 'Plan esencial',
  iconoEtiqueta: Laptop,
  titulo: 'Solo Sistema de',
  resaltado: 'Digiturno',
  descripcion: 'Gestiona el llamado de pacientes de forma ágil y sencilla desde la web.',
  foto: {
    src: '/img/planes/solo-digiturno.webp',
    alt: 'Portátil con el panel de Turnetix y sus módulos',
  },
  destacados: [
    { icono: Desktop, texto: 'Sistema de digiturno completo' },
    { icono: Globe, texto: 'Acceso por web' },
    { icono: GearSix, texto: 'Configuración personalizable' },
    { icono: Headset, texto: 'Capacitación y soporte' },
  ],
  incluye: [
    'Admisiones y gestión de turnos',
    'Citas por profesional y jornada',
    'Panel del médico con PIN y ventanilla',
    'Llamar, repetir llamado y marcar ausentes',
    'Estadísticas, historial y reportes en PDF',
    'Soporte de implementación',
  ],
  boton: 'Conocer este plan',
}

type Celda = true | false | string
const COMPARACION: { funcion: string; tv: Celda; solo: Celda }[] = [
  { funcion: 'Admisiones y registro de turnos', tv: true, solo: true },
  { funcion: 'Citas por profesional, jornada de mañana y tarde', tv: true, solo: true },
  { funcion: 'Panel del médico con PIN y ventanilla', tv: true, solo: true },
  { funcion: 'Llamar, repetir llamado y marcar ausentes', tv: true, solo: true },
  { funcion: 'Servicios, programas y especialidades', tv: true, solo: true },
  { funcion: 'Usuarios, roles y permisos por módulo', tv: true, solo: true },
  { funcion: 'Estadísticas, historial y reportes en PDF', tv: true, solo: true },
  { funcion: 'Pantalla de sala con nombre y consultorio', tv: true, solo: 'En tu pantalla' },
  { funcion: 'Voz por consultorio y campana de aviso', tv: true, solo: 'En tu pantalla' },
  { funcion: 'Grupos de televisores y logo de tu institución', tv: true, solo: 'En tu pantalla' },
  { funcion: 'Televisor para la sala de espera', tv: true, solo: false },
  { funcion: 'App Android instalada en el televisor', tv: true, solo: false },
  { funcion: 'Implementación y acompañamiento', tv: true, solo: true },
]

const VENTAJAS: { icono: Icon; titulo: string; texto: string }[] = [
  { icono: Headset, titulo: 'Acompañamiento', texto: 'Te asesoramos y te guiamos en todo el proceso.' },
  { icono: GearSix, titulo: 'Implementación', texto: 'Puesta en marcha ágil y segura de la solución.' },
  { icono: StackSimple, titulo: 'Escalable', texto: 'Crece con tu institución: suma consultorios y pantallas cuando lo necesites.' },
]

export function SeccionPlanes() {
  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-[#f4f8ff] via-white to-white">
      <div className="mx-auto max-w-[1200px] px-5 py-12 sm:px-8 lg:py-16">
        <div className="text-center">
          <Etiqueta mayusculas>Nuestros planes</Etiqueta>
          <Titulo
            como="h1"
            texto="Planes pensados para tu"
            resaltado="institución"
            className="mt-4 text-[2.2rem] leading-[1.05] sm:text-[3.2rem]"
          />
          <p className="mx-auto mt-4 max-w-[760px] text-lg text-inicio-tinta-suave">
            Turnetix se adapta a las necesidades de hospitales, clínicas, IPS y centros médicos.
          </p>
        </div>

        <div className="mt-12 grid items-stretch gap-6 lg:grid-cols-2">
          <TarjetaPlan plan={DIGITURNO_TV} destacado />
          <TarjetaPlan plan={SOLO_DIGITURNO} />
        </div>

        {/* Comparacion */}
        <div className="mt-16">
          <h2 className="text-center text-2xl font-bold tracking-tight text-inicio-tinta sm:text-3xl">Compara qué incluye cada plan</h2>
          <div className="mt-6 overflow-x-auto rounded-2xl border border-inicio-borde bg-white shadow-[0_20px_50px_-35px_rgba(16,24,40,0.35)]">
            <table className="w-full min-w-[520px] text-left">
              <thead>
                <tr className="bg-[#f4f7fc] text-sm text-inicio-tinta-suave">
                  <th scope="col" className="px-5 py-3.5 font-semibold">
                    Función
                  </th>
                  <th scope="col" className="w-[150px] px-3 py-3.5 text-center font-semibold text-inicio-azul">
                    Digiturno + TV
                  </th>
                  <th scope="col" className="w-[150px] px-3 py-3.5 text-center font-semibold">
                    Solo digiturno
                  </th>
                </tr>
              </thead>
              <tbody>
                {COMPARACION.map((fila) => (
                  <tr key={fila.funcion} className="border-t border-inicio-borde">
                    <th scope="row" className="px-5 py-3 font-medium text-inicio-tinta">
                      {fila.funcion}
                    </th>
                    <td className="bg-inicio-azul-suave/40 px-3 py-3 text-center">
                      <ValorDeCelda valor={fila.tv} />
                    </td>
                    <td className="px-3 py-3 text-center">
                      <ValorDeCelda valor={fila.solo} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-center text-sm text-inicio-tinta-suave">
            «En tu pantalla»: funciona en el televisor o monitor que tu institución ya tiene, abriendo Turnetix en el navegador.
          </p>
        </div>

        {/* Ventajas */}
        <ul className="mt-14 grid gap-4 md:grid-cols-3">
          {VENTAJAS.map(({ icono: Icono, titulo, texto }) => (
            <li key={titulo} className="flex items-start gap-4 rounded-2xl border border-inicio-borde bg-white p-5">
              <span className="grid size-14 shrink-0 place-items-center rounded-xl bg-inicio-azul-suave text-inicio-azul">
                <Icono size={30} />
              </span>
              <div>
                <h3 className="text-lg font-bold text-inicio-tinta">{titulo}</h3>
                <p className="mt-1 leading-relaxed text-inicio-tinta-suave">{texto}</p>
              </div>
            </li>
          ))}
        </ul>

        {/* Ayuda para elegir */}
        <div className="mt-8 flex flex-col items-center gap-5 rounded-2xl bg-gradient-to-r from-[#eaf2fe] to-[#f4f8ff] px-6 py-7 text-center md:flex-row md:text-left">
          <span className="grid size-14 shrink-0 place-items-center rounded-full bg-white text-inicio-azul shadow-sm">
            <ChatsCircle size={30} weight="fill" />
          </span>
          <div className="flex-1">
            <h2 className="text-2xl font-bold tracking-tight text-inicio-tinta">¿No sabes cuál plan elegir?</h2>
            <p className="mt-1 text-inicio-tinta-suave">
              Conversemos sobre tus necesidades y te ayudamos a encontrar la mejor opción para tu institución.
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-3">
            <a
              href={CONTACTO.whatsappEnlace}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-xl bg-[#25d366] px-5 py-3 font-semibold text-white transition-colors hover:bg-[#1ebe5a]"
            >
              <WhatsappLogo size={22} weight="fill" /> WhatsApp
            </a>
            <Link
              href="/contacto"
              className="rounded-xl bg-inicio-azul px-5 py-3 font-semibold text-white transition-colors hover:bg-inicio-azul-hover"
            >
              Hablar con nosotros
            </Link>
          </div>
        </div>
      </div>
    </section>
  )
}

function TarjetaPlan({ plan, destacado = false }: { plan: Plan; destacado?: boolean }) {
  const IconoEtiqueta = plan.iconoEtiqueta
  return (
    <article
      className={`relative flex flex-col overflow-hidden rounded-3xl bg-gradient-to-br from-[#eef5fe] via-white to-[#e7f0ff] p-5 sm:p-7 ${
        destacado
          ? 'border-2 border-inicio-azul shadow-[0_30px_60px_-30px_rgba(5,89,244,0.45)]'
          : 'border border-inicio-borde shadow-[0_24px_50px_-35px_rgba(16,24,40,0.35)]'
      }`}
    >
      <span className="inline-flex w-fit items-center gap-2 rounded-full bg-inicio-azul px-4 py-2 text-base font-semibold text-white">
        <IconoEtiqueta size={22} /> {plan.etiqueta}
      </span>
      <Titulo
        texto={plan.titulo}
        resaltado={plan.resaltado}
        className="mt-4 text-[1.9rem] leading-[1.05] sm:text-[2.4rem]"
      />
      <p className="mt-3 text-lg leading-snug text-inicio-tinta-suave">{plan.descripcion}</p>

      <Image
        src={plan.foto.src}
        alt={plan.foto.alt}
        width={775}
        height={516}
        sizes="(min-width: 1024px) 560px, 100vw"
        className="mt-5 h-auto w-full rounded-2xl"
      />

      <ul className="relative -mt-6 grid grid-cols-2 gap-y-4 rounded-2xl border border-inicio-borde bg-white/95 px-2 py-4 shadow-sm sm:grid-cols-4 sm:divide-x sm:divide-inicio-borde lg:grid-cols-2 lg:divide-x-0 xl:grid-cols-4 xl:divide-x">
        {plan.destacados.map(({ icono: Icono, texto }) => (
          <li key={texto} className="flex flex-col items-center gap-1.5 px-2 text-center text-sm leading-tight text-inicio-tinta">
            <Icono size={30} className="text-inicio-azul" />
            {texto}
          </li>
        ))}
      </ul>

      <hr className="my-6 border-inicio-borde" />

      <ul className="grid flex-1 content-start gap-3">
        {plan.incluye.map((punto) => (
          <li key={punto} className="flex items-start gap-3 text-inicio-tinta">
            <CheckCircle size={24} weight="fill" className="mt-px shrink-0 text-inicio-azul" />
            {punto}
          </li>
        ))}
      </ul>

      <a
        href={enlaceWhatsapp(plan.nombre)}
        target="_blank"
        rel="noopener noreferrer"
        className={`mt-8 inline-flex w-full items-center justify-center gap-2 rounded-xl px-6 py-3.5 text-lg font-semibold transition-colors ${
          destacado
            ? 'bg-inicio-azul text-white shadow-[0_12px_28px_-12px_rgba(5,89,244,0.8)] hover:bg-inicio-azul-hover'
            : 'border-2 border-inicio-azul/70 bg-white text-inicio-azul hover:bg-inicio-azul-suave'
        }`}
      >
        {plan.boton}
      </a>
    </article>
  )
}

function ValorDeCelda({ valor }: { valor: Celda }) {
  if (valor === true) return <CheckCircle size={24} weight="fill" className="mx-auto text-inicio-azul" aria-label="Incluido" />
  if (valor === false) return <Minus size={20} weight="bold" className="mx-auto text-slate-300" aria-label="No incluido" />
  return <span className="whitespace-nowrap rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-inicio-tinta-suave">{valor}</span>
}
