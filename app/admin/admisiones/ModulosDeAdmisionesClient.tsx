'use client'

/**
 * Ventanillas del administrador (SPEC-50): el UNICO lugar donde se crean las
 * ventanillas y se dice quien atiende cada una y para que es (SPEC-75). Se llamaba «Admisiones»; en
 * pantalla, admision es registrar a la persona (SPEC-55).
 *
 * Van por piso y por sala de espera (SPEC-74): son las mismas salas de «Salas y
 * televisores», con la misma ventana para crearlas y editarlas. En que
 * televisores se ven lo decide la sala; aqui solo se dice.
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { DotsThree, Headset, PencilSimple, Plus, Tag, UserPlus, UsersThree } from '@phosphor-icons/react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import ConfirmModal from '@/components/ui/ConfirmModal'
import EmptyState from '@/components/ui/EmptyState'
import { Skeleton } from '@/components/ui/Loader'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { toast } from '@/components/ui/toast'
import { useSalas } from '@/app/admin/pantallas/useSalas'
import ChipsDeFunciones from '@/components/admisiones/ChipsDeFunciones'
import { DondeSeVera } from '@/components/salas/ElegirSala'
import VentanaDeSala from '@/components/salas/VentanaDeSala'
import type { PuestoDeLaSala } from '@/lib/admisiones/backend'
import { admisionistasActivas, permiteAsignar, ventanillaDeCadaPersona } from '@/lib/admisiones/modulos'
import { direccionDeSeccion } from '@/lib/ajustes/secciones'
import { mensajeDeError, pedir } from '@/lib/api/cliente'
import { rutaDelPuesto } from '@/lib/contratos/admisiones'
import { agruparPorPiso, nombreDelPiso, pisosEnUso } from '@/lib/pantallas/pisos'
import type { Sala } from '@/lib/pantallas/salas-del-backend'
import { cn } from '@/lib/ui'
import { pedirUsuarios } from '@/lib/api/usuarios-del-backend'
import type { Usuario } from '@/lib/usuarios/types'
import QuienAtiende, { type Personas } from './QuienAtiende'
import { useFunciones, type CatalogoDeFunciones } from './useFunciones'
import VentanaDeFunciones from './VentanaDeFunciones'
import VentanaDeVentanilla from './VentanaDeVentanilla'

const TELEVISORES = direccionDeSeccion('sala', 'televisores')

/** Va en la fila de los chips, con su misma altura: con nombre si no hay ninguna función, y solo el «+» si ya hay. */
function BotonDeFunciones({ ventanilla, alTocar }: { ventanilla: PuestoDeLaSala; alTocar: () => void }) {
  const vacia = ventanilla.funciones.length === 0
  return (
    <button
      type="button"
      onClick={alTocar}
      aria-label={`${vacia ? 'Agregar función a' : 'Cambiar las funciones de'} ${ventanilla.nombre}`}
      title={vacia ? undefined : 'Agregar o quitar funciones'}
      className={cn(
        // El borde invisible de `before` agranda la zona para el dedo sin agrandar el botón.
        'relative inline-flex h-[26px] items-center justify-center gap-1.5 rounded-full border border-dashed border-slate-300 bg-white text-[13px] font-semibold text-slate-600 transition-colors before:absolute before:-inset-2 before:content-[""]',
        'hover:border-solid hover:border-violet-300 hover:bg-violet-50 hover:text-violet-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
        vacia ? 'pl-2 pr-3' : 'w-[26px]',
      )}
    >
      <Plus size={12} weight="bold" aria-hidden />
      {vacia ? 'Agregar función' : null}
    </button>
  )
}

type Ventana =
  | { tipo: 'ventanilla'; sala: Sala | null; ventanilla: PuestoDeLaSala | null }
  | { tipo: 'datos'; sala: Sala }
  | { tipo: 'quitar-modulo'; sala: Sala }
  | { tipo: 'funciones' }
  | null

