'use client'

/**
 * Ajustes del sistema, solo del administrador (ver `soloAdministrador` en
 * `lib/permissions/rutas.ts` y `cambiosPermitidos` en la API).
 *
 * UNA LISTA DE OPCIONES Y NO UN FORMULARIO LARGO. Cada fila dice que es y en
 * que esta hoy; al pulsarla se abre una ventana con SOLO ese grupo de
 * parametros. Antes eran cuatro tarjetas de campos a la vez con un unico
 * boton de guardar al final, y no se veia de un vistazo como estaba el sistema.
 *
 * AJUSTES ES LA CONFIGURACION GENERAL (pedido del hospital, oct. 2026): logo,
 * columnas, abreviaturas, sonido, horarios de atencion y la ventana de
 * pantallas y salas de espera (`VentanaPantallas`, que reune lo que antes eran
 * los menus "Pantalla" y "Televisores"). Lo que tiene menu propio se gestiona
 * SOLO alli y aqui ya no se ofrece, para no tener dos puertas a lo mismo:
 * especialidades y servicios (`/admin/servicios`), PIN de los medicos
 * (`/admin/pines`) y profesionales (`/admin/profesionales`).
 *
 * Cada ventana guarda SOLO sus campos, con la marca de version de la
 * configuracion: si otro administrador la cambio entretanto, el servidor lo
 * avisa en vez de pisarla.
 *
 * Las COLUMNAS de la cartelera y las ABREVIATURAS de especialidades tambien
 * se editan aqui, cada una en su ventana (`EditorColumnas`,
 * `EditorAbreviaturas`), y la cartelera se arma con lo guardado.
 *
 * Los NOMBRES DEL SISTEMA (`EditorNombres`): como se llama cada seccion en
 * el menu, los titulos y Usuarios. Solo el texto; los permisos no cambian. La
 * cuenta de demostracion no los cambia (el servidor tambien lo impide).
 *
 * La VOZ DEL LLAMADO (`PanelVoz`): que dice el televisor al llamar. Si la
 * base aun no tiene su columna, la ventana lo avisa y el resto sigue igual.
 *
 * La RED DEL HOSPITAL (`VentanaRedDelHospital`): la IP publica del hospital,
 * para que los bloqueos de PIN digan si vinieron de adentro. Va por su propia
 * ruta (la IP la pone el servidor) y no pasa por "Guardar".
 *
 * El LOGO del hospital tambien se cambia aqui (`EditorLogo`), pero no pasa
 * por "Guardar": subirlo ya lo pone en todo el sistema.
 *
 * Lo que NO esta aqui a proposito (decision del hospital): elegir entre
 * diseños de cartelera —la cartelera con pacientes es la unica—, la imagen de
 * fondo, el mensaje al pie y la direccion de la pantalla. Esos valores siguen
 * guardados y la cartelera los usa; solo dejan de editarse desde aqui.
 */

import { useEffect, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  ArrowSquareOut,
  CaretRight,
  Clock,
  ClockCountdown,
  Columns,
  ImageSquare,
  MicrophoneStage,
  MonitorPlay,
  SpeakerHigh,
  SpeakerSlash,
  TextAa,
  Textbox,
  WifiHigh,
} from '@phosphor-icons/react/dist/ssr'
import Modal from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { Skeleton } from '@/components/ui/Loader'
import { toast } from '@/components/ui/toast'
import { Campo, Entrada, Interruptor, Seleccion } from '@/components/admin/Campos'
import { Isotipo } from '@/components/brand/Marca'
import { mensajeDeError, pedir } from '@/lib/api/cliente'
import { DURACION_DE_CITA_MAXIMA, DURACION_DE_CITA_MINIMA, duracionDeCitaEscrita, franjasDeJornada } from '@/lib/turnos/tiempo'
import { columnasActivas, problemaDeAbreviaturas, problemaDeColumnas } from '@/lib/turnos/columnas-cartelera'
import { cn } from '@/lib/ui'
import type { PestanaDePantallas } from '@/lib/permissions/rutas'
import { nombreDeSeccion, problemaDeNombres, type NombresSecciones } from '@/lib/permissions/nombres-secciones'
import type { ConfiguracionGuardada, ConfiguracionSistema } from '@/lib/turnos/types'
import EditorColumnas from './EditorColumnas'
import EditorAbreviaturas from './EditorAbreviaturas'
import EditorLogo from './EditorLogo'
import EditorNombres from './EditorNombres'
import VentanaPantallas from './VentanaPantallas'
import VentanaRedDelHospital from './VentanaRedDelHospital'
import VentanaCierreAutomatico from './VentanaCierreAutomatico'
import PanelVoz from './PanelVoz'
import { esFaltaDeMigracionDeVoz, resumenDeLaVoz } from '@/lib/turnos/ajustes-de-voz'

