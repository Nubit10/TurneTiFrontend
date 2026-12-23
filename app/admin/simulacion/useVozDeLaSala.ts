'use client'

/**
 * Hace sonar los llamados simulados en ESTE equipo (SPEC-62) con la cola de la
 * sala (`ColaDeVoz`): una frase a la vez, en orden, la campana antes si toca, y
 * lo que espera mas de 20 s se queda sin decir, igual que en el televisor.
 * Cuenta cuantos se dijeron, cuantos no y cuanto dura cada anuncio.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { escucharLasVoces } from '@/app/pantalla/motores-de-voz'
import { callarEnEsteEquipo, decirEnEsteEquipo } from '@/app/admin/ajustes/escuchar-en-este-equipo'
import { programadorReal } from '@/lib/programador'
import { CampanaDeLlamado, sonarCampana } from '@/lib/turnos/anuncio'
import { ColaDeVoz, type Locucion } from '@/lib/turnos/cola-de-voz'
import { MS_VIGENCIA_DE_LA_VOZ, type AjustesDeVoz } from '@/lib/voz/backend'
import { suenaLaCampana, suenaLaVoz, type QueSuena } from '@/lib/voz/que-suena'

interface LocucionSimulada extends Locucion {
  texto: string
  ajustes: AjustesDeVoz
}

export interface CuentaDeLaVoz {
  /** Lo que se oye ahora. */
  diciendo: string | null
  enCola: number
  dichos: number
  /** Los que esperaron demasiado y no se dijeron. */
  sinDecir: number
  /** Lo que se ha hablado en total, para sacar cuanto dura cada anuncio. */
  msHablados: number
  /** Este navegador no pudo hablar: no tiene voces en español o esta bloqueado. */
  sinVoz: boolean
}

/** Sin voces instaladas, algunos navegadores «terminan» la frase al instante, sin error. */
const MS_MINIMOS_DE_VOZ = 300

const EN_SILENCIO: CuentaDeLaVoz = { diciendo: null, enCola: 0, dichos: 0, sinDecir: 0, msHablados: 0, sinVoz: false }

export interface LlamadoParaDecir {
  identidad: string
  texto: string
}

export function useVozDeLaSala(ajustes: AjustesDeVoz, queSuena: QueSuena, volumenDeLaCampana: number) {
  const [cuenta, setCuenta] = useState(EN_SILENCIO)
  const [campana] = useState(() => new CampanaDeLlamado(sonarCampana))
  const [cola] = useState(
    () =>
      new ColaDeVoz<LocucionSimulada>({
        reproducir: async ({ texto, ajustes: suyos }, senal) => {
          setCuenta((c) => ({ ...c, diciendo: texto, enCola: Math.max(0, c.enCola - 1) }))
          const empezo = performance.now()
          const termino = await decirEnEsteEquipo(texto, suyos)
          // Callada a mitad (pausa, reinicio o sin voz): `callar` ya puso la cuenta al dia.
          if (senal.aborted) return
          const ms = performance.now() - empezo
          const sono = termino && ms >= MS_MINIMOS_DE_VOZ
          setCuenta((c) => ({
            ...c,
            diciendo: c.diciendo === texto ? null : c.diciendo,
            sinVoz: !sono,
            ...(sono ? { dichos: c.dichos + 1, msHablados: c.msHablados + ms } : null),
          }))
        },
        detener: callarEnEsteEquipo,
        // Manda `caducaEn`; esto solo lo usa la cola cuando no viene.
        sigueEnPantalla: () => false,
        alDescartar: () => setCuenta((c) => ({ ...c, sinDecir: c.sinDecir + 1, enCola: Math.max(0, c.enCola - 1) })),
        ahora: Date.now,
        programar: programadorReal,
      }),
  )

  const callar = useCallback(() => {
    cola.reiniciar()
    campana.reiniciar()
    setCuenta((c) => ({ ...c, diciendo: null, enCola: 0 }))
  }, [cola, campana])

  /** Vuelve a contar desde cero. */
  const reiniciar = useCallback(() => {
    callar()
    setCuenta(EN_SILENCIO)
  }, [callar])

  useEffect(() => {
    // Chrome entrega sus voces tarde: pedirlas al abrir las deja listas.
    void escucharLasVoces()
    return () => {
      cola.reiniciar()
      campana.reiniciar()
      callarEnEsteEquipo()
    }
  }, [cola, campana])

  // Lo elegido vale desde el siguiente llamado, sin rehacer `anunciar`.
  const actual = useRef({ ajustes, queSuena, volumenDeLaCampana })
  useEffect(() => {
    actual.current = { ajustes, queSuena, volumenDeLaCampana }
  }, [ajustes, queSuena, volumenDeLaCampana])

  // Apagar la voz a mitad de una frase la calla en el acto.
  const conVoz = suenaLaVoz(queSuena)
  useEffect(() => {
    if (!conVoz) callar()
  }, [conVoz, callar])

  const anunciar = useCallback(
    (llamados: LlamadoParaDecir[]) => {
      const { ajustes: suyos, queSuena: elegido, volumenDeLaCampana: volumen } = actual.current
      const ahora = Date.now()
      for (const { identidad, texto } of llamados) {
        const sono = suenaLaCampana(elegido) && campana.anunciar(volumen) !== 'descartado'
        if (!suenaLaVoz(elegido)) continue
        setCuenta((c) => ({ ...c, enCola: c.enCola + 1 }))
        cola.encolar({ identidad, texto, ajustes: suyos, llegoEn: ahora, campanaAntes: sono, caducaEn: ahora + MS_VIGENCIA_DE_LA_VOZ })
      }
    },
    [cola, campana],
  )

  return { cuenta, anunciar, callar, reiniciar }
}
