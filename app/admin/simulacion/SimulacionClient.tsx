'use client'

/**
 * Simulacion (SPEC-62), solo para el usuario de prueba: la cartelera de la sala con
 * llamados inventados, al ritmo que se elija, para ver como queda y oir como suena.
 * Todo pasa en este navegador: solo lee del Backend y no llega a los televisores.
 */
import { useCallback, useMemo, useState } from 'react'
import Link from 'next/link'
import { ArrowCounterClockwise, ArrowsOut, ChatCircleText, CloudSun, Megaphone, Pause, Play, SpeakerSlash, Sun, UsersThree, type Icon } from '@phosphor-icons/react'
import { OpcionesDeAjuste } from '@/app/admin/ajustes/OpcionesDeAjuste'
import { NotaDeApartado } from '@/app/admin/ajustes/PanelPorApartados'
import { CarteleraAEscala, MarcoDelTelevisor } from '@/app/pantalla/TelevisorEnPequeno'
import { horaColombiana, useAhora } from '@/app/pantalla/Reloj'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { direccionDeSeccion } from '@/lib/ajustes/secciones'
import { AJUSTES_AL_ABRIR, ESCENARIOS, escenarioDe, type AjustesDeLaSimulacion, type EscenarioId } from '@/lib/simulacion/escenarios'
import { enEspera } from '@/lib/simulacion/motor'
import { SIN_DATOS, armarSala } from '@/lib/simulacion/sala'
import { fraseDelLlamado, ritmoDeLaVoz } from '@/lib/simulacion/voz'
import { MS_CAMPANA, desbloquearAudio } from '@/lib/turnos/anuncio'
import { msEstimadosDeLocucion } from '@/lib/turnos/cadena-de-voz'
import type { CasillaPantalla } from '@/lib/turnos/types'
import { suenaLaCampana, suenaLaVoz, type QueSuena } from '@/lib/voz/que-suena'
import { ControlesDeLaSimulacion, type Origen } from './ControlesDeLaSimulacion'
import { PantallaCompleta } from './PantallaCompleta'
import { useDatosDeLaSimulacion } from './useDatosDeLaSimulacion'
import { useSimulacion } from './useSimulacion'
import { useVozDeLaSala, type CuentaDeLaVoz } from './useVozDeLaSala'

const ICONO_DEL_ESCENARIO: Record<EscenarioId, Icon> = { tranquila: CloudSun, normal: Sun, pico: UsersThree }

const enSegundos = (segundos: number) => segundos.toLocaleString('es-CO', { maximumFractionDigits: 1 })

