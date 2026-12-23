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
 * CADA TURNO ES UNA TARJETA y la letra del nombre es la misma en todas, la mayor
 * que quepa. Con uno o dos, compactas y centradas; hasta 5, una columna; con
 * mas, dos, repartidas por mitades (10 = 5 + 5, 12 = 6 + 6). Donde se parte
 * depende del diseño de la pantalla (ver `planDeTarjetas`). Se muestran TODOS los
 * pacientes en atencion y, como ultimo recurso, rotan en paginas.
 *
 * No consulta nada ni calcula turnos: solo acomoda las casillas.
 */
import { useMemo, type ReactNode } from 'react'
import { Megaphone } from '@phosphor-icons/react/dist/ssr'
import { claveDeCasilla } from '@/lib/turnos/casillas'
import { columnasActivas, normalizarAbreviaturas, normalizarColumnas, type Abreviatura, type ColumnaCartelera } from '@/lib/turnos/columnas-cartelera'
import { conNombresDePantalla } from '@/lib/turnos/nombre-consultorio'
import { filasDeCartelera, type Resaltes } from '@/lib/turnos/pantalla-tv'
import { ladoCorto, type Espacio } from '@/lib/turnos/legibilidad-pantalla'
import { planDeTarjetas } from '@/lib/turnos/distribucion-tarjetas'
import type { CasillaPantalla, ConfiguracionSistema } from '@/lib/turnos/types'
import { cn } from '@/lib/ui'
import { useEspacioMedido, usePaginaRotativa } from './useDistribucion'
import IndicadorDePagina from './IndicadorDePagina'
import { IndicadorConexion } from '@/components/ui/IndicadorConexion'
import type { EstadoConexionEnVivo } from '@/lib/hooks'
import { CabeceraCartelera, FondoDeLaSala, PanelInstitucional, TarjetaDeTurnos } from './MarcoCartelera'
import { FilaCartelera, textosDeLaTarjeta } from './FilaCartelera'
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
  /**
   * Dentro de otra pagina, en pequeño (Ajustes, SPEC-59): llena su caja en vez de
   * la ventana y no cambia el tamaño de letra de la pagina.
   */
  enMiniatura?: boolean
}

