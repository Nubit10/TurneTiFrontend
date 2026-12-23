/**
 * Un Backend DE MENTIRA, en el navegador, para el modo de prueba (SPEC-36) y
 * la muestra `/muestra-televisores` (SPEC-35). SOLO en desarrollo.
 *
 * Reemplaza `window.fetch` (rutas `/api/*` del mismo origen, menos
 * `/api/auth/*`) y `XMLHttpRequest` (subidas con avance). Responde con las
 * mismas formas que los contratos de `lib/contratos/`. Lo que no conoce lo
 * contesta vacio (`[]` o `{}`): esa pantalla abre sin datos en vez de romperse.
 *
 * Los datos se guardan en `localStorage` (`turnos-modo-prueba-datos`): lo que
 * se cambia en Ajustes sigue ahi al recargar y se ve en otra pestaña
 * (`/pantalla`, `/tv`). Al cambiar en una pestaña, las demas reciben por su
 * canal en vivo de mentira `board.changed` y `screen.changed`, y se repintan.
 *
 * Las fotos y videos son las muestras publicas de Cloudinary (`demo`): la
 * galeria solo acepta direcciones https.
 */
import { COLUMNAS_INICIALES } from '@/lib/turnos/columnas-cartelera'
import { columnasParaElBackend } from '@/lib/cartelera/backend'
import { AJUSTES_DE_PARTIDA, vozHaciaElBackend } from '@/lib/voz/backend'
import { nombreEnPantallaDelFormulario, numeroDelNombre } from '@/lib/turnos/nombre-consultorio'

type Objeto = Record<string, unknown>

const CLAVE_DE_LOS_DATOS = 'turnos-modo-prueba-datos'
const CLAVE_DEL_TELEVISOR = 'turnos-modo-prueba-televisor'
/** Sube si cambia la forma de los datos: los guardados de antes se descartan. */
const VERSION_DE_LOS_DATOS = 7

const ahora = () => new Date().toISOString()
const region = (visible: boolean, x: number, y: number, w: number, h: number) => ({ visible, x, y, w, h })
const DISENO = { queue: region(true, 0, 0, 8, 12), video: region(true, 8, 0, 4, 12), images: region(false, 8, 6, 4, 6) }
const CONTENIDO = { videoIds: null, imageIds: null, slideSeconds: 8, videoMuted: true }

let numero = Math.floor(Date.now() / 1000) % 100_000
const nuevoId = (prefijo: string) => `${prefijo}-${++numero}`
const pinNuevo = () => String(Math.floor(Math.random() * 900) + 100)

function televisor(id: string, roomId: string, name: string, position: number, extra: Objeto = {}): Objeto {
  return {
    id,
    roomId,
    name,
    position,
    pin: pinNuevo(),
    // SPEC-43: lo que muestra y sus aparatos (hasta 3).
    show: 'room',
    officeIds: [],
    showAdmissions: true,
    devices: [],
    connectedDevices: 0,
    presentation: null,
    layout: structuredClone(DISENO),
    media: structuredClone(CONTENIDO),
    createdAt: ahora(),
    ...extra,
  }
}

const medio = (id: string, kind: 'image' | 'video', url: string, name: string, extra: Objeto = {}): Objeto => ({
  id,
  kind,
  url,
  posterUrl: kind === 'video' ? url.replace(/\.mp4$/, '.jpg') : null,
  format: kind === 'video' ? 'mp4' : 'webp',
  width: 1280,
  height: 720,
  bytes: 2_000_000,
  duration: kind === 'video' ? 42 : null,
  name,
  createdAt: ahora(),
  inUse: false,
  ...extra,
})

const SERVICIOS = [
  { id: 'srv-1', name: 'Consulta externa', queueMode: 'BY_PROFESSIONAL', isActive: true },
  { id: 'srv-2', name: 'Odontología', queueMode: 'BY_PROFESSIONAL', isActive: true },
  { id: 'srv-3', name: 'Caja', queueMode: 'SHARED', isActive: true },
]

const PACIENTES = [
  'ANA MARIA TORRES', 'LUIS CARLOS PEREZ', 'MARTA LUCIA GOMEZ', 'JOSE DAVID RUIZ', 'CAMILA ANDREA DIAZ', 'PEDRO JOSE MARTINEZ', 'SOFIA HERRERA',
  'ANDRES FELIPE CASTRO', 'VALENTINA OSORIO', 'JUAN CAMILO VARGAS', 'LUISA FERNANDA RIOS', 'MIGUEL ANGEL SUAREZ', 'DANIELA PATIÑO', 'CARLOS MARIO LOPEZ',
]
const MEDICOS = ['DRA. ANA RUIZ', 'DR. CARLOS LEON', 'DRA. SOFIA PARRA', 'DR. MIGUEL ROJAS', 'DRA. LAURA VEGA', 'DR. JUAN MORA', 'DRA. PAOLA CRUZ']
/** 14 consultorios: la cartelera de la sala se ve llena, en dos columnas de 7. */
const NUMEROS = Array.from({ length: 14 }, (_, i) => i + 1)

