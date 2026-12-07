/**
 * Seccion "Sobre nosotros" (SPEC-06): portada con el equipo de salud,
 * valores, mision y vision.
 */
import Image from 'next/image'
import { Eye, Handshake, ShieldCheck, Target, UsersThree } from '@phosphor-icons/react/dist/ssr'
import { Titulo } from './piezas'

const VALORES = [
  { icono: Handshake, titulo: 'Compromiso', texto: 'Con una atención en salud más ágil, humana y de calidad.' },
  { icono: ShieldCheck, titulo: 'Confianza', texto: 'Tecnología segura, estable y alineada a las necesidades del sector salud.' },
  {
    icono: UsersThree,
    titulo: 'Cercanía',
    texto: 'Trabajamos de la mano con las instituciones para entender y resolver sus retos.',
  },
]

const PROPOSITO = [
  {
    icono: Target,
    titulo: 'Misión',
    texto:
      'Desarrollar y ofrecer soluciones tecnológicas que optimicen la gestión de la atención en salud, mejorando la experiencia de pacientes, profesionales y administradores.',
  },
  {
    icono: Eye,
    titulo: 'Visión',
    texto:
      'Ser una plataforma de referencia en la gestión de la atención en salud en Colombia, reconocida por su innovación, confiabilidad y aporte a instituciones más eficientes y humanas.',
  },
]

const TARJETA =
  'rounded-2xl border border-inicio-borde bg-white p-6 shadow-[0_10px_30px_-22px_rgba(24,23,53,0.35)] transition-transform duration-200 hover:-translate-y-1'

export function SeccionNosotros() {
  return (
    <section id="nosotros" className="scroll-mt-[72px]">
      <div className="relative overflow-hidden bg-gradient-to-b from-[#eaf2fe] to-[#f4f8ff]">
        <div className="absolute inset-y-0 right-0 hidden w-[56%] xl:block">
          <Image
            src="/img/inicio/equipo-salud.webp"
            alt="Equipo de salud: una enfermera, un médico y una médica sonrientes en un pasillo del hospital."
            fill
            sizes="56vw"
            className="object-cover object-center"
          />
          <div className="absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-[#eef4fe] to-transparent" />
        </div>
        <div className="relative mx-auto max-w-[1200px] px-5 py-14 sm:px-8 xl:min-h-[400px] lg:py-16">
          <div className="max-w-[500px]">
            <Titulo
              texto="Tecnología al servicio"
              resaltado="de la salud"
              className="text-[2.4rem] leading-[1.05] sm:text-[3.2rem]"
            />
            <p className="mt-5 text-lg leading-relaxed text-inicio-tinta-suave">
              En Turnetix desarrollamos soluciones tecnológicas que organizan la atención, mejoran la experiencia del
              paciente y fortalecen la operación en las instituciones de salud.
            </p>
          </div>
          <div className="relative mt-10 aspect-[788/388] overflow-hidden rounded-2xl xl:hidden">
            <Image src="/img/inicio/equipo-salud.webp" alt="" fill sizes="100vw" className="object-cover" />
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-[1200px] px-5 py-14 sm:px-8">
        <Titulo texto="Nuestros valores" className="text-3xl sm:text-[2.4rem]" />
        <ul className="mt-8 grid gap-5 md:grid-cols-3">
          {VALORES.map(({ icono: Icono, titulo, texto }) => (
            <li key={titulo} className={TARJETA}>
              <Icono size={42} className="text-inicio-azul" />
              <h3 className="mt-3 text-2xl font-bold tracking-tight text-inicio-tinta">{titulo}</h3>
              <p className="mt-2 leading-relaxed text-inicio-tinta-suave">{texto}</p>
            </li>
          ))}
        </ul>
        <ul className="mt-5 grid gap-5 md:grid-cols-2">
          {PROPOSITO.map(({ icono: Icono, titulo, texto }) => (
            <li key={titulo} className={TARJETA}>
              <Icono size={42} className="text-inicio-azul" />
              <h3 className="mt-3 text-2xl font-bold tracking-tight text-inicio-tinta">{titulo}</h3>
              <p className="mt-2 leading-relaxed text-inicio-tinta-suave">{texto}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
