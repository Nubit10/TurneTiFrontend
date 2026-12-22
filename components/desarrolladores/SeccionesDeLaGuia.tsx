'use client'

/**
 * El contenido de la guia, seccion por seccion (SPEC-37).
 *
 * Lo que explica como funciona la API (vias, autenticacion, el sobre, como
 * recibir eventos) se lee siempre, aunque el servidor no responda. Las listas
 * (comandos, eventos, permisos, errores, limites, reglas) salen del manifiesto:
 * mientras no llega, cada una muestra su lugar con "Reintentar".
 */
import { useMemo, useState, type ReactNode } from 'react'
import {
  ArrowRight,
  ArrowSquareOut,
  ArrowsLeftRight,
  Broadcast,
  CalendarCheck,
  DownloadSimple,
  GlobeHemisphereWest,
  Key,
  Lightning,
  MagnifyingGlass,
  Monitor,
  UserCheck,
  WebhooksLogo,
} from '@phosphor-icons/react'
import type { ComandoDelManifiesto, EventoDelManifiesto, Manifiesto } from '@/lib/contratos/integraciones'
import { camposDelEjemplo } from '@/lib/integraciones/guia'
import {
  ancla,
  ejemploConsultaDeEventos,
  ejemploProbarLlave,
  ejemploRest,
  ejemploVerificarFirma,
  ejemploWebSocket,
  ejemploWebhookEntrante,
  json,
  reintentosEnPalabras,
  separarRest,
  sobreDelComando,
  sobreDelEvento,
  type Lenguaje,
} from '@/lib/integraciones/manifiesto'
import { textoDeSegundos } from '@/lib/integraciones/panel'
import { cn } from '@/lib/ui'
import { BloqueDeCodigo, PestanasDelCodigo } from './BloqueDeCodigo'
import {
  Antetitulo,
  Aviso,
  Celda,
  EtiquetaDelMetodo,
  Mono,
  Parrafo,
  PendienteDelServidor,
  Seccion,
  Tabla,
  TablaDeCampos,
  Tarjeta,
  Titulo,
} from './piezas'

export type EstadoDelManifiesto = 'cargando' | 'error' | 'listo'

const TITULO_DEL_LENGUAJE: Record<Lenguaje, string> = { curl: 'curl', javascript: 'JavaScript (Node)', python: 'Python' }

/** Sobres de muestra mientras el manifiesto no llega (la misma forma que manda el Backend). */
const SOBRES_DE_MUESTRA = {
  command: { id: 'cmd-0001', type: 'appointment.upsert', data: {} },
  reply: { type: 'reply', id: 'cmd-0001', ok: true, status: 200, data: {} },
  replyError: { type: 'reply', id: 'cmd-0001', ok: false, status: 400, error: { code: 'validation_failed', message: 'Falta la fecha de la cita.', field: 'date' } },
  event: { id: 'evt_0001', type: 'ticket.called', occurredAt: '2026-12-11T15:00:00Z', data: {} },
}

interface Props {
  manifiesto: Manifiesto | null
  estado: EstadoDelManifiesto
  lenguaje: Lenguaje
  alReintentar: () => void
}

export function SeccionesDeLaGuia(props: Props) {
  const { manifiesto: m, lenguaje } = props
  const pendiente = (que: string) =>
    props.estado === 'listo' ? null : <PendienteDelServidor estado={props.estado === 'cargando' ? 'cargando' : 'error'} que={que} alReintentar={props.alReintentar} />
  return (
    <article className="text-[15px] leading-7">
      <Introduccion m={m} lenguaje={lenguaje} />
      <ComoFunciona />
      <InicioRapido m={m} lenguaje={lenguaje} />
      <Vias />
      <Autenticacion m={m} lenguaje={lenguaje} />
      <Sobre m={m} />
      <Permisos m={m} pendiente={pendiente('los permisos')} />
      <Comandos m={m} lenguaje={lenguaje} pendiente={pendiente('los comandos')} />
      <Eventos m={m} pendiente={pendiente('los eventos')} />
      <Recibir m={m} lenguaje={lenguaje} />
      <Errores m={m} pendiente={pendiente('los errores')} />
      <Limites m={m} pendiente={pendiente('los límites')} />
      <Reglas m={m} pendiente={pendiente('las reglas')} />
      <Referencia m={m} pendiente={pendiente('los enlaces a OpenAPI y Swagger')} />
    </article>
  )
}

/* ───────────────────────────── Primeros pasos ───────────────────────────── */

