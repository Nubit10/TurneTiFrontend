'use client'

/** La pantalla de soporte del medico, con la misma barra de su consultorio. */
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft } from '@phosphor-icons/react'
import { salirDelConsultorio, useAvisoDeActividad, volverAlPin } from '@/app/consultorio/useEscritorio'
import BarraSuperior from '@/components/layout/BarraSuperior'
import SoporteDelUsuario from '@/components/soporte/SoporteDelUsuario'
import { PAGINA_DE_SOPORTE_DEL_MEDICO, useSoporteDelUsuario } from '@/components/soporte/useSoporteEnElMarco'
import { ErrorApi, pedir } from '@/lib/api/cliente'
import { negocioDelIngreso, type NegocioDelMedico } from '@/lib/consultorio/pin-nuevo'
import { iniciales } from '@/lib/consultorio/vista-del-medico'
import { RUTA_CANAL_DEL_MEDICO } from '@/lib/contratos/canal-en-vivo'
import { RUTA_SESION_DEL_MEDICO } from '@/lib/contratos/consultorio-del-medico'
import { RUTA_SOPORTE_DEL_MEDICO } from '@/lib/contratos/soporte'
import { useRecargaEnVivo } from '@/lib/hooks'
import { avisarSoporteCambiado } from '@/lib/soporte/aviso'

type Quien = { nombre: string; negocio: NegocioDelMedico | null }

export default function SoporteDelMedicoClient() {
  const [quien, setQuien] = useState<Quien | null>(null)
  const sinLeer = useSoporteDelUsuario(RUTA_SOPORTE_DEL_MEDICO)
  useAvisoDeActividad()
  useRecargaEnVivo(() => avisarSoporteCambiado(), { ruta: RUTA_CANAL_DEL_MEDICO, interesa: () => false, alSesionCerrada: volverAlPin, alNoAutorizado: volverAlPin })

  useEffect(() => {
    let vigente = true
    pedir<{ professional?: { name?: string } }>(RUTA_SESION_DEL_MEDICO, { sinRedirigirAlLogin: true })
      .then((datos) => vigente && setQuien({ nombre: datos.professional?.name ?? 'Médico', negocio: negocioDelIngreso(datos) }))
      .catch((falla: unknown) => {
        if (falla instanceof ErrorApi && falla.status === 401) volverAlPin()
      })
    return () => {
      vigente = false
    }
  }, [])

  return (
    <div className="min-h-[100dvh] bg-canvas">
      <BarraSuperior
        institucion={quien?.negocio?.nombre}
        iniciales={quien ? iniciales(quien.nombre) : ''}
        nombre={quien?.nombre ?? ''}
        detalle="Médico"
        alSalir={() => void salirDelConsultorio()}
        soporte={{ href: PAGINA_DE_SOPORTE_DEL_MEDICO, sinLeer, abierto: true }}
      />
      <main className="mx-auto max-w-[1520px] px-4 py-4 md:px-7 md:py-5">
        <h1 className="sr-only">Soporte técnico</h1>
        <Link
          href="/consultorio"
          className="mb-4 inline-flex h-11 items-center gap-2 rounded-lg border border-borde bg-superficie px-4 text-sm font-semibold text-tinta transition-colors hover:bg-primario-suave focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
        >
          <ArrowLeft size={18} aria-hidden="true" />
          Volver a mi consultorio
        </Link>
        <SoporteDelUsuario base={RUTA_SOPORTE_DEL_MEDICO} />
      </main>
    </div>
  )
}
