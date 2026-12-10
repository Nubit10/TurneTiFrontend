/**
 * Integraciones (SPEC-10): sistema de salud de la institucion -> Turnetix ->
 * consultorio y televisor. Salud Plus es el ejemplo ya integrado; el bloque
 * deja claro que Turnetix se integra con cualquier otro sistema (pedido del
 * dueño, 7-dic-2026).
 *
 * Lo que dice es lo que hace la integracion (anexo tecnico del hospital):
 * Turnetix LEE la agenda del dia y la llegada del paciente, en solo lectura.
 * Salud Plus sigue llevando citas, admision, historia clinica y facturacion.
 */
import Image from 'next/image'
import {
  ArrowDown,
  ArrowsLeftRight,
  CheckCircle,
  Database,
  Stethoscope,
  Television,
  WhatsappLogo,
} from '@phosphor-icons/react/dist/ssr'
import { LogoMini } from '../piezas'
import { LOGO_SALUD_PLUS } from './datos'

const GARANTIAS = [
  'Solo lectura: no creamos, cambiamos ni borramos nada en tu sistema.',
  'Sin información clínica: la historia clínica se queda donde está.',
  'Sin doble digitación: la cita y la llegada se registran una sola vez.',
  'Si tu sistema reprograma o cancela una cita, la sala de espera lo refleja.',
]

const TIPOS = [
  {
    estado: 'Integrado',
    titulo: 'Salud Plus',
    texto: 'Integración desarrollada con el sistema que usa la ESE Hospital San Rafael de Chinú.',
  },
  {
    estado: 'A la medida',
    titulo: 'El sistema de tu institución',
    texto:
      '¿Usas otro software de historia clínica, citas o facturación? Revisamos cómo entrega la información y construimos la conexión.',
  },
]

/** WhatsApp con el mensaje ya escrito para pedir una integracion. */
const ENLACE_INTEGRACION = `https://wa.me/573205685222?text=${encodeURIComponent(
  'Hola, quiero saber si Turnetix se puede integrar con el sistema de salud de mi institución.',
)}`

function MarcaSaludPlus() {
  return (
    <Image
      src={LOGO_SALUD_PLUS.src}
      alt="Salud Plus"
      width={LOGO_SALUD_PLUS.ancho}
      height={LOGO_SALUD_PLUS.alto}
      className="h-auto w-[150px]"
    />
  )
}

/**
 * Una fila del esquema: marca a la izquierda, con ancho fijo para que el logo
 * de Salud Plus (300x55, muy apaisado) se lea bien, y que hace a la derecha.
 */
function Nodo({ children, titulo, pie }: { children: React.ReactNode; titulo: string; pie: string }) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-2xl border border-inicio-borde bg-white p-5 text-center shadow-[0_14px_36px_-26px_rgba(24,23,53,0.45)] sm:flex-row sm:text-left">
      <div className="flex min-h-14 w-[190px] shrink-0 flex-col items-center justify-center gap-1.5 rounded-xl bg-[#f5f8fe] px-2 py-2">
        {children}
      </div>
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-inicio-azul">{titulo}</p>
        <p className="mt-0.5 font-semibold leading-snug text-inicio-tinta">{pie}</p>
      </div>
    </div>
  )
}

function Flecha({ texto }: { texto: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-1 text-inicio-azul sm:justify-start sm:pl-[83px]">
      <ArrowDown size={22} weight="bold" />
      <span className="text-xs font-semibold uppercase tracking-wide">{texto}</span>
    </div>
  )
}

