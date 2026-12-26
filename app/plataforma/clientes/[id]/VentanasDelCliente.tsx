'use client'

/** Los datos, el plan y las sedes de un cliente (SPEC-67). */
import { useState } from 'react'
import { Campo, Entrada, InterruptorConAyuda } from '@/components/admin/Campos'
import { ControlSegmentado } from '@/components/admin/ControlSegmentado'
import { CampoDePeriodoGratuito } from '@/components/plataforma/CampoDePeriodoGratuito'
import { CampoDeTelevisores, CamposDeLugar, ContadorDeTelevisores } from '@/components/plataforma/CamposDeLaSede'
import { CampoDePeriodo, CampoDePrecioAcordado, LaCuenta, TarjetasDePlan, type PlanElegido } from '@/components/plataforma/EleccionDelPlan'
import { EntregaDeAcceso } from '@/components/plataforma/EntregaDeAcceso'
import { CamposDeLaCuenta, cuentaPorCrear, ErrorDelFormulario, OpcionesEnTarjetas, useGuardar, Ventana } from '@/components/plataforma/formularios'
import { ListaDeCasillas } from '@/components/plataforma/SedesQueAdministra'
import { CONTROL } from '@/components/ui/estilos'
import { toast } from '@/components/ui/toast'
import { enviar, useLectura } from '@/lib/api/plataforma'
import { RUTA_PLANES, rutaDelCliente, rutaDeLaSede, rutaDeSedesDelCliente, type ClienteConPagos, type PlanesYCobro, type SedeDelCliente } from '@/lib/contratos/plataforma'
import { cuerpoDeLaSede, SEDE_VACIA, usuarioDe, type DatosDeLaSede } from '@/lib/plataforma/cliente-nuevo'
import { admitePeriodoGratuito, desdeCuandoEsGratis, periodoGratuitoDe, terminaLoGratis } from '@/lib/plataforma/periodo-gratuito'
import { hoyEnColombia, incluidosDe, pesos, precioDeLaSede } from '@/lib/plataforma/precios'
import { cuantos, enLista, televisoresDeLaSede, TIPO_DE_CLIENTE, usuarioSugerido } from '@/lib/plataforma/textos'
import { cn } from '@/lib/utils'
import { TarjetaDelResumen } from '../nuevo/ResumenDelCliente'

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
  const [plan, setPlan] = useState<PlanElegido>({ planId: cliente.plan?.id ?? null, periodo: cliente.period, acordado: cliente.agreedMonthlyPrice })
  const [empieza, setEmpieza] = useState(cliente.startsOn ?? hoyEnColombia())
  const [vence, setVence] = useState(cliente.expiresOn ?? '')
  const [contrato, setContrato] = useState(cliente.contractNumber ?? '')
  const admiteGratis = admitePeriodoGratuito(cliente)
  const [gratis, setGratis] = useState(() => periodoGratuitoDe(cliente))
  const gratisDesde = desdeCuandoEsGratis(cliente, empieza || hoyEnColombia(), hoyEnColombia())
  // Con periodo gratuito, el vencimiento lo pone el: no se decide en dos sitios.
  const pideVencimiento = Boolean(cliente.plan) && !gratis && !cliente.isTrial
  /** Los adicionales que se cambian aqui mismo: con otro plan pueden sobrar. */
  const [adicionales, setAdicionales] = useState<Record<string, number>>({})
  const { guardando, error, guardar } = useGuardar('No se pudo guardar el plan.')
  const elDelPlan = planes?.plans.find((p) => p.id === plan.planId) ?? null
  // Una sede apagada no se cobra. La principal va primero: lleva el valor del plan.
  const encendidas = cliente.sites.filter((s) => s.isActive).sort((a, b) => Number(b.isMain) - Number(a.isMain))
  const sedes = encendidas.map((s) => ({ id: s.id, nombre: s.name, esPrincipal: s.isMain, vinculados: s.linkedScreens, adicionales: adicionales[s.id] ?? s.extraScreens }))

  async function cambiar() {
    await enviar(rutaDelCliente(cliente.id), 'PATCH', {
      planId: plan.planId,
      period: plan.periodo,
      agreedMonthlyPrice: plan.acordado,
      startsOn: empieza || undefined,
      expiresOn: (pideVencimiento && vence) || undefined,
      trialEndsOn: admiteGratis ? (gratis ? terminaLoGratis(gratis, gratisDesde) : null) : undefined,
      contractNumber: contrato.trim() || null,
    })
    for (const sede of encendidas) {
      const nuevos = adicionales[sede.id]
      if (nuevos !== undefined && nuevos !== sede.extraScreens) await enviar(rutaDeLaSede(sede.id), 'PATCH', { extraScreens: nuevos })
    }
    toast.success('Plan guardado', cliente.name)
    onGuardado()
  }

  return (
    <Ventana titulo={cliente.plan ? 'Cambiar el plan' : 'Asignar un plan'} descripcion={cliente.name} formulario="plan" textoGuardar="Guardar plan" guardando={guardando} sinCambios={!plan.planId} size="2xl" onClose={onClose}>
      <form id="plan" onSubmit={(e) => void guardar(e, cambiar)} className="space-y-5">
        {planes ? (
          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_19rem]">
            <div className="min-w-0 space-y-5">
              <TarjetasDePlan elegido={plan} alCambiar={setPlan} planes={planes.plans} />
              {elDelPlan ? (
                <>
                  <div>
                    <p className="text-[13px] font-medium text-slate-700">Televisores de cada sede</p>
                    <p className="mt-0.5 text-xs leading-5 text-slate-500">
                      La principal trae {elDelPlan.includedScreens} y cada sede adicional, {elDelPlan.siteIncludedScreens}. Cada televisor de más suma {pesos(elDelPlan.extraScreenPrice)} al mes.
                    </p>
                    <ul className="mt-2 divide-y divide-slate-100 rounded-xl border border-slate-200">
                      {sedes.map((s) => {
                        const incluidos = incluidosDe(elDelPlan, s.esPrincipal)
                        const faltan = s.vinculados - incluidos - s.adicionales
                        return (
                          <li key={s.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-3.5 py-2.5">
                            <span className="min-w-0 flex-1 basis-48 break-words text-sm font-medium text-slate-900">
                              {s.nombre}
                              <span className="block text-xs font-normal leading-5 text-slate-500">{televisoresDeLaSede(incluidos, s.adicionales)}</span>
                              {faltan > 0 ? (
                                <span className="block text-xs font-medium leading-5 text-amber-800">Tiene {s.vinculados} vinculados: {cuantos(faltan, 'queda', 'quedan')} por encima. Siguen funcionando, pero no podrá vincular más.</span>
                              ) : null}
                            </span>
                            <span className="flex items-center gap-2 text-[13px] text-slate-600">
                              Televisores
                              <ContadorDeTelevisores incluidos={incluidos} adicionales={s.adicionales} alCambiar={(n) => setAdicionales({ ...adicionales, [s.id]: n })} sede={s.nombre} />
                            </span>
                          </li>
                        )
                      })}
                    </ul>
                  </div>
                  <CampoDePeriodo elegido={plan} alCambiar={setPlan} cobro={planes.settings} />
                  {admiteGratis ? <CampoDePeriodoGratuito valor={gratis} alCambiar={setGratis} desde={gratisDesde} /> : null}
                  <CampoDePrecioAcordado elegido={plan} alCambiar={setPlan} plan={elDelPlan} />
                </>
              ) : null}
              <div className="grid gap-4 border-t border-slate-100 pt-5 sm:grid-cols-3">
                <Campo etiqueta="Empezó el">
                  <Entrada type="date" value={empieza} onChange={(e) => setEmpieza(e.target.value)} />
                </Campo>
                {pideVencimiento ? (
                  <Campo etiqueta="Pagado hasta" ayuda="Se corre solo con cada pago.">
                    <Entrada type="date" value={vence} onChange={(e) => setVence(e.target.value)} />
                  </Campo>
                ) : null}
                <Campo etiqueta="Número de contrato">
                  <Entrada value={contrato} onChange={(e) => setContrato(e.target.value)} maxLength={60} autoComplete="off" />
                </Campo>
              </div>
              {elDelPlan ? (
                <div className="lg:hidden">
                  <LaCuenta plan={elDelPlan} elegido={plan} planes={planes} sedes={sedes} />
                </div>
              ) : null}
            </div>
            <TarjetaDelResumen institucion={cliente.name} plan={elDelPlan} elegido={plan} planes={planes} sedes={sedes} gratisHasta={admiteGratis && gratis ? terminaLoGratis(gratis, gratisDesde) || null : null} />
          </div>
        ) : (
          <ErrorDelFormulario mensaje={falloDePlanes} />
        )}
        <ErrorDelFormulario mensaje={error} />
      </form>
    </Ventana>
  )
}

