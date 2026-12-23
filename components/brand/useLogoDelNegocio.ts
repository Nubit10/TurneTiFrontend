'use client'

/**
 * Que logo pintar (SPEC-29). Devuelve la direccion de la imagen del negocio,
 * `null` para el logo de fabrica, o `undefined` mientras se averigua (asi no
 * parpadea el de fabrica antes del propio).
 *
 * - `personal`: `GET /api/brand` (Bearer del personal, lo pone el proxy).
 * - `televisor`: `GET /api/screens/brand` (token del televisor).
 * - `negocio`: sin sesion, `/api/brand/logo/{business.id}`, que redirige a la
 *   imagen; con 404 la imagen falla y quien la pinta pone la de fabrica.
 *
 * UNA SOLA LECTURA POR PAGINA: todos los logos de la pantalla comparten lo
 * leido. `brand.changed` (por `avisarLogoCambiado`) trae el logo nuevo y se
 * repinta sin pedir nada; un aviso sin logo vuelve a pedirlo.
 */
import { createContext, useContext, useEffect, useState } from 'react'
import { pedir } from '@/lib/api/cliente'
import { RUTA_MARCA, RUTA_MARCA_DEL_TELEVISOR, rutaDelLogoDelNegocio } from '@/lib/contratos/marca'
import { estadoDeLaMarcaDesde } from '@/lib/marca/backend'
import { alCambiarElLogo } from '@/lib/marca/aviso-logo'

export type FuenteDelLogo = { tipo: 'personal' } | { tipo: 'televisor' } | { tipo: 'negocio'; negocioId: string }

const PERSONAL: FuenteDelLogo = { tipo: 'personal' }

/** De donde sale el logo en esta parte de la pagina. Por defecto, el del personal. */
export const ContextoFuenteDelLogo = createContext<FuenteDelLogo>(PERSONAL)

type Leido = { ruta: string; url: string | null; nombre: string | null }

/** Lo leido en esta pagina, compartido por todos los logos. */
let leido: Leido | null = null
let pidiendo: { ruta: string; promesa: Promise<void> } | null = null
const oyentes = new Set<() => void>()

const nombreLeidoDe = (ruta: string) => (leido?.ruta === ruta ? leido.nombre : null)

function avisar() {
  for (const oyente of oyentes) oyente()
}

function leer(ruta: string): Promise<void> {
  if (pidiendo?.ruta === ruta) return pidiendo.promesa
  const promesa = pedir<unknown>(ruta, { sinRedirigirAlLogin: true })
    .then(
      (cuerpo) => {
        const { logo, nombre } = estadoDeLaMarcaDesde(cuerpo)
        leido = { ruta, url: logo?.url ?? null, nombre }
      },
      () => {
        // Sin red o sin permiso: el de fabrica, nunca una imagen rota.
        // El nombre ya leido sigue siendo cierto: se queda.
        leido = { ruta, url: null, nombre: nombreLeidoDe(ruta) }
      },
    )
    .finally(() => {
      if (pidiendo?.promesa === promesa) pidiendo = null
      avisar()
    })
  pidiendo = { ruta, promesa }
  return promesa
}

/** Lo leido ya no vale (el televisor se vinculo a otro negocio): el proximo logo lo vuelve a pedir. */
export function olvidarLogoLeido(): void {
  leido = null
}

/** El nombre que ya se leyo en esta pagina, sin pedir nada (para el aviso de error del televisor). */
export function nombreDelNegocioLeido(): string | null {
  return leido?.nombre ?? null
}

/**
 * El nombre del negocio (SPEC-51), de la misma lectura que el logo. `null` si
 * no se sabe (sin red al arrancar) y `undefined` mientras se averigua.
 */
export function useNombreDelNegocio(): string | null | undefined {
  const ruta = rutaDeLectura(useContext(ContextoFuenteDelLogo))
  // Pide, comparte y repinta: lo mismo que el logo.
  useLogoDelNegocio()
  if (!ruta) return null
  return leido?.ruta === ruta ? leido.nombre : undefined
}

function rutaDeLectura(fuente: FuenteDelLogo): string | null {
  if (fuente.tipo === 'personal') return RUTA_MARCA
  if (fuente.tipo === 'televisor') return RUTA_MARCA_DEL_TELEVISOR
  return null
}

export function useLogoDelNegocio(fuenteExplicita?: FuenteDelLogo): string | null | undefined {
  const fuenteDelContexto = useContext(ContextoFuenteDelLogo)
  const fuente = fuenteExplicita ?? fuenteDelContexto
  const ruta = rutaDeLectura(fuente)
  const negocioId = fuente.tipo === 'negocio' ? fuente.negocioId.trim() : ''
  const [, setVuelta] = useState(0)
  /** Con el id del negocio: el logo que trajo el aviso en vivo, que manda sobre la redireccion. */
  const [delAviso, setDelAviso] = useState<string | null | undefined>(undefined)
  /** Con el id del negocio: cambia la direccion para que la imagen se pida otra vez. */
  const [version, setVersion] = useState(0)

  useEffect(() => {
    const repintar = () => setVuelta((n) => n + 1)
    oyentes.add(repintar)
    if (ruta && leido?.ruta !== ruta) void leer(ruta)
    const dejar = alCambiarElLogo(({ logo, nombre }) => {
      if (ruta) {
        if (logo === undefined) {
          void leer(ruta)
        } else {
          leido = { ruta, url: logo?.url ?? null, nombre: nombre ?? nombreLeidoDe(ruta) }
          avisar()
        }
        return
      }
      setDelAviso(logo === undefined ? undefined : (logo?.url ?? null))
      if (logo === undefined) setVersion((n) => n + 1)
    })
    return () => {
      oyentes.delete(repintar)
      dejar()
    }
  }, [ruta])

  if (ruta) return leido?.ruta === ruta ? leido.url : undefined
  if (!negocioId) return null
  if (delAviso !== undefined) return delAviso
  return version ? `${rutaDelLogoDelNegocio(negocioId)}?v=${version}` : rutaDelLogoDelNegocio(negocioId)
}
