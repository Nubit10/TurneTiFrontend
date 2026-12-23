"use client";

/**
 * Piezas de Estadisticas (SPEC-33): tarjetas de tiempo con su "?", las tablas
 * por servicio, profesional y ventanilla. Solo pintan: las cifras vienen
 * hechas del Backend (`lib/estadisticas/backend.ts`). `null` siempre es "—".
 */
import { Question, Warning } from "@phosphor-icons/react/dist/ssr";
import { Card, CardHeader, CardTitle } from "@/components/ui/Card";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Tabla } from "@/components/admin/Campos";
import {
  esMuestraPequena,
  textoDeMinutos,
  textoDePorcentaje,
  textoDelP90,
  type FilaConIndicadores,
  type FilaDeVentanilla,
  type Tiempo,
} from "@/lib/estadisticas/backend";
import { cn } from "@/lib/ui";

/** Lo que mide cada tiempo, para el "?" junto a la tarjeta. */
export const QUE_MIDE = {
  espera:
    "De la llegada del paciente al PRIMER llamado. Repetir el llamado no la alarga.",
  atencion:
    "Del primer llamado al cierre. Solo atendidos y sin los cerrados sin confirmar: su hora de cierre no es la del fin de la consulta.",
} as const;

export function Ayuda({ texto, sobre }: { texto: string; sobre: string }) {
  return (
    <Popover>
      <PopoverTrigger
        type="button"
        aria-label={`Qué mide ${sobre}`}
        className="grid size-6 place-items-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500"
      >
        <Question size={16} weight="bold" />
      </PopoverTrigger>
      <PopoverContent className="max-w-xs text-sm text-slate-700">
        {texto}
      </PopoverContent>
    </Popover>
  );
}

export function MuestraPequena() {
  return (
    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-500">
      muestra pequeña
    </span>
  );
}

/** Espera o Atencion: promedio grande, mediana y "9 de cada 10" debajo. */
export function TarjetaDeTiempo({
  titulo,
  tiempo,
  ayuda,
  verbo,
}: {
  titulo: string;
  tiempo: Tiempo;
  ayuda: string;
  verbo: string;
}) {
  const p90 = textoDelP90(tiempo, verbo);
  return (
    <Card padded={false}>
      <div className="p-4 sm:p-5">
        <div className="flex items-start justify-between gap-2">
          <p className="text-xs font-medium text-slate-600">
            {titulo} promedio
          </p>
          <Ayuda texto={ayuda} sobre={titulo.toLowerCase()} />
        </div>
        <p className="mt-1 flex flex-wrap items-baseline gap-2">
          <span
            data-cifras
            className="text-[28px] font-semibold leading-none tracking-[-0.03em] tabular-nums text-slate-900"
          >
            {textoDeMinutos(tiempo.promedio)}
          </span>
          {esMuestraPequena(tiempo) ? <MuestraPequena /> : null}
        </p>
        <dl className="mt-3 space-y-1 text-xs text-slate-500">
          <div className="flex gap-1">
            <dt>Mediana:</dt>
            <dd className="font-semibold tabular-nums text-slate-700">
              {textoDeMinutos(tiempo.mediana)}
            </dd>
          </div>
          {p90 ? <p>{p90}.</p> : null}
          <div className="flex gap-1">
            <dt>Sobre</dt>
            <dd className="font-semibold tabular-nums text-slate-700">
              {tiempo.muestras} {tiempo.muestras === 1 ? "turno" : "turnos"}
            </dd>
          </div>
        </dl>
      </div>
    </Card>
  );
}

export function AvisoSuave({ children }: { children: React.ReactNode }) {
  return (
    <p
      role="status"
      className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-800"
    >
      <Warning
        size={18}
        weight="fill"
        className="mt-0.5 shrink-0 text-amber-500"
      />
      <span>{children}</span>
    </p>
  );
}

