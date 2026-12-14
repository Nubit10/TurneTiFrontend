"use client";

/**
 * Estadisticas (SPEC-33): "¿como esta funcionando la atencion?". Solo
 * consulta, contra `GET /api/statistics` (SPEC-29 del Backend): cuanto espera
 * la gente, cuanto dura la consulta, cuantos citados no llegan, que servicio o
 * medico se atrasa y a que horas se llena la sala.
 *
 * Sin canal en vivo: recarga al cambiar un filtro (con retraso) y, con "Hoy",
 * cada 60 s mientras la pestaña esta a la vista. El Backend frena a 60
 * consultas por minuto: un 429 espera su `Retry-After` y reintenta UNA vez.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CalendarBlank,
  ChartBar,
  WarningCircle,
  CheckCircle,
  Ticket,
  UserMinus,
  UsersThree,
} from "@phosphor-icons/react/dist/ssr";
import { Card } from "@/components/ui/Card";
import EmptyState from "@/components/ui/EmptyState";
import {
  TarjetaIndicador,
  TONOS_INDICADOR,
} from "@/components/ui/TarjetaIndicador";
import { Campo, Entrada, Seleccion } from "@/components/admin/Campos";
import { SeleccionConBuscador } from "@/components/admin/SeleccionConBuscador";
import { SelectorDePeriodo } from "@/components/admin/SelectorDePeriodo";
import { opcionesDelSelector } from "@/lib/opciones-con-buscador";
import {
  profesionalesDelFiltro,
  profesionalSigueEnLaLista,
} from "@/lib/reportes/por-profesional";
import {
  periodoEnPalabras,
  rangoDePeriodo,
  type Periodo,
} from "@/lib/reportes/resumen";
import {
  ErrorApi,
  esCancelacion,
  hoyEnColombia,
  mensajeDeError,
  pedir,
} from "@/lib/api/cliente";
import {
  useCatalogosDeTurnos,
  useUltimaPeticion,
  useValorConRetraso,
} from "@/lib/hooks";
import { esFechaValida } from "@/lib/turnos/tiempo";
import {
  consultaDeEstadisticas,
  estadisticasDesdeElBackend,
  textoDePorcentaje,
  type Estadisticas,
} from "@/lib/estadisticas/backend";
import { cn } from "@/lib/ui";
import { GraficaPorDia, GraficaPorHora } from "./Graficas";
import {
  AvisoSuave,
  QUE_MIDE,
  TablaDeIndicadores,
  TablaDeVentanilla,
  TarjetaDeTiempo,
} from "./PiezasDeEstadisticas";

type Filtros = {
  desde: string;
  hasta: string;
  servicioId: string;
  profesionalId: string;
};

/** "Hoy" se relee sola cada tanto (como mucho cada 30-60 s, pide el Backend). */
const MS_RELECTURA_DE_HOY = 60_000;
/** Tope de espera tras un 429 sin `Retry-After` legible. */
const MS_ESPERA_429 = 10_000;

const esperar = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolver, rechazar) => {
    const t = setTimeout(resolver, ms);
    signal.addEventListener("abort", () => {
      clearTimeout(t);
      rechazar(new DOMException("cancelada", "AbortError"));
    });
  });

