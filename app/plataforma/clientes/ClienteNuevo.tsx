'use client'

/**
 * Un cliente nuevo en dos pasos (SPEC-67; SPEC-72): quien es y con que cuenta
 * entra, y su plan con lo que recibe y lo que paga a la vista. Lo que casi nunca
 * hace falta va plegado. Al final deja a la mano los datos para entrar: la
 * contraseña no se vuelve a ver.
 */
import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Campo, Entrada } from '@/components/admin/Campos'
import { ControlSegmentado } from '@/components/admin/ControlSegmentado'
import { CampoDeTelevisores, CamposDeLugar, cuerpoDeLaSede, faltaAutorizar, SEDE_VACIA, type DatosDeLaSede } from '@/components/plataforma/CamposDeLaSede'
import { EleccionDelPlan, LaCuenta, type PlanElegido } from '@/components/plataforma/EleccionDelPlan'
import { EntregaDeAcceso } from '@/components/plataforma/EntregaDeAcceso'
import { CamposDeLaCuenta, cuentaPorCrear, ErrorDelFormulario, useGuardar } from '@/components/plataforma/formularios'
import { LoQueIncluye } from '@/components/plataforma/LoQueIncluye'
import { Button } from '@/components/ui/Button'
import Modal from '@/components/ui/Modal'
import { PasosDeVentana } from '@/components/ui/PasosDeVentana'
import SeccionPlegable from '@/components/ui/SeccionPlegable'
import { mensajeDeError } from '@/lib/api/cliente'
import { enviar, useLectura } from '@/lib/api/plataforma'
import { RUTA_CLIENTES, RUTA_PLANES, type Cliente, type PlanesYCobro, type TipoDeCliente } from '@/lib/contratos/plataforma'
import { SECCION_CLIENTES } from '@/lib/permissions/rutas'
import { hoyEnColombia, pesos } from '@/lib/plataforma/precios'
import { fechaCorta, TIPO_DE_CLIENTE, usuarioSugerido } from '@/lib/plataforma/textos'

const PASOS = ['Institución y cuenta', 'Plan']

/** El Backend rechazo algo del primer paso: se vuelve alla, donde se corrige. */
const ES_DEL_PRIMER_PASO = /usuario|NIT|contraseña|nombre|correo|municipio/i