export default function Cartelera({ pantallaDelTelevisor, casillas: recibidas, configuracion, resaltes, hora, conexion, controles, mensajeSinLlamados, enMiniatura = false }: CarteleraProps) {
  // El consultorio partido en lugar y numero: solo lo que se pinta.
  const casillas = useMemo(() => conNombresDePantalla(recibidas, 'cartelera'), [recibidas])
  /*
   * TODOS los consultorios con turno en curso, del llamado mas reciente al mas
   * antiguo (ver `filasDeCartelera`): con muchas filas se reparten en bloques
   * y la letra se ajusta, en vez de esconder a nadie.
   */
  const { filas } = useMemo(() => filasDeCartelera(casillas), [casillas])
  /*
   * La FRANJA de cada tarjeta se mide con todos los consultorios del dia (los
   * libres tambien vienen en `casillas`), no solo con los que llaman: asi el
   * lugar y la especialidad mas largos tienen su sitio desde la primera hora y
   * la cartelera no se rearma cuando llama un consultorio de nombre mas largo.
   */
  const referencia = casillas.length >= filas.length ? casillas : filas
  // Validadas otra vez aqui: un televisor con una version vieja en cache o una
  // respuesta sin estos campos arranca con las de partida, no en blanco.
  const columnas = useMemo(() => columnasActivas(normalizarColumnas(configuracion.columnasCartelera)), [configuracion.columnasCartelera])
  const abreviaturas = useMemo(() => normalizarAbreviaturas(configuracion.abreviaturas), [configuracion.abreviaturas])

  return (
    <Pantalla enMiniatura={enMiniatura}>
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
function Pantalla({ enMiniatura, children }: { enMiniatura: boolean; children: (pantalla: Espacio) => ReactNode }) {
  const [pantalla, medir] = useEspacioMedido()
  if (enMiniatura) {
    // Sin `data-pantalla-tv`: esa marca agranda la letra de TODA la pagina (globals.css).
    return (
      <div ref={medir} className="relative flex h-full w-full flex-col overflow-hidden text-slate-900">
        <FondoDeLaSala />
        {children(pantalla)}
      </div>
    )
  }
  return (
    <main ref={medir} data-pantalla-tv className="relative flex h-screen flex-col overflow-hidden text-slate-900">
      <FondoDeLaSala />
      {children(pantalla)}
    </main>
  )
}

type TablaProps = {
  filas: CasillaPantalla[]
  /** Todos los puestos del dia, libres incluidos: con ellos se mide la franja (ver arriba). */
  referencia: CasillaPantalla[]
  columnas: ColumnaCartelera[]
  abreviaturas: Abreviatura[]
  pantalla: Espacio
  resaltes: Resaltes
  mensajeSinLlamados: string
}

/**
 * SE AJUSTA A CUALQUIER TELEVISOR Y A CUALQUIER JUEGO DE COLUMNAS. Con el
 * hueco real se decide la letra, el tamaño de cada tarjeta, cuantas columnas
 * hay y, como ultimo recurso, las paginas (ver `planDeTarjetas`).
 */
function Tabla({ filas, referencia, columnas, abreviaturas, pantalla, resaltes, mensajeSinLlamados }: TablaProps) {
  const resaltado = resaltes.ultimo
  const [hueco, medirHueco] = useEspacioMedido()
  // El aire entre las tarjetas y el borde del panel blanco.
  const relleno = Math.max(8, Math.round(ladoCorto(pantalla) * 0.013))
  const tarjetas = useMemo(
    () => filas.map((casilla) => ({ clave: claveDeCasilla(casilla), textos: textosDeLaTarjeta(casilla, columnas, abreviaturas) })),
    [filas, columnas, abreviaturas],
  )
  const deReferencia = useMemo(() => referencia.map((casilla) => textosDeLaTarjeta(casilla, columnas, abreviaturas)), [referencia, columnas, abreviaturas])
  const plan = useMemo(
    () => planDeTarjetas({ ancho: hueco.ancho - 2 * relleno, alto: hueco.alto - 2 * relleno }, tarjetas.map((t) => t.textos), deReferencia, pantalla),
    [hueco, relleno, tarjetas, deReferencia, pantalla],
  )
  const paginas = plan.paginas
  const indiceResaltado = tarjetas.findIndex((tarjeta) => tarjeta.clave === resaltado)
  const numero = usePaginaRotativa(
    paginas,
    resaltado && indiceResaltado >= 0 ? { clave: resaltado, pagina: Math.floor(indiceResaltado / plan.porPagina), vez: resaltes.contador } : null,
  )
  const visibles = tarjetas.slice(numero * plan.porPagina, (numero + 1) * plan.porPagina)
  // La izquierda se llena primero, de arriba abajo, y la derecha lleva el resto.
  // Con un numero impar la ultima va debajo de las dos, a todo lo ancho: el orden
  // se conserva y no queda un hueco (ver `planDeTarjetas`).
  const { anchoDeLaUltima } = plan
  const ultima = anchoDeLaUltima ? visibles.at(-1) : undefined
  const filasDelBloque = ultima ? plan.filasPorBloque - 1 : plan.filasPorBloque
  const enColumnas = ultima ? visibles.slice(0, -1) : visibles
  const bloques = Array.from({ length: plan.bloques }, (_, i) => enColumnas.slice(i * filasDelBloque, (i + 1) * filasDelBloque))
  const pintar = ({ clave, textos }: (typeof tarjetas)[number], ancho = plan.anchoTarjeta) => (
    <div key={clave} style={{ height: plan.altoTarjeta, width: ancho }}>
      <FilaCartelera
        textos={textos}
        plan={ancho === plan.anchoTarjeta ? plan : { ...plan, anchoTarjeta: ancho }}
        destacada={resaltes.resaltados.has(clave)}
        resaltada={resaltes.resaltados.has(clave)}
        nueva={resaltes.nuevos.has(clave)}
      />
    </div>
  )
  // Sin medir aun, el plan saldria de un espacio supuesto: mejor un instante en blanco que filas mal
  // repartidas. Transparente y no oculta, porque el hueco tiene que seguir midiendose; y no
  // `invisible`, que se hereda: con «reducir movimiento» cada texto volvia un cuadro despues que
  // su caja y las tarjetas salian un instante sin nombre.
  const medida = hueco.ancho > 0 && pantalla.ancho > 0

  return (
    <section ref={medirHueco} className={cn('relative h-full w-full min-w-0', !medida && 'opacity-0')}>
      {filas.length > 0 ? (
        // Si sobra alto (una pantalla vertical con pocos turnos), al medio. Con paginas, siempre arriba, para que no salten.
        <div className="flex h-full flex-col" style={{ padding: relleno, justifyContent: paginas > 1 ? 'flex-start' : 'center' }}>
          <div className="flex items-start" style={{ gap: plan.separacionBloques }}>
            {bloques.map((tarjetasDelBloque, i) => (
              // Las dos columnas miden lo mismo; la segunda entra deslizandose desde la derecha.
              <div key={i} className={cn('flex shrink-0 flex-col', i > 0 && 'entra-bloque-tv')} style={{ width: plan.anchoTarjeta, gap: plan.separacionFilas }}>
                {tarjetasDelBloque.map((tarjeta) => pintar(tarjeta))}
              </div>
            ))}
          </div>
          {ultima && anchoDeLaUltima ? <div style={{ marginTop: plan.separacionFilas }}>{pintar(ultima, anchoDeLaUltima)}</div> : null}
        </div>
      ) : (
        // Sin llamados: un aviso grande y centrado, que se lee desde la sala.
        <div className="flex h-full flex-col items-center justify-center gap-[1.6vmin] px-8 text-center">
          <span aria-hidden className="grid h-[7vmin] w-[7vmin] place-items-center rounded-full bg-[#EFF5FD] text-[#1B5FC1]">
            <Megaphone size="55%" weight="duotone" />
          </span>
          <p className="text-[clamp(1.1rem,2.8vmin,2rem)] font-semibold tracking-[-0.01em] text-slate-700">{mensajeSinLlamados}</p>
        </div>
      )}
      <IndicadorDePagina actual={numero} total={paginas} />
    </section>
  )
}