function Introduccion({ m, lenguaje }: { m: Manifiesto | null; lenguaje: Lenguaje }) {
  const necesidades = m?.needs
  return (
    <Seccion
      id="inicio"
      codigo={
        <>
          <Tarjeta className="space-y-3 p-4">
            <DatoDeConexion etiqueta="URL base" valor={m?.baseUrl} />
            <DatoDeConexion etiqueta="WebSocket" valor={m?.websocket} />
            <DatoDeConexion etiqueta="Versión" valor={m?.version} />
          </Tarjeta>
          <BloqueDeCodigo titulo={`Pruebe su llave · ${TITULO_DEL_LENGUAJE[lenguaje]}`} codigo={ejemploProbarLlave(lenguaje)} />
        </>
      }
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-full border border-[var(--g-borde)] bg-[var(--g-superficie)] px-2.5 py-0.5 font-mono text-xs text-[var(--g-suave)]">{m?.version ?? 'v1'}</span>
        <span className="rounded-full border border-[var(--g-borde)] bg-[var(--g-superficie)] px-2.5 py-0.5 text-xs text-[var(--g-suave)]">REST · Webhooks · WebSocket</span>
      </div>
      <h1 className="mt-4 text-[34px] font-semibold leading-[1.15] tracking-[-0.025em] text-[var(--g-tinta)] sm:text-[40px]">API de integración de Turnetix</h1>
      <p className="mt-4 max-w-2xl text-[17px] leading-8 text-[var(--g-suave)]">
        Conecte el sistema de su institución (Salud Plus, su HIS o cualquier otro) con Turnetix. Su sistema manda la agenda y la llegada de los pacientes;
        Turnetix le avisa cuando se crea, se llama o se atiende cada turno.
      </p>
      <p className="mt-3 max-w-2xl text-[15px] leading-7 text-[var(--g-suave)]">
        Esta guía explica todo lo necesario: cómo autenticarse, qué mandar, qué recibe de vuelta y qué hacer cuando algo falla. Cada ejemplo se puede copiar y
        cambia al lenguaje que elija arriba.
      </p>

      <div className="mt-8 grid gap-3 sm:grid-cols-3">
        <AtajoDeInicio href="#inicio-rapido" icono={<Lightning size={20} weight="duotone" />} titulo="Inicio rápido" texto="Su primera llamada en minutos." />
        <AtajoDeInicio href="#comandos" icono={<ArrowsLeftRight size={20} weight="duotone" />} titulo="Comandos" texto="Mandar agenda y llegadas." />
        <AtajoDeInicio href="#eventos" icono={<Broadcast size={20} weight="duotone" />} titulo="Eventos" texto="Saber qué pasa con cada turno." />
      </div>

      <Titulo id="que-necesitamos" nivel={3}>
        ¿Qué necesitamos de su sistema?
      </Titulo>
      <dl className="mt-4 grid gap-3">
        <Necesidad titulo="Una vez" texto={necesidades?.once || 'Crear la conexión en Turnetix (Ajustes → Sistema → Integraciones) y guardar la llave y los secretos que se muestran una sola vez.'} />
        <Necesidad
          titulo="Por cada cita"
          texto={
            necesidades?.perAppointment.length ? (
              <ul className="list-disc space-y-0.5 pl-5">
                {necesidades.perAppointment.map((n) => (
                  <li key={n}>{n}</li>
                ))}
              </ul>
            ) : (
              'Mandar la cita cuando se crea o cambia, y avisar cuando el paciente llega.'
            )
          }
        />
        <Necesidad titulo="Para recibir avisos" texto={necesidades?.toReceiveEvents || 'Una URL suya que reciba POST firmados, o un canal WebSocket abierto, o consultar los eventos cada cierto tiempo.'} />
      </dl>

      <Aviso tono="privacidad" titulo="Privacidad">
        {necesidades?.privacy || 'Los eventos no llevan el nombre ni los datos del paciente: solo identificadores. Su sistema los cruza con los suyos.'}
      </Aviso>
    </Seccion>
  )
}

function DatoDeConexion({ etiqueta, valor }: { etiqueta: string; valor?: string }) {
  return (
    <div className="min-w-0">
      <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--g-suave)]">{etiqueta}</p>
      {valor ? (
        <p className="mt-0.5 truncate font-mono text-[13px] text-[var(--g-tinta)]" title={valor}>
          {valor}
        </p>
      ) : (
        <p className="mt-0.5 text-[13px] text-[var(--g-suave)]">Se muestra cuando el servidor responda</p>
      )}
    </div>
  )
}

function AtajoDeInicio({ href, icono, titulo, texto }: { href: string; icono: ReactNode; titulo: string; texto: string }) {
  return (
    <a
      href={href}
      className="group rounded-xl border border-[var(--g-borde)] bg-[var(--g-fondo)] p-4 transition-colors hover:border-[var(--g-acento)] hover:bg-[var(--g-acento-suave)]"
    >
      <span className="text-[var(--g-acento)]" aria-hidden>
        {icono}
      </span>
      <p className="mt-2 flex items-center gap-1 font-semibold text-[var(--g-tinta)]">
        {titulo}
        <ArrowRight size={14} weight="bold" className="transition-transform group-hover:translate-x-0.5" aria-hidden />
      </p>
      <p className="text-sm text-[var(--g-suave)]">{texto}</p>
    </a>
  )
}

function Necesidad({ titulo, texto }: { titulo: string; texto: ReactNode }) {
  return (
    <div className="grid gap-1 rounded-xl border border-[var(--g-borde)] p-4 sm:grid-cols-[150px_1fr] sm:gap-4">
      <dt className="text-sm font-semibold text-[var(--g-tinta)]">{titulo}</dt>
      <dd className="text-sm leading-6 text-[var(--g-suave)]">{texto}</dd>
    </div>
  )
}

function ComoFunciona() {
  const pasos = [
    { icono: <CalendarCheck size={22} weight="duotone" />, quien: 'Su sistema', titulo: 'Manda la agenda', texto: 'Cada cita con su médico, hora y servicio. Si cambia, la vuelve a mandar con el mismo id.' },
    { icono: <UserCheck size={22} weight="duotone" />, quien: 'Su sistema', titulo: 'Avisa la llegada', texto: 'Cuando el paciente llega, Turnetix le da su turno y lo pone en la fila del médico.' },
    { icono: <Monitor size={22} weight="duotone" />, quien: 'Turnetix', titulo: 'Llama en la sala', texto: 'El médico llama, el televisor muestra el nombre del paciente y lo dice en voz alta.' },
    { icono: <Broadcast size={22} weight="duotone" />, quien: 'Turnetix', titulo: 'Le avisa', texto: 'Cada cambio (creado, llamado, atendido, no vino) llega a su sistema como un evento.' },
  ]
  return (
    <Seccion id="como-funciona">
      <Antetitulo>Primeros pasos</Antetitulo>
      <Titulo id="como-funciona-titulo">Cómo funciona</Titulo>
      <Parrafo>El recorrido de un paciente, de la cita al consultorio, y quién hace qué.</Parrafo>
      <ol className="mt-6 grid gap-3 md:grid-cols-2 2xl:grid-cols-4">
        {pasos.map((p, i) => (
          <li key={p.titulo} className="relative rounded-xl border border-[var(--g-borde)] bg-[var(--g-superficie)] p-5">
            <div className="flex items-center justify-between">
              <span className="grid h-10 w-10 place-items-center rounded-lg bg-[var(--g-acento-suave)] text-[var(--g-acento)]" aria-hidden>
                {p.icono}
              </span>
              <span className="font-mono text-xs text-[var(--g-suave)]">0{i + 1}</span>
            </div>
            <p className={cn('mt-4 text-[11px] font-semibold uppercase tracking-[0.06em]', p.quien === 'Turnetix' ? 'text-[var(--g-acento)]' : 'text-[var(--g-suave)]')}>{p.quien}</p>
            <p className="mt-0.5 font-semibold text-[var(--g-tinta)]">{p.titulo}</p>
            <p className="mt-1 text-sm leading-6 text-[var(--g-suave)]">{p.texto}</p>
          </li>
        ))}
      </ol>
    </Seccion>
  )
}