/** Los grupos que se editan en una ventana, y los campos que guarda cada uno. */
type Panel = 'sonido' | 'voz' | 'horarios' | 'columnas' | 'abreviaturas' | 'nombres'

const CAMPOS_DEL_PANEL: Record<Panel, (keyof ConfiguracionSistema)[]> = {
  sonido: ['audioActivo'],
  voz: ['vozLlamado'],
  horarios: ['duracionCitaMinutos', 'jornadaMananaInicio', 'jornadaMananaFin', 'jornadaTardeInicio', 'jornadaTardeFin'],
  columnas: ['columnasCartelera'],
  abreviaturas: ['abreviaturas'],
  nombres: ['nombresSecciones'],
}

/** Lo que impide guardar la ventana abierta, con las mismas reglas que el servidor. */
function bloqueoDe(panel: Panel, borrador: ConfiguracionSistema): boolean {
  if (panel === 'horarios') return cuposDelDia(borrador).total === 0
  if (panel === 'columnas') return problemaDeColumnas(borrador.columnasCartelera) !== null
  if (panel === 'abreviaturas') return problemaDeAbreviaturas(borrador.abreviaturas) !== null
  if (panel === 'nombres') return problemaDeNombres(borrador.nombresSecciones) !== null
  return false
}

/**
 * Cuantas consultas caben en una jornada. LO CUENTA LA REGLA DEL DOMINIO, no
 * una copia: si cambia la regla del servidor, esta cuenta cambia con ella.
 */
function cuposDe(desde: string, hasta: string, duracion: number) {
  return franjasDeJornada(desde, hasta, duracion).length
}

type AjustesProps = {
  /** Si se entra con la ventana de pantallas abierta (vienen de una direccion vieja). */
  pantallasAbiertas: boolean
  pestanaDePantallas: PestanaDePantallas
  esDemostracion: boolean
}

