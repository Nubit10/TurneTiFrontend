/**
 * Franja de aliados (SPEC-10): hospitales, IPS y EPS que usan Turnetix.
 *
 * Estilo de agentsapp.ar, "Clientes que confían en nosotros" (pedido del
 * dueño, 8-dic-2026): fondo blanco, título centrado en gris y una fila de
 * logos en gris que toman su color al pasar el mouse. Solo el logo, sin
 * nombre (el nombre va en el `alt` y en el `title`).
 *
 * Hasta `MAXIMO_QUIETOS` logos la fila queda quieta y centrada. Con más, se
 * desliza sin parar como en la referencia: la lista va dos veces y la pista
 * corre la mitad de su ancho, así la vuelta empalma sin salto. Se pausa al
 * pasar el mouse y queda quieta con "reducir movimiento".
 *
 * Agregar un aliado es agregar una linea a `INSTITUCIONES` (`datos.ts`).
 */
import Image from 'next/image'
import { INSTITUCIONES, type Institucion } from './datos'

/** Logos que caben quietos en una fila de escritorio. */
const MAXIMO_QUIETOS = 5
/** Segundos que tarda cada logo en cruzar: con más aliados, más larga la vuelta. */
const SEGUNDOS_POR_ALIADO = 4
/** Alto del logo en escritorio (`h-24`). */
const ALTO_LOGO = 96

function Logo({ institucion }: { institucion: Institucion }) {
  return (
    <div title={institucion.nombre} className="flex h-20 w-[140px] shrink-0 items-center justify-center px-2 sm:h-24 sm:w-[170px]">
      {institucion.logo ? (
        <Image
          src={institucion.logo}
          alt={institucion.nombre}
          width={Math.round(ALTO_LOGO * (institucion.proporcion ?? 1))}
          height={ALTO_LOGO}
          className="max-h-full w-auto max-w-full object-contain mix-blend-multiply grayscale-[95%] transition-all duration-300 hover:grayscale-0"
        />
      ) : (
        <span className="grid size-16 place-items-center rounded-full border-2 border-gray-300 text-xl font-extrabold text-gray-500 sm:size-20">
          {institucion.iniciales}
        </span>
      )}
    </div>
  )
}

export function CintaDeInstituciones({ titulo = 'Instituciones que confían en nosotros' }: { titulo?: string }) {
  const seDesliza = INSTITUCIONES.length > MAXIMO_QUIETOS

  return (
    <section aria-labelledby="titulo-aliados" className="bg-white px-4 py-10 sm:py-12">
      <h3 id="titulo-aliados" className="mb-6 text-center text-lg font-semibold text-gray-600 sm:text-xl">
        {titulo}
      </h3>

      {seDesliza ? (
        <div className="group mx-auto max-w-6xl overflow-hidden">
          <ul className="sr-only">
            {INSTITUCIONES.map((i) => (
              <li key={i.nombre}>{i.nombre}</li>
            ))}
          </ul>
          <div
            aria-hidden="true"
            style={{ animationDuration: `${SEGUNDOS_POR_ALIADO * INSTITUCIONES.length}s` }}
            className="flex w-max animate-logos-desliza group-hover:[animation-play-state:paused] motion-reduce:animate-none"
          >
            {[...INSTITUCIONES, ...INSTITUCIONES].map((institucion, n) => (
              <Logo key={`${institucion.nombre}-${n}`} institucion={institucion} />
            ))}
          </div>
        </div>
      ) : (
        <ul className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-6 gap-y-4">
          {INSTITUCIONES.map((institucion) => (
            <li key={institucion.nombre}>
              <Logo institucion={institucion} />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
