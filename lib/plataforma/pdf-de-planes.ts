/**
 * El PDF de los planes para entregarle a un cliente (SPEC-67). Sale siempre de
 * los precios guardados en Planes: si cambian allá, cambia aquí. Hoja carta.
 */
import { jsPDF } from 'jspdf'
import type { Cobro, Plan, PlanesYCobro } from '@/lib/contratos/plataforma'
import { cotizar, MESES_DEL_PERIODO, PERIODOS, descuentoDe, pesos, precioDeLaSede } from '@/lib/plataforma/precios'
import { cuantos, NOMBRE_DEL_PERIODO } from '@/lib/plataforma/textos'

/** El logo como data URL y las dos fuentes en base64. */
export interface RecursosDelPdf {
  logo: string
  normal: string
  fuerte: string
}

export const CONTACTO_DE_TURNETIX = { whatsapp: '+57 320 568 5222', correo: 'nubitechsoluciones@gmail.com' }

const ANCHO = 612
const ALTO = 792
const MARGEN = 46
const UTIL = ANCHO - MARGEN * 2
const AZUL = '#2563eb'
const AZUL_OSCURO = '#1e3a8a'
const AZUL_CLARO = '#eff6ff'
const TINTA = '#0f172a'
const SUAVE = '#475569'
const LINEA = '#e2e8f0'

const FECHA = new Intl.DateTimeFormat('es-CO', { month: 'long', year: 'numeric', timeZone: 'America/Bogota' })
const conMayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)

type Alineado = 'left' | 'right' | 'center'