export default function AjustesClient({ pantallasAbiertas, pestanaDePantallas, esDemostracion }: AjustesProps) {
  const [configuracion, setConfiguracion] = useState<ConfiguracionGuardada | null>(null)
  const [panel, setPanel] = useState<Panel | null>(null)
  /** Copia de trabajo de la ventana abierta: cancelar la descarta sin tocar nada. */
  const [borrador, setBorrador] = useState<ConfiguracionGuardada | null>(null)
  const [guardando, setGuardando] = useState(false)
  const [editandoLogo, setEditandoLogo] = useState(false)
  const [viendoPantallas, setViendoPantallas] = useState(pantallasAbiertas)
  const [viendoRed, setViendoRed] = useState(false)
  const [viendoCierre, setViendoCierre] = useState(false)
  // La base aun no tiene la columna de la voz: lo dijo el servidor al guardar.
  const [vozSinMigrar, setVozSinMigrar] = useState(false)
  const router = useRouter()

  useEffect(() => {
    pedir<{ configuracion: ConfiguracionGuardada }>('/api/turnos/configuracion')
      .then((data) => setConfiguracion(data.configuracion))
      .catch((error) => toast.error('No se pudo cargar la configuracion', mensajeDeError(error)))
  }, [])

  function abrir(cual: Panel) {
    if (!configuracion) return
    setBorrador(configuracion)
    setPanel(cual)
  }

  function cerrar() {
    if (guardando) return
    setPanel(null)
    setBorrador(null)
  }

  function cambiar<C extends keyof ConfiguracionSistema>(clave: C, valor: ConfiguracionSistema[C]) {
    setBorrador((previo) => (previo ? { ...previo, [clave]: valor } : previo))
  }

  async function guardar() {
    if (!panel || !borrador || !configuracion) return
    const cambios = Object.fromEntries(CAMPOS_DEL_PANEL[panel].map((campo) => [campo, borrador[campo]]))

    setGuardando(true)
    try {
      const guardada = await pedir<{ configuracion: ConfiguracionGuardada }>('/api/turnos/configuracion', {
        method: 'PUT',
        body: JSON.stringify({ actualizadoEn: configuracion.actualizadoEn, ...cambios }),
      })
      setConfiguracion(guardada.configuracion)
      // El menu y el titulo los dibuja el servidor: se le pide que los rehaga ya.
      if (panel === 'nombres') router.refresh()
      setPanel(null)
      setBorrador(null)
      toast.success('Ajuste guardado', 'Los cambios ya rigen para todo el hospital.')
    } catch (error) {
      const mensaje = mensajeDeError(error)
      if (panel === 'voz' && mensaje && esFaltaDeMigracionDeVoz(mensaje)) setVozSinMigrar(true)
      else toast.error('No se pudo guardar', mensaje)
    } finally {
      setGuardando(false)
    }
  }

  if (!configuracion) return <AjustesCargando />

  return (
    <div className="max-w-[1180px] space-y-7">
      <Resumen configuracion={configuracion} />

      <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
        <Seccion titulo="Cartelera de turnos" descripcion="Lo que se ve y se oye en el televisor de la sala">
          <Opcion
            icono={<ImageSquare size={19} />}
            titulo="Logo del hospital"
            detalle="Barra lateral, ingreso, televisores y reportes en PDF"
            onClick={() => setEditandoLogo(true)}
          />
          <Opcion
            icono={<MonitorPlay size={19} />}
            titulo="Pantallas y salas de espera"
            detalle={`Volumen ${Math.round(configuracion.volumen * 100)}% · fondo, vista previa y televisores vinculados`}
            onClick={() => setViendoPantallas(true)}
          />
          <Opcion
            icono={configuracion.audioActivo ? <SpeakerHigh size={19} /> : <SpeakerSlash size={19} />}
            titulo="Sonido del llamado"
            detalle={configuracion.audioActivo ? 'Suena en cada llamado: campana y voz' : 'Apagado: ni campana ni voz'}
            apagado={!configuracion.audioActivo}
            onClick={() => abrir('sonido')}
          />
          <Opcion
            icono={<MicrophoneStage size={19} />}
            titulo="Voz del llamado"
            detalle={resumenDeLaVoz(configuracion.vozLlamado)}
            apagado={!configuracion.vozLlamado.activa}
            onClick={() => abrir('voz')}
          />
          <Opcion
            icono={<Columns size={19} />}
            titulo="Columnas de la cartelera"
            detalle={columnasActivas(configuracion.columnasCartelera).map((columna) => columna.titulo).join(' · ')}
            onClick={() => abrir('columnas')}
          />
          <Opcion
            icono={<TextAa size={19} />}
            titulo="Abreviaturas"
            detalle={
              configuracion.abreviaturas.length
                ? configuracion.abreviaturas.map((a) => a.abreviatura).join(' · ')
                : 'Sin abreviaturas: nombres completos'
            }
            onClick={() => abrir('abreviaturas')}
          />
        </Seccion>

        <Seccion titulo="Agenda" descripcion="En que horario se atiende y cuanto dura cada consulta">
          <Opcion
            icono={<Clock size={19} />}
            titulo="Horarios de atencion"
            detalle={`Mañana ${configuracion.jornadaMananaInicio}–${configuracion.jornadaMananaFin} · Tarde ${configuracion.jornadaTardeInicio}–${configuracion.jornadaTardeFin} · consultas de ${configuracion.duracionCitaMinutos} min`}
            onClick={() => abrir('horarios')}
          />
          <Opcion
            icono={<ClockCountdown size={19} />}
            titulo="Cierre automatico de turnos"
            detalle="Los turnos abiertos al terminar la jornada se cierran solos como Sin confirmar"
            onClick={() => setViendoCierre(true)}
          />
        </Seccion>

        <Seccion titulo="Interfaz" descripcion="Como se llaman las cosas en este sistema">
          <Opcion
            icono={<Textbox size={19} />}
            titulo="Nombres del sistema"
            detalle={esDemostracion ? 'No disponible en la cuenta de demostracion' : resumenDeNombres(configuracion.nombresSecciones)}
            apagado={esDemostracion}
            onClick={() =>
              esDemostracion
                ? toast.info('No disponible en la demostracion', 'Los nombres del sistema solo los cambia el administrador del hospital.')
                : abrir('nombres')
            }
          />
        </Seccion>

        <Seccion titulo="Seguridad" descripcion="Para reconocer de dónde vienen los intentos de PIN">
          <Opcion
            icono={<WifiHigh size={19} />}
            titulo="Red del hospital"
            detalle={esDemostracion ? 'No disponible en la cuenta de demostracion' : 'La IP pública del hospital, para los bloqueos de PIN'}
            apagado={esDemostracion}
            onClick={() =>
              esDemostracion
                ? toast.info('No disponible en la demostracion', 'La red del hospital solo la registra el administrador del hospital.')
                : setViendoRed(true)
            }
          />
        </Seccion>
      </div>

      {borrador ? (
        <Modal
          open={panel !== null}
          onClose={cerrar}
          size={panel === 'voz' || panel === 'horarios' || panel === 'abreviaturas' || panel === 'nombres' ? 'lg' : panel === 'columnas' ? 'xl' : 'md'}
          title={panel ? TITULOS[panel].titulo : undefined}
          description={panel ? TITULOS[panel].descripcion : undefined}
          footer={
            <div className="flex w-full items-center justify-between gap-2">
              <Button variant="secondary" onClick={cerrar} disabled={guardando}>
                Cancelar
              </Button>
              <Button
                onClick={() => void guardar()}
                loading={guardando}
                disabled={panel !== null && bloqueoDe(panel, borrador)}
              >
                Guardar
              </Button>
            </div>
          }
        >
          {panel === 'sonido' ? <PanelSonido borrador={borrador} cambiar={cambiar} /> : null}
          {panel === 'voz' ? (
            <PanelVoz voz={borrador.vozLlamado} cambiar={(voz) => cambiar('vozLlamado', voz)} faltaMigrar={vozSinMigrar} />
          ) : null}
          {panel === 'horarios' ? <PanelHorarios borrador={borrador} cambiar={cambiar} /> : null}
          {panel === 'columnas' ? (
            <EditorColumnas columnas={borrador.columnasCartelera} onChange={(columnas) => cambiar('columnasCartelera', columnas)} />
          ) : null}
          {panel === 'abreviaturas' ? (
            <EditorAbreviaturas abreviaturas={borrador.abreviaturas} onChange={(abreviaturas) => cambiar('abreviaturas', abreviaturas)} />
          ) : null}
          {panel === 'nombres' ? (
            <EditorNombres nombres={borrador.nombresSecciones} onChange={(nombres) => cambiar('nombresSecciones', nombres)} />
          ) : null}
        </Modal>
      ) : null}

      <Modal
        open={editandoLogo}
        onClose={() => setEditandoLogo(false)}
        size="lg"
        title="Logo del hospital"
        description="El logo que se ve en todo el sistema. Se guarda en Cloudinary."
        footer={
          <Button variant="secondary" onClick={() => setEditandoLogo(false)}>
            Cerrar
          </Button>
        }
      >
        {editandoLogo ? <EditorLogo /> : null}
      </Modal>

      {esDemostracion ? null : <VentanaRedDelHospital abierta={viendoRed} alCerrar={() => setViendoRed(false)} />}

      <VentanaCierreAutomatico abierta={viendoCierre} alCerrar={() => setViendoCierre(false)} />

      <VentanaPantallas
        abierta={viendoPantallas}
        pestanaInicial={pestanaDePantallas}
        esDemostracion={esDemostracion}
        alCerrar={() => setViendoPantallas(false)}
        alGuardarSala={setConfiguracion}
        nombresSecciones={configuracion.nombresSecciones}
      />
    </div>
  )
}

