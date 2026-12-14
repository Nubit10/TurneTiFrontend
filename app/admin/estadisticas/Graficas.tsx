"use client";

/**
 * Graficas de Estadisticas (SPEC-33), en SVG propio: el proyecto no trae una
 * libreria de graficas y estas dos no la justifican.
 *
 * UN SOLO EJE POR GRAFICA. "Turnos y atendidos" (conteos) y "Espera promedio"
 * (minutos) van en dos graficas apiladas con el mismo eje de dias, en vez de
 * un segundo eje Y: con dos escalas en la misma caja, el cruce de las lineas
 * no significa nada y se lee como si significara.
 *
 * Cada dia y cada hora tiene una zona de toque mas ancha que la marca, con su
 * cuadro de detalle al pasar el mouse o con el foco del teclado.
 */
import { useState } from "react";
import { Card, CardHeader, CardTitle } from "@/components/ui/Card";
import {
  textoDeMinutos,
  type Dia,
  type Hora,
} from "@/lib/estadisticas/backend";
import { cn } from "@/lib/ui";

const ANCHO = 640;
const MARGEN = { arriba: 16, derecha: 12, abajo: 26, izquierda: 36 };

/** Un tope "redondo" para el eje (1, 2, 5, 10, 20, 50...) y sus 4 rayas. */
function escala(maximo: number): { tope: number; rayas: number[] } {
  if (maximo <= 0) return { tope: 4, rayas: [0, 1, 2, 3, 4] };
  const paso0 = maximo / 4;
  const potencia = 10 ** Math.floor(Math.log10(paso0));
  const paso =
    [1, 2, 2.5, 5, 10].map((m) => m * potencia).find((p) => p >= paso0) ??
    10 * potencia;
  const tope = paso * Math.ceil(maximo / paso);
  const rayas: number[] = [];
  for (let v = 0; v <= tope + 1e-9; v += paso)
    rayas.push(Math.round(v * 10) / 10);
  return { tope, rayas };
}

const diaCorto = (fecha: string) =>
  new Intl.DateTimeFormat("es-CO", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(`${fecha}T12:00:00Z`));

function Leyenda({ series }: { series: { nombre: string; clase: string }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
      {series.map((s) => (
        <li key={s.nombre} className="flex items-center gap-1.5">
          <span className={cn("h-0.5 w-4 rounded-full", s.clase)} aria-hidden />
          {s.nombre}
        </li>
      ))}
    </ul>
  );
}

function Rejilla({
  rayas,
  y,
  ancho,
}: {
  rayas: number[];
  y: (v: number) => number;
  ancho: number;
}) {
  return (
    <g>
      {rayas.map((v) => (
        <g key={v}>
          <line
            x1={MARGEN.izquierda}
            x2={ancho - MARGEN.derecha}
            y1={y(v)}
            y2={y(v)}
            className="stroke-slate-200"
            strokeWidth={1}
          />
          <text
            x={MARGEN.izquierda - 6}
            y={y(v)}
            dy="0.32em"
            textAnchor="end"
            className="fill-slate-500 text-[10px] tabular-nums"
          >
            {v.toLocaleString("es-CO")}
          </text>
        </g>
      ))}
    </g>
  );
}

/** Una linea con huecos donde el valor es null (un dia sin datos no es 0). */
function trazo(puntos: { x: number; y: number | null }[]): string {
  let d = "";
  let abierto = false;
  for (const p of puntos) {
    if (p.y === null) {
      abierto = false;
      continue;
    }
    d += `${abierto ? "L" : "M"}${p.x.toFixed(1)},${p.y.toFixed(1)}`;
    abierto = true;
  }
  return d;
}

