import { redirect } from 'next/navigation'
import { sesionAlDia } from '@/lib/backend/sesion-al-dia'
import { primeraRutaPermitida, puedeVerSeccion, seccionDelModo } from '@/lib/permissions/rutas'
import { nombreDeSeccion } from '@/lib/permissions/nombres-secciones'
import { configuracionDeLaPeticion, nombresDeSeccionesDeLaPeticion } from '@/lib/backend/configuracion'
import type { RolUsuario } from '@/lib/usuarios/types'
import AppShell from './AppShell'

type RoleShellProps = {
  /** Rol al que pertenece la pantalla. Solo se usa si no se indica `seccion`. */
  rol: RolUsuario
  /**
   * Href de esta pantalla en el menu. Es lo que decide el acceso: un operador
   * al que le dieron esta seccion entra aunque la pantalla sea de
   * administracion (ver `lib/permissions/rutas.ts`).
   */
  seccion?: string
  /** La ven todas las cuentas de una institucion, tengan el rol que tengan (Soporte). La plataforma y el dueño, no. */
  paraTodaLaInstitucion?: boolean
  /** Quien administra varias sedes la abrio desde «Inicio»: conserva ese menu (SPEC-79). */
  deTodasLasSedes?: boolean
  title: string
  description: string
  children: React.ReactNode
}

/** Envoltura de las pantallas internas: verifica sesion y permisos (seccion 17). */
export default async function RoleShell({ rol, seccion, paraTodaLaInstitucion = false, deTodasLasSedes = false, title, description, children }: RoleShellProps) {
  const session = await sesionAlDia()

  if (!session?.user) redirect('/auth/login')

  const { rol: rolUsuario, secciones, demostracion, usuarioDePrueba, llevaVariasSedes } = session.user

  // El modo de entrada de los medicos oculta Enlaces o PIN (ver `soloConAcceso`).
  // Si no se pudiera leer, se muestran las dos: mejor que dejar al
  // administrador sin la pantalla que necesita.
  // El super administrador no tiene negocio y el dueño no trabaja en ninguno: nada de esto les aplica.
  const sinNegocio = rolUsuario === 'PLATAFORMA' || rolUsuario === 'DUENO'
  const configuracion = sinNegocio ? null : await configuracionDeLaPeticion()
  const modoAcceso = configuracion?.accesoProfesionales
  // El titulo sigue al nombre que el hospital le puso a la seccion en Ajustes.
  const nombresSecciones = sinNegocio ? {} : await nombresDeSeccionesDeLaPeticion()

  const permitido =
    (seccion ? puedeVerSeccion(rolUsuario, secciones, seccion, usuarioDePrueba, llevaVariasSedes) : paraTodaLaInstitucion ? !sinNegocio : rolUsuario === rol) &&
    (!seccion || seccionDelModo(seccion, modoAcceso))
  if (!permitido) redirect(primeraRutaPermitida(rolUsuario, secciones))

  return (
    <AppShell
      rol={rolUsuario}
      title={seccion ? nombreDeSeccion(seccion, nombresSecciones, title) : title}
      description={description}
      nombreUsuario={session.user.name}
      area={session.user.area}
      secciones={secciones}
      demostracion={demostracion}
      usuarioDePrueba={usuarioDePrueba}
      llevaVariasSedes={llevaVariasSedes}
      negocioId={session.user.negocioId}
      deTodasLasSedes={deTodasLasSedes}
      modoAcceso={modoAcceso}
      nombresSecciones={nombresSecciones}
      // El dueño es de toda la institucion: su pantalla ya la nombra, y aqui saldria una de sus sedes.
      negocio={rolUsuario === 'DUENO' ? null : session.user.negocio}
    >
      {children}
    </AppShell>
  )
}
