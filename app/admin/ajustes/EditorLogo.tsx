'use client'

/**
 * El logo del negocio, desde Ajustes (SPEC-29, contra el Backend).
 *
 * NO PASA POR "GUARDAR": subir el logo (`PUT /api/brand/logo`, el archivo en
 * `file`) ya lo pone en todo el sistema —barra lateral, cartelera,
 * televisores—, y "Volver al logo original" (`DELETE /api/brand/logo`) lo
 * quita. El Backend lo guarda en Cloudinary y avisa por el canal en vivo
 * (`brand.changed`); aqui ademas se avisa a la propia pagina para no esperar.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowCounterClockwise, UploadSimple, Warning } from '@phosphor-icons/react/dist/ssr'
import { Button } from '@/components/ui/Button'
import ConfirmModal from '@/components/ui/ConfirmModal'
import { Skeleton } from '@/components/ui/Loader'
import { toast } from '@/components/ui/toast'
import { Isotipo } from '@/components/brand/Marca'
import { avisarLogoCambiado } from '@/lib/marca/aviso-logo'
import {
  FORMATOS_DEL_LOGO,
  LADO_MINIMO_DEL_LOGO,
  MAXIMO_MB_DEL_LOGO,
  estadoDeLaMarcaDesde,
  problemaDelArchivoDelLogo,
  type EstadoDeLaMarca,
} from '@/lib/marca/backend'
import { RUTA_LOGO_DE_LA_MARCA, RUTA_MARCA } from '@/lib/contratos/marca'
import { mensajeDeError, pedir } from '@/lib/api/cliente'

const SIN_SUBIDA = 'La subida de imágenes no está configurada en el servidor.'

export default function EditorLogo() {
  const [estado, setEstado] = useState<EstadoDeLaMarca | null>(null)
  const [falloCarga, setFalloCarga] = useState<string | null>(null)
  const [subiendo, setSubiendo] = useState(false)
  const [confirmarQuitar, setConfirmarQuitar] = useState(false)
  const [quitando, setQuitando] = useState(false)
  const entrada = useRef<HTMLInputElement>(null)

  const cargar = useCallback(async () => {
    setFalloCarga(null)
    try {
      setEstado(estadoDeLaMarcaDesde(await pedir<unknown>(RUTA_MARCA)))
    } catch (error) {
      setFalloCarga(mensajeDeError(error) ?? 'No se pudo leer el logo. Intenta de nuevo.')
    }
  }, [])

  useEffect(() => {
    void cargar()
  }, [cargar])

  async function subir(archivo: File | undefined) {
    if (!archivo || subiendo) return
    const problema = problemaDelArchivoDelLogo(archivo)
    if (problema) {
      toast.error('No se puede usar ese archivo', problema)
      return
    }
    setSubiendo(true)
    try {
      const formulario = new FormData()
      formulario.append('file', archivo)
      const nuevo = estadoDeLaMarcaDesde(await pedir<unknown>(RUTA_LOGO_DE_LA_MARCA, { method: 'PUT', body: formulario }))
      setEstado(nuevo)
      avisarLogoCambiado(nuevo.logo)
      if (nuevo.logo?.bajaResolucion) {
        toast.info(
          'Logo cambiado, pero de baja resolución',
          `Se verá borroso en el televisor (mínimo recomendado ${LADO_MINIMO_DEL_LOGO} px).`,
        )
      } else {
        toast.success('Logo cambiado', 'Ya se ve en todas las pantallas abiertas, televisores incluidos.')
      }
    } catch (error) {
      // El mensaje del servidor tal cual (400, 413, 503); el logo anterior sigue.
      toast.error('No se pudo subir el logo', mensajeDeError(error))
    } finally {
      setSubiendo(false)
      if (entrada.current) entrada.current.value = ''
    }
  }

  async function quitar() {
    setQuitando(true)
    try {
      await pedir(RUTA_LOGO_DE_LA_MARCA, { method: 'DELETE' })
      setConfirmarQuitar(false)
      setEstado((actual) => (actual ? { ...actual, logo: null } : actual))
      avisarLogoCambiado(null)
      toast.info('Volvió el logo original')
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
        accept={FORMATOS_DEL_LOGO.join(',')}
        className="hidden"
        onChange={(e) => void subir(e.target.files?.[0])}
      />

      {/* Arriba y centrado: al lado del texto no cabia entero. */}
      <div className="flex flex-col items-center gap-4 rounded-2xl px-4 py-6 text-center">
        <Isotipo size={150} className="shadow-[0_10px_30px_rgba(11,59,122,.22)] ring-1 ring-slate-200" />
        <div className="max-w-md">
          <p className="text-sm font-semibold text-slate-900">
            {estado?.logo ? 'Logo subido por el hospital' : 'Logo original del sistema'}
          </p>
          <p className="mt-1 text-xs leading-5 text-slate-500">
            Sale en la barra lateral, en la cartelera, en los televisores de la sala y en la entrada con PIN.
          </p>
        </div>
      </div>

      {estado && !estado.configurada && !falloCarga ? <Aviso>{SIN_SUBIDA}</Aviso> : null}
      {estado?.logo?.bajaResolucion ? (
        <Aviso>
          Este logo es de baja resolución ({estado.logo.ancho}x{estado.logo.alto} px): se verá borroso en el
          televisor. Mínimo recomendado {LADO_MINIMO_DEL_LOGO} px.
        </Aviso>
      ) : null}
      {falloCarga ? <Aviso>{falloCarga}</Aviso> : null}

      <div className="rounded-xl bg-slate-50 px-4 py-3 text-xs leading-5 text-slate-600">
        Recomendado: PNG con fondo transparente, cuadrado y de al menos 1000x1000 px, para que las letras del logo se
        lean nítidas. PNG, JPG o WEBP, máximo {MAXIMO_MB_DEL_LOGO} MB.
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
        {estado?.logo ? (
          <Button variant="secondary" onClick={() => setConfirmarQuitar(true)} disabled={subiendo}>
            <ArrowCounterClockwise size={16} weight="bold" />
            Volver al logo original
          </Button>
        ) : null}
        <Button
          onClick={() => entrada.current?.click()}
          loading={subiendo}
          disabled={!puedeSubir}
          title={estado && !estado.configurada ? SIN_SUBIDA : undefined}
        >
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
        description="Se quita el logo subido y todas las pantallas vuelven a mostrar el logo original."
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
