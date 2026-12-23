'use client'

/**
 * Carga de la agenda del dia desde el reporte del hospital.
 *
 * Vive dentro de la pantalla de citas, que la comparten el administrador
 * (`/admin/citas`) y el operador (`/operador/agenda`). Los dos pueden cargarla:
 * es lo primero que se hace al abrir el hospital, y si dependiera solo del
 * administrador, el dia que no llegue temprano no habria agenda.
 *
 * POR QUE EL RESUMEN ES TAN CORTO. Antes enseñaba cuatro cifras (nuevas,
 * actualizadas, sin cambios, filas leidas) y avisos de catalogo dado de alta,
 * jornadas corregidas y citas que no venian en el archivo. El operador no sabia
 * que hacer con nada de eso y se quedaba dudando de si la carga salio bien. El
 * hospital pidio solo dos cosas: un mensaje claro cuando todo entro, y los
 * errores reales cuando no. El servidor sigue haciendo y registrando lo demas;
 * aqui ya no se muestra. Las frases (titulo, mensaje, avisos) las arma el
 * Backend y `lib/citas/carga-del-backend` solo las lee (SPEC-15).
 *
 * Lo que no se negocia es que los rechazos se vean: una carga que "sale bien"
 * pero deja 40 pacientes fuera es peor que una que falla. Cada fila rechazada
 * sale en rojo con el nombre del paciente cuando se pudo leer, para agendarlo a
 * mano sin abrir el archivo.
 *
 * POR QUE PREGUNTA SI EL ARCHIVO ES DE UN DIA QUE YA PASO. Se puede cargar,
 * pero el error tipico es subir el archivo viejo creyendo que es el de hoy. El
 * servidor se detiene antes de guardar nada y esta pantalla pregunta; si el
 * operador dice que si, se reenvia el mismo archivo con la confirmacion.
 *
 * UN ARCHIVO DE OTRO SISTEMA (SPEC-58). El servidor reconoce Salud Plus y
 * Kubapp. Con cualquier otro tampoco guarda nada: al administrador le devuelve
 * las columnas y `FormatoDeLaCarga` le pregunta que es cada una; a los demas,
 * solo el mensaje, que se queda a la vista en la ventana de carga.
 *
 * POR QUE SE ABRE UNA VENTANA ANTES DE ELEGIR EL ARCHIVO. El boton llevaba
 * directo al explorador de archivos, y ahi el funcionario ya no tiene delante
 * ninguna instruccion: elige el primer reporte que ve, sube el que no es y se
 * entera cuando la carga falla o —peor— cuando entra a medias. La ventana dice
 * ANTES que archivo sirve y que tiene que traer dentro.
 */

import { useRef, useState, type ComponentProps } from 'react'
import Link from 'next/link'
import {
  ArrowSquareOut,
  CaretLeft,
  CaretRight,
  UploadSimple,
  Warning,
  CheckCircle,
  FileCode,
  Info,
  Prohibit,
  XCircle,
} from '@phosphor-icons/react/dist/ssr'
import { Button } from '@/components/ui/Button'
import Modal from '@/components/ui/Modal'
import { PasosDeVentana } from '@/components/ui/PasosDeVentana'
import ConfirmModal from '@/components/ui/ConfirmModal'
import { ErrorApi, hoyEnColombia, mensajeDeError, pedir } from '@/lib/api/cliente'
import { toast } from '@/components/ui/toast'
import { diasEscritos } from '@/lib/citas/resultado-de-carga'
import {
  MAXIMO_BYTES_REPORTE,
  MENSAJE_ARCHIVO_GRANDE,
  cuerpoDeCarga,
  desenlaceDeCarga,
  lineaDeRechazo,
  preguntaDeDiaPasado,
  type DesenlaceDeCarga,
  type RechazoDeFila,
  type TonoDeCarga,
} from '@/lib/citas/carga-del-backend'
import { formatoDesconocido, type FormatoDesconocido } from '@/lib/citas/formato-de-carga'
import { RUTA_CARGA_DE_AGENDA, type FormatoDelArchivo } from '@/lib/contratos/carga-de-agenda'
import FormatoDeLaCarga from './FormatoDeLaCarga'