/** `proponer`: los adicionales que le faltan para lo que ya tiene vinculado. Solo se cobran si se guarda. */
export function VentanaDeSede({ cliente, sede, proponer = 0, onClose, onGuardado }: Props & { sede: SedeDelCliente | null; proponer?: number }) {
  const { datos: planes } = useLectura<PlanesYCobro>(RUTA_PLANES)
  const plan = planes?.plans.find((p) => p.id === cliente.plan?.id)
  const [datos, setDatos] = useState<DatosDeLaSede>(
    sede ? { nombre: sede.name, municipio: sede.city ?? '', departamento: sede.department ?? '', adicionales: sede.extraScreens + proponer } : SEDE_VACIA,
  )
  const [activa, setActiva] = useState(sede?.isActive ?? true)
  const administran = cliente.admins.filter((a) => a.isActive)
  /** Quien lleva todas ya la administra: no se pregunta nada mas. */
  const deTodas = administran.filter((a) => a.allSites)
  const [quien, setQuien] = useState<'YA' | 'NUEVA'>(administran.length ? 'YA' : 'NUEVA')
  const [elegidos, setElegidos] = useState<string[]>([])
  const [cuenta, setCuenta] = useState(cuentaPorCrear)
  const [entrega, setEntrega] = useState(false)
  const personaNueva = !sede && !deTodas.length && quien === 'NUEVA'
  const faltaQuien = !sede && !deTodas.length && quien === 'YA' && !elegidos.length
  const { guardando, error, guardar } = useGuardar('No se pudo guardar la sede.')
  const esPrincipal = sede ? sede.isMain : !cliente.sites.length
  const alMes = plan ? precioDeLaSede(plan, datos.adicionales, esPrincipal) : null

  async function guardarSede() {
    const cuerpo = cuerpoDeLaSede(datos)
    if (sede) await enviar(rutaDeLaSede(sede.id), 'PATCH', { ...cuerpo, isActive: activa !== sede.isActive ? activa : undefined })
    else
      await enviar(rutaDeSedesDelCliente(cliente.id), 'POST', {
        ...cuerpo,
        ...(personaNueva ? { admin: { fullName: cuenta.nombre.trim(), username: usuarioDe(cuenta), password: cuenta.password } } : deTodas.length ? {} : { adminIds: elegidos }),
      })
    if (personaNueva) return setEntrega(true)
    toast.success(sede ? 'Sede guardada' : 'Sede creada', datos.nombre.trim())
    onGuardado()
  }

  if (entrega)
    return (
      <EntregaDeAcceso
        titulo="Sede creada"
        descripcion="Mándale estos datos a su administrador. La contraseña no se vuelve a ver."
        lugar={`${cliente.name}, ${datos.nombre.trim()}`}
        plan={cliente.plan?.name}
        accesos={[{ usuario: usuarioDe(cuenta), contrasena: cuenta.password }]}
        onClose={onGuardado}
      />
    )

  return (
    <Ventana titulo={sede ? 'Editar la sede' : 'Nueva sede'} descripcion={cliente.name} formulario="sede" textoGuardar={sede ? 'Guardar cambios' : 'Crear sede'} guardando={guardando} sinCambios={faltaQuien} onClose={onClose}>
      <form id="sede" onSubmit={(e) => void guardar(e, guardarSede)} className="space-y-5">
        <Campo etiqueta="Nombre de la sede">
          <Entrada value={datos.nombre} onChange={(e) => setDatos({ ...datos, nombre: e.target.value })} placeholder="Ej.: Sede Montería" required minLength={3} maxLength={120} autoComplete="off" autoFocus={!sede} />
        </Campo>
        <CamposDeLugar sede={datos} alCambiar={setDatos} />
        <CampoDeTelevisores sede={datos} alCambiar={setDatos} nombre={datos.nombre.trim() || 'la sede'} esPrincipal={esPrincipal} incluidos={cliente.plan ? incluidosDe(cliente.plan, esPrincipal) : null} precio={plan?.extraScreenPrice ?? null} />
        {proponer ? (
          <p className="text-[13px] leading-5 text-amber-800">
            Tiene {cuantos(sede?.linkedScreens ?? 0, 'televisor vinculado', 'televisores vinculados')}: se {proponer === 1 ? 'propone 1 adicional' : `proponen ${proponer} adicionales`}. Solo se cobra si guardas.
          </p>
        ) : null}
        {alMes !== null ? (
          <p aria-live="polite" className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm text-slate-700">
            {cliente.agreedMonthlyPrice !== null ? (
              <>
                Este cliente tiene un precio acordado de <strong className="font-semibold text-slate-900">{pesos(cliente.agreedMonthlyPrice)}</strong> al mes por todas sus sedes. Si cambia, ajústalo en su plan.
              </>
            ) : (
              <>
                Esta sede vale <strong className="font-semibold text-slate-900">{pesos(alMes)}</strong> al mes.
              </>
            )}
          </p>
        ) : null}
        {sede && !sede.isMain ? (
          <InterruptorConAyuda titulo="Sede encendida" ayuda="Apagada, nadie entra a ella y no se cobra. Sus datos se conservan." etiqueta="Sede encendida" activo={activa} onChange={setActiva} />
        ) : null}
        {sede ? null : (
          <section aria-label="Quién la administra" className="space-y-3 border-t border-slate-100 pt-5">
            <h3 className="text-sm font-semibold text-slate-900">¿Quién la administra?</h3>
            {deTodas.length ? (
              <p className="text-sm leading-6 text-slate-600">
                <strong className="font-semibold text-slate-900">{enLista(deTodas.map((a) => a.fullName))}</strong>, que {deTodas.length === 1 ? 'administra' : 'administran'} todas las sedes. {deTodas.length === 1 ? 'Entra' : 'Entran'} con la misma cuenta.
              </p>
            ) : (
              <>
                {administran.length ? (
                  <OpcionesEnTarjetas
                    etiqueta="Quién la administra"
                    opciones={[
                      { valor: 'YA', titulo: 'Alguien que ya administra', detalle: 'Con su misma cuenta' },
                      { valor: 'NUEVA', titulo: 'Una persona nueva', detalle: 'Con su propio usuario y contraseña' },
                    ]}
                    valor={quien}
                    alElegir={setQuien}
                  />
                ) : null}
                {quien === 'YA' ? (
                  <ListaDeCasillas
                    etiqueta="Administradores"
                    opciones={administran.map((a) => ({ id: a.id, titulo: a.fullName, detalle: `Hoy: ${enLista(cliente.sites.filter((s) => a.siteIds.includes(s.id)).map((s) => s.name))}` }))}
                    marcadas={elegidos}
                    alCambiar={setElegidos}
                  />
                ) : (
                  <CamposDeLaCuenta cuenta={cuenta} alCambiar={setCuenta} sugerido={usuarioSugerido(cuenta.nombre)} />
                )}
              </>
            )}
          </section>
        )}
        <ErrorDelFormulario mensaje={error} />
      </form>
    </Ventana>
  )
}
