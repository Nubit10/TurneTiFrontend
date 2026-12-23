'use client'

/**
 * Ajustes → Sala de espera → Sonido y voz (SPEC-59): Tipo de aviso, Voz, Texto
 * del anuncio y Consultorios, uno a la vez, con el anuncio al lado. Cada cambio se OYE en este
 * equipo (`useReproductor`), si no se apaga «Reproducir con cada cambio».
 *
 * Son dos guardados del Backend —el sonido y el volumen de la campana en
 * `/api/settings`, la voz en `/api/settings/voice`— con UNA sola barra: guarda
 * en cada uno solo lo que cambio. Si uno falla, sus cambios siguen ahi.
 */
import { useState } from 'react'
import { ChatCircleText, DoorOpen, SpeakerHigh, UserSound, WarningCircle } from '@phosphor-icons/react'
import { Button } from '@/components/ui/Button'
import EmptyState from '@/components/ui/EmptyState'
import { Skeleton } from '@/components/ui/Loader'
import { toast } from '@/components/ui/toast'
import { mensajeDeError } from '@/lib/api/cliente'
import type { AjustesDelNegocio } from '@/lib/ajustes-del-negocio/backend'
import type { ConfiguracionSistema } from '@/lib/turnos/types'
import { errorDeLaVoz, vozHaciaElBackend, vozQueSuena, type AjustesDeVoz, type PiezaDeVoz } from '@/lib/voz/backend'
import { esElMismoLugar, palabrasDelDato, type LugarDelAnuncio } from '@/lib/voz/frase-del-consultorio'
import { NOMBRE_DE_LO_QUE_SUENA, interruptoresDe, nombreDeLaVelocidad, queSuena, suenaLaCampana, suenaLaVoz, type QueSuena } from '@/lib/voz/que-suena'
import { NotaDeApartado, PanelPorApartados } from './PanelPorApartados'
import { ConsultoriosDelAnuncio } from './ConsultoriosDelAnuncio'
import { ApartadoTextoDelAnuncio, ApartadoTipoDeAviso, ApartadoVoz, NOMBRE_DEL_DATO_DICHO, NotaSinVoz } from './PiezasDeLaVoz'
import { VistaPreviaDelAnuncio } from './VistaPreviaDelAnuncio'
import { BarraDeGuardado } from './piezas'
import type { ResultadoDeGuardar } from './useAjustesDelNegocio'
import { useReproductor, type LoQueSeOye } from './useReproductor'
import { useVozDelLlamado } from './useVozDelLlamado'

type Sonido = Pick<ConfiguracionSistema, 'audioActivo' | 'volumen'>
type ApartadoDelSonido = 'aviso' | 'voz' | 'texto' | 'consultorios'

/** Al escribir, lo que se espera sin teclas antes de reproducir. */
const MS_AL_ESCRIBIR = 900

const enBackend = (ajustes: AjustesDeVoz) => JSON.stringify(vozHaciaElBackend(ajustes))
const conTexto = (registro: Record<string, string>) => Object.values(registro).filter((valor) => valor.trim()).length

/** "Nombre, consultorio" o "3 datos". */
function resumenDelTexto(ajustes: AjustesDeVoz): string {
  // Con tres o mas no caben los nombres en una linea y la fila de apartados saltaria.
  if (ajustes.piezas.length > 2) return `${ajustes.piezas.length} datos`
  const texto = ajustes.piezas.map((pieza) => (pieza === 'nombre' ? 'nombre' : NOMBRE_DEL_DATO_DICHO[pieza].toLocaleLowerCase('es'))).join(', ')
  return texto.charAt(0).toLocaleUpperCase('es') + texto.slice(1)
}

interface ParteSonidoProps {
  ajustes: AjustesDelNegocio
  guardar: (cambios: Partial<ConfiguracionSistema>) => Promise<ResultadoDeGuardar>
  alCerrarGuia: (() => void) | null
}

