'use client'

/**
 * La VOZ del llamado en el televisor: une la regla de "una sola vez"
 * (`llamados-anunciados.ts`), la cola (`cola-de-voz.ts`) y la cadena de
 * motores (`cadena-de-voz.ts`). La pantalla solo le pasa el llamado y de donde
 * vino; si la voz no se encarga, la pantalla decide si toca el aviso.
 *
 * UNA SOLA PANTALLA HABLA POR NAVEGADOR (`portavoz.ts`), y solo la pide la que
 * PUEDE sonar (`puedeHablar`). Las demas dan el llamado por atendido sin
 * anotarlo ni sonar: lo anota y lo dice la que habla. Al tomar la voz, la
 * pantalla dice los llamados recientes que ELLA recibio en vivo y callo; nunca
 * los que trajo la foto al recargar o reconectar (`LlamadosSinDecir`).
 *
 * CADA LLAMADO TIENE QUE SONAR: la locucion se reintenta si ningun motor sono
 * (`reintento-de-voz.ts`) y solo queda dicha cuando un motor lo confirma. La
 * cola tiene vigilante: un motor colgado no la traba.
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { anotarAnuncio } from '@/lib/version/actividad'
import { programadorReal } from '@/lib/programador'
import { ColaDeVoz, type Locucion } from '@/lib/turnos/cola-de-voz'
import { hablarConLaCadena } from '@/lib/turnos/cadena-de-voz'
import { dejarDicho, motoresDelIntento, msTopeDeLaLocucion } from '@/lib/turnos/reintento-de-voz'
import { decidirElLlamado, LlamadosAnunciados, LlamadosSinDecir, type OrigenDelLlamado } from '@/lib/turnos/llamados-anunciados'
import { CASILLA_DE_EJEMPLO, debeSonarAviso, identidadDelLlamado, textoDelLlamado, type GeneroVoz } from '@/lib/turnos/voz-del-llamado'
import { claveDeCasilla } from '@/lib/turnos/casillas'
import { diaColombia } from '@/lib/turnos/tiempo'
import type { CasillaPantalla, ConfiguracionSistema } from '@/lib/turnos/types'
import { portavozSegunElSonido } from '@/lib/turnos/portavoz'
import { portavozDeEsteNavegador } from './portavoz-del-navegador'
import { mientrasSuena } from './llamado-sonando'
import { MS_VIGENCIA_DE_LA_VOZ, type VozDelServidor } from '@/lib/voz/backend'
import { callarTodasLasVoces, escucharLasVoces, limiteDe, motoresDelTelevisor, precargarDelServidor, type PedidoDeVoz } from './motores-de-voz'

const CLAVE_ANUNCIADOS = 'turnos-pantalla-voz-anunciados'

interface LocucionDelTelevisor extends Locucion, PedidoDeVoz {
  /** El puesto en la cartelera; `null` en la prueba, que no tiene casilla. */
  clave: string | null
}

export interface VozDelTelevisorProps {
  /** Lo pintado ahora mismo: lo que cambio ya no se dice. */
  casillasActuales: () => CasillaPantalla[]
  configuracionActual: () => ConfiguracionSistema
  /** Si esta sala puede sonar ahora (no esta en mudo y el hospital tiene el audio encendido). */
  puedeSonar: () => boolean
  /** Lo mismo como estado, mas el audio desbloqueado: solo asi se pide la voz. */
  puedeHablar: boolean
  /** La campana del llamado; devuelve si sono. Ya respeta el sonido de aviso. */
  sonarCampana: () => boolean
  /** La campana que pide el servidor (`voice.bell`, SPEC-26): no depende del aviso de Ajustes. */
  sonarCampanaDelServidor: () => boolean
  /** Las cabeceras de la sesion del televisor (la de demostracion), leidas al encolar. */
  cabeceras: () => Record<string, string>
  /**
   * De donde se baja el audio de un `voice.id` (SPEC-28): el televisor y la
   * cartelera del personal tienen rutas distintas. Sin ella, no se pide audio.
   */
  rutaDelAudio?: (vozId: string) => string
}

