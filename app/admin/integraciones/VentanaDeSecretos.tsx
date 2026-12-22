'use client'

/**
 * Los secretos recien creados o rotados (SPEC-37). No se cierra con clic
 * afuera ni con Escape: solo con "Cerrar", tras marcar "Ya los guarde". Los
 * valores viven solo en el estado de quien la abre, que los suelta al
 * cerrarla; nada va a `localStorage` ni a la consola.
 */
import { useEffect, useState } from 'react'
import { DownloadSimple, Warning } from '@phosphor-icons/react'
import Modal from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { Casilla } from '@/components/ui/casilla'
import { BotonCopiar } from '@/components/integraciones/BotonCopiar'
import { pedir } from '@/lib/api/cliente'
import { RUTA_DEL_MANIFIESTO } from '@/lib/contratos/integraciones'
import { archivoEnv, nombreDelArchivoEnv, type SecretosRecibidos } from '@/lib/integraciones/panel'

type Props = {
  secretos: SecretosRecibidos
  /** "creada" muestra el .env; al rotar solo el valor nuevo. */
  motivo: 'creada' | 'rotada'
  onClose: () => void
}

export default function VentanaDeSecretos({ secretos, motivo, onClose }: Props) {
  const [guardados, setGuardados] = useState(false)
  const urlBase = useUrlBaseDeLaApi()

  function descargarEnv() {
    const archivo = new Blob([archivoEnv(secretos, urlBase ?? '')], { type: 'text/plain' })
    const url = URL.createObjectURL(archivo)
    const enlace = document.createElement('a')
    enlace.href = url
    enlace.download = nombreDelArchivoEnv(secretos.nombre)
    enlace.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return (
    <Modal
      open
      sinCerrar
      onClose={() => undefined}
      size="xl"
      title={motivo === 'creada' ? `Conexión "${secretos.nombre}" creada` : `Nuevo secreto de "${secretos.nombre}"`}
      footer={
        <Button onClick={onClose} disabled={!guardados}>
          Cerrar
        </Button>
      }
    >
      <div className="space-y-4">
        <p className="flex items-start gap-2.5 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-3 text-sm font-semibold text-amber-900">
          <Warning size={18} weight="fill" className="mt-0.5 shrink-0" aria-hidden />
          Copia esto ahora. Por seguridad no se vuelve a mostrar.
        </p>

        {secretos.apiKey ? (
          <Secreto titulo="Llave de la API" valor={secretos.apiKey} para={<>Va en la cabecera <code>Authorization: Bearer …</code> de cada petición, y en el WebSocket.</>} />
        ) : null}
        {secretos.inboundSecret ? (
          <Secreto titulo="Secreto de entrada" valor={secretos.inboundSecret} para="Con él su sistema firma los webhooks que nos manda." />
        ) : null}
        {secretos.webhookSecret ? (
          <Secreto titulo="Secreto del webhook" valor={secretos.webhookSecret} para="Con él su sistema comprueba que los avisos que recibe son de DigiTurno." />
        ) : null}
        <Secreto
          titulo="Id de la conexión"
          valor={secretos.integracionId}
          para={<>Va en la cabecera <code>X-DigiTurno-Integration</code> del webhook entrante.</>}
          tenue
        />

        {motivo === 'creada' ? (
          <Button variant="secondary" onClick={descargarEnv} className="w-full sm:w-auto">
            <DownloadSimple size={16} weight="bold" aria-hidden />
            Descargar como archivo .env
          </Button>
        ) : null}

        <label className="flex cursor-pointer items-center gap-2.5 border-t border-slate-100 pt-4 text-sm font-medium text-slate-900">
          <Casilla checked={guardados} onChange={(e) => setGuardados(e.target.checked)} />
          Ya los guardé en un lugar seguro
        </label>
      </div>
    </Modal>
  )
}

function Secreto({ titulo, valor, para, tenue = false }: { titulo: string; valor: string; para: React.ReactNode; tenue?: boolean }) {
  return (
    <div className={tenue ? 'rounded-lg border border-slate-200 p-3' : 'rounded-lg border border-slate-300 p-3'}>
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-semibold text-slate-900">{titulo}</p>
        <BotonCopiar texto={valor} />
      </div>
      <p className="mt-2 select-all break-all rounded-md bg-slate-900 px-3 py-2 font-mono text-[13px] text-slate-100">{valor}</p>
      <p className="mt-1.5 text-xs leading-5 text-slate-500 [&_code]:rounded [&_code]:bg-slate-100 [&_code]:px-1 [&_code]:font-mono">{para}</p>
    </div>
  )
}

/** La URL base de la API de integracion, del manifiesto publico (para el .env). */
function useUrlBaseDeLaApi(): string | null {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    const control = new AbortController()
    pedir<unknown>(RUTA_DEL_MANIFIESTO, { signal: control.signal, sinRedirigirAlLogin: true })
      .then((m: unknown) => {
        if (m && typeof m === 'object' && 'baseUrl' in m && typeof m.baseUrl === 'string') setUrl(m.baseUrl)
      })
      .catch(() => undefined)
    return () => control.abort()
  }, [])
  return url
}
