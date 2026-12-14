/**
 * La guia para desarrolladores (`/desarrolladores`, SPEC-37) se arma con el
 * manifiesto del Backend (`GET /api/v1/integration/spec`). TypeScript puro:
 * lee el manifiesto y genera los ejemplos (curl, JavaScript, Python) de cada
 * comando. Nada de listas copiadas a mano: si el Backend suma un comando, un
 * evento o un error, la pagina lo muestra sola.
 */
import type { ComandoDelManifiesto, LimitesDelManifiesto, Manifiesto } from '@/lib/contratos/integraciones'

export type Lenguaje = 'curl' | 'javascript' | 'python'
export const LENGUAJES: ReadonlyArray<{ id: Lenguaje; texto: string }> = [
  { id: 'curl', texto: 'curl' },
  { id: 'javascript', texto: 'JavaScript' },
  { id: 'python', texto: 'Python' },
]
export const CLAVE_DEL_LENGUAJE = 'digiturno-desarrolladores-lenguaje'

export function esLenguaje(valor: unknown): valor is Lenguaje {
  return valor === 'curl' || valor === 'javascript' || valor === 'python'
}

const esObjeto = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const texto = (v: unknown): string => (typeof v === 'string' ? v : '')
const textos = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [])
const numero = (v: unknown, otro = 0): number => (typeof v === 'number' && Number.isFinite(v) ? v : otro)

/**
 * Lee el manifiesto. Sin comandos ni eventos no es un manifiesto (una pagina
 * de ngrok, un error): `null`. Lo que falte en lo demas queda vacio.
 */
export function leerManifiesto(cuerpo: unknown): Manifiesto | null {
  if (!esObjeto(cuerpo) || !Array.isArray(cuerpo.commands) || !Array.isArray(cuerpo.events)) return null
  const needs = esObjeto(cuerpo.needs) ? cuerpo.needs : {}
  const auth = esObjeto(cuerpo.authentication) ? cuerpo.authentication : {}
  const sobres = esObjeto(cuerpo.envelopes) ? cuerpo.envelopes : {}
  const limites = esObjeto(cuerpo.limits) ? cuerpo.limits : {}
  return {
    name: texto(cuerpo.name) || 'DigiTurno',
    version: texto(cuerpo.version) || 'v1',
    baseUrl: texto(cuerpo.baseUrl),
    openapi: texto(cuerpo.openapi),
    swaggerUi: texto(cuerpo.swaggerUi),
    websocket: texto(cuerpo.websocket),
    quickstart: textos(cuerpo.quickstart),
    needs: {
      once: texto(needs.once),
      perAppointment: textos(needs.perAppointment),
      toReceiveEvents: texto(needs.toReceiveEvents),
      privacy: texto(needs.privacy),
    },
    authentication: {
      api: texto(auth.api),
      inboundWebhook: texto(auth.inboundWebhook),
      websocket: texto(auth.websocket),
      outboundWebhook: texto(auth.outboundWebhook),
    },
    envelopes: { command: sobres.command ?? null, reply: sobres.reply ?? null, replyError: sobres.replyError ?? null, event: sobres.event ?? null },
    commands: cuerpo.commands.filter(esObjeto).map((c) => ({
      type: texto(c.type),
      scope: typeof c.scope === 'string' ? c.scope : null,
      rest: texto(c.rest),
      description: texto(c.description),
      data: esObjeto(c.data) ? c.data : {},
    })),
    events: cuerpo.events.filter(esObjeto).map((e) => ({ type: texto(e.type), when: texto(e.when), data: e.data ?? {} })),
    scopes: (Array.isArray(cuerpo.scopes) ? cuerpo.scopes : []).filter(esObjeto).map((s) => ({ scope: texto(s.scope), description: texto(s.description) })),
    errors: (Array.isArray(cuerpo.errors) ? cuerpo.errors : [])
      .filter(esObjeto)
      .map((e) => ({ code: texto(e.code), status: numero(e.status), description: texto(e.description) })),
    limits: leerLimites(limites),
    rules: textos(cuerpo.rules),
  }
}

