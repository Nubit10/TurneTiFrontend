/**
 * Sesion de funcionarios (Auth.js v5) contra el Backend externo.
 *
 * Patron de VibetelFrontEnd: el proveedor de credenciales NO valida nada aqui,
 * le pasa usuario y contrasena al Backend (`POST /api/auth/login`) y guarda en
 * el JWT de la sesion el token que este devuelve. Ese token viaja despues como
 * `Authorization: Bearer` en cada peticion al Backend (ver `proxy.ts` y
 * `lib/backend/servidor.ts`).
 *
 * Diferencia con Vibetel, a proposito: el token del Backend NO se copia a la
 * sesion que lee el navegador (`useSession`). Vive solo en la cookie cifrada
 * de Auth.js, y lo lee el servidor del Frontend. Asi un script inyectado en la
 * pagina no puede robarlo (ver ADR-0002).
 *
 * Lo que sigue en el Frontend es solo de la SESION, no del negocio: el cierre
 * por inactividad y el tope de 12 h (`lib/seguridad/sesion-personal.ts`). El
 * freno de intentos, el registro de actividad y la revalidacion de la cuenta
 * son del Backend: si desactiva la cuenta o revoca el token, la siguiente
 * peticion recibe 401 y la pantalla lo trata como sesion caida.
 */
import NextAuth, { CredentialsSignin } from 'next-auth'
import CredentialsProvider from 'next-auth/providers/credentials'
import type { JWT } from 'next-auth/jwt'
import type { RolUsuario } from '@/lib/usuarios/types'
import { loginSchema } from '@/lib/validators/auth'
import { COOKIE_DE_LA_SESION, useSecureAuthCookies } from './auth-cookies'
import {
  TOPE_ABSOLUTO_MS,
  inactividadDelRol,
  marcasDeInicio,
  renovarMarcas,
  sonMarcasValidas,
  vigenteHasta,
} from '@/lib/seguridad/sesion-personal'
import { estaRevocada, revocarSesion } from '@/lib/seguridad/revocados'
import { esUsuarioDePrueba } from '@/lib/simulacion/usuario-de-prueba'
import { BackendNoDisponible, ErrorDelBackend, pedirAlBackend } from '@/lib/backend/servidor'
import { codigoDelNegocio, cuerpoDeIngreso, debeRenovarElToken, formaDelCuerpo, leerRespuestaDeIngreso } from '@/lib/backend/adaptador-ingreso'
import { rutaEntrarALaSede } from '@/lib/contratos/plataforma'
import {
  RUTA_LOGIN_BACKEND,
  RUTA_LOGOUT_BACKEND,
  RUTA_RENOVAR_BACKEND,
  type CodigoDeEspera,
  type RespuestaDeIngreso,
} from '@/lib/contratos/autenticacion'

/** El Backend no respondio: no se le dice al funcionario "contrasena incorrecta". */
class FuenteUsuariosNoDisponible extends CredentialsSignin {
  code = 'fuente_no_disponible'
}

/** La cuenta o la red estan en espera por intentos fallidos (lo decide el Backend). */
class IngresoEnEspera extends CredentialsSignin {
  constructor(codigo: CodigoDeEspera) {
    super()
    this.code = codigo
  }
}

/** Hay demasiadas entradas a la vez (503 del Backend). */
class ServidorOcupado extends CredentialsSignin {
  code = 'servidor_ocupado'
}

/** La institucion esta suspendida, o esa sede apagada (SPEC-67). */
class NegocioInactivo extends CredentialsSignin {
  code = 'negocio_inactivo'
}

const duracionSesionSegundos = TOPE_ABSOLUTO_MS / 1000

function codigoDeEspera(cuerpo: unknown): CodigoDeEspera {
  const codigo = cuerpo && typeof cuerpo === 'object' && 'code' in cuerpo ? cuerpo.code : null
  return codigo === 'origin_on_hold' ? 'origen_en_espera' : 'cuenta_en_espera'
}