export default function EstadisticasClient() {
  const [periodo, setPeriodo] = useState<Periodo>("hoy");
  const [filtros, setFiltros] = useState<Filtros>(() => {
    const hoy = hoyEnColombia();
    return { desde: hoy, hasta: hoy, servicioId: "", profesionalId: "" };
  });
  const [datos, setDatos] = useState<Estadisticas | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [buscando, setBuscando] = useState(true);
  const {
    servicios,
    profesionales,
    fallo: falloCatalogos,
  } = useCatalogosDeTurnos();
  const consultas = useUltimaPeticion();

  const opcionesDeProfesional = useMemo(
    () =>
      opcionesDelSelector(
        profesionalesDelFiltro(profesionales, servicios, filtros.servicioId),
      ),
    [profesionales, servicios, filtros.servicioId],
  );

  const buscar = useCallback(
    async (activos: Filtros, enSilencio = false) => {
      const consulta = consultas.iniciar();
      if (!enSilencio) setBuscando(true);
      const url = consultaDeEstadisticas(activos);
      try {
        let respuesta: unknown;
        try {
          respuesta = await pedir<unknown>(url, { signal: consulta.signal });
        } catch (e) {
          if (!(e instanceof ErrorApi) || e.status !== 429) throw e;
          // Demasiadas consultas: espera lo que pide el servidor y prueba una vez mas.
          await esperar(
            (e.reintentarEnSegundos ?? MS_ESPERA_429 / 1000) * 1000,
            consulta.signal,
          );
          respuesta = await pedir<unknown>(url, { signal: consulta.signal });
        }
        if (!consulta.esVigente()) return;
        setDatos(estadisticasDesdeElBackend(respuesta));
        setError(null);
      } catch (e) {
        if (!consulta.esVigente() || esCancelacion(e)) return;
        // Una relectura de fondo que falla no borra lo que ya se ve.
        if (enSilencio) return;
        setDatos(null);
        setError(
          mensajeDeError(e) ?? "No se pudieron cargar las estadísticas.",
        );
      } finally {
        if (consulta.esVigente()) setBuscando(false);
      }
    },
    [consultas],
  );

  const filtrosDiferidos = useValorConRetraso(filtros);
  useEffect(() => {
    if (filtrosDiferidos.desde > filtrosDiferidos.hasta) return;
    void buscar(filtrosDiferidos);
  }, [buscar, filtrosDiferidos]);

  // "Hoy" se mueve mientras se mira: se relee en silencio, solo con la pestaña a la vista.
  const esHoy =
    filtrosDiferidos.desde === filtrosDiferidos.hasta &&
    filtrosDiferidos.hasta === hoyEnColombia();
  useEffect(() => {
    if (!esHoy) return;
    const id = setInterval(() => {
      if (document.visibilityState === "visible")
        void buscar(filtrosDiferidos, true);
    }, MS_RELECTURA_DE_HOY);
    return () => clearInterval(id);
  }, [esHoy, buscar, filtrosDiferidos]);

  function elegirPeriodo(valor: Periodo) {
    setPeriodo(valor);
    if (valor === "personalizado") return;
    const { desde, hasta } = rangoDePeriodo(valor, hoyEnColombia());
    setFiltros((f) => ({ ...f, desde, hasta }));
  }

  function cambiarFecha(campo: "desde" | "hasta", valor: string) {
    if (esFechaValida(valor)) setFiltros((f) => ({ ...f, [campo]: valor }));
  }

  function elegirServicio(servicioId: string) {
    const lista = profesionalesDelFiltro(profesionales, servicios, servicioId);
    setFiltros((f) => ({
      ...f,
      servicioId,
      profesionalId: profesionalSigueEnLaLista(f.profesionalId, lista)
        ? f.profesionalId
        : "",
    }));
  }

  const rangoValido = filtros.desde <= filtros.hasta;

  return (
    <div className="space-y-5">
      {falloCatalogos ? (
        <AvisoSuave>
          No se pudieron cargar los servicios y profesionales para los filtros.
          Se sigue intentando solo.
        </AvisoSuave>
      ) : null}

      <Card>
        <div className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
          <div className="min-w-0 space-y-3">
            <p className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <CalendarBlank size={16} className="text-slate-400" />
              Periodo
            </p>
            <SelectorDePeriodo
              valor={periodo}
              alElegir={elegirPeriodo}
              etiqueta="Periodo de las estadísticas"
            />
            {periodo === "personalizado" ? (
              <div className="grid max-w-md grid-cols-2 gap-3 pt-1">
                <Campo etiqueta="Desde">
                  <Entrada
                    type="date"
                    value={filtros.desde}
                    max={filtros.hasta}
                    onChange={(e) => cambiarFecha("desde", e.target.value)}
                  />
                </Campo>
                <Campo etiqueta="Hasta">
                  <Entrada
                    type="date"
                    value={filtros.hasta}
                    min={filtros.desde}
                    onChange={(e) => cambiarFecha("hasta", e.target.value)}
                  />
                </Campo>
              </div>
            ) : null}
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:w-[32rem]">
            <Campo etiqueta="Servicio">
              <Seleccion
                value={filtros.servicioId}
                onChange={(e) => elegirServicio(e.target.value)}
              >
                <option value="">Todos los servicios</option>
                {servicios.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nombre}
                  </option>
                ))}
              </Seleccion>
            </Campo>
            <SeleccionConBuscador
              etiqueta="Profesional"
              valor={filtros.profesionalId}
              opciones={opcionesDeProfesional}
              textoTodos="Todos los profesionales"
              textoDeBusqueda="Escribe el nombre del médico…"
              alElegir={(profesionalId) =>
                setFiltros((f) => ({ ...f, profesionalId }))
              }
            />
          </div>
        </div>
        {rangoValido ? (
          <p className="mt-4 text-sm font-medium text-slate-500">
            {periodoEnPalabras(filtros.desde, filtros.hasta)}
          </p>
        ) : (
          <p className="mt-4 text-sm font-semibold text-rose-600">
            La fecha inicial no puede ser posterior a la final.
          </p>
        )}
      </Card>

      {error ? (
        <Card>
          <div role="alert">
            <EmptyState
              icon={WarningCircle}
              title="No se pudieron cargar las estadísticas"
              description={error}
            />
          </div>
        </Card>
      ) : !datos ? (
        <Card>
          <p className="text-sm text-slate-500">Cargando estadísticas…</p>
        </Card>
      ) : (
        <>
          <ResumenDelPeriodo datos={datos} buscando={buscando} />
        </>
      )}
    </div>
  );
}

