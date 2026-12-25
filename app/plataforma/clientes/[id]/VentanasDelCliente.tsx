'use client'

/** Los datos, el plan y las sedes de un cliente (SPEC-67). */
import { useState } from 'react'
import { Campo, Entrada, InterruptorConAyuda } from '@/components/admin/Campos'
import { ControlSegmentado } from '@/components/admin/ControlSegmentado'
import { CampoDeTelevisores, CamposDeLugar, cuerpoDeLaSede, faltaAutorizar, SEDE_VACIA, type DatosDeLaSede } from '@/components/plataforma/CamposDeLaSede'
import { EleccionDelPlan, type PlanElegido } from '@/components/plataforma/EleccionDelPlan'
import { EntregaDeAcceso } from '@/components/plataforma/EntregaDeAcceso'
import { CamposDeLaCuenta, cuentaPorCrear, ErrorDelFormulario, useGuardar, Ventana } from '@/components/plataforma/formularios'
import { CONTROL } from '@/components/ui/estilos'
import { toast } from '@/components/ui/toast'
import { enviar, useLectura } from '@/lib/api/plataforma'
import { RUTA_PLANES, rutaDelCliente, rutaDeLaSede, rutaDeSedesDelCliente, type ClienteConPagos, type PlanesYCobro, type SedeDelCliente } from '@/lib/contratos/plataforma'
import { hoyEnColombia, pesos } from '@/lib/plataforma/precios'
import { TIPO_DE_CLIENTE, usuarioSugerido } from '@/lib/plataforma/textos'
import { cn } from '@/lib/utils'

interface Props {
  cliente: ClienteConPagos
  onClose: () => void
  onGuardado: () => void
}

export function EditarDatos({ cliente, onClose, onGuardado }: Props) {
  const [datos, setDatos] = useState({
    nombre: cliente.name,
    nit: cliente.taxId ?? '',
    tipo: cliente.kind,
    contacto: cliente.contactName ?? '',
    telefono: cliente.contactPhone ?? '',
    correo: cliente.contactEmail ?? '',
    notas: cliente.notes ?? '',
  })
  const { guardando, error, guardar } = useGuardar('No se pudieron guardar los datos.')
  const poner = (cambio: Partial<typeof datos>) => setDatos((d) => ({ ...d, ...cambio }))

  async function cambiar() {
    await enviar(rutaDelCliente(cliente.id), 'PATCH', {
      name: datos.nombre.trim(),
      taxId: datos.nit.trim() || null,
      kind: datos.tipo,
      contactName: datos.contacto.trim() || null,
      contactPhone: datos.telefono.trim() || null,
      contactEmail: datos.correo.trim() || null,
      notes: datos.notas.trim() || null,
    })
    toast.success('Datos guardados', datos.nombre.trim())
    onGuardado()
  }

  return (
    <Ventana titulo="Datos del cliente" formulario="datos" textoGuardar="Guardar cambios" guardando={guardando} onClose={onClose}>
      <form id="datos" onSubmit={(e) => void guardar(e, cambiar)} className="space-y-4">
        <Campo etiqueta="Nombre de la institución">
          <Entrada value={datos.nombre} onChange={(e) => poner({ nombre: e.target.value })} required minLength={3} maxLength={120} autoComplete="off" />
        </Campo>
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto]">
          <Campo etiqueta="NIT">
            <Entrada value={datos.nit} onChange={(e) => poner({ nit: e.target.value })} maxLength={17} placeholder="900123456-7" autoComplete="off" />
          </Campo>
          <div>
            <p className="mb-1.5 text-[13px] font-medium leading-5 text-slate-700">Tipo</p>
            <ControlSegmentado etiqueta="Tipo de institución" opciones={(['PRIVATE', 'PUBLIC'] as const).map((valor) => ({ valor, texto: TIPO_DE_CLIENTE[valor] }))} valor={datos.tipo} alElegir={(tipo) => poner({ tipo })} />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Persona de contacto">
            <Entrada value={datos.contacto} onChange={(e) => poner({ contacto: e.target.value })} maxLength={80} autoComplete="off" />
          </Campo>
          <Campo etiqueta="Teléfono">
            <Entrada type="tel" value={datos.telefono} onChange={(e) => poner({ telefono: e.target.value })} maxLength={30} autoComplete="off" />
          </Campo>
        </div>
        <Campo etiqueta="Correo">
          <Entrada type="email" value={datos.correo} onChange={(e) => poner({ correo: e.target.value })} maxLength={120} autoComplete="off" />
        </Campo>
        <Campo etiqueta="Notas" ayuda="Solo las ves tú.">
          <textarea value={datos.notas} onChange={(e) => poner({ notas: e.target.value })} maxLength={2000} rows={3} className={cn(CONTROL, 'h-auto min-h-20 resize-y py-2.5')} />
        </Campo>
        <ErrorDelFormulario mensaje={error} />
      </form>
    </Ventana>
  )
}

