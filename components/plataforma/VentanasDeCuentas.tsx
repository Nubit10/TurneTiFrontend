'use client'

/** Crear y editar las cuentas de los clientes desde el panel del dueño (SPEC-67). */
import { useState } from 'react'
import { Campo, Entrada, InterruptorConAyuda, Seleccion } from '@/components/admin/Campos'
import { toast } from '@/components/ui/toast'
import { enviar } from '@/lib/api/plataforma'
import { RUTA_USUARIOS_DE_LA_PLATAFORMA, rutaDelUsuarioDeLaPlataforma, type Cliente, type CuentaDeLaPlataforma, type RolDeLaCuenta, type SedeDelCliente } from '@/lib/contratos/plataforma'
import { usuarioDe } from '@/lib/plataforma/cliente-nuevo'
import { enLista, institucionYSede, lugar, ROL_DE_LA_CUENTA, usuarioSugerido } from '@/lib/plataforma/textos'
import { EntregaDeAcceso } from './EntregaDeAcceso'
import { CampoDeContrasena, CamposDeLaCuenta, cuentaPorCrear, ErrorDelFormulario, OpcionesEnTarjetas, useGuardar, Ventana } from './formularios'
import { EtiquetaDeEstado } from './piezas'
import { cuerpoDelAlcance, mismoAlcance, SedesQueAdministra, sinSedes, type Alcance } from './SedesQueAdministra'

const ROLES: { valor: RolDeLaCuenta; titulo: string; detalle: string }[] = [
  { valor: 'ADMIN', titulo: ROL_DE_LA_CUENTA.ADMIN, detalle: 'Configura sus sedes' },
  { valor: 'ADMISSIONS', titulo: ROL_DE_LA_CUENTA.ADMISSIONS, detalle: 'Admite y llama' },
  { valor: 'PORTER', titulo: ROL_DE_LA_CUENTA.PORTER, detalle: 'Registra la llegada' },
  { valor: 'OWNER', titulo: ROL_DE_LA_CUENTA.OWNER, detalle: 'Ve su plan. No administra sedes' },
]

