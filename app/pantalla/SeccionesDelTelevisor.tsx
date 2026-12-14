'use client'

/**
 * Las secciones Video e Imagenes de la pantalla de un televisor (SPEC-34).
 *
 * VIDEO: los videos elegidos uno tras otro, en bucle. Sin sonido si asi se
 * eligio; con sonido, se intenta y si el navegador lo bloquea sigue mudo.
 * Mientras suena un llamado, el volumen baja al 20 %. Un video que falla pasa
 * al siguiente. NO SE REINICIA si la foto nueva trae la misma lista (un
 * llamado no corta el video): la lista se compara por ids.
 *
 * IMAGENES: un slide con fundido, cada imagen `segundos`; precarga la
 * siguiente. Una sola, fija.
 *
 * Vacias: el logo del negocio centrado sobre un fondo suave.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import type { MedioDeLaPantalla } from '@/lib/pantallas/salas-del-backend'
import { LogoDelHospital } from './MarcoCartelera'
import { ESTILO_DEL_MEDIO, MedioCompleto } from './MedioCompleto'
import { useLlamadoSonando } from './llamado-sonando'

const MARCO = 'relative h-full w-full min-h-0 min-w-0 overflow-hidden rounded-[1.6vmin] bg-[#DCE9F8] shadow-[0_2px_6px_rgba(11,59,122,.06),0_18px_40px_rgba(11,59,122,.12)]'

/** El volumen del video mientras suena un llamado. */
const VOLUMEN_DURANTE_EL_LLAMADO = 0.2

/** La misma lista (mismos ids, mismo orden) da la misma clave: el video no se reinicia. */
const claveDeLista = (medios: MedioDeLaPantalla[]) => medios.map((m) => m.id).join('|')

export function SeccionSinContenido() {
  return (
    <div className={`${MARCO} grid place-items-center bg-gradient-to-br from-white to-[#DCE9F8]`}>
      <LogoDelHospital tamano="min(40%, 22vmin)" />
    </div>
  )
}

export function SeccionDeVideo({ videos, sinSonido }: { videos: MedioDeLaPantalla[]; sinSonido: boolean }) {
  const clave = claveDeLista(videos)
  // Se congela la lista por su clave: una foto nueva con los mismos ids no la cambia.
  const lista = useMemo(() => videos, [clave])
  if (lista.length === 0) return <SeccionSinContenido />
  return <ListaDeVideos key={clave} videos={lista} sinSonido={sinSonido} />
}

function ListaDeVideos({ videos, sinSonido }: { videos: MedioDeLaPantalla[]; sinSonido: boolean }) {
  const [indice, setIndice] = useState(0)
  const [fallidos, setFallidos] = useState<Set<string>>(() => new Set())
  const [mudoForzado, setMudoForzado] = useState(false)
  const elemento = useRef<HTMLVideoElement>(null)
  const sonando = useLlamadoSonando()
  const actual = videos[indice % videos.length]
  const mudo = sinSonido || mudoForzado
  const todosFallaron = fallidos.size >= videos.length

  const siguiente = () => setIndice((i) => (i + 1) % videos.length)

  useEffect(() => {
    const video = elemento.current
    if (!video) return
    video.muted = mudo
    video.play().catch(() => {
      // Con sonido el navegador puede negarse: se sigue sin sonido.
      if (!mudo) {
        setMudoForzado(true)
        video.muted = true
        video.play().catch(() => {})
      }
    })
  }, [actual?.id, mudo])

  useEffect(() => {
    if (elemento.current) elemento.current.volume = sonando ? VOLUMEN_DURANTE_EL_LLAMADO : 1
  }, [sonando, actual?.id])

  if (!actual || todosFallaron) return <SeccionSinContenido />

  return (
    <div className={MARCO}>
      <MedioCompleto>
        <video
          key={actual.id}
          ref={elemento}
          src={actual.url}
          poster={actual.miniatura ?? undefined}
          autoPlay
          muted={mudo}
          // Un solo video: en bucle sin volver a cargarlo.
          loop={videos.length === 1}
          playsInline
          preload="auto"
          aria-hidden
          style={ESTILO_DEL_MEDIO}
          onEnded={siguiente}
          onError={() => {
            setFallidos((previos) => new Set(previos).add(actual.id))
            siguiente()
          }}
        />
      </MedioCompleto>
    </div>
  )
}

export function SeccionDeImagenes({ imagenes, segundos }: { imagenes: MedioDeLaPantalla[]; segundos: number }) {
  const clave = claveDeLista(imagenes)
  const lista = useMemo(() => imagenes, [clave])
  if (lista.length === 0) return <SeccionSinContenido />
  return <Slide key={clave} imagenes={lista} segundos={segundos} />
}

function Slide({ imagenes, segundos }: { imagenes: MedioDeLaPantalla[]; segundos: number }) {
  const [indice, setIndice] = useState(0)

  useEffect(() => {
    if (imagenes.length < 2) return
    const id = setInterval(() => setIndice((i) => (i + 1) % imagenes.length), Math.max(3, segundos) * 1000)
    return () => clearInterval(id)
  }, [imagenes.length, segundos])

  // Precarga la siguiente para que el fundido no muestre un hueco.
  const siguiente = imagenes[(indice + 1) % imagenes.length]
  useEffect(() => {
    if (!siguiente || imagenes.length < 2) return
    const img = new Image()
    img.src = siguiente.url
  }, [siguiente, imagenes.length])

  // Solo llevan `src` la que se ve, la que se va (fundido) y la que sigue.
  const n = imagenes.length
  const cerca = (i: number) => [0, 1, n - 1].includes((i - indice + n) % n)

  return (
    <div className={MARCO}>
      {/* Cada imagen llena la seccion; el fundido pasa de una a otra. */}
      {imagenes.map((imagen, i) => (
        <MedioCompleto key={imagen.id} className="transition-opacity duration-1000 ease-in-out" style={{ position: 'absolute', inset: 0, opacity: i === indice ? 1 : 0 }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- imagen de la galeria del negocio (Cloudinary) */}
          <img src={cerca(i) ? imagen.url : undefined} alt="" aria-hidden style={ESTILO_DEL_MEDIO} />
        </MedioCompleto>
      ))}
    </div>
  )
}