function datosDeFabrica() {
  return {
    version: VERSION_DE_LOS_DATOS,
    salas: [
      {
        id: 'sala-1',
        name: 'Consulta externa',
        floor: 'Piso 1' as string | null,
        position: 0,
        createdAt: ahora(),
        // Ventanillas de admisiones (SPEC-47).
        desks: [1, 2, 3].map((n) => ({ id: `ven-${n}`, name: `Ventanilla ${n}`, number: n, isActive: true, busyBy: n === 1 ? { userId: 'u1', name: 'Ana' } : null, assignedTo: null })) as Objeto[],
        screens: [
          televisor('tv-1', 'sala-1', 'Televisor 1', 0, {
            devices: [
              { id: 'dev-1', name: 'TV de la entrada', voice: true, linkedAt: ahora(), connected: true, lastConnectionAt: ahora(), appVersion: '2.4.0', agent: 'Chrome en Android TV', ip: '190.25.14.7' },
              { id: 'dev-2', name: 'TV del pasillo', voice: false, linkedAt: ahora(), connected: false, lastConnectionAt: new Date(Date.now() - 40 * 60_000).toISOString(), appVersion: '2.4.0', agent: 'TurnosTV/2.4.0 Android 11', ip: '190.25.14.9' },
            ],
            connectedDevices: 1,
          }),
          televisor('tv-2', 'sala-1', 'Televisor 2', 1, {
            media: { videoIds: [], imageIds: ['img-2', 'img-3'], slideSeconds: 10, videoMuted: true },
            layout: { queue: region(true, 0, 0, 8, 12), video: region(true, 8, 0, 4, 6), images: region(true, 8, 6, 4, 6) },
          }),
        ] as Objeto[],
      },
      { id: 'sala-2', name: 'Entrega de resultados', floor: 'Piso 1' as string | null, position: 1, createdAt: ahora(), desks: [] as Objeto[], screens: [] as Objeto[] },
    ],
    medios: [
      medio('vid-1', 'video', 'https://res.cloudinary.com/demo/video/upload/dog.mp4', 'Video institucional.mp4'),
      medio('vid-2', 'video', 'https://res.cloudinary.com/demo/video/upload/elephants.mp4', 'Campaña de vacunación.mp4'),
      medio('img-1', 'image', 'https://res.cloudinary.com/demo/image/upload/cld-sample.jpg', 'Sala de espera.webp'),
      medio('img-2', 'image', 'https://res.cloudinary.com/demo/image/upload/cld-sample-2.jpg', 'Horarios de atención.webp'),
      medio('img-3', 'image', 'https://res.cloudinary.com/demo/image/upload/cld-sample-3.jpg', 'Lavado de manos.webp'),
    ],
    ajustes: {
      soundEnabled: true,
      volume: 0.8,
      footerMessage: 'Bienvenidos. Espere su turno en la pantalla.',
      appointmentMinutes: 20,
      morningStart: '07:00',
      morningEnd: '12:00',
      afternoonStart: '14:00',
      afternoonEnd: '18:00',
      sectionNames: {} as Record<string, string>,
      version: 1,
      updatedAt: ahora(),
    },
    reglasDeCierre: { morningCutoff: '12:30', afternoonCutoff: '18:30', closeGraceMinutes: 15, updatedAt: ahora() },
    cartelera: {
      columns: columnasParaElBackend(COLUMNAS_INICIALES),
      abbreviations: [
        { name: 'Consulta externa', short: 'C. EXT.' },
        { name: 'Odontología', short: 'ODONT.' },
      ],
      background: '',
      version: 1,
    },
    voz: { ...vozHaciaElBackend(AJUSTES_DE_PARTIDA), version: 1 },
    logo: null as Objeto | null,
    coleccion: {
      services: SERVICIOS as Objeto[],
      // Del 1 al 8 en la sala 1, del 12 al 14 en la 2; el 9, 10 y 11 sin sala (salen en el aviso).
      offices: NUMEROS.map((n) => ({
        id: `cons-${n}`,
        // El 5 llega de la agenda con otro nombre y se muestra como «Obstetricia» (SPEC-07, T-07.15).
        name: n === 5 ? 'CONS 05 - OBSTETRICIA' : `Consultorio ${n}`,
        number: n === 5 ? null : n,
        screenName: n === 5 ? 'Obstetricia' : null,
        serviceId: n > 11 ? 'srv-2' : 'srv-1',
        isActive: true,
        roomId: n <= 8 ? 'sala-1' : n >= 12 ? 'sala-2' : null,
      })) as Objeto[],
      professionals: NUMEROS.map((n) => ({
        id: `med-${n}`,
        name: MEDICOS[(n - 1) % MEDICOS.length],
        document: String(10_000_000 + n),
        serviceId: n > 11 ? 'srv-2' : 'srv-1',
        officeId: `cons-${n}`,
        shift: (['MORNING', 'AFTERNOON', 'FULL_DAY'] as const)[n % 3],
        isActive: true,
        programIds: n === 2 ? ['prg-1'] : [],
        specialtyIds: [],
      })) as Objeto[],
      programs: [
        { id: 'prg-1', name: 'Control prenatal', serviceId: 'srv-1', isActive: true },
        { id: 'prg-3', name: 'Crónicos', serviceId: 'srv-1', isActive: true },
        // Una ventanilla con un programa de antes: el modal avisa y lo deja quitar.
        { id: 'prg-2', name: 'PYM', serviceId: 'srv-3', isActive: true },
      ] as Objeto[],
      specialties: [{ id: 'esp-1', name: 'Pediatría', serviceId: 'srv-1', isActive: true }] as Objeto[],
      users: [{ id: 'usr-1', username: 'prueba', name: 'Administrador de prueba', role: 'ADMIN', isActive: true, sections: null }] as Objeto[],
    } as Record<string, Objeto[]>,
  }
}

type Datos = ReturnType<typeof datosDeFabrica>

let datos: Datos = datosDeFabrica()

function leerGuardados(): Datos {
  try {
    const guardados = JSON.parse(window.localStorage.getItem(CLAVE_DE_LOS_DATOS) ?? 'null') as Datos | null
    if (guardados && guardados.version === VERSION_DE_LOS_DATOS) return { ...datosDeFabrica(), ...guardados }
  } catch {}
  return datosDeFabrica()
}

function guardar() {
  try {
    window.localStorage.setItem(CLAVE_DE_LOS_DATOS, JSON.stringify(datos))
  } catch {}
  avisarALosCanales()
}

/** Borra lo guardado: vuelve a los datos de fabrica (lo usa "Reiniciar datos"). */
export function reiniciarDatosDePrueba() {
  window.localStorage.removeItem(CLAVE_DE_LOS_DATOS)
  window.localStorage.removeItem(CLAVE_DEL_TELEVISOR)
}

// --- Canal en vivo de mentira ----------------------------------------------------------------

