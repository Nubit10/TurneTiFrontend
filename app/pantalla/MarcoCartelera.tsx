'use client'

/**
 * Lo que rodea a la tabla de la CARTELERA: la fotografia de fondo, la cabecera
 * con la marca, la hora y los mandos, y la banda azul del pie con el mensaje
 * institucional y los avisos. Aqui no se decide nada de turnos.
 *
 * Todo se mide en `rem`/`vmin`, que en el televisor escalan con la pantalla
 * (ver `html:has([data-pantalla-tv])` en globals.css): en un 4K la cabecera y
 * el pie crecen igual que los turnos, en vez de quedarse como sellos.
 */
import type { CSSProperties, ReactNode } from 'react'
import { Clock, HandHeart, UsersThree } from '@phosphor-icons/react/dist/ssr'
import { Isotipo, LEMA_INSTITUCION, NOMBRE_INSTITUCION } from '@/components/brand/Marca'
import { encuadreDelFondo, rutaDelFondo, type Encuadre } from '@/lib/turnos/fondo-pantalla'
import { AZUL_MEDIO, AZUL_PROFUNDO, FONDO_AZUL } from './colores-cartelera'

/**
 * La fotografia de fondo, a toda la pantalla y NITIDA. La imagen es la que
 * guarda la configuracion (`fondoPantalla`); sin ella, fondo liso.
 *
 * SE VE DE VERDAD. El hospital sube fotos para sus eventos y para cada dia, y
 * antes iban detras de un velo blanco del 70-80 % y desenfocadas: casi no se
 * distinguian. Ahora la foto va limpia, y el velo solo esta donde hay texto
 * suelto encima de ella: una franja clara arriba (el nombre del hospital y la
 * hora) y otra abajo (el pie). La tabla de turnos no depende de la foto: va en
 * su propio panel blanco casi opaco, asi que se lee igual con cualquier imagen.
 *
 * El valor guardado NO es la ruta de la imagen: "" es la foto del hospital,
 * "ninguno" es fondo liso y una foto de la galeria se pide ajustada al
 * televisor. Lo traduce `rutaDelFondo`, siempre. Antes se pintaba tal cual:
 * al volver a la foto del hospital la sala se quedaba sin imagen, y "sin
 * fondo" pedia una imagen llamada "ninguno".
 */
export function FotoCartelera({ ruta }: { ruta: string }) {
  const imagen = rutaDelFondo(ruta)
  if (!imagen) return null
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {/* La llave es la imagen: al cambiarla, el elemento se rehace y no se
          queda un instante pintando la anterior. */}
      {/* eslint-disable-next-line @next/next/no-img-element -- ruta configurable por el administrador */}
      <img key={imagen} src={imagen} alt="" className="h-full w-full object-cover" style={estiloDeEncuadre(encuadreDelFondo(ruta))} />
      {/* Un tinte muy suave para que la foto acompañe y no grite. */}
      <div className="absolute inset-0 bg-white/15" />
      {/* Franja clara arriba: el nombre del hospital va directo sobre la foto. */}
      <div className="absolute inset-x-0 top-0 h-[22%] bg-gradient-to-b from-white/85 via-white/45 to-transparent" />
      {/* Y abajo, bajo el pie. */}
      <div className="absolute inset-x-0 bottom-0 h-[14%] bg-gradient-to-t from-[#EEF4FB]/80 to-transparent" />
    </div>
  )
}

/**
 * El encuadre elegido en Pantalla (ver `Encuadre`): que punto de la foto queda
 * al centro y cuanto se acerca. El acercamiento crece desde ese mismo punto,
 * asi que lo que se eligio sigue al centro. Lo usan el televisor y la vista
 * previa del panel, para que se vea exactamente igual.
 */
export function estiloDeEncuadre(encuadre: Encuadre): CSSProperties {
  const origen = `${encuadre.x}% ${encuadre.y}%`
  return {
    objectPosition: origen,
    transformOrigin: origen,
    transform: encuadre.zoom === 1 ? undefined : `scale(${encuadre.zoom})`,
  }
}

/**
 * La cabecera: la marca del hospital a la izquierda y, a la derecha, en una
 * tarjeta clara, el lema, la hora con la fecha y los mandos del televisor. Lo
 * decorativo se esconde en pantallas angostas; la hora y los mandos NUNCA: son
 * lo que se toca, y el aviso de sonido no puede quedar fuera de la pantalla.
 */
