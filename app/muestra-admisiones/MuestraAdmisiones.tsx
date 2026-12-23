'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import LlamarClient from '@/app/operador/llamar/LlamarClient'
import RegistrarClient from '@/app/operador/registrar/RegistrarClient'
import ModulosDeAdmisionesClient from '@/app/admin/admisiones/ModulosDeAdmisionesClient'
import UsuariosClient from '@/app/admin/usuarios/UsuariosClient'
import PantallasClient from '@/app/admin/pantallas/PantallasClient'
import { instalarBackendDePrueba } from '@/components/modo-prueba/backend-de-prueba'
import { cn } from '@/lib/ui'
import { instalarAdmisionesDePrueba } from './admisiones-de-prueba'

export type VistaDeLaMuestra = 'llamar' | 'registrar' | 'ventanillas' | 'usuarios' | 'salas'

const ETIQUETAS: Record<VistaDeLaMuestra, string> = {
  llamar: 'Atención',
  registrar: 'Admisión',
  ventanillas: 'Ventanillas',
  usuarios: 'Usuarios',
  salas: 'Salas y televisores',
}

function instalar() {
  instalarBackendDePrueba()
  instalarAdmisionesDePrueba()
}

// Antes que nada: el cascaron tambien pide `/api/*` al montarse.
if (typeof window !== 'undefined') instalar()

export default function MuestraAdmisiones({ vista, limpia = false }: { vista: VistaDeLaMuestra; limpia?: boolean }) {
  const [listo, setListo] = useState(false)
  useEffect(() => {
    instalar()
    setListo(true)
  }, [])

  return (
    <div className="space-y-5">
      {limpia ? null : <nav className="flex flex-wrap gap-2" aria-label="Vistas de la muestra">
        {(Object.keys(ETIQUETAS) as VistaDeLaMuestra[]).map((v) => (
          <Link
            key={v}
            href={`/muestra-admisiones?vista=${v}`}
            className={cn('rounded-full px-3.5 py-1.5 text-sm font-semibold', v === vista ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200')}
          >
            {ETIQUETAS[v]}
          </Link>
        ))}
      </nav>}
      {!listo ? null : vista === 'llamar' ? (
        <LlamarClient />
      ) : vista === 'registrar' ? (
        <RegistrarClient />
      ) : vista === 'ventanillas' ? (
        <ModulosDeAdmisionesClient />
      ) : vista === 'usuarios' ? (
        <UsuariosClient usuarioActualId="u-admin" esAdministrador seccionesPropias={[]} nombresSecciones={{}} />
      ) : (
        <PantallasClient codigoDelNegocio="hospital-chinu" />
      )}
    </div>
  )
}
