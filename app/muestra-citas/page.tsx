/**
 * Muestra de Citas con datos de mentira, solo en desarrollo (en produccion no
 * existe: 404). Sirve para probar sin sesion ni Backend la carga de archivos de
 * otros sistemas y las citas sin documento (SPEC-58).
 *
 * `?vista=agenda` (por defecto), `llegada` o `formatos` (Ajustes).
 * `&admin=0`: quien carga no es administrador.
 * El nombre del archivo decide que contesta: con "kubapp" entra solo; con
 * "pasado" es de un dia que ya paso; cualquier otro tiene formato nuevo.
 */
import { notFound } from 'next/navigation'
import AppShell from '@/components/layout/AppShell'
import MuestraCitas, { type VistaDeCitas } from './MuestraCitas'

const TITULOS: Record<VistaDeCitas, string> = { agenda: 'Citas', llegada: 'Registro de llegada', formatos: 'Ajustes' }

export default async function MuestraDeCitas({ searchParams }: { searchParams: Promise<{ vista?: string; admin?: string }> }) {
  if (process.env.NODE_ENV === 'production') notFound()
  const { vista, admin } = await searchParams
  const elegida = (Object.keys(TITULOS) as VistaDeCitas[]).find((v) => v === vista) ?? 'agenda'
  return (
    <AppShell
      rol={elegida === 'llegada' ? 'ADMISIONISTA' : 'ADMINISTRADOR'}
      secciones={elegida === 'llegada' ? ['/operador/admisiones', '/operador/agenda'] : null}
      rutaActiva={elegida === 'llegada' ? '/operador/admisiones' : undefined}
      nombreUsuario={elegida === 'llegada' ? 'Marcela Ortega' : 'Administrador de prueba'}
      negocio="ESE Hospital San Rafael de Chinú"
      title={TITULOS[elegida]}
      description="Muestra con datos de mentira."
    >
      <MuestraCitas vista={elegida} esAdmin={admin !== '0'} />
    </AppShell>
  )
}
