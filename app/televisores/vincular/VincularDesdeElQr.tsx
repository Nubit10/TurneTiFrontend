'use client'

/**
 * Lo que se ve al escanear el QR del televisor (SPEC-40): el codigo ya
 * puesto y dos caminos, televisor nuevo (sala + nombre) o «Agregar aparato»
 * a uno que ya existe (hasta 3, SPEC-43). Pensado para el celular: una columna, botones grandes.
 */
import { useState } from 'react'
import Link from 'next/link'
import { Plus } from '@phosphor-icons/react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Campo, Entrada, Seleccion } from '@/components/admin/Campos'
import { pedir } from '@/lib/api/cliente'
import { MAXIMO_DE_APARATOS, rutaAgregarAparato, rutaVincularEnLaSala } from '@/lib/contratos/salas'
import { MAXIMO_NOMBRE_DEL_TELEVISOR, errorDelNombreDelTelevisor, siguienteNombreDeTelevisor } from '@/lib/pantallas/diseno-del-televisor'
import { cuerpoDeLoQueMuestra } from '@/lib/pantallas/que-muestra'
import type { Sala } from '@/lib/pantallas/salas-del-backend'
import { cuerpoDeAgregarAparato, cuerpoDeVincularEnLaSala, esCodigoCompleto, vinculacionRespondida, type AparatoVinculado } from '@/lib/pantallas/vinculacion'
import { cn } from '@/lib/ui'
import { CampoDelCodigo, TituloDeQueMuestra, VinculoHecho, errorDelVinculo, type ErrorDelVinculo } from '@/app/admin/pantallas/VincularTelevisor'
import QueMuestra from '@/app/admin/pantallas/QueMuestra'
import { useSalas } from '@/app/admin/pantallas/useSalas'

const TELEVISORES_EN_AJUSTES = '/admin/ajustes?seccion=sala&parte=televisores'

type Camino = 'nuevo' | 'existente'

