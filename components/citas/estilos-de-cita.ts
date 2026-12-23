import type { EstadoCita } from '@/lib/turnos/types'

/** Como se ve cada estado dentro de la agenda. */
export const estilosEstado: Record<
  EstadoCita,
  {
    /**
     * La franja de color de la fila de la cita, dentro de la tarjeta del doctor.
     *
     * EL COLOR VA EN UNA FRANJA A LA IZQUIERDA, no en el fondo entero. La
     * tarjeta es una lista de horas seguidas, y con cada fila pintada de su
     * color de punta a punta la columna se volvia un semaforo donde ya no se
     * leia ni el nombre del paciente ni la hora. La franja da el estado de
     * reojo y deja el fondo en paz para lo que de verdad hay que leer.
     */
    barra: string
    /**
     * El resto de la fila: un tinte muy claro del mismo color de la franja.
     *
     * Es el tono mas palido de la escala, casi blanco. Suficiente para que la
     * fila se agrupe con su franja y para que una columna de citas se lea como
     * una secuencia de estados sin tener que ir leyendo etiqueta por etiqueta;
     * no tanto como para que el nombre del paciente pierda contraste.
     */
    fila: string
    etiqueta: string
    tono: 'acento' | 'amber' | 'green' | 'slate'
  }
> = {
  PROGRAMADA: {
    barra: 'bg-brand-500',
    fila: 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50',
    etiqueta: 'Programada',
    tono: 'acento',
  },
  PRESENTADO: {
    barra: 'bg-amber-400',
    fila: 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50',
    etiqueta: 'Ya llegó',
    tono: 'amber',
  },
  ATENDIDA: {
    barra: 'bg-emerald-500',
    fila: 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50',
    etiqueta: 'Atendida',
    tono: 'green',
  },
  // No deberia pintarse nunca: el servidor no manda canceladas al horario.
  CANCELADA: {
    barra: 'bg-slate-300',
    fila: 'border-slate-200 bg-slate-50 hover:bg-slate-100',
    etiqueta: 'Cancelada',
    tono: 'slate',
  },
}
