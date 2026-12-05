import type { Icon } from '@phosphor-icons/react'

type EmptyStateProps = {
  icon: Icon
  title: string
  description?: string
  action?: React.ReactNode
}

/** El estado vacio: icono discreto, una frase y, si cabe, la accion que lo llena. */
export default function EmptyState({ icon: Icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="flex min-h-[240px] flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50/40 px-6 py-12 text-center">
      <div className="grid h-10 w-10 place-items-center rounded-lg border border-slate-200 bg-white text-slate-400">
        <Icon size={20} />
      </div>
      <h3 className="mt-4 text-[15px] font-semibold tracking-[-0.01em] text-slate-900">{title}</h3>
      {description ? <p className="mt-1.5 max-w-md text-sm leading-6 text-slate-500">{description}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  )
}