function leerLimites(l: Record<string, unknown>): LimitesDelManifiesto {
  const codigos = esObjeto(l.websocketCloseCodes) ? l.websocketCloseCodes : {}
  return {
    requestsPerMinute: numero(l.requestsPerMinute),
    batchMaxItems: numero(l.batchMaxItems),
    idempotencyHours: numero(l.idempotencyHours),
    eventRetentionDays: numero(l.eventRetentionDays),
    webhookTimeoutSeconds: numero(l.webhookTimeoutSeconds),
    webhookRetrySeconds: Array.isArray(l.webhookRetrySeconds) ? l.webhookRetrySeconds.filter((n): n is number => typeof n === 'number') : [],
    webhookMaxAttempts: numero(l.webhookMaxAttempts),
    webhookDisableAfterFailures: numero(l.webhookDisableAfterFailures),
    websocketMaxConnections: numero(l.websocketMaxConnections),
    websocketCloseCodes: Object.fromEntries(Object.entries(codigos).map(([k, v]) => [k, texto(v)])),
  }
}

/** "comandos-appointment-upsert": ancla para compartir el enlace. */
export function ancla(prefijo: string, nombre: string): string {
  return `${prefijo}-${nombre.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')}`
}

export function json(valor: unknown): string {
  return JSON.stringify(valor, null, 2)
}

/** El sobre de un evento: el molde `envelopes.event` con su `type` y su `data`. */
export function sobreDelEvento(molde: unknown, tipo: string, data: unknown): unknown {
  const base = esObjeto(molde) ? molde : {}
  return { ...base, type: tipo, data }
}

export type RutaRest = { metodo: string; ruta: string }

/** "PUT /appointments/:externalId" -> `{ metodo: 'PUT', ruta: '/appointments/:externalId' }`. */
export function separarRest(rest: string): RutaRest | null {
  const partes = rest.trim().split(/\s+/)
  if (partes.length < 2 || !partes[1].startsWith('/')) return null
  return { metodo: partes[0].toUpperCase(), ruta: partes[1] }
}

/**
 * La peticion REST de un comando: los `:campos` de la ruta salen de `data` (y
 * no van en el cuerpo); en un GET lo demas va como query string.
 */
export function peticionRest(comando: ComandoDelManifiesto): { metodo: string; ruta: string; cuerpo: Record<string, unknown> | null; query: string } | null {
  const rest = separarRest(comando.rest)
  if (!rest) return null
  const resto: Record<string, unknown> = { ...comando.data }
  const ruta = rest.ruta.replace(/:([A-Za-z0-9_]+)/g, (_, campo: string) => {
    const valor = resto[campo]
    delete resto[campo]
    return encodeURIComponent(valor === undefined || valor === null ? `{${campo}}` : String(valor))
  })
  if (rest.metodo === 'GET' || rest.metodo === 'DELETE') {
    const query = new URLSearchParams()
    for (const [k, v] of Object.entries(resto)) {
      if (v === undefined || v === null) continue
      query.set(k, typeof v === 'object' ? JSON.stringify(v) : String(v))
    }
    const q = query.toString()
    return { metodo: rest.metodo, ruta, cuerpo: null, query: q ? `?${q}` : '' }
  }
  return { metodo: rest.metodo, ruta, cuerpo: resto, query: '' }
}

