'use client'

/**
 * El televisor sin vincular (SPEC-40): no se escribe nada en el. Muestra un
 * codigo de 6 digitos y su QR; el administrador lo escribe (o escanea) en el
 * panel y el televisor pasa solo a la cartelera.
 *
 *   - `POST /api/screens/pairing` (con `X-Device-Id`) da el codigo, cuando
 *     vence y un secreto. `pairingId` y secreto viven SOLO en memoria.
 *   - Cada 3 s `GET /api/screens/pairing/:id` (`X-Pairing-Secret`): `waiting`
 *     sigue; `expired` o 404 piden otro sin avisar; `linked` vincula (el token
 *     lo guarda `proxy.ts` en su cookie, aqui no llega).
 *   - El codigo siguiente se pide 20 s antes de vencer: el numero cambia sin
 *     quedar vacio. 429 espera `Retry-After`. Sin red, al volver pide uno nuevo.
 *
 * Antes de vincular no se sabe de que negocio es: va la marca Turnetix.
 * Diseño (SPEC-41): la imagen del dueño, en `vinculacion.module.css`.
 */
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import Image from 'next/image'
import s from './vinculacion.module.css'
import CodigoQr from '@/components/ui/CodigoQr'
import { CABECERA_ID_DEL_EQUIPO, CABECERA_SECRETO_DEL_EMPAREJAMIENTO, RUTA_EMPAREJAR_TELEVISOR, rutaDelEmparejamiento } from '@/lib/contratos/televisores'
import {
  MS_ENTRE_PREGUNTAS,
  codigoPartido,
  cuentaAtras,
  direccionDelQr,
  emparejamientoDesdeElBackend,
  estadoDelEmparejamiento,
  msHastaPedirOtro,
  type Emparejamiento,
  type TelevisorRecienVinculado,
} from '@/lib/pantallas/vinculacion'
import { pisoYSala } from '@/lib/pantallas/pisos'
import { anotarInicioDePeticion } from '@/lib/version/actividad'
import { idDelEquipo } from './id-del-equipo'

/** Sin red o con un fallo del servidor, se vuelve a intentar a los 5 s. */
const MS_TRAS_UN_FALLO = 5000
/** Una peticion colgada (tunel caido) no puede dejar el codigo sin renovar: se corta a los 15 s. */
const MS_TOPE_DE_UNA_PETICION = 15_000

type Aviso = 'sin-red' | 'muchos-codigos' | null

const dormir = (ms: number) => new Promise((resolver) => setTimeout(resolver, ms))

async function pedirAlServidor(ruta: string, init: RequestInit): Promise<{ estado: number; cuerpo: unknown; reintento: string | null }> {
  const terminarPeticion = anotarInicioDePeticion()
  try {
    const respuesta = await fetch(ruta, { credentials: 'same-origin', cache: 'no-store', signal: AbortSignal.timeout(MS_TOPE_DE_UNA_PETICION), ...init })
    const cuerpo: unknown = await respuesta.json().catch(() => null)
    return { estado: respuesta.status, cuerpo, reintento: respuesta.headers.get('retry-after') }
  } finally {
    terminarPeticion()
  }
}

