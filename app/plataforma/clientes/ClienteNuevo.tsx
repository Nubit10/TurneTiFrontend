'use client'

/**
 * Un cliente nuevo en tres pasos (SPEC-67): la institucion con su primera sede,
 * su plan y la cuenta de su dueño. Al final deja a la mano los datos para
 * entrar: la contraseña no se vuelve a ver.
 */
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Campo, Entrada } from '@/components/admin/Campos'
import { ControlSegmentado } from '@/components/admin/ControlSegmentado'
import { CampoDeTelevisores, CamposDeLugar, cuerpoDeLaSede, faltaAutorizar, SEDE_VACIA, type DatosDeLaSede } from '@/components/plataforma/CamposDeLaSede'
import { EleccionDelPlan, type PlanElegido } from '@/components/plataforma/EleccionDelPlan'
import { EntregaDeAcceso } from '@/components/plataforma/EntregaDeAcceso'
import { CamposDeLaCuenta, cuentaPorCrear, ErrorDelFormulario, useGuardar } from '@/components/plataforma/formularios'
import { Button } from '@/components/ui/Button'
import Modal from '@/components/ui/Modal'
import { PasosDeVentana } from '@/components/ui/PasosDeVentana'
import { enviar, useLectura } from '@/lib/api/plataforma'
import { RUTA_CLIENTES, RUTA_PLANES, type Cliente, type PlanesYCobro, type TipoDeCliente } from '@/lib/contratos/plataforma'
import { SECCION_CLIENTES } from '@/lib/permissions/rutas'
import { hoyEnColombia } from '@/lib/plataforma/precios'
import { TIPO_DE_CLIENTE, usuarioSugerido } from '@/lib/plataforma/textos'

const PASOS = ['Institución', 'Plan', 'Acceso']