const sangrar = (s: string, espacios: number) => s.replace(/\n/g, `\n${' '.repeat(espacios)}`)
const conIdempotencia = (metodo: string) => metodo === 'POST' || metodo === 'PUT' || metodo === 'PATCH'
const comillasSimples = (s: string) => s.replace(/'/g, `'\\''`)

/** El ejemplo REST de un comando, en el lenguaje elegido. */
export function ejemploRest(comando: ComandoDelManifiesto, lenguaje: Lenguaje): string | null {
  const p = peticionRest(comando)
  if (!p) return null
  const destino = `${p.ruta}${p.query}`
  const idem = conIdempotencia(p.metodo)
  const cuerpo = p.cuerpo ? json(p.cuerpo) : null
  if (lenguaje === 'curl') {
    const lineas = [
      `curl -X ${p.metodo} "$DIGITURNO_API_URL${destino}"`,
      `  -H "Authorization: Bearer $DIGITURNO_API_KEY"`,
    ]
    if (idem) lineas.push(`  -H "Idempotency-Key: $(uuidgen)"`)
    if (cuerpo) lineas.push(`  -H "Content-Type: application/json"`, `  -d '${comillasSimples(JSON.stringify(p.cuerpo))}'`)
    return lineas.join(' \\\n')
  }
  if (lenguaje === 'javascript') {
    const cabeceras = [`Authorization: \`Bearer \${process.env.DIGITURNO_API_KEY}\``]
    if (idem) cabeceras.push(`'Idempotency-Key': crypto.randomUUID()`)
    if (cuerpo) cabeceras.push(`'Content-Type': 'application/json'`)
    return [
      `const res = await fetch(\`\${process.env.DIGITURNO_API_URL}${destino}\`, {`,
      `  method: '${p.metodo}',`,
      `  headers: {`,
      ...cabeceras.map((c) => `    ${c},`),
      `  },`,
      ...(cuerpo ? [`  body: JSON.stringify(${sangrar(cuerpo, 2)}),`] : []),
      `});`,
      `const reply = await res.json(); // { ok, status, data } o { ok: false, error }`,
    ].join('\n')
  }
  const cabeceras = [`"Authorization": f"Bearer {os.environ['DIGITURNO_API_KEY']}"`]
  if (idem) cabeceras.push(`"Idempotency-Key": str(uuid.uuid4())`)
  return [
    `import os${idem ? ', uuid' : ''}, requests`,
    ``,
    `res = requests.request(`,
    `    "${p.metodo}",`,
    `    f"{os.environ['DIGITURNO_API_URL']}${destino}",`,
    `    headers={${cabeceras.join(', ')}},`,
    ...(cuerpo ? [`    json=${sangrar(aPython(p.cuerpo), 4)},`] : []),
    `)`,
    `reply = res.json()  # { ok, status, data } o { ok: False, error }`,
  ].join('\n')
}

/** El sobre de un comando: `{ id, type, data }`. */
export function sobreDelComando(comando: ComandoDelManifiesto, id = 'cmd-0001'): { id: string; type: string; data: Record<string, unknown> } {
  return { id, type: comando.type, data: comando.data }
}

/** El webhook entrante firmado (HMAC-SHA256 de `t.cuerpo` con el secreto de entrada). */
export function ejemploWebhookEntrante(comando: ComandoDelManifiesto, lenguaje: Lenguaje): string {
  const data = json(comando.data)
  if (lenguaje === 'curl') {
    return [
      `BODY=$(printf '{"id":"%s","type":"${comando.type}","data":%s}' "$(uuidgen)" '${comillasSimples(JSON.stringify(comando.data))}')`,
      `T=$(date +%s)`,
      `V1=$(printf '%s.%s' "$T" "$BODY" | openssl dgst -sha256 -hmac "$DIGITURNO_INBOUND_SECRET" | sed 's/^.* //')`,
      `curl -X POST "$DIGITURNO_API_URL/webhook" \\`,
      `  -H "Content-Type: application/json" \\`,
      `  -H "X-DigiTurno-Integration: $DIGITURNO_INTEGRATION_ID" \\`,
      `  -H "X-DigiTurno-Signature: t=$T,v1=$V1" \\`,
      `  --data-binary "$BODY"`,
    ].join('\n')
  }
  if (lenguaje === 'javascript') {
    return [
      `import { createHmac, randomUUID } from 'node:crypto';`,
      ``,
      `const body = JSON.stringify({ id: randomUUID(), type: '${comando.type}', data: ${sangrar(data, 0)} });`,
      `const t = Math.floor(Date.now() / 1000);`,
      `const v1 = createHmac('sha256', process.env.DIGITURNO_INBOUND_SECRET).update(\`\${t}.\${body}\`).digest('hex');`,
      `await fetch(\`\${process.env.DIGITURNO_API_URL}/webhook\`, {`,
      `  method: 'POST',`,
      `  headers: {`,
      `    'Content-Type': 'application/json',`,
      `    'X-DigiTurno-Integration': process.env.DIGITURNO_INTEGRATION_ID,`,
      `    'X-DigiTurno-Signature': \`t=\${t},v1=\${v1}\`,`,
      `  },`,
      `  body, // ¡firme exactamente los mismos bytes que manda!`,
      `});`,
    ].join('\n')
  }
  return [
    `import hashlib, hmac, json, os, time, uuid, requests`,
    ``,
    `body = json.dumps({"id": str(uuid.uuid4()), "type": "${comando.type}", "data": ${aPython(comando.data)}}).encode()`,
    `t = str(int(time.time()))`,
    `v1 = hmac.new(os.environ["DIGITURNO_INBOUND_SECRET"].encode(), t.encode() + b"." + body, hashlib.sha256).hexdigest()`,
    `requests.post(`,
    `    f"{os.environ['DIGITURNO_API_URL']}/webhook",`,
    `    data=body,  # ¡firme exactamente los mismos bytes que manda!`,
    `    headers={`,
    `        "Content-Type": "application/json",`,
    `        "X-DigiTurno-Integration": os.environ["DIGITURNO_INTEGRATION_ID"],`,
    `        "X-DigiTurno-Signature": f"t={t},v1={v1}",`,
    `    },`,
    `)`,
  ].join('\n')
}