export function crearPdfDePlanes({ plans, settings }: PlanesYCobro, recursos: RecursosDelPdf, ahora = new Date()): jsPDF {
  const planes = plans.filter((p) => p.isActive).sort((a, b) => a.monthlyPrice - b.monthlyPrice)
  const doc = new jsPDF({ unit: 'pt', format: 'letter', compress: true })
  doc.addFileToVFS('Geist-Regular.ttf', recursos.normal)
  doc.addFont('Geist-Regular.ttf', 'Geist', 'normal')
  doc.addFileToVFS('Geist-SemiBold.ttf', recursos.fuerte)
  doc.addFont('Geist-SemiBold.ttf', 'Geist', 'bold')
  doc.setProperties({ title: 'Planes de Turnetix', author: 'Turnetix', subject: 'Planes y precios' })
  let y = 0

  function texto(t: string | string[], x: number, cy: number, { tam = 10, color = TINTA, fuerte = false, alinear = 'left' as Alineado, interlinea = 1.4 } = {}) {
    doc.setFont('Geist', fuerte ? 'bold' : 'normal')
    doc.setFontSize(tam)
    doc.setTextColor(color)
    doc.text(t, x, cy, { align: alinear, lineHeightFactor: interlinea })
  }
  function partir(t: string, ancho: number, tam: number, fuerte = false): string[] {
    doc.setFont('Geist', fuerte ? 'bold' : 'normal')
    doc.setFontSize(tam)
    return doc.splitTextToSize(t, ancho) as string[]
  }
  function parrafo(t: string, x: number, ancho: number, { tam = 10, color = SUAVE } = {}) {
    const lineas = partir(t, ancho, tam)
    texto(lineas, x, y, { tam, color, interlinea: 1.45 })
    y += lineas.length * tam * 1.45
  }
  function chulo(x: number, cy: number, color = AZUL) {
    doc.setDrawColor(color)
    doc.setLineWidth(1.4)
    doc.setLineCap('round')
    doc.lines([[2.4, 2.4], [4.8, -5.2]], x, cy - 2.6)
  }

  function encabezado() {
    doc.addImage(recursos.logo, 'PNG', MARGEN, 38, 133, 30)
    texto(conMayuscula(FECHA.format(ahora)), ANCHO - MARGEN, 57, { tam: 9.5, color: SUAVE, alinear: 'right' })
    y = 108
  }
  function pie(pagina: number, total: number) {
    doc.setDrawColor(LINEA)
    doc.setLineWidth(0.8)
    doc.line(MARGEN, ALTO - 50, ANCHO - MARGEN, ALTO - 50)
    texto(`WhatsApp ${CONTACTO_DE_TURNETIX.whatsapp}   ·   ${CONTACTO_DE_TURNETIX.correo}`, MARGEN, ALTO - 32, { tam: 9, color: SUAVE })
    texto(`${pagina} de ${total}`, ANCHO - MARGEN, ALTO - 32, { tam: 9, color: SUAVE, alinear: 'right' })
  }
  function subtitulo(t: string, detalle?: string) {
    texto(t, MARGEN, y, { tam: 14, fuerte: true })
    y += 16
    if (detalle) {
      parrafo(detalle, MARGEN, UTIL, { tam: 9.5 })
      y += 2
    }
  }

  /** Filas con rotulo a la izquierda y cifras alineadas a la derecha. La ultima columna puede ir en azul. */
  function tabla(columnas: string[], filas: string[][], { anchoDelRotulo = 170, altoDeFila = 23 } = {}) {
    const anchoDeCifra = (UTIL - anchoDelRotulo) / (columnas.length - 1)
    const derecha = (i: number) => MARGEN + anchoDelRotulo + anchoDeCifra * i - 14
    doc.setFillColor(AZUL_CLARO)
    doc.roundedRect(MARGEN, y, UTIL, altoDeFila, 5, 5, 'F')
    columnas.forEach((c, i) => texto(c, i ? derecha(i) : MARGEN + 14, y + altoDeFila / 2 + 3.4, { tam: 9.5, fuerte: true, color: AZUL_OSCURO, alinear: i ? 'right' : 'left' }))
    y += altoDeFila
    filas.forEach((fila, n) => {
      fila.forEach((celda, i) => texto(celda, i ? derecha(i) : MARGEN + 14, y + altoDeFila / 2 + 3.6, { tam: 10, fuerte: i > 0, alinear: i ? 'right' : 'left', color: celda === '—' ? SUAVE : TINTA }))
      y += altoDeFila
      if (n < filas.length - 1) {
        doc.setDrawColor(LINEA)
        doc.setLineWidth(0.7)
        doc.line(MARGEN + 14, y, ANCHO - MARGEN - 14, y)
      }
    })
  }

  // ------------------------------------------------------------ pagina 1
  encabezado()
  texto('Planes y precios', MARGEN, y, { tam: 27, fuerte: true })
  y += 22
  parrafo('Turnetix organiza los turnos de tu institución y llama a cada paciente por su nombre, en el televisor y con voz.', MARGEN, UTIL, { tam: 11.5 })
  y += 12

  const HUECO = 16
  const anchoDeTarjeta = (UTIL - HUECO * (planes.length - 1)) / Math.max(1, planes.length)
  const arriba = y
  // Primero se mide la mas alta: las dos tarjetas quedan iguales.
  const interior = anchoDeTarjeta - 36
  const altoDe = (p: Plan) =>
    110 + partir(p.description, interior, 9.5).length * 13.5 + p.features.reduce((n, f) => n + partir(f, interior - 16, 9.8).length * 13.4 + 5, 0) + 90
  const altoDeTarjeta = Math.max(...planes.map(altoDe), 0)
  planes.forEach((p, i) => {
    const x = MARGEN + i * (anchoDeTarjeta + HUECO)
    const dentro = x + 18
    doc.setFillColor('#ffffff')
    doc.setDrawColor(p.integration ? AZUL : '#cbd5e1')
    doc.setLineWidth(p.integration ? 1.4 : 1)
    doc.roundedRect(x, arriba, anchoDeTarjeta, altoDeTarjeta, 12, 12, 'FD')
    y = arriba + 30
    texto(p.name, dentro, y, { tam: 16, fuerte: true })
    texto(p.integration ? 'Con integración' : 'Sin integración', x + anchoDeTarjeta - 18, y - 0.5, { tam: 9.5, fuerte: true, color: p.integration ? AZUL : SUAVE, alinear: 'right' })
    y += 18
    parrafo(p.description, dentro, interior, { tam: 9.5 })
    y += 24
    const precio = pesos(p.monthlyPrice)
    texto(precio, dentro, y, { tam: 28, fuerte: true, color: AZUL_OSCURO })
    y += 15
    texto('al mes, con un televisor', dentro, y, { tam: 9.5, color: SUAVE })
    y += 24
    for (const f of p.features) {
      const lineas = partir(f, interior - 16, 9.8)
      chulo(dentro, y)
      texto(lineas, dentro + 16, y, { tam: 9.8, interlinea: 1.37 })
      y += lineas.length * 13.4 + 5
    }
    // Lo que se suma, pegado al fondo de la tarjeta para que las dos coincidan.
    y = arriba + altoDeTarjeta - 72
    doc.setDrawColor(LINEA)
    doc.setLineWidth(0.8)
    doc.line(dentro, y - 14, x + anchoDeTarjeta - 18, y - 14)
    const extra = (rotulo: string, valor: string) => {
      texto(rotulo, dentro, y, { tam: 9.5, color: SUAVE })
      texto(valor, x + anchoDeTarjeta - 18, y, { tam: 9.5, fuerte: true, alinear: 'right' })
      y += 16.5
    }
    extra(`Televisor adicional (máx. ${p.maxScreens})`, `${pesos(p.extraScreenPrice)} al mes`)
    extra('Publicidad en los televisores', p.adsPrice ? `${pesos(p.adsPrice)} al mes` : 'Incluida')
    extra('Sede adicional', `${pesos(p.extraSitePrice)} al mes`)
    extra('Puesta en marcha, una vez', pesos(p.setupPrice))
  })

  y = arriba + altoDeTarjeta + 32
  subtitulo('Paga por adelantado y ahorra')
  tabla(
    ['Con un televisor', ...planes.map((p) => p.name), 'Descuento'],
    PERIODOS.map((periodo) => {
      const meses = MESES_DEL_PERIODO[periodo]
      const descuento = descuentoDe(periodo, settings)
      return [
        `${NOMBRE_DEL_PERIODO[periodo]}${meses > 1 ? ` (${meses} meses)` : ''}`,
        ...planes.map((p) => pesos(cotizar(p, { televisores: [1], publicidad: false, periodo }, settings).total)),
        descuento ? `${descuento} %` : '—',
      ]
    }),
  )

  // ------------------------------------------------------------ pagina 2
  doc.addPage()
  encabezado()
  subtitulo('Cuánto vale al mes según los televisores')
  const maximo = Math.max(...planes.map((p) => p.maxScreens), 1)
  tabla(
    ['Televisores', ...planes.map((p) => p.name)],
    Array.from({ length: maximo }, (_, i) => [cuantos(i + 1, 'televisor', 'televisores'), ...planes.map((p) => (i < p.maxScreens ? pesos(precioDeLaSede(p, i + 1, true)) : '—'))]),
  )

  y += 34
  subtitulo('Si tienes varias sedes', 'La primera sede paga el valor del plan. Cada sede adicional paga menos, y el dueño entra a todas con su misma cuenta.')
  tabla(
    ['Cada sede adicional', ...planes.map((p) => p.name)],
    [
      ['Con un televisor', ...planes.map((p) => `${pesos(p.extraSitePrice)} al mes`)],
      ['Cada televisor de más', ...planes.map((p) => `${pesos(p.extraScreenPrice)} al mes`)],
      ['Puesta en marcha, una vez', ...planes.map((p) => pesos(p.siteSetupPrice))],
    ],
  )
  if (planes[0]) {
    y += 12
    const p = planes[0]
    const primera = Math.min(3, p.maxScreens)
    const segunda = Math.min(2, p.maxScreens)
    const alMes = precioDeLaSede(p, primera, true) + precioDeLaSede(p, segunda, false)
    const anual = cotizar(p, { televisores: [primera, segunda], publicidad: false, periodo: 'ANNUAL' }, settings)
    const lineas = partir(
      `Ejemplo: plan ${p.name} con ${cuantos(primera, 'televisor', 'televisores')} en la sede principal (${pesos(precioDeLaSede(p, primera, true))}) y otra sede con ${segunda} (${pesos(precioDeLaSede(p, segunda, false))}): ${pesos(alMes)} al mes. Pagando el año completo son ${pesos(anual.total)}, ${pesos(anual.discount)} menos.`,
      UTIL - 28,
      9.8,
    )
    const alto = lineas.length * 14.2 + 20
    doc.setFillColor('#f8fafc')
    doc.setDrawColor(LINEA)
    doc.setLineWidth(0.8)
    doc.roundedRect(MARGEN, y, UTIL, alto, 8, 8, 'FD')
    texto(lineas, MARGEN + 14, y + 19, { tam: 9.8, interlinea: 1.45 })
    y += alto
  }

  y += 34
  subtitulo('Incluido en todos los planes')
  y += 4
  const INCLUIDO = [
    'Usuarios, médicos, consultorios y ventanillas sin límite: no se cobran.',
    'Soporte técnico por el chat de la plataforma, de lunes a viernes, de 8:00 a. m. a 12:00 m. y de 2:00 p. m. a 6:00 p. m.',
  ]
  for (const linea of INCLUIDO) {
    const lineas = partir(linea, UTIL - 18, 10)
    chulo(MARGEN + 1, y)
    texto(lineas, MARGEN + 18, y, { tam: 10, interlinea: 1.4 })
    y += lineas.length * 14 + 5
  }

  y += 18
  subtitulo('Ten en cuenta')
  y += 4
  for (const linea of condiciones(planes, settings)) {
    const lineas = partir(linea, UTIL - 18, 9.5)
    doc.setFillColor('#94a3b8')
    doc.circle(MARGEN + 5, y - 3, 1.5, 'F')
    texto(lineas, MARGEN + 18, y, { tam: 9.5, color: SUAVE, interlinea: 1.4 })
    y += lineas.length * 13.3 + 4
  }

  const total = doc.getNumberOfPages()
  for (let n = 1; n <= total; n++) {
    doc.setPage(n)
    pie(n, total)
  }
  return doc
}

