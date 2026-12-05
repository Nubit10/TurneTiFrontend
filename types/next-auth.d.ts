import type { DefaultSession } from 'next-auth'
import type { RolUsuario } from '@/lib/usuarios/types'

declare module 'next-auth' {
  interface Session {
    user: {
      id: string
      usuario: string
      rol: RolUsuario
      area: string | null
      /** Secciones del menu permitidas para OPERADOR; `null` = todas. */
      secciones: string[] | null
      /** Cuenta de demostracion: ver `lib/demostracion/mundo.ts`. */
      demostracion: boolean
    } & DefaultSession['user']
    /** Epoch ms en que la sesion cae si nadie hace nada (ver `lib/seguridad/sesion-personal.ts`). */
    vigenteHasta: number
  }

  interface User {
    usuario: string
    rol: RolUsuario
    area: string | null
    secciones?: string[] | null
    esDemostracion?: boolean
    /** Token de acceso del Backend externo (ver `lib/contratos/autenticacion.ts`). */
    accessToken: string
    /** Epoch ms en que vence el token del Backend. */
    expiraEn: number
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    usuario: string
    rol: RolUsuario
    area: string | null
    secciones?: string[] | null
    demostracion?: boolean
    /** Token del Backend. Solo en la cookie cifrada: nunca se copia a la sesion del navegador. */
    accessToken?: string
    expiraEn?: number
    /**
     * Marcas de vigencia (ver `lib/seguridad/sesion-personal.ts`). Id propio y
     * no `jti`: Auth.js le pone un `jti` nuevo al token cada vez que lo firma,
     * y con el no se podria revocar una copia.
     */
    sesionId?: string
    iniciada?: number
    ultimaActividad?: number
  }
}
