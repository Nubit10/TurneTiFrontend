'use client'

/**
 * El logo del negocio, desde Ajustes (SPEC-29, contra el Backend).
 *
 * NO PASA POR "GUARDAR": subir el logo (`PUT /api/brand/logo`, el archivo en
 * `file`) ya lo pone en todo el sistema —barra lateral, cartelera,
 * televisores—, y "Restaurar el predeterminado" (`DELETE /api/brand/logo`) lo
 * quita. El Backend lo guarda en Cloudinary y avisa por el canal en vivo
 * (`brand.changed`); aqui ademas se avisa a la propia pagina para no esperar.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowCounterClockwise, UploadSimple } from '@phosphor-icons/react/dist/ssr'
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
import { BloqueDeApartado, NotaDeApartado } from './PanelPorApartados'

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
      toast.info('Logo predeterminado restaurado')
    } catch (error) {
      toast.error('No se pudo quitar el logo', mensajeDeError(error))
    } finally {
      setQuitando(false)
    }
  }

  if (!estado && !falloCarga) {
    return (
      <div className="flex items-center gap-5">
        <Skeleton className="h-24 w-24 rounded-full" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-3.5 w-48" />
          <Skeleton className="h-3 w-64" />
        </div>
      </div>
    )
  }

  const puedeSubir = Boolean(estado?.configurada) && !falloCarga

  return (
    <BloqueDeApartado titulo="Logo de la institución" detalle="Aparece en los televisores, el menú, el ingreso y los reportes en PDF.">
      <input
        ref={entrada}
        type="file"
        accept={FORMATOS_DEL_LOGO.join(',')}
        className="hidden"
        onChange={(e) => void subir(e.target.files?.[0])}
      />
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
          <Isotipo size={96} className="shrink-0 ring-1 ring-borde" />
          <div className="min-w-0 flex-1 basis-56">
            <p className="text-sm font-medium text-tinta">{estado?.logo ? 'Logo de tu institución' : 'Logo predeterminado'}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button
                onClick={() => entrada.current?.click()}
                loading={subiendo}
                disabled={!puedeSubir}
                title={estado && !estado.configurada ? SIN_SUBIDA : undefined}
              >
                {subiendo ? null : <UploadSimple size={16} weight="bold" />}
                {estado?.logo ? 'Cambiar logo' : 'Subir logo'}
              </Button>
              {estado?.logo ? (
                <Button variant="secondary" onClick={() => setConfirmarQuitar(true)} disabled={subiendo}>
                  <ArrowCounterClockwise size={16} weight="bold" />
                  Restaurar el predeterminado
                </Button>
              ) : null}
            </div>
          </div>
        </div>
        {estado && !estado.configurada && !falloCarga ? <NotaDeApartado>{SIN_SUBIDA}</NotaDeApartado> : null}
        {estado?.logo?.bajaResolucion ? (
          <NotaDeApartado>
            Este logo es pequeño ({estado.logo.ancho} × {estado.logo.alto} px) y se verá borroso en el televisor. Sube uno de al
            menos {LADO_MINIMO_DEL_LOGO} px.
          </NotaDeApartado>
        ) : null}
        {falloCarga ? <NotaDeApartado>{falloCarga}</NotaDeApartado> : null}
        <p className="border-t border-borde pt-4 text-[13px] leading-5 text-tinta-suave">
          Se guarda al subirlo. Recomendado: PNG cuadrado, sin fondo, de 1000 px o más. También JPG y WEBP, hasta{' '}
          {MAXIMO_MB_DEL_LOGO} MB.
        </p>
      </div>

      <ConfirmModal
        open={confirmarQuitar}
        onClose={() => setConfirmarQuitar(false)}
        onConfirm={() => void quitar()}
        loading={quitando}
        danger
        title="¿Restaurar el logo predeterminado?"
        description="Se quita el logo que subiste. Todas las pantallas vuelven a mostrar el predeterminado."
        confirmLabel="Restaurar"
      />
    </BloqueDeApartado>
  )
}
