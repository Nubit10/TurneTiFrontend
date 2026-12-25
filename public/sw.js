/*
 * Service worker del sistema.
 *
 * NINGUNA PAGINA NI NINGUN DATO SE SIRVE DESDE UNA COPIA, salvo la pagina del
 * televisor. El sistema muestra turnos y pacientes en vivo: una pantalla de
 * funcionario servida desde una copia vieja estaria mintiendo. Solo se
 * interceptan los archivos estaticos: `/_next/static`, que usa la copia solo si
 * el servidor dijo que ese archivo nunca cambia, y `/img`, siempre red primero. Chrome y Edge ya no lo
 * exigen para ofrecer "Instalar"; se registra para los que todavia lo piden.
 *
 * LA UNICA EXCEPCION ES /tv, la pagina que abre la app del televisor: tiene que
 * poder ARRANCAR SIN INTERNET (un corte de luz reinicia el TV Box y el wifi
 * llega despues). Para eso se guarda SOLO EL CASCARON: el HTML de /tv y los
 * archivos estaticos que esa pagina pidio (`/_next/static`, `/img`). Ningun
 * dato: ni respuestas de `/api`, ni nombres de pacientes. La ultima cartelera
 * del dia, sin nombres, la guarda la propia pagina en su almacenamiento (ver
 * `lib/turnos/pantalla-sin-red.ts`), y solo la de la sala real, nunca la de la
 * demostracion.
 *
 * Con red, /tv siempre se pide al servidor (lo nuevo manda); la copia solo se
 * usa si la red falla o el servidor responde con error 5xx.
 *
 * LA CARTELERA LIVIANA (SPEC-61) NO SE GUARDA: sale en la misma `/tv`, pero su
 * codigo esta en `/api/tv/app.js`, que aqui no se copia. Guardarla dejaria sin
 * arranque sin red a un equipo que usa la completa.
 *
 * LOS AVISOS DE SOPORTE (SPEC-66) llegan aqui con la pagina cerrada: al final.
 *
 * EL LOGO DEL NEGOCIO NO SE GUARDA: viene de Cloudinary, otro origen (SPEC-29).
 * Sin red, la pagina pone el de fabrica de `/img/`, que si esta guardado.
 */
const CACHE_TV = 'turnos-tv-v2'
const MAXIMO_ARCHIVOS = 150

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (evento) => evento.waitUntil(limpiarCachesViejas().then(() => self.clients.claim())))

self.addEventListener('fetch', (evento) => {
  const peticion = evento.request
  if (peticion.method !== 'GET') return
  const url = new URL(peticion.url)
  if (url.origin !== self.location.origin) return
  if (peticion.mode === 'navigate' && url.pathname === '/tv') {
    evento.respondWith(paginaDelTelevisor(peticion))
    return
  }
  if (url.pathname.startsWith('/_next/static/')) evento.respondWith(estaticoDelTelevisor(evento))
  else if (url.pathname.startsWith('/img/')) evento.respondWith(redPrimero(evento))
})

/** Red primero; sin red o con el servidor caido, la ultima copia del cascaron. */
async function paginaDelTelevisor(peticion) {
  try {
    const respuesta = await fetch(peticion)
    if (respuesta.status >= 500) return (await copiaDe('/tv')) || respuesta
    if (respuesta.ok && !respuesta.redirected && respuesta.headers.get('X-Cartelera') !== 'liviana') await guardar('/tv', respuesta.clone())
    return respuesta
  } catch (error) {
    const copia = await copiaDe('/tv')
    if (copia) return copia
    throw error
  }
}

/**
 * En produccion los archivos de `/_next/static` llevan su huella en el nombre y
 * el servidor los marca `immutable`: no cambian nunca, asi que la copia vale.
 *
 * Con `next dev` NO: el mismo nombre cambia de contenido con cada edicion. Una
 * copia vieja mezclada con un archivo nuevo rompia la cartelera ("... is not a
 * function") y recargar no la quitaba (SPEC-55). Por eso manda la cabecera con
 * la que se guardo la copia, no la ruta.
 */
async function estaticoDelTelevisor(evento) {
  const copia = await copiaDe(evento.request)
  if (copia && /\bimmutable\b/.test(copia.headers.get('Cache-Control') || '')) return copia
  return redPrimero(evento)
}