/** Lo que muestra la ventana final: lo que dijo el Backend y el archivo. */
interface Desenlace {
  archivo: string
  resultado: DesenlaceDeCarga
}

/** Archivo detenido por ser de un dia que ya paso, esperando el "si". */
interface DiaPasadoPendiente {
  archivo: File
  mensaje: string
  fechas: string[]
  /** El formato recien configurado: se reenvia junto con la confirmacion. */
  formato?: FormatoDelArchivo
}

/** Archivo que el servidor no reconoce, esperando que digan que es cada columna. */
interface FormatoPendiente {
  archivo: File
  desconocido: FormatoDesconocido
}

/** Cuantos rechazos se listan antes de resumir el resto. */
const ERRORES_VISIBLES = 20

/**
 * Extensiones que el explorador ofrece y que la ventana acepta.
 *
 *   - `.xml`, el del servidor de informes de Salud Plus.
 *   - `.xls`, porque ESE MISMO XML se descarga a veces con ese nombre —el
 *     informe lo bautiza asi, no es un Excel— y rechazarlo por el nombre
 *     dejaria fuera el archivo que el hospital de verdad usa.
 *   - `.xlsx`, el Excel de Kubapp o de cualquier otro sistema.
 *
 * Lo que hay DENTRO lo comprueba el servidor mirando los bytes, no la
 * extension: esta lista solo evita gastarle al funcionario una subida entera
 * con un archivo que a simple vista no es el reporte.
 */
const EXTENSIONES = ['.xml', '.xls', '.xlsx']

/**
 * Cuanto se espera la carga del reporte: leerlo y escribir la agenda tarda mas
 * que una consulta normal. Por debajo de los 180 s que le da nginx a esa ruta.
 */
const MS_LIMITE_IMPORTACION = 170_000

/** Que se rechaza aqui mismo, sin gastarle al funcionario una subida entera. */
function extensionNoValida(nombre: string) {
  return !EXTENSIONES.some((extension) => nombre.toLowerCase().endsWith(extension))
}

/** Los datos que cada cita tiene que traer para poder entrar. */
const DATOS_OBLIGATORIOS = ['Fecha y hora de la cita', 'Nombre del paciente', 'Nombre del médico']

/** Como se ve el boton de entrada; quien lo coloca decide si es la accion principal. */
type AspectoDelBoton = Pick<ComponentProps<typeof Button>, 'variant' | 'className'>

const PASOS_DE_CARGA = ['Formato', 'Archivo', 'Resultado'] as const