export default function SimulacionClient() {
  const { configuracion, voz, queSuena: guardado, volumenDeLaCampana, datos, fallo } = useDatosDeLaSimulacion()
  const [ajustes, setAjustes] = useState<AjustesDeLaSimulacion>(AJUSTES_AL_ABRIR)
  const [origen, setOrigen] = useState<Origen>('inventados')
  const [nombresLargos, setNombresLargos] = useState(false)
  /** `null`: lo de Ajustes. */
  const [sonidoElegido, setSonidoElegido] = useState<QueSuena | null>(null)
  const [completa, setCompleta] = useState(false)
  const ahora = useAhora()

  const queSuena = sonidoElegido ?? guardado ?? 'campana-y-voz'
  const { consultorios, ventanillas } = ajustes
  const sala = useMemo(
    () => armarSala({ consultorios, ventanillas, nombresLargos: nombresLargos && origen === 'inventados', datos: origen === 'mios' ? (datos ?? SIN_DATOS) : SIN_DATOS }),
    [consultorios, ventanillas, nombresLargos, origen, datos],
  )

  const { cuenta, anunciar, callar, reiniciar: reiniciarLaVoz } = useVozDeLaSala(voz, queSuena, volumenDeLaCampana)
  const alLlamar = useCallback(
    (casillas: CasillaPantalla[]) => anunciar(casillas.map((c) => ({ identidad: `${c.turnoId}-${c.vecesLlamado}`, texto: fraseDelLlamado(voz, c) }))),
    [anunciar, voz],
  )
  const { corriendo, setCorriendo, estado, casillas, resaltes, llamarAhora, reiniciar } = useSimulacion(sala, ajustes, alLlamar)

  const cambiar = useCallback((cambios: Partial<AjustesDeLaSimulacion>) => setAjustes((actuales) => ({ ...actuales, ...cambios })), [])

  function alternar() {
    // El navegador solo deja sonar despues de un toque: este es.
    void desbloquearAudio()
    if (corriendo) callar()
    setCorriendo(!corriendo)
  }

  function llamar() {
    void desbloquearAudio()
    llamarAhora()
  }

  function empezarDeNuevo() {
    setCorriendo(false)
    reiniciar()
    reiniciarLaVoz()
  }

  const empezada = estado.ms > 0
  const esperando = enEspera(estado)
  const conVoz = suenaLaVoz(queSuena)

  /** Lo que dura cada anuncio: medido en cuanto se dice uno; antes, estimado con una frase de esta sala. */
  const segundosPorAnuncio = useMemo(() => {
    const ejemplo = fraseDelLlamado(voz, { ...sala.puestos[0], nombrePaciente: sala.personas[0].nombre })
    const hablando = cuenta.dichos > 0 ? cuenta.msHablados / cuenta.dichos : msEstimadosDeLocucion(ejemplo, voz.velocidad)
    return (hablando + (suenaLaCampana(queSuena) ? MS_CAMPANA : 0)) / 1000
  }, [voz, sala, cuenta.dichos, cuenta.msHablados, queSuena])
  const ritmo = ritmoDeLaVoz(segundosPorAnuncio, ajustes)

  const cartelera = {
    casillas,
    configuracion,
    resaltes,
    hora: ahora ? horaColombiana(ahora) : null,
    conexion: 'en-vivo' as const,
    mensajeSinLlamados: 'Aún no se ha llamado ningún turno.',
  }

  return (
    <div className="space-y-5">
      <section aria-label="Escenarios" className="[&>div]:lg:grid-cols-3">
        <OpcionesDeAjuste
          etiqueta="Empieza con un escenario"
          opciones={ESCENARIOS.map(({ id, titulo, detalle }) => ({ id, titulo, detalle, icono: ICONO_DEL_ESCENARIO[id] }))}
          elegida={escenarioDe(ajustes)}
          alElegir={(id) => cambiar(ESCENARIOS.find((escenario) => escenario.id === id)?.ajustes ?? {})}
        />
      </section>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_26.5rem]">
        <Card padded={false} className="p-4 sm:p-5 xl:sticky xl:top-6">
          {/* A pantalla completa no se pinta dos veces. */}
          <MarcoDelTelevisor etiqueta={`El televisor de la sala con ${casillas.filter((c) => c.turnoId).length} turnos`}>
            {(ancho) => (completa ? null : <CarteleraAEscala ancho={ancho} {...cartelera} />)}
          </MarcoDelTelevisor>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Button type="button" onClick={alternar}>
              {corriendo ? <Pause size={17} weight="fill" /> : <Play size={17} weight="fill" />}
              {corriendo ? 'Pausar' : empezada ? 'Continuar' : 'Iniciar'}
            </Button>
            <Button type="button" variant="secondary" onClick={llamar} disabled={esperando === 0}>
              <Megaphone size={17} weight="bold" />
              Llamar ahora
            </Button>
            <Button type="button" variant="secondary" onClick={empezarDeNuevo} disabled={!empezada}>
              <ArrowCounterClockwise size={17} weight="bold" />
              Reiniciar
            </Button>
            <Button type="button" variant="secondary" onClick={() => setCompleta(true)} className="sm:ml-auto">
              <ArrowsOut size={17} weight="bold" />
              Pantalla completa
            </Button>
          </div>

          <LoQueSeOye cuenta={cuenta} conVoz={conVoz} />

          <dl className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-xl bg-borde ring-1 ring-borde sm:grid-cols-4">
            <Dato nombre="En espera" valor={esperando} />
            <Dato nombre="Llamados" valor={estado.llamadas + estado.repetidos} detalle={estado.repetidos ? `${estado.repetidos} repetidos` : undefined} />
            <Dato nombre="Anuncios dichos" valor={cuenta.dichos} detalle={conVoz ? `${enSegundos(segundosPorAnuncio)} s cada uno` : undefined} />
            <Dato nombre="Sin anunciar" valor={cuenta.sinDecir} alerta={cuenta.sinDecir > 0} detalle={cuenta.sinDecir ? 'Esperaron más de 20 s' : undefined} />
          </dl>

          {conVoz && !ritmo.alcanza ? (
            <NotaDeApartado className="mt-4">
              La voz no alcanza a decir todos los llamados: cada anuncio dura unos {enSegundos(segundosPorAnuncio)} s.
              {ajustes.llamadosALaVez > 1 ? ` Con ${ajustes.llamadosALaVez} llamados a la vez, deja` : ' Deja'} al menos {ritmo.cadaCuantosSegundos} s entre uno y otro.
            </NotaDeApartado>
          ) : null}
          {corriendo && esperando === 0 ? (
            <p role="status" className="mt-4 text-[13px] leading-5 text-tinta-suave">
              No queda nadie en espera: el próximo llamado sale cuando llegue alguien. Haz que los pacientes lleguen más seguido para llamar sin pausas.
            </p>
          ) : null}
        </Card>

        <Card padded={false} className="p-5">
          <ControlesDeLaSimulacion
            ajustes={ajustes}
            alCambiar={cambiar}
            origen={origen}
            alElegirOrigen={setOrigen}
            datos={datos}
            fallo={fallo}
            nombresLargos={nombresLargos}
            alCambiarNombres={setNombresLargos}
            queSuena={queSuena}
            alElegirSonido={setSonidoElegido}
          />
        </Card>
      </div>

      <p className="text-[13px] leading-5 text-tinta-suave">
        Nada de esto se guarda ni llega a los televisores. Suena con la voz de este navegador; en el televisor puede variar. Las columnas, la voz y el texto del anuncio son los de{' '}
        <Link href={direccionDeSeccion('sala')} className="font-medium text-brand-700 underline underline-offset-2">
          Ajustes, Sala de espera
        </Link>
        .
      </p>

      {completa ? (
        <PantallaCompleta cartelera={cartelera} corriendo={corriendo} alAlternar={alternar} alLlamar={llamar} hayAQuienLlamar={esperando > 0} alCerrar={() => setCompleta(false)} />
      ) : null}
    </div>
  )
}