type CambiarVentanilla = (ventanilla: PuestoDeLaSala, cuerpo: Record<string, unknown> | null, aviso: string) => Promise<void>

export default function ModulosDeAdmisionesClient() {
  const { estado, salas, televisores, recargar } = useSalas()
  const catalogo = useFunciones()
  const [usuarios, setUsuarios] = useState<Usuario[] | null>(null)
  const [ventana, setVentana] = useState<Ventana>(null)
  const [quitando, setQuitando] = useState(false)

  const cargarUsuarios = useCallback(async () => {
    try {
      setUsuarios(await pedirUsuarios())
    } catch (error) {
      toast.error('No se pudieron cargar las admisionistas', mensajeDeError(error))
    }
  }, [])

  useEffect(() => {
    void cargarUsuarios()
  }, [cargarUsuarios])

  const conVentanillas = useMemo(() => salas.filter((s) => s.puestos.length > 0), [salas])
  const asignable = permiteAsignar(salas)
  const personas: Personas = useMemo(() => ({ lista: usuarios && admisionistasActivas(usuarios), ventanillaDe: ventanillaDeCadaPersona(salas) }), [usuarios, salas])
  const sinVentanilla = (personas.lista ?? []).filter((p) => !personas.ventanillaDe.has(p.id))

  const cambiarVentanilla: CambiarVentanilla = async (ventanilla, cuerpo, aviso) => {
    try {
      await pedir<unknown>(rutaDelPuesto(ventanilla.id), cuerpo ? { method: 'PATCH', body: JSON.stringify(cuerpo) } : { method: 'DELETE' })
      toast.success(aviso, ventanilla.nombre)
    } catch (error) {
      toast.error('No se pudo cambiar la ventanilla', mensajeDeError(error))
    } finally {
      await recargar()
    }
  }

  async function quitarModulo(sala: Sala) {
    setQuitando(true)
    try {
      for (const v of sala.puestos.filter((p) => p.activo)) await pedir<unknown>(rutaDelPuesto(v.id), { method: 'DELETE' })
      toast.info('Ventanillas quitadas', sala.nombre)
    } catch (error) {
      toast.error('No se pudieron quitar todas las ventanillas', mensajeDeError(error))
    } finally {
      setQuitando(false)
      setVentana(null)
      await recargar()
    }
  }

  if (estado.tipo === 'cargando') return <Skeleton className="h-80 rounded-2xl" />
  if (estado.tipo === 'error') {
    return (
      <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-4 text-sm text-red-800">
        <span>No se pudieron cargar las ventanillas: {estado.mensaje}</span>
        <Button size="sm" variant="secondary" onClick={() => void recargar()}>
          Reintentar
        </Button>
      </div>
    )
  }

  const cuantas = conVentanillas.reduce((n, s) => n + s.puestos.filter((p) => p.activo).length, 0)
  const botonNuevo = (
    <Button onClick={() => setVentana({ tipo: 'ventanilla', sala: null, ventanilla: null })}>
      <Plus size={16} weight="bold" aria-hidden /> Nueva ventanilla
    </Button>
  )

  return (
    <div className="space-y-5">
      {conVentanillas.length > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold text-tinta">Ventanillas ({cuantas})</h2>
          <div className="flex flex-wrap items-center gap-2">
            {catalogo.lista !== null ? (
              <Button variant="secondary" onClick={() => setVentana({ tipo: 'funciones' })}>
                <Tag size={16} weight="bold" aria-hidden /> Funciones
              </Button>
            ) : null}
            {botonNuevo}
          </div>
        </div>
      ) : null}

      {!asignable ? (
        <p role="note" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          El servidor aún no guarda quién atiende cada ventanilla: falta actualizarlo. Mientras tanto, cada admisionista elige la suya al entrar.
        </p>
      ) : null}

      {asignable && conVentanillas.length > 0 && personas.lista !== null && (personas.lista.length === 0 || sinVentanilla.length > 0) ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-borde bg-superficie px-4 py-3">
          <p className="min-w-0 flex-1 basis-72 text-sm text-slate-600">
            {personas.lista.length === 0
              ? 'Todavía no hay cuentas de admisionista. Al crearla en Usuarios eliges allí mismo su ventanilla.'
              : `Sin ventanilla asignada: ${sinVentanilla.map((p) => p.nombre).join(', ')}. ${sinVentanilla.length === 1 ? 'Elige una libre cada vez que entra' : 'Eligen una libre cada vez que entran'}.`}
          </p>
          <Link href="/admin/usuarios" className="inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-brand-700 hover:underline">
            <UserPlus size={16} aria-hidden /> {personas.lista.length === 0 ? 'Crear la cuenta' : 'Ir a Usuarios'}
          </Link>
        </div>
      ) : null}

      {conVentanillas.length === 0 ? (
        <EmptyState
          icon={Headset}
          title="Todavía no hay ventanillas"
          description="Crea la primera y elige la sala donde esperan sus pacientes. Después, en Usuarios, creas las cuentas de quienes llaman (admisionistas) y de quien registra en la entrada (portero)."
          action={botonNuevo}
        />
      ) : (
        agruparPorPiso(conVentanillas).map((grupo) => (
          <section key={grupo.piso} aria-label={nombreDelPiso(grupo.piso ?? 0)} className="space-y-4">
            <h3 className="text-sm font-bold text-slate-700">{nombreDelPiso(grupo.piso ?? 0)}</h3>
            {grupo.elementos.map((sala) => (
              <TarjetaDeLaSala
                key={sala.id}
                sala={sala}
                personas={personas}
                catalogo={catalogo}
                asignable={asignable}
                alAgregar={() => setVentana({ tipo: 'ventanilla', sala, ventanilla: null })}
                alEditar={(ventanilla) => setVentana({ tipo: 'ventanilla', sala, ventanilla })}
                alEditarDatos={() => setVentana({ tipo: 'datos', sala })}
                alQuitar={() => setVentana({ tipo: 'quitar-modulo', sala })}
                alCambiar={cambiarVentanilla}
              />
            ))}
          </section>
        ))
      )}

      {ventana?.tipo === 'ventanilla' ? (
        <VentanaDeVentanilla
          salaInicial={ventana.sala?.id ?? null}
          salas={salas}
          ventanilla={ventana.ventanilla}
          personas={personas}
          catalogo={catalogo}
          asignable={asignable}
          onClose={() => setVentana(null)}
          alGuardar={async () => {
            await Promise.all([recargar(), catalogo.recargar()])
          }}
          alCrearSala={recargar}
        />
      ) : null}
      {ventana?.tipo === 'funciones' ? <VentanaDeFunciones catalogo={catalogo} onClose={() => setVentana(null)} alCambiar={recargar} /> : null}
      {ventana?.tipo === 'datos' ? (
        <VentanaDeSala
          sala={ventana.sala}
          enUso={pisosEnUso(salas, televisores)}
          onClose={() => setVentana(null)}
          alGuardar={() => {
            setVentana(null)
            void recargar()
          }}
        />
      ) : null}
      <ConfirmModal
        open={ventana?.tipo === 'quitar-modulo'}
        onClose={() => setVentana(null)}
        onConfirm={() => {
          if (ventana?.tipo === 'quitar-modulo') void quitarModulo(ventana.sala)
        }}
        loading={quitando}
        title="Quitar las ventanillas"
        description={
          ventana?.tipo === 'quitar-modulo'
            ? `Se quitan las ventanillas de «${ventana.sala.nombre}». Las que ya atendieron a alguien quedan desactivadas. La sala no se borra.`
            : ''
        }
        confirmLabel="Quitar ventanillas"
        danger
      />
    </div>
  )
}