function InicioRapido({ m, lenguaje }: { m: Manifiesto | null; lenguaje: Lenguaje }) {
  const pasos = m?.quickstart.length
    ? m.quickstart
    : [
        'En Turnetix, entre como administrador a Ajustes → Sistema → Integraciones y toque «Nueva conexión».',
        'Elija los permisos que necesita su sistema y, si quiere recibir avisos, la URL de su webhook.',
        'Copie la llave y los secretos o descargue el archivo .env: solo se muestran una vez.',
        'Pruebe la llave con GET /me. Si responde 200, ya puede mandar comandos.',
      ]
  return (
    <Seccion
      id="inicio-rapido"
      codigo={
        <>
          <BloqueDeCodigo
            titulo=".env"
            codigo={[
              `DIGITURNO_API_URL=${m?.baseUrl || 'https://<su-servidor>/api/v1/integration'}`,
              'DIGITURNO_API_KEY=dtk_live_…',
              'DIGITURNO_INTEGRATION_ID=int_…',
              'DIGITURNO_INBOUND_SECRET=…   # firmar lo que usted manda por webhook',
              'DIGITURNO_WEBHOOK_SECRET=…   # verificar lo que Turnetix le manda',
              `DIGITURNO_WS_URL=${m?.websocket || 'wss://<su-servidor>/…'}`,
            ].join('\n')}
          />
          <BloqueDeCodigo titulo={`Probar la llave · ${TITULO_DEL_LENGUAJE[lenguaje]}`} codigo={ejemploProbarLlave(lenguaje)} />
        </>
      }
    >
      <Antetitulo>Primeros pasos</Antetitulo>
      <Titulo id="inicio-rapido-titulo">Inicio rápido</Titulo>
      <Parrafo>De cero a su primera llamada a la API.</Parrafo>
      <ol className="mt-6 space-y-0">
        {pasos.map((paso, i) => (
          <li key={paso} className="relative flex gap-4 pb-6 last:pb-0">
            {i < pasos.length - 1 ? <span className="absolute left-[15px] top-9 h-[calc(100%-2.25rem)] w-px bg-[var(--g-borde)]" aria-hidden /> : null}
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-[var(--g-borde)] bg-[var(--g-fondo)] text-sm font-semibold text-[var(--g-acento)]">
              {i + 1}
            </span>
            <p className="pt-1 text-[15px] leading-7 text-[var(--g-tinta)]">{paso}</p>
          </li>
        ))}
      </ol>
      <Aviso tono="cuidado" titulo="Guarde la llave en un lugar seguro">
        La llave da acceso a la agenda de su institución. No la ponga en el código de una página web ni en un repositorio: úsela solo desde su servidor.
      </Aviso>
    </Seccion>
  )
}

function Vias() {
  const vias = [
    {
      icono: <GlobeHemisphereWest size={22} weight="duotone" />,
      nombre: 'API REST',
      cuando: 'Su sistema manda la agenda cuando cambia y consulta lo que necesita.',
      ideal: 'Lo más simple. Ideal para empezar.',
    },
    {
      icono: <WebhooksLogo size={22} weight="duotone" />,
      nombre: 'Webhooks',
      cuando: 'Su sistema nos hace un POST firmado y recibe nuestros avisos en una URL suya.',
      ideal: 'Si ya trabaja con webhooks.',
    },
    {
      icono: <Lightning size={22} weight="duotone" />,
      nombre: 'WebSocket',
      cuando: 'Un canal abierto: comandos y eventos al instante, sin exponer una URL pública.',
      ideal: 'Si su servidor no recibe conexiones de afuera.',
    },
  ]
  const fila = (que: string, valores: ReactNode[]) => (
    <tr>
      <th scope="row" className="whitespace-nowrap px-4 py-3 text-left font-semibold text-[var(--g-tinta)]">
        {que}
      </th>
      {valores.map((v, i) => (
        <Celda key={i}>{v}</Celda>
      ))}
    </tr>
  )
  const no = <span className="text-[var(--g-suave)]">—</span>
  return (
    <Seccion id="vias">
      <Antetitulo>Primeros pasos</Antetitulo>
      <Titulo id="vias-titulo">Elija su vía</Titulo>
      <Parrafo>
        Los mismos comandos y eventos funcionan por cualquiera de las tres vías, con la misma llave. Puede combinarlas: por ejemplo, mandar por REST y recibir por
        webhook.
      </Parrafo>
      <div className="mt-6 grid gap-3 md:grid-cols-3">
        {vias.map((v) => (
          <Tarjeta key={v.nombre} className="flex flex-col">
            <span className="text-[var(--g-acento)]" aria-hidden>
              {v.icono}
            </span>
            <p className="mt-3 font-semibold text-[var(--g-tinta)]">{v.nombre}</p>
            <p className="mt-1 flex-1 text-sm leading-6 text-[var(--g-suave)]">{v.cuando}</p>
            <p className="mt-3 border-t border-[var(--g-borde)] pt-3 text-xs font-medium text-[var(--g-tinta)]">{v.ideal}</p>
          </Tarjeta>
        ))}
      </div>
      <Tabla columnas={['', 'API REST', 'Webhook', 'WebSocket', 'Consulta']}>
        {fila('Mandar comandos', ['Sí', 'Sí (entrante, firmado)', 'Sí', no])}
        {fila('Recibir eventos', [no, 'Sí (saliente, firmado)', 'Sí, al instante', <Mono key="c">GET /events</Mono>])}
        {fila('Necesita URL pública', ['No', 'Sí, para recibir', 'No', 'No'])}
      </Tabla>
    </Seccion>
  )
}

/* ───────────────────────────── Conceptos ───────────────────────────── */

