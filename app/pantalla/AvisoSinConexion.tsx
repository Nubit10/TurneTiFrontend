'use client'

/**
 * "Sin conexión desde las 10:42 · última actualización 10:41": el televisor
 * dice desde cuando lo que se ve puede estar viejo y de que hora es. Sale
 * cuando se cae el canal en vivo (pasada la gracia de los reciclados normales,
 * ver `crearCanalEnVivo`) y se va solo al reconectar. Si arranco sin red con la
 * cartelera guardada, la hora es la de cuando se guardo.
 *
 * Arriba y centrado, para no tapar la franja de demostracion ni el pie. Alto
 * contraste y letra que escala con el televisor; sin animacion.
 */
import { horaColombiana } from './Reloj'

export default function AvisoSinConexion({ desde, ultimaActualizacion }: { desde: Date; ultimaActualizacion: Date | null }) {
  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 top-[1.5vmin] z-50 flex justify-center px-[2vmin]">
      <p className="rounded-full bg-slate-950 px-[2.4vmin] py-[0.8vmin] text-[max(1rem,2.4vmin)] font-bold text-white ring-[0.4vmin] ring-amber-400">
        Sin conexión desde las {horaColombiana(desde)}
        {ultimaActualizacion ? ` · última actualización ${horaColombiana(ultimaActualizacion)}` : ''} · se reconecta sola
      </p>
    </div>
  )
}