function TarjetaDeLaSala({
  sala,
  personas,
  catalogo,
  asignable,
  alAgregar,
  alEditar,
  alEditarDatos,
  alQuitar,
  alCambiar,
}: {
  sala: Sala
  personas: Personas
  catalogo: CatalogoDeFunciones
  asignable: boolean
  alAgregar: () => void
  alEditar: (ventanilla: PuestoDeLaSala) => void
  alEditarDatos: () => void
  alQuitar: () => void
  alCambiar: CambiarVentanilla
}) {
  const activas = sala.puestos.filter((p) => p.activo)
  return (
    <section aria-label={sala.nombre} className="rounded-2xl border border-borde bg-superficie">
      <header className="flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-borde px-5 py-4">
        <span aria-hidden className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700">
          <Headset size={22} weight="fill" />
        </span>
        <div className="min-w-0 flex-1 basis-48">
          <h4 className="break-words text-base font-bold text-tinta">{sala.nombre}</h4>
          <p className="text-[13px] text-tinta-suave">{activas.length === 1 ? '1 ventanilla' : `${activas.length} ventanillas`}</p>
        </div>
        <Badge tone={sala.admisionesEsperando > 0 ? 'blue' : 'slate'}>
          <UsersThree size={14} weight="fill" aria-hidden className="mr-1" />
          {sala.admisionesEsperando === 1 ? '1 persona espera' : `${sala.admisionesEsperando} personas esperan`}
        </Badge>
        <div className="flex items-center gap-1">
          <Button size="sm" variant="secondary" onClick={alAgregar}>
            <Plus size={14} weight="bold" aria-hidden /> Agregar ventanilla
          </Button>
          <button type="button" onClick={alEditarDatos} aria-label={`Editar ${sala.nombre}`} title="Editar nombre y piso" className="grid h-10 w-10 place-items-center rounded-lg text-slate-500 hover:bg-slate-100">
            <PencilSimple size={18} aria-hidden />
          </button>
          <Menu etiqueta={`Más opciones de ${sala.nombre}`}>
            {(cerrar) => (
              <OpcionDelMenu
                peligro
                disabled={activas.length === 0 || activas.some((p) => p.ocupadoPor)}
                onClick={() => {
                  cerrar()
                  alQuitar()
                }}
              >
                Quitar todas las ventanillas
              </OpcionDelMenu>
            )}
          </Menu>
        </div>
      </header>

      {activas.length === 0 ? <p className="px-5 pt-4 text-sm text-tinta-suave">Todas sus ventanillas están desactivadas: aquí no se puede llamar a nadie.</p> : null}

      <ul className="divide-y divide-borde px-5">
        {[...activas, ...sala.puestos.filter((p) => !p.activo)].map((v) => (
          <li key={v.id} className={cn('grid grid-cols-[minmax(0,1fr)_2.5rem] items-center gap-x-4 gap-y-2 py-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,22rem)_2.5rem]', !v.activo && 'opacity-60')}>
            <div className="min-w-0">
              <p className="break-words font-semibold text-tinta">{v.nombre}</p>
              <p className="text-[13px] text-tinta-suave">
                N.º {v.numero} · {!v.activo ? 'Desactivada' : v.ocupadoPor ? `La está usando ${v.ocupadoPor}` : 'Libre ahora'}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-1.5 empty:hidden">
                <ChipsDeFunciones funciones={v.funciones} className="contents" />
                {v.activo && catalogo.lista !== null ? <BotonDeFunciones ventanilla={v} alTocar={() => alEditar(v)} /> : null}
              </div>
            </div>
            <div className="order-last col-span-2 min-w-0 sm:order-none sm:col-span-1">{asignable && v.activo ? <Asignar ventanilla={v} personas={personas} alCambiar={alCambiar} /> : null}</div>
            <Menu etiqueta={`Más opciones de ${v.nombre}`}>
              {(cerrar) => (
                <>
                  <OpcionDelMenu
                    onClick={() => {
                      cerrar()
                      alEditar(v)
                    }}
                  >
                    Editar ventanilla
                  </OpcionDelMenu>
                  <OpcionDelMenu
                    disabled={v.activo && Boolean(v.ocupadoPor)}
                    onClick={() => {
                      cerrar()
                      void alCambiar(v, { isActive: !v.activo }, v.activo ? 'Ventanilla desactivada' : 'Ventanilla activada')
                    }}
                  >
                    {v.activo ? 'Desactivar' : 'Activar'}
                  </OpcionDelMenu>
                  {v.activo ? (
                    <>
                      <OpcionDelMenu
                        peligro
                        disabled={Boolean(v.ocupadoPor)}
                        onClick={() => {
                          cerrar()
                          void alCambiar(v, null, 'Ventanilla quitada')
                        }}
                      >
                        Quitar ventanilla
                      </OpcionDelMenu>
                      <p className="px-3 pb-2 pt-1 text-xs leading-5 text-tinta-suave">
                        {v.ocupadoPor ? `La está usando ${v.ocupadoPor}: no se puede quitar ahora.` : 'Si ya atendió a alguien, quitarla la desactiva para no perder su historial.'}
                      </p>
                    </>
                  ) : null}
                </>
              )}
            </Menu>
          </li>
        ))}
      </ul>

      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-borde px-5 py-3">
        <DondeSeVera sala={sala} className="text-[13px]" />
        <Link href={TELEVISORES} className="text-[13px] font-semibold text-brand-700 hover:underline">
          Salas y televisores
        </Link>
      </div>
    </section>
  )
}