export function BloqueIntegraciones() {
  return (
    // Azul claro (pedido del dueño, 7-dic-2026): el azul oscuro se veia muy subido.
    <div className="relative overflow-hidden bg-gradient-to-br from-[#eaf2fe] via-[#e3edfd] to-[#d6e6fd] text-inicio-tinta">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-40 -top-40 size-[520px] rounded-full bg-white/60 blur-3xl"
      />
      <div className="relative mx-auto grid max-w-[1200px] gap-12 px-5 py-16 sm:px-8 lg:grid-cols-[1fr_1.1fr] lg:items-center lg:py-20">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-1.5 text-sm font-semibold text-inicio-azul">
            <ArrowsLeftRight size={16} weight="bold" /> Integraciones
          </span>
          <h2 className="mt-5 text-3xl font-extrabold tracking-[-0.035em] sm:text-[2.6rem] sm:leading-[1.08]">
            Nos integramos con el sistema de salud que <span className="text-inicio-azul">ya usas</span>
          </h2>
          <p className="mt-5 text-lg leading-relaxed text-inicio-tinta-suave">
            Cada institución lleva sus citas, la admisión, la historia clínica y la facturación en su propio sistema de
            información. Turnetix se conecta a ese sistema para leer la agenda del día y saber quién llegó, y lo convierte
            en turnos, llamados y anuncios en la sala de espera.{' '}
            <strong className="font-semibold text-inicio-tinta">
              Ya estamos integrados con Salud Plus, y nos integramos con cualquier otro sistema de salud.
            </strong>
          </p>
          <ul className="mt-6 grid gap-3 sm:grid-cols-2">
            {TIPOS.map((t, n) => (
              <li
                key={t.titulo}
                className={`rounded-2xl border bg-white p-4 shadow-[0_14px_36px_-28px_rgba(24,23,53,0.45)] ${
                  n === 0 ? 'border-[#c9dbf7]' : 'border-2 border-dashed border-inicio-azul/50'
                }`}
              >
                <span
                  className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    n === 0 ? 'bg-[#dcfce7] text-[#166534]' : 'bg-inicio-azul-suave text-inicio-azul'
                  }`}
                >
                  {t.estado}
                </span>
                <p className="mt-2 font-bold text-inicio-tinta">{t.titulo}</p>
                <p className="mt-1 text-sm leading-relaxed text-inicio-tinta-suave">{t.texto}</p>
              </li>
            ))}
          </ul>
          <ul className="mt-7 space-y-3">
            {GARANTIAS.map((g) => (
              <li key={g} className="flex gap-3 text-inicio-tinta">
                <CheckCircle size={22} weight="fill" className="mt-0.5 shrink-0 text-[#16a34a]" />
                <span>{g}</span>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <div className="flex flex-col gap-2 rounded-3xl bg-white/55 p-4 ring-1 ring-[#c9dbf7] backdrop-blur sm:p-6">
            <Nodo titulo="Tu sistema de salud" pie="Citas, admisión e historia clínica">
              <MarcaSaludPlus />
              <span className="rounded-full bg-inicio-azul-suave px-2.5 py-0.5 text-[11px] font-semibold text-inicio-azul">
                u otro sistema
              </span>
            </Nodo>
            <Flecha texto="Turnetix lee la agenda" />
            <Nodo titulo="Turnetix" pie="Turnos, filas y llamados">
              <LogoMini alto={30} />
            </Nodo>
            <Flecha texto="Y la muestra" />
            <Nodo titulo="En la institución" pie="Consultorio y sala de espera">
              <span className="flex gap-3 text-inicio-azul">
                <Stethoscope size={32} />
                <Television size={32} />
              </span>
            </Nodo>
          </div>

          <div className="mt-6 flex flex-col gap-4 rounded-2xl bg-gradient-to-r from-inicio-azul to-[#3b82f6] p-5 text-white shadow-[0_18px_40px_-24px_rgba(5,89,244,0.7)] sm:flex-row sm:items-center">
            <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-white/15">
              <Database size={26} />
            </span>
            <div className="flex-1">
              <p className="font-bold">¿Tu institución usa otro sistema?</p>
              <p className="mt-0.5 text-sm text-white/85">
                También nos integramos con él. Cuéntanos cuál usas y te decimos cómo lo conectamos.
              </p>
            </div>
            <a
              href={ENLACE_INTEGRACION}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-inicio-tinta transition-colors hover:bg-[#e7f0ff] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <WhatsappLogo size={18} weight="fill" className="text-[#16a34a]" /> Consultar
            </a>
          </div>
        </div>
      </div>
      {/* Etiqueta clara para lectores de pantalla: el esquema es decorativo. */}
      <p className="sr-only">
        Flujo: el sistema de salud de la institución, por ejemplo Salud Plus u otro, guarda la cita y la llegada;
        Turnetix las lee y las muestra en el consultorio y en el televisor de la sala de espera.
      </p>
    </div>
  )
}
