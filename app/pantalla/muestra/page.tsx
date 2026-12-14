/**
 * Muestra de la pantalla del televisor con datos SIMULADOS, solo en desarrollo.
 *
 * Sirve para comprobar que el reparto se ajusta a cualquier televisor (varias
 * resoluciones, 1 a 40 consultorios) y a cualquier juego de columnas sin
 * escribir nada en la base: los datos se inventan en el navegador. En
 * produccion no existe (404).
 *
 * Uso: /pantalla/muestra?n=12&nombre=largo&resaltar=1&columnas=paciente,especialidad,consultorio,medico
 * (`columnas`: campos de `lib/turnos/columnas-cartelera.ts`, en orden; sin
 * el parametro, las de partida. `titulos`: los de esas columnas, en el mismo
 * orden, como los cambiaria el administrador: "Paciente,Consultorio,Medico".
 * `icono=1`: el icono del servicio junto al N.º, como la opcion de Ajustes).
 * `admision=2`: agrega esa cantidad de puestos de admision (SPEC-39), con el
 * nombre en grande y "Admisiones · Puesto N" debajo.
 */
import { notFound } from 'next/navigation'
import { CAMPOS, COLUMNAS_INICIALES, esCampoCartelera, ponerIconoDelServicio } from '@/lib/turnos/columnas-cartelera'
import MuestraCliente from './MuestraCliente'

export default async function MuestraDePantalla({
  searchParams,
}: {
  searchParams: Promise<{ n?: string; nombre?: string; resaltar?: string; columnas?: string; titulos?: string; icono?: string; admision?: string }>
}) {
  if (process.env.NODE_ENV === 'production') notFound()
  const { n, nombre, resaltar, columnas, titulos, icono, admision } = await searchParams
  const cantidad = Math.min(40, Math.max(0, Number.parseInt(n ?? '12', 10) || 0))
  const pedidas = (columnas ?? '').split(',').map((campo) => campo.trim()).filter(esCampoCartelera)
  const propios = (titulos ?? '').split(',').map((titulo) => titulo.trim())
  const elegidas = pedidas.length ? pedidas.map((campo, i) => ({ campo, titulo: propios[i] || CAMPOS[campo].titulo, activa: true })) : [...COLUMNAS_INICIALES]
  return (
    <MuestraCliente
      cantidad={cantidad}
      nombresLargos={nombre === 'largo'}
      resaltar={resaltar === '1'}
      puestosDeAdmision={Math.min(6, Math.max(0, Number.parseInt(admision ?? '0', 10) || 0))}
      columnas={ponerIconoDelServicio(elegidas, icono === '1')}
    />
  )
}
