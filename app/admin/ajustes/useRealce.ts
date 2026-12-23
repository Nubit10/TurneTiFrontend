'use client'

/**
 * Que parte de la vista previa se resalta (SPEC-59): la de la fila que se
 * señala con el mouse o el teclado, o la que se acaba de agregar o mover, un
 * momento: mientras dura, el mouse no la cambia (la fila se movio debajo de el).
 */
import { useCallback, useEffect, useRef, useState } from 'react'

const MS_REALCE = 2200

export function useRealce<T extends string>() {
  const [realce, setRealce] = useState<T | null>(null)
  const reloj = useRef<ReturnType<typeof setTimeout> | null>(null)

  const senalar = useCallback((id: T | null) => {
    if (!reloj.current) setRealce(id)
  }, [])

  const senalarUnMomento = useCallback((id: T) => {
    if (reloj.current) clearTimeout(reloj.current)
    setRealce(id)
    reloj.current = setTimeout(() => {
      reloj.current = null
      setRealce(null)
    }, MS_REALCE)
  }, [])

  useEffect(
    () => () => {
      if (reloj.current) clearTimeout(reloj.current)
    },
    [],
  )

  return { realce, senalar, senalarUnMomento }
}
