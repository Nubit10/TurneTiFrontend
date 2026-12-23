'use client'

/**
 * Tarjeta "Voz del llamado" de Ajustes > Sala de espera > Sonido y voz
 * (SPEC-26, SPEC-27): que dice el televisor al
 * llamar. El texto lo arma el Backend; aqui se elige que piezas y como, y la
 * vista previa la devuelve el Backend sin guardar. Lee y guarda con
 * `useVozDelLlamado`.
 */
import type { ReactNode } from 'react'
import { Broadcast, Play, WarningCircle } from '@phosphor-icons/react/dist/ssr'
import EmptyState from '@/components/ui/EmptyState'
import { Button } from '@/components/ui/Button'
import { Skeleton } from '@/components/ui/Loader'
import { Slider } from '@/components/ui/slider'
import { Campo, Entrada, Interruptor, Seleccion } from '@/components/admin/Campos'
import {
  LARGO_MAXIMO_DE_FRASE,
  VELOCIDAD_MAXIMA,
  VELOCIDAD_MINIMA,
  errorDeLaVoz,
  type AjustesDeVoz,
  type PiezaDeVoz,
  type VistasPrevias,
  type VozDelServidorDisponible,
} from '@/lib/voz/backend'
import { ConsultoriosDichos, FrasesPorServicio, ListaDePiezas } from './PiezasDeLaVoz'
import { useVozDelLlamado, type CatalogoDeLaVoz } from './useVozDelLlamado'
import { TarjetaDeAjuste } from './piezas'

/** `sonidoActivo`: el sonido guardado de los televisores; apagado, manda sobre la voz (SPEC-52). */
export default function TarjetaVozDelLlamado({ sonidoActivo }: { sonidoActivo: boolean }) {
  const voz = useVozDelLlamado(true)
  const problema = voz.borrador ? errorDeLaVoz(voz.borrador) : null

  return (
    <TarjetaDeAjuste
      titulo="Voz del llamado"
      descripcion="Lo que dicen el televisor y la pantalla de la sala al llamar a un paciente."
      pie={
        <>
          <Button variant="secondary" onClick={() => voz.lectura && voz.cambiar(voz.lectura.ajustes)} disabled={voz.guardando || !voz.lectura}>
            Descartar
          </Button>
          <Button variant="secondary" onClick={() => void voz.probar()} loading={voz.probando} disabled={!sonidoActivo || !voz.borrador || problema !== null}>
            <Broadcast size={17} weight="bold" />
            Probar en los TV
          </Button>
          <Button onClick={() => void voz.guardar()} loading={voz.guardando} disabled={!voz.borrador || problema !== null}>
            Guardar voz
          </Button>
        </>
      }
    >
      {sonidoActivo ? null : (
        <p role="status" className="mb-6 rounded-xl bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900">
          El sonido de los televisores está apagado: no se oye ni la campana ni la voz. Enciéndelo y guárdalo en «Sonido de los televisores» para que se oiga lo que elijas aquí.
        </p>
      )}
      {voz.fallo ? (
        <EmptyState
          icon={WarningCircle}
          title="No se pudo cargar la voz"
          description={voz.fallo}
          action={
            <Button variant="secondary" onClick={() => void voz.reintentar()}>
              Reintentar
            </Button>
          }
        />
      ) : voz.borrador && voz.lectura && voz.catalogo ? (
        <Formulario
          ajustes={voz.borrador}
          opciones={voz.lectura.opciones}
          catalogo={voz.catalogo}
          vistas={voz.vistas}
          problema={problema}
          cambiar={voz.cambiar}
          vozDelServidor={voz.lectura.vozDelServidor}
          escuchar={voz.escuchar}
          escuchando={voz.escuchando}
        />
      ) : (
        <Skeleton className="h-64 w-full" />
      )}
    </TarjetaDeAjuste>
  )
}

interface FormularioProps {
  ajustes: AjustesDeVoz
  opciones: PiezaDeVoz[]
  catalogo: CatalogoDeLaVoz
  vistas: VistasPrevias | null
  problema: string | null
  cambiar: (ajustes: AjustesDeVoz) => void
  vozDelServidor: VozDelServidorDisponible | null
  escuchar: (consultorio?: { id: string; textoDeRespaldo: string }) => Promise<void>
  /** `'ejemplo'`, el id de un consultorio, o `null`. */
  escuchando: string | null
}

