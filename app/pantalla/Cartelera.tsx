'use client'

/**
 * LA CARTELERA CON PACIENTES, la unica pantalla publica de turnos. Diseño de
 * SPEC-24: cabecera con la marca a la izquierda y la hora y la conexion a la
 * derecha; la tarjeta "Turnos en atencion" con la tabla y, a su derecha, el
 * panel de contenido institucional (ver `MarcoCartelera`).
 *
 * LAS COLUMNAS LAS DECIDE EL ADMINISTRADOR en Ajustes (ver
 * `lib/turnos/columnas-cartelera.ts`): cuales, en que orden y con que titulo,
 * y las abreviaturas de las especialidades. Aqui no hay ninguna columna
 * escrita a mano: la tabla se arma con `configuracion.columnasCartelera`.
 *
 * LA TABLA CRECE CON LOS LLAMADOS: pocos pacientes, un bloque centrado; con
 * mas, aparece el segundo a su derecha, con las mismas columnas y las filas
 * repartidas por mitades (10 = 5 + 5, 14 = 7 + 7). Donde se parte depende del
 * diseño de la pantalla (ver `planDeCartelera`). Se muestran TODOS los pacientes en atencion; con
 * muchos, las filas se aprietan y, como ultimo recurso, rotan en paginas.
 *
 * No consulta nada ni calcula turnos: solo acomoda las casillas.
 */
import { useMemo, type ReactNode } from 'react'
import { Megaphone } from '@phosphor-icons/react/dist/ssr'
import { claveDeCasilla } from '@/lib/turnos/casillas'
import { CAMPOS, columnasActivas, normalizarAbreviaturas, normalizarColumnas, textosParaMedir, type Abreviatura, type ColumnaCartelera } from '@/lib/turnos/columnas-cartelera'
import { conNombresDePantalla } from '@/lib/turnos/nombre-consultorio'
import { filasDeCartelera, type Resaltes } from '@/lib/turnos/pantalla-tv'
import { ladoCorto, planDeCartelera, type Espacio, type PlanDeCartelera } from '@/lib/turnos/distribucion-pantalla'
import type { CasillaPantalla, ConfiguracionSistema } from '@/lib/turnos/types'
import { cn } from '@/lib/ui'
import { useEspacioMedido, usePaginaRotativa } from './useDistribucion'
import IndicadorDePagina from './IndicadorDePagina'
import { IndicadorConexion } from '@/components/ui/IndicadorConexion'
import type { EstadoConexionEnVivo } from '@/lib/hooks'
import { CabeceraCartelera, FondoDeLaSala, PanelInstitucional, TarjetaDeTurnos } from './MarcoCartelera'
import { adornoDeColumna, FilaCartelera } from './FilaCartelera'
import { SeccionDeImagenes, SeccionDeVideo } from './SeccionesDelTelevisor'
import { areaDeLaCuadricula } from '@/lib/pantallas/diseno-del-televisor'
import type { PantallaDelTelevisor } from '@/lib/pantallas/salas-del-backend'

type CarteleraProps = {
  /**
   * Solo `/tv` (SPEC-34): el diseño de ESTE televisor. Con el, debajo de la
   * cabecera va una cuadricula de 12 × 12 con Turnos, Video e Imagenes; sin
   * el, la tarjeta y el panel institucional de siempre.
   */
  pantallaDelTelevisor?: PantallaDelTelevisor | null
  casillas: CasillaPantalla[]
  configuracion: ConfiguracionSistema
  /** Modulo cuyo turno se acaba de llamar; se resalta unos segundos. */
  resaltes: Resaltes
  hora: string | null
  /** El estado del canal en vivo: "Pantalla conectada" o "Reconectando". */
  conexion: EstadoConexionEnVivo
  /** Los mandos del televisor (sonido, pantalla completa), ya montados. */
  controles: ReactNode
  /** Lo que se lee sin ningun llamado: distinto si aun no llegaron datos. */
  mensajeSinLlamados: string
}

