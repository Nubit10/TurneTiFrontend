/**
 * Generacion del PDF de reportes de turnos (seccion "Reportes" del menu
 * administrador). Se genera en el navegador con jsPDF: no hay servidor de
 * reportes, asi que el logo institucional se carga como imagen estatica y se
 * incrusta como data URL.
 */
import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import { NOMBRE_INSTITUCION } from '@/components/brand/Marca'
import type { EstadoTurno } from '@/lib/turnos/types'
import type { FilaReporte } from './filas'
import type { ResumenDeProfesional } from './por-profesional'

/** El logo subido en Ajustes (ver `app/api/marca/logo`), y el de siempre si ese no llega. */
const RUTAS_LOGO = ['/api/marca/logo?para=pdf', '/img/logo-hospital.png']

const etiquetaEstado: Record<EstadoTurno, string> = {
  EN_ESPERA: 'En espera',
  LLAMADO: 'Llamado',
  EN_ATENCION: 'En atencion',
  ATENDIDO: 'Atendido',
  AUSENTE: 'Ausente',
  CANCELADO: 'Cancelado',
}

function horaCorta(iso?: string | null) {
  if (!iso) return '—'
  return new Intl.DateTimeFormat('es-CO', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'America/Bogota',
  }).format(new Date(iso))
}

function fechaLarga(fecha: string) {
  return new Intl.DateTimeFormat('es-CO', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    timeZone: 'America/Bogota',
  }).format(new Date(`${fecha}T12:00:00`))
}

let logoCache: string | null = null

/**
 * El logo como data URL, o null si no se pudo traer una imagen PNG.
 *
 * Un fallo (404 que devuelve HTML, archivo que no es PNG) NO se guarda: antes
 * quedaba en cache y `addImage` lanzaba en cada intento, sin ningun PDF en toda
 * la sesion.
 */
async function cargarLogo(): Promise<string | null> {
  if (logoCache) return logoCache
  for (const ruta of RUTAS_LOGO) {
    try {
      const respuesta = await fetch(ruta)
      if (!respuesta.ok) continue
      const blob = await respuesta.blob()
      if (blob.type !== 'image/png') continue
      logoCache = await leerComoDataUrl(blob)
      return logoCache
    } catch {
      // Sin red o sin Cloudinary: se prueba con el siguiente.
    }
  }
  return null
}

function leerComoDataUrl(blob: Blob): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    const lector = new FileReader()
    lector.onload = () => (typeof lector.result === 'string' ? resolve(lector.result) : reject(new Error('Logo ilegible')))
    lector.onerror = reject
    lector.readAsDataURL(blob)
  })
}

/** Un logo danado deja el PDF sin logo, nunca sin PDF: se olvida para reintentar. */
function ponerLogo(doc: jsPDF, logo: string, margen: number) {
  try {
    doc.addImage(logo, 'PNG', margen, 24, 44, 44)
  } catch {
    logoCache = null
  }
}

export type { FilaReporte }

function fechaCorta(fecha: string) {
  return new Intl.DateTimeFormat('es-CO', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(`${fecha}T12:00:00Z`),
  )
}

/**
 * "Servicio: Odontologia · Profesional: Ana Ruiz", o '' sin esos filtros. El
 * PDF circula solo: si no dice a quien se filtro, se lee como el reporte de
 * todo el hospital.
 */
function filtrosEnPalabras(filtrado: FiltradoDelReporte): string {
  return [
    filtrado.servicio ? `Servicio: ${filtrado.servicio}` : '',
    filtrado.profesional ? `Profesional: ${filtrado.profesional}` : '',
  ]
    .filter(Boolean)
    .join(' · ')
}

