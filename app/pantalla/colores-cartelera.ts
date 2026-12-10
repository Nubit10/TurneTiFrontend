/**
 * LOS AZULES DE LA PIEZA APROBADA.
 *
 * El resto del sistema usa el teal institucional (`brand`, en
 * tailwind.config.ts); la cartelera se aparta a proposito, porque el hospital
 * la aprobo con estos azules y es lo que espera ver en la sala. Viven aqui, y
 * no sueltos por el marcado, para que unificarlos algun dia con el teal sea
 * tocar este archivo y no cazarlos uno a uno.
 */
export const AZUL_PROFUNDO = '#0B3B7A'
export const AZUL_MEDIO = '#1B5FC1'
export const AZUL_CLARO = '#EFF5FD'

/**
 * El fondo de la fila del turno en curso: el azul medio apenas oscurecido.
 * Con el azul medio, el texto blanco quedaba en 6:1; con este llega a 7,4:1,
 * lo que pide una letra que se lee desde el fondo de la sala y por personas
 * con baja vision.
 */
export const AZUL_FILA_ACTUAL = '#1852AA'

/** Las filas anteriores: casi blancas, para que la actual sea la unica de color. */
export const FONDO_FILA = '#FBFCFE'

/**
 * El azul LISO del encabezado de la tabla, de la cajita del consultorio y del
 * pie (spec del TV, nov. 2026): antes era un degradado del medio al profundo;
 * plano se lee mas limpio y sigue siendo el azul aprobado.
 */
export const FONDO_AZUL = AZUL_PROFUNDO

/*
 * EL DISEÑO DE SPEC-24 (dic. 2026), la pieza que mando el dueño.
 */

/** El fondo de toda la sala: azul muy claro. */
export const FONDO_DE_LA_SALA = '#EAF2FC'
/** La cajita del consultorio o del turno: azul vivo, con un degradado leve. */
export const AZUL_VIVO = '#1A8BE6'
export const AZUL_VIVO_FONDO = 'linear-gradient(180deg, #2499EE 0%, #1478D6 100%)'
/** La cajita de la fila recien llamada: azul oscuro. */
export const AZUL_OSCURO_FONDO = 'linear-gradient(180deg, #0F4C9C 0%, #0B3B7A 100%)'
/** La fila recien llamada: azul claro con su borde. */
export const FONDO_FILA_LLAMADA = '#DDEBFB'
export const BORDE_FILA_LLAMADA = '#A8CBF2'
/** La fila de los titulos de las columnas. */
export const FONDO_TITULOS = '#F1F6FC'
/** El icono de la persona en las filas de antes. */
export const GRIS_AZULADO = '#6C85AD'