export default function Cartelera({ pantallaDelTelevisor, casillas: recibidas, configuracion, resaltes, hora, conexion, controles, mensajeSinLlamados }: CarteleraProps) {
  // El consultorio partido en lugar y numero: solo lo que se pinta.
  const casillas = useMemo(() => conNombresDePantalla(recibidas, 'cartelera'), [recibidas])
  /*
   * TODOS los consultorios con turno en curso, del llamado mas reciente al mas
   * antiguo (ver `filasDeCartelera`): con muchas filas se reparten en bloques
   * y la letra se ajusta, en vez de esconder a nadie.
   */
  const { filas } = useMemo(() => filasDeCartelera(casillas), [casillas])
  /*
   * Los ANCHOS de las columnas se miden con todos los consultorios del dia
   * (los libres tambien vienen en `casillas`), no solo con los que llaman: asi
   * la especialidad mas larga del dia tiene su sitio desde la primera hora y
   * la tabla no se rearma cuando llama un consultorio de nombre mas largo. Lo
   * mismo los medicos: las casillas libres traen al de la jornada.
   */
  const referencia = casillas.length >= filas.length ? casillas : filas
  // Validadas otra vez aqui: un televisor con una version vieja en cache o una
  // respuesta sin estos campos arranca con las de partida, no en blanco.
  const columnas = useMemo(() => columnasActivas(normalizarColumnas(configuracion.columnasCartelera)), [configuracion.columnasCartelera])
  const abreviaturas = useMemo(() => normalizarAbreviaturas(configuracion.abreviaturas), [configuracion.abreviaturas])

  return (
    <Pantalla>
      {(pantalla) => (
        <>
          {pantallaDelTelevisor && !pantallaDelTelevisor.diseno.encabezado ? (
            // Sin encabezado (SPEC-38): la cuadricula usa todo el alto; los mandos
            // y el aviso de conexion flotan en la esquina.
            <div className="absolute right-[1.8vmin] top-[1.8vmin] z-20 flex items-center gap-[1vmin]">
              {conexion === 'en-vivo' ? null : <IndicadorConexion estado={conexion} enLaSala />}
              {controles}
            </div>
          ) : (
            <CabeceraCartelera
              hora={hora}
              conectada={conexion === 'en-vivo'}
              // Solo se ve si se cae: conectada, basta el punto verde junto a la hora.
              conexion={conexion === 'en-vivo' ? null : <IndicadorConexion estado={conexion} enLaSala />}
              controles={controles}
            />
          )}
          {pantallaDelTelevisor ? (
            <CuadriculaDelTelevisor pantalla={pantallaDelTelevisor} fondo={configuracion.fondoPantalla}>
              <Tabla
                filas={filas}
                referencia={referencia}
                columnas={columnas}
                abreviaturas={abreviaturas}
                pantalla={pantalla}
                resaltes={resaltes}
                mensajeSinLlamados={mensajeSinLlamados}
              />
            </CuadriculaDelTelevisor>
          ) : (
            <div className="relative z-10 flex min-h-0 flex-1 gap-[2vmin] px-[1.8vmin] pb-[2vmin] pt-[1vmin]">
              <TarjetaDeTurnos>
                <Tabla
                  filas={filas}
                  referencia={referencia}
                  columnas={columnas}
                  abreviaturas={abreviaturas}
                  pantalla={pantalla}
                  resaltes={resaltes}
                  mensajeSinLlamados={mensajeSinLlamados}
                />
              </TarjetaDeTurnos>
              <PanelInstitucional ruta={configuracion.fondoPantalla} />
            </div>
          )}
        </>
      )}
    </Pantalla>
  )
}

/**
 * La pantalla del televisor por secciones (SPEC-34): una cuadricula de 12 × 12
 * con las secciones VISIBLES; los huecos dejan ver el fondo de la sala. Sin
 * videos, la seccion Video muestra el panel institucional de siempre: con el
 * diseño de fabrica (Turnos 8 × 12, Video 4 × 12) la sala se ve como antes.
 */