function CeldaDeTiempo({ tiempo }: { tiempo: Tiempo }) {
  return (
    <td className="whitespace-nowrap px-4 py-3 tabular-nums text-slate-700">
      <span className="font-semibold">{textoDeMinutos(tiempo.promedio)}</span>
      {esMuestraPequena(tiempo) ? (
        <span className="ml-1.5">
          <MuestraPequena />
        </span>
      ) : null}
    </td>
  );
}

const celda = "whitespace-nowrap px-4 py-3 tabular-nums text-slate-700";

const COLUMNAS_DE_INDICADORES = (primera: string) => [
  primera,
  "Turnos",
  "Atendidos",
  "Ausentes",
  // Sobre los llamados, no sobre todos como el "% atendidos" de Reportes.
  "% que respondió",
  "Inasistencia",
  "Espera prom.",
  "Atención prom.",
];

/** "Por servicio" y "Por profesional", en el orden del Backend (más turnos primero). */
export function TablaDeIndicadores({
  titulo,
  primera,
  filas,
  cargando,
}: {
  titulo: string;
  primera: string;
  filas: FilaConIndicadores[];
  cargando: boolean;
}) {
  return (
    <Card padded={false} className={cn(cargando && "opacity-60")}>
      <CardHeader>
        <CardTitle>{titulo}</CardTitle>
      </CardHeader>
      <Tabla columnas={COLUMNAS_DE_INDICADORES(primera)}>
        {filas.map((fila, i) => (
          <tr key={fila.id || `sin-id-${i}`} className="align-middle">
            <td className="px-4 py-3 font-medium text-slate-900">
              {fila.nombre}
            </td>
            <td className={celda}>{fila.turnos}</td>
            <td className={celda}>{fila.atendidos}</td>
            <td className={cn(celda, fila.ausentes > 0 && "text-amber-700")}>
              {fila.ausentes}
            </td>
            <td className={cn(celda, "font-semibold")}>
              {textoDePorcentaje(fila.atendidosPct)}
            </td>
            <td className={celda}>
              <span className="font-semibold">{fila.inasistencias}</span>
              <span className="ml-1 text-slate-500">
                ({textoDePorcentaje(fila.inasistenciaPct)})
              </span>
            </td>
            <CeldaDeTiempo tiempo={fila.espera} />
            <CeldaDeTiempo tiempo={fila.atencion} />
          </tr>
        ))}
      </Tabla>
    </Card>
  );
}

/** Quien cerro cada turno en la ventanilla. Sin filas no se muestra. */
export function TablaDeVentanilla({
  filas,
  cargando,
}: {
  filas: FilaDeVentanilla[];
  cargando: boolean;
}) {
  return (
    <Card padded={false} className={cn(cargando && "opacity-60")}>
      <CardHeader>
        <div>
          <CardTitle>Por funcionario</CardTitle>
          <p className="mt-1 text-sm font-medium text-slate-500">
            Quién cerró cada turno de admisiones y de las filas por orden de llegada.
          </p>
        </div>
      </CardHeader>
      <Tabla
        columnas={[
          "Persona",
          "Turnos",
          "Atendidos",
          "Ausentes",
          "% que respondió",
          "Espera prom.",
          "Atención prom.",
        ]}
      >
        {filas.map((fila, i) => (
          <tr key={fila.id || `sin-id-${i}`} className="align-middle">
            <td className="px-4 py-3 font-medium text-slate-900">
              {fila.nombre}
            </td>
            <td className={celda}>{fila.turnos}</td>
            <td className={celda}>{fila.atendidos}</td>
            <td className={cn(celda, fila.ausentes > 0 && "text-amber-700")}>
              {fila.ausentes}
            </td>
            <td className={cn(celda, "font-semibold")}>
              {textoDePorcentaje(fila.atendidosPct)}
            </td>
            <CeldaDeTiempo tiempo={fila.espera} />
            <CeldaDeTiempo tiempo={fila.atencion} />
          </tr>
        ))}
      </Tabla>
    </Card>
  );
}