function Formulario({ ajustes, opciones, catalogo, vistas, problema, cambiar, vozDelServidor, escuchar, escuchando }: FormularioProps) {
  const poner = <C extends keyof AjustesDeVoz>(clave: C, valor: AjustesDeVoz[C]) => cambiar({ ...ajustes, [clave]: valor })

  return (
    <div className="space-y-6">
      {vozDelServidor && !vozDelServidor.disponible ? (
        <p role="status" className="rounded-xl bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900">
          La voz del servidor no está instalada; cada televisor usa la suya.
        </p>
      ) : null}
      <VistaPrevia vistas={vistas} ajustes={ajustes} servicios={catalogo.servicios} escuchar={() => void escuchar()} escuchando={escuchando === 'ejemplo'} ocupado={escuchando !== null} />
      {problema ? (
        <p role="alert" className="rounded-xl bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900">
          {problema}
        </p>
      ) : null}

      <Fila titulo="Voz encendida" detalle="Apagada, el llamado no se dice: solo suena la campana.">
        <Interruptor activo={ajustes.activa} onChange={(valor) => poner('activa', valor)} etiqueta="Voz encendida" />
      </Fila>

      <Bloque titulo="Qué se dice y en qué orden">
        <ListaDePiezas piezas={ajustes.piezas} opciones={opciones} alCambiar={(piezas) => poner('piezas', piezas)} />
      </Bloque>

      <div className="grid gap-4 sm:grid-cols-2">
        <Campo etiqueta="Nombre">
          <Seleccion value={ajustes.formatoNombre} onChange={(e) => poner('formatoNombre', e.target.value === 'completo' ? 'completo' : 'corto')}>
            <option value="corto">Corto: primer nombre y primer apellido</option>
            <option value="completo">Completo</option>
          </Seleccion>
        </Campo>
        <Campo etiqueta="Voz">
          <Seleccion value={ajustes.genero} onChange={(e) => poner('genero', e.target.value === 'hombre' ? 'hombre' : 'mujer')}>
            <option value="mujer">Mujer</option>
            <option value="hombre">Hombre</option>
          </Seleccion>
        </Campo>
        <Campo etiqueta={`Velocidad (${ajustes.velocidad.toFixed(1)}x)`}>
          <Slider min={VELOCIDAD_MINIMA} max={VELOCIDAD_MAXIMA} paso={0.1} valor={ajustes.velocidad} alCambiar={(valor) => poner('velocidad', valor)} aria-label="Velocidad" />
        </Campo>
        <Campo etiqueta={`Volumen de la voz (${Math.round(ajustes.volumen * 100)}%)`}>
          <Slider min={0} max={1} paso={0.05} valor={ajustes.volumen} alCambiar={(valor) => poner('volumen', valor)} aria-label="Volumen de la voz" />
        </Campo>
      </div>

      <Fila titulo="Campana antes de hablar" detalle="Un “tin tin” antes de decir el llamado.">
        <Interruptor activo={ajustes.campana} onChange={(valor) => poner('campana', valor)} etiqueta="Campana antes de hablar" />
      </Fila>

      <Campo etiqueta="Frase del consultorio" ayuda="{number} es el número del consultorio. Vacía, se usa “consultorio número {number}”.">
        <Entrada value={ajustes.fraseDelConsultorio} maxLength={LARGO_MAXIMO_DE_FRASE} onChange={(e) => poner('fraseDelConsultorio', e.target.value)} />
      </Campo>

      <Bloque titulo="Frase para un servicio" detalle="Opcional. Por ejemplo: consultorio número {number}, odontología.">
        <FrasesPorServicio
          servicios={catalogo.servicios}
          valores={ajustes.frasePorServicio}
          vistas={vistas?.porServicio ?? {}}
          alCambiar={(valores) => poner('frasePorServicio', valores)}
        />
      </Bloque>

      <Bloque titulo="Cómo se dice cada consultorio" detalle="Opcional. Un número (“7”) reemplaza el número en la frase; un texto (“ruta materna”) se dice tal cual.">
        <ConsultoriosDichos
          consultorios={catalogo.consultorios}
          valores={ajustes.consultorioDicho}
          vistas={vistas?.porConsultorio ?? {}}
          alCambiar={(valores) => poner('consultorioDicho', valores)}
          alEscuchar={(consultorio) => void escuchar({ id: consultorio.id, textoDeRespaldo: vistas?.porConsultorio[consultorio.id] ?? vistas?.ejemplo ?? '' })}
          escuchando={escuchando}
        />
      </Bloque>
    </div>
  )
}

interface VistaPreviaProps {
  vistas: VistasPrevias | null
  ajustes: AjustesDeVoz
  servicios: { id: string; nombre: string }[]
  /** Pide el audio al servidor y lo suena en este navegador (SPEC-28). */
  escuchar: () => void
  escuchando: boolean
  ocupado: boolean
}

function VistaPrevia({ vistas, ajustes, servicios, escuchar, escuchando, ocupado }: VistaPreviaProps) {
  const ejemplo = vistas?.ejemplo ?? ''
  const porServicio = servicios.filter((s) => vistas?.porServicio[s.id])
  return (
    <div aria-live="polite" className="space-y-2 rounded-xl bg-slate-50 px-4 py-3">
      <p className="text-xs font-semibold uppercase tracking-wide text-tinta-suave">Vista previa {ajustes.activa ? '' : '(la voz está apagada)'}</p>
      <div className="flex items-start gap-3">
        <p className="flex-1 text-lg font-semibold leading-7 text-tinta">{ejemplo || '…'}</p>
        <Button size="sm" variant="secondary" onClick={escuchar} loading={escuchando} disabled={!ejemplo || (ocupado && !escuchando)} aria-label="Escuchar el ejemplo en este equipo">
          <Play size={16} weight="fill" />
          Escuchar
        </Button>
      </div>
      {porServicio.length ? (
        <ul className="space-y-0.5 text-sm text-tinta-suave">
          {porServicio.map((s) => (
            <li key={s.id}>
              <span className="font-semibold text-tinta">{s.nombre}:</span> {vistas?.porServicio[s.id]}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}

function Fila({ titulo, detalle, children }: { titulo: string; detalle: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border border-borde px-4 py-3">
      <div>
        <p className="text-sm font-semibold text-tinta">{titulo}</p>
        <p className="text-xs text-tinta-suave">{detalle}</p>
      </div>
      {children}
    </div>
  )
}

function Bloque({ titulo, detalle, children }: { titulo: string; detalle?: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <div>
        <h3 className="text-sm font-semibold text-tinta">{titulo}</h3>
        {detalle ? <p className="text-xs leading-5 text-tinta-suave">{detalle}</p> : null}
      </div>
      {children}
    </section>
  )
}