function Autenticacion({ m, lenguaje }: { m: Manifiesto | null; lenguaje: Lenguaje }) {
  const muestra = m?.commands.find((c) => separarRest(c.rest)?.metodo === 'PUT') ?? m?.commands[0] ?? COMANDO_DE_MUESTRA
  const a = m?.authentication
  const partes: Array<{ id: string; titulo: string; corto: string; texto: string; codigo: string }> = [
    {
      id: 'autenticacion-api',
      titulo: 'API REST',
      corto: 'REST',
      texto: a?.api || 'Mande la llave en la cabecera Authorization: Bearer <llave> en cada petición.',
      codigo: ejemploProbarLlave(lenguaje),
    },
    {
      id: 'autenticacion-webhook-entrante',
      titulo: 'Webhook entrante (su sistema → Turnetix)',
      corto: 'Entrante',
      texto:
        a?.inboundWebhook ||
        'Firme el cuerpo exacto con HMAC-SHA256 y el secreto de entrada: v1 = HMAC(secreto, "<t>.<cuerpo>"). Mándelo en X-DigiTurno-Signature: t=<segundos>,v1=<hex>.',
      codigo: ejemploWebhookEntrante(muestra, lenguaje),
    },
    {
      id: 'autenticacion-websocket',
      titulo: 'WebSocket',
      corto: 'WebSocket',
      texto: a?.websocket || 'Al abrir el canal, el primer mensaje es auth con su llave. Turnetix responde ready y desde ahí acepta comandos.',
      codigo: json({ type: 'auth', apiKey: '<DIGITURNO_API_KEY>', after: '<último id de evento, opcional>' }),
    },
    {
      id: 'autenticacion-webhook-saliente',
      titulo: 'Webhook saliente (Turnetix → su sistema)',
      corto: 'Saliente',
      texto: a?.outboundWebhook || 'Cada aviso llega firmado con el secreto del webhook. Verifique la firma y la hora antes de confiar en el cuerpo.',
      codigo: ejemploVerificarFirma(lenguaje),
    },
  ]
  const [elegida, setElegida] = useState(partes[0].id)
  const actual = partes.find((p) => p.id === elegida) ?? partes[0]
  return (
    <Seccion
      id="autenticacion"
      codigo={
        <BloqueDeCodigo
          pestanas={
            <PestanasDelCodigo
              etiqueta="Ejemplo de autenticación"
              valor={elegida}
              alCambiar={setElegida}
              opciones={partes.map((p) => ({ id: p.id, texto: p.corto }))}
            />
          }
          codigo={actual.codigo}
        />
      }
    >
      <Antetitulo>Conceptos</Antetitulo>
      <Titulo id="autenticacion-titulo">Autenticación</Titulo>
      <Parrafo>
        Cada conexión tiene una llave y dos secretos. Las variables de los ejemplos (<Mono>DIGITURNO_API_URL</Mono>, <Mono>DIGITURNO_API_KEY</Mono>…) son las del
        archivo <Mono>.env</Mono> que se descarga al crear la conexión.
      </Parrafo>
      <div className="mt-6 space-y-3">
        {partes.map((p) => (
          <button
            key={p.id}
            id={p.id}
            type="button"
            onClick={() => setElegida(p.id)}
            aria-pressed={elegida === p.id}
            className={cn(
              'block w-full scroll-mt-24 rounded-xl border p-4 text-left transition-colors',
              elegida === p.id ? 'border-[var(--g-acento)] bg-[var(--g-acento-suave)]' : 'border-[var(--g-borde)] hover:border-[var(--g-borde-fuerte)]',
            )}
          >
            <p className="flex items-center gap-2 font-semibold text-[var(--g-tinta)]">
              <Key size={16} weight="duotone" className="text-[var(--g-acento)]" aria-hidden />
              {p.titulo}
            </p>
            <p className="mt-1 text-sm leading-6 text-[var(--g-suave)]">{p.texto}</p>
          </button>
        ))}
      </div>
    </Seccion>
  )
}

const COMANDO_DE_MUESTRA: ComandoDelManifiesto = {
  type: 'appointment.upsert',
  scope: 'appointments:write',
  rest: 'PUT /appointments/:externalId',
  description: '',
  data: { externalId: 'C-1001', date: '2026-12-12', time: '08:30', document: '1234567890', professionalId: 'MED-7' },
}

function Sobre({ m }: { m: Manifiesto | null }) {
  const fuente = m?.envelopes ?? SOBRES_DE_MUESTRA
  const sobres = [
    { id: 'comando', titulo: 'Comando', valor: fuente.command ?? SOBRES_DE_MUESTRA.command },
    { id: 'respuesta', titulo: 'Respuesta', valor: fuente.reply ?? SOBRES_DE_MUESTRA.reply },
    { id: 'error', titulo: 'Respuesta con error', valor: fuente.replyError ?? SOBRES_DE_MUESTRA.replyError },
    { id: 'evento', titulo: 'Evento', valor: fuente.event ?? SOBRES_DE_MUESTRA.event },
  ]
  const [elegido, setElegido] = useState(sobres[0].id)
  const actual = sobres.find((s) => s.id === elegido) ?? sobres[0]
  const campos: Array<[string, string]> = [
    ['id', 'Lo pone usted. Sirve de idempotencia: el mismo id dos veces no hace el cambio dos veces.'],
    ['type', 'Qué comando o evento es (por ejemplo appointment.upsert o ticket.called).'],
    ['data', 'Los datos del comando o del evento. Cada uno tiene los suyos (ver Comandos y Eventos).'],
    ['ok · status', 'Si se hizo y el código HTTP equivalente, también por webhook y WebSocket.'],
    ['error.code', 'Estable, para programar. No cambia entre versiones.'],
    ['error.message', 'En español, para mostrar a una persona.'],
    ['error.field', 'Qué campo de data falló, cuando aplica.'],
  ]
  return (
    <Seccion
      id="sobre"
      codigo={
        <BloqueDeCodigo
          pestanas={<PestanasDelCodigo etiqueta="Sobres" valor={elegido} alCambiar={setElegido} opciones={sobres.map((s) => ({ id: s.id, texto: s.titulo }))} />}
          codigo={json(actual.valor)}
        />
      }
    >
      <Antetitulo>Conceptos</Antetitulo>
      <Titulo id="sobre-titulo">El sobre</Titulo>
      <Parrafo>
        Todo lo que va y viene tiene la misma forma, por cualquier vía: un <strong className="text-[var(--g-tinta)]">sobre</strong> con el tipo de mensaje y sus
        datos. Aprenderlo una vez sirve para todo.
      </Parrafo>
      <ul className="mt-6 divide-y divide-[var(--g-borde)] border-y border-[var(--g-borde)]">
        {campos.map(([campo, texto]) => (
          <li key={campo} className="grid gap-1 py-3 sm:grid-cols-[140px_1fr] sm:gap-4">
            <span className="font-mono text-sm font-semibold text-[var(--g-tinta)]">{campo}</span>
            <span className="text-sm leading-6 text-[var(--g-suave)]">{texto}</span>
          </li>
        ))}
      </ul>
      <Aviso titulo="Reintentar es seguro">
        Si una petición se corta y no sabe si llegó, vuelva a mandarla con el mismo <Mono>id</Mono> (o la misma cabecera <Mono>Idempotency-Key</Mono> en REST).
        {m?.limits.idempotencyHours ? ` Turnetix recuerda cada id durante ${m.limits.idempotencyHours} h.` : ''}
      </Aviso>
    </Seccion>
  )
}

