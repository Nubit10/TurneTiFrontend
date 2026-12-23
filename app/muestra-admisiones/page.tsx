/**
 * Muestra de Admisiones (SPEC-39) con datos de mentira, solo en desarrollo (en
 * produccion no existe: 404). Sin sesion ni Backend.
 *
 * `?vista=llamar` (por defecto), `registrar`, `usuarios` o `salas`.
 * `&libre=1`: la admisionista puede llamar en cualquier orden.
 * `&agenda=1`: la admisionista tiene ademas la Agenda. `&muchas=1`: seis pantallas.
 * `&portero=1`: la barra de quien solo registra. `&limpia=1`: sin los botones de la muestra.
 */
import { notFound } from 'next/navigation'
import AppShell from '@/components/layout/AppShell'
import { SECCION_ADMISIONES, SECCION_REGISTRAR_PERSONA } from '@/lib/permissions/rutas'
import MuestraAdmisiones, { type VistaDeLaMuestra } from './MuestraAdmisiones'

/** Las pantallas que se le suman a la admisionista de la muestra. */
const DE_MAS = ['/operador/agenda', '/operador/admisiones', '/operador/pantalla', '/admin/reportes']

const VISTAS: readonly VistaDeLaMuestra[] = ['llamar', 'registrar', 'ventanillas', 'usuarios', 'salas']

export default async function MuestraDeAdmisiones({ searchParams }: { searchParams: Promise<{ vista?: string; agenda?: string; muchas?: string; portero?: string; limpia?: string }> }) {
  if (process.env.NODE_ENV === 'production') notFound()
  const { vista, agenda, muchas, portero, limpia } = await searchParams
  const elegida = VISTAS.find((v) => v === vista) ?? 'llamar'
  const deLaAdmisionista = elegida === 'llamar' || elegida === 'registrar'
  return (
    <AppShell
      rol={!deLaAdmisionista ? 'ADMINISTRADOR' : portero ? 'PORTERO' : 'ADMISIONISTA'}
      secciones={deLaAdmisionista && !portero ? [SECCION_ADMISIONES, SECCION_REGISTRAR_PERSONA, ...(muchas ? DE_MAS : agenda ? DE_MAS.slice(0, 1) : [])] : null}
      nombreUsuario={!deLaAdmisionista ? 'Administrador de prueba' : portero ? 'Pedro Salcedo' : 'Marcela Ortega'}
      negocio="ESE Hospital San Rafael de Chinú"
      rutaActiva={elegida === 'llamar' ? SECCION_ADMISIONES : elegida === 'registrar' ? SECCION_REGISTRAR_PERSONA : undefined}
      title={elegida === 'llamar' ? 'Atención' : elegida === 'registrar' ? 'Admisión' : elegida === 'ventanillas' ? 'Ventanillas' : 'Muestra'}
      description="Muestra con datos de mentira."
    >
      <MuestraAdmisiones vista={elegida} limpia={Boolean(limpia)} />
    </AppShell>
  )
}