const TITULOS: Record<Panel, { titulo: string; descripcion: string }> = {
  sonido: { titulo: 'Sonido del llamado', descripcion: 'Si la pantalla de la sala suena cuando se llama a un paciente.' },
  voz: { titulo: 'Voz del llamado', descripcion: 'Que dice el televisor de la sala al llamar a un paciente.' },
  horarios: { titulo: 'Horarios de atencion', descripcion: 'Las jornadas del hospital y cuanto dura cada consulta.' },
  columnas: { titulo: 'Columnas de la cartelera', descripcion: 'Que informacion muestra la tabla del televisor de la sala.' },
  abreviaturas: { titulo: 'Abreviaturas', descripcion: 'Cómo se escribe cada servicio, programa o especialidad en el televisor.' },
  nombres: { titulo: 'Nombres del sistema', descripcion: 'Como se llama cada seccion en el menu y en los titulos.' },
}

/** De un vistazo: si se usan los de fabrica, o cuales se cambiaron. */
function resumenDeNombres(nombres: NombresSecciones): string {
  const cambiados = Object.values(nombres)
  return cambiados.length ? `${cambiados.length} renombrada(s): ${cambiados.join(' · ')}` : 'Nombres de fabrica en menus y titulos'
}

type PanelProps = {
  borrador: ConfiguracionGuardada
  cambiar: <C extends keyof ConfiguracionSistema>(clave: C, valor: ConfiguracionSistema[C]) => void
}