function Permisos({ m, pendiente }: { m: Manifiesto | null; pendiente: ReactNode }) {
  return (
    <Seccion id="permisos">
      <Antetitulo>Conceptos</Antetitulo>
      <Titulo id="permisos-titulo">Permisos</Titulo>
      <Parrafo>
        Cada llave solo puede hacer lo que se le marcó al crear la conexión. Si manda un comando sin su permiso, la respuesta es <Mono>403</Mono>. Pida solo los
        permisos que su sistema use.
      </Parrafo>
      {m ? (
        m.scopes.length ? (
          <Tabla columnas={['Permiso', 'Qué permite']}>
            {m.scopes.map((s) => (
              <tr key={s.scope}>
                <Celda className="whitespace-nowrap font-mono text-[13px]">{s.scope}</Celda>
                <Celda className="text-[var(--g-suave)]">{s.description}</Celda>
              </tr>
            ))}
          </Tabla>
        ) : null
      ) : (
        pendiente
      )}
    </Seccion>
  )
}

/* ───────────────────────────── Comandos ───────────────────────────── */

function Comandos({ m, lenguaje, pendiente }: { m: Manifiesto | null; lenguaje: Lenguaje; pendiente: ReactNode }) {
  return (
    <>
      <Seccion id="comandos">
        <Antetitulo>Comandos</Antetitulo>
        <Titulo id="comandos-titulo">Comandos</Titulo>
        <Parrafo>
          Lo que su sistema le pide a Turnetix: crear o cambiar una cita, registrar una llegada, consultar turnos. Cada comando se puede mandar por REST, por webhook
          o por WebSocket, con el mismo resultado.
        </Parrafo>
        {m ? (
          <ul className="mt-6 divide-y divide-[var(--g-borde)] overflow-hidden rounded-xl border border-[var(--g-borde)]">
            {m.commands.map((c) => {
              const rest = separarRest(c.rest)
              return (
                <li key={c.type}>
                  <a href={`#${ancla('comandos', c.type)}`} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-[var(--g-superficie)]">
                    <EtiquetaDelMetodo metodo={rest?.metodo ?? 'WS'} />
                    <span className="min-w-0 flex-1">
                      <span className="block font-mono text-sm font-semibold text-[var(--g-tinta)]">{c.type}</span>
                      {c.description ? <span className="block truncate text-sm text-[var(--g-suave)]">{c.description}</span> : null}
                    </span>
                    <span className="hidden font-mono text-xs text-[var(--g-suave)] md:block">{rest?.ruta}</span>
                  </a>
                </li>
              )
            })}
          </ul>
        ) : (
          pendiente
        )}
      </Seccion>
      {m?.commands.map((c) => <Comando key={c.type} comando={c} lenguaje={lenguaje} />)}
    </>
  )
}

type Via = 'rest' | 'webhook' | 'websocket'

function Comando({ comando, lenguaje }: { comando: ComandoDelManifiesto; lenguaje: Lenguaje }) {
  const rest = separarRest(comando.rest)
  const [via, setVia] = useState<Via>(rest ? 'rest' : 'webhook')
  const id = ancla('comandos', comando.type)
  const sobre = sobreDelComando(comando)
  const campos = useMemo(() => camposDelEjemplo(comando.data), [comando.data])

  let codigo: string
  if (via === 'rest') codigo = ejemploRest(comando, lenguaje) ?? ''
  else if (via === 'webhook') codigo = ejemploWebhookEntrante(comando, lenguaje)
  else codigo = `// Usted manda:\n${json(sobre)}`

  return (
    <Seccion
      id={id}
      codigo={
        <>
          <BloqueDeCodigo
            pestanas={
              <PestanasDelCodigo
                etiqueta={`Vías de ${comando.type}`}
                valor={via}
                alCambiar={setVia}
                opciones={[
                  { id: 'rest', texto: 'REST', apagada: rest ? undefined : 'Este comando no tiene ruta REST' },
                  { id: 'webhook', texto: 'Webhook' },
                  { id: 'websocket', texto: 'WebSocket' },
                ]}
              />
            }
            codigo={codigo}
          />
          <BloqueDeCodigo titulo="Respuesta · 200" alto="max-h-[220px]" codigo={json({ type: 'reply', id: sobre.id, ok: true, status: 200, data: {} })} />
        </>
      }
    >
      <div className="flex flex-wrap items-center gap-2">
        <EtiquetaDelMetodo metodo={rest?.metodo ?? 'WS'} />
        {rest ? <span className="break-all font-mono text-sm text-[var(--g-suave)]">{rest.ruta}</span> : <span className="text-sm text-[var(--g-suave)]">Solo por webhook o WebSocket</span>}
      </div>
      <h3 className="group mt-3 flex items-center gap-2 font-mono text-xl font-semibold tracking-[-0.01em] text-[var(--g-tinta)]">
        {comando.type}
        <a href={`#${id}`} className="text-[var(--g-suave)] opacity-0 transition-opacity focus:opacity-100 group-hover:opacity-100" aria-label={`Enlace a ${comando.type}`}>
          #
        </a>
      </h3>
      {comando.description ? <Parrafo>{comando.description}</Parrafo> : null}
      <div className="mt-4 flex flex-wrap gap-2 text-xs">
        <span className="rounded-full border border-[var(--g-borde)] px-2.5 py-1 text-[var(--g-suave)]">
          Permiso: <span className="font-mono text-[var(--g-tinta)]">{comando.scope ?? 'ninguno'}</span>
        </span>
        {rest && rest.metodo !== 'GET' ? (
          <span className="rounded-full border border-[var(--g-borde)] px-2.5 py-1 text-[var(--g-suave)]">
            Idempotente con <span className="font-mono text-[var(--g-tinta)]">Idempotency-Key</span>
          </span>
        ) : null}
      </div>
      <TablaDeCampos campos={campos} titulo={rest && (rest.metodo === 'GET' || rest.metodo === 'DELETE') ? 'Parámetros' : 'Campos de data'} />
    </Seccion>
  )
}