export default function VincularDesdeElQr({ codigoInicial }: { codigoInicial: string }) {
  const { estado, salas, lugares, sinTelevisor } = useSalas()
  /** null = sin tocar: van marcados los que ningún televisor muestra. */
  const [elegidos, setElegidos] = useState<string[] | null>(null)
  const lugarIds = elegidos ?? [...sinTelevisor]
  const [codigo, setCodigo] = useState(codigoInicial)
  const [camino, setCamino] = useState<Camino>('nuevo')
  const [salaId, setSalaId] = useState('')
  const [nombreEscrito, setNombreEscrito] = useState<string | null>(null)
  const [televisorId, setTelevisorId] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<ErrorDelVinculo | null>(null)
  const [hecho, setHecho] = useState<{ nombre: string; sala: string | null; aparato: AparatoVinculado } | null>(null)

  const sala: Sala | undefined = salas.find((s) => s.id === salaId) ?? salas[0]
  const nombre = nombreEscrito ?? (sala ? siguienteNombreDeTelevisor(sala.televisores.map((t) => t.nombre)) : '')
  const televisores = salas.flatMap((s) => s.televisores.map((t) => ({ t, sala: s })))
  const elegido = televisores.find((x) => x.t.id === televisorId) ?? null
  const problemaDelNombre = camino === 'nuevo' ? errorDelNombreDelTelevisor(nombre) : null
  const listo = esCodigoCompleto(codigo) && (camino === 'nuevo' ? Boolean(sala) && !problemaDelNombre : Boolean(elegido) && (elegido?.t.aparatos.length ?? 0) < MAXIMO_DE_APARATOS)

  async function vincular() {
    if (!listo) return
    setEnviando(true)
    setError(null)
    try {
      if (camino === 'nuevo' && sala) {
        const respuesta = await pedir<unknown>(rutaVincularEnLaSala(sala.id), {
          method: 'POST',
          body: JSON.stringify(cuerpoDeVincularEnLaSala(codigo, nombre, cuerpoDeLoQueMuestra(lugarIds))),
        })
        const { televisor, aparato } = vinculacionRespondida(respuesta)
        setHecho({ nombre: televisor?.nombre ?? nombre.trim(), sala: sala.nombre, aparato })
      } else if (elegido) {
        const respuesta = await pedir<unknown>(rutaAgregarAparato(elegido.t.id), { method: 'POST', body: JSON.stringify(cuerpoDeAgregarAparato(codigo)) })
        setHecho({ nombre: elegido.t.nombre, sala: elegido.sala.nombre, aparato: vinculacionRespondida(respuesta).aparato })
      }
    } catch (falla) {
      setError(errorDelVinculo(falla))
    } finally {
      setEnviando(false)
    }
  }

  if (hecho) {
    return (
      <Card className="mx-auto max-w-xl">
        <VinculoHecho nombre={hecho.nombre} sala={hecho.sala} aparato={hecho.aparato} />
        <div className="mt-4 flex justify-center">
          <Link href={TELEVISORES_EN_AJUSTES} className="text-sm font-semibold text-brand-700 hover:underline">
            Ir a Televisores
          </Link>
        </div>
      </Card>
    )
  }

  return (
    <Card className="mx-auto max-w-xl">
      <form
        className="space-y-6"
        onSubmit={(e) => {
          e.preventDefault()
          void vincular()
        }}
      >
        <CampoDelCodigo
          valor={codigo}
          onChange={(valor) => {
            setCodigo(valor)
            if (error?.campo === 'codigo') setError(null)
          }}
          error={error?.campo === 'codigo' ? error.texto : null}
          autoFocus={!codigoInicial}
          disabled={enviando}
        />

        {estado.tipo === 'cargando' ? <p className="text-center text-sm text-slate-500">Cargando las salas…</p> : null}
        {estado.tipo === 'error' ? (
          <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
            {estado.mensaje}
          </p>
        ) : null}
        {estado.tipo === 'listo' && salas.length === 0 ? (
          <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
            Todavía no hay salas. Créala primero en{' '}
            <Link href={TELEVISORES_EN_AJUSTES} className="font-semibold underline">
              Ajustes → Televisores
            </Link>{' '}
            y vuelve a escanear el QR.
          </p>
        ) : null}

        {estado.tipo === 'listo' && salas.length > 0 ? (
          <>
            <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Qué quieres hacer">
              <OpcionDeCamino activo={camino === 'nuevo'} onClick={() => setCamino('nuevo')} icono={<Plus size={18} weight="bold" />} titulo="Televisor nuevo" texto="Elige la sala y ponle un nombre." />
              <OpcionDeCamino
                activo={camino === 'existente'}
                onClick={() => setCamino('existente')}
                icono={<Plus size={18} weight="bold" />}
                titulo="Agregar dispositivo"
                texto="Otro televisor físico para una configuración que ya existe (hasta 3)."
                disabled={televisores.length === 0}
              />
            </div>

            {camino === 'nuevo' ? (
              <div className="space-y-4">
                <Campo etiqueta="Sala">
                  <Seleccion value={sala?.id ?? ''} onChange={(e) => setSalaId(e.target.value)}>
                    {salas.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.piso ? `${s.nombre} (${s.piso})` : s.nombre}
                      </option>
                    ))}
                  </Seleccion>
                </Campo>
                <Campo etiqueta="Nombre">
                  <Entrada
                    value={nombre}
                    maxLength={MAXIMO_NOMBRE_DEL_TELEVISOR}
                    aria-invalid={error?.campo === 'nombre'}
                    onChange={(e) => {
                      setNombreEscrito(e.target.value)
                      if (error?.campo === 'nombre') setError(null)
                    }}
                  />
                  {error?.campo === 'nombre' ? (
                    <span role="alert" className="mt-1.5 block text-sm font-semibold text-red-600">
                      {error.texto} El código sigue sirviendo: corrige el nombre y vuelve a enviar.
                    </span>
                  ) : null}
                </Campo>
                <div>
                  <TituloDeQueMuestra sinTocar={elegidos === null && lugarIds.length > 0} />
                  <QueMuestra lugares={lugares} valor={lugarIds} onChange={setElegidos} sinTelevisor={sinTelevisor} />
                </div>
              </div>
            ) : (
              <Campo etiqueta="Televisor">
                <Seleccion value={televisorId} onChange={(e) => setTelevisorId(e.target.value)}>
                  <option value="">Elige el televisor…</option>
                  {televisores.map(({ t, sala: s }) => (
                    <option key={t.id} value={t.id}>
                      {s.nombre} · {t.nombre}
                      {` (${t.aparatos.length}/${MAXIMO_DE_APARATOS} dispositivos)`}
                    </option>
                  ))}
                </Seleccion>
                {elegido && elegido.t.aparatos.length >= MAXIMO_DE_APARATOS ? (
                  <span className="mt-1.5 block text-xs font-semibold text-red-700">Máximo {MAXIMO_DE_APARATOS} dispositivos por televisor. Desvincula uno en Televisores → Configurar → Dispositivos.</span>
                ) : elegido?.t.vinculado ? (
                  <span className="mt-1.5 block text-xs text-slate-600">Se suma a los dispositivos que ya tiene; esos siguen funcionando.</span>
                ) : null}
              </Campo>
            )}

            {error?.campo === 'general' ? (
              <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
                {error.texto}
              </p>
            ) : null}

            <Button type="submit" className="h-12 w-full" loading={enviando} disabled={!listo}>
              {camino === 'nuevo' ? 'Vincular televisor' : 'Agregar dispositivo'}
            </Button>
          </>
        ) : null}
      </form>
    </Card>
  )
}

function OpcionDeCamino({
  activo,
  onClick,
  icono,
  titulo,
  texto,
  disabled = false,
}: {
  activo: boolean
  onClick: () => void
  icono: React.ReactNode
  titulo: string
  texto: string
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={activo}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        'flex min-h-[64px] items-start gap-3 rounded-xl border-2 px-4 py-3 text-left transition disabled:cursor-not-allowed disabled:opacity-50',
        activo ? 'border-brand-500 bg-brand-50' : 'border-slate-200 bg-white hover:border-slate-300',
      )}
    >
      <span className={cn('mt-0.5 shrink-0', activo ? 'text-brand-700' : 'text-slate-500')}>{icono}</span>
      <span>
        <span className="block text-sm font-bold text-slate-900">{titulo}</span>
        <span className="block text-xs text-slate-600">{texto}</span>
      </span>
    </button>
  )
}