function condiciones(planes: Plan[], cobro: Cobro): string[] {
  const conIntegracion = planes.find((p) => p.integration)
  return [
    'Precios en pesos colombianos. Pueden variar según la institución y el municipio.',
    ...(cobro.annualDiscount ? ['El descuento se aplica a toda la mensualidad, con sus televisores y sedes. La puesta en marcha no tiene descuento.'] : []),
    'Una sede adicional es de la misma institución, con el mismo NIT.',
    ...(conIntegracion ? [`La puesta en marcha del plan ${conIntegracion.name} es para Salud Plus. La conexión con otro sistema se cotiza.`] : []),
    '«Televisor» es cada pantalla conectada a Turnetix. El aparato lo pone la institución; el alquiler de equipos se cotiza.',
    'Las visitas fuera de la ciudad se cotizan aparte.',
  ]
}

async function traer(ruta: string): Promise<string> {
  const respuesta = await fetch(ruta)
  if (!respuesta.ok) throw new Error('No se pudo armar el PDF. Revisa la conexión.')
  const blob = await respuesta.blob()
  return new Promise((listo, fallo) => {
    const lector = new FileReader()
    lector.onload = () => listo(String(lector.result))
    lector.onerror = () => fallo(new Error('No se pudo armar el PDF.'))
    lector.readAsDataURL(blob)
  })
}
const soloBase64 = (dataUrl: string) => dataUrl.slice(dataUrl.indexOf(',') + 1)

/** Solo en el navegador: arma el PDF y lo descarga. */
export async function descargarPdfDePlanes(datos: PlanesYCobro) {
  const [logo, normal, fuerte] = await Promise.all([traer('/img/turnetix-logo.png'), traer('/fuentes/Geist-Regular.ttf'), traer('/fuentes/Geist-SemiBold.ttf')])
  crearPdfDePlanes(datos, { logo, normal: soloBase64(normal), fuerte: soloBase64(fuerte) }).save('planes-turnetix.pdf')
}