/** La frase que suena ahora, escrita. */
function LoQueSeOye({ cuenta, conVoz }: { cuenta: CuentaDeLaVoz; conVoz: boolean }) {
  const Icono = conVoz ? ChatCircleText : SpeakerSlash
  const texto = !conVoz ? 'La voz está apagada en esta simulación.' : cuenta.sinVoz ? 'Este navegador no tiene voz en español. Abre esta página en Chrome o Edge para oírla.' : (cuenta.diciendo ?? 'En silencio.')
  return (
    <div className="mt-4 flex min-h-14 items-center gap-3 rounded-xl bg-slate-50 px-4 py-3">
      <Icono size={22} weight="fill" aria-hidden className={cuenta.diciendo ? 'shrink-0 text-brand-600' : 'shrink-0 text-slate-400'} />
      <p className={cuenta.diciendo ? 'min-w-0 flex-1 text-[15px] font-semibold leading-6 text-tinta' : 'min-w-0 flex-1 text-sm leading-6 text-tinta-suave'}>{texto}</p>
      {cuenta.enCola > 0 ? <span className="shrink-0 text-[13px] tabular-nums text-tinta-suave">{cuenta.enCola} por decir</span> : null}
    </div>
  )
}

function Dato({ nombre, valor, detalle, alerta = false }: { nombre: string; valor: number; detalle?: string; alerta?: boolean }) {
  return (
    <div className="flex flex-col bg-white px-4 py-3">
      <dt className="text-[13px] text-tinta-suave">{nombre}</dt>
      <dd className={alerta ? 'text-xl font-semibold tabular-nums text-amber-700' : 'text-xl font-semibold tabular-nums text-tinta'}>{valor}</dd>
      <dd className="min-h-4 text-xs leading-4 text-tinta-suave">{detalle}</dd>
    </div>
  )
}
