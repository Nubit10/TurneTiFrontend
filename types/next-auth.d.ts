import type { DefaultSession } from 'next-auth'
import type { RolUsuario } from '@/lib/usuarios/types'
import type { FuenteDeIngreso } from '@/lib/contratos/inicio-de-sesion-externo'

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
      /** Esta en `TURNOS_USUARIOS_DE_PRUEBA`: ve la Simulacion (SPEC-62). */
      usuarioDePrueba: boolean
      /** SPEC-44: `EXTERNAL` = su contrasena es la del sistema del negocio. */
      entraCon: FuenteDeIngreso
      /** Nombre del negocio de la cuenta; `null` = super administrador (SPEC-49). */
      negocio: string | null
    } & DefaultSession['user']
    /** Epoch ms en que la sesion cae si nadie hace nada (ver `lib/seguridad/sesion-personal.ts`). */
    vigenteHasta: number
    /** Epoch ms del inicio de sesion: distinto en cada ingreso (SPEC-53). */
    ingreso: number
  }

  interface User {
    usuario: string
    rol: RolUsuario
    area: string | null
    secciones?: string[] | null
    esDemostracion?: boolean
    entraCon?: FuenteDeIngreso
    negocio?: string | null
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
    entraCon?: FuenteDeIngreso
    negocio?: string | null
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