const canales = new Set<ReadableStreamDefaultController<Uint8Array>>()
const codificador = new TextEncoder()

function enviar(controlador: ReadableStreamDefaultController<Uint8Array>, tipo: string, extra: Objeto = {}) {
  try {
    controlador.enqueue(codificador.encode(`data: ${JSON.stringify({ type: tipo, ...extra })}\n\n`))
  } catch {
    canales.delete(controlador)
  }
}

function avisarALosCanales() {
  for (const c of canales) {
    enviar(c, 'board.changed')
    enviar(c, 'screen.changed')
  }
}

function canalEnVivo(senal: AbortSignal | null | undefined): Response {
  let latido: ReturnType<typeof setInterval>
  let propio: ReadableStreamDefaultController<Uint8Array>
  const flujo = new ReadableStream<Uint8Array>({
    start(controlador) {
      propio = controlador
      canales.add(controlador)
      enviar(controlador, 'channel.ready', { upToDate: true })
      // Un comentario cada 20 s: el vigia del cliente cierra tras 65 s sin nada.
      latido = setInterval(() => {
        try {
          controlador.enqueue(codificador.encode(': latido\n\n'))
        } catch {
          clearInterval(latido)
        }
      }, 20_000)
      senal?.addEventListener('abort', () => {
        clearInterval(latido)
        canales.delete(controlador)
        try {
          controlador.close()
        } catch {}
      })
    },
    cancel() {
      clearInterval(latido)
      canales.delete(propio)
    },
  })
  return new Response(flujo, { status: 200, headers: { 'Content-Type': 'text/event-stream' } })
}

// --- Ayudas ----------------------------------------------------------------------------------

const todosLosTelevisores = () => datos.salas.flatMap((s) => s.screens)
const buscarTelevisor = (id: string) => todosLosTelevisores().find((t) => t.id === id)
const responder = (cuerpo: unknown, estado = 200) =>
  new Response(cuerpo === null || estado === 204 ? null : JSON.stringify(cuerpo), { status: estado, headers: { 'Content-Type': 'application/json' } })
const error = (estado: number, message: string, extra: Objeto = {}) => responder({ statusCode: estado, message, ...extra }, estado)

function ordenar() {
  datos.salas.forEach((s, i) => {
    s.position = i
    s.screens.forEach((t, j) => {
      t.position = j
      t.roomId = s.id
    })
  })
}

function nombreOcupado(salaId: string, nombre: string, salvo?: string) {
  const sala = datos.salas.find((s) => s.id === salaId)
  return sala?.screens.some((t) => t.id !== salvo && String(t.name).toLowerCase() === nombre.toLowerCase())
}

/** La sala como la da `GET /rooms` (SPEC-43): con sus consultorios. */
function salaConConsultorios(sala: Objeto | undefined): Objeto | undefined {
  if (!sala) return sala
  const offices = datos.coleccion.offices
    .filter((o) => o.roomId === sala.id)
    .map((o) => ({
      id: o.id,
      name: o.name,
      number: o.number ?? null,
      serviceId: o.serviceId ?? null,
      serviceName: datos.coleccion.services.find((x) => x.id === o.serviceId)?.name ?? null,
      isActive: o.isActive !== false,
    }))
  return { ...sala, offices }
}
const salasConConsultorios = () => datos.salas.map((s) => salaConConsultorios(s))

/** Lo que muestra, como lo revisa el servidor: 400 con el texto, o null. */
function revisarLoQueMuestra(t: Objeto | null, cuerpo: Objeto): string | null {
  if ('showAll' in cuerpo || 'coverage' in cuerpo) return '"showAll" y "coverage" ya no existen: usa "show".'
  const show = (cuerpo.show as string | undefined) ?? (t?.show as string | undefined) ?? 'room'
  if (!['room', 'offices', 'all', 'none'].includes(show)) return '"show" debe ser room, offices, all o none.'
  if (show === 'none' && (cuerpo.showAdmissions ?? t?.showAdmissions ?? true) === false) return 'El televisor tiene que mostrar consultorios, admisiones o las dos cosas.'
  if ('officeIds' in cuerpo && show !== 'offices') return '"officeIds" solo va con "Elegir consultorios".'
  if (show === 'offices') {
    const ids = (cuerpo.officeIds as string[] | undefined) ?? (t?.show === 'offices' ? (t.officeIds as string[]) : undefined)
    if (!ids || ids.length === 0) return 'Elige al menos un consultorio para este televisor.'
  }
  return null
}

function aplicarLoQueMuestra(t: Objeto, cuerpo: Objeto) {
  if (cuerpo.show) t.show = cuerpo.show
  if (typeof cuerpo.showAdmissions === 'boolean') t.showAdmissions = cuerpo.showAdmissions
  if (t.show !== 'offices') t.officeIds = []
  else if (cuerpo.officeIds) t.officeIds = [...new Set(cuerpo.officeIds as string[])]
}

/** Agrega un aparato (400 con 3 o nombre repetido); devuelve el aparato o el texto del error. */
function agregarAparato(t: Objeto, nombre?: unknown): Objeto | string {
  const aparatos = t.devices as Objeto[]
  if (aparatos.length >= 3) return 'Este televisor ya tiene 3 dispositivos. Desvincula uno para agregar otro.'
  const pedido = typeof nombre === 'string' && nombre.trim() ? nombre.trim() : ''
  let elegido = pedido
  if (!elegido) {
    let n = aparatos.length + 1
    while (aparatos.some((a) => a.name === `Dispositivo ${n}`)) n++
    elegido = `Dispositivo ${n}`
  }
  if (aparatos.some((a) => String(a.name).toLowerCase() === elegido.toLowerCase())) return `Este televisor ya tiene un dispositivo llamado "${elegido}".`
  const device = { id: nuevoId('dev'), name: elegido, voice: true, linkedAt: ahora(), connected: true, lastConnectionAt: ahora(), appVersion: '2.4.0', agent: 'Chrome en Android TV', ip: '190.25.14.7' }
  aparatos.push(device)
  t.connectedDevices = aparatos.filter((a) => a.connected).length
  return device
}