export function EditarPlan({ cliente, onClose, onGuardado }: Props) {
  const { datos: planes, error: falloDePlanes } = useLectura<PlanesYCobro>(RUTA_PLANES)
  const [plan, setPlan] = useState<PlanElegido>({ planId: cliente.plan?.id ?? null, periodo: cliente.period, publicidad: cliente.hasAds, acordado: cliente.agreedMonthlyPrice })
  const [empieza, setEmpieza] = useState(cliente.startsOn ?? hoyEnColombia())
  const [vence, setVence] = useState(cliente.expiresOn ?? '')
  const [contrato, setContrato] = useState(cliente.contractNumber ?? '')
  const { guardando, error, guardar } = useGuardar('No se pudo guardar el plan.')

  async function cambiar() {
    await enviar(rutaDelCliente(cliente.id), 'PATCH', {
      planId: plan.planId,
      period: plan.periodo,
      hasAds: plan.publicidad,
      agreedMonthlyPrice: plan.acordado,
      startsOn: empieza || undefined,
      expiresOn: vence || undefined,
      contractNumber: contrato.trim() || null,
    })
    toast.success('Plan guardado', cliente.name)
    onGuardado()
  }

  return (
    <Ventana titulo={cliente.plan ? 'Cambiar el plan' : 'Asignar un plan'} descripcion={cliente.name} formulario="plan" textoGuardar="Guardar plan" guardando={guardando} sinCambios={!plan.planId} size="xl" onClose={onClose}>
      <form id="plan" onSubmit={(e) => void guardar(e, cambiar)} className="space-y-5">
        {planes ? (
          <>
            <EleccionDelPlan elegido={plan} alCambiar={setPlan} planes={planes} televisores={televisoresDe(cliente)} />
            <div className="grid gap-4 border-t border-slate-100 pt-5 sm:grid-cols-3">
              <Campo etiqueta="Empezó el">
                <Entrada type="date" value={empieza} onChange={(e) => setEmpieza(e.target.value)} />
              </Campo>
              {cliente.plan ? (
                <Campo etiqueta="Pagado hasta" ayuda="Se corre solo con cada pago.">
                  <Entrada type="date" value={vence} onChange={(e) => setVence(e.target.value)} />
                </Campo>
              ) : null}
              <Campo etiqueta="Número de contrato">
                <Entrada value={contrato} onChange={(e) => setContrato(e.target.value)} maxLength={60} autoComplete="off" />
              </Campo>
            </div>
          </>
        ) : (
          <ErrorDelFormulario mensaje={falloDePlanes} />
        )}
        <ErrorDelFormulario mensaje={error} />
      </form>
    </Ventana>
  )
}

/** Los de cada sede encendida; la principal va primero porque lleva el valor del plan. */
export function televisoresDe(cliente: { sites: SedeDelCliente[] }): number[] {
  const cuentan = cliente.sites.filter((s) => s.isActive).sort((a, b) => Number(b.isMain) - Number(a.isMain))
  return cuentan.length ? cuentan.map((s) => s.contractedScreens) : [1]
}

