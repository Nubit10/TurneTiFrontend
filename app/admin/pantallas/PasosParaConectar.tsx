'use client'

/**
 * La entrada VIEJA del televisor (SPEC-23): codigo del negocio + PIN de 3
 * digitos. Sigue hasta el 2026-12-28 solo para los televisores con la app de
 * antes (SPEC-40); los nuevos se vinculan con el codigo de 6 digitos.
 */
export default function PasosParaConectar({ pin, codigoDelNegocio }: { pin: string; codigoDelNegocio: string }) {
  return (
    <details className="group rounded-xl border border-borde bg-canvas px-4 py-3 text-sm">
      <summary className="cursor-pointer select-none font-semibold text-tinta-suave marker:text-slate-400">
        Solo para televisores viejos (hasta el 28 de diciembre)
      </summary>
      <div className="mt-3 space-y-2 text-slate-700">
        <p>Si el televisor todavía pide «código del negocio» y PIN, escribe:</p>
        <p>
          Código del negocio:{' '}
          {codigoDelNegocio ? <strong className="font-mono font-semibold">{codigoDelNegocio}</strong> : <span>el de tu negocio (pídelo a soporte)</span>}
        </p>
        <p>
          PIN: <strong className="font-mono text-base font-bold tracking-[0.2em]">{pin}</strong>
        </p>
        <p className="text-xs text-tinta-suave">Después de esa fecha la entrada vieja deja de servir: actualiza la app o abre /tv en el navegador del televisor.</p>
      </div>
    </details>
  )
}