async function ingresarEnElBackend(usuario: string, password: string): Promise<RespuestaDeIngreso | null> {
  try {
    const respuesta = await pedirAlBackend<unknown>(RUTA_LOGIN_BACKEND, {
      method: 'POST',
      token: null,
      cuerpo: cuerpoDeIngreso(usuario, password),
    })
    const ingreso = leerRespuestaDeIngreso(respuesta)
    if (!ingreso) {
      // El Backend acepto las credenciales pero su respuesta no se entiende:
      // no se abre una sesion a medias. Solo se registran los nombres de las llaves.
      console.error(`[auth] respuesta de login no reconocida: ${formaDelCuerpo(respuesta)}`)
      throw new FuenteUsuariosNoDisponible()
    }
    if (process.env.NODE_ENV !== 'production') {
      // Solo en desarrollo, y nunca el token ni la contrasena: confirma que el login vino completo.
      console.info(`[auth] login 200 de ${ingreso.usuario.usuario} (${ingreso.usuario.rol}), token recibido, negocio: ${codigoDelNegocio(respuesta) ?? 'sin negocio'}, secciones: ${ingreso.usuario.secciones?.join(' ') ?? 'las de su rol'}`)
    }
    return ingreso
  } catch (error) {
    if (error instanceof FuenteUsuariosNoDisponible) throw error
    // Sin la contrasena: solo el codigo y el mensaje del Backend, para no quedarse con "CredentialsSignin".
    if (error instanceof ErrorDelBackend) console.warn(`[auth] el Backend rechazo el login: ${error.status} ${error.message}`)
    if (error instanceof BackendNoDisponible) console.warn('[auth] el Backend no respondio al login:', error.cause)
    if (error instanceof ErrorDelBackend && (error.status === 400 || error.status === 401)) return null
    if (error instanceof ErrorDelBackend && error.status === 403) throw new NegocioInactivo()
    // Muchas personas entrando a la vez: no es la contrasena ni una espera de 15 minutos.
    if (error instanceof ErrorDelBackend && error.status === 503) throw new ServidorOcupado()
    if (error instanceof ErrorDelBackend && error.status === 429) throw new IngresoEnEspera(codigoDeEspera(error.cuerpo))
    if (error instanceof BackendNoDisponible || error instanceof ErrorDelBackend) throw new FuenteUsuariosNoDisponible()
    throw error
  }
}

/**
 * Pide un token nuevo antes de que venza el actual (dura 2 h; el Backend lo
 * renueva hasta 12 h desde el login). Si no se puede, sigue el actual hasta
 * que venza: no se cierra la sesion por un corte momentaneo.
 */
async function renovarEnElBackend(token: JWT, aunqueNoToque = false) {
  if (typeof token.accessToken !== 'string' || typeof token.expiraEn !== 'number') return
  if (!aunqueNoToque && !debeRenovarElToken(token.expiraEn)) return
  try {
    const renovado = leerRespuestaDeIngreso(
      await pedirAlBackend<unknown>(RUTA_RENOVAR_BACKEND, { token: token.accessToken }),
    )
    if (renovado) ponerEnElToken(token, renovado)
  } catch (error) {
    if (error instanceof ErrorDelBackend) console.warn(`[auth] no se pudo renovar el token: ${error.status} ${error.message}`)
  }
}

function ponerEnElToken(token: JWT, { token: accessToken, expiraEn, usuario }: RespuestaDeIngreso) {
  token.accessToken = accessToken
  token.expiraEn = expiraEn
  token.rol = usuario.rol
  token.area = usuario.area
  token.secciones = usuario.secciones
  token.name = usuario.nombre
  token.usuario = usuario.usuario
  token.negocio = usuario.negocio
  token.negocioId = usuario.negocioId
  token.llevaVariasSedes = usuario.llevaVariasSedes
}

/**
 * El dueño pasa a otra de sus sedes sin volver a entrar (SPEC-68). El
 * navegador solo dice CUAL: el permiso lo revisa el Backend y el token nuevo
 * viene de el. Si dice que no, la sesion sigue donde estaba.
 */
async function entrarALaSede(token: JWT, sedeId: string) {
  try {
    const ingreso = leerRespuestaDeIngreso(
      await pedirAlBackend<unknown>(rutaEntrarALaSede(encodeURIComponent(sedeId)), { method: 'POST', token: token.accessToken }),
    )
    if (ingreso) ponerEnElToken(token, ingreso)
  } catch (error) {
    token.falloDeLaSede = error instanceof ErrorDelBackend && error.status < 500 ? error.message : 'El servidor no responde. Intenta de nuevo en un momento.'
    if (error instanceof ErrorDelBackend) console.warn(`[auth] no se pudo entrar a la sede: ${error.status} ${error.message}`)
  }
}

/** Avisa al Backend que el token ya no vale. Si no responde, el token cae igual al vencer. */
async function cerrarEnElBackend(token: JWT | null | undefined) {
  if (!token) return
  if (sonMarcasValidas(token)) revocarSesion(token.sesionId, token.iniciada + TOPE_ABSOLUTO_MS)
  if (!token.accessToken) return
  await pedirAlBackend(RUTA_LOGOUT_BACKEND, { method: 'POST', token: token.accessToken }).catch(() => undefined)
}

function vigenciaDelToken(token: JWT, esActividad: boolean) {
  const ahora = Date.now()
  if (token.sesionId === undefined && token.iniciada === undefined) Object.assign(token, marcasDeInicio(ahora))
  return renovarMarcas(token, { ahora, inactividadMs: inactividadDelRol(token.rol), estaRevocada, esActividad })
}