export default function CargarReporteCitas({
  alTerminar,
  veProfesionales = false,
  boton = {},
}: {
  alTerminar: () => void
  /** Ve Profesionales: el resultado le da la ficha de cada medico sin consultorio. */
  veProfesionales?: boolean
  boton?: AspectoDelBoton
}) {
  const entrada = useRef<HTMLInputElement>(null)
  const [subiendo, setSubiendo] = useState(false)
  const [desenlace, setDesenlace] = useState<Desenlace | null>(null)
  const cerrarDesenlace = () => setDesenlace(null)
  const [diaPasado, setDiaPasado] = useState<DiaPasadoPendiente | null>(null)
  const [formatoNuevo, setFormatoNuevo] = useState<FormatoPendiente | null>(null)
  const [errorDelFormato, setErrorDelFormato] = useState<string | null>(null)
  /** El mensaje de "formato nuevo" para quien no puede configurarlo. */
  const [avisoDeFormato, setAvisoDeFormato] = useState<string | null>(null)

  /** La ventana de instrucciones, que es por donde se entra a la carga. */
  const [abierto, setAbierto] = useState(false)
  const [arrastrando, setArrastrando] = useState(false)
  /** Paso de la ventana de carga: 1 el formato, 2 el archivo. */
  const [paso, setPaso] = useState<1 | 2>(1)

  function elegir(archivo: File | undefined) {
    if (!archivo) return
    if (extensionNoValida(archivo.name)) {
      toast.error(
        'Ese archivo no sirve',
        `"${archivo.name}" no es un archivo de citas. Descárgalo otra vez en XML o en Excel (${EXTENSIONES.join(', ')}).`,
      )
      return
    }
    // El Backend no acepta mas de 10 MB, y el proxy corta lo que pase de ahi:
    // se avisa antes de gastarle la subida.
    if (archivo.size > MAXIMO_BYTES_REPORTE) {
      toast.error('No se pudo cargar la agenda', MENSAJE_ARCHIVO_GRANDE)
      return
    }
    subir(archivo)
  }

  async function subir(archivo: File, { confirmarDiaPasado = false, formato }: { confirmarDiaPasado?: boolean; formato?: FormatoDelArchivo } = {}) {
    setSubiendo(true)
    setAvisoDeFormato(null)
    setErrorDelFormato(null)
    try {
      const cuerpo = cuerpoDeCarga(archivo, archivo.name, confirmarDiaPasado, formato)

      // El cliente comun, no `fetch` directo: asi un corte de red dice "sin
      // conexion" y no "Failed to fetch", un 413 de nginx explica que el
      // archivo es grande, y una sesion caida lleva al login. Con limite largo:
      // leer y cargar el reporte tarda (nginx le da hasta 180 s).
      const datos = await pedir<unknown>(RUTA_CARGA_DE_AGENDA, {
        method: 'POST',
        body: cuerpo,
        msLimite: MS_LIMITE_IMPORTACION,
      })

      const resultado = desenlaceDeCarga(datos)
      if (resultado) {
        setDesenlace({ archivo: archivo.name, resultado })
      } else {
        // Respuesta sin la forma del contrato: la carga si entro, pero no hay
        // que leer. Se dice eso y no se inventa un resumen.
        toast.success('Agenda cargada', 'El servidor no envio el resumen de la carga. Revisa la agenda.')
      }
      // La ventana de instrucciones ya cumplio: se cierra para dejar sitio al
      // resumen, que es lo que de verdad hay que leer.
      setAbierto(false)
      setFormatoNuevo(null)
      alTerminar()
    } catch (error) {
      avisarFallo(archivo, error, formato)
    } finally {
      setSubiendo(false)
      // Se limpia para que se pueda volver a elegir EL MISMO archivo: si no, el
      // navegador no dispara el evento la segunda vez y parece que el boton
      // dejo de funcionar.
      if (entrada.current) entrada.current.value = ''
    }
  }

  /** Los dos 409 del servidor no son fallos: son preguntas. Lo demas, un aviso. */
  function avisarFallo(archivo: File, error: unknown, formato?: FormatoDelArchivo) {
    const cuerpo = error instanceof ErrorApi && error.status === 409 ? error.cuerpo : null
    const pregunta = preguntaDeDiaPasado(cuerpo)
    if (pregunta) {
      // Se cierra la de instrucciones para no apilar dos ventanas. La del
      // formato si se queda debajo: con "Cancelar" se vuelve a lo configurado.
      setAbierto(false)
      setDiaPasado({ archivo, mensaje: pregunta.mensaje, fechas: pregunta.fechas, formato })
      return
    }
    // Con la ventana del formato abierta, el motivo sale en ella.
    if (formato) {
      setErrorDelFormato(mensajeDeError(error) ?? 'No se pudo cargar la agenda.')
      return
    }
    const desconocido = formatoDesconocido(cuerpo)
    if (!desconocido) {
      toast.error('No se pudo cargar la agenda', mensajeDeError(error))
    } else if (desconocido.columnas.length > 0) {
      setAbierto(false)
      setFormatoNuevo({ archivo, desconocido })
    } else {
      setAvisoDeFormato(desconocido.mensaje)
    }
  }

  function confirmarDiaPasado() {
    if (!diaPasado) return
    setDiaPasado(null)
    subir(diaPasado.archivo, { confirmarDiaPasado: true, formato: diaPasado.formato })
  }

  return (
    <>
      <input
        ref={entrada}
        type="file"
        accept=".xml,.xls,.xlsx,text/xml,application/xml,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        className="hidden"
        onChange={(evento) => elegir(evento.target.files?.[0])}
      />

      <Button
        loading={subiendo}
        onClick={() => {
          setPaso(1)
          setAvisoDeFormato(null)
          setAbierto(true)
        }}
        variant={boton.variant}
        className={boton.className}
      >
        <UploadSimple size={17} weight="bold" />
        {subiendo ? 'Cargando agenda...' : 'Cargar agenda'}
      </Button>

      {/* --- Que archivo se puede subir, ANTES de abrir el explorador --- */}
      <Modal
        open={abierto}
        onClose={() => {
          // Mientras sube no se cierra: cerrar aqui dejaria la carga en marcha
          // sin nada en pantalla que lo diga, y el funcionario volveria a
          // pulsar el boton creyendo que no paso nada.
          if (!subiendo) setAbierto(false)
        }}
        size="lg"
        title="Cargar agenda"
        description="El archivo de citas que descarga el sistema de tu institución."
        headerIcon={
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-slate-200 text-slate-500">
            <UploadSimple size={18} />
          </span>
        }
        footer={
          // Spec §6: secundaria a la izquierda, principal a la derecha.
          <div className="flex w-full items-center justify-between gap-2">
            {paso === 1 ? (
              <>
                <Button variant="secondary" onClick={() => setAbierto(false)}>
                  Cancelar
                </Button>
                <Button onClick={() => setPaso(2)}>
                  Siguiente
                  <CaretRight size={16} weight="bold" aria-hidden="true" />
                </Button>
              </>
            ) : (
              <Button variant="secondary" onClick={() => setPaso(1)} disabled={subiendo}>
                <CaretLeft size={16} weight="bold" aria-hidden="true" />
                Atrás
              </Button>
            )}
          </div>
        }
      >
        <div className="space-y-4">
          <PasosDeVentana pasos={PASOS_DE_CARGA} actual={paso} className="mb-1" />
          {paso === 1 ? (
          <>
          {/*
            La regla del formato va primera y sola. Es la causa de casi todas
            las cargas fallidas y no puede quedar como una linea mas dentro de
            un parrafo que nadie lee con el explorador de archivos abierto.
          */}
          <div className="rounded-lg border border-brand-200 bg-brand-50/60 p-4">
            <p className="flex items-center gap-2 text-sm font-semibold text-brand-900">
              <FileCode size={18} weight="fill" />
              Sirve en XML o en Excel
            </p>
            <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm leading-6 text-brand-900/80">
              <li>
                <strong className="font-semibold">Salud Plus:</strong> el Reporte de citas asignadas, en XML. Si se
                descarga como .xls, sirve igual.
              </li>
              <li>
                <strong className="font-semibold">Kubapp:</strong> el Excel (.xlsx) de citas.
              </li>
              <li>
                <strong className="font-semibold">Otro sistema:</strong> su Excel (.xlsx). La primera vez, el
                administrador dice qué es cada columna.
              </li>
            </ul>
            <p className="mt-2 flex items-start gap-2 text-sm font-medium leading-6 text-brand-900/80">
              <Prohibit size={17} weight="bold" className="mt-0.5 shrink-0" />
              No sirven PDF ni CSV.
            </p>
          </div>

          <div className="rounded-lg border border-slate-200 p-4">
            <p className="text-sm font-semibold text-slate-900">Cada cita del archivo debe traer</p>
            <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
              {DATOS_OBLIGATORIOS.map((dato) => (
                <li key={dato} className="flex items-start gap-2 text-sm leading-6 text-slate-600">
                  <CheckCircle size={16} weight="fill" className="mt-1 shrink-0 text-emerald-600" />
                  {dato}
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs leading-5 text-slate-500">
              El reporte de Salud Plus trae además el documento, el consultorio y el procedimiento. La edad, el
              sexo, el teléfono, la EPS y las observaciones no entran al sistema. Subir dos veces el mismo
              archivo no duplica pacientes, y las citas de quien ya registró su llegada se dejan como están.
            </p>
          </div>

          </>
          ) : (
          <>
          {avisoDeFormato ? (
            <p role="alert" className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm font-medium text-amber-900">
              <Warning size={18} weight="fill" className="mt-px shrink-0 text-amber-600" />
              {avisoDeFormato}
            </p>
          ) : null}
          {/*
            Zona de soltar ademas del boton: el reporte se acaba de descargar y
            suele estar a la vista en la barra del navegador, asi que arrastrarlo
            ahorra recorrer el explorador de archivos.
          */}
          <div
            onDragOver={(evento) => {
              evento.preventDefault()
              if (!subiendo) setArrastrando(true)
            }}
            onDragLeave={() => setArrastrando(false)}
            onDrop={(evento) => {
              evento.preventDefault()
              setArrastrando(false)
              if (!subiendo) elegir(evento.dataTransfer.files?.[0])
            }}
            className={`flex flex-col items-center gap-3 rounded-lg border-2 border-dashed px-5 py-10 text-center transition-colors ${
              arrastrando ? 'border-brand-400 bg-brand-50' : 'border-slate-200 bg-slate-50'
            }`}
          >
            <span className="grid h-11 w-11 place-items-center rounded-lg border border-slate-200 bg-white text-slate-500">
              <FileCode size={22} />
            </span>
            <div>
              <p className="text-sm font-semibold text-slate-900">Arrastra aquí el archivo</p>
              <p className="mt-0.5 text-xs text-slate-500">
                o elígelo desde el equipo · máximo 10 MB
              </p>
            </div>
            <Button loading={subiendo} onClick={() => entrada.current?.click()}>
              <UploadSimple size={17} weight="bold" />
              {subiendo ? 'Cargando agenda...' : 'Elegir archivo'}
            </Button>
          </div>
          </>
          )}
        </div>
      </Modal>

      {formatoNuevo ? (
        <FormatoDeLaCarga
          archivo={formatoNuevo.archivo}
          desconocido={formatoNuevo.desconocido}
          msLimite={MS_LIMITE_IMPORTACION}
          cargando={subiendo}
          error={errorDelFormato}
          alCargar={(formato) => void subir(formatoNuevo.archivo, { formato })}
          alCerrar={() => setFormatoNuevo(null)}
        />
      ) : null}

      <ConfirmModal
        open={diaPasado !== null}
        onClose={() => setDiaPasado(null)}
        onConfirm={confirmarDiaPasado}
        title="¿Cargar un día que ya pasó?"
        message={
          diaPasado
            ? diaPasado.fechas.length > 0
              ? `${diaPasado.mensaje} (${diasEscritos(diaPasado.fechas, hoyEnColombia())})`
              : diaPasado.mensaje
            : undefined
        }
        confirmLabel="Cargar agenda"
      />

      <Modal
        open={desenlace !== null}
        onClose={cerrarDesenlace}
        size="lg"
        title={desenlace?.resultado.titulo ?? ''}
        description={desenlace?.archivo}
        headerIcon={desenlace ? <IconoDeTono tono={desenlace.resultado.tono} /> : null}
        footer={<Button onClick={cerrarDesenlace}>Cerrar</Button>}
      >
        {desenlace ? (
          <>
            <PasosDeVentana pasos={PASOS_DE_CARGA} actual={4} className="mb-5" />
            <Resultado desenlace={desenlace} veProfesionales={veProfesionales} />
          </>
        ) : null}
      </Modal>
    </>
  )
}

/** El icono de la cabecera dice el desenlace antes de leer nada. */
function IconoDeTono({ tono, tamano = 22 }: { tono: TonoDeCarga; tamano?: number }) {
  if (tono === 'exito') return <CheckCircle size={tamano} weight="fill" className="text-emerald-600" />
  if (tono === 'con-problemas') return <Warning size={tamano} weight="fill" className="text-amber-600" />
  return <XCircle size={tamano} weight="fill" className="text-red-600" />
}

function Resultado({ desenlace, veProfesionales }: { desenlace: Desenlace; veProfesionales: boolean }) {
  const { resultado } = desenlace
  return (
    <div className="space-y-4 text-sm">
      {resultado.mensaje ? <MensajeConTono tono={resultado.tono} mensaje={resultado.mensaje} /> : null}
      {resultado.avisoOculto ? (
        <p className="flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-slate-700">
          <Info size={17} weight="bold" className="mt-0.5 shrink-0 text-slate-500" />
          {resultado.avisoOculto}
        </p>
      ) : null}
      {resultado.avisos.length > 0 ? (
        <ul className="space-y-1 rounded-lg border border-slate-200 bg-slate-50 p-3 text-slate-700">
          {resultado.avisos.map((aviso) => (
            <li key={aviso} className="flex items-start gap-2">
              <Info size={17} weight="bold" className="mt-0.5 shrink-0 text-slate-500" />
              {aviso}
            </li>
          ))}
        </ul>
      ) : null}
      {veProfesionales && resultado.porConfigurar.length > 0 ? <MedicosSinConsultorio medicos={resultado.porConfigurar} /> : null}
      {resultado.rechazos.length > 0 ? <Rechazos rechazos={resultado.rechazos} /> : null}
    </div>
  )
}

/** Sin consultorio no pueden llamar a nadie. En otra pestaña: suelen ser varios y este resultado no se vuelve a ver. */
function MedicosSinConsultorio({ medicos }: { medicos: readonly { id: string; nombre: string }[] }) {
  return (
    <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
      <p className="font-semibold text-amber-900">Asígnales consultorio para que puedan llamar</p>
      <ul className="mt-2 flex flex-wrap gap-2">
        {medicos.map((medico) => (
          <li key={medico.id}>
            <Link
              href={`/admin/profesionales?ficha=${encodeURIComponent(medico.id)}`}
              target="_blank"
              rel="noopener"
              className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-amber-300 bg-white px-3 py-1.5 font-medium text-slate-900 transition-colors hover:bg-amber-100"
            >
              {medico.nombre}
              <ArrowSquareOut size={15} weight="bold" className="shrink-0 text-slate-500" aria-hidden="true" />
              <span className="sr-only">(abre su ficha en otra pestaña)</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** El mensaje del Backend con el color de su tono. */
const ESTILO_DE_TONO: Record<TonoDeCarga, string> = {
  exito: 'border-emerald-200 bg-emerald-50 text-emerald-900',
  'con-problemas': 'border-amber-200 bg-amber-50 text-amber-900',
  nada: 'border-red-200 bg-red-50 text-red-900',
}

function MensajeConTono({ tono, mensaje }: { tono: TonoDeCarga; mensaje: string }) {
  return (
    <p className={`flex items-start gap-2 rounded-lg border p-3 font-medium ${ESTILO_DE_TONO[tono]}`}>
      <span className="mt-0.5 shrink-0">
        <IconoDeTono tono={tono} tamano={18} />
      </span>
      {mensaje}
    </p>
  )
}

function Rechazos({ rechazos }: { rechazos: readonly RechazoDeFila[] }) {
  return (
    <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-red-800">
      <p className="flex items-start gap-2 font-semibold">
        <Warning size={17} weight="fill" className="mt-0.5 shrink-0" />
        Estos pacientes NO quedaron en la agenda. Corrige el archivo y vuelve a subirlo, o agendalos a mano.
      </p>
      <ul className="mt-2 space-y-1">
        {rechazos.slice(0, ERRORES_VISIBLES).map((rechazo, n) => (
          <li key={`${rechazo.fila ?? n}-${rechazo.motivo}`} className="text-red-900">
            {lineaDeRechazo(rechazo)}
          </li>
        ))}
      </ul>
      {rechazos.length > ERRORES_VISIBLES ? (
        <p className="mt-2 font-semibold text-red-700">y {rechazos.length - ERRORES_VISIBLES} más.</p>
      ) : null}
    </div>
  )
}