interface PedidoDeLocucion {
  identidad: string
  clave: string | null
  texto: string
  volumen: number
  sonidoDeAviso: boolean
  genero?: GeneroVoz
  /** La del servidor (SPEC-26); sin ella, la de Ajustes. */
  velocidad?: number
  /** Voz del servidor: la campana previa la decide `voice.bell`, no el aviso. */
  campanaPrevia?: boolean
  /** Voz del servidor: vale 20 s (`MS_VIGENCIA_DE_LA_VOZ`). */
  caducaEn?: number
  /** Voz del servidor: de donde se baja su audio (SPEC-28). */
  rutaAudio?: string | null
}

/**
 * Lo que se encola con la voz del servidor. `sonidoDeAviso` encendido: si no
 * hay voz en español, en el ultimo intento suena la campana sola.
 */
function pedidoDelServidor(voz: VozDelServidor, rutaDelAudio?: (vozId: string) => string): PedidoDeLocucion {
  return {
    identidad: voz.id,
    rutaAudio: rutaDelAudio ? rutaDelAudio(voz.id) : null,
    clave: null,
    texto: voz.texto,
    volumen: voz.volumen,
    sonidoDeAviso: true,
    campanaPrevia: voz.campana,
    genero: voz.genero,
    velocidad: voz.velocidad,
    caducaEn: Date.now() + MS_VIGENCIA_DE_LA_VOZ,
  }
}

const almacenLocal = {
  leer: () => localStorage.getItem(CLAVE_ANUNCIADOS),
  escribir: (valor: string) => localStorage.setItem(CLAVE_ANUNCIADOS, valor),
}

function sigueEnPantalla(casillas: CasillaPantalla[], locucion: LocucionDelTelevisor): boolean {
  if (locucion.caducaEn !== undefined) return Date.now() <= locucion.caducaEn
  if (locucion.clave === null) return true
  const casilla = casillas.find((c) => claveDeCasilla(c) === locucion.clave)
  return casilla !== undefined && identidadDelLlamado(casilla) === locucion.identidad
}

function intentarDecir(locucion: LocucionDelTelevisor, intento: number) {
  // El motor `servidor` solo baja audio si el llamado trae `rutaAudio` (SPEC-28); si no, pasa al siguiente.
  const nombres = motoresDelIntento(intento, { campanaYaSono: locucion.campanaAntes, sonidoDeAviso: locucion.sonidoDeAviso })
  const motores = motoresDelTelevisor(nombres)
  return hablarConLaCadena(motores, locucion, programadorReal)
}

/** Para quien revise el equipo; sin datos del paciente. */
function avisarSiNoSono(motor: string | null) {
  if (!motor) console.warn('[voz] Un llamado no sonó con ningún motor tras reintentar: el médico puede darle Repetir.')
}

interface QuienDice {
  anunciados: LlamadosAnunciados
  casillasActuales: () => CasillaPantalla[]
}

async function decir({ anunciados, casillasActuales }: QuienDice, locucion: LocucionDelTelevisor, senal: AbortSignal) {
  anotarAnuncio()
  const motor = await dejarDicho({
    identidad: locucion.identidad,
    anunciados,
    intentar: (intento) => intentarDecir(locucion, intento),
    sigueVigente: () => !senal.aborted && sigueEnPantalla(casillasActuales(), locucion),
    programar: programadorReal,
  })
  avisarSiNoSono(motor)
  anotarAnuncio()
}

/** Para quien revise el equipo; sin datos del paciente. */
function contadorDeDescartes(): () => void {
  let descartados = 0
  return () => console.info(`[voz] Un llamado viejo que ya no estaba en pantalla se descartó sin decirse (${++descartados} en esta pantalla).`)
}