export default function ClienteNuevo({ onClose, onCreado }: { onClose: () => void; onCreado: () => void }) {
  const router = useRouter()
  const formulario = useRef<HTMLFormElement>(null)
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

  const elDelPlan = planes?.plans.find((p) => p.id === plan.planId) ?? null
  const maximo = elDelPlan?.maxScreens ?? null
  const usuario = cuenta.usuario ?? usuarioSugerido(cuenta.nombre)
  const poner = (cambio: Partial<typeof institucion>) => setInstitucion((i) => ({ ...i, ...cambio }))

  function irAlPaso(numero: number) {
    setError(null)
    setPaso(numero)
  }

  async function crear() {
    const nombre = institucion.nombre.trim()
    try {
      const cliente = await enviar<Cliente>(RUTA_CLIENTES, 'POST', {
        name: nombre,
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
        site: cuerpoDeLaSede({ ...sede, nombre: sede.nombre.trim() || nombre }, maximo),
        owner: { fullName: cuenta.nombre.trim(), username: usuario, password: cuenta.password },
      })
      setCreado(cliente)
      onCreado()
    } catch (falla) {
      if (ES_DEL_PRIMER_PASO.test(mensajeDeError(falla) ?? '')) setPaso(1)
      throw falla
    }
  }

  function alEnviar(evento: React.FormEvent) {
    evento.preventDefault()
    if (paso === 1) irAlPaso(2)
    else void guardar(null, crear)
  }

  if (creado)
    return (
      <EntregaDeAcceso
        titulo="Cliente creado"
        descripcion="Mándale estos datos a su dueño. Al entrar ve su plan y lo que incluye. La contraseña no se vuelve a ver."
        acceso={{ lugar: creado.name, plan: creado.plan?.name, usuario, contrasena: cuenta.password }}
        onClose={onClose}
        secundario={{ texto: 'Ver el cliente', alTocar: () => router.push(`${SECCION_CLIENTES}/${creado.id}`) }}
      />
    )

  return (
    <Modal
      open
      onClose={guardando ? () => {} : onClose}
      size="2xl"
      title="Nuevo cliente"
      description="Al terminar, la institución queda lista para entrar, con su plan y su primera sede."
      footer={
        <div className="flex w-full items-center justify-between gap-2">
          <Button type="button" variant="secondary" disabled={guardando} onClick={() => (paso === 1 ? onClose() : irAlPaso(1))}>
            {paso === 1 ? 'Cancelar' : 'Atrás'}
          </Button>
          <Button type="submit" form="cliente-nuevo" loading={guardando} disabled={paso === 2 && (!elDelPlan || faltaAutorizar(sede, maximo))}>
            {paso === 2 ? 'Crear cliente' : 'Elegir el plan'}
          </Button>
        </div>
      }
    >
      <PasosDeVentana
        pasos={PASOS}
        actual={paso}
        // Hacia adelante pasa por el formulario: revisa lo escrito antes de seguir.
        alElegir={(numero) => {
          if (guardando || numero === paso) return
          if (numero < paso) irAlPaso(numero)
          else formulario.current?.requestSubmit()
        }}
        className="mb-6"
      />
      <form id="cliente-nuevo" ref={formulario} onSubmit={alEnviar} className="space-y-5">
        {paso === 1 ? (
          <div className="grid items-start gap-x-8 gap-y-6 lg:grid-cols-2">
            <section className="space-y-4">
              <h3 className="text-sm font-semibold text-slate-900">La institución</h3>
              <Campo etiqueta="Nombre completo de la institución">
                <Entrada
                  value={institucion.nombre}
                  onChange={(e) => poner({ nombre: e.target.value })}
                  required
                  minLength={3}
                  maxLength={120}
                  placeholder="ESE Hospital San José"
                  autoComplete="off"
                  autoFocus
                />
              </Campo>
              <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto]">
                <Campo etiqueta="NIT (opcional)">
                  <Entrada value={institucion.nit} onChange={(e) => poner({ nit: e.target.value })} maxLength={17} pattern="[0-9][0-9.]{4,14}(-[0-9])?" title="Solo números, puntos y el dígito tras un guion: 900123456-7" placeholder="900123456-7" autoComplete="off" />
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
              <CamposDeLugar sede={sede} alCambiar={setSede} />
              <SeccionPlegable titulo="Contacto y nombre de la sede" detalle="Opcional. También se agrega después, en su ficha.">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Campo etiqueta="Persona de contacto" className="sm:col-span-2">
                    <Entrada value={institucion.contacto} onChange={(e) => poner({ contacto: e.target.value })} maxLength={80} autoComplete="off" />
                  </Campo>
                  <Campo etiqueta="Teléfono">
                    <Entrada type="tel" value={institucion.telefono} onChange={(e) => poner({ telefono: e.target.value })} maxLength={30} autoComplete="off" />
                  </Campo>
                  <Campo etiqueta="Correo">
                    <Entrada type="email" value={institucion.correo} onChange={(e) => poner({ correo: e.target.value })} maxLength={120} autoComplete="off" />
                  </Campo>
                  <Campo etiqueta="Nombre de su primera sede" ayuda="Es el que ven los pacientes en el televisor. Vacío, el de la institución." className="sm:col-span-2">
                    <Entrada
                      value={sede.nombre}
                      onChange={(e) => setSede({ ...sede, nombre: e.target.value })}
                      placeholder={institucion.nombre.trim() || 'El de la institución'}
                      minLength={3}
                      maxLength={120}
                      autoComplete="off"
                    />
                  </Campo>
                </div>
              </SeccionPlegable>
            </section>
            <section className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:p-5">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">La cuenta de su dueño</h3>
                <p className="mt-0.5 text-[13px] leading-5 text-slate-600">Quien administra la institución: entra a todas sus sedes y crea las cuentas de su personal.</p>
              </div>
              <CamposDeLaCuenta cuenta={cuenta} alCambiar={setCuenta} sugerido={usuarioSugerido(cuenta.nombre)} enUnaColumna />
            </section>
          </div>
        ) : planes ? (
          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_19rem]">
            <EleccionDelPlan
              elegido={plan}
              alCambiar={setPlan}
              planes={planes}
              televisores={[sede.televisores]}
              sinCuenta
              opcional={{
                titulo: 'Precio acordado, inicio y contrato',
                detalle: `Opcional. ${plan.acordado === null ? 'Paga el precio de lista' : `Paga ${pesos(plan.acordado)} al mes`} y empieza ${empieza === hoyEnColombia() ? 'hoy' : `el ${fechaCorta(empieza)}`}.`,
                campos: (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Campo etiqueta="Empieza el" ayuda="Desde ese día corre su primer pago.">
                      <Entrada type="date" value={empieza} onChange={(e) => setEmpieza(e.target.value)} />
                    </Campo>
                    <Campo etiqueta="Número de contrato">
                      <Entrada value={contrato} onChange={(e) => setContrato(e.target.value)} maxLength={60} autoComplete="off" />
                    </Campo>
                  </div>
                ),
              }}
            >
              <CampoDeTelevisores sede={sede} alCambiar={setSede} maximo={maximo} />
            </EleccionDelPlan>
            <aside className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 lg:sticky lg:top-0">
              <h3 className="break-words text-sm font-semibold leading-5 text-slate-900">{institucion.nombre.trim()}</h3>
              {elDelPlan ? (
                <>
                  <div>
                    <p className="mb-2 text-[13px] font-medium text-slate-700">Recibe con el plan {elDelPlan.name}</p>
                    <LoQueIncluye puntos={elDelPlan.features} />
                  </div>
                  <LaCuenta plan={elDelPlan} elegido={plan} planes={planes} televisores={[sede.televisores]} />
                  {elDelPlan.setupPrice ? <p className="text-[13px] leading-5 text-slate-600">Puesta en marcha: {pesos(elDelPlan.setupPrice)}, una sola vez.</p> : null}
                </>
              ) : (
                <p className="text-[13px] leading-5 text-slate-600">Elige un plan para ver lo que recibe y cuánto paga.</p>
              )}
            </aside>
          </div>
        ) : (
          <ErrorDelFormulario mensaje={falloDePlanes ?? 'Cargando los planes…'} />
        )}
        <ErrorDelFormulario mensaje={error} />
      </form>
    </Modal>
  )
}