function PanelSonido({ borrador, cambiar }: PanelProps) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 px-4 py-3">
        <div>
          <p className="text-sm font-semibold text-slate-800">Sonar en cada llamado</p>
          <p className="text-xs text-slate-500">Apagado, la pantalla sigue mostrando los turnos, en silencio.</p>
        </div>
        <Interruptor
          activo={borrador.audioActivo}
          onChange={(valor) => cambiar('audioActivo', valor)}
          etiqueta="Sonar en cada llamado"
        />
      </div>
      <p className="text-sm leading-6 text-slate-600">
        Suena una campanita corta, igual para todos los consultorios, y la voz si esta activa en{' '}
        <strong className="font-semibold">Voz del llamado</strong>. El volumen de la campana se ajusta en <strong className="font-semibold">Pantallas y salas de espera</strong>, aqui
        mismo en Ajustes.
      </p>
    </div>
  )
}

function cuposDelDia(configuracion: ConfiguracionSistema) {
  const manana = cuposDe(configuracion.jornadaMananaInicio, configuracion.jornadaMananaFin, configuracion.duracionCitaMinutos)
  const tarde = cuposDe(configuracion.jornadaTardeInicio, configuracion.jornadaTardeFin, configuracion.duracionCitaMinutos)
  return { manana, tarde, total: manana + tarde }
}

/**
 * La duracion de la consulta, escrita a mano (antes era una lista fija).
 *
 * Lo escrito se guarda aparte: borrar el campo para escribir "15" no debe
 * mandar un 0 al borrador. Solo un numero valido (5 a 120, lo que acepta el
 * servidor) llega al borrador; al salir del campo con algo invalido, vuelve el
 * valor que rige, asi "Guardar" nunca guarda algo distinto de lo que se ve.
 */
function DuracionDeLaConsulta({ minutos, cambiar }: { minutos: number; cambiar: (minutos: number) => void }) {
  const [texto, setTexto] = useState(String(minutos))
  const invalida = duracionDeCitaEscrita(texto) === null

  return (
    <Campo
      etiqueta="Duracion de cada consulta (minutos)"
      ayuda={
        invalida
          ? `Escribe un numero entero de ${DURACION_DE_CITA_MINIMA} a ${DURACION_DE_CITA_MAXIMA}.`
          : 'Es el alto de cada franja del horario. De aqui sale cuantos pacientes caben por medico.'
      }
    >
      <Entrada
        type="text"
        inputMode="numeric"
        autoComplete="off"
        value={texto}
        aria-invalid={invalida || undefined}
        onChange={(e) => {
          setTexto(e.target.value)
          const valida = duracionDeCitaEscrita(e.target.value)
          if (valida !== null) cambiar(valida)
        }}
        onBlur={() => {
          if (invalida) setTexto(String(minutos))
        }}
        className="max-w-[220px]"
      />
    </Campo>
  )
}

function PanelHorarios({ borrador, cambiar }: PanelProps) {
  const cupos = cuposDelDia(borrador)
  const jornadas = [
    { nombre: 'Jornada de la mañana', inicio: 'jornadaMananaInicio', fin: 'jornadaMananaFin' },
    { nombre: 'Jornada de la tarde', inicio: 'jornadaTardeInicio', fin: 'jornadaTardeFin' },
  ] as const

  return (
    <div className="space-y-5">
      <DuracionDeLaConsulta minutos={borrador.duracionCitaMinutos} cambiar={(minutos) => cambiar('duracionCitaMinutos', minutos)} />

      {jornadas.map((jornada) => (
        <fieldset key={jornada.nombre}>
          <legend className="mb-2 text-[13px] font-medium text-slate-700">{jornada.nombre}</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo etiqueta="Desde">
              <Entrada type="time" value={borrador[jornada.inicio]} onChange={(e) => cambiar(jornada.inicio, e.target.value)} />
            </Campo>
            <Campo etiqueta="Hasta">
              <Entrada type="time" value={borrador[jornada.fin]} onChange={(e) => cambiar(jornada.fin, e.target.value)} />
            </Campo>
          </div>
        </fieldset>
      ))}

      <div className="rounded-xl bg-slate-50 px-4 py-3 text-sm leading-6 text-slate-600">
        {cupos.total > 0 ? (
          <>
            Un medico de jornada completa tiene <strong className="font-semibold text-brand-800">{cupos.total} cupos</strong>{' '}
            al dia: {cupos.manana} en la mañana y {cupos.tarde} en la tarde. La ultima cita de cada jornada es la que
            alcanza a terminar antes del cierre. En que jornada trabaja cada medico se define en{' '}
            <strong className="font-semibold">{nombreDeSeccion('/admin/profesionales', borrador.nombresSecciones)}</strong>.
          </>
        ) : (
          <span className="font-semibold text-red-600">
            Con estas horas no cabe ninguna consulta. Revisa que cada jornada termine despues de empezar y que dure al
            menos lo que dura una consulta.
          </span>
        )}
      </div>
    </div>
  )
}