/**
 * Red primero, y la copia solo si la red falla o el servidor responde 5xx,
 * igual que la pagina. Las imagenes de `/img` no llevan huella en el nombre: el
 * hospital puede reemplazar el fondo con el mismo nombre.
 *
 * Solo se guarda lo que pide la pagina /tv, para no llenar el disco con los
 * archivos de la administracion.
 */
async function redPrimero(evento) {
  try {
    const respuesta = await fetch(evento.request)
    if (respuesta.status >= 500) return (await copiaDe(evento.request)) || respuesta
    if (respuesta.ok && (await loPideElTelevisor(evento.clientId))) await guardar(evento.request, respuesta.clone())
    return respuesta
  } catch (error) {
    const copia = await copiaDe(evento.request)
    if (copia) return copia
    throw error
  }
}

async function copiaDe(peticion) {
  const cache = await caches.open(CACHE_TV)
  return cache.match(peticion)
}

async function loPideElTelevisor(idCliente) {
  if (!idCliente) return false
  const cliente = await self.clients.get(idCliente)
  return Boolean(cliente) && new URL(cliente.url).pathname === '/tv'
}

async function guardar(clave, respuesta) {
  try {
    const cache = await caches.open(CACHE_TV)
    await cache.put(clave, respuesta)
    await recortar(cache)
  } catch {
    // Sin espacio o sin permiso: la pagina funciona igual, solo no arrancara sin red.
  }
}

/** Tras varios despliegues quedan archivos viejos: se borran los mas antiguos. */
async function recortar(cache) {
  const claves = await cache.keys()
  const sobrantes = claves.filter((clave) => new URL(clave.url).pathname !== '/tv').slice(0, Math.max(0, claves.length - MAXIMO_ARCHIVOS))
  await Promise.all(sobrantes.map((clave) => cache.delete(clave)))
}

async function limpiarCachesViejas() {
  const nombres = await caches.keys()
  await Promise.all(nombres.filter((nombre) => nombre.startsWith('turnos-tv-') && nombre !== CACHE_TV).map((nombre) => caches.delete(nombre)))
}

/* ---- Avisos de soporte (Web Push, SPEC-66) ---- */

self.addEventListener('push', (evento) => evento.waitUntil(mostrarAviso(evento.data)))
self.addEventListener('notificationclick', (evento) => {
  evento.notification.close()
  evento.waitUntil(abrirDesdeElAviso(evento.notification.data))
})

/**
 * Si el panel esta a la vista no se repite: ahi ya sono la campana. Safari
 * retira el permiso a quien recibe un aviso y no lo muestra, asi que alli sale
 * siempre; el de prueba tambien, que se pide con el panel delante.
 */
async function mostrarAviso(datos) {
  const aviso = leerAviso(datos)
  const ventanas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
  const aLaVista = ventanas.some((v) => v.focused && new URL(v.url).pathname.startsWith('/plataforma'))
  const agente = self.navigator.userAgent
  const esSafari = /Safari/.test(agente) && !/Chrome|Chromium|Android/.test(agente)
  if (aLaVista && !esSafari && aviso.tag !== 'prueba') return
  await self.registration.showNotification(aviso.title, {
    body: aviso.body,
    tag: aviso.tag,
    renotify: !aviso.silent,
    silent: aviso.silent,
    icon: '/img/turnetix-marca.png',
    badge: '/img/turnetix-marca.png',
    data: { url: aviso.url },
  })
}

function leerAviso(datos) {
  let leido = {}
  try {
    leido = datos.json()
  } catch {
    // Un aviso que no se entiende igual se muestra: algo paso en soporte.
  }
  return {
    title: leido.title || 'Turnetix',
    body: leido.body || 'Hay algo nuevo en Soporte.',
    tag: leido.tag || 'soporte',
    silent: leido.silent === true,
    // Solo rutas de este mismo sitio.
    url: typeof leido.url === 'string' && /^\/[^/\\]/.test(leido.url) ? leido.url : '/plataforma/soporte',
  }
}

/** Se reusa la ventana del panel si ya esta abierta. */
async function abrirDesdeElAviso(datos) {
  const direccion = new URL((datos && datos.url) || '/plataforma/soporte', self.location.origin).href
  const ventanas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
  const delPanel = ventanas.find((v) => new URL(v.url).pathname.startsWith('/plataforma'))
  if (delPanel) {
    try {
      await delPanel.focus()
      await delPanel.navigate(direccion)
      return
    } catch {
      // Una ventana que este service worker no controla no se deja mover: se abre otra.
    }
  }
  await self.clients.openWindow(direccion)
}