/** "ana-ruiz": sin tildes ni espacios, para que el nombre de archivo sirva en cualquier equipo. */
function paraNombreDeArchivo(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

function nombreDelArchivo(fechaDesde: string, fechaHasta: string, filtrado: FiltradoDelReporte): string {
  const rango = fechaDesde === fechaHasta ? fechaDesde : `${fechaDesde}_a_${fechaHasta}`
  const quien = [filtrado.servicio, filtrado.profesional].filter(Boolean).map((t) => paraNombreDeArchivo(t ?? ''))
  return ['reporte-turnos', ...quien, rango].filter(Boolean).join('-') + '.pdf'
}

const esperaEnPalabras = (min: number | null) => (min === null ? '—' : `${min} min`)

/**
 * La tabla "Resumen por profesional", y devuelve donde termino para que el
 * detalle empiece debajo (autoTable no lo devuelve: se toma del ultimo
 * dibujado de pagina).
 */
function dibujarResumenPorProfesional(doc: jsPDF, resumen: ResumenDeProfesional[], inicio: { y: number; margen: number }): number {
  escribirTituloDeTabla(doc, 'Resumen por profesional', inicio)
  let finalY = inicio.y
  autoTable(doc, {
    startY: inicio.y + 8,
    margin: { left: inicio.margen, right: inicio.margen },
    head: [['Profesional', 'Servicio', 'Turnos', 'Atendidos', '% atendidos', 'Ausentes', 'Cancelados', 'Sin cerrar', 'Espera promedio']],
    body: resumen.map((fila) => [
      fila.nombre,
      fila.servicio,
      fila.total,
      fila.atendidos,
      `${fila.porcentajeAtendidos} %`,
      fila.ausentes,
      fila.cancelados,
      fila.pendientes,
      esperaEnPalabras(fila.esperaPromedioMin),
    ]),
    styles: { fontSize: 8, cellPadding: 4 },
    columnStyles: { 0: { fontStyle: 'bold' } },
    headStyles: { fillColor: [15, 23, 42], textColor: 255 },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    didDrawPage: (hoja) => {
      finalY = hoja.cursor?.y ?? finalY
    },
  })
  return finalY
}

function escribirTituloDeTabla(doc: jsPDF, titulo: string, donde: { y: number; margen: number }) {
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(11)
  doc.setTextColor(15, 23, 42)
  doc.text(titulo, donde.margen, donde.y)
}

/**
 * Donde empieza el detalle. Con el resumen por profesional delante, el detalle
 * lleva su propio titulo: si no, las dos tablas se leen como una sola.
 */
function dibujarAntesDelDetalle(doc: jsPDF, resumen: ResumenDeProfesional[], inicio: { y: number; margen: number }): number {
  if (resumen.length === 0) return inicio.y
  let y = dibujarResumenPorProfesional(doc, resumen, { ...inicio, y: inicio.y + 4 }) + 24
  // Un titulo al pie de la hoja, con su tabla en la siguiente, queda huerfano.
  if (y > doc.internal.pageSize.getHeight() - 80) {
    doc.addPage()
    y = inicio.margen
  }
  escribirTituloDeTabla(doc, 'Detalle de turnos', { ...inicio, y })
  return y + 8
}

/** Lo que se filtro, ya en nombres: el PDF no conoce los catalogos. */
export interface FiltradoDelReporte {
  servicio?: string
  profesional?: string
}

export async function generarReportePdf(params: {
  filas: FilaReporte[]
  fechaDesde: string
  fechaHasta: string
  filtrado?: FiltradoDelReporte
  /** La tabla "Resumen por profesional", antes del detalle. Vacia = no se pone. */
  resumenPorProfesional?: ResumenDeProfesional[]
  /**
   * Si el servidor recorto el resultado (ver `MAXIMO_FILAS_HISTORICO`). Un
   * reporte que dice un rango y le faltan turnos tiene que decirlo en el
   * propio papel: el PDF circula sin la pantalla que lo advertia.
   */
  parcial?: boolean
  /** Si se maneja el codigo de turno: sin el, el PDF no lleva la columna "Turno". */
  conCodigo?: boolean
}) {
  const { filas, fechaDesde, fechaHasta, parcial = false, conCodigo = false, filtrado = {}, resumenPorProfesional = [] } = params
  const logo = await cargarLogo()

  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' })
  const margen = 40

  if (logo) ponerLogo(doc, logo, margen)

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(14)
  doc.setTextColor(15, 23, 42)
  doc.text(NOMBRE_INSTITUCION, margen + 54, 42)

  doc.setFontSize(11)
  doc.setFont('helvetica', 'normal')
  doc.setTextColor(71, 85, 105)
  doc.text(parcial ? 'Reporte de turnos — PARCIAL: faltan turnos del rango' : 'Reporte de turnos', margen + 54, 58)

  const rango =
    fechaDesde === fechaHasta
      ? `Fecha: ${fechaLarga(fechaDesde)}`
      : `Del ${fechaLarga(fechaDesde)} al ${fechaLarga(fechaHasta)}`
  doc.text(rango, margen + 54, 72)
  const filtrosDelPdf = filtrosEnPalabras(filtrado)
  if (filtrosDelPdf) doc.text(filtrosDelPdf, margen + 54, 86)

  const generadoEl = new Intl.DateTimeFormat('es-CO', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'America/Bogota',
  }).format(new Date())
  doc.setFontSize(9)
  doc.setTextColor(148, 163, 184)
  doc.text(`Generado el ${generadoEl}`, doc.internal.pageSize.getWidth() - margen, 30, { align: 'right' })
  doc.text(`Total de turnos: ${filas.length}`, doc.internal.pageSize.getWidth() - margen, 44, { align: 'right' })

  const inicioDelDetalle = dibujarAntesDelDetalle(doc, resumenPorProfesional, { y: filtrosDelPdf ? 112 : 96, margen })

  autoTable(doc, {
    startY: inicioDelDetalle,
    margin: { left: margen, right: margen },
    // El PACIENTE primero: es lo que se busca en el reporte. El turno al final,
    // como referencia.
    head: [['Fecha', 'Paciente', 'Documento', 'Medico', 'Servicio', 'Consultorio', 'Procedimiento', 'Cita', 'Llegada', 'Llamado', 'Rellamados', 'Atencion', 'Estado', ...(conCodigo ? ['Turno'] : [])]],
    body: filas.map((fila) => [
      fechaCorta(fila.fecha),
      fila.paciente,
      fila.documento,
      fila.medico,
      fila.servicio,
      fila.consultorio,
      fila.procedimiento,
      horaCorta(fila.turno.horaCita),
      horaCorta(fila.turno.fechaGeneracion),
      horaCorta(fila.turno.horaPrimerLlamado ?? fila.turno.horaLlamado),
      fila.rellamados,
      horaCorta(fila.turno.horaAtencion),
      etiquetaEstado[fila.turno.estado],
      ...(conCodigo ? [fila.turno.codigo] : []),
    ]),
    styles: { fontSize: 7.5, cellPadding: 4, overflow: 'linebreak' },
    columnStyles: { 1: { cellWidth: 110, fontStyle: 'bold' }, 3: { cellWidth: 95 }, 6: { cellWidth: 90 } },
    headStyles: { fillColor: [15, 23, 42], textColor: 255 },
    alternateRowStyles: { fillColor: [248, 250, 252] },
  })

  doc.save(nombreDelArchivo(fechaDesde, fechaHasta, filtrado))
}