export function CabeceraCartelera({ hora, fecha, controles }: { hora: string | null; fecha: string | null; controles: ReactNode }) {
  return (
    <header className="relative z-10 flex shrink-0 items-center justify-between gap-6 px-[2.5vmin] py-[1.1vmin]">
      <div className="flex min-w-0 items-center gap-[1.6vmin]">
        {/*
          Grande y SIN MARCO: el logo ya trae su aro con el nombre del hospital,
          y se tiene que leer desde el fondo de la sala. El aro azul que lo
          rodeaba se veia como un segundo aro y le robaba tamaño.
        */}
        <Isotipo size="clamp(7rem, 16vmin, 12rem)" />
        <div className="min-w-0">
          {/* El nombre de corrido y en un solo color, como lo trae el aro del logo. */}
          <p className="truncate text-[clamp(1.5rem,3.6vmin,2.7rem)] font-bold leading-[1.05] tracking-[-0.015em]" style={{ color: AZUL_PROFUNDO }}>
            {NOMBRE_INSTITUCION}
          </p>
          <p className="mt-[0.4vmin] truncate text-[clamp(0.8rem,1.7vmin,1.25rem)] font-normal leading-tight text-slate-600">
            {LEMA_INSTITUCION}
          </p>
        </div>
      </div>

      {/*
        La tarjeta solo lleva lo util: la hora y los mandos. El "Cuidamos tu
        bienestar" decorativo se fue (el lema ya va bajo el nombre) y con el el
        nombre del hospital deja de cortarse en un televisor de 1920 px.
      */}
      <div className="flex min-w-0 shrink-0 items-center gap-5 rounded-[1.1rem] border border-white/80 bg-white/90 px-5 py-2 shadow-[0_1px_3px_rgba(11,59,122,.08)] backdrop-blur-sm xl:gap-6">
        {hora ? (
          <div className="flex items-center gap-3">
            <Clock size="2rem" weight="regular" className="hidden lg:block" style={{ color: AZUL_MEDIO }} />
            <div>
              <p data-cifras className="text-[clamp(1.1rem,2.6vmin,1.9rem)] font-semibold leading-tight tabular-nums tracking-[-0.01em]" style={{ color: AZUL_PROFUNDO }}>
                {hora}
              </p>
              {fecha ? <p className="text-[clamp(0.7rem,1.3vmin,0.95rem)] font-medium leading-tight text-slate-600">{fecha}</p> : null}
            </div>
          </div>
        ) : null}
        <span aria-hidden className="h-12 w-px bg-slate-900/10" />
        {controles}
      </div>
    </header>
  )
}

/**
 * Los avisos del pie, tal como los aprobo el hospital. Texto fijo a proposito:
 * es la letra pequeña que ordena la sala, no el mensaje del dia.
 */
const AVISOS = [
  { Icono: UsersThree, lineas: ['Por favor, mantenga', 'el orden y espere su turno.'] },
  { Icono: Clock, lineas: ['Si su turno no aparece,', 'consulte en recepcion.'] },
  { Icono: HandHeart, lineas: ['Gracias por su paciencia', 'y comprension.'] },
]

/**
 * La banda azul del pie: el MENSAJE INSTITUCIONAL guardado en la configuracion
 * (`mensajePie`; sin el, el lema del hospital), los avisos y el remate. El
 * mensaje no se inventa ni se escribe aqui: ya no se edita desde Ajustes, pero
 * el valor guardado sigue mandando.
 *
 * Mide SIEMPRE lo mismo, haya los pacientes que haya: si cambiara de alto, el
 * espacio de la tabla cambiaria con cada llamado. Solo en pantallas con alto
 * de sobra; en las bajas ese alto es el que deja caber a los pacientes.
 */
export function PieCartelera({ mensaje }: { mensaje: string }) {
  const institucional = mensaje.trim() || LEMA_INSTITUCION
  return (
    <footer
      className="relative z-10 mx-[2.5vmin] mb-[1.4vmin] hidden shrink-0 items-center gap-x-[2.2vmin] overflow-hidden rounded-[1.25rem] px-[2.4vmin] py-[1.05vmin] text-white [@media(min-height:900px)]:flex"
      style={{ backgroundColor: FONDO_AZUL }}
    >

      <div className="relative flex min-w-0 flex-[1.4] items-center gap-[1.4vmin]">
        <Circulo>
          <HandHeart size="1.6em" weight="fill" style={{ color: AZUL_MEDIO }} />
        </Circulo>
        <p className="line-clamp-2 text-[clamp(0.85rem,1.9vmin,1.4rem)] font-semibold leading-snug tracking-[-0.005em]">{institucional}</p>
      </div>

      {AVISOS.map(({ Icono, lineas }) => (
        <div key={lineas[0]} className="relative hidden min-w-0 flex-1 items-center gap-[1vmin] border-l border-white/25 pl-[2vmin] xl:flex">
          <Circulo pequeno>
            <Icono size="1.35em" weight="fill" style={{ color: AZUL_MEDIO }} />
          </Circulo>
          <p className="text-[clamp(0.7rem,1.35vmin,1rem)] font-normal leading-snug text-white/90">
            {lineas[0]}
            <br />
            {lineas[1]}
          </p>
        </div>
      ))}

      {/* El lema, remate de la pieza aprobada: no dice nada operativo y por eso va al final. */}
      <p className="relative shrink-0 border-l border-white/25 pl-[2vmin] text-right text-[clamp(1rem,2.3vmin,1.7rem)] font-semibold leading-tight tracking-[-0.01em]">
        Juntos por
        <br />
        su salud
      </p>
    </footer>
  )
}

function Circulo({ pequeno, children }: { pequeno?: boolean; children: ReactNode }) {
  return (
    <span
      aria-hidden
      className="grid shrink-0 place-items-center rounded-full bg-white"
      style={{ width: pequeno ? '2.6rem' : '3.4rem', height: pequeno ? '2.6rem' : '3.4rem', fontSize: pequeno ? '1.1rem' : '1.35rem' }}
    >
      {children}
    </span>
  )
}
