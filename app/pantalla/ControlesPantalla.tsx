'use client'

/**
 * Los mandos del televisor: estado de la conexion, sonido y pantalla completa.
 *
 * VIVEN AQUI PORQUE LOS DOS DISEÑOS TIENEN QUE LLEVAR LOS MISMOS. Estaban
 * escritos dentro de la cuadricula, asi que la cartelera nacio sin ellos: se
 * podia elegir ese diseño y quedarse sin forma de poner el televisor a pantalla
 * completa ni de silenciarlo, que son justo las dos cosas que se tocan al abrir
 * la sala por la mañana. Un mando que existe en un diseño y no en el otro no es
 * una diferencia de aspecto, es una funcion que desaparece.
 *
 * El estado de la conexion ("Pantalla conectada") ya no va aqui: lo pinta la
 * cabecera de la cartelera (SPEC-24), siempre a la vista. Es lo unico que
 * avisa de que la pantalla dejo de recibir llamados.
 */

import { useEffect, useState } from 'react'
import { CornersOut, SpeakerX, WifiSlash, X } from '@phosphor-icons/react/dist/ssr'
import type { EstadoConexionEnVivo } from '@/lib/hooks'
import type { AvisoDeSonido } from '@/lib/turnos/pantalla-tv'

/** Tras este tiempo reconectando, lo que se ve ya no es de fiar y se dice en grande. */
const MS_AVISO_SIN_CONEXION = 30_000

/** Si la conexion lleva mas de `MS_AVISO_SIN_CONEXION` en "reconectando". */
function useSinConexionProlongada(conexion: EstadoConexionEnVivo): boolean {
  const [prolongada, setProlongada] = useState(false)
  useEffect(() => {
    setProlongada(false)
    if (conexion !== 'reconectando') return
    const id = setTimeout(() => setProlongada(true), MS_AVISO_SIN_CONEXION)
    return () => clearTimeout(id)
  }, [conexion])
  return prolongada
}

type ControlesPantallaProps = {
  conexion: EstadoConexionEnVivo
  /**
   * El navegador no deja sonar y alguien deberia oir (ver `avisoDeSonido`).
   * Se muestra aqui, junto a los mandos, y no encima de los turnos.
   */
  avisoSonido: AvisoDeSonido
  activarSonido: () => void
  sonidoActivo: boolean
  alternarSonido: () => void
  pantallaCompleta: boolean
  alternarPantallaCompleta: () => void
  /**
   * `oscuro` para la cartelera, cuyos mandos van sobre una barra translucida
   * con la imagen de fondo por detras: ahi un boton gris claro se pierde.
   */
  tono?: 'claro' | 'oscuro'
}

export default function ControlesPantalla({
  conexion,
  avisoSonido,
  activarSonido,
  sonidoActivo,
  alternarSonido,
  pantallaCompleta,
  alternarPantallaCompleta,
  tono = 'claro',
}: ControlesPantallaProps) {
  /*
   * Los mandos son gris discreto A PROPOSITO, en los dos tonos.
   *
   * Esto lo mira una sala entera de pacientes y lo toca una persona, una vez al
   * dia. Que llamen la atencion iria en contra de lo unico que la pantalla
   * tiene que gritar, que es el turno. Se ven cuando se los busca y no antes.
   */
  const boton =
    tono === 'oscuro'
      ? 'bg-white/80 text-slate-500 ring-1 ring-slate-200/80 shadow-sm hover:bg-white hover:text-[#0B3B7A]'
      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
  const sinConexionProlongada = useSinConexionProlongada(conexion)

  return (
    <div className="flex shrink-0 items-center justify-end gap-3">
      {sinConexionProlongada ? (
        /*
          Una franja arriba, de lado a lado: el semaforo pequeño no basta cuando
          la sala lleva rato sin recibir llamados y nadie mira los mandos.
        */
        <div
          role="alert"
          className="fixed inset-x-0 top-0 z-50 flex items-center justify-center gap-3 bg-red-700 px-4 py-3 text-xl font-bold text-white"
        >
          <WifiSlash size="1.5rem" weight="bold" aria-hidden="true" />
          Sin conexión: los turnos pueden no estar al día
        </div>
      ) : null}
      {!sonidoActivo ? (
        /*
          El mudo del televisor queda recordado para siempre: sin esta marca,
          una sala silenciada se veia igual que una que suena. Es tambien el
          boton para volver a activarlo; con el sonido activo no hay boton
          (pedido del dueño: que no estorbe en la cabecera).
        */
        <button
          onClick={alternarSonido}
          aria-label="Sala en silencio: toca para activar el sonido"
          title="Activar sonido"
          className="flex h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-full bg-amber-100 px-4 text-sm font-bold text-amber-900 transition-colors duration-[var(--suave)] hover:bg-amber-200"
        >
          <SpeakerX size="1.25rem" weight="bold" aria-hidden="true" />
          Sala en silencio
        </button>
      ) : null}
      {avisoSonido ? (
        /*
          Visible pero sin tapar nada: una pastilla ambar junto a los mandos.
          Sin ella, un televisor que se reinicio sin kiosco quedaba mudo y nadie
          se enteraba hasta que un paciente perdia su turno.
        */
        <button
          onClick={activarSonido}
          aria-label="Sonido desactivado: toca para activar"
          className="flex h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-full bg-amber-100 px-4 text-sm font-bold text-amber-900 transition-colors duration-[var(--suave)] hover:bg-amber-200"
        >
          <SpeakerX size="1.25rem" weight="bold" />
          {/* Corto siempre: en la cabecera de SPEC-24 el texto largo cortaba el nombre del hospital. */}
          Activar sonido
        </button>
      ) : null}
      {/*
        Pantalla completa: el boton se va al entrar y queda solo una X discreta
        para volver a como estaba (tambien sirve Escape). Se ve tenue y se
        aclara al pasar el mouse o con el foco del control remoto.
      */}
      {pantallaCompleta ? (
        <button
          onClick={alternarPantallaCompleta}
          className={`grid h-11 w-11 place-items-center rounded-full opacity-50 transition duration-[var(--suave)] hover:opacity-100 focus-visible:opacity-100 ${boton}`}
          aria-label="Salir de pantalla completa"
          title="Salir de pantalla completa"
        >
          <X size="1.3rem" weight="bold" />
        </button>
      ) : (
        <button
          onClick={alternarPantallaCompleta}
          className={`grid h-11 w-11 place-items-center rounded-full transition-colors duration-[var(--suave)] ${boton}`}
          aria-label="Ver en pantalla completa"
          title="Ver en pantalla completa"
        >
          <CornersOut size="1.3rem" weight="bold" />
        </button>
      )}
    </div>
  )
}