function CuadriculaDelTelevisor({ pantalla, fondo, children }: { pantalla: PantallaDelTelevisor; fondo: string; children: ReactNode }) {
  const { diseno } = pantalla
  // De publicidad (SPEC-38): nunca Turnos, aunque llegara visible.
  const conTurnos = diseno.turnos.visible && !pantalla.publicidad
  return (
    <div
      className={cn(
        'relative z-10 grid min-h-0 flex-1 gap-[1.6vmin] px-[1.8vmin] pb-[2vmin]',
        diseno.encabezado ? 'pt-[1vmin]' : 'pt-[2vmin]',
      )}
      style={{ gridTemplateColumns: 'repeat(12, minmax(0, 1fr))', gridTemplateRows: 'repeat(12, minmax(0, 1fr))' }}
    >
      {conTurnos ? (
        <div className="flex min-h-0 min-w-0" style={areaDeLaCuadricula(diseno.turnos)}>
          <TarjetaDeTurnos className="h-full w-full">{children}</TarjetaDeTurnos>
        </div>
      ) : null}
      {diseno.video.visible ? (
        <div className="flex min-h-0 min-w-0" style={areaDeLaCuadricula(diseno.video)}>
          {pantalla.videos.length ? (
            <SeccionDeVideo videos={pantalla.videos} sinSonido={pantalla.videoSinSonido} />
          ) : (
            <PanelInstitucional ruta={fondo} className="h-full w-full" />
          )}
        </div>
      ) : null}
      {diseno.imagenes.visible ? (
        <div className="flex min-h-0 min-w-0" style={areaDeLaCuadricula(diseno.imagenes)}>
          <SeccionDeImagenes imagenes={pantalla.imagenes} segundos={pantalla.segundosPorImagen} />
        </div>
      ) : null}
    </div>
  )
}

/** El lienzo: mide la pantalla entera, porque la letra se calcula contra ella. */
function Pantalla({ children }: { children: (pantalla: Espacio) => ReactNode }) {
  const [pantalla, medir] = useEspacioMedido()
  return (
    <main ref={medir} data-pantalla-tv className="relative flex h-screen flex-col overflow-hidden text-slate-900">
      <FondoDeLaSala />
      {children(pantalla)}
    </main>
  )
}

type TablaProps = {
  filas: CasillaPantalla[]
  /** Todos los puestos del dia, libres incluidos: con ellos se miden los anchos (ver arriba). */
  referencia: CasillaPantalla[]
  columnas: ColumnaCartelera[]
  abreviaturas: Abreviatura[]
  pantalla: Espacio
  resaltes: Resaltes
  mensajeSinLlamados: string
}

/**
 * SE AJUSTA A CUALQUIER TELEVISOR Y A CUALQUIER JUEGO DE COLUMNAS. Con el
 * hueco real se decide la letra, el ancho de cada columna, el alto de fila,
 * cuantas filas admite un bloque y, como ultimo recurso, las paginas.
 */