/** La franja de arriba: el hospital y, de un vistazo, como esta configurado. */
function Resumen({ configuracion }: { configuracion: ConfiguracionSistema }) {
  const estado = [
    'Cartelera con pacientes',
    configuracion.audioActivo ? 'Sonido encendido' : 'Sonido apagado',
    'Medicos con PIN',
  ]
  return (
    <section className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-[var(--sombra-sm)] sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 items-center gap-4">
        <Isotipo size={56} />
        <div className="min-w-0">
          <p className="text-base font-semibold tracking-[-0.012em] text-slate-900">ESE Hospital San Rafael de Chinú</p>
          <p className="mt-0.5 text-[13px] leading-5 text-slate-500">{estado.join(' · ')}</p>
        </div>
      </div>
      <Link
        href="/pantalla"
        target="_blank"
        rel="noopener"
        className="inline-flex h-9 shrink-0 items-center justify-center gap-2 self-start rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 sm:self-auto"
      >
        Ver cartelera
        <ArrowSquareOut size={15} weight="bold" />
      </Link>
    </section>
  )
}

/** Una seccion de ajustes: su nombre en la banda de arriba y sus opciones debajo. */
function Seccion({ titulo, descripcion, children }: { titulo: string; descripcion: string; children: ReactNode }) {
  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[var(--sombra-sm)]">
      <div className="border-b border-slate-200 px-5 py-4">
        <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-slate-900">{titulo}</h2>
        <p className="mt-0.5 text-[13px] text-slate-500">{descripcion}</p>
      </div>
      <ul className="divide-y divide-slate-100">{children}</ul>
    </section>
  )
}

type OpcionProps = {
  icono: ReactNode
  titulo: string
  detalle: string
  /** Gris: lo que esta apagado se nota sin leer. */
  apagado?: boolean
  onClick: () => void
}

/** Una fila de la lista: abre la ventana de su grupo de parametros. */
function Opcion({ icono, titulo, detalle, apagado, onClick }: OpcionProps) {
  const clase =
    'flex w-full items-center gap-3.5 px-4 py-3.5 text-left transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500'
  const contenido = (
    <>
      <span
        className={cn(
          'grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-slate-200',
          apagado ? 'bg-slate-50 text-slate-300' : 'bg-white text-slate-500',
        )}
      >
        {icono}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium text-slate-900">{titulo}</span>
        <span className="mt-0.5 block text-xs leading-5 text-slate-500">{detalle}</span>
      </span>
      <CaretRight size={16} weight="bold" className="shrink-0 text-slate-300" aria-hidden="true" />
    </>
  )
  return (
    <li>
      <button type="button" onClick={onClick} className={clase}>
        {contenido}
      </button>
    </li>
  )
}

function AjustesCargando() {
  return (
    <div className="max-w-[1180px] space-y-7" aria-busy="true" aria-label="Cargando ajustes">
      <Skeleton className="h-[88px] w-full rounded-lg" />
      <div className="grid gap-6 lg:grid-cols-2">
        {[5, 1, 1].map((filas, columna) => (
          <div key={columna}>
            <Skeleton className="mb-3 h-3 w-36" />
            <div className="space-y-px overflow-hidden rounded-lg border border-slate-200/70 bg-white">
              {Array.from({ length: filas }).map((_, fila) => (
                <div key={fila} className="flex items-center gap-3.5 px-4 py-3.5">
                  <Skeleton className="h-10 w-10 rounded-xl" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-3.5 w-40" />
                    <Skeleton className="h-3 w-56" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
