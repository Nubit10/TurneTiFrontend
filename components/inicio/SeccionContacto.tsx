/**
 * Seccion "Contactanos" (SPEC-06, D-1 resuelta el 6-dic-2026): sin
 * formulario. El visitante escribe por WhatsApp o al correo de Turnetix.
 */
import { CalendarBlank, EnvelopeSimple, Headset, WhatsappLogo } from '@phosphor-icons/react/dist/ssr'
import { CONTACTO, Etiqueta, Titulo } from './piezas'

const AYUDAS = [
  {
    icono: CalendarBlank,
    titulo: 'Solicita una demostración',
    texto: 'Te mostramos la plataforma y sus módulos de acuerdo a tus necesidades.',
  },
  {
    icono: Headset,
    titulo: 'Soporte y acompañamiento',
    texto: 'Nuestro equipo te orienta en la implementación y uso de la plataforma.',
  },
]

export function SeccionContacto() {
  return (
    <section id="contacto" className="relative scroll-mt-[72px] overflow-hidden bg-gradient-to-b from-[#f4f8ff] to-[#eaf2fe]">
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-32 w-full text-[#dfeafc]"
        viewBox="0 0 1440 128"
        preserveAspectRatio="none"
      >
        <path fill="currentColor" d="M0 60C260 0 520 10 760 50s460 50 680 0v78H0z" />
      </svg>

      <div className="relative mx-auto grid max-w-[1200px] grid-cols-1 items-start gap-10 px-5 py-16 sm:px-8 lg:grid-cols-[1fr_1.15fr] lg:pb-24">
        <div>
          <Etiqueta>Contáctanos</Etiqueta>
          <Titulo
            texto="Hablemos de"
            resaltado="tu institución"
            className="mt-5 text-[2.4rem] leading-[1.05] sm:text-[3.2rem]"
          />
          <p className="mt-5 max-w-[460px] text-lg leading-relaxed text-inicio-tinta-suave">
            Conoce cómo Turnetix puede ayudarte a organizar y optimizar la atención en tu institución de salud.
          </p>
          <ul className="mt-8 space-y-6">
            {AYUDAS.map(({ icono: Icono, titulo, texto }) => (
              <li key={titulo} className="flex gap-4">
                <span className="grid size-14 shrink-0 place-items-center rounded-xl bg-inicio-azul-suave text-inicio-azul">
                  <Icono size={30} />
                </span>
                <div>
                  <h3 className="text-xl font-bold tracking-tight text-inicio-tinta">{titulo}</h3>
                  <p className="mt-1 leading-relaxed text-inicio-tinta-suave">{texto}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-3xl border border-white bg-white/95 p-6 shadow-[0_24px_60px_-30px_rgba(24,23,53,0.35)] sm:p-8">
          <h3 className="text-2xl font-bold tracking-tight text-inicio-tinta sm:text-3xl">Contáctanos</h3>
          <p className="mt-2 text-inicio-tinta-suave">Escríbenos y te mostramos Turnetix funcionando en tu institución.</p>

          <a
            href={CONTACTO.whatsappEnlace}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-7 flex items-center gap-4 rounded-2xl bg-[#25d366] px-5 py-4 text-white shadow-[0_14px_30px_-14px_rgba(37,211,102,0.9)] transition-colors hover:bg-[#1ebe5a]"
          >
            <WhatsappLogo size={40} weight="fill" className="shrink-0" />
            <span>
              <span className="block text-lg font-bold">Escríbenos por WhatsApp</span>
              <span className="block text-white/90">{CONTACTO.whatsappVisible}</span>
            </span>
          </a>

          <a
            href={CONTACTO.correoEnlace}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 flex items-center gap-4 rounded-2xl border border-inicio-borde bg-white px-5 py-4 transition-colors hover:border-inicio-azul/40"
          >
            <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-inicio-azul-suave text-inicio-azul">
              <EnvelopeSimple size={26} />
            </span>
            <span className="min-w-0">
              <span className="block font-bold text-inicio-tinta">Correo electrónico</span>
              <span className="block break-all text-inicio-azul">{CONTACTO.correo}</span>
            </span>
          </a>
        </div>
      </div>
    </section>
  )
}