/* ───────────────────────────── Eventos ───────────────────────────── */

function Eventos({ m, pendiente }: { m: Manifiesto | null; pendiente: ReactNode }) {
  const [filtro, setFiltro] = useState('')
  const visibles = useMemo(() => {
    const f = filtro.trim().toLowerCase()
    const todos = m?.events ?? []
    return f ? todos.filter((e) => e.type.toLowerCase().includes(f) || e.when.toLowerCase().includes(f)) : todos
  }, [filtro, m?.events])
  return (
    <>
      <Seccion id="eventos">
        <Antetitulo>Eventos</Antetitulo>
        <Titulo id="eventos-titulo">Eventos</Titulo>
        <Parrafo>
          Lo que Turnetix le avisa a su sistema. Llegan por webhook, por WebSocket o por consulta, siempre en el mismo sobre y en orden por <Mono>id</Mono>. Puede
          llegar el mismo evento dos veces: deduplique por <Mono>id</Mono>.
        </Parrafo>
        {m ? (
          <>
            <Buscador valor={filtro} alCambiar={setFiltro} etiqueta="Filtrar eventos" />
            <ul className="mt-3 divide-y divide-[var(--g-borde)] overflow-hidden rounded-xl border border-[var(--g-borde)]">
              {visibles.map((e) => (
                <li key={e.type}>
                  <a href={`#${ancla('eventos', e.type)}`} className="flex flex-col gap-0.5 px-4 py-3 transition-colors hover:bg-[var(--g-superficie)] sm:flex-row sm:items-center sm:gap-4">
                    <span className="shrink-0 font-mono text-sm font-semibold text-[var(--g-tinta)] sm:w-60">{e.type}</span>
                    <span className="text-sm text-[var(--g-suave)]">{e.when}</span>
                  </a>
                </li>
              ))}
              {visibles.length === 0 ? <li className="px-4 py-6 text-center text-sm text-[var(--g-suave)]">Ningún evento coincide con «{filtro}».</li> : null}
            </ul>
          </>
        ) : (
          pendiente
        )}
      </Seccion>
      {m?.events.map((e) => <Evento key={e.type} evento={e} molde={m.envelopes.event} />)}
    </>
  )
}

function Evento({ evento, molde }: { evento: EventoDelManifiesto; molde: unknown }) {
  const id = ancla('eventos', evento.type)
  const campos = useMemo(() => camposDelEjemplo(evento.data), [evento.data])
  return (
    <Seccion id={id} codigo={<BloqueDeCodigo titulo="Sobre del evento" codigo={json(sobreDelEvento(molde, evento.type, evento.data))} />}>
      <div className="flex items-center gap-2">
        <span className="inline-flex h-5 items-center rounded bg-[var(--g-acento-suave)] px-1.5 text-[10px] font-bold uppercase tracking-wide text-[var(--g-acento)]">Evento</span>
      </div>
      <h3 className="group mt-3 flex items-center gap-2 font-mono text-xl font-semibold tracking-[-0.01em] text-[var(--g-tinta)]">
        {evento.type}
        <a href={`#${id}`} className="text-[var(--g-suave)] opacity-0 transition-opacity focus:opacity-100 group-hover:opacity-100" aria-label={`Enlace a ${evento.type}`}>
          #
        </a>
      </h3>
      {evento.when ? (
        <Parrafo>
          <span className="font-semibold text-[var(--g-tinta)]">Cuándo llega: </span>
          {evento.when}
        </Parrafo>
      ) : null}
      <TablaDeCampos campos={campos} />
    </Seccion>
  )
}

/* ───────────────────────────── Recibir eventos ───────────────────────────── */