/** El JSON de Python (True/False/None) a partir de un valor de JS. */
export function aPython(valor: unknown): string {
  return json(valor)
    .replace(/(?<=[:[,\s])true(?=[,\]\s}]|$)/g, 'True')
    .replace(/(?<=[:[,\s])false(?=[,\]\s}]|$)/g, 'False')
    .replace(/(?<=[:[,\s])null(?=[,\]\s}]|$)/g, 'None')
}

export function ejemploProbarLlave(lenguaje: Lenguaje): string {
  if (lenguaje === 'curl') return `curl "$DIGITURNO_API_URL/me" -H "Authorization: Bearer $DIGITURNO_API_KEY"`
  if (lenguaje === 'javascript') {
    return [
      `const res = await fetch(\`\${process.env.DIGITURNO_API_URL}/me\`, {`,
      `  headers: { Authorization: \`Bearer \${process.env.DIGITURNO_API_KEY}\` },`,
      `});`,
      `console.log(res.status, await res.json());`,
    ].join('\n')
  }
  return [
    `import os, requests`,
    ``,
    `res = requests.get(f"{os.environ['DIGITURNO_API_URL']}/me",`,
    `                   headers={"Authorization": f"Bearer {os.environ['DIGITURNO_API_KEY']}"})`,
    `print(res.status_code, res.json())`,
  ].join('\n')
}

/** Verificar la firma de un aviso de DigiTurno (curl no recibe: se muestra Node). */
export function ejemploVerificarFirma(lenguaje: Lenguaje): string {
  if (lenguaje === 'python') {
    return [
      `import hmac, hashlib, time, os`,
      `from flask import request, abort`,
      ``,
      `@app.post("/digiturno/webhook")`,
      `def digiturno():`,
      `    sig = request.headers.get("X-DigiTurno-Signature", "")`,
      `    parts = dict(p.split("=", 1) for p in sig.split(",") if "=" in p)`,
      `    raw = request.get_data()`,
      `    expected = hmac.new(os.environ["DIGITURNO_WEBHOOK_SECRET"].encode(), f'{parts.get("t")}.'.encode() + raw, hashlib.sha256).hexdigest()`,
      `    if abs(time.time() - int(parts.get("t", 0))) > 300 or not hmac.compare_digest(parts.get("v1", ""), expected):`,
      `        abort(401)`,
      `    event = request.get_json()`,
      `    # deduplique por event["id"] (X-DigiTurno-Event-Id) y ordene por id`,
      `    return "", 200  # responda rápido; procese después`,
    ].join('\n')
  }
  return [
    `import { createHmac, timingSafeEqual } from 'node:crypto';`,
    ``,
    `app.post('/digiturno/webhook', express.raw({ type: 'application/json' }), (req, res) => {`,
    `  const [, t, v1] = (req.get('X-DigiTurno-Signature') ?? '').match(/^t=(\\d+),v1=([0-9a-f]{64})$/) ?? [];`,
    `  const expected = createHmac('sha256', process.env.DIGITURNO_WEBHOOK_SECRET).update(\`\${t}.\${req.body}\`).digest('hex');`,
    `  const fresh = Math.abs(Date.now() / 1000 - Number(t)) < 300;`,
    `  if (!v1 || !fresh || !timingSafeEqual(Buffer.from(v1), Buffer.from(expected))) return res.sendStatus(401);`,
    `  const event = JSON.parse(req.body);`,
    `  // deduplique por event.id (X-DigiTurno-Event-Id) y ordene por id`,
    `  res.sendStatus(200); // responda rápido; procese después`,
    `});`,
  ].join('\n')
}

