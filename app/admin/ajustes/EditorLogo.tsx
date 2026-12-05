'use client'

/**
 * El logo del hospital, desde Ajustes (ver `app/api/marca/route.ts`).
 *
 * NO PASA POR "GUARDAR": subir el logo ya lo pone en todo el sistema (barra
 * lateral, ingreso, televisores y PDF de reportes), y "Volver al logo
 * original" lo quita. No hay nada que guardar en la configuracion: el logo
 * vive en Cloudinary (ver `lib/fondos/cloudinary.ts`).
 *
 * El archivo va directo del navegador a Cloudinary con un permiso firmado por
 * el servidor, igual que las fotos de fondo (ver `ElegirFondo`).
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowCounterClockwise, UploadSimple, Warning } from '@phosphor-icons/react/dist/ssr'
import { Button } from '@/components/ui/Button'
import ConfirmModal from '@/components/ui/ConfirmModal'
import { Skeleton } from '@/components/ui/Loader'
import { toast } from '@/components/ui/toast'
import { Isotipo } from '@/components/brand/Marca'
import { avisarLogoCambiado } from '@/lib/marca/aviso-logo'
import { mensajeDeError, pedir } from '@/lib/api/cliente'
import { anotarInicioDePeticion } from '@/lib/version/actividad'

const MAXIMO_MB = 5
const FORMATOS_ACEPTADOS = 'image/png,image/jpeg,image/webp'
/** Por debajo de esto, el logo se ve borroso en el televisor. */
const LADO_MINIMO = 300

type LogoSubido = { id: string; url: string; ancho: number; alto: number; subidaEn: string }
type Estado = { configurada: boolean; logo: LogoSubido | null }