function useEmparejamiento(alVincular: (televisor: TelevisorRecienVinculado) => void) {
  const [codigo, setCodigo] = useState<Pick<Emparejamiento, 'codigo' | 'venceEn'> | null>(null)
  const [aviso, setAviso] = useState<Aviso>(null)
  const alVincularRef = useRef(alVincular)
  useEffect(() => {
    alVincularRef.current = alVincular
  })

  useEffect(() => {
    let vivo = true
    let actual: Emparejamiento | null = null
    let renovarEn = 0
    const equipo = idDelEquipo()

    /** Devuelve cuanto esperar antes de seguir (0 si llego el codigo). */
    async function pedirCodigo(): Promise<number> {
      try {
        const { estado, cuerpo, reintento } = await pedirAlServidor(RUTA_EMPAREJAR_TELEVISOR, {
          method: 'POST',
          headers: { [CABECERA_ID_DEL_EQUIPO]: equipo },
        })
        const nuevo = estado < 300 ? emparejamientoDesdeElBackend(cuerpo) : null
        if (nuevo) {
          actual = nuevo
          renovarEn = Date.now() + msHastaPedirOtro(nuevo.venceEn, Date.now())
          if (vivo) {
            setCodigo({ codigo: nuevo.codigo, venceEn: nuevo.venceEn })
            setAviso(null)
          }
          return 0
        }
        if (estado === 429) {
          if (vivo) setAviso('muchos-codigos')
          const segundos = reintento && /^\d+$/.test(reintento.trim()) ? Number(reintento.trim()) : 60
          return Math.max(1, segundos) * 1000
        }
        return MS_TRAS_UN_FALLO
      } catch {
        if (vivo) setAviso('sin-red')
        return MS_TRAS_UN_FALLO
      }
    }

    async function preguntar(emparejamiento: Emparejamiento): Promise<void> {
      try {
        const { estado, cuerpo } = await pedirAlServidor(rutaDelEmparejamiento(emparejamiento.id), {
          headers: { [CABECERA_SECRETO_DEL_EMPAREJAMIENTO]: emparejamiento.secreto },
        })
        if (!vivo || actual !== emparejamiento) return
        if (estado === 404) {
          actual = null
          return
        }
        if (estado >= 300) return
        setAviso(null)
        const resultado = estadoDelEmparejamiento(cuerpo)
        if (resultado.tipo === 'vencido') actual = null
        else if (resultado.tipo === 'vinculado') {
          vivo = false
          alVincularRef.current(resultado.televisor)
        }
      } catch {
        // Sin red: el codigo de ahora puede vencer mientras tanto. Al volver se pide uno nuevo.
        if (vivo) setAviso('sin-red')
        actual = null
        await dormir(MS_TRAS_UN_FALLO)
      }
    }

    async function ciclo() {
      while (vivo) {
        if (!actual || Date.now() >= renovarEn) {
          const espera = await pedirCodigo()
          if (espera) {
            await dormir(espera)
            continue
          }
        }
        await dormir(MS_ENTRE_PREGUNTAS)
        if (vivo && actual) await preguntar(actual)
      }
    }
    void ciclo()
    return () => {
      vivo = false
    }
  }, [])

  return { codigo, aviso }
}

/** La hora de ahora, cada segundo, para la cuenta atras. */
function useAhora(): number {
  const [ahora, setAhora] = useState(() => Date.now())
  useEffect(() => {
    const reloj = setInterval(() => setAhora(Date.now()), 1000)
    return () => clearInterval(reloj)
  }, [])
  return ahora
}

export default function VinculacionConCodigo({ alVincular }: { alVincular: (televisor: TelevisorRecienVinculado) => void }) {
  const { codigo, aviso } = useEmparejamiento(alVincular)
  const ahora = useAhora()
  const [origen] = useState(() => (typeof window === 'undefined' ? '' : window.location.origin))

  return (
    <main className={s.pantalla}>
      <div className={s.cuerpo}>
        <section className={s.izquierda}>
          <Marca />
          <h1 className={s.titulo}>
            Vincula este <span className={s.tituloAzul}>televisor</span>
          </h1>
          <p className={s.instrucciones}>Escanea el QR con el celular o escribe el código en el panel.</p>
          <ol className={s.pasos} aria-label="Pasos para vincular">
            <Paso numero={1} icono={<IconoPortatil />} titulo="Abre Turnetix" detalle="En el PC o el celular" />
            <IconoFlecha />
            <Paso numero={2} icono={<IconoMonitor />} titulo="Salas y televisores" detalle="En Ajustes, Sala de espera" />
            <IconoFlecha />
            <Paso numero={3} icono={<IconoEnlace />} titulo="Vincular televisor" detalle="Y escribe el código" />
          </ol>
        </section>

        <section className={s.tarjeta} aria-label="Código para vincular">
          <EstadoDelCodigo listo={codigo !== null} aviso={aviso} />
          <div className={s.qr}>
            {codigo && origen ? (
              <CodigoQr texto={direccionDelQr(origen, codigo.codigo)} etiqueta="QR para vincular este televisor desde el celular" />
            ) : (
              <span className={s.hueco} style={{ width: '100%', height: '100%' }} />
            )}
          </div>
          <div className={s.codigoCaja}>
            <p className={s.codigoEtiqueta}>Código temporal</p>
            <p key={codigo?.codigo ?? 'sin-codigo'} className={`${s.codigo} ${codigo ? s.codigoNuevo : ''}`} aria-live="polite">
              {codigo ? codigoPartido(codigo.codigo) : '··· ···'}
            </p>
          </div>
          <p className={s.vence}>
            <IconoReloj />
            {codigo ? (
              <span>
                Expira en <strong>{cuentaAtras(codigo.venceEn, ahora)}</strong>
              </span>
            ) : (
              <span>Pidiendo el código…</span>
            )}
          </p>
        </section>
      </div>

      <p className={s.pie} role="status">
        <IconoInfo />
        {aviso === 'sin-red'
          ? 'Sin conexión con el servidor. Revisa el internet del televisor: el código se renueva al volver.'
          : aviso === 'muchos-codigos'
            ? 'Se pidieron muchos códigos seguidos. En un momento aparece uno nuevo.'
            : 'Si el código expira, la pantalla se actualiza automáticamente.'}
      </p>
    </main>
  )
}

