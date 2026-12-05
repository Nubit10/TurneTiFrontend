'use client'

import { Slider } from '@/components/ui/slider'
/**
 * Ajustes > Voz del llamado. Que dice el televisor al llamar (la frase de
 * cada ala, en `FrasesPorAla`) y como suena. Las reglas (vista previa, orden, falta de migracion) viven en
 * `lib/turnos/ajustes-de-voz.ts`; aqui solo se pintan.
 */
import { useState, type ReactNode } from 'react'
import { Broadcast } from '@phosphor-icons/react/dist/ssr'
import { Button } from '@/components/ui/Button'
import { toast } from '@/components/ui/toast'
import { Campo, Interruptor, Seleccion } from '@/components/admin/Campos'
import { mensajeDeError, pedir } from '@/lib/api/cliente'
import { soloSeVeEnPantalla } from '@/lib/turnos/ajustes-de-voz'
import { VELOCIDAD_MAXIMA, VELOCIDAD_MINIMA, algunaAlaDice, type FormatoNombre, type VozDelLlamado } from '@/lib/turnos/voz-del-llamado'
import { ConsultoriosDichos } from './ConsultoriosDichos'
import { EleccionDeVoz } from './EleccionDeVoz'
import { FrasesPorAla } from './FrasesPorAla'

const FORMATOS: { valor: FormatoNombre; texto: string }[] = [
  { valor: 'corto', texto: 'Primer nombre y primer apellido' },
  { valor: 'completo', texto: 'Nombre completo' },
]

type PanelVozProps = {
  voz: VozDelLlamado
  cambiar: (voz: VozDelLlamado) => void
  /** La base aun no tiene la columna: se puede probar, no guardar. */
  faltaMigrar: boolean
}

export default function PanelVoz({ voz, cambiar, faltaMigrar }: PanelVozProps) {
  const poner = <C extends keyof VozDelLlamado>(clave: C, valor: VozDelLlamado[C]) => cambiar({ ...voz, [clave]: valor })

  return (
    <div className="space-y-5">
      {faltaMigrar ? <AvisoFaltaMigrar /> : null}
      {soloSeVeEnPantalla(voz) ? <AvisoSinSonido /> : null}
      <EleccionDeVoz voz={voz} elegirGenero={(genero) => poner('genero', genero)} />
      <Fila titulo="Decir el llamado en voz alta" detalle="Apagada, la voz no dice el llamado.">
        <Interruptor activo={voz.activa} onChange={(valor) => poner('activa', valor)} etiqueta="Decir el llamado en voz alta" />
      </Fila>
      <FrasesPorAla voz={voz} cambiar={cambiar} />
      <ConsultoriosDichos voz={voz} cambiar={cambiar} />
      <Campo etiqueta="Cómo se dice el nombre">
        <Seleccion value={voz.formatoNombre} onChange={(e) => poner('formatoNombre', formatoDe(e.target.value))} disabled={!algunaAlaDice(voz, 'nombre')}>
          {FORMATOS.map((formato) => (
            <option key={formato.valor} value={formato.valor}>
              {formato.texto}
            </option>
          ))}
        </Seleccion>
      </Campo>
      <Deslizador
        etiqueta={`Velocidad (${voz.velocidad.toFixed(1)}x)`}
        min={VELOCIDAD_MINIMA}
        max={VELOCIDAD_MAXIMA}
        paso={0.1}
        valor={voz.velocidad}
        alCambiar={(valor) => poner('velocidad', valor)}
      />
      <Deslizador
        etiqueta={`Volumen de la voz (${Math.round(voz.volumen * 100)}%)`}
        min={0}
        max={1}
        paso={0.05}
        valor={voz.volumen}
        alCambiar={(valor) => poner('volumen', valor)}
      />
      <Fila titulo="Sonido de aviso (tin tin)" detalle="Apagado por defecto. Encendido, suena antes de la voz, o solo, si la voz está apagada.">
        <Interruptor activo={voz.sonidoDeAviso} onChange={(valor) => poner('sonidoDeAviso', valor)} etiqueta="Sonido de aviso (tin tin)" />
      </Fila>
      <VistaPrevia voz={voz} />
    </div>
  )
}

function formatoDe(valor: string): FormatoNombre {
  return valor === 'completo' ? 'completo' : 'corto'
}

function AvisoFaltaMigrar() {
  return (
    <p role="alert" className="rounded-xl bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900">
      Falta aplicar la actualización de la base para guardar la voz. Puedes probarla en los TV, pero todavía no se
      guarda; el resto de Ajustes funciona normal.
    </p>
  )
}

function AvisoSinSonido() {
  return (
    <p role="status" className="rounded-xl bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900">
      La voz y el sonido de aviso están apagados. Los llamados solo se verán en pantalla.
    </p>
  )
}

function Fila({ titulo, detalle, children }: { titulo: string; detalle: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 px-4 py-3">
      <div>
        <p className="text-sm font-semibold text-slate-800">{titulo}</p>
        <p className="text-xs text-slate-500">{detalle}</p>
      </div>
      {children}
    </div>
  )
}

type DeslizadorProps = { etiqueta: string; min: number; max: number; paso: number; valor: number; alCambiar: (valor: number) => void }

function Deslizador({ etiqueta, min, max, paso, valor, alCambiar }: DeslizadorProps) {
  return (
    <Campo etiqueta={etiqueta}>
      <Slider min={min} max={max} paso={paso} valor={valor} alCambiar={alCambiar} aria-label={etiqueta} />
    </Campo>
  )
}

function VistaPrevia({ voz }: { voz: VozDelLlamado }) {
  const [probando, setProbando] = useState(false)

  async function probarEnLosTelevisores() {
    setProbando(true)
    try {
      await pedir('/api/pantallas/voz/prueba', { method: 'POST', body: JSON.stringify(voz) })
      toast.success('Prueba enviada', 'Los televisores encendidos deberían decirla en unos segundos.')
    } catch (error) {
      toast.error('No se pudo probar la voz', mensajeDeError(error))
    } finally {
      setProbando(false)
    }
  }

  return (
    <div className="space-y-3 rounded-xl bg-slate-50 px-4 py-3">
      <p className="text-sm leading-6 text-slate-800">
        {voz.activa
          ? 'Los televisores encendidos dicen el ejemplo de consulta externa con esta voz, sin guardarla.'
          : 'La voz está apagada: el llamado no se dice.'}
      </p>
      <Button variant="secondary" size="sm" onClick={() => void probarEnLosTelevisores()} loading={probando}>
        <Broadcast size={17} weight="bold" />
        Probar en los TV
      </Button>
    </div>
  )
}
