/**
 * Debajo de la demo (SPEC-08): como funciona el digiturno en tres pasos,
 * desde que el paciente llega hasta que lo atienden, y como se conectan los
 * equipos del hospital. Corto a proposito: se lee de un vistazo.
 */
import {
  Armchair,
  CloudCheck,
  Desktop,
  IdentificationBadge,
  Monitor,
  SpeakerHigh,
  Stethoscope,
  WhatsappLogo,
} from '@phosphor-icons/react/dist/ssr'
import type { Icon } from '@phosphor-icons/react'
import { CONTACTO, Etiqueta, Titulo } from './piezas'

const PASOS: { icono: Icon; titulo: string; texto: string }[] = [
  {
    icono: IdentificationBadge,
    titulo: 'Llega y se registra',
    texto: 'En admisiones toman sus datos y le asignan su consultorio.',
  },
  {
    icono: Armchair,
    titulo: 'Espera sentado',
    texto: 'Se sienta tranquilo en la sala. Sin filas y sin preguntar a nadie.',
  },
  {
    icono: SpeakerHigh,
    titulo: 'Lo llaman y pasa',
    texto: 'La pantalla muestra su nombre y consultorio, y una voz lo anuncia.',
  },
]

const EQUIPOS: { icono: Icon; nombre: string; texto: string }[] = [
  { icono: Desktop, nombre: 'Admisiones', texto: 'Registra al paciente' },
  { icono: Stethoscope, nombre: 'Consultorio', texto: 'Llama al paciente' },
  { icono: Monitor, nombre: 'Televisor', texto: 'Lo muestra y lo anuncia' },
]

export function PasoAPasoDelTurno() {
  return (
    <section className="bg-white">
      <div className="mx-auto max-w-[1100px] px-5 py-16 sm:px-8 lg:py-20">
        <div className="text-center">
          <Etiqueta>Paso a paso</Etiqueta>
          <Titulo texto="Así funciona el" resaltado="digiturno" className="mt-4 text-[2rem] leading-tight sm:text-[2.6rem]" />
          <p className="mx-auto mt-3 max-w-[560px] text-lg text-inicio-tinta-suave">Tres pasos, sin filas ni gritos en la sala.</p>
        </div>

        <ol className="relative mt-12 grid gap-10 sm:grid-cols-3 sm:gap-6">
          {/* Linea que une los pasos */}
          <span
            aria-hidden="true"
            className="absolute left-[16.6%] right-[16.6%] top-10 hidden border-t-2 border-dashed border-inicio-azul/30 sm:block"
          />
          {PASOS.map(({ icono: Icono, titulo, texto }, i) => (
            <li key={titulo} className="relative flex flex-col items-center text-center">
              <span className="relative grid size-20 place-items-center rounded-full bg-inicio-azul-suave text-inicio-azul ring-8 ring-white">
                <Icono size={38} weight="duotone" />
                <span className="absolute -right-1 -top-1 grid size-8 place-items-center rounded-full bg-inicio-azul text-sm font-bold text-white ring-4 ring-white">
                  {i + 1}
                </span>
              </span>
              <h3 className="mt-5 text-xl font-bold tracking-tight text-inicio-tinta">{titulo}</h3>
              <p className="mt-2 max-w-[260px] leading-relaxed text-inicio-tinta-suave">{texto}</p>
            </li>
          ))}
        </ol>

        {/* Como se conectan los equipos */}
        <div className="mt-16 rounded-3xl bg-gradient-to-br from-[#eef5fe] to-[#e3eefe] px-5 py-10 sm:px-10">
          <h3 className="text-center text-2xl font-bold tracking-tight text-inicio-tinta">¿Cómo se conectan los equipos?</h3>
          <p className="mx-auto mt-2 max-w-[560px] text-center text-inicio-tinta-suave">
            Todos abren Turnetix en el navegador. Lo que pasa en uno se ve al instante en los demás.
          </p>

          <div className="mt-8 flex flex-col items-center">
            <div className="flex items-center gap-3 rounded-2xl bg-inicio-azul px-6 py-4 text-white shadow-[0_14px_30px_-14px_rgba(5,89,244,0.8)]">
              <CloudCheck size={32} weight="bold" />
              <span>
                <span className="block text-lg font-bold">Turnetix</span>
                <span className="block text-sm text-white/85">Guarda la cola y avisa a todos</span>
              </span>
            </div>
            <span aria-hidden="true" className="h-6 border-l-2 border-dashed border-inicio-azul/40" />
            <ul className="grid w-full max-w-[760px] gap-3 border-t-2 border-dashed border-inicio-azul/30 pt-6 sm:grid-cols-3">
              {EQUIPOS.map(({ icono: Icono, nombre, texto }) => (
                <li key={nombre} className="flex items-center gap-3 rounded-xl bg-white px-4 py-3 ring-1 ring-inicio-borde">
                  <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-inicio-azul-suave text-inicio-azul">
                    <Icono size={22} />
                  </span>
                  <span>
                    <span className="block font-semibold text-inicio-tinta">{nombre}</span>
                    <span className="block text-sm text-inicio-tinta-suave">{texto}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-14 flex flex-col items-center text-center">
          <p className="text-xl font-bold text-inicio-tinta">¿Lo quieres en tu institución?</p>
          <a
            href={CONTACTO.whatsappEnlace}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 inline-flex items-center gap-3 rounded-xl bg-[#25d366] px-6 py-3.5 text-lg font-bold text-white shadow-[0_14px_30px_-14px_rgba(37,211,102,0.9)] transition-colors hover:bg-[#1ebe5a]"
          >
            <WhatsappLogo size={26} weight="fill" /> Escríbenos por WhatsApp
          </a>
          <p className="mt-3 text-sm text-inicio-tinta-suave">
            {CONTACTO.whatsappVisible} ·{' '}
            <a href={CONTACTO.correoEnlace} target="_blank" rel="noopener noreferrer" className="text-inicio-azul hover:underline">
              {CONTACTO.correo}
            </a>
          </p>
        </div>
      </div>
    </section>
  )
}