function LineasPorDia({
  dias,
  alto,
  series,
  detalle,
  etiqueta,
}: {
  dias: Dia[];
  alto: number;
  series: {
    nombre: string;
    valor: (d: Dia) => number | null;
    trazo: string;
    punto: string;
  }[];
  detalle: (d: Dia) => string;
  etiqueta: string;
}) {
  const [activo, setActivo] = useState<number | null>(null);
  const maximo = Math.max(
    0,
    ...dias.flatMap((d) => series.map((s) => s.valor(d) ?? 0)),
  );
  const { tope, rayas } = escala(maximo);
  const anchoUtil = ANCHO - MARGEN.izquierda - MARGEN.derecha;
  const paso = dias.length > 1 ? anchoUtil / (dias.length - 1) : 0;
  const x = (i: number) => MARGEN.izquierda + i * paso;
  const y = (v: number) =>
    alto - MARGEN.abajo - (v / tope) * (alto - MARGEN.arriba - MARGEN.abajo);
  // Como mucho ~10 fechas abajo: con 92 dias, una de cada 10.
  const cadaCuanto = Math.max(1, Math.ceil(dias.length / 10));

  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${ANCHO} ${alto}`}
        className="h-auto w-full"
        role="img"
        aria-label={etiqueta}
      >
        <Rejilla rayas={rayas} y={y} ancho={ANCHO} />
        {dias.map((d, i) =>
          i % cadaCuanto === 0 ? (
            <text
              key={d.fecha}
              x={x(i)}
              y={alto - 8}
              textAnchor="middle"
              className="fill-slate-500 text-[10px]"
            >
              {diaCorto(d.fecha)}
            </text>
          ) : null,
        )}
        {activo !== null ? (
          <line
            x1={x(activo)}
            x2={x(activo)}
            y1={MARGEN.arriba}
            y2={alto - MARGEN.abajo}
            className="stroke-slate-300"
            strokeWidth={1}
          />
        ) : null}
        {series.map((s) => (
          <path
            key={s.nombre}
            d={trazo(
              dias.map((d, i) => ({
                x: x(i),
                y: s.valor(d) === null ? null : y(s.valor(d) as number),
              })),
            )}
            fill="none"
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
            className={s.trazo}
          />
        ))}
        {activo !== null
          ? series.map((s) => {
              const v = s.valor(dias[activo]);
              return v === null ? null : (
                <circle
                  key={s.nombre}
                  cx={x(activo)}
                  cy={y(v)}
                  r={4}
                  strokeWidth={2}
                  className={cn("stroke-white", s.punto)}
                />
              );
            })
          : null}
        {dias.map((d, i) => (
          <rect
            key={d.fecha}
            x={x(i) - Math.max(paso, 8) / 2}
            y={MARGEN.arriba}
            width={Math.max(paso, 8)}
            height={alto - MARGEN.arriba - MARGEN.abajo}
            fill="transparent"
            tabIndex={0}
            aria-label={detalle(d)}
            onMouseEnter={() => setActivo(i)}
            onMouseLeave={() => setActivo(null)}
            onFocus={() => setActivo(i)}
            onBlur={() => setActivo(null)}
            className="outline-none"
          />
        ))}
      </svg>
      {activo !== null ? (
        <Globo
          izquierda={(x(activo) / ANCHO) * 100}
          texto={detalle(dias[activo])}
        />
      ) : null}
    </div>
  );
}

function Globo({ izquierda, texto }: { izquierda: number; texto: string }) {
  return (
    <div
      role="tooltip"
      className="pointer-events-none absolute top-0 z-10 max-w-[16rem] -translate-x-1/2 whitespace-pre-line rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 shadow-md"
      style={{ left: `${Math.min(85, Math.max(15, izquierda))}%` }}
    >
      {texto}
    </div>
  );
}

/** Turnos y atendidos por dia, y debajo la espera promedio. No sale con un solo dia. */
export function GraficaPorDia({
  dias,
  cargando,
}: {
  dias: Dia[];
  cargando: boolean;
}) {
  const detalle = (d: Dia) =>
    `${diaCorto(d.fecha)}\nTurnos: ${d.turnos} · Atendidos: ${d.atendidos}\nCitados que no llegaron: ${d.inasistencias}\nEspera promedio: ${textoDeMinutos(d.esperaPromedio)}`;
  return (
    <Card padded={false} className={cn(cargando && "opacity-60")}>
      <CardHeader className="flex-wrap items-center gap-3">
        <CardTitle>Turnos por día</CardTitle>
        <Leyenda
          series={[
            { nombre: "Turnos", clase: "bg-brand-600" },
            { nombre: "Atendidos", clase: "bg-emerald-600" },
          ]}
        />
      </CardHeader>
      <div className="space-y-4 px-4 pb-4 sm:px-6">
        <LineasPorDia
          dias={dias}
          alto={220}
          etiqueta="Turnos y atendidos por día"
          detalle={detalle}
          series={[
            {
              nombre: "Turnos",
              valor: (d) => d.turnos,
              trazo: "stroke-brand-600",
              punto: "fill-brand-600",
            },
            {
              nombre: "Atendidos",
              valor: (d) => d.atendidos,
              trazo: "stroke-emerald-600",
              punto: "fill-emerald-600",
            },
          ]}
        />
        <div>
          <p className="mb-1 text-xs font-medium text-slate-600">
            Espera promedio por día (min)
          </p>
          <LineasPorDia
            dias={dias}
            alto={140}
            etiqueta="Espera promedio por día, en minutos"
            detalle={detalle}
            series={[
              {
                nombre: "Espera",
                valor: (d) => d.esperaPromedio,
                trazo: "stroke-slate-500",
                punto: "fill-slate-500",
              },
            ]}
          />
        </div>
      </div>
    </Card>
  );
}

/** Llegadas por hora en barras, con la espera promedio encima de cada una. */
export function GraficaPorHora({
  horas,
  cargando,
}: {
  horas: Hora[];
  cargando: boolean;
}) {
  const [activa, setActiva] = useState<number | null>(null);
  const alto = 240;
  const arriba = MARGEN.arriba + 16; // sitio para la espera encima de la barra mas alta
  const { tope, rayas } = escala(Math.max(0, ...horas.map((h) => h.llegadas)));
  const anchoUtil = ANCHO - MARGEN.izquierda - MARGEN.derecha;
  const banda = anchoUtil / Math.max(1, horas.length);
  // Barra fina con aire entre una y otra (como mucho 36 px).
  const anchoBarra = Math.min(36, Math.max(4, banda - 6));
  const y = (v: number) =>
    alto - MARGEN.abajo - (v / tope) * (alto - arriba - MARGEN.abajo);
  const xCentro = (i: number) => MARGEN.izquierda + banda * i + banda / 2;
  const detalle = (h: Hora) =>
    `${h.hora}:00 – ${h.hora}:59\nLlegadas: ${h.llegadas}\nEspera promedio: ${textoDeMinutos(h.esperaPromedio)}`;

  return (
    <Card padded={false} className={cn(cargando && "opacity-60")}>
      <CardHeader>
        <div>
          <CardTitle>Llegadas por hora</CardTitle>
          <p className="mt-1 text-sm font-medium text-slate-500">
            Encima de cada barra, la espera promedio de quienes llegaron a esa
            hora.
          </p>
        </div>
      </CardHeader>
      <div className="relative px-4 pb-4 sm:px-6">
        <svg
          viewBox={`0 0 ${ANCHO} ${alto}`}
          className="h-auto w-full"
          role="img"
          aria-label="Llegadas por hora y espera promedio"
        >
          <Rejilla rayas={rayas} y={y} ancho={ANCHO} />
          {horas.map((h, i) => {
            const cx = xCentro(i);
            const tope = y(h.llegadas);
            const base = y(0);
            const altoBarra = base - tope;
            const radio = Math.min(4, altoBarra / 2, anchoBarra / 2);
            // Esquinas redondeadas solo arriba: la base queda plana sobre el eje.
            const d =
              altoBarra <= 0
                ? ""
                : `M${cx - anchoBarra / 2},${base}V${tope + radio}Q${cx - anchoBarra / 2},${tope} ${cx - anchoBarra / 2 + radio},${tope}H${cx + anchoBarra / 2 - radio}Q${cx + anchoBarra / 2},${tope} ${cx + anchoBarra / 2},${tope + radio}V${base}Z`;
            return (
              <g key={h.hora}>
                {d ? (
                  <path
                    d={d}
                    className={
                      activa === i ? "fill-brand-700" : "fill-brand-500"
                    }
                  />
                ) : null}
                {h.esperaPromedio !== null ? (
                  <text
                    x={cx}
                    y={tope - 5}
                    textAnchor="middle"
                    className="fill-slate-700 text-[10px] font-semibold tabular-nums"
                  >
                    {`${h.esperaPromedio.toLocaleString("es-CO", { maximumFractionDigits: 0 })}′`}
                  </text>
                ) : null}
                <text
                  x={cx}
                  y={alto - 8}
                  textAnchor="middle"
                  className="fill-slate-500 text-[10px] tabular-nums"
                >
                  {h.hora}
                </text>
                <rect
                  x={cx - banda / 2}
                  y={arriba - 16}
                  width={banda}
                  height={alto - arriba + 16 - MARGEN.abajo}
                  fill="transparent"
                  tabIndex={0}
                  aria-label={detalle(h)}
                  onMouseEnter={() => setActiva(i)}
                  onMouseLeave={() => setActiva(null)}
                  onFocus={() => setActiva(i)}
                  onBlur={() => setActiva(null)}
                  className="outline-none"
                />
              </g>
            );
          })}
        </svg>
        <p className="mt-1 text-xs text-slate-500">
          Hora del día (hora del negocio) · ′ = minutos de espera promedio
        </p>
        {activa !== null ? (
          <Globo
            izquierda={(xCentro(activa) / ANCHO) * 100}
            texto={detalle(horas[activa])}
          />
        ) : null}
      </div>
    </Card>
  );
}