export const { handlers, auth, signIn, signOut, unstable_update: actualizarSesion } = NextAuth({
  secret: process.env.NEXTAUTH_SECRET,
  trustHost: true,
  useSecureCookies: useSecureAuthCookies,
  cookies: { sessionToken: { name: COOKIE_DE_LA_SESION } },
  session: { strategy: 'jwt', maxAge: duracionSesionSegundos },
  pages: { signIn: '/auth/login' },
  events: {
    async signOut(mensaje) {
      if ('token' in mensaje) await cerrarEnElBackend(mensaje.token)
    },
  },
  logger: {
    error(error) {
      // Cookie de una sesion anterior a un cambio de NEXTAUTH_SECRET: se ignora y se pide entrar de nuevo.
      if (error.name === 'JWTSessionError') {
        console.warn('[auth] cookie de sesion antigua o ilegible: se ignora y se pide iniciar sesion de nuevo.')
        return
      }
      // Un ingreso rechazado ya quedo en una linea: con la pila de cada uno, probar contrasenas llenaba el disco.
      if (error.name === 'CredentialsSignin' || error instanceof CredentialsSignin) return
      console.error('[auth]', error)
    },
  },
  providers: [
    CredentialsProvider({
      name: 'credentials',
      credentials: {
        usuario: { label: 'Usuario', type: 'text' },
        password: { label: 'Contrasena', type: 'password' },
      },
      async authorize(credentials) {
        const leido = loginSchema.safeParse({ usuario: credentials?.usuario, password: credentials?.password })
        if (!leido.success) return null

        const ingreso = await ingresarEnElBackend(leido.data.usuario, leido.data.password)
        if (!ingreso) return null

        const { usuario } = ingreso
        return {
          id: usuario.id,
          name: usuario.nombre,
          usuario: usuario.usuario,
          rol: usuario.rol,
          area: usuario.area,
          secciones: usuario.secciones ?? null,
          esDemostracion: usuario.esDemostracion,
          negocio: usuario.negocio,
          negocioId: usuario.negocioId,
          llevaVariasSedes: usuario.llevaVariasSedes,
          accessToken: ingreso.token,
          expiraEn: ingreso.expiraEn,
        }
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user, trigger, session }) {
      if (user) {
        token.sub = user.id
        token.usuario = user.usuario
        token.rol = user.rol
        token.area = user.area
        token.secciones = user.secciones ?? null
        token.demostracion = user.esDemostracion ?? false
        token.negocio = user.negocio ?? null
        token.negocioId = user.negocioId ?? null
        token.llevaVariasSedes = user.llevaVariasSedes ?? false
        token.accessToken = user.accessToken
        token.expiraEn = user.expiraEn
        Object.assign(token, marcasDeInicio(Date.now()))
      }

      // `releerLaCuenta` solo pide volver a preguntarle al Backend quien es: no trae datos.
      // Era de un intento anterior: no se repite.
      delete token.falloDeLaSede
      if (!user) await renovarEnElBackend(token, trigger === 'update' && session?.releerLaCuenta === true)
      if (trigger === 'update' && typeof session?.entrarASede === 'string') await entrarALaSede(token, session.entrarASede)

      // El token del Backend vencido: no hay sesion que valga aunque la cookie siga viva.
      if (typeof token.expiraEn === 'number' && token.expiraEn <= Date.now()) return null

      // Solo `update` es actividad (lo dispara `registrarActividad`). Lo que manda
      // el cliente en `update` NO se copia al token.
      const marcas = vigenciaDelToken(token, trigger === 'update')
      if (!marcas) return null
      Object.assign(token, marcas)
      return token
    },

    async session({ session, token }) {
      session.user.id = token.sub as string
      session.user.usuario = token.usuario as string
      session.user.rol = token.rol as RolUsuario
      session.user.area = token.area as string | null
      session.user.secciones = (token.secciones as string[] | null) ?? null
      session.user.demostracion = token.demostracion === true
      session.user.usuarioDePrueba = esUsuarioDePrueba(session.user.usuario, process.env.TURNOS_USUARIOS_DE_PRUEBA)
      session.user.negocio = typeof token.negocio === 'string' ? token.negocio : null
      session.user.negocioId = typeof token.negocioId === 'string' ? token.negocioId : null
      session.user.llevaVariasSedes = token.llevaVariasSedes === true
      session.vigenteHasta = sonMarcasValidas(token) ? vigenteHasta(token, inactividadDelRol(token.rol)) : Date.now()
      session.ingreso = token.iniciada ?? 0
      if (token.falloDeLaSede) session.falloDeLaSede = token.falloDeLaSede
      // `token.accessToken` NO se copia aqui: no debe llegar al navegador.
      return session
    },
  },
})