export function VentanaDeSede({ cliente, sede, onClose, onGuardado }: Props & { sede: SedeDelCliente | null }) {
  const { datos: planes } = useLectura<PlanesYCobro>(RUTA_PLANES)
  const plan = planes?.plans.find((p) => p.id === cliente.plan?.id)
  const maximo = cliente.plan?.maxScreens ?? null
  const [datos, setDatos] = useState<DatosDeLaSede>(
    sede ? { nombre: sede.name, municipio: sede.city ?? '', departamento: sede.department ?? '', televisores: sede.contractedScreens, autorizados: sede.abovePlan } : SEDE_VACIA,
  )
  const [activa, setActiva] = useState(sede?.isActive ?? true)
  const [conAdministrador, setConAdministrador] = useState(false)
  const [cuenta, setCuenta] = useState(cuentaPorCrear)
  const [entrega, setEntrega] = useState(false)
  const usuario = cuenta.usuario ?? usuarioSugerido(cuenta.nombre)
  const { guardando, error, guardar } = useGuardar('No se pudo guardar la sede.')
  const base = sede?.isMain ? plan?.monthlyPrice : plan?.extraSitePrice
  const alMes = plan && base !== undefined ? base + (datos.televisores - 1) * plan.extraScreenPrice : null

  async function guardarSede() {
    const cuerpo = cuerpoDeLaSede(datos, maximo)
    if (sede) await enviar(rutaDeLaSede(sede.id), 'PATCH', { ...cuerpo, isActive: activa !== sede.isActive ? activa : undefined })
    else
      await enviar(rutaDeSedesDelCliente(cliente.id), 'POST', {
        ...cuerpo,
        admin: conAdministrador ? { fullName: cuenta.nombre.trim(), username: usuario, password: cuenta.password } : undefined,
      })
    if (!sede && conAdministrador) return setEntrega(true)
    toast.success(sede ? 'Sede guardada' : 'Sede creada', datos.nombre.trim())
    onGuardado()
  }

  if (entrega)
    return (
      <EntregaDeAcceso
        titulo="Sede creada"
        descripcion="Mándale estos datos a su administrador. La contraseña no se vuelve a ver."
        acceso={{ lugar: `${cliente.name}, ${datos.nombre.trim()}`, usuario, contrasena: cuenta.password }}
        onClose={onGuardado}
      />
    )

  return (
    <Ventana
      titulo={sede ? 'Editar la sede' : 'Nueva sede'}
      descripcion={sede ? undefined : `${cliente.name}. Su dueño entra a ella con su misma cuenta.`}
      formulario="sede"
      textoGuardar={sede ? 'Guardar cambios' : 'Crear sede'}
      guardando={guardando}
      sinCambios={faltaAutorizar(datos, maximo)}
      onClose={onClose}
    >
      <form id="sede" onSubmit={(e) => void guardar(e, guardarSede)} className="space-y-5">
        <Campo etiqueta="Nombre de la sede">
          <Entrada value={datos.nombre} onChange={(e) => setDatos({ ...datos, nombre: e.target.value })} placeholder="Ej.: Sede Montería" required minLength={3} maxLength={120} autoComplete="off" autoFocus={!sede} />
        </Campo>
        <CamposDeLugar sede={datos} alCambiar={setDatos} />
        <CampoDeTelevisores sede={datos} alCambiar={setDatos} maximo={maximo} />
        {alMes !== null ? (
          <p className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm text-slate-700">
            {cliente.agreedMonthlyPrice !== null ? (
              <>
                Este cliente tiene un precio acordado de <strong className="font-semibold text-slate-900">{pesos(cliente.agreedMonthlyPrice)}</strong> al mes por todas sus sedes. Si cambia, ajústalo en su plan.
              </>
            ) : (
              <>
                Esta sede vale <strong className="font-semibold text-slate-900">{pesos(alMes)}</strong> al mes
                {plan && !sede ? `, más ${pesos(plan.siteSetupPrice)} de puesta en marcha una sola vez` : ''}.
              </>
            )}
          </p>
        ) : null}
        {sede && !sede.isMain ? (
          <InterruptorConAyuda titulo="Sede encendida" ayuda="Apagada, nadie entra a ella y no se cobra. Sus datos se conservan." etiqueta="Sede encendida" activo={activa} onChange={setActiva} />
        ) : null}
        {!sede ? (
          <>
            <InterruptorConAyuda titulo="Crear también su administrador" ayuda="Si esta sede la lleva otra persona." etiqueta="Crear también su administrador" activo={conAdministrador} onChange={setConAdministrador} />
            {conAdministrador ? <CamposDeLaCuenta cuenta={cuenta} alCambiar={setCuenta} sugerido={usuarioSugerido(cuenta.nombre)} /> : null}
          </>
        ) : null}
        <ErrorDelFormulario mensaje={error} />
      </form>
    </Ventana>
  )
}