export default function ParteSonido({ ajustes, guardar, alCerrarGuia }: ParteSonidoProps) {
  const [apartado, setApartado] = useState<ApartadoDelSonido>('aviso')
  /** El sonido que se edita; `null` = igual a lo guardado. */
  const [borrador, setBorrador] = useState<Sonido | null>(null)
  const [guardando, setGuardando] = useState(false)
  const [automatico, setAutomatico] = useState(true)
  /** El servicio o consultorio que se edita, y el dato que se señala: la vista previa los muestra. */
  const [abierto, setAbierto] = useState<LugarDelAnuncio | null>(null)
  const [senalado, setSenalado] = useState<PiezaDeVoz | null>(null)
  /** Con cada «Descartar», Consultorios empieza de nuevo. */
  const [descartes, setDescartes] = useState(0)
  const voz = useVozDelLlamado(true)
  const guardado: Sonido = { audioActivo: ajustes.audioActivo, volumen: ajustes.volumen }
  const sonido = borrador ?? guardado
  const { sonando, avance, reproducir, detener, trasElCambio } = useReproductor(voz, sonido.volumen)

  if (voz.fallo) {
    return (
      <EmptyState
        icon={WarningCircle}
        title="No se pudo cargar el sonido"
        description={voz.fallo}
        action={
          <Button variant="secondary" onClick={() => void voz.reintentar()}>
            Reintentar
          </Button>
        }
      />
    )
  }
  if (!voz.borrador || !voz.lectura || !voz.catalogo) return <Skeleton className="h-96 w-full rounded-2xl" />

  const dicho = voz.borrador
  const lectura = voz.lectura
  const voces = lectura.vozDelServidor?.disponible ? lectura.vozDelServidor.voces : []
  const nombreDeLaVoz = vozQueSuena(dicho, voces)?.nombre ?? (dicho.genero === 'mujer' ? 'Femenina' : 'Masculina')
  const cambiarVoz = (cambios: Partial<AjustesDeVoz>) => voz.cambiar({ ...dicho, ...cambios })

  const interruptores = { sonido: sonido.audioActivo, voz: dicho.activa, campana: dicho.campana }
  const eleccion = queSuena(interruptores)
  const eleccionGuardada = queSuena({ sonido: guardado.audioActivo, voz: lectura.ajustes.activa, campana: lectura.ajustes.campana })
  const conVoz = suenaLaVoz(eleccion)

  function elegir(nueva: QueSuena) {
    const pedidos = interruptoresDe(nueva, interruptores)
    if (pedidos.sonido !== sonido.audioActivo) setBorrador({ ...sonido, audioActivo: pedidos.sonido })
    if (pedidos.voz !== dicho.activa || pedidos.campana !== dicho.campana) cambiarVoz({ activa: pedidos.voz, campana: pedidos.campana })
    if (nueva === 'nada') detener()
    else oir({ campana: suenaLaCampana(nueva), voz: suenaLaVoz(nueva), lugar: null })
  }
  /** Que se oiga lo que se acaba de cambiar. */
  function oir(que: LoQueSeOye, ms?: number) {
    if (automatico) trasElCambio(que, ms)
  }
  const oirLaVoz = (ms?: number, lugar: LugarDelAnuncio | null = null) => {
    if (conVoz) oir({ campana: false, voz: true, lugar }, ms)
  }
  function abrirApartado(id: ApartadoDelSonido) {
    setApartado(id)
    setAbierto(null)
    setSenalado(null)
  }

  const cambioElSonido = sonido.audioActivo !== guardado.audioActivo || sonido.volumen !== guardado.volumen
  const cambioLaVoz = enBackend(dicho) !== enBackend(lectura.ajustes)
  const problema = errorDeLaVoz(dicho)
  const cambio = <C extends keyof AjustesDeVoz>(...claves: C[]) =>
    claves.some((clave) => enBackend({ ...lectura.ajustes, [clave]: dicho[clave] }) !== enBackend(lectura.ajustes)) ? ('cambiado' as const) : null

  async function guardarElSonido(): Promise<boolean> {
    try {
      if ((await guardar(sonido)) === 'conflicto') return false
      setBorrador(null)
      return true
    } catch (fallo) {
      toast.error('No se pudo guardar el sonido', mensajeDeError(fallo))
      return false
    }
  }

  async function alGuardar() {
    setGuardando(true)
    const quedoElSonido = cambioElSonido ? await guardarElSonido() : true
    const quedoLaVoz = cambioLaVoz ? await voz.guardar() : true
    setGuardando(false)
    if (quedoElSonido && quedoLaVoz) toast.success('Sonido y voz guardados', 'Se aplica desde el próximo llamado.')
  }

  const conFrasePropia = conTexto(dicho.frasePorServicio) + conTexto(dicho.consultorioDicho)
  const noSePuedeProbar = problema
    ? 'Corrige el error para poder probar.'
    : eleccion === 'nada'
      ? 'Elige un tipo de aviso con sonido para poder probar.'
      : !guardado.audioActivo
        ? 'Los televisores están sin sonido: guarda los cambios para probar en ellos.'
        : null

  // Lo que suena manda sobre lo que esta abierto: la frase a la vista es la que se oye.
  const lugar = sonando ? sonando.lugar : abierto
  const frase = voz.fraseEn(lugar)
  const nombreDelLugar = (de: LugarDelAnuncio | null) =>
    (de?.de === 'servicio' ? voz.catalogo?.servicios.find(({ id }) => id === de.id)?.nombre : voz.catalogo?.consultorios.find(({ id }) => id === de?.id)?.rotulo) ?? null

  return (
    <>
      <PanelPorApartados
        idBase="sonido"
        etiqueta="Opciones de sonido y voz"
        activo={apartado}
        alCambiar={abrirApartado}
        alCerrarGuia={alCerrarGuia}
        apartados={[
          {
            id: 'aviso',
            etiqueta: 'Tipo de aviso',
            icono: SpeakerHigh,
            resumen: NOMBRE_DE_LO_QUE_SUENA[eleccion],
            guia: 'decide si el televisor toca una campana, anuncia al paciente con voz, hace las dos cosas o solo lo muestra. También ajustas el volumen.',
            marca: eleccion !== eleccionGuardada || sonido.volumen !== guardado.volumen ? 'cambiado' : cambio('volumen'),
          },
          {
            id: 'voz',
            etiqueta: 'Voz',
            icono: UserSound,
            resumen: conVoz ? `${nombreDeLaVoz}, ${nombreDeLaVelocidad(dicho.velocidad).toLocaleLowerCase('es')}` : 'Desactivada',
            guia: 'elige la voz que anuncia los turnos y su velocidad. Con cada cambio la oyes en este equipo, para comparar.',
            marca: cambio('genero', 'vozElegida', 'velocidad'),
          },
          {
            id: 'texto',
            etiqueta: 'Texto del anuncio',
            icono: ChatCircleText,
            resumen: resumenDelTexto(dicho),
            guia: 'es lo que dice la voz en el televisor cuando llaman a un paciente. Elige qué datos dice y en qué orden; con cada cambio lo ves y lo oyes.',
            marca: cambio('piezas', 'formatoNombre'),
          },
          {
            id: 'consultorios',
            etiqueta: 'Consultorios',
            icono: DoorOpen,
            resumen: conFrasePropia ? `${conFrasePropia} ${conFrasePropia === 1 ? 'personalizado' : 'personalizados'}` : 'Frase general',
            guia: 'elige cómo se dice a dónde debe ir el paciente. La frase general sirve para todos; si personalizas un servicio o un consultorio, se dice la suya.',
            marca: problema ? 'problema' : cambio('fraseDelConsultorio', 'frasePorServicio', 'consultorioDicho'),
          },
        ]}
        resultado={
          <VistaPreviaDelAnuncio
            eleccion={eleccion}
            frase={frase}
            lugar={nombreDelLugar(lugar)}
            senaladas={senalado ? palabrasDelDato(frase, dicho.piezas.length, dicho.piezas.indexOf(senalado)) : [0, 0]}
            voz={nombreDeLaVoz}
            velocidad={dicho.velocidad}
            problema={problema}
            sonando={sonando}
            avance={avance}
            alReproducir={() => void reproducir({ campana: suenaLaCampana(eleccion), voz: conVoz, lugar: abierto })}
            alDetener={detener}
            automatico={automatico}
            alCambiarAutomatico={setAutomatico}
            alProbar={() => void voz.probar()}
            probando={voz.probando}
            noSePuedeProbar={noSePuedeProbar}
            vozDeAqui={voz.vozDeAqui}
          />
        }
      >
        {apartado !== 'aviso' && !conVoz ? <NotaSinVoz alEncender={() => elegir(dicho.campana ? 'campana-y-voz' : 'voz')} /> : null}
        {apartado === 'aviso' ? (
          <ApartadoTipoDeAviso
            eleccion={eleccion}
            alElegir={elegir}
            volumenDeLaCampana={sonido.volumen}
            alCambiarCampana={(volumen) => setBorrador({ ...sonido, volumen })}
            volumenDeLaVoz={dicho.volumen}
            alCambiarVoz={(volumen) => cambiarVoz({ volumen })}
            alOir={(que) => oir({ campana: que === 'campana', voz: que === 'voz', lugar: null })}
          />
        ) : apartado === 'voz' ? (
          <ApartadoVoz ajustes={dicho} voces={voces} cambiar={cambiarVoz} alOir={() => oirLaVoz()} />
        ) : apartado === 'texto' ? (
          <ApartadoTextoDelAnuncio ajustes={dicho} opciones={lectura.opciones} cambiar={cambiarVoz} alOir={() => oirLaVoz()} alSenalar={setSenalado} />
        ) : (
          <>
            {conVoz && !dicho.piezas.includes('consultorio') ? (
              <NotaDeApartado
                className="mb-5"
                accion={
                  <Button type="button" size="sm" variant="secondary" onClick={() => cambiarVoz({ piezas: [...dicho.piezas, 'consultorio'] })}>
                    Agregar el consultorio
                  </Button>
                }
              >
                El texto del anuncio no incluye el consultorio: estos cambios no se oirán.
              </NotaDeApartado>
            ) : null}
            <ConsultoriosDelAnuncio
              key={`${voz.lecturas}-${descartes}`}
              ajustes={dicho}
              cambiar={cambiarVoz}
              catalogo={voz.catalogo}
              abierto={abierto}
              alAbrir={setAbierto}
              alOir={(donde, escribiendo) => oirLaVoz(escribiendo ? MS_AL_ESCRIBIR : 0, donde)}
              alReproducir={(donde) => (esElMismoLugar(sonando?.lugar ?? null, donde) ? detener() : void reproducir({ campana: false, voz: true, lugar: donde }))}
              sonando={sonando?.lugar ?? null}
            />
          </>
        )}
      </PanelPorApartados>
      <BarraDeGuardado
        visible={cambioElSonido || cambioLaVoz}
        guardando={guardando}
        bloqueo={problema}
        alDescartar={() => {
          detener()
          setAbierto(null)
          setDescartes((n) => n + 1)
          setBorrador(null)
          voz.cambiar(lectura.ajustes)
        }}
        alGuardar={() => void alGuardar()}
      />
    </>
  )
}