const buscarAparato = (id: string) => {
  for (const t of todosLosTelevisores()) {
    const a = (t.devices as Objeto[]).find((x) => x.id === id)
    if (a) return { t, a }
  }
  return null
}

/** El nombre del servicio como lo pide la cartelera: con su abreviatura si tiene. */
function nombreEnLaCartelera(nombre: string) {
  return datos.cartelera.abbreviations.find((a) => a.name.toLowerCase() === nombre.toLowerCase())?.short || nombre
}

/** Los turnos de ejemplo: un llamado en cada consultorio menos uno libre. */
function casillasDeLaSala(): Objeto[] {
  const base = Date.now() - 20 * 60_000
  return datos.coleccion.offices
    .filter((o) => o.isActive !== false)
    .map((o, i) => {
      const servicio = datos.coleccion.services.find((s) => s.id === o.serviceId) ?? SERVICIOS[0]
      const medico = datos.coleccion.professionals.find((p) => p.officeId === o.id) ?? null
      const libre = false
      return {
        officeId: o.id,
        officeName: o.screenName ?? o.name,
        officeNumber: o.screenName ? null : (o.number ?? numeroDelNombre(String(o.name))),
        seat: `${o.id}:${medico?.id ?? ''}`,
        serviceId: servicio.id,
        serviceName: nombreEnLaCartelera(String(servicio.name)),
        professionalId: medico?.id ?? null,
        professionalName: medico?.name ?? null,
        ticketId: libre ? null : `turno-${i}`,
        calledAt: libre ? null : new Date(base + i * 3 * 60_000).toISOString(),
        timesCalled: libre ? 0 : 1,
        patientName: libre ? null : PACIENTES[i % PACIENTES.length],
        documentLast4: libre ? null : String(4100 + i * 37).slice(-4),
        program: null,
        specialty: null,
      }
    })
}

function fotoDeLaCartelera(): Objeto {
  return {
    slots: casillasDeLaSala(),
    settings: {
      columns: datos.cartelera.columns.filter((c) => c.active),
      background: datos.cartelera.background,
      soundEnabled: datos.ajustes.soundEnabled,
      volume: datos.ajustes.volume,
      footerMessage: datos.ajustes.footerMessage,
    },
    now: ahora(),
  }
}

const comoMedioDeLaPantalla = (m: Objeto) => ({ id: m.id, url: m.url, posterUrl: m.posterUrl, width: m.width, height: m.height, duration: m.duration, name: m.name })

function mediosElegidos(ids: string[] | null, tipo: 'video' | 'image') {
  const delTipo = datos.medios.filter((m) => m.kind === tipo)
  const lista = ids === null ? delTipo : ids.flatMap((id) => delTipo.filter((m) => m.id === id))
  return lista.map(comoMedioDeLaPantalla)
}

function pantallaDelTelevisor(t: Objeto): Objeto {
  const sala = datos.salas.find((s) => s.id === t.roomId)
  const media = t.media as { videoIds: string[] | null; imageIds: string[] | null; slideSeconds: number; videoMuted: boolean }
  return {
    id: t.id,
    name: t.name,
    roomName: sala?.name ?? '',
    floor: sala?.floor ?? null,
    layout: t.layout,
    media: { videos: mediosElegidos(media.videoIds, 'video'), images: mediosElegidos(media.imageIds, 'image'), slideSeconds: media.slideSeconds, videoMuted: media.videoMuted },
  }
}

/** Lo que se diria con esos ajustes, armado como lo hace el Backend (SPEC-26). */
function vistasDeLaVoz(voz: Objeto) {
  const general = String(voz.officePhrase || 'consultorio número {number}')
  const porServicio = (voz.officePhraseByService ?? {}) as Record<string, string>
  const dichos = (voz.officeSaidAs ?? {}) as Record<string, string>
  const decir = (oficina: Objeto | null, servicioId: string | null, numero: string) => {
    const dicho = oficina ? dichos[String(oficina.id)] : undefined
    const frase = (servicioId && porServicio[servicioId]) || general
    const lugar = dicho && !/^\d+$/.test(dicho) ? dicho : frase.replaceAll('{number}', dicho ?? numero)
    const piezas: Record<string, string> = {
      patient: voz.nameFormat === 'full' ? 'Ana María Pérez Gómez' : 'Ana Pérez',
      office: lugar,
      service: String(datos.coleccion.services.find((s) => s.id === (servicioId ?? 'srv-1'))?.name ?? 'Consulta externa').toLowerCase(),
      professional: 'doctora Ana Ruiz',
      program: 'crónicos',
      specialty: 'medicina general',
    }
    return `${((voz.pieces ?? []) as string[]).map((p) => piezas[p]).filter(Boolean).join(', ')}.`
  }
  return {
    example: decir(null, null, '3'),
    byService: Object.fromEntries(Object.keys(porServicio).map((id) => [id, decir(null, id, '3')])),
    byOffice: Object.fromEntries(
      Object.keys(dichos).map((id) => {
        const oficina = datos.coleccion.offices.find((o) => o.id === id) ?? null
        return [id, decir(oficina, (oficina?.serviceId as string | undefined) ?? null, id.replace(/\D/g, ''))]
      }),
    ),
  }
}

const COLECCIONES: Record<string, string> = {
  '/api/services': 'services',
  '/api/offices': 'offices',
  '/api/professionals': 'professionals',
  '/api/programs': 'programs',
  '/api/specialties': 'specialties',
  '/api/users': 'users',
}

// --- Rutas -----------------------------------------------------------------------------------

