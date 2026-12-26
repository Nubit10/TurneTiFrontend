'use client'

/**
 * Un cliente nuevo en tres pasos (SPEC-79): la institucion y su dueño, el plan con sus sedes, y el pago. La sede
 * principal existe siempre, con su administrador; las demas son opcionales. El dueño tiene su cuenta y no administra sedes.
 * Lo que recibe y lo que paga se ve siempre al lado. Al final deja a la mano cada cuenta: las contraseñas no se vuelven a ver.
 */
import { useLayoutEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import type { PlanElegido } from '@/components/plataforma/EleccionDelPlan'
import { EntregaDeAcceso } from '@/components/plataforma/EntregaDeAcceso'
import { cuentaPorCrear, ErrorDelFormulario, useGuardar } from '@/components/plataforma/formularios'
import { Button } from '@/components/ui/Button'
import Modal from '@/components/ui/Modal'
import { PasosDeVentana } from '@/components/ui/PasosDeVentana'
import { ErrorApi } from '@/lib/api/cliente'
import { enviar, useLectura } from '@/lib/api/plataforma'
import { RUTA_CLIENTES, RUTA_PLANES, type Cliente, type PlanesYCobro } from '@/lib/contratos/plataforma'
import { SECCION_CLIENTES } from '@/lib/permissions/rutas'
import { administradores, cuerpoDeLaSede, dondeFallo, nombreDeLaSede, problemaDeLasSedes, sedeNueva, usuarioDe, type ErrorDeCampo, type SedeNueva } from '@/lib/plataforma/cliente-nuevo'
import { terminaLoGratis, type PeriodoGratuito } from '@/lib/plataforma/periodo-gratuito'
import { hoyEnColombia } from '@/lib/plataforma/precios'
import { enLista } from '@/lib/plataforma/textos'
import { INSTITUCION_VACIA, PasoInstitucion } from './nuevo/PasoInstitucion'
import { PasoPago } from './nuevo/PasoPago'
import { PasoSedes } from './nuevo/PasoSedes'
import { BarraDelResumen, TarjetaDelResumen } from './nuevo/ResumenDelCliente'

const PASOS = ['Institución y dueño', 'Plan y sedes', 'Pago']
type Paso = ErrorDeCampo['paso']

export default function ClienteNuevo({ onClose, onCreado }: { onClose: () => void; onCreado: () => void }) {
  const router = useRouter()
  const principio = useRef<HTMLDivElement>(null)
  const formulario = useRef<HTMLFormElement>(null)
  const { datos: planes, error: falloDePlanes } = useLectura<PlanesYCobro>(RUTA_PLANES)
  const [paso, setPaso] = useState<Paso>(1)
  const [institucion, setInstitucion] = useState(INSTITUCION_VACIA)
  const [dueno, setDueno] = useState(cuentaPorCrear)
  const [elegido, setPlan] = useState<PlanElegido>({ planId: null, periodo: 'MONTHLY', acordado: null })
  const [sedes, setSedes] = useState<SedeNueva[]>(() => [sedeNueva(1, cuentaPorCrear())])
  const [gratis, setGratis] = useState<PeriodoGratuito | null>(null)
  const [empieza, setEmpieza] = useState(hoyEnColombia)
  const [contrato, setContrato] = useState('')
  const [malo, setMalo] = useState<ErrorDeCampo | null>(null)
  /** A donde va el foco al cambiar de paso: a su comienzo, o al campo con el error. */
  const [foco, setFoco] = useState<{ campo: string | null } | null>(null)
  const [creado, setCreado] = useState<Cliente | null>(null)
  const { guardando, error, setError, guardar } = useGuardar('No se pudo crear el cliente.')

  useLayoutEffect(() => {
    if (!foco) return
    const lugar = formulario.current?.querySelector<HTMLElement>(foco.campo ? `[data-campo="${foco.campo}"]` : '[data-inicio]')
    const control = lugar?.matches('input, h3') ? lugar : lugar?.querySelector<HTMLElement>('input, button')
    // Lo que esta en una seccion plegada no recibe el foco: su mensaje queda junto al campo.
    control?.focus({ preventScroll: true })
    ;(foco.campo ? lugar : principio.current)?.scrollIntoView({ block: foco.campo ? 'center' : 'start' })
  }, [foco])

  // El primero que se ofrece viene marcado: se ve siempre en la tarjeta y se cambia en el segundo paso.
  const plan: PlanElegido = { ...elegido, planId: elegido.planId ?? planes?.plans.find((p) => p.isActive)?.id ?? null }
  const elDelPlan = planes?.plans.find((p) => p.id === plan.planId) ?? null
  const gratisHasta = gratis ? terminaLoGratis(gratis, empieza) || null : null
  const conNombre = sedes.map((s, i) => ({ ...s, nombre: nombreDeLaSede(s, i, institucion.nombre) }))
  const personas = administradores(sedes)

  function irAlPaso(numero: Paso) {
    setError(null)
    setMalo(null)
    setPaso(numero)
    setFoco({ campo: null })
  }

  function llevarAlError(problema: ErrorDeCampo) {
    setError(null)
    setMalo(problema)
    setPaso(problema.paso)
    setFoco({ campo: problema.campo })
  }

  /** Cambiar algo quita el aviso: ya se esta corrigiendo. */
  const alEditar =
    <T,>(guardarlo: (valor: T) => void) =>
    (valor: T) => {
      setMalo(null)
      guardarlo(valor)
    }

  async function crear() {
    try {
      const cliente = await enviar<Cliente>(RUTA_CLIENTES, 'POST', {
        name: institucion.nombre.trim(),
        taxId: institucion.nit.trim() || null,
        kind: institucion.tipo,
        contactName: institucion.contacto.trim() || null,
        contactPhone: institucion.telefono.trim() || null,
        contactEmail: institucion.correo.trim() || null,
        planId: plan.planId,
        period: plan.periodo,
        agreedMonthlyPrice: plan.acordado,
        contractNumber: contrato.trim() || null,
        startsOn: empieza,
        trialEndsOn: gratisHasta,
        sites: conNombre.map(cuerpoDeLaSede),
        owner: { fullName: dueno.nombre.trim(), username: usuarioDe(dueno), password: dueno.password },
        admins: personas.map((p) => ({
          fullName: p.cuenta.nombre.trim(),
          username: usuarioDe(p.cuenta),
          password: p.cuenta.password,
          sites: p.sedes,
        })),
      })
      setCreado(cliente)
      onCreado()
    } catch (falla) {
      const problema = falla instanceof ErrorApi ? dondeFallo(falla.cuerpo, falla.message, personas) : null
      // El tercer paso no tiene donde ponerlo junto al campo: va abajo.
      if (!problema || problema.paso === 3) throw falla
      llevarAlError(problema)
    }
  }

  function alEnviar(evento: React.FormEvent) {
    evento.preventDefault()
    if (paso === 1) {
      irAlPaso(2)
      return
    }
    const problema = problemaDeLasSedes(sedes, institucion.nombre, dueno)
    if (problema) llevarAlError(problema)
    else if (paso === 2) irAlPaso(3)
    else void guardar(null, crear)
  }

  if (creado)
    return (
      <EntregaDeAcceso
        titulo="Cliente creado"
        descripcion={`Mándale sus datos al dueño y ${personas.length > 1 ? 'a cada administrador' : 'al administrador'}. Las contraseñas no se vuelven a ver.`}
        lugar={creado.name}
        plan={creado.plan?.name}
        gratisHasta={creado.trialEndsOn}
        accesos={[
          { nombre: dueno.nombre.trim(), rol: 'Dueño de la institución', usuario: usuarioDe(dueno), contrasena: dueno.password },
          ...personas.map((p) => ({
            nombre: p.cuenta.nombre.trim(),
            rol: 'Administrador',
            administra: enLista(p.sedes.map((i) => conNombre[i].nombre)),
            usuario: usuarioDe(p.cuenta),
            contrasena: p.cuenta.password,
          })),
        ]}
        onClose={onClose}
        secundario={{ texto: 'Ver el cliente', alTocar: () => router.push(`${SECCION_CLIENTES}/${creado.id}`) }}
      />
    )

  const resumen = planes ? { institucion: institucion.nombre, plan: elDelPlan, elegido: plan, planes, sedes: conNombre, gratisHasta } : null
  return (
    <Modal
      open
      onClose={guardando ? () => {} : onClose}
      size="2xl"
      title="Nuevo cliente"
      description="Al terminar, la institución queda lista para entrar, con su dueño, su plan y quien administra cada sede."
      footer={
        <div className="space-y-3">
          {resumen ? <BarraDelResumen {...resumen} /> : null}
          <div className="flex w-full items-center justify-between gap-3">
            <Button type="button" variant="secondary" disabled={guardando} onClick={() => (paso === 1 ? onClose() : irAlPaso(paso === 3 ? 2 : 1))}>
              {paso === 1 ? 'Cancelar' : 'Atrás'}
            </Button>
            <Button type="submit" form="cliente-nuevo" loading={guardando} disabled={!elDelPlan}>
              {paso === 1 ? 'Seguir al plan y las sedes' : paso === 2 ? 'Seguir al pago' : 'Crear cliente'}
            </Button>
          </div>
        </div>
      }
    >
      <div ref={principio} className="scroll-mt-5">
        <PasosDeVentana
          pasos={PASOS}
          actual={paso}
          // Hacia adelante pasa por el formulario: revisa lo escrito antes de seguir.
          alElegir={(numero) => {
            if (guardando || numero === paso) return
            if (numero < paso) irAlPaso(numero as Paso)
            else formulario.current?.requestSubmit()
          }}
          className="mb-5"
        />
        {planes && resumen ? (
          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_19rem]">
            <form id="cliente-nuevo" ref={formulario} onSubmit={alEnviar} className="min-w-0 space-y-5">
              {paso === 1 ? (
                <PasoInstitucion institucion={institucion} alCambiar={alEditar(setInstitucion)} dueno={dueno} alCambiarDueno={alEditar(setDueno)} error={malo} />
              ) : paso === 2 && elDelPlan ? (
                <PasoSedes
                  elegido={plan}
                  alElegirPlan={alEditar(setPlan)}
                  planes={planes.plans}
                  plan={elDelPlan}
                  sedes={sedes}
                  alCambiar={alEditar(setSedes)}
                  alAgregar={() => {
                    // Casi siempre es del mismo departamento: no se elige otra vez.
                    setSedes([...sedes, { ...sedeNueva(Math.max(...sedes.map((s) => s.id)) + 1, cuentaPorCrear(), sedes[0].id), departamento: sedes[sedes.length - 1].departamento }])
                    setFoco({ campo: `sites.${sedes.length}.name` })
                  }}
                  institucion={institucion.nombre.trim()}
                  error={malo}
                />
              ) : elDelPlan ? (
                <PasoPago
                  elegido={plan}
                  alCambiar={setPlan}
                  plan={elDelPlan}
                  cobro={planes.settings}
                  gratis={gratis}
                  alDarGratis={setGratis}
                  empieza={empieza}
                  alEmpezar={setEmpieza}
                  contrato={contrato}
                  alPonerContrato={setContrato}
                />
              ) : null}
              <ErrorDelFormulario mensaje={error} />
            </form>
            <TarjetaDelResumen {...resumen} />
          </div>
        ) : (
          <ErrorDelFormulario mensaje={falloDePlanes ?? 'Cargando los planes…'} />
        )}
      </div>
    </Modal>
  )
}