function Recibir({ m, lenguaje }: { m: Manifiesto | null; lenguaje: Lenguaje }) {
  const l = m?.limits
  return (
    <>
      <Seccion id="recibir-webhook" codigo={<BloqueDeCodigo titulo={`Verificar la firma · ${lenguaje === 'python' ? 'Python (Flask)' : 'Node (Express)'}`} codigo={ejemploVerificarFirma(lenguaje)} />}>
        <Antetitulo>Recibir eventos</Antetitulo>
        <Titulo id="recibir">Webhook saliente</Titulo>
        <Parrafo>Turnetix hace un POST firmado a la URL que usted configuró, con el evento en el cuerpo y estas cabeceras:</Parrafo>
        <Tabla columnas={['Cabecera', 'Qué lleva']}>
          {[
            ['X-DigiTurno-Event', 'El tipo de evento (ticket.called…).'],
            ['X-DigiTurno-Event-Id', 'El id del evento: úselo para deduplicar.'],
            ['X-DigiTurno-Integration', 'El id de su conexión.'],
            ['X-DigiTurno-Signature', 't=<segundos>,v1=<HMAC-SHA256 de "t.cuerpo">'],
          ].map(([c, t]) => (
            <tr key={c}>
              <Celda className="whitespace-nowrap font-mono text-[13px]">{c}</Celda>
              <Celda className="text-[var(--g-suave)]">{t}</Celda>
            </tr>
          ))}
        </Tabla>
        <ul className="mt-6 space-y-2 text-[15px] leading-7 text-[var(--g-suave)]">
          <Punto>Responda 2xx{l?.webhookTimeoutSeconds ? ` en menos de ${l.webhookTimeoutSeconds} s` : ' rápido'} y procese después.</Punto>
          {l?.webhookRetrySeconds.length ? (
            <Punto>
              Si no responde, Turnetix reintenta tras {reintentosEnPalabras(l.webhookRetrySeconds)}
              {l.webhookMaxAttempts ? ` (hasta ${l.webhookMaxAttempts} intentos)` : ''}.
            </Punto>
          ) : (
            <Punto>Si no responde, Turnetix reintenta varias veces, cada vez más espaciado.</Punto>
          )}
          {l?.webhookDisableAfterFailures ? <Punto>Tras {l.webhookDisableAfterFailures} fallos seguidos el webhook se apaga; se reactiva desde el panel.</Punto> : null}
          <Punto>Rechace firmas viejas (más de 5 minutos) y compare la firma en tiempo constante.</Punto>
          <Punto>Deduplique por el id del evento y ordene por id.</Punto>
        </ul>
      </Seccion>

      <Seccion
        id="recibir-websocket"
        codigo={
          <>
            <BloqueDeCodigo titulo={lenguaje === 'python' ? 'Python (websockets)' : 'JavaScript'} codigo={ejemploWebSocket(lenguaje)} />
          </>
        }
      >
        <Antetitulo>Recibir eventos</Antetitulo>
        <Titulo id="recibir-websocket-titulo">WebSocket</Titulo>
        <Parrafo>Un canal abierto por el que llegan los eventos al instante y por el que también puede mandar comandos.</Parrafo>
        <ol className="mt-6 space-y-2 text-[15px] leading-7 text-[var(--g-suave)]">
          <Punto>
            Abra el canal en {m?.websocket ? <Mono>{m.websocket}</Mono> : <Mono>DIGITURNO_WS_URL</Mono>}.
          </Punto>
          <Punto>
            Mande primero <Mono>auth</Mono> con su llave. Turnetix responde <Mono>ready</Mono>.
          </Punto>
          <Punto>
            Para reanudar sin perder nada, mande en <Mono>after</Mono> el id del último evento que procesó.
          </Punto>
          <Punto>Turnetix manda un ping cada 30 s. Si el canal se cierra, vuelva a abrirlo tras unos segundos.</Punto>
          {l?.websocketMaxConnections ? <Punto>Máximo {l.websocketMaxConnections} canales abiertos por conexión.</Punto> : null}
        </ol>
        {l && Object.keys(l.websocketCloseCodes).length ? (
          <Tabla columnas={['Código de cierre', 'Qué significa']}>
            {Object.entries(l.websocketCloseCodes).map(([codigo, texto]) => (
              <tr key={codigo}>
                <Celda className="font-mono">{codigo}</Celda>
                <Celda className="text-[var(--g-suave)]">{texto}</Celda>
              </tr>
            ))}
          </Tabla>
        ) : null}
      </Seccion>

      <Seccion id="recibir-consulta" codigo={<BloqueDeCodigo titulo={TITULO_DEL_LENGUAJE[lenguaje]} codigo={ejemploConsultaDeEventos(lenguaje)} />}>
        <Antetitulo>Recibir eventos</Antetitulo>
        <Titulo id="recibir-consulta-titulo">Consulta de eventos</Titulo>
        <Parrafo>
          Si no puede recibir webhooks ni mantener un canal abierto, pida los eventos cada cierto tiempo. También sirve para recuperar lo que se perdió.
        </Parrafo>
        <ol className="mt-6 space-y-2 text-[15px] leading-7 text-[var(--g-suave)]">
          <Punto>
            Pida <Mono>GET /events?after=&lt;último id&gt;&amp;limit=500</Mono>. La respuesta es <Mono>{'{ events, next, hasMore }'}</Mono>.
          </Punto>
          <Punto>
            Guarde <Mono>next</Mono> y úselo en la siguiente consulta. Si <Mono>hasMore</Mono> es verdadero, pida de nuevo enseguida.
          </Punto>
          <Punto>
            Si responde <Mono>410 cursor_expired</Mono>, relea todo con <Mono>GET /appointments</Mono> y <Mono>/tickets</Mono>.
            {l?.eventRetentionDays ? ` Los eventos se guardan ${l.eventRetentionDays} días.` : ''}
          </Punto>
        </ol>
      </Seccion>
    </>
  )
}

function Punto({ children }: { children: ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="mt-[11px] h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--g-acento)]" aria-hidden />
      <span>{children}</span>
    </li>
  )
}

/* ───────────────────────────── Referencia ───────────────────────────── */

function Errores({ m, pendiente }: { m: Manifiesto | null; pendiente: ReactNode }) {
  const [filtro, setFiltro] = useState('')
  const f = filtro.trim().toLowerCase()
  const todos = m?.errors ?? []
  const visibles = f ? todos.filter((e) => `${e.code} ${e.status} ${e.description}`.toLowerCase().includes(f)) : todos
  return (
    <Seccion id="errores">
      <Antetitulo>Referencia</Antetitulo>
      <Titulo id="errores-titulo">Errores</Titulo>
      <Parrafo>
        Cuando algo falla, la respuesta trae <Mono>ok: false</Mono> y un <Mono>error</Mono> con <Mono>code</Mono> (para su programa) y <Mono>message</Mono> (para
        una persona). Programe contra el <Mono>code</Mono>, no contra el texto.
      </Parrafo>
      <div className="mt-5 flex flex-wrap gap-2 text-xs">
        <EtiquetaDeEstado status={400} texto="Corrija la petición" />
        <EtiquetaDeEstado status={401} texto="Llave o firma inválida" />
        <EtiquetaDeEstado status={429} texto="Espere y reintente" />
        <EtiquetaDeEstado status={500} texto="Reintente más tarde" />
      </div>
      {m ? (
        <>
          <Buscador valor={filtro} alCambiar={setFiltro} etiqueta="Buscar un error" />
          <Tabla columnas={['Código', 'HTTP', 'Qué pasó y qué hacer']} className="mt-3">
            {visibles.map((e) => (
              <tr key={e.code}>
                <Celda className="whitespace-nowrap font-mono text-[13px]">{e.code}</Celda>
                <Celda>{e.status ? <EtiquetaDeEstado status={e.status} /> : '—'}</Celda>
                <Celda className="text-[var(--g-suave)]">{e.description}</Celda>
              </tr>
            ))}
            {visibles.length === 0 ? (
              <tr>
                <td colSpan={3} className="px-4 py-6 text-center text-sm text-[var(--g-suave)]">
                  Ningún error coincide con «{filtro}».
                </td>
              </tr>
            ) : null}
          </Tabla>
        </>
      ) : (
        pendiente
      )}
    </Seccion>
  )
}

function EtiquetaDeEstado({ status, texto }: { status: number; texto?: string }) {
  const color =
    status >= 500
      ? 'bg-rose-500/10 text-rose-600 ring-rose-500/25 [[data-tema=oscuro]_&]:text-rose-400'
      : status >= 400
        ? 'bg-amber-500/10 text-amber-700 ring-amber-500/25 [[data-tema=oscuro]_&]:text-amber-400'
        : 'bg-emerald-500/10 text-emerald-600 ring-emerald-500/25 [[data-tema=oscuro]_&]:text-emerald-400'
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 font-mono text-xs font-semibold tabular-nums ring-1 ring-inset', color)}>
      {status}
      {texto ? <span className="font-sans font-medium">{texto}</span> : null}
    </span>
  )
}