async function atender(url: URL, metodo: string, cuerpo: Objeto, senal: AbortSignal | null | undefined): Promise<Response> {
  const ruta = url.pathname
  let m: RegExpMatchArray | null
  const cambia = metodo !== 'GET'

  // Canales en vivo: abiertos, con `board.changed` cuando algo cambia.
  if (ruta === '/api/realtime/stream' || ruta === '/api/screens/stream' || ruta === '/api/doctor/stream') return canalEnVivo(senal)

  // Ajustes del negocio.
  if (ruta === '/api/settings') {
    if (cambia) {
      const { version: _version, ...resto } = cuerpo
      Object.assign(datos.ajustes, resto, { version: datos.ajustes.version + 1, updatedAt: ahora() })
      guardar()
    }
    return responder(datos.ajustes)
  }
  if (ruta === '/api/settings/close-rules') {
    if (cambia) {
      Object.assign(datos.reglasDeCierre, cuerpo, { updatedAt: ahora() })
      guardar()
    }
    return responder(datos.reglasDeCierre)
  }
  if (ruta === '/api/settings/section-names') {
    if (cambia) {
      datos.ajustes.sectionNames = (cuerpo.sectionNames as Record<string, string>) ?? {}
      guardar()
    }
    return responder({ sectionNames: datos.ajustes.sectionNames })
  }
  if (ruta === '/api/settings/board') {
    if (cambia) {
      const { version: _version, ...resto } = cuerpo
      Object.assign(datos.cartelera, resto, { version: datos.cartelera.version + 1 })
      guardar()
    }
    return responder(datos.cartelera)
  }
  if (ruta === '/api/settings/voice/preview') return responder({ previews: vistasDeLaVoz(cuerpo) })
  if (ruta === '/api/settings/voice/test') return responder(null, 204)
  if (ruta === '/api/settings/voice/listen') return error(503, 'La voz del servidor no está en el modo de prueba: se usa la del navegador.')
  if (ruta === '/api/settings/voice') {
    if (cambia) {
      const { version: _version, ...resto } = cuerpo
      Object.assign(datos.voz, resto, { version: datos.voz.version + 1 })
      guardar()
    }
    return responder({ ...datos.voz, pieceOptions: ['patient', 'office', 'service', 'professional', 'program', 'specialty'], previews: vistasDeLaVoz(datos.voz as unknown as Objeto) })
  }

  // Logo del negocio.
  if (ruta === '/api/brand' || ruta === '/api/screens/brand') return responder({ configured: true, logo: datos.logo })
  if (ruta === '/api/brand/logo') {
    if (metodo === 'DELETE') datos.logo = null
    else if (cambia)
      datos.logo = { url: 'https://res.cloudinary.com/demo/image/upload/cld-sample-4.jpg', width: 1200, height: 800, bytes: 300_000, format: 'jpg', updatedAt: ahora(), lowResolution: false }
    if (cambia) guardar()
    return responder({ configured: true, logo: datos.logo })
  }
  if (ruta.startsWith('/api/brand/logo/')) return error(404, 'Sin logo propio.')

  // La cartelera de la sala.
  if (ruta === '/api/tickets/board') return responder(fotoDeLaCartelera())
  if (ruta.startsWith('/api/tickets/board/voice/') || ruta.startsWith('/api/screens/voice/')) return error(503, 'Sin voz del servidor en el modo de prueba.')

  // El televisor (`/tv`): se vincula con el codigo de cualquier televisor de prueba.
  if (ruta === '/api/screens/link') {
    if (metodo === 'GET') return responder({ blocked: false })
    if (metodo === 'DELETE') {
      window.localStorage.removeItem(CLAVE_DEL_TELEVISOR)
      return responder(null, 204)
    }
    const t = todosLosTelevisores().find((x) => x.pin === String(cuerpo.pin ?? ''))
    if (!t) return error(401, 'El código no es de ningún televisor. Míralo en Ajustes → Televisores.')
    const device = agregarAparato(t)
    if (typeof device === 'string') return error(400, device)
    window.localStorage.setItem(CLAVE_DEL_TELEVISOR, String(t.id))
    guardar()
    const sala = datos.salas.find((s) => s.id === t.roomId)
    return responder({ screenId: t.id, name: t.name, roomName: sala?.name ?? '', floor: sala?.floor ?? null, device: { id: device.id, name: device.name } }, 201)
  }
  if (ruta === '/api/screens/board') {
    const t = buscarTelevisor(window.localStorage.getItem(CLAVE_DEL_TELEVISOR) ?? '')
    if (!t) return error(401, 'Este televisor no está vinculado.', { code: 'screen_not_linked' })
    return responder({ ...fotoDeLaCartelera(), screen: pantallaDelTelevisor(t) })
  }
  if (ruta === '/api/screens/app-version') return error(404, 'Sin app en el modo de prueba.')
  // SPEC-43: los consultorios que ningun televisor muestra.
  if (ruta === '/api/screens/uncovered-offices') {
    const televisores = todosLosTelevisores()
    const cubiertos = new Set<string>()
    for (const t of televisores) {
      if (t.show === 'all') datos.coleccion.offices.forEach((o) => cubiertos.add(String(o.id)))
      else if (t.show === 'offices') (t.officeIds as string[]).forEach((id) => cubiertos.add(id))
      else if (t.show !== 'none') datos.coleccion.offices.filter((o) => o.roomId === t.roomId).forEach((o) => cubiertos.add(String(o.id)))
    }
    return responder({
      applies: televisores.some((t) => (t.devices as Objeto[]).length > 0),
      offices: datos.coleccion.offices
        .filter((o) => o.isActive !== false && !cubiertos.has(String(o.id)))
        .map((o) => ({
          id: o.id,
          name: o.name,
          number: o.number ?? null,
          serviceName: datos.coleccion.services.find((x) => x.id === o.serviceId)?.name ?? null,
          roomId: o.roomId ?? null,
          doctorToday: datos.coleccion.professionals.find((p) => p.officeId === o.id)?.name ?? null,
        })),
    })
  }
  if ((m = ruta.match(/^\/api\/screen-devices\/([^/]+)$/))) {
    const hallado = buscarAparato(m[1])
    if (!hallado) return error(404, 'El dispositivo ya no existe.')
    const { t, a } = hallado
    if (metodo === 'DELETE') {
      t.devices = (t.devices as Objeto[]).filter((x) => x !== a)
      t.connectedDevices = (t.devices as Objeto[]).filter((x) => x.connected).length
      guardar()
      return responder(null, 204)
    }
    if (typeof cuerpo.name === 'string') {
      const nombre = cuerpo.name.trim()
      if ((t.devices as Objeto[]).some((x) => x !== a && String(x.name).toLowerCase() === nombre.toLowerCase())) return error(400, `Este televisor ya tiene un dispositivo llamado "${nombre}".`)
      a.name = nombre
    }
    if (typeof cuerpo.voice === 'boolean') a.voice = cuerpo.voice
    guardar()
    return responder({ device: a, screen: t })
  }
  if ((m = ruta.match(/^\/api\/rooms\/([^/]+)\/offices$/))) {
    const sala = datos.salas.find((s) => s.id === m![1])
    if (!sala) return error(404, 'La sala no existe.')
    const ids = (cuerpo.officeIds as string[]) ?? []
    const puestos = new Set(datos.salas.flatMap((s) => s.desks.map((d) => d.id)))
    if (ids.some((id) => puestos.has(id))) return error(400, 'Una ventanilla de admisiones no se pone en la sala así.')
    for (const o of datos.coleccion.offices) {
      if (ids.includes(String(o.id))) o.roomId = sala.id
      else if (o.roomId === sala.id) o.roomId = null
    }
    guardar()
    return responder({ room: salaConConsultorios(sala) })
  }

  // Ventanillas de admisiones de una sala.
  if ((m = ruta.match(/^\/api\/rooms\/([^/]+)\/desks$/))) {
    const sala = datos.salas.find((s) => s.id === m![1])
    if (!sala) return error(404, 'La sala no existe.')
    const n = Number(cuerpo.number)
    if (sala.desks.some((d) => d.isActive && d.number === n)) return error(400, `Ya hay una ventanilla ${n} en esta sala.`)
    sala.desks.push({ id: nuevoId('ven'), name: (cuerpo.name as string) || `Ventanilla ${n}`, number: n, isActive: true, busyBy: null, assignedTo: null })
    guardar()
    return responder({ room: salaConConsultorios(sala) }, 201)
  }
  if ((m = ruta.match(/^\/api\/desks\/([^/]+)$/))) {
    const sala = datos.salas.find((s) => s.desks.some((d) => d.id === m![1]))
    if (!sala) return error(404, 'La ventanilla no existe.')
    if (metodo === 'DELETE') sala.desks = sala.desks.filter((d) => d.id !== m![1])
    else Object.assign(sala.desks.find((d) => d.id === m![1]) as Objeto, cuerpo)
    guardar()
    return responder({ room: salaConConsultorios(sala) })
  }

  // Salas y televisores (SPEC-34).
  if (ruta === '/api/rooms' && metodo === 'GET') return responder({ rooms: salasConConsultorios() })
  if (ruta === '/api/rooms' && metodo === 'POST') {
    const sala = { id: nuevoId('sala'), name: String(cuerpo.name), floor: (cuerpo.floor as string) ?? null, position: datos.salas.length, createdAt: ahora(), desks: [] as Objeto[], screens: [] as Objeto[] }
    datos.salas.push(sala)
    guardar()
    return responder({ room: sala }, 201)
  }
  if (ruta === '/api/rooms/order') {
    const ids = cuerpo.roomIds as string[]
    datos.salas.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id))
    ordenar()
    guardar()
    return responder({ rooms: salasConConsultorios() })
  }
  if ((m = ruta.match(/^\/api\/rooms\/([^/]+)\/screens\/order$/))) {
    const sala = datos.salas.find((s) => s.id === m![1])
    const ids = cuerpo.screenIds as string[]
    sala?.screens.sort((a, b) => ids.indexOf(String(a.id)) - ids.indexOf(String(b.id)))
    ordenar()
    guardar()
    return responder({ room: sala })
  }
  // SPEC-40: en la muestra cualquier codigo de 6 digitos sirve, salvo 000000 (para ver el 400).
  const codigoDePrueba = (code: unknown) => {
    const limpio = String(code ?? '').replace(/\D/g, '')
    return limpio.length === 6 && limpio !== '000000'
  }
  const CODIGO_MALO = 'Ese código no existe o ya venció. Escribe el que muestra el televisor ahora.'
  if ((m = ruta.match(/^\/api\/rooms\/([^/]+)\/screens\/pair$/))) {
    const sala = datos.salas.find((s) => s.id === m![1])
    if (!sala) return error(404, 'La sala no existe.')
    if (nombreOcupado(sala.id, String(cuerpo.name))) return error(400, `Ya hay un televisor llamado "${cuerpo.name}" en esta sala.`)
    if (!codigoDePrueba(cuerpo.code)) return error(400, CODIGO_MALO)
    const problema = revisarLoQueMuestra(null, cuerpo)
    if (problema) return error(400, problema)
    const nuevo = televisor(nuevoId('tv'), sala.id, String(cuerpo.name), sala.screens.length)
    aplicarLoQueMuestra(nuevo, cuerpo)
    const device = agregarAparato(nuevo, cuerpo.deviceName) as Objeto
    sala.screens.push(nuevo)
    guardar()
    return responder({ screen: nuevo, device }, 201)
  }
  if ((m = ruta.match(/^\/api\/screens\/([^/]+)\/pair$/))) {
    const t = buscarTelevisor(m[1])
    if (!t) return error(404, 'El televisor no existe.')
    if (!codigoDePrueba(cuerpo.code)) return error(400, CODIGO_MALO)
    const device = agregarAparato(t, cuerpo.name)
    if (typeof device === 'string') return error(400, device)
    guardar()
    return responder({ screen: t, device })
  }
  if ((m = ruta.match(/^\/api\/rooms\/([^/]+)\/screens$/))) {
    const sala = datos.salas.find((s) => s.id === m![1])
    if (!sala) return error(404, 'La sala no existe.')
    if (nombreOcupado(sala.id, String(cuerpo.name))) return error(400, `Ya hay un televisor llamado "${cuerpo.name}" en esta sala.`)
    const problema = revisarLoQueMuestra(null, cuerpo)
    if (problema) return error(400, problema)
    const nuevo = televisor(nuevoId('tv'), sala.id, String(cuerpo.name), sala.screens.length)
    aplicarLoQueMuestra(nuevo, cuerpo)
    sala.screens.push(nuevo)
    guardar()
    return responder({ screen: nuevo, pin: nuevo.pin }, 201)
  }
  // SPEC-38: como el servidor, al menos una seccion visible.
  const sinSecciones = (layout: unknown) => {
    const l = layout as Record<string, { visible?: boolean }> | null | undefined
    return Boolean(l) && !['queue', 'video', 'images'].some((k) => l?.[k]?.visible)
  }
  if (/\/display$/.test(ruta) && sinSecciones(cuerpo.layout)) return error(400, 'La pantalla tiene que mostrar al menos una sección.')
  if ((m = ruta.match(/^\/api\/rooms\/([^/]+)\/display$/))) {
    const sala = datos.salas.find((s) => s.id === m![1])
    for (const t of sala?.screens ?? []) {
      if (cuerpo.layout) t.layout = structuredClone(cuerpo.layout)
      if (cuerpo.media) t.media = structuredClone(cuerpo.media)
    }
    guardar()
    return responder({ room: salaConConsultorios(sala) })
  }
  if ((m = ruta.match(/^\/api\/rooms\/([^/]+)$/))) {
    const i = datos.salas.findIndex((s) => s.id === m![1])
    if (i < 0) return error(404, 'La sala no existe.')
    if (metodo === 'DELETE') {
      if (datos.salas[i].screens.length) return error(409, 'La sala tiene televisores.')
      datos.salas.splice(i, 1)
      ordenar()
      guardar()
      return responder(null, 204)
    }
    Object.assign(datos.salas[i], { name: cuerpo.name ?? datos.salas[i].name, floor: 'floor' in cuerpo ? cuerpo.floor : datos.salas[i].floor })
    guardar()
    return responder({ room: salaConConsultorios(datos.salas[i]) })
  }
  if ((m = ruta.match(/^\/api\/screens\/([^/]+)\/(display|pin|unlink)$/))) {
    const t = buscarTelevisor(m[1])
    if (!t) return error(404, 'El televisor no existe.')
    if (m[2] === 'display') {
      if ('layout' in cuerpo) t.layout = cuerpo.layout ? structuredClone(cuerpo.layout) : structuredClone(DISENO)
      if ('media' in cuerpo) t.media = cuerpo.media ? structuredClone(cuerpo.media) : structuredClone(CONTENIDO)
    } else if (m[2] === 'pin') {
      t.pin = pinNuevo()
    } else {
      Object.assign(t, { devices: [], connectedDevices: 0 })
    }
    guardar()
    return responder(m[2] === 'pin' ? { screen: t, pin: t.pin } : { screen: t })
  }
  if ((m = ruta.match(/^\/api\/screens\/([^/]+)$/))) {
    const t = buscarTelevisor(m[1])
    if (!t) return error(404, 'El televisor no existe.')
    if (metodo === 'DELETE') {
      for (const s of datos.salas) s.screens = s.screens.filter((x) => x !== t)
      ordenar()
      guardar()
      return responder(null, 204)
    }
    const salaDestino = (cuerpo.roomId as string) ?? (t.roomId as string)
    if (cuerpo.name && nombreOcupado(salaDestino, String(cuerpo.name), String(t.id))) return error(400, `Ya hay un televisor llamado "${cuerpo.name}" en esa sala.`)
    if (cuerpo.roomId && cuerpo.roomId !== t.roomId) {
      for (const s of datos.salas) s.screens = s.screens.filter((x) => x !== t)
      datos.salas.find((s) => s.id === cuerpo.roomId)?.screens.push(t)
      ordenar()
    }
    const problema = revisarLoQueMuestra(t, cuerpo)
    if (problema) return error(400, problema)
    aplicarLoQueMuestra(t, cuerpo)
    for (const campo of ['name', 'presentation'] as const) if (campo in cuerpo) t[campo] = cuerpo[campo]
    guardar()
    return responder({ screen: t })
  }

  // Galeria del negocio (SPEC-30).
  if (ruta === '/api/media' && metodo === 'GET') {
    return responder({ configured: true, limits: { imageBytes: 5 * 1048576, videoBytes: 50 * 1048576, videoSeconds: 180, images: 30, videos: 10 }, items: datos.medios })
  }
  if ((m = ruta.match(/^\/api\/media\/([^/]+)$/)) && metodo === 'DELETE') {
    const id = m[1]
    datos.medios = datos.medios.filter((x) => x.id !== id)
    for (const t of todosLosTelevisores()) {
      const media = t.media as { videoIds: string[] | null; imageIds: string[] | null }
      if (media.videoIds) media.videoIds = media.videoIds.filter((x) => x !== id)
      if (media.imageIds) media.imageIds = media.imageIds.filter((x) => x !== id)
    }
    guardar()
    return responder(null, 204)
  }

  // Profesionales: quien atiende hoy (el 7 y el 14 no) y sus programas y especialidades.
  if (ruta === '/api/professionals/shifts-today') {
    const shifts = datos.coleccion.professionals
      .filter((p) => /^med-\d+$/.test(String(p.id)) && Number(String(p.id).slice(4)) % 7 !== 0)
      // El 4 hace hoy una jornada distinta de la habitual.
      .map((p) => ({ professionalId: p.id, shift: p.id === 'med-4' ? 'FULL_DAY' : p.shift }))
    return responder({ date: ahora().slice(0, 10), shifts })
  }
  if ((m = ruta.match(/^\/api\/(programs|specialties)\/by-professional$/))) {
    const [lista, campo] = m[1] === 'programs' ? [datos.coleccion.programs, 'programIds'] : [datos.coleccion.specialties, 'specialtyIds']
    return responder(
      Object.fromEntries(datos.coleccion.professionals.map((p) => [p.id, lista.filter((e) => (p[campo] as unknown[] | undefined)?.includes(e.id))])),
    )
  }
  if ((m = ruta.match(/^\/api\/professionals\/([^/]+)\/(programs|specialties)$/))) {
    const medico = datos.coleccion.professionals.find((p) => p.id === m![1])
    if (!medico) return error(404, 'No existe.')
    const campo = m[2] === 'programs' ? 'programIds' : 'specialtyIds'
    if (cambia) {
      medico[campo] = cuerpo[campo]
      guardar()
    }
    return responder(datos.coleccion[m[2]].filter((e) => (medico[campo] as unknown[] | undefined)?.includes(e.id)))
  }

  // Catalogos: servicios, consultorios, profesionales, programas, especialidades, usuarios.
  if (cambia && /^\/api\/offices(\/|$)/.test(ruta) && typeof cuerpo.screenName === 'string') {
    const leido = nombreEnPantallaDelFormulario(cuerpo.screenName)
    if ('error' in leido) return responder({ statusCode: 400, message: [leido.error], error: 'Bad Request' }, 400)
    cuerpo.screenName = leido.nombre
  }
  const coleccion = COLECCIONES[ruta]
  if (coleccion) {
    if (metodo === 'POST') {
      const nuevo = { id: nuevoId(coleccion), isActive: true, ...cuerpo }
      datos.coleccion[coleccion].push(nuevo)
      guardar()
      return responder(nuevo, 201)
    }
    return responder(datos.coleccion[coleccion])
  }
  if ((m = ruta.match(/^(\/api\/[a-z-]+)\/([^/]+)$/)) && COLECCIONES[m[1]]) {
    const lista = datos.coleccion[COLECCIONES[m[1]]]
    const i = lista.findIndex((x) => x.id === m![2])
    if (i < 0) return error(404, 'No existe.')
    if (metodo === 'DELETE') lista.splice(i, 1)
    else if (cambia) Object.assign(lista[i], cuerpo)
    if (cambia) guardar()
    return metodo === 'DELETE' ? responder(null, 204) : responder(lista[i])
  }

  // Rutas viejas del monolito que aun piden algunas pantallas (T-03.2).
  if (ruta === '/api/turnos/historico') return responder({ turnos: [] })
  if (ruta === '/api/turnos/catalogo/actividad') return responder({ fecha: ahora().slice(0, 10), porServicio: {}, porModulo: {}, porProfesional: {} })
  if (ruta === '/api/turnos/modulos/ocupacion') return responder({ ocupantes: [] })
  if (ruta === '/api/turnos/catalogo/nombres') return responder({ servicios: {}, modulos: {}, profesionales: {} })

  // Lo demas: vacio. La pantalla abre sin datos en vez de mostrar un error.
  console.info(`[modo de prueba] sin simular: ${metodo} ${ruta}`)
  if (metodo === 'GET') return responder([])
  return responder({ ok: true, ...cuerpo })
}