/** Antes de vincular no se sabe el negocio: la marca Turnetix. */
function Marca() {
  return (
    <div>
      <div className={s.marca}>
        <Image src="/img/turnetix-logo.png" alt="Turnetix" width={1471} height={332} priority className={s.logo} />
        <span className={s.separador} aria-hidden="true" />
        <span className={s.pildoraTv}>Turnetix TV</span>
      </div>
      <p className={s.lema}>Pantalla de turnos de la sala de espera</p>
    </div>
  )
}

function Paso({ numero, icono, titulo, detalle }: { numero: number; icono: ReactNode; titulo: string; detalle: string }) {
  return (
    <li className={s.paso}>
      <span className={s.pasoCabeza}>
        <span className={s.numero}>{numero}</span>
        <span className={s.pasoIcono}>{icono}</span>
      </span>
      <span className={s.pasoTitulo}>{titulo}</span>
      <span className={s.pasoDetalle}>{detalle}</span>
    </li>
  )
}

function EstadoDelCodigo({ listo, aviso }: { listo: boolean; aviso: Aviso }) {
  if (aviso === 'sin-red') return <p className={`${s.estado} ${s.estadoError}`}>Sin conexión</p>
  if (aviso === 'muchos-codigos') return <p className={`${s.estado} ${s.estadoAviso}`}>Un momento…</p>
  if (!listo) return <p className={`${s.estado} ${s.estadoEsperando}`}>Preparando el código…</p>
  return (
    <p className={s.estado}>
      <IconoListo />
      Listo para vincular
    </p>
  )
}

/**
 * Recien vinculado: "Conectado como…", con una carga liviana (anillo y barra,
 * solo CSS) que tapa la cartelera mientras esta se arma debajo. Se desvanece
 * sola a los `duracion` ms. Lo pinta `TvCliente`.
 */
export function CargandoLaCartelera({ televisor, saliendo, duracion }: { televisor: TelevisorRecienVinculado; saliendo: boolean; duracion: number }) {
  return (
    <div className={`${s.pantalla} ${s.cargando} ${saliendo ? s.cargandoSale : ''}`} role="status" aria-busy={!saliendo}>
      <span className={s.anillo}>
        <Image src="/img/turnetix-marca.png" alt="" width={256} height={256} priority className={s.anilloLogo} />
      </span>
      <p className={s.listo}>
        <IconoListo />
        Televisor vinculado
      </p>
      <p className={s.conectadoComo}>Conectado como</p>
      <p className={s.nombre}>{televisor.nombre}</p>
      {televisor.sala ? (
        <p className={s.sala}>
          {pisoYSala(televisor.piso, televisor.sala)}
        </p>
      ) : null}
      <div className={s.barra} aria-hidden="true">
        <span style={{ '--duracion': `${duracion}ms` } as CSSProperties} />
      </div>
      <p className={s.preparando}>Preparando la cartelera…</p>
    </div>
  )
}

// --- Iconos (trazo, sin librerias) -----------------------------------------------------

function Trazo({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      {children}
    </svg>
  )
}

const IconoPortatil = () => (
  <Trazo>
    <rect x="4" y="5" width="16" height="11" rx="1.5" />
    <path d="M2 19h20" />
  </Trazo>
)
const IconoMonitor = () => (
  <Trazo>
    <rect x="3" y="4" width="18" height="12" rx="1.5" />
    <path d="M9 20h6M12 16v4" />
  </Trazo>
)
const IconoEnlace = () => (
  <Trazo>
    <path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1" />
    <path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1" />
  </Trazo>
)
const IconoFlecha = () => (
  <li aria-hidden="true" style={{ listStyle: 'none', display: 'contents' }}>
    <Trazo className={s.flecha}>
      <path d="M5 12h14M13 6l6 6-6 6" />
    </Trazo>
  </li>
)
const IconoReloj = () => (
  <Trazo>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </Trazo>
)
const IconoInfo = () => (
  <Trazo>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 11v5M12 8h.01" />
  </Trazo>
)
const IconoListo = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="12" cy="12" r="11" fill="#16a34a" />
    <path d="M7 12.5l3.2 3L17 9" fill="none" stroke="#fff" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)