function useColaDeVoz(quienDice: QuienDice) {
  const { casillasActuales } = quienDice
  const [cola] = useState(
    () =>
      new ColaDeVoz<LocucionDelTelevisor>({
        reproducir: (locucion, senal) => mientrasSuena(() => decir(quienDice, locucion, senal)),
        msTope: (locucion) => msTopeDeLaLocucion(limiteDe(locucion)),
        detener: callarTodasLasVoces,
        sigueEnPantalla: (locucion) => sigueEnPantalla(casillasActuales(), locucion),
        alDescartar: contadorDeDescartes(),
        ahora: Date.now,
        programar: programadorReal,
      }),
  )
  // Chrome entrega las voces del navegador tarde: pedirlas al montar las deja listas.
  useEffect(() => {
    void escucharLasVoces()
    return () => cola.reiniciar()
  }, [cola])
  return cola
}

class AvisoAlTomarLaVoz {
  private oyente: () => void = () => {}
  cambiar(oyente: () => void) {
    this.oyente = oyente
  }
  avisar() {
    this.oyente()
  }
}

/** El portavoz se pide solo mientras esta pantalla puede sonar; al tomar la voz avisa por `alTomarLaVoz`. */
function usePortavoz(puedeHablar: boolean, alTomarLaVoz: () => void) {
  // El aviso vive fuera de React: el cerrojo se concede cuando quiere y debe llamar al ultimo.
  const [aviso] = useState(() => new AvisoAlTomarLaVoz())
  useEffect(() => aviso.cambiar(alTomarLaVoz), [aviso, alTomarLaVoz])
  const [portavoz] = useState(() => portavozSegunElSonido(() => portavozDeEsteNavegador(() => aviso.avisar())))
  useEffect(() => portavoz.permitir(puedeHablar), [portavoz, puedeHablar])
  useEffect(() => () => portavoz.soltar(), [portavoz])
  return useCallback(() => portavoz.esQuienHabla(), [portavoz])
}