/** Subida con avance: 10 pasos en ~1 s y responde el medio nuevo. */
class XhrSimulado {
  status = 0
  responseText = ''
  upload: { onprogress: ((e: { lengthComputable: boolean; loaded: number; total: number }) => void) | null } = { onprogress: null }
  onload: (() => void) | null = null
  onerror: (() => void) | null = null
  onabort: (() => void) | null = null
  open() {}
  setRequestHeader() {}
  abort() {
    this.onabort?.()
  }
  send(formulario: FormData) {
    const archivo = formulario.get('file') as File
    let paso = 0
    const reloj = setInterval(() => {
      paso++
      this.upload.onprogress?.({ lengthComputable: true, loaded: paso, total: 10 })
      if (paso < 10) return
      clearInterval(reloj)
      const esVideo = archivo.type.startsWith('video/')
      const url = esVideo ? 'https://res.cloudinary.com/demo/video/upload/sea_turtle.mp4' : 'https://res.cloudinary.com/demo/image/upload/cld-sample-5.jpg'
      const nuevo = medio(nuevoId(esVideo ? 'vid' : 'img'), esVideo ? 'video' : 'image', url, archivo.name)
      datos.medios.unshift(nuevo)
      guardar()
      this.status = 201
      this.responseText = JSON.stringify(nuevo)
      this.onload?.()
    }, 100)
  }
}

