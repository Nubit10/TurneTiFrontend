'use client'

/**
 * "Escuchar" en Ajustes: la frase de ejemplo de un ala o de un consultorio con la voz elegida, en ESTE
 * navegador. Primero el audio del servidor (la misma voz de los TV); si no
 * esta instalada, la voz en español de este equipo, latina si la hay.
 */
import { vistaPreviaDelAla, vistaPreviaDelConsultorio, type ConsultorioParaLaVoz } from '@/lib/turnos/ajustes-de-voz'
import { vozParaHablar } from '@/lib/turnos/voz-del-navegador'
import type { AlaDelConsultorio, VozDelLlamado } from '@/lib/turnos/voz-del-llamado'

/** Con que se oyo: la del servidor es la de los TV; la del equipo puede sonar distinta. */
export type VozEscuchada = 'servidor' | 'equipo' | 'ninguna'

/** Que se escucha: el servidor lo arma con `consulta`; este equipo, si hace falta, dice `texto` (el mismo). */
export type EjemploParaEscuchar = { consulta: string; texto: string }

export function ejemploDelAla(voz: VozDelLlamado, ala: AlaDelConsultorio): EjemploParaEscuchar {
  return { consulta: new URLSearchParams({ ala }).toString(), texto: vistaPreviaDelAla(voz, ala) }
}

export function ejemploDelConsultorio(voz: VozDelLlamado, consultorio: ConsultorioParaLaVoz): EjemploParaEscuchar {
  return { consulta: new URLSearchParams({ modulo: consultorio.moduloId }).toString(), texto: vistaPreviaDelConsultorio(voz, consultorio) }
}

class SinVozDelServidor extends Error {}

async function audioDelServidor(voz: VozDelLlamado, consulta: string): Promise<Blob> {
  const respuesta = await fetch(`/api/pantallas/voz/prueba/audio?${consulta}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(voz),
    cache: 'no-store',
  })
  if (respuesta.status === 503) throw new SinVozDelServidor()
  if (!respuesta.ok) throw new Error('No se pudo preparar la voz. Intenta de nuevo.')
  return respuesta.blob()
}

/** Rechaza si el navegador no deja reproducir: entonces no se oyo nada. */
function sonar(audio: Blob, volumen: number): Promise<void> {
  const url = URL.createObjectURL(audio)
  const reproductor = new Audio(url)
  reproductor.volume = volumen
  return new Promise<void>((resolver, rechazar) => {
    reproductor.onended = () => resolver()
    reproductor.onerror = () => resolver()
    reproductor.play().catch(() => rechazar(new Error('Este navegador no dejo reproducir la voz. Toca la pagina y prueba de nuevo.')))
  }).finally(() => URL.revokeObjectURL(url))
}

function hablarConEsteEquipo(voz: VozDelLlamado, texto: string): VozEscuchada {
  const sintesis = typeof window === 'undefined' ? undefined : window.speechSynthesis
  const eleccion = sintesis ? vozParaHablar(sintesis.getVoices(), voz.genero) : null
  if (!sintesis || !eleccion) return 'ninguna'
  const locucion = new SpeechSynthesisUtterance(texto)
  Object.assign(locucion, { voice: eleccion.voz, lang: eleccion.lang, rate: voz.velocidad, volume: voz.volumen })
  sintesis.cancel()
  sintesis.speak(locucion)
  return 'equipo'
}

export async function escucharLaVoz(voz: VozDelLlamado, ejemplo: EjemploParaEscuchar): Promise<VozEscuchada> {
  try {
    await sonar(await audioDelServidor(voz, ejemplo.consulta), voz.volumen)
    return 'servidor'
  } catch (error) {
    if (error instanceof SinVozDelServidor) return hablarConEsteEquipo(voz, ejemplo.texto)
    throw error
  }
}