export function CrearCuenta({
  clientes,
  clienteId,
  rolInicial = 'ADMIN',
  onClose,
  onGuardada,
  alCrearCliente,
}: {
  clientes: Cliente[]
  clienteId?: string
  rolInicial?: RolDeLaCuenta
  onClose: () => void
  onGuardada: () => void
  /** La institucion todavia no esta: se crea con su plan, sus sedes y sus administradores. */
  alCrearCliente?: () => void
}) {
  const [cliente, setCliente] = useState(clienteId ?? '')
  const elegido = clientes.find((c) => c.id === cliente)
  const sedes = elegido?.sites ?? []
  const [sede, setSede] = useState(sedes[0]?.id ?? '')
  const [rol, setRol] = useState<RolDeLaCuenta>(rolInicial)
  /** El dueño es de la institucion: no se le elige sede. */
  const esDueno = rol === 'OWNER'
  const [alcance, setAlcance] = useState<Alcance>({ todas: false, ids: sedes[0] ? [sedes[0].id] : [] })
  // Con una sola sede no hay nada que elegir.
  const eligeSedes = rol === 'ADMIN' && sedes.length > 1
  const [cuenta, setCuenta] = useState(cuentaPorCrear)
  const [creada, setCreada] = useState(false)
  const { guardando, error, guardar } = useGuardar('No se pudo crear la cuenta.')
  const usuario = usuarioDe(cuenta)
  // Su sede de siempre: la primera de las que administra.
  const suSede = esDueno ? ((sedes.find((s) => s.isMain) ?? sedes[0])?.id ?? '') : !eligeSedes ? sede : alcance.todas ? sedes[0].id : (sedes.find((s) => alcance.ids.includes(s.id))?.id ?? '')
  const elegirCliente = (id: string) => {
    const primera = clientes.find((c) => c.id === id)?.sites[0]?.id
    setCliente(id)
    setSede(primera ?? '')
    setAlcance({ todas: false, ids: primera ? [primera] : [] })
  }

  async function crear() {
    await enviar(RUTA_USUARIOS_DE_LA_PLATAFORMA, 'POST', {
      siteId: suSede,
      role: rol,
      ...(eligeSedes ? cuerpoDelAlcance(alcance) : {}),
      fullName: cuenta.nombre.trim(),
      username: usuario,
      password: cuenta.password,
    })
    setCreada(true)
  }

  if (creada)
    return (
      <EntregaDeAcceso
        titulo="Cuenta creada"
        lugar={eligeSedes || esDueno ? (elegido?.name ?? '') : institucionYSede(elegido?.name, sedes.find((s) => s.id === sede)?.name ?? '')}
        plan={elegido?.plan?.name}
        accesos={[{ rol: esDueno ? 'Dueño de la institución' : ROL_DE_LA_CUENTA[rol], administra: eligeSedes ? (alcance.todas ? 'Todas las sedes' : enLista(sedes.filter((s) => alcance.ids.includes(s.id)).map((s) => s.name))) : undefined, usuario, contrasena: cuenta.password }]}
        onClose={onGuardada}
      />
    )

  return (
    <Ventana titulo="Nueva cuenta" formulario="cuenta-nueva" textoGuardar="Crear cuenta" guardando={guardando} sinCambios={!suSede} onClose={onClose}>
      <form id="cuenta-nueva" onSubmit={(e) => void guardar(e, crear)} className="space-y-5">
        {clienteId ? null : (
          <Campo etiqueta="Cliente">
            <Seleccion value={cliente} required onChange={(e) => elegirCliente(e.target.value)}>
              <option value="" disabled>
                Elige uno
              </option>
              {clientes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Seleccion>
          </Campo>
        )}
        {elegido ? (
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3">
            <p className="min-w-0 text-sm leading-5 text-slate-600">
              <span className="block break-words font-semibold text-slate-900">{elegido.name}</span>
              {elegido.plan ? `Plan ${elegido.plan.name}` : 'Todavía no tiene un plan. Asígnaselo en su ficha.'}
            </p>
            {elegido.plan ? <EtiquetaDeEstado estado={elegido.status} /> : null}
          </div>
        ) : alCrearCliente ? (
          <p className="text-[13px] leading-5 text-slate-600">
            ¿La institución no está en la lista?{' '}
            <button type="button" onClick={alCrearCliente} className="rounded font-semibold text-brand-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40">
              Crearla con su plan
            </button>
          </p>
        ) : null}
        <div>
          <p className="mb-1.5 text-[13px] font-medium text-slate-700">Rol</p>
          <OpcionesEnTarjetas etiqueta="Rol" opciones={ROLES} valor={rol} alElegir={setRol} columnas="sm:grid-cols-2" />
        </div>
        {eligeSedes ? (
          <SedesQueAdministra sedes={sedes} valor={alcance} alCambiar={setAlcance} />
        ) : esDueno ? null : (
          <Campo etiqueta="Sede">
            <Seleccion value={sede} onChange={(e) => setSede(e.target.value)} disabled={!sedes.length} required>
              {sedes.length ? null : <option value="">Primero elige el cliente</option>}
              {sedes.map((s) => (
                <option key={s.id} value={s.id}>
                  {[s.name, s.city].filter(Boolean).join(' · ')}
                </option>
              ))}
            </Seleccion>
          </Campo>
        )}
        <CamposDeLaCuenta cuenta={cuenta} alCambiar={setCuenta} sugerido={usuarioSugerido(cuenta.nombre)} />
        <ErrorDelFormulario mensaje={error} />
      </form>
    </Ventana>
  )
}

export function EditarCuenta({ cuenta, sedes, onClose, onGuardada }: { cuenta: CuentaDeLaPlataforma; /** Las de su cliente. */ sedes: SedeDelCliente[]; onClose: () => void; onGuardada: () => void }) {
  const [nombre, setNombre] = useState(cuenta.fullName)
  const [usuario, setUsuario] = useState(cuenta.username)
  const [password, setPassword] = useState('')
  const [activa, setActiva] = useState(cuenta.isActive)
  const alcanceDeHoy: Alcance = { todas: cuenta.allSites, ids: cuenta.sites.map((s) => s.id) }
  const [alcance, setAlcance] = useState(alcanceDeHoy)
  const eligeSedes = cuenta.role === 'ADMIN' && sedes.length > 1
  const deLaInstitucion = eligeSedes || cuenta.role === 'OWNER'
  const [entrega, setEntrega] = useState(false)
  const { guardando, error, guardar } = useGuardar('No se pudieron guardar los cambios.')

  // Solo lo que cambio: lo demas no se toca ni queda en la auditoria.
  const cambios = {
    fullName: nombre.trim() !== cuenta.fullName ? nombre.trim() : undefined,
    username: usuario !== cuenta.username ? usuario : undefined,
    password: password || undefined,
    isActive: activa !== cuenta.isActive ? activa : undefined,
    ...(eligeSedes && !mismoAlcance(alcance, alcanceDeHoy) ? cuerpoDelAlcance(alcance) : {}),
  }
  const sinCambios = Object.values(cambios).every((v) => v === undefined)

  async function cambiar() {
    await enviar(rutaDelUsuarioDeLaPlataforma(cuenta.id), 'PATCH', cambios)
    if (cambios.password) return setEntrega(true)
    toast.success('Cambios guardados', nombre.trim())
    onGuardada()
  }

  if (entrega)
    return (
      <EntregaDeAcceso
        titulo="Contraseña cambiada"
        descripcion={`La anterior de ${nombre.trim()} ya no sirve. Mándale la nueva: no se vuelve a ver.`}
        lugar={deLaInstitucion ? (cuenta.client?.name ?? '') : institucionYSede(cuenta.client?.name, cuenta.site.name)}
        accesos={[{ usuario, contrasena: password }]}
        onClose={onGuardada}
      />
    )

  return (
    <Ventana
      titulo="Editar la cuenta"
      descripcion={(cuenta.role === 'OWNER' ? [ROL_DE_LA_CUENTA.OWNER, cuenta.client?.name] : [ROL_DE_LA_CUENTA[cuenta.role], institucionYSede(cuenta.client?.name, cuenta.site.name), lugar(cuenta.site)]).filter(Boolean).join(' · ')}
      formulario="cuenta"
      textoGuardar="Guardar cambios"
      guardando={guardando}
      sinCambios={sinCambios || (eligeSedes && sinSedes(alcance))}
      onClose={onClose}
    >
      <form id="cuenta" onSubmit={(e) => void guardar(e, cambiar)} className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Nombre completo">
            <Entrada value={nombre} onChange={(e) => setNombre(e.target.value)} required minLength={3} maxLength={80} autoComplete="off" />
          </Campo>
          <Campo etiqueta="Usuario">
            <Entrada value={usuario} onChange={(e) => setUsuario(e.target.value.replace(/\s/g, ''))} required minLength={3} maxLength={40} autoCapitalize="none" autoComplete="off" spellCheck={false} />
          </Campo>
        </div>
        <CampoDeContrasena etiqueta="Contraseña nueva (opcional)" ayuda="Déjala vacía para no cambiarla. Al cambiarla, se cierran sus sesiones." valor={password} alCambiar={setPassword} opcional />
        {eligeSedes ? <SedesQueAdministra sedes={sedes} valor={alcance} alCambiar={setAlcance} /> : null}
        <InterruptorConAyuda titulo="Cuenta encendida" ayuda="Apagada, no puede entrar. Lo que hizo se conserva." etiqueta="Cuenta encendida" activo={activa} onChange={setActiva} />
        <ErrorDelFormulario mensaje={error} />
      </form>
    </Ventana>
  )
}
