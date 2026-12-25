'use client'

/** El soporte del personal. Con la conversacion a la vista, el canal en vivo trae la respuesta al instante. */
import SoporteDelUsuario from '@/components/soporte/SoporteDelUsuario'
import { RUTA_SOPORTE } from '@/lib/contratos/soporte'
import { useRecargaEnVivo } from '@/lib/hooks'
import { avisarSoporteCambiado } from '@/lib/soporte/aviso'

export default function SoporteDelPersonalClient({ veTodaLaInstitucion }: { veTodaLaInstitucion: boolean }) {
  useRecargaEnVivo(() => avisarSoporteCambiado(), { interesa: () => false })
  return <SoporteDelUsuario base={RUTA_SOPORTE} veTodaLaInstitucion={veTodaLaInstitucion} />
}