function Tabla({ filas, referencia, columnas, abreviaturas, pantalla, resaltes, mensajeSinLlamados }: TablaProps) {
  const resaltado = resaltes.ultimo
  const [hueco, medirHueco] = useEspacioMedido()
  // El relleno de cada tarjeta de columna, alrededor de sus filas.
  const relleno = Math.max(8, Math.round(ladoCorto(pantalla) * 0.01))
  const aMedir = useMemo(
    () =>
      columnas.map((columna) => ({
        forma: CAMPOS[columna.campo].forma,
        titulo: columna.titulo,
        reservaEm: CAMPOS[columna.campo].reservaEm,
        // El medico se mide con los del dia (los de `referencia`), no con un hueco fijo.
        minimoEm: CAMPOS[columna.campo].minimoEm,
        adornoEm: adornoDeColumna(columna.campo, columnas),
        textos: textosParaMedir(columna.campo, referencia, abreviaturas, columna),
      })),
    [columnas, referencia, abreviaturas],
  )
  // El espacio sin el relleno de las (hasta dos) tarjetas: el plan reparte el
  // resto entre encabezado, filas y la separacion entre columnas.
  const plan = useMemo(
    () => planDeCartelera({ ancho: hueco.ancho - 4 * relleno, alto: hueco.alto - 2 * relleno }, aMedir, filas.length, pantalla),
    [hueco, relleno, aMedir, filas.length, pantalla],
  )
  const paginas = plan.paginas
  const indiceResaltado = filas.findIndex((casilla) => claveDeCasilla(casilla) === resaltado)
  const numero = usePaginaRotativa(
    paginas,
    resaltado && indiceResaltado >= 0 ? { clave: resaltado, pagina: Math.floor(indiceResaltado / plan.porPagina), vez: resaltes.contador } : null,
  )
  const visibles = filas.slice(numero * plan.porPagina, (numero + 1) * plan.porPagina)
  // Equilibradas: la izquierda se llena primero con su mitad (o una mas) y la
  // derecha lleva el resto (ver `planDeCartelera`).
  const bloques = Array.from({ length: Math.max(1, plan.bloques) }, (_, i) =>
    visibles.slice(i * plan.filasPorBloque, (i + 1) * plan.filasPorBloque),
  )
  /*
   * LA COLUMNA UNICA, CENTRADA. Se centra con un margen (y no con
   * `justify-center`) para que, al partirse la tabla en dos, la primera
   * columna se DESLICE a la izquierda mientras se encoge, en vez de saltar; la
   * segunda entra deslizandose desde la derecha (`entra-bloque-tv`). Las filas
   * conservan su clave durante el cambio: ningun turno se pierde ni se repite.
   */
  // Tarjetas (tercera imagen del dueño): cada columna de turnos llena su parte del ancho.
  const anchoTarjeta = Math.max(0, Math.floor((hueco.ancho - (bloques.length - 1) * plan.separacionBloques) / bloques.length))
  const margen = 0
  // Sin medir aun, el plan saldria de un espacio supuesto: mejor un instante en blanco que filas mal
  // repartidas. Invisible y no oculta, porque el hueco tiene que seguir midiendose.
  const medida = hueco.ancho > 0 && pantalla.ancho > 0

  return (
    <section ref={medirHueco} className={cn('relative h-full w-full min-w-0', !medida && 'invisible')}>
      <div className="relative flex items-start" style={{ gap: plan.separacionBloques }}>
        {bloques.map((filasDelBloque, i) => (
          <Bloque key={i} plan={plan} relleno={relleno} ancho={anchoTarjeta} margen={i === 0 ? margen : 0} entra={i > 0}>
            {filasDelBloque.length > 0 ? (
              filasDelBloque.map((casilla) => (
                <div key={claveDeCasilla(casilla)} style={{ height: plan.altoFila }}>
                  <FilaCartelera
                    casilla={casilla}
                    columnas={columnas}
                    abreviaturas={abreviaturas}
                    plan={plan}
                    ancho={anchoTarjeta - 2 * relleno}
                    destacada={resaltes.resaltados.has(claveDeCasilla(casilla))}
                    resaltada={resaltes.resaltados.has(claveDeCasilla(casilla))}
                    nueva={resaltes.nuevos.has(claveDeCasilla(casilla))}
                  />
                </div>
              ))
            ) : (
              // Sin llamados: un aviso grande y centrado, que se lee desde la sala.
              <div className="flex min-h-[26vmin] flex-col items-center justify-center gap-[1.6vmin] px-8 text-center">
                <span aria-hidden className="grid h-[7vmin] w-[7vmin] place-items-center rounded-full bg-[#EFF5FD] text-[#1B5FC1]">
                  <Megaphone size="55%" weight="duotone" />
                </span>
                <p className="text-[clamp(1.1rem,2.8vmin,2rem)] font-semibold tracking-[-0.01em] text-slate-700">{mensajeSinLlamados}</p>
              </div>
            )}
          </Bloque>
        ))}
      </div>
      <IndicadorDePagina actual={numero} total={paginas} />
    </section>
  )
}

/**
 * Una tarjeta de tabla: encabezado azul y sus filas. Todas las tarjetas miden
 * lo mismo a lo ancho y llevan las mismas columnas: son una sola tabla partida.
 */
function Bloque({
  plan,
  relleno,
  ancho,
  margen,
  entra,
  children,
}: {
  plan: PlanDeCartelera
  relleno: number
  /** El ancho de la columna de tarjetas, en pixeles. */
  ancho: number
  /** Margen izquierdo: centra la columna unica y se anima al partirse la tabla. */
  margen: number
  /** La segunda columna, que entra deslizandose al aparecer. */
  entra: boolean
  children: ReactNode
}) {
  return (
    <div
      className={cn(
        // Sin tarjeta propia (SPEC-24): la tarjeta es "Turnos en atencion", que los envuelve.
        'shrink-0',
        'transition-[margin,width] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]',
        entra && 'entra-bloque-tv',
      )}
      style={{ width: ancho, marginLeft: margen }}
    >
      <div className="flex flex-col" style={{ padding: relleno, gap: plan.separacionFilas }}>
        {children}
      </div>
    </div>
  )
}
