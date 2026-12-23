'use client'

/**
 * La ventana de un archivo de citas con formato nuevo (SPEC-58). Solo la ve el
 * administrador: el Backend no manda las columnas a nadie mas.
 *
 * Dos pasos: que es cada columna, y como quedarian las primeras citas. La
 * fecha y los nombres se corrigen en el segundo, porque solo mirando el
 * resultado se nota que el 13/01 se leyo al reves o que el apellido va
 * primero. La vista previa se pide al entrar y al cambiar uno de esos ordenes:
 * el Backend permite 60 cada 10 minutos.
 *
 * Los ejemplos pueden ser nombres de pacientes: viven aqui mientras la ventana
 * esta abierta y no se guardan en ningun lado.
 */
import { useEffect, useRef, useState } from 'react'
import { ArrowRight, CaretLeft, CaretRight, CheckCircle, Table, UploadSimple, Warning } from '@phosphor-icons/react/dist/ssr'
import { Campo, Entrada, Seleccion } from '@/components/admin/Campos'
import { Button } from '@/components/ui/Button'
import { Skeleton } from '@/components/ui/Loader'
import Modal from '@/components/ui/Modal'
import { PasosDeVentana } from '@/components/ui/PasosDeVentana'
import { mensajeDeError, pedir } from '@/lib/api/cliente'
import { cuerpoDeCarga, lineaDeRechazo } from '@/lib/citas/carga-del-backend'
import {
  DATOS_DEL_ARCHIVO,
  MAXIMO_DEL_NOMBRE_DE_FORMATO,
  ORDENES_DEL_NOMBRE,
  ORDENES_DE_LA_FECHA,
  conDatoEnLaColumna,
  datoDeLaColumna,
  formatoParaElBackend,
  problemaDeLasColumnas,
  problemaDelNombreDelFormato,
  vistaPreviaDesdeBackend,
  type ColumnaDelArchivo,
  type ColumnasElegidas,
  type FormatoDesconocido,
  type VistaPreviaDeCarga,
} from '@/lib/citas/formato-de-carga'
import { RUTA_VISTA_PREVIA_DE_CARGA, type FormatoDelArchivo, type OrdenDeLaFecha, type OrdenDelNombre } from '@/lib/contratos/carga-de-agenda'
import { periodoEnPalabras } from '@/lib/reportes/resumen'
import { horaEn12 } from '@/lib/turnos/tiempo'

const PASOS = ['Columnas', 'Revisar y cargar'] as const
/** Pausa antes de pedir la vista previa: deja cambiar los dos ordenes seguidos. */
const MS_DE_PAUSA = 400

type Props = {
  archivo: File
  desconocido: FormatoDesconocido
  /** Milisegundos que se espera al servidor: leer el archivo tarda. */
  msLimite: number
  cargando: boolean
  /** Por que no se pudo cargar con este formato. */
  error: string | null
  alCargar: (formato: FormatoDelArchivo) => void
  alCerrar: () => void
}