let instalado = false

/**
 * Pone el Backend de prueba en esta pestaña. Se llama ANTES de que la pagina
 * pida nada (al cargar el modulo o al pintar): las pantallas piden `/api/*` al
 * montarse.
 */
export function instalarBackendDePrueba() {
  if (instalado || typeof window === 'undefined') return
  instalado = true
  datos = leerGuardados()
  // Otra pestaña guardo: se toman sus datos y se repinta esta.
  window.addEventListener('storage', (e) => {
    if (e.key !== CLAVE_DE_LOS_DATOS) return
    datos = leerGuardados()
    avisarALosCanales()
  })
  const fetchReal = window.fetch.bind(window)
  window.fetch = async (entrada, init) => {
    const url = new URL(typeof entrada === 'string' ? entrada : entrada instanceof URL ? entrada.href : entrada.url, window.location.origin)
    if (url.origin !== window.location.origin || !url.pathname.startsWith('/api/') || url.pathname.startsWith('/api/auth/')) return fetchReal(entrada, init)
    const metodo = (init?.method ?? (entrada instanceof Request ? entrada.method : 'GET')).toUpperCase()
    let cuerpo: Objeto = {}
    try {
      cuerpo = typeof init?.body === 'string' ? JSON.parse(init.body) : {}
    } catch {}
    await new Promise((r) => setTimeout(r, 120))
    return atender(url, metodo, cuerpo, init?.signal)
  }
  ;(window as unknown as { XMLHttpRequest: unknown }).XMLHttpRequest = XhrSimulado
}
