/**
 * Pagina "Sobre nosotros" (SPEC-10): quienes somos, instituciones que usan
 * Turnetix (cinta animada), historia, lo que nos distingue, integracion con
 * Salud Plus, como trabajamos, mision y vision, y cierre con contacto.
 *
 * Textos y lista de instituciones en `nosotros/datos.ts`.
 */
import Image from 'next/image'
import {
  ArrowsLeftRight,
  Browsers,
  Eye,
  Handshake,
  Headset,
  Lightbulb,
  LockKey,
  SealCheck,
  ShieldCheck,
  Target,
} from '@phosphor-icons/react/dist/ssr'
import { BandaDeContacto, Etiqueta, Titulo } from './piezas'
import { BloqueIntegraciones } from './nosotros/BloqueIntegraciones'
import { CintaDeInstituciones } from './nosotros/CintaDeInstituciones'
import { HISTORIA, PROCESO } from './nosotros/datos'

const SOMBRA = 'shadow-[0_10px_30px_-22px_rgba(24,23,53,0.35)]'

const DATOS = [
  { valor: '2026', texto: 'Año en que nacimos' },
  { valor: '100 %', texto: 'Web, desde el navegador' },
  { valor: '0', texto: 'Programas por instalar' },
]

const DISTINGUE = [
  {
    icono: Browsers,
    titulo: 'Plataforma 100 % web',
    texto:
      'Se entra desde cualquier computador, tablet o celular con un navegador. Sin instalar programas ni depender de un equipo en particular.',
  },
  {
    icono: ArrowsLeftRight,
    titulo: 'Integración con tus sistemas',
    texto:
      'Ya estamos integrados con Salud Plus y nos integramos con cualquier otro sistema de salud que use tu institución.',
  },
  {
    icono: Headset,
    titulo: 'Soporte especializado',
    texto:
      'Un equipo que conoce el sistema y la operación del hospital te acompaña en la implementación y en el día a día.',
  },
  {
    icono: LockKey,
    titulo: 'Seguridad',
    texto:
      'Acceso con usuario y permisos por rol, cierre de sesión por inactividad y credenciales que nunca quedan expuestas en el navegador.',
  },
]

const PRINCIPIOS = [
  {
    icono: Lightbulb,
    titulo: 'Innovación',
    texto: 'Llevamos a la sala de espera tecnología simple y moderna, pensada para el ritmo real de un hospital.',
  },
  {
    icono: SealCheck,
    titulo: 'Confiabilidad',
    texto: 'Un sistema estable, que responde en la jornada más ocupada y no deja a ningún paciente sin llamar.',
  },
  {
    icono: Handshake,
    titulo: 'Compromiso',
    texto: 'Trabajamos de la mano con cada institución: escuchamos, ajustamos y seguimos presentes después de la entrega.',
  },
  {
    icono: ShieldCheck,
    titulo: 'Seguridad',
    texto: 'Cuidamos la información de pacientes e instituciones: solo se ve y se usa lo necesario para atender.',
  },
]

const PROPOSITO = [
  {
    icono: Target,
    titulo: 'Misión',
    texto:
      'Desarrollar soluciones tecnológicas que organicen la atención en salud, mejorando la experiencia de pacientes, profesionales y administradores.',
  },
  {
    icono: Eye,
    titulo: 'Visión',
    texto:
      'Ser la plataforma de referencia en gestión de turnos y atención en salud en Colombia, reconocida por su innovación, confiabilidad y cercanía.',
  },
]

function Encabezado({
  etiqueta,
  texto,
  resaltado,
  descripcion,
}: {
  etiqueta: string
  texto: string
  resaltado?: string
  descripcion?: string
}) {
  return (
    <div className="mx-auto max-w-[720px] text-center">
      <Etiqueta>{etiqueta}</Etiqueta>
      <Titulo texto={texto} resaltado={resaltado} className="mt-4 text-3xl leading-tight sm:text-[2.6rem]" />
      {descripcion ? <p className="mt-4 text-lg leading-relaxed text-inicio-tinta-suave">{descripcion}</p> : null}
    </div>
  )
}