/** Abrir el canal WebSocket, autenticarse y reanudar con `after`. */
export function ejemploWebSocket(lenguaje: Lenguaje): string {
  if (lenguaje === 'python') {
    return [
      `import asyncio, json, os, websockets`,
      ``,
      `async def main():`,
      `    last = None  # guarde el id del último evento procesado`,
      `    while True:`,
      `        try:`,
      `            async with websockets.connect(os.environ["DIGITURNO_WS_URL"]) as ws:`,
      `                await ws.send(json.dumps({"type": "auth", "apiKey": os.environ["DIGITURNO_API_KEY"], "after": last}))`,
      `                async for raw in ws:`,
      `                    msg = json.loads(raw)`,
      `                    if msg["type"] == "event":`,
      `                        handle(msg["event"])`,
      `                        last = msg["event"]["id"]`,
      `                    elif msg["type"] == "reply":`,
      `                        pass  # respuesta a un comando, por msg["id"]`,
      `        except websockets.ConnectionClosed as e:`,
      `            if e.code == 4001:`,
      `                raise  # llave inválida: no reintente`,
      `        await asyncio.sleep(3)`,
      ``,
      `asyncio.run(main())`,
    ].join('\n')
  }
  return [
    `let last = localStorage.getItem('digiturno:last') ?? undefined;`,
    `function connect() {`,
    `  const ws = new WebSocket(DIGITURNO_WS_URL);`,
    `  ws.onopen = () => ws.send(JSON.stringify({ type: 'auth', apiKey: DIGITURNO_API_KEY, after: last }));`,
    `  ws.onmessage = (m) => {`,
    `    const msg = JSON.parse(m.data);`,
    `    if (msg.type === 'event') { handle(msg.event); last = msg.event.id; }`,
    `    if (msg.type === 'reply') { /* respuesta a un comando, por msg.id */ }`,
    `  };`,
    `  ws.onclose = (e) => { if (e.code !== 4001) setTimeout(connect, 3000); };`,
    `}`,
    `connect();`,
  ].join('\n')
}

/** Consultar eventos: `GET /events?after=…&limit=500`. */
export function ejemploConsultaDeEventos(lenguaje: Lenguaje): string {
  if (lenguaje === 'curl') {
    return `curl "$DIGITURNO_API_URL/events?after=$LAST_EVENT_ID&limit=500" -H "Authorization: Bearer $DIGITURNO_API_KEY"\n# -> { "events": [...], "next": "evt_…", "hasMore": false }  (guarde "next")`
  }
  if (lenguaje === 'javascript') {
    return [
      `let after = await loadCursor(); // el último "next" guardado`,
      `do {`,
      `  const res = await fetch(\`\${process.env.DIGITURNO_API_URL}/events?after=\${after ?? ''}&limit=500\`, {`,
      `    headers: { Authorization: \`Bearer \${process.env.DIGITURNO_API_KEY}\` },`,
      `  });`,
      `  if (res.status === 410) { /* cursor_expired: relea GET /appointments y /tickets */ break; }`,
      `  const { events, next, hasMore } = await res.json();`,
      `  for (const event of events) handle(event);`,
      `  after = next; await saveCursor(next);`,
      `  if (!hasMore) break;`,
      `} while (true);`,
    ].join('\n')
  }
  return [
    `import os, requests`,
    ``,
    `after = load_cursor()  # el último "next" guardado`,
    `while True:`,
    `    res = requests.get(f"{os.environ['DIGITURNO_API_URL']}/events", params={"after": after or "", "limit": 500},`,
    `                       headers={"Authorization": f"Bearer {os.environ['DIGITURNO_API_KEY']}"})`,
    `    if res.status_code == 410:  # cursor_expired: relea GET /appointments y /tickets`,
    `        break`,
    `    body = res.json()`,
    `    for event in body["events"]:`,
    `        handle(event)`,
    `    after = body["next"]; save_cursor(after)`,
    `    if not body["hasMore"]:`,
    `        break`,
  ].join('\n')
}

/** Los reintentos en palabras: "1 min, 5 min, 30 min, 2 h, 6 h, 12 h". */
export function reintentosEnPalabras(segundos: readonly number[]): string {
  return segundos.map(segundosEnPalabras).join(', ')
}

function segundosEnPalabras(s: number): string {
  if (s < 60) return `${s} s`
  if (s < 3600) return `${Math.round(s / 60)} min`
  if (s < 86400) return `${Math.round(s / 3600)} h`
  return `${Math.round(s / 86400)} d`
}
