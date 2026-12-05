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
 * aqui ya no se muestra (la frase se arma en `lib/citas/resultado-de-carga`).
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
 * POR QUE SE ABRE UNA VENTANA ANTES DE ELEGIR EL ARCHIVO. El boton llevaba
 * directo al explorador de archivos, y ahi el funcionario ya no tiene delante
 * ninguna instruccion: elige el primer reporte que ve, sube el que no es y se
 * entera cuando la carga falla o —peor— cuando entra a medias. La ventana dice
 * ANTES que archivo sirve y que tiene que traer dentro.
 */

import { useRef, useState, type ComponentProps } from 'react'
import {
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
import { NumerosQueFaltan } from '@/components/admin/NumerosQueFaltan'
import { consultoriosSinNumero } from '@/lib/turnos/nombre-consultorio'
import type { Modulo, Servicio } from '@/lib/turnos/types'
import { peticionDeConfirmacion } from '@/lib/citas/dia-pasado'
import {
  diasEscritos,
  lineaDeRechazo,
  resultadoDeCarga,
  type ResultadoDeCarga,
  type ResumenParaElOperador,
  type TonoDeCarga,
} from '@/lib/citas/resultado-de-carga'

interface ResumenCarga extends ResumenParaElOperador {
  archivo: string
}

/** Lo que muestra la ventana final: la frase ya armada y los rechazos. */
interface Desenlace {
  archivo: string
  resultado: ResultadoDeCarga
  rechazos: ResumenParaElOperador['errores']
}

/** Archivo detenido por ser de un dia que ya paso, esperando el "si". */
interface DiaPasadoPendiente {
  archivo: File
  fechas: string[]
}

/** Cuantos rechazos se listan antes de resumir el resto. */
const ERRORES_VISIBLES = 20

/**
 * Extensiones que el explorador ofrece y que la ventana acepta.
 *
 * EL FORMATO QUE SE PIDE ES EL XML del servidor de informes, y es lo que dice
 * la ventana. Pero se aceptan tres:
 *
 *   - `.xml`, el que conviene pedir.
 *   - `.xls`, porque ESE MISMO XML se descarga a veces con ese nombre —el
 *     informe lo bautiza asi, no es un Excel— y rechazarlo por el nombre
 *     dejaria fuera el archivo que el hospital de verdad usa.
 *   - `.xlsx`, el mismo informe exportado a Excel. El servidor lo lee desde
 *     siempre y ese camino tiene sus propias pruebas; prohibirlo aqui dejaba
 *     codigo vivo y mantenido que ninguna pantalla podia alcanzar, y le decia
 *     "ese archivo no sirve" a un funcionario cuyo archivo si servia. El dia
 *     que el servidor de informes falle y alguien tenga que sacar la agenda
 *     por Excel, esa puerta tiene que estar abierta.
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
const DATOS_OBLIGATORIOS = [
  'Fecha y hora de la cita',
  'Documento del paciente',
  'Nombre del paciente',
  'Nombre del profesional',
  'Consultorio y procedimiento',
]

/** Como se ve el boton de entrada; quien lo coloca decide si es la accion principal. */
type AspectoDelBoton = Pick<ComponentProps<typeof Button>, 'variant' | 'className'>

const PASOS_DE_CARGA = ['Formato del reporte', 'Subir archivo', 'Resultado'] as const

export default function CargarReporteCitas({
  alTerminar,
  boton = {},
}: {
  alTerminar: () => void
  boton?: AspectoDelBoton
}) {
  const entrada = useRef<HTMLInputElement>(null)
  const [subiendo, setSubiendo] = useState(false)
  const [desenlace, setDesenlace] = useState<Desenlace | null>(null)
  // Consultorios en uso sin numero para el televisor: se preguntan al cerrar
  // el resumen (si se cierra tambien, el aviso sigue en Modulos).
  const [sinNumero, setSinNumero] = useState<Modulo[]>([])
  const [preguntandoNumeros, setPreguntandoNumeros] = useState(false)
  const cerrarDesenlace = () => {
    setDesenlace(null)
    if (sinNumero.length > 0) setPreguntandoNumeros(true)
  }
  const [diaPasado, setDiaPasado] = useState<DiaPasadoPendiente | null>(null)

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
        `"${archivo.name}" no es el reporte de citas. Se acepta ${EXTENSIONES.join(', ')}: vuelve al servidor de informes y exportalo como XML.`,
      )
      return
    }
    subir(archivo)
  }

  async function subir(archivo: File, confirmarDiaPasado = false) {
    setSubiendo(true)
    try {
      const cuerpo = new FormData()
      cuerpo.append('archivo', archivo)
      if (confirmarDiaPasado) cuerpo.append('confirmarDiaPasado', '1')

      // El cliente comun, no `fetch` directo: asi un corte de red dice "sin
      // conexion" y no "Failed to fetch", un 413 de nginx explica que el
      // archivo es grande, y una sesion caida lleva al login. Con limite largo:
      // leer y cargar el reporte tarda (nginx le da hasta 180 s).
      const datos = await pedir<ResumenCarga>('/api/turnos/citas/importar', {
        method: 'POST',
        body: cuerpo,
        msLimite: MS_LIMITE_IMPORTACION,
      })

      void buscarConsultoriosSinNumero().then(setSinNumero)
      setDesenlace({
        archivo: datos.archivo,
        resultado: resultadoDeCarga(datos, hoyEnColombia()),
        rechazos: datos.errores,
      })
      // La ventana de instrucciones ya cumplio: se cierra para dejar sitio al
      // resumen, que es lo que de verdad hay que leer.
      setAbierto(false)
      alTerminar()
    } catch (error) {
      avisarFallo(archivo, error)
    } finally {
      setSubiendo(false)
      // Se limpia para que se pueda volver a elegir EL MISMO archivo: si no, el
      // navegador no dispara el evento la segunda vez y parece que el boton
      // dejo de funcionar.
      if (entrada.current) entrada.current.value = ''
    }
  }

  /** El 409 de dia pasado no es un fallo: es la pregunta. Lo demas, un aviso. */
  function avisarFallo(archivo: File, error: unknown) {
    const pregunta = error instanceof ErrorApi ? peticionDeConfirmacion(error.cuerpo) : null
    if (!pregunta) {
      toast.error('No se pudo cargar la agenda', mensajeDeError(error))
      return
    }
    // Se cierra la de instrucciones para no apilar dos ventanas.
    setAbierto(false)
    setDiaPasado({ archivo, fechas: pregunta.fechas })
  }

  function confirmarDiaPasado() {
    if (!diaPasado) return
    setDiaPasado(null)
    subir(diaPasado.archivo, true)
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
          setAbierto(true)
        }}
        variant={boton.variant}
        className={boton.className}
      >
        <UploadSimple size={17} weight="bold" />
        {subiendo ? 'Cargando agenda...' : 'Cargar agenda del hospital'}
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
        title="Cargar agenda del hospital"
        description="El Reporte de citas asignadas que se exporta desde el servidor de informes."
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
                  Entendido, subir archivo
                  <CaretRight size={16} weight="bold" aria-hidden="true" />
                </Button>
              </>
            ) : (
              <Button variant="secondary" onClick={() => setPaso(1)} disabled={subiendo}>
                <CaretLeft size={16} weight="bold" aria-hidden="true" />
                Atras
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
              Exportalo en XML
            </p>
            <p className="mt-1.5 text-sm leading-6 text-brand-900/80">
              En el servidor de informes, exporta el <strong className="font-semibold">Reporte de citas
              asignadas</strong> con la opcion <strong className="font-semibold">XML</strong>. Si el informe lo
              descarga con nombre <strong className="font-semibold">.xls</strong>, sirve igual: por dentro es
              ese mismo XML. El mismo reporte exportado a{' '}
              <strong className="font-semibold">Excel (.xlsx)</strong> tambien se puede subir, aunque el XML
              es mas limpio y da menos problemas.
            </p>
            <p className="mt-2 flex items-start gap-2 text-sm font-medium leading-6 text-brand-900/80">
              <Prohibit size={17} weight="bold" className="mt-0.5 shrink-0" />
              No sirve ningun otro informe, ni PDF ni CSV: tiene que ser el Reporte de citas asignadas.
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
              Del reporte solo se guarda eso. La edad, el sexo, el telefono, la EPS y las observaciones no
              entran al sistema. Subir dos veces el mismo archivo no duplica pacientes, y las citas de quien
              ya registro su llegada se dejan como estan.
            </p>
          </div>

          </>
          ) : (
          /*
            Zona de soltar ademas del boton: el reporte se acaba de descargar y
            suele estar a la vista en la barra del navegador, asi que arrastrarlo
            ahorra recorrer el explorador de archivos.
          */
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
              <p className="text-sm font-semibold text-slate-900">Arrastra aqui el archivo</p>
              <p className="mt-0.5 text-xs text-slate-500">
                o eligelo desde el equipo · maximo 10 MB
              </p>
            </div>
            <Button loading={subiendo} onClick={() => entrada.current?.click()}>
              <UploadSimple size={17} weight="bold" />
              {subiendo ? 'Cargando agenda...' : 'Elegir archivo'}
            </Button>
          </div>
          )}
        </div>
      </Modal>

      <ConfirmModal
        open={diaPasado !== null}
        onClose={() => setDiaPasado(null)}
        onConfirm={confirmarDiaPasado}
        title="¿Cargar un dia que ya paso?"
        message={
          diaPasado
            ? `Este archivo es de un dia que ya paso (${diasEscritos(diaPasado.fechas, hoyEnColombia())}). ¿Seguro que quieres cargarlo?`
            : undefined
        }
        confirmLabel="Si, cargar"
      />

      <Modal
        open={desenlace !== null}
        onClose={cerrarDesenlace}
        size="lg"
        title={desenlace?.resultado.titulo ?? ''}
        description={desenlace?.archivo}
        headerIcon={desenlace ? <IconoDeTono tono={desenlace.resultado.tono} /> : null}
        footer={<Button onClick={cerrarDesenlace}>Entendido</Button>}
      >
        {desenlace ? (
          <>
            <PasosDeVentana pasos={PASOS_DE_CARGA} actual={4} className="mb-5" />
            <Resultado desenlace={desenlace} />
          </>
        ) : null}
      </Modal>
      <NumerosQueFaltan
        modulos={sinNumero}
        abierto={preguntandoNumeros}
        onClose={() => setPreguntandoNumeros(false)}
        onGuardado={() => {
          setPreguntandoNumeros(false)
          setSinNumero([])
        }}
      />
    </>
  )
}

