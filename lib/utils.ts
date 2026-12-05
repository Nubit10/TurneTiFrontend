import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

/**
 * Une clases de Tailwind RESOLVIENDO los choques: la ultima gana (`px-3` +
 * `pl-9` deja `pl-9` a la izquierda). Es la de los componentes de
 * `components/ui` hechos al estilo shadcn/ui; el `cn` de `lib/ui` solo pega.
 */
export function cn(...clases: ClassValue[]) {
  return twMerge(clsx(clases))
}