/** Quien atiende la ventanilla: se guarda al elegir. */
function Asignar({ ventanilla, personas, alCambiar }: { ventanilla: PuestoDeLaSala; personas: Personas; alCambiar: CambiarVentanilla }) {
  const [guardando, setGuardando] = useState<string | null>(null)
  const asignada = ventanilla.asignadaA
  const actual = guardando ?? asignada?.usuarioId ?? ''

  async function elegir(usuarioId: string) {
    if (usuarioId === actual) return
    setGuardando(usuarioId)
    const nombre = personas.lista?.find((p) => p.id === usuarioId)?.nombre
    await alCambiar(ventanilla, { userId: usuarioId || null }, nombre ? `La atiende ${nombre}` : 'Quedó sin asignar')
    setGuardando(null)
  }

  // Sin la lista de cuentas se dice quien la atiende, sin poder cambiarlo.
  if (asignada && !personas.lista?.some((p) => p.id === asignada.usuarioId)) return <p className="text-sm text-slate-600">La atiende {asignada.nombre}</p>
  return <QuienAtiende personas={personas} valor={actual} etiqueta={`Quién atiende ${ventanilla.nombre}`} ventanillaId={ventanilla.id} onChange={(id) => void elegir(id)} disabled={guardando !== null} />
}

function Menu({ etiqueta, children }: { etiqueta: string; children: (cerrar: () => void) => React.ReactNode }) {
  const [abierto, setAbierto] = useState(false)
  return (
    <Popover open={abierto} onOpenChange={setAbierto}>
      <PopoverTrigger asChild>
        <button type="button" aria-label={etiqueta} className="grid h-10 w-10 place-items-center rounded-lg text-slate-500 hover:bg-slate-100">
          <DotsThree size={20} weight="bold" aria-hidden />
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-64 p-1">
        {children(() => setAbierto(false))}
      </PopoverContent>
    </Popover>
  )
}

function OpcionDelMenu({ children, onClick, disabled, peligro }: { children: React.ReactNode; onClick: () => void; disabled?: boolean; peligro?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        'flex min-h-11 w-full items-center rounded-lg px-3 text-left text-sm disabled:cursor-not-allowed disabled:opacity-40',
        peligro ? 'text-red-600 hover:bg-red-50' : 'hover:bg-slate-100',
      )}
    >
      {children}
    </button>
  )
}