/**
 * Los consultorios en uso sin numero, despues de la carga (que pudo crear
 * consultorios nuevos). Si no se pueden leer (sin permiso de Modulos), no se
 * pregunta nada: el aviso sigue en Modulos para el administrador.
 */
async function buscarConsultoriosSinNumero(): Promise<Modulo[]> {
  try {
    const [{ modulos }, { servicios }] = await Promise.all([
      pedir<{ modulos: Modulo[] }>('/api/turnos/modulos?todos=1'),
      pedir<{ servicios: Servicio[] }>('/api/turnos/servicios?todos=1'),
    ])
    return consultoriosSinNumero(modulos, new Set(servicios.filter((s) => s.activo).map((s) => s.id)))
  } catch {
    return []
  }
}

/** El icono de la cabecera dice el desenlace antes de leer nada. */
function IconoDeTono({ tono }: { tono: TonoDeCarga }) {
  if (tono === 'exito') return <CheckCircle size={22} weight="fill" className="text-emerald-600" />
  if (tono === 'con-problemas') return <Warning size={22} weight="fill" className="text-amber-600" />
  return <XCircle size={22} weight="fill" className="text-red-600" />
}

function Resultado({ desenlace }: { desenlace: Desenlace }) {
  const { resultado, rechazos } = desenlace
  return (
    <div className="space-y-4 text-sm">
      {resultado.tono === 'nada' ? null : (
        <p className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 font-medium text-emerald-900">
          <CheckCircle size={18} weight="fill" className="mt-0.5 shrink-0 text-emerald-600" />
          {resultado.mensaje}
        </p>
      )}
      {resultado.omitidasPorInactivos ? (
        <p className="flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-slate-700">
          <Info size={17} weight="bold" className="mt-0.5 shrink-0 text-slate-500" />
          {resultado.omitidasPorInactivos}
        </p>
      ) : null}
      {resultado.avisosDeConsultorio.length > 0 ? (
        <ul className="space-y-1 rounded-lg border border-slate-200 bg-slate-50 p-3 text-slate-700">
          {resultado.avisosDeConsultorio.map((aviso) => (
            <li key={aviso} className="flex items-start gap-2">
              <Info size={17} weight="bold" className="mt-0.5 shrink-0 text-slate-500" />
              {aviso}
            </li>
          ))}
        </ul>
      ) : null}
      {rechazos.length > 0 ? <Rechazos rechazos={rechazos} titulo={tituloDeRechazos(resultado)} /> : null}
    </div>
  )
}

function tituloDeRechazos(resultado: ResultadoDeCarga) {
  if (resultado.tono === 'nada') return resultado.mensaje
  return 'Estos pacientes NO quedaron en la agenda. Corrige el archivo y vuelve a subirlo, o agendalos a mano.'
}

function Rechazos({ rechazos, titulo }: { rechazos: Desenlace['rechazos']; titulo: string }) {
  return (
    <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-red-800">
      <p className="flex items-start gap-2 font-semibold">
        <Warning size={17} weight="fill" className="mt-0.5 shrink-0" />
        {titulo}
      </p>
      <ul className="mt-2 space-y-1">
        {rechazos.slice(0, ERRORES_VISIBLES).map((rechazo) => (
          <li key={`${rechazo.fila}-${rechazo.motivo}`} className="text-red-900">
            {lineaDeRechazo(rechazo)}
          </li>
        ))}
      </ul>
      {rechazos.length > ERRORES_VISIBLES ? (
        <p className="mt-2 font-semibold text-red-700">y {rechazos.length - ERRORES_VISIBLES} mas.</p>
      ) : null}
    </div>
  )
}
