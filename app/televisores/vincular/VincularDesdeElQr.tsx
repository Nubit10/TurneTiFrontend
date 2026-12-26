'use client'

/**
 * Lo que se ve al escanear el QR del televisor (SPEC-40): el codigo ya
 * puesto y dos caminos, televisor nuevo (piso, nombre y salas que muestra) o «Agregar aparato»
 * a uno que ya existe (hasta 3, SPEC-43). Pensado para el celular: una columna, botones grandes.
 */
import { useState } from 'react'
import Link from 'next/link'
import { Plus } from '@phosphor-icons/react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Campo, Entrada, Seleccion } from '@/components/admin/Campos'
import { pedir } from '@/lib/api/cliente'
import SelectorDePiso from '@/components/salas/SelectorDePiso'
import { MAXIMO_DE_APARATOS, RUTA_VINCULAR_TELEVISOR, rutaAgregarAparato } from '@/lib/contratos/salas'
import { MAXIMO_NOMBRE_DEL_TELEVISOR, errorDelNombreDelTelevisor, siguienteNombreDeTelevisor } from '@/lib/pantallas/diseno-del-televisor'
import { nombreDelPiso, pisoYSala, pisosEnUso } from '@/lib/pantallas/pisos'
import { errorDeLasSalas, loQueMuestraEnPalabras, salasDeEntrada, salasDelPiso } from '@/lib/pantallas/que-muestra'
import { cuerpoDeAgregarAparato, cuerpoDeVincularTelevisor, esCodigoCompleto, vinculacionRespondida, type AparatoVinculado } from '@/lib/pantallas/vinculacion'
import { cn } from '@/lib/ui'
import { CampoDelCodigo, TituloDeQueMuestra, VinculoHecho, errorDelVinculo, type ErrorDelVinculo } from '@/app/admin/pantallas/VincularTelevisor'
import QueMuestra from '@/app/admin/pantallas/QueMuestra'
import { useSalas } from '@/app/admin/pantallas/useSalas'

const TELEVISORES_EN_AJUSTES = '/admin/ajustes?seccion=sala&parte=televisores'

type Camino = 'nuevo' | 'existente'

export default function VincularDesdeElQr({ codigoInicial }: { codigoInicial: string }) {
  const { estado, salas, televisores, recargar } = useSalas()
  const enUso = pisosEnUso(salas, televisores)
  const [pisoElegido, setPisoElegido] = useState<number | null>(null)
  const piso = pisoElegido ?? enUso[0] ?? 1
  const delPiso = salasDelPiso(salas, piso)
  /** null = sin tocar: va la única del piso, o las que ningún televisor muestra. */
  const [elegidas, setElegidas] = useState<string[] | null>(null)
  const salaIds = elegidas ?? salasDeEntrada(delPiso)
  const [codigo, setCodigo] = useState(codigoInicial)
  const [camino, setCamino] = useState<Camino>('nuevo')
  const [nombreEscrito, setNombreEscrito] = useState<string | null>(null)
  const [televisorId, setTelevisorId] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<ErrorDelVinculo | null>(null)
  const [hecho, setHecho] = useState<{ nombre: string; lugar: string | null; aparato: AparatoVinculado } | null>(null)

  const nombre = nombreEscrito ?? siguienteNombreDeTelevisor(televisores.filter((t) => t.piso === piso).map((t) => t.nombre))
  const elegido = televisores.find((t) => t.id === televisorId) ?? null
  const problemaDelNombre = camino === 'nuevo' ? errorDelNombreDelTelevisor(nombre) : null
  const listo = esCodigoCompleto(codigo) && (camino === 'nuevo' ? !problemaDelNombre && !errorDeLasSalas(salaIds, false) : elegido !== null && elegido.aparatos.length < MAXIMO_DE_APARATOS)

  async function vincular() {
    if (!listo) return
    setEnviando(true)
    setError(null)
    try {
      if (camino === 'nuevo') {
        const respuesta = await pedir<unknown>(RUTA_VINCULAR_TELEVISOR, {
          method: 'POST',
          body: JSON.stringify(cuerpoDeVincularTelevisor(codigo, nombre, piso, salaIds)),
        })
        const { televisor, aparato } = vinculacionRespondida(respuesta)
        setHecho({ nombre: televisor?.nombre ?? nombre.trim(), lugar: pisoYSala(piso, loQueMuestraEnPalabras(salaIds, salas)), aparato })
      } else if (elegido) {
        const respuesta = await pedir<unknown>(rutaAgregarAparato(elegido.id), { method: 'POST', body: JSON.stringify(cuerpoDeAgregarAparato(codigo)) })
        setHecho({ nombre: elegido.nombre, lugar: pisoYSala(elegido.piso, elegido.salaIds.length ? loQueMuestraEnPalabras(elegido.salaIds, salas) : null), aparato: vinculacionRespondida(respuesta).aparato })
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
        <VinculoHecho nombre={hecho.nombre} lugar={hecho.lugar} aparato={hecho.aparato} />
        <div className="mt-4 flex justify-center">
          <Link href={TELEVISORES_EN_AJUSTES} className="text-sm font-semibold text-brand-700 hover:underline">
            Ir a Salas y televisores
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

        {estado.tipo === 'cargando' ? <p className="text-center text-sm text-slate-500">Cargando los pisos…</p> : null}
        {estado.tipo === 'error' ? (
          <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
            {estado.mensaje}
          </p>
        ) : null}
        {estado.tipo === 'listo' ? (
          <>
            <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Qué quieres hacer">
              <OpcionDeCamino activo={camino === 'nuevo'} onClick={() => setCamino('nuevo')} icono={<Plus size={18} weight="bold" />} titulo="Televisor nuevo" texto="Elige el piso, su nombre y qué salas muestra." />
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
                <SelectorDePiso
                  valor={piso}
                  enUso={enUso}
                  onChange={(nuevo) => {
                    setPisoElegido(nuevo)
                    setElegidas(null)
                  }}
                />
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
                  <TituloDeQueMuestra />
                  <QueMuestra salas={salas} piso={piso} valor={salaIds} onChange={setElegidas} alCrearSala={recargar} />
                </div>
              </div>
            ) : (
              <Campo etiqueta="Televisor">
                <Seleccion value={televisorId} onChange={(e) => setTelevisorId(e.target.value)}>
                  <option value="">Elige el televisor…</option>
                  {televisores.map((t) => (
                    <option key={t.id} value={t.id}>
                      {nombreDelPiso(t.piso)} · {t.nombre}
                      {` (${t.aparatos.length}/${MAXIMO_DE_APARATOS} dispositivos)`}
                    </option>
                  ))}
                </Seleccion>
                {elegido && elegido.aparatos.length >= MAXIMO_DE_APARATOS ? (
                  <span className="mt-1.5 block text-xs font-semibold text-red-700">Máximo {MAXIMO_DE_APARATOS} dispositivos por televisor. Desvincula uno en Salas y televisores → Configurar → Dispositivos.</span>
                ) : elegido?.vinculado ? (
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