function ResumenDelPeriodo({
  datos,
  buscando,
}: {
  datos: Estadisticas;
  buscando: boolean;
}) {
  const { total } = datos;
  return (
    <>
      <section
        aria-label="Indicadores del periodo"
        className={cn(
          "grid gap-4 sm:grid-cols-2 xl:grid-cols-4",
          buscando && "opacity-60",
        )}
      >
        <TarjetaIndicador
          icono={Ticket}
          etiqueta="Turnos"
          valor={total.turnos}
          detalle={
            total.pendientes > 0
              ? `${total.pendientes} aún en la sala`
              : "Sin contar los cancelados"
          }
          tono={TONOS_INDICADOR.acento}
        />
        <TarjetaIndicador
          icono={CheckCircle}
          etiqueta="Atendidos"
          valor={total.atendidos}
          detalle={`${textoDePorcentaje(total.atendidosPct)} de los que se llamaron`}
          tono={TONOS_INDICADOR.verde}
        />
        <TarjetaIndicador
          icono={UserMinus}
          etiqueta="Ausentes"
          valor={total.ausentes}
          detalle="Llegaron y no respondieron al llamado"
          tono={TONOS_INDICADOR.ambar}
        />
        <TarjetaIndicador
          icono={UsersThree}
          etiqueta="Inasistencia"
          valor={textoDePorcentaje(total.inasistenciaPct)}
          detalle={`${total.inasistencias} de ${total.citas} citados no llegaron`}
          tono={TONOS_INDICADOR.rojo}
        />
      </section>

      <section
        aria-label="Tiempos"
        className={cn("grid gap-4 sm:grid-cols-2", buscando && "opacity-60")}
      >
        <TarjetaDeTiempo
          titulo="Espera"
          tiempo={total.espera}
          ayuda={QUE_MIDE.espera}
          verbo="esperaron"
        />
        <TarjetaDeTiempo
          titulo="Atención"
          tiempo={total.atencion}
          ayuda={QUE_MIDE.atencion}
          verbo="se atendieron en"
        />
      </section>

      {total.sinConfirmar > 0 ? (
        <AvisoSuave>
          {total.sinConfirmar === 1
            ? "1 atención no se confirmó: el tiempo de atención no la incluye."
            : `${total.sinConfirmar} atenciones no se confirmaron: el tiempo de atención no las incluye.`}
        </AvisoSuave>
      ) : null}

      {datos.porDia.length > 1 ? (
        <GraficaPorDia dias={datos.porDia} cargando={buscando} />
      ) : null}
      {datos.porHora.length > 0 ? (
        <GraficaPorHora horas={datos.porHora} cargando={buscando} />
      ) : null}

      {total.turnos === 0 && total.citas === 0 ? (
        <Card>
          <EmptyState
            icon={ChartBar}
            title="Sin movimiento"
            description="No hay turnos ni citas en el periodo y los filtros elegidos."
          />
        </Card>
      ) : null}

      {datos.porServicio.length > 0 ? (
        <TablaDeIndicadores
          titulo="Por servicio"
          primera="Servicio"
          filas={datos.porServicio}
          cargando={buscando}
        />
      ) : null}
      {datos.porProfesional.length > 0 ? (
        <TablaDeIndicadores
          titulo="Por profesional"
          primera="Profesional"
          filas={datos.porProfesional}
          cargando={buscando}
        />
      ) : null}
      {datos.porVentanilla.length > 0 ? (
        <TablaDeVentanilla filas={datos.porVentanilla} cargando={buscando} />
      ) : null}
    </>
  );
}