export function useVozDelTelevisor({
  casillasActuales,
  configuracionActual,
  puedeSonar,
  puedeHablar,
  sonarCampana,
  sonarCampanaDelServidor,
  cabeceras,
  rutaDelAudio,
}: VozDelTelevisorProps) {
  const [anunciados] = useState(() => new LlamadosAnunciados(almacenLocal, () => diaColombia(new Date())))
  const [sinDecir] = useState(() => new LlamadosSinDecir())
  const cola = useColaDeVoz({ anunciados, casillasActuales })

  const encolar = useCallback(
    (pedido: PedidoDeLocucion) => {
      const { vozLlamado, volumen } = configuracionActual()
      const campanaAntes = pedido.campanaPrevia === undefined ? pedido.sonidoDeAviso && sonarCampana() : pedido.campanaPrevia && sonarCampanaDelServidor()
      const locucion: LocucionDelTelevisor = {
        ...pedido,
        rutaAudio: pedido.rutaAudio ?? null,
        campanaAntes,
        velocidad: pedido.velocidad ?? vozLlamado.velocidad,
        genero: pedido.genero ?? vozLlamado.genero,
        volumenCampana: volumen,
        cabeceras: cabeceras(),
        llegoEn: Date.now(),
      }
      // El audio se pide ya, aunque otro llamado este sonando: la cola lo encuentra listo (SPEC-28).
      precargarDelServidor(locucion)
      cola.encolar(locucion)
    },
    [cola, configuracionActual, sonarCampana, sonarCampanaDelServidor, cabeceras],
  )

  const encolarCasilla = useCallback(
    (casilla: CasillaPantalla, identidad: string) => {
      const voz = configuracionActual().vozLlamado
      encolar({ identidad, clave: claveDeCasilla(casilla), texto: textoDelLlamado(voz, casilla), volumen: voz.volumen, sonidoDeAviso: debeSonarAviso(voz) })
    },
    [configuracionActual, encolar],
  )

  /** Lo que quedo sin decir mientras ninguna pantalla podia sonar, o mientras hablaba otra que se cerro. */
  const decirPendientes = useCallback(() => {
    if (!configuracionActual().vozLlamado.activa || !puedeSonar()) return
    const pendientes = sinDecir.tomar({ casillas: casillasActuales(), anunciados, ahora: Date.now() })
    for (const { casilla, identidad } of pendientes) encolarCasilla(casilla, identidad)
  }, [anunciados, sinDecir, casillasActuales, configuracionActual, puedeSonar, encolarCasilla])

  const hablaEstaPantalla = usePortavoz(puedeHablar, decirPendientes)

  /** `true` si la voz se encargo del llamado (aviso incluido); si no, la pantalla decide el aviso. */
  const anunciarLlamado = useCallback(
    (casilla: CasillaPantalla, origen: OrigenDelLlamado, ahoraMs: number): boolean => {
      const voz = configuracionActual().vozLlamado
      const decision = decidirElLlamado({ origen, casilla, anunciados, hablaEstaPantalla: hablaEstaPantalla(), vozActiva: voz.activa, ahoraMs })
      if (decision.tipo === 'callar') {
        sinDecir.apuntarCallado(origen, casilla)
        return true
      }
      if (decision.tipo === 'campana') return false
      if (!puedeSonar()) {
        // No se encola: se suelta para que no quede "en curso" para siempre.
        anunciados.soltar(decision.identidad)
        return false
      }
      encolarCasilla(casilla, decision.identidad)
      return true
    },
    [anunciados, sinDecir, configuracionActual, puedeSonar, encolarCasilla, hablaEstaPantalla],
  )

  /** "Probar en los TV" desde Ajustes: el audio lo arma el servidor con lo que el administrador tiene en pantalla. */
  const probar = useCallback(
    (prueba: { id: string; volumen: number; campanaAntes: boolean; genero?: GeneroVoz }) => {
      if (!hablaEstaPantalla() || !puedeSonar()) return
      const texto = textoDelLlamado(configuracionActual().vozLlamado, CASILLA_DE_EJEMPLO)
      encolar({ identidad: prueba.id, clave: null, texto, volumen: prueba.volumen, sonidoDeAviso: prueba.campanaAntes, genero: prueba.genero })
    },
    [configuracionActual, puedeSonar, encolar, hablaEstaPantalla],
  )

  const callar = useCallback(() => cola.reiniciar(), [cola])

  /**
   * SPEC-26: dice lo que armo el servidor (`ticket.called.voice`), una sola
   * vez por `voice.id` (tambien tras recargar: `LlamadosAnunciados`). Si se
   * espera mas de 20 s, se descarta. `true` si la voz se encargo del llamado
   * (tambien si ya se dijo o lo dice otra pantalla); `false` si esta pantalla
   * no puede sonar.
   */
  const decirDelServidor = useCallback(
    (voz: VozDelServidor): boolean => {
      if (!hablaEstaPantalla()) return true
      if (!puedeSonar()) return false
      if (!anunciados.reservar(voz.id)) return true
      encolar(pedidoDelServidor(voz, rutaDelAudio))
      return true
    },
    [anunciados, encolar, hablaEstaPantalla, puedeSonar, rutaDelAudio],
  )

  /** `voice.test`: se dice siempre, sin mirar si ya se dijo. */
  const probarDelServidor = useCallback(
    (voz: VozDelServidor) => {
      if (!hablaEstaPantalla() || !puedeSonar()) return
      encolar(pedidoDelServidor(voz, rutaDelAudio))
    },
    [encolar, hablaEstaPantalla, puedeSonar, rutaDelAudio],
  )

  /** Los llamados de la foto ya no se dicen al recargar o reconectar (SPEC-26). */
  const darPorDichas = useCallback(
    (ids: string[]) => {
      for (const id of ids) anunciados.darPorVisto(id)
    },
    [anunciados],
  )

  // Estable entre renders: la pantalla lo usa dentro del manejador del canal,
  // y uno nuevo en cada render rehacia la conexion en vivo.
  return useMemo(
    () => ({ anunciarLlamado, probar, callar, decirDelServidor, probarDelServidor, darPorDichas }),
    [anunciarLlamado, probar, callar, decirDelServidor, probarDelServidor, darPorDichas],
  )
}
