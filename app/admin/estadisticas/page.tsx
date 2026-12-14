import RoleShell from "@/components/layout/RoleShell";
import EstadisticasClient from "./EstadisticasClient";

export const metadata = { title: "Estadísticas" };

export default function Pagina() {
  return (
    <RoleShell
      rol="ADMINISTRADOR"
      seccion="/admin/estadisticas"
      title="Estadísticas"
      description="Cuánto espera la gente, cuánto dura la consulta, cuántos citados no llegan y a qué horas se llena la sala."
    >
      <EstadisticasClient />
    </RoleShell>
  );
}