export default function ClienteNuevo({ onClose, onCreado }: { onClose: () => void; onCreado: () => void }) {
  const router = useRouter()
  const { datos: planes, error: falloDePlanes } = useLectura<PlanesYCobro>(RUTA_PLANES)
  const [paso, setPaso] = useState(1)
  const [institucion, setInstitucion] = useState({ nombre: '', nit: '', tipo: 'PRIVATE' as TipoDeCliente, contacto: '', telefono: '', correo: '' })
  const [sede, setSede] = useState<DatosDeLaSede>(SEDE_VACIA)
  const [plan, setPlan] = useState<PlanElegido>({ planId: null, periodo: 'MONTHLY', publicidad: false, acordado: null })
  const [empieza, setEmpieza] = useState(hoyEnColombia())
  const [contrato, setContrato] = useState('')
  const [cuenta, setCuenta] = useState(cuentaPorCrear)
  const [creado, setCreado] = useState<Cliente | null>(null)
  const { guardando, error, setError, guardar } = useGuardar('No se pudo crear el cliente.')

  const maximo = planes?.plans.find((p) => p.id === plan.planId)?.maxScreens ?? null
  const usuario = cuenta.usuario ?? usuarioSugerido(cuenta.nombre)
  const poner = (cambio: Partial<typeof institucion>) => setInstitucion((i) => ({ ...i, ...cambio }))

  function irAlPaso(numero: number) {
    setError(null)
    setPaso(numero)
  }

  async function crear() {
    const cliente = await enviar<Cliente>(RUTA_CLIENTES, 'POST', {
      name: institucion.nombre.trim(),
      taxId: institucion.nit.trim() || null,
      kind: institucion.tipo,
      contactName: institucion.contacto.trim() || null,
      contactPhone: institucion.telefono.trim() || null,
      contactEmail: institucion.correo.trim() || null,
      planId: plan.planId,
      period: plan.periodo,
      hasAds: plan.publicidad,
      agreedMonthlyPrice: plan.acordado,
      contractNumber: contrato.trim() || null,
      startsOn: empieza,
      site: cuerpoDeLaSede({ ...sede, nombre: sede.nombre.trim() || 'Sede Principal' }, maximo),
      owner: { fullName: cuenta.nombre.trim(), username: usuario, password: cuenta.password },
    })
    setCreado(cliente)
    onCreado()
  }

  function alEnviar(evento: React.FormEvent) {
    evento.preventDefault()
    if (paso < 3) irAlPaso(paso + 1)
    else void guardar(null, crear)
  }

  if (creado)
    return (
      <EntregaDeAcceso
        titulo="Cliente creado"
        descripcion="Mándale estos datos a su dueño. La contraseña no se vuelve a ver."
        acceso={{ lugar: creado.name, usuario, contrasena: cuenta.password }}
        onClose={onClose}
        secundario={{ texto: 'Ver el cliente', alTocar: () => router.push(`${SECCION_CLIENTES}/${creado.id}`) }}
      />
    )

  return (
    <Modal
      open
      onClose={guardando ? () => {} : onClose}
      size="xl"
      title="Nuevo cliente"
      footer={
        <div className="flex w-full items-center justify-between gap-2">
          <Button type="button" variant="secondary" disabled={guardando} onClick={() => (paso === 1 ? onClose() : irAlPaso(paso - 1))}>
            {paso === 1 ? 'Cancelar' : 'Atrás'}
          </Button>
          <Button type="submit" form="cliente-nuevo" loading={guardando} disabled={paso === 2 && (!plan.planId || faltaAutorizar(sede, maximo))}>
            {paso === 3 ? 'Crear cliente' : 'Continuar'}
          </Button>
        </div>
      }
    >
      <PasosDeVentana pasos={PASOS} actual={paso} className="mb-5" />
      <form id="cliente-nuevo" onSubmit={alEnviar} className="space-y-5">
        {paso === 1 ? (
          <>
            <Campo etiqueta="Nombre de la institución">
              <Entrada value={institucion.nombre} onChange={(e) => poner({ nombre: e.target.value })} required minLength={3} maxLength={120} autoComplete="off" autoFocus />
            </Campo>
            <div className="grid gap-4 sm:grid-cols-2">
              <Campo etiqueta="NIT (opcional)">
                <Entrada value={institucion.nit} onChange={(e) => poner({ nit: e.target.value })} maxLength={17} placeholder="900123456-7" inputMode="numeric" autoComplete="off" />
              </Campo>
              <div>
                <p className="mb-1.5 text-[13px] font-medium leading-5 text-slate-700">Tipo</p>
                <ControlSegmentado
                  etiqueta="Tipo de institución"
                  opciones={(['PRIVATE', 'PUBLIC'] as const).map((valor) => ({ valor, texto: TIPO_DE_CLIENTE[valor] }))}
                  valor={institucion.tipo}
                  alElegir={(tipo) => poner({ tipo })}
                />
              </div>
            </div>
            <Campo etiqueta="Nombre de su primera sede" ayuda="Si solo tiene una, déjalo así.">
              <Entrada value={sede.nombre} onChange={(e) => setSede({ ...sede, nombre: e.target.value })} placeholder="Sede Principal" maxLength={120} autoComplete="off" />
            </Campo>
            <CamposDeLugar sede={sede} alCambiar={setSede} />
            <fieldset className="border-t border-slate-100 pt-4">
              <legend className="sr-only">Contacto</legend>
              <p className="mb-3 text-sm font-semibold text-slate-900">
                Contacto <span className="font-normal text-slate-500">(opcional)</span>
              </p>
              <div className="grid gap-4 sm:grid-cols-3">
                <Campo etiqueta="Persona">
                  <Entrada value={institucion.contacto} onChange={(e) => poner({ contacto: e.target.value })} maxLength={80} autoComplete="off" />
                </Campo>
                <Campo etiqueta="Teléfono">
                  <Entrada type="tel" value={institucion.telefono} onChange={(e) => poner({ telefono: e.target.value })} maxLength={30} autoComplete="off" />
                </Campo>
                <Campo etiqueta="Correo">
                  <Entrada type="email" value={institucion.correo} onChange={(e) => poner({ correo: e.target.value })} maxLength={120} autoComplete="off" />
                </Campo>
              </div>
            </fieldset>
          </>
        ) : null}

        {paso === 2 ? (
          planes ? (
            <>
              <CampoDeTelevisores sede={sede} alCambiar={setSede} maximo={maximo} />
              <EleccionDelPlan elegido={plan} alCambiar={setPlan} planes={planes} televisores={[sede.televisores]} />
              <div className="grid gap-4 sm:grid-cols-2">
                <Campo etiqueta="Empieza el" ayuda="Desde ese día corre su primer pago.">
                  <Entrada type="date" value={empieza} onChange={(e) => setEmpieza(e.target.value)} />
                </Campo>
                <Campo etiqueta="Número de contrato (opcional)">
                  <Entrada value={contrato} onChange={(e) => setContrato(e.target.value)} maxLength={60} autoComplete="off" />
                </Campo>
              </div>
            </>
          ) : (
            <ErrorDelFormulario mensaje={falloDePlanes ?? 'Cargando los planes…'} />
          )
        ) : null}

        {paso === 3 ? (
          <>
            <p className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-[13px] leading-5 text-slate-600">
              La cuenta del dueño administra todo y entra a todas sus sedes. Con ella crea las cuentas de su personal.
            </p>
            <CamposDeLaCuenta cuenta={cuenta} alCambiar={setCuenta} sugerido={usuarioSugerido(cuenta.nombre)} autoFocus />
          </>
        ) : null}
        <ErrorDelFormulario mensaje={error} />
      </form>
    </Modal>
  )
}