export default function EditorLogo() {
  const [estado, setEstado] = useState<Estado | null>(null)
  const [falloCarga, setFalloCarga] = useState<string | null>(null)
  const [subiendo, setSubiendo] = useState(false)
  const [confirmarQuitar, setConfirmarQuitar] = useState(false)
  const [quitando, setQuitando] = useState(false)
  const entrada = useRef<HTMLInputElement>(null)

  const cargar = useCallback(async () => {
    setFalloCarga(null)
    try {
      setEstado(await pedir<Estado>('/api/marca'))
    } catch (error) {
      setFalloCarga(mensajeDeError(error) ?? 'No se pudo conectar con Cloudinary.')
    }
  }, [])

  useEffect(() => {
    void cargar()
  }, [cargar])

  async function subir(archivo: File | undefined) {
    if (!archivo || subiendo) return
    if (!FORMATOS_ACEPTADOS.split(',').includes(archivo.type)) {
      toast.error('Ese archivo no es una imagen', 'Sube el logo en PNG, JPG o WEBP.')
      return
    }
    if (archivo.size > MAXIMO_MB * 1024 * 1024) {
      toast.error('El logo es muy pesado', `El maximo es ${MAXIMO_MB} MB.`)
      return
    }
    // Subir a Cloudinary no pasa por `pedir`: se anota a mano para que el aviso de version no recargue a mitad.
    const terminarPeticion = anotarInicioDePeticion()
    setSubiendo(true)
    try {
      const permiso = await pedir<{ url: string; campos: Record<string, string> }>('/api/marca', { method: 'POST' })
      const formulario = new FormData()
      for (const [clave, valor] of Object.entries(permiso.campos)) formulario.append(clave, valor)
      formulario.append('file', archivo)
      const respuesta = await fetch(permiso.url, { method: 'POST', body: formulario })
      const cuerpo = (await respuesta.json().catch(() => null)) as {
        secure_url?: string
        width?: number
        height?: number
        error?: { message?: string }
      } | null
      if (!respuesta.ok || !cuerpo?.secure_url) throw new Error(cuerpo?.error?.message ?? 'Cloudinary no acepto el logo.')

      // El servidor lo pone en todas las pantallas abiertas (televisores incluidos).
      await pedir('/api/marca', { method: 'PUT' })
      await cargar()
      avisarLogoCambiado()
      if (cuerpo.width && cuerpo.height && Math.min(cuerpo.width, cuerpo.height) < LADO_MINIMO) {
        toast.info(
          'Logo cambiado, pero de baja resolucion',
          `Mide ${cuerpo.width}x${cuerpo.height} px: en el televisor se vera borroso. Sube uno de al menos ${LADO_MINIMO} px.`,
        )
      } else {
        toast.success('Logo cambiado', 'Ya se ve en todas las pantallas abiertas, televisores incluidos.')
      }
    } catch (error) {
      toast.error('No se pudo subir el logo', mensajeDeError(error) ?? (error instanceof Error ? error.message : undefined))
    } finally {
      terminarPeticion()
      setSubiendo(false)
      if (entrada.current) entrada.current.value = ''
    }
  }

  async function quitar() {
    setQuitando(true)
    try {
      await pedir('/api/marca', { method: 'DELETE' })
      setConfirmarQuitar(false)
      await cargar()
      avisarLogoCambiado()
      toast.info('Volvio el logo original')
    } catch (error) {
      toast.error('No se pudo quitar el logo', mensajeDeError(error))
    } finally {
      setQuitando(false)
    }
  }

  if (!estado && !falloCarga) {
    return (
      <div className="flex items-center gap-5">
        <Skeleton className="h-28 w-28 rounded-full" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-3.5 w-48" />
          <Skeleton className="h-3 w-64" />
        </div>
      </div>
    )
  }

  const puedeSubir = Boolean(estado?.configurada) && !falloCarga

  return (
    <div className="space-y-5">
      <input
        ref={entrada}
        type="file"
        accept={FORMATOS_ACEPTADOS}
        className="hidden"
        onChange={(e) => void subir(e.target.files?.[0])}
      />

      {/* Arriba y centrado: al lado del texto no cabia entero en la ventana. */}
      <div className="flex flex-col items-center gap-4 rounded-2xl px-4 py-6 text-center">
        <Isotipo size={150} className="shadow-[0_10px_30px_rgba(11,59,122,.22)] ring-1 ring-slate-200" />
        <div className="max-w-md">
          <p className="text-sm font-semibold text-slate-900">
            {estado?.logo ? 'Logo subido por el hospital' : 'Logo original del sistema'}
          </p>
          <p className="mt-1 text-xs leading-5 text-slate-500">
            Sale en la barra lateral, en el ingreso, en los televisores de la sala y en los reportes en PDF.
          </p>
        </div>
      </div>

      {!estado?.configurada && !falloCarga ? (
        <Aviso>
          Para subir un logo falta conectar Cloudinary en este servidor (la variable CLOUDINARY_URL del archivo
          .env). Mientras tanto se usa el logo original.
        </Aviso>
      ) : null}
      {falloCarga ? <Aviso>{falloCarga}</Aviso> : null}

      <div className="rounded-xl bg-slate-50 px-4 py-3 text-xs leading-5 text-slate-600">
        Recomendado: PNG con fondo transparente, cuadrado y de al menos 1000x1000 px, para que las letras del logo se
        lean nitidas. Maximo {MAXIMO_MB} MB. Se muestra recortado en circulo.
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
        {estado?.logo ? (
          <Button variant="secondary" onClick={() => setConfirmarQuitar(true)} disabled={subiendo}>
            <ArrowCounterClockwise size={16} weight="bold" />
            Volver al logo original
          </Button>
        ) : null}
        <Button onClick={() => entrada.current?.click()} loading={subiendo} disabled={!puedeSubir}>
          {subiendo ? null : <UploadSimple size={16} weight="bold" />}
          {estado?.logo ? 'Subir otro logo' : 'Subir logo'}
        </Button>
      </div>

      <ConfirmModal
        open={confirmarQuitar}
        onClose={() => setConfirmarQuitar(false)}
        onConfirm={() => void quitar()}
        loading={quitando}
        danger
        title="¿Volver al logo original?"
        description="Se borra el logo subido de Cloudinary y todo el sistema vuelve a mostrar el logo original."
        confirmLabel="Volver al original"
      />
    </div>
  )
}

function Aviso({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-900">
      <Warning size={20} weight="fill" className="mt-0.5 shrink-0 text-amber-600" />
      <span className="min-w-0 flex-1">{children}</span>
    </div>
  )
}
