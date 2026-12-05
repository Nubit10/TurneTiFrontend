/**
 * EL ASPECTO DE TODO CONTROL DE FORMULARIO, EN UN SOLO SITIO.
 *
 * Campo de texto, selector, fecha y hora comparten alto, borde, radio y anillo
 * de foco: en una fila de filtros nada baila. Borde gris fino con una sombra
 * de un pixel (la superficie se lee "apoyada"), y el foco es el azul de acento
 * del sistema en un anillo suave, no un borde grueso.
 */
export const CONTROL =
  'h-10 w-full min-w-0 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.04)] outline-none transition-[border-color,box-shadow,background-color] duration-150 placeholder:font-normal placeholder:text-slate-400 hover:border-slate-300 focus-visible:border-brand-500 focus-visible:ring-[3px] focus-visible:ring-brand-500/15 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-50 disabled:text-slate-400 disabled:shadow-none aria-[invalid=true]:border-red-400 aria-[invalid=true]:ring-red-500/15'

/** La superficie flotante de listas, calendarios y avisos. */
export const FLOTANTE =
  'z-[80] rounded-xl border border-slate-200 bg-white text-slate-900 shadow-[0_4px_6px_-2px_rgba(15,23,42,0.05),0_12px_28px_-6px_rgba(15,23,42,0.14)] outline-none origin-[var(--radix-popper-transform-origin)] data-[state=open]:animate-flotante-entra data-[state=closed]:animate-flotante-sale'

/** El rotulo de un campo: una linea corta, sin versalitas. */
export const ROTULO_DE_CAMPO = 'mb-1.5 block text-[13px] font-medium leading-5 text-slate-700'
