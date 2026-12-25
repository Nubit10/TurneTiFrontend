'use client'

/** Crear y editar las cuentas de los clientes desde el panel del dueño (SPEC-67). */
import { useState } from 'react'
import { Campo, Entrada, InterruptorConAyuda, Seleccion } from '@/components/admin/Campos'
import { toast } from '@/components/ui/toast'
import { enviar } from '@/lib/api/plataforma'
import { RUTA_USUARIOS_DE_LA_PLATAFORMA, rutaDelUsuarioDeLaPlataforma, type Cliente, type CuentaDeLaPlataforma, type RolDeLaCuenta } from '@/lib/contratos/plataforma'
import { lugar, ROL_DE_LA_CUENTA, usuarioSugerido } from '@/lib/plataforma/textos'
import { EntregaDeAcceso } from './EntregaDeAcceso'
import { CampoDeContrasena, CamposDeLaCuenta, cuentaPorCrear, ErrorDelFormulario, OpcionesEnTarjetas, useGuardar, Ventana } from './formularios'

const ROLES: { valor: RolDeLaCuenta; titulo: string; detalle: string }[] = [
  { valor: 'ADMIN', titulo: ROL_DE_LA_CUENTA.ADMIN, detalle: 'Configura su sede' },
  { valor: 'ADMISSIONS', titulo: ROL_DE_LA_CUENTA.ADMISSIONS, detalle: 'Admite y llama' },
  { valor: 'PORTER', titulo: ROL_DE_LA_CUENTA.PORTER, detalle: 'Registra la llegada' },
]

export function CrearCuenta({ clientes, clienteId, onClose, onGuardada }: { clientes: Cliente[]; clienteId?: string; onClose: () => void; onGuardada: () => void }) {
  const [cliente, setCliente] = useState(clienteId ?? '')
  const sedes = clientes.find((c) => c.id === cliente)?.sites ?? []
  const [sede, setSede] = useState(sedes[0]?.id ?? '')
  const [rol, setRol] = useState<RolDeLaCuenta>('ADMIN')
  const [esDueno, setEsDueno] = useState(false)
  const [cuenta, setCuenta] = useState(cuentaPorCrear)
  const [creada, setCreada] = useState(false)
  const { guardando, error, guardar } = useGuardar('No se pudo crear la cuenta.')
  const usuario = cuenta.usuario ?? usuarioSugerido(cuenta.nombre)

  async function crear() {
    await enviar(RUTA_USUARIOS_DE_LA_PLATAFORMA, 'POST', {
      siteId: sede,
      role: rol,
      isOwner: rol === 'ADMIN' && esDueno ? true : undefined,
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
        acceso={{ lugar: sedes.find((s) => s.id === sede)?.name ?? '', usuario, contrasena: cuenta.password }}
        onClose={onGuardada}
      />
    )

  return (
    <Ventana titulo="Nueva cuenta" formulario="cuenta-nueva" textoGuardar="Crear cuenta" guardando={guardando} sinCambios={!sede} onClose={onClose}>
      <form id="cuenta-nueva" onSubmit={(e) => void guardar(e, crear)} className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          {clienteId ? null : (
            <Campo etiqueta="Cliente">
              <Seleccion
                value={cliente}
                required
                onChange={(e) => {
                  setCliente(e.target.value)
                  setSede(clientes.find((c) => c.id === e.target.value)?.sites[0]?.id ?? '')
                }}
              >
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
          <Campo etiqueta="Sede" className={clienteId ? 'sm:col-span-2' : undefined}>
            <Seleccion value={sede} onChange={(e) => setSede(e.target.value)} disabled={!sedes.length} required>
              {sedes.length ? null : <option value="">Primero elige el cliente</option>}
              {sedes.map((s) => (
                <option key={s.id} value={s.id}>
                  {[s.name, s.city].filter(Boolean).join(' · ')}
                </option>
              ))}
            </Seleccion>
          </Campo>
        </div>
        <div>
          <p className="mb-1.5 text-[13px] font-medium text-slate-700">Rol</p>
          <OpcionesEnTarjetas etiqueta="Rol" opciones={ROLES} valor={rol} alElegir={setRol} columnas="sm:grid-cols-3" />
        </div>
        {rol === 'ADMIN' ? (
          <InterruptorConAyuda titulo="Es el dueño de la institución" ayuda="Ve «Mis sedes» y entra a todas." etiqueta="Es el dueño de la institución" activo={esDueno} onChange={setEsDueno} />
        ) : null}
        <CamposDeLaCuenta cuenta={cuenta} alCambiar={setCuenta} sugerido={usuarioSugerido(cuenta.nombre)} />
        <ErrorDelFormulario mensaje={error} />
      </form>
    </Ventana>
  )
}

export function EditarCuenta({ cuenta, onClose, onGuardada }: { cuenta: CuentaDeLaPlataforma; onClose: () => void; onGuardada: () => void }) {
  const [nombre, setNombre] = useState(cuenta.fullName)
  const [usuario, setUsuario] = useState(cuenta.username)
  const [password, setPassword] = useState('')
  const [activa, setActiva] = useState(cuenta.isActive)
  const [esDueno, setEsDueno] = useState(cuenta.isOwner)
  const [entrega, setEntrega] = useState(false)
  const { guardando, error, guardar } = useGuardar('No se pudieron guardar los cambios.')

  // Solo lo que cambio: lo demas no se toca ni queda en la auditoria.
  const cambios = {
    fullName: nombre.trim() !== cuenta.fullName ? nombre.trim() : undefined,
    username: usuario !== cuenta.username ? usuario : undefined,
    password: password || undefined,
    isActive: activa !== cuenta.isActive ? activa : undefined,
    isOwner: esDueno !== cuenta.isOwner ? esDueno : undefined,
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
        acceso={{ lugar: cuenta.site.name, usuario, contrasena: password }}
        onClose={onGuardada}
      />
    )

  return (
    <Ventana
      titulo="Editar la cuenta"
      descripcion={[ROL_DE_LA_CUENTA[cuenta.role], cuenta.site.name, lugar(cuenta.site)].filter(Boolean).join(' · ')}
      formulario="cuenta"
      textoGuardar="Guardar cambios"
      guardando={guardando}
      sinCambios={sinCambios}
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
        {cuenta.role === 'ADMIN' ? (
          <InterruptorConAyuda titulo="Es el dueño de la institución" ayuda="Ve «Mis sedes» y entra a todas." etiqueta="Es el dueño de la institución" activo={esDueno} onChange={setEsDueno} />
        ) : null}
        <InterruptorConAyuda titulo="Cuenta encendida" ayuda="Apagada, no puede entrar. Lo que hizo se conserva." etiqueta="Cuenta encendida" activo={activa} onChange={setActiva} />
        <ErrorDelFormulario mensaje={error} />
      </form>
    </Ventana>
  )
}