export default function FormatoDeLaCarga({ archivo, desconocido, msLimite, cargando, error, alCargar, alCerrar }: Props) {
  const { columnas, propuesta } = desconocido
  const [paso, setPaso] = useState<1 | 2>(1)
  const [elegidas, setElegidas] = useState<ColumnasElegidas>(propuesta.columnas)
  const [ordenDeLaFecha, setOrdenDeLaFecha] = useState<OrdenDeLaFecha>(propuesta.ordenDeLaFecha)
  const [ordenDelNombre, setOrdenDelNombre] = useState<OrdenDelNombre>(propuesta.ordenDelNombre)
  const [nombre, setNombre] = useState('')
  const [intentado, setIntentado] = useState(false)
  const { vista, fallo } = useVistaPrevia({ activa: paso === 2, archivo, elegidas, ordenDeLaFecha, ordenDelNombre, msLimite })

  const problema = problemaDeLasColumnas(elegidas)
  const campoDelNombre = useRef<HTMLInputElement>(null)
  const problemaDelNombre = problemaDelNombreDelFormato(nombre)
  const nadaQueCargar = vista?.validas === 0

  function cargar() {
    setIntentado(true)
    if (nadaQueCargar) return
    if (problemaDelNombre) {
      // El campo queda debajo de la vista previa: el foco lo trae a la vista.
      campoDelNombre.current?.focus()
      return
    }
    alCargar(formatoParaElBackend({ nombre, columnas: elegidas, ordenDeLaFecha, ordenDelNombre }))
  }

  return (
    <Modal
      open
      onClose={() => {
        if (!cargando) alCerrar()
      }}
      size="xl"
      title="Archivo con formato nuevo"
      description={`${archivo.name}. Se configura una sola vez: desde la próxima, entra solo.`}
      headerIcon={
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-slate-200 text-slate-500">
          <Table size={18} />
        </span>
      }
      footer={
        <div className="flex w-full items-center justify-between gap-2">
          {paso === 1 ? (
            <>
              <Button variant="secondary" onClick={alCerrar}>
                Cancelar
              </Button>
              <Button onClick={() => setPaso(2)} disabled={problema !== null}>
                Siguiente
                <CaretRight size={16} weight="bold" aria-hidden="true" />
              </Button>
            </>
          ) : (
            <>
              <Button variant="secondary" onClick={() => setPaso(1)} disabled={cargando}>
                <CaretLeft size={16} weight="bold" aria-hidden="true" />
                Atrás
              </Button>
              <Button onClick={cargar} loading={cargando} disabled={nadaQueCargar}>
                <UploadSimple size={17} weight="bold" aria-hidden="true" />
                Guardar y cargar
              </Button>
            </>
          )}
        </div>
      }
    >
      <PasosDeVentana pasos={PASOS} actual={paso} className="mb-4" />
      {paso === 1 ? (
        <PasoDeLasColumnas columnas={columnas} elegidas={elegidas} problema={problema} alElegir={setElegidas} />
      ) : (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo etiqueta="Orden de la fecha">
              <Seleccion value={ordenDeLaFecha} onChange={(e) => setOrdenDeLaFecha(e.target.value as OrdenDeLaFecha)}>
                {ORDENES_DE_LA_FECHA.map((o) => (
                  <option key={o.valor} value={o.valor}>
                    {o.texto}
                  </option>
                ))}
              </Seleccion>
            </Campo>
            <Campo etiqueta="Nombres de pacientes y médicos">
              <Seleccion value={ordenDelNombre} onChange={(e) => setOrdenDelNombre(e.target.value as OrdenDelNombre)}>
                {ORDENES_DEL_NOMBRE.map((o) => (
                  <option key={o.valor} value={o.valor}>
                    {o.texto}
                  </option>
                ))}
              </Seleccion>
            </Campo>
          </div>

          <VistaPrevia vista={vista} fallo={fallo} />

          <Campo etiqueta="Nombre del formato" ayuda="Para reconocerlo en Ajustes. Si ya hay uno con ese nombre, se actualiza.">
            <Entrada
              ref={campoDelNombre}
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              maxLength={MAXIMO_DEL_NOMBRE_DE_FORMATO}
              placeholder="Por ejemplo, Excel de citas"
              autoComplete="off"
              aria-invalid={intentado && problemaDelNombre !== null}
            />
          </Campo>
          {intentado && problemaDelNombre ? <Alerta>{problemaDelNombre}</Alerta> : error ? <Alerta>{error}</Alerta> : null}
        </div>
      )}
    </Modal>
  )
}

function PasoDeLasColumnas({
  columnas,
  elegidas,
  problema,
  alElegir,
}: {
  columnas: readonly ColumnaDelArchivo[]
  elegidas: ColumnasElegidas
  problema: string | null
  alElegir: (elegidas: ColumnasElegidas) => void
}) {
  return (
    <>
      {/* Pegado arriba: con muchas columnas, lo que falta se sigue viendo al bajar. */}
      <div className="sticky -top-5 z-10 -mx-1 bg-white px-1 pb-3 pt-1">
        <p
          role="status"
          className={`flex items-start gap-2 rounded-lg border px-3 py-2.5 text-sm font-medium ${
            problema ? 'border-amber-200 bg-amber-50 text-amber-900' : 'border-emerald-200 bg-emerald-50 text-emerald-900'
          }`}
        >
          {problema ? (
            <Warning size={18} weight="fill" className="mt-px shrink-0 text-amber-600" aria-hidden="true" />
          ) : (
            <CheckCircle size={18} weight="fill" className="mt-px shrink-0 text-emerald-600" aria-hidden="true" />
          )}
          {problema ?? 'Ya está lo necesario. Revisa que cada columna diga lo correcto.'}
        </p>
      </div>
      <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
        {columnas.map((columna) => {
          const dato = datoDeLaColumna(elegidas, columna.titulo)
          return (
            <li key={columna.titulo} className={`grid items-center gap-x-4 gap-y-2 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_auto_15rem] ${dato ? '' : 'bg-slate-50/70'}`}>
              <div className="min-w-0">
                <p className="break-words text-sm font-semibold text-slate-900">{columna.titulo}</p>
                <p className="mt-0.5 break-words text-xs leading-5 text-slate-500">
                  {columna.ejemplos.length > 0 ? columna.ejemplos.join(' · ') : 'Sin datos en el archivo'}
                </p>
              </div>
              <ArrowRight size={16} weight="bold" className={`hidden sm:block ${dato ? 'text-brand-600' : 'text-slate-300'}`} aria-hidden="true" />
              <Seleccion
                aria-label={`Qué trae la columna ${columna.titulo}`}
                value={dato ?? ''}
                onChange={(e) => alElegir(conDatoEnLaColumna(elegidas, columna.titulo, e.target.value))}
              >
                <option value="">No usar</option>
                {DATOS_DEL_ARCHIVO.map((d) => (
                  <option key={d.campo} value={d.campo}>
                    {d.texto}
                  </option>
                ))}
              </Seleccion>
            </li>
          )
        })}
      </ul>
    </>
  )
}