function Portada() {
  return (
    <div className="relative overflow-hidden bg-gradient-to-b from-[#eaf2fe] to-[#f4f8ff]">
      <div className="relative mx-auto grid max-w-[1200px] items-center gap-10 px-5 py-14 sm:px-8 lg:grid-cols-[1.05fr_1fr] lg:py-20">
        <div className="animate-fade-up">
          <Etiqueta>Sobre nosotros · Desde 2026</Etiqueta>
          <Titulo
            como="h1"
            texto="Tecnología que ordena"
            resaltado="la atención en salud"
            className="mt-5 text-[2.4rem] leading-[1.05] sm:text-[3.3rem]"
          />
          <p className="mt-5 max-w-[540px] text-lg leading-relaxed text-inicio-tinta-suave">
            Somos <strong className="font-semibold text-inicio-tinta">Turnetix</strong>, una solución de{' '}
            <strong className="font-semibold text-inicio-tinta">Nubitech</strong>. Nacimos en 2026 desarrollando el
            sistema de turnos de la ESE Hospital San Rafael de Chinú, y hoy ayudamos a las instituciones de salud a
            organizar admisiones, consultorios y salas de espera desde una sola plataforma web.
          </p>
          <dl className="mt-8 grid max-w-[520px] grid-cols-3 gap-3">
            {DATOS.map((d) => (
              <div key={d.texto} className={`rounded-2xl border border-inicio-borde bg-white px-4 py-3 ${SOMBRA}`}>
                <dt className="sr-only">{d.texto}</dt>
                <dd className="text-2xl font-extrabold tracking-tight text-inicio-azul sm:text-3xl">{d.valor}</dd>
                <dd className="mt-0.5 text-xs leading-snug text-inicio-tinta-suave sm:text-sm">{d.texto}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="relative animate-fade-in">
          <div className="relative aspect-[788/560] overflow-hidden rounded-[28px] shadow-[0_30px_60px_-30px_rgba(5,89,244,0.45)]">
            <Image
              src="/img/inicio/equipo-salud.webp"
              alt="Equipo de salud: una enfermera, un médico y una médica sonrientes en un pasillo del hospital."
              fill
              priority
              sizes="(min-width: 1024px) 560px, 100vw"
              className="object-cover"
            />
          </div>
          <div
            className={`absolute -bottom-5 left-4 flex items-center gap-3 rounded-2xl border border-inicio-borde bg-white px-4 py-3 sm:left-[-24px] ${SOMBRA}`}
          >
            <span className="grid size-10 place-items-center rounded-xl bg-inicio-azul-suave text-inicio-azul">
              <Headset size={22} />
            </span>
            <div>
              <p className="text-sm font-bold text-inicio-tinta">Soporte cercano</p>
              <p className="text-xs text-inicio-tinta-suave">Te acompañamos en cada etapa</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function Historia() {
  return (
    <div className="mx-auto max-w-[1200px] px-5 py-16 sm:px-8 lg:py-20">
      <Encabezado
        etiqueta="Nuestra historia"
        texto="Nacimos dentro de"
        resaltado="un hospital"
        descripcion="Turnetix no se diseñó en una oficina: se construyó escuchando a quienes atienden y esperan todos los días."
      />
      <ol className="relative mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
        <span
          aria-hidden="true"
          className="absolute left-0 right-0 top-[11px] hidden h-0.5 bg-gradient-to-r from-inicio-azul/10 via-inicio-azul/40 to-inicio-azul/10 lg:block"
        />
        {HISTORIA.map((h, n) => (
          <li key={h.titulo} className="relative">
            {/* El punto de la linea de tiempo solo tiene sentido con la linea (escritorio). */}
            <span className="relative z-10 hidden size-6 place-items-center rounded-full bg-inicio-azul ring-4 ring-white lg:grid">
              <span className="size-2 rounded-full bg-white" />
            </span>
            <div className={`h-full lg:mt-4 lg:h-[calc(100%-2.5rem)] rounded-2xl border border-inicio-borde bg-white p-5 ${SOMBRA}`}>
              <p className="text-sm font-semibold text-inicio-azul">
                {String(n + 1).padStart(2, '0')} · {h.cuando}
              </p>
              <h3 className="mt-1.5 text-xl font-bold tracking-tight text-inicio-tinta">{h.titulo}</h3>
              <p className="mt-2 leading-relaxed text-inicio-tinta-suave">{h.texto}</p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  )
}

function LoQueNosDistingue() {
  return (
    <div className="bg-inicio-fondo/60">
      <div className="mx-auto max-w-[1200px] px-5 py-16 sm:px-8 lg:py-20">
        <Encabezado etiqueta="Por qué Turnetix" texto="Lo que nos" resaltado="distingue" />
        <ul className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {DISTINGUE.map(({ icono: Icono, titulo, texto }) => (
            <li
              key={titulo}
              className={`group rounded-2xl border border-inicio-borde bg-white p-6 transition duration-200 hover:-translate-y-1 hover:border-[#bcd2f7] motion-reduce:hover:translate-y-0 ${SOMBRA}`}
            >
              <span className="grid size-12 place-items-center rounded-xl bg-inicio-azul-suave text-inicio-azul transition-colors group-hover:bg-inicio-azul group-hover:text-white">
                <Icono size={26} />
              </span>
              <h3 className="mt-4 text-lg font-bold tracking-tight text-inicio-tinta">{titulo}</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-inicio-tinta-suave">{texto}</p>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

function ComoTrabajamos() {
  return (
    <div className="mx-auto max-w-[1200px] px-5 py-16 sm:px-8 lg:py-20">
      <Encabezado
        etiqueta="Cómo trabajamos"
        texto="Del primer contacto al"
        resaltado="acompañamiento diario"
        descripcion="Un proceso claro, con el mismo equipo de principio a fin."
      />
      <ol className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
        {PROCESO.map((p, n) => (
          <li key={p.titulo} className={`relative rounded-2xl border border-inicio-borde bg-white p-6 ${SOMBRA}`}>
            <span className="text-4xl font-extrabold tracking-tight text-inicio-azul/20">
              {String(n + 1).padStart(2, '0')}
            </span>
            <h3 className="mt-2 text-lg font-bold tracking-tight text-inicio-tinta">{p.titulo}</h3>
            <p className="mt-2 text-[15px] leading-relaxed text-inicio-tinta-suave">{p.texto}</p>
          </li>
        ))}
      </ol>

      <h3 className="mt-16 text-center text-2xl font-extrabold tracking-tight text-inicio-tinta">
        Los principios que nos guían
      </h3>
      <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {PRINCIPIOS.map(({ icono: Icono, titulo, texto }) => (
          <li key={titulo} className="flex gap-4 rounded-2xl bg-inicio-fondo/70 p-5">
            <Icono size={30} className="mt-0.5 shrink-0 text-inicio-azul" />
            <div>
              <h4 className="font-bold text-inicio-tinta">{titulo}</h4>
              <p className="mt-1 text-[15px] leading-relaxed text-inicio-tinta-suave">{texto}</p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}

function Proposito() {
  return (
    <div className="mx-auto max-w-[1200px] px-5 pb-16 sm:px-8">
      <ul className="grid gap-5 md:grid-cols-2">
        {PROPOSITO.map(({ icono: Icono, titulo, texto }) => (
          <li
            key={titulo}
            className={`flex gap-5 rounded-2xl border border-inicio-borde bg-gradient-to-br from-white to-[#f4f8ff] p-6 sm:p-8 ${SOMBRA}`}
          >
            <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-inicio-azul text-white">
              <Icono size={30} />
            </span>
            <div>
              <h3 className="text-2xl font-bold tracking-tight text-inicio-tinta">{titulo}</h3>
              <p className="mt-2 leading-relaxed text-inicio-tinta-suave">{texto}</p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function SeccionNosotros() {
  return (
    <section id="nosotros" className="scroll-mt-[72px]">
      <Portada />

      <CintaDeInstituciones />

      <Historia />
      <LoQueNosDistingue />
      <BloqueIntegraciones />
      <ComoTrabajamos />
      <Proposito />
      <BandaDeContacto texto="Te mostramos Turnetix funcionando y te contamos cómo lo conectamos con tu sistema de información." />
    </section>
  )
}
