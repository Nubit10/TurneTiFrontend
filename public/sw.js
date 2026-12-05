/*
 * Service worker del sistema.
 *
 * NINGUNA PAGINA NI NINGUN DATO SE SIRVE DESDE UNA COPIA, salvo la pagina del
 * televisor. El sistema muestra turnos y pacientes en vivo: una pantalla de
 * funcionario servida desde una copia vieja estaria mintiendo. Solo se
 * interceptan los archivos estaticos (`/_next/static`, que nunca cambian, y
 * `/img`, que siempre se piden a la red primero). Chrome y Edge ya no lo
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
 * EL LOGO TAMBIEN SE GUARDA (`/api/marca/logo`): es el que se sube en Ajustes y
 * vive en Cloudinary. Sin esta copia, un televisor que arranca sin red
 * mostraria el logo original en vez del del hospital.
 */
const CACHE_TV = 'turnos-tv-v1'
const MAXIMO_ARCHIVOS = 150
const RUTA_LOGO = '/api/marca/logo'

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
  else if (url.pathname.startsWith('/img/')) evento.respondWith(imagenDelTelevisor(evento))
  else if (url.pathname === RUTA_LOGO && !url.searchParams.has('para')) evento.respondWith(logoDelTelevisor(evento))
})

/** Red primero; sin red o con el servidor caido, la ultima copia del cascaron. */
async function paginaDelTelevisor(peticion) {
  try {
    const respuesta = await fetch(peticion)
    if (respuesta.status >= 500) return (await copiaDe('/tv')) || respuesta
    if (respuesta.ok && !respuesta.redirected) await guardar('/tv', respuesta.clone())
    return respuesta
  } catch (error) {
    const copia = await copiaDe('/tv')
    if (copia) return copia
    throw error
  }
}

/**
 * Los archivos de `/_next/static` llevan su huella en el nombre: no cambian
 * nunca, asi que la copia vale. Solo se guardan los que pide la pagina /tv,
 * para no llenar el disco con los de la administracion.
 */
async function estaticoDelTelevisor(evento) {
  const cache = await caches.open(CACHE_TV)
  const copia = await cache.match(evento.request)
  if (copia) return copia
  const respuesta = await fetch(evento.request)
  if (respuesta.ok && (await loPideElTelevisor(evento.clientId))) await guardar(evento.request, respuesta.clone())
  return respuesta
}

/**
 * Las imagenes de `/img` NO llevan huella en el nombre: el hospital puede
 * reemplazar el fondo con el mismo nombre. Red primero, y la copia solo si la
 * red falla o el servidor responde 5xx, igual que la pagina.
 */
async function imagenDelTelevisor(evento) {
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

/**
 * El logo: red primero, y la ultima copia si no hay red. La respuesta viene de
 * Cloudinary (la ruta redirige alla), asi que es "opaca": no se puede leer su
 * estado, pero si guardar y mostrar. Se guarda con UNA clave, sin el `?v=` que
 * se le pone al cambiar el logo, para que quede una sola copia.
 */
async function logoDelTelevisor(evento) {
  try {
    const respuesta = await fetch(evento.request)
    const valida = respuesta.ok || respuesta.type === 'opaque'
    if (valida && (await loPideElTelevisor(evento.clientId))) await guardar(RUTA_LOGO, respuesta.clone())
    if (!valida) return (await copiaDe(RUTA_LOGO)) || respuesta
    return respuesta
  } catch (error) {
    const copia = await copiaDe(RUTA_LOGO)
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