function VistaPrevia({ vista, fallo }: { vista: VistaPreviaDeCarga | null; fallo: string | null }) {
  if (fallo) return <Alerta>{fallo}</Alerta>
  if (!vista) {
    return (
      <div className="space-y-2 rounded-lg border border-slate-200 p-4" aria-busy="true" aria-label="Leyendo el archivo">
        <Skeleton className="h-4 w-56 max-w-full" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
      </div>
    )
  }
  return (
    <section className="overflow-hidden rounded-lg border border-slate-200" aria-label="Así quedarían las citas">
      <div className="border-b border-slate-200 bg-slate-50 px-4 py-2.5">
        <p className="text-sm font-semibold text-slate-900">
          {vista.validas === 0 ? 'Ninguna cita se pudo leer' : `${vista.validas === 1 ? '1 cita lista' : `${vista.validas} citas listas`} para cargar`}
          {vista.rechazadas > 0 && vista.validas > 0 ? <span className="font-medium text-amber-700"> · {vista.rechazadas} con problemas</span> : null}
        </p>
        <p className="mt-0.5 text-xs text-slate-500">
          {vista.validas === 0 ? 'Prueba otro orden de la fecha, o vuelve atrás y revisa las columnas.' : 'Mira que la fecha, la hora y los nombres estén bien.'}
        </p>
      </div>
      <ul className="divide-y divide-slate-100">
        {vista.citas.map((cita) => (
          <li key={cita.fila} className="grid gap-x-4 gap-y-0.5 px-4 py-2.5 text-sm sm:grid-cols-[10.5rem_minmax(0,1fr)]">
            <span className="tabular-nums text-slate-600">
              {cita.fecha ? periodoEnPalabras(cita.fecha, cita.fecha) : 'Sin fecha'}
              <span className="block font-semibold text-slate-900">{cita.hora ? horaEn12(cita.hora) : 'Sin hora'}</span>
            </span>
            <span className="min-w-0">
              <span className="block break-words font-semibold text-slate-900">{cita.paciente || 'Sin nombre'}</span>
              <span className="block break-words text-slate-600">
                Con {cita.medico || 'médico sin nombre'}
                {cita.documento ? ` · Doc. ${cita.documento}` : null}
              </span>
            </span>
          </li>
        ))}
      </ul>
      {vista.problemas.length > 0 ? (
        <ul className="space-y-1 border-t border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-900">
          {vista.problemas.map((problema) => (
            <li key={lineaDeRechazo(problema)}>{lineaDeRechazo(problema)}</li>
          ))}
        </ul>
      ) : null}
    </section>
  )
}

/** Un aviso al final de la ventana puede salir fuera de la vista: al aparecer, se acerca. */
const acercar = (nodo: HTMLElement | null) => nodo?.scrollIntoView({ block: 'nearest' })

function Alerta({ children }: { children: string }) {
  return (
    <p ref={acercar} role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm font-medium text-red-800">
      <Warning size={18} weight="fill" className="mt-px shrink-0 text-red-600" aria-hidden="true" />
      {children}
    </p>
  )
}

/** Como quedarian las citas con lo elegido. No escribe nada en el servidor. */
function useVistaPrevia({
  activa,
  archivo,
  elegidas,
  ordenDeLaFecha,
  ordenDelNombre,
  msLimite,
}: {
  activa: boolean
  archivo: File
  elegidas: ColumnasElegidas
  ordenDeLaFecha: OrdenDeLaFecha
  ordenDelNombre: OrdenDelNombre
  msLimite: number
}) {
  const [vista, setVista] = useState<VistaPreviaDeCarga | null>(null)
  const [fallo, setFallo] = useState<string | null>(null)

  useEffect(() => {
    if (!activa) return
    const corte = new AbortController()
    setVista(null)
    setFallo(null)
    const espera = setTimeout(async () => {
      try {
        const formato = formatoParaElBackend({ columnas: elegidas, ordenDeLaFecha, ordenDelNombre })
        const cuerpo = await pedir<unknown>(RUTA_VISTA_PREVIA_DE_CARGA, {
          method: 'POST',
          body: cuerpoDeCarga(archivo, archivo.name, false, formato),
          msLimite,
          signal: corte.signal,
        })
        if (corte.signal.aborted) return
        const leida = vistaPreviaDesdeBackend(cuerpo)
        if (leida) setVista(leida)
        else setFallo('El servidor no devolvió la vista previa. Puedes cargar el archivo igual.')
      } catch (error) {
        if (!corte.signal.aborted) setFallo(mensajeDeError(error) ?? 'No se pudo leer el archivo.')
      }
    }, MS_DE_PAUSA)
    return () => {
      clearTimeout(espera)
      corte.abort()
    }
  }, [activa, archivo, elegidas, ordenDeLaFecha, ordenDelNombre, msLimite])

  return { vista, fallo }
}