function Limites({ m, pendiente }: { m: Manifiesto | null; pendiente: ReactNode }) {
  const l = m?.limits
  const filas: Array<[string, string, string]> = l
    ? [
        ['Peticiones por minuto', l.requestsPerMinute ? String(l.requestsPerMinute) : '', 'Por llave. Al pasarse, 429 con Retry-After.'],
        ['Elementos por lote', l.batchMaxItems ? String(l.batchMaxItems) : '', 'Máximo de citas en un solo comando de lote.'],
        ['Idempotencia', l.idempotencyHours ? `${l.idempotencyHours} h` : '', 'Tiempo que se recuerda cada id.'],
        ['Eventos guardados', l.eventRetentionDays ? `${l.eventRetentionDays} días` : '', 'Para la consulta con after.'],
        ['Responder un webhook', l.webhookTimeoutSeconds ? textoDeSegundos(l.webhookTimeoutSeconds) : '', 'Después cuenta como fallo.'],
        ['Intentos por aviso', l.webhookMaxAttempts ? String(l.webhookMaxAttempts) : '', l.webhookRetrySeconds.length ? reintentosEnPalabras(l.webhookRetrySeconds) : ''],
        ['Fallos que apagan el webhook', l.webhookDisableAfterFailures ? String(l.webhookDisableAfterFailures) : '', 'Seguidos. Se reactiva desde el panel.'],
        ['Canales WebSocket', l.websocketMaxConnections ? String(l.websocketMaxConnections) : '', 'Abiertos a la vez por conexión.'],
      ].filter(([, v]) => v) as Array<[string, string, string]>
    : []
  return (
    <Seccion id="limites">
      <Antetitulo>Referencia</Antetitulo>
      <Titulo id="limites-titulo">Límites</Titulo>
      <Parrafo>Los topes que protegen al hospital. Si su sistema los respeta, nunca verá un 429.</Parrafo>
      {m ? (
        <div className="mt-6 grid gap-3 sm:grid-cols-2 2xl:grid-cols-4">
          {filas.map(([k, v, nota]) => (
            <Tarjeta key={k} className="p-4">
              <p className="text-xs font-medium text-[var(--g-suave)]">{k}</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums tracking-[-0.02em] text-[var(--g-tinta)]">{v}</p>
              {nota ? <p className="mt-1 text-xs leading-5 text-[var(--g-suave)]">{nota}</p> : null}
            </Tarjeta>
          ))}
        </div>
      ) : (
        pendiente
      )}
    </Seccion>
  )
}

function Reglas({ m, pendiente }: { m: Manifiesto | null; pendiente: ReactNode }) {
  if (m && !m.rules.length) return <section id="reglas" />
  return (
    <Seccion id="reglas">
      <Antetitulo>Referencia</Antetitulo>
      <Titulo id="reglas-titulo">Reglas importantes</Titulo>
      <Parrafo>Lo que más se olvida al integrar. Revíselo antes de salir a producción.</Parrafo>
      {m ? (
        <ol className="mt-6 space-y-3">
          {m.rules.map((r, i) => (
            <li key={r} className="flex gap-4 rounded-xl border border-[var(--g-borde)] p-4 text-sm leading-6 text-[var(--g-tinta)]">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[var(--g-aviso)] text-xs font-bold text-amber-600 ring-1 ring-[var(--g-aviso-borde)]">{i + 1}</span>
              <span className="pt-0.5">{r}</span>
            </li>
          ))}
        </ol>
      ) : (
        pendiente
      )}
    </Seccion>
  )
}

function Referencia({ m, pendiente }: { m: Manifiesto | null; pendiente: ReactNode }) {
  return (
    <Seccion id="referencia" className="pb-24">
      <Antetitulo>Referencia</Antetitulo>
      <Titulo id="referencia-titulo">OpenAPI y Swagger</Titulo>
      <Parrafo>Todas las rutas con sus campos, para probarlas en el navegador o importarlas en Postman, Insomnia o su generador de clientes.</Parrafo>
      {m ? (
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          {m.swaggerUi ? (
            <EnlaceDeReferencia href={m.swaggerUi} icono={<ArrowSquareOut size={20} weight="duotone" />} titulo="Abrir Swagger" texto="Pruebe cada ruta desde el navegador." />
          ) : null}
          {m.openapi ? (
            <EnlaceDeReferencia
              href={m.openapi}
              descargar
              icono={<DownloadSimple size={20} weight="duotone" />}
              titulo="Descargar OpenAPI"
              texto="El archivo JSON para Postman o su generador."
            />
          ) : null}
        </div>
      ) : (
        pendiente
      )}
    </Seccion>
  )
}

function EnlaceDeReferencia({ href, icono, titulo, texto, descargar = false }: { href: string; icono: ReactNode; titulo: string; texto: string; descargar?: boolean }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      download={descargar ? 'turnetix-openapi.json' : undefined}
      className="group flex items-start gap-3 rounded-xl border border-[var(--g-borde)] p-4 transition-colors hover:border-[var(--g-acento)] hover:bg-[var(--g-acento-suave)]"
    >
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-[var(--g-acento-suave)] text-[var(--g-acento)]" aria-hidden>
        {icono}
      </span>
      <span>
        <span className="block font-semibold text-[var(--g-tinta)]">{titulo}</span>
        <span className="block text-sm text-[var(--g-suave)]">{texto}</span>
      </span>
    </a>
  )
}

function Buscador({ valor, alCambiar, etiqueta }: { valor: string; alCambiar: (v: string) => void; etiqueta: string }) {
  return (
    <label className="relative mt-6 block max-w-sm">
      <MagnifyingGlass size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--g-suave)]" aria-hidden />
      <input
        type="search"
        value={valor}
        onChange={(e) => alCambiar(e.target.value)}
        placeholder={`${etiqueta}…`}
        aria-label={etiqueta}
        className="h-10 w-full rounded-lg border border-[var(--g-borde)] bg-[var(--g-fondo)] pl-9 pr-3 text-sm text-[var(--g-tinta)] outline-none placeholder:text-[var(--g-suave)] focus:border-[var(--g-acento)] focus:ring-2 focus:ring-[var(--g-acento-borde)]"
      />
    </label>
  )
}
