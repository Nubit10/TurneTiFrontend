/**
 * Con que valores arranca la configuracion del sistema.
 *
 * UNA SOLA FUENTE DE VERDAD, a proposito. Estos mismos valores estaban
 * copiados en el repositorio de memoria, en el de base de datos y en la
 * pantalla del televisor, y ya habian empezado a separarse: el volumen valia 1
 * en el codigo y 0.8 en la columna de la base, asi que el televisor arrancaba
 * sonando a un volumen y la administracion mostraba otro. En una pantalla cuyo
 * unico aviso al paciente es la campanita, que el volumen dependa de por donde
 * se mire no es un detalle.
 *
 * Es un dato puro del dominio: no sabe de Prisma, ni de React, ni de Next.
 */
import { ABREVIATURAS_INICIALES, COLUMNAS_INICIALES } from './columnas-cartelera'
import { FONDO_POR_DEFECTO } from './fondo-pantalla'
import type { ConfiguracionSistema } from './types'
import { VOZ_INICIAL } from './voz-del-llamado'

export const CONFIGURACION_INICIAL: ConfiguracionSistema = {
  audioActivo: true,
  volumen: 1,
  mensajePie: 'Bienvenido a la ESE Hospital San Rafael de Chinu. Por favor espere a ser llamado.',
  // Decision del hospital: voz activa, "Paciente {nombre}, consultorio número {N}".
  vozLlamado: { ...VOZ_INICIAL, campos: [...VOZ_INICIAL.campos] },
  // La cartelera con pacientes: la unica pantalla publica de turnos (decision
  // del hospital). Tambien es el respaldo de un diseño retirado.
  disenoPantalla: 'CARTELERA_PACIENTE',
  // Los medicos entran SOLO con su PIN: los enlaces se retiraron.
  accesoProfesionales: 'PIN',
  // La imagen institucional que el hospital entrego para la sala de espera.
  // Vacio significa lo mismo (ver `fondo-pantalla.ts`); el fondo liso se elige
  // con `SIN_FONDO`. La imagen es un adorno y nunca sostiene informacion.
  fondoPantalla: FONDO_POR_DEFECTO,
  // Paciente, Especialidad y N.º de consultorio, y las abreviaturas de los dos
  // servicios del hospital. Se cambian en Ajustes (ver `columnas-cartelera.ts`).
  columnasCartelera: COLUMNAS_INICIALES.map((columna) => ({ ...columna })),
  abreviaturas: ABREVIATURAS_INICIALES.map((abreviatura) => ({ ...abreviatura })),
  // Los nombres de fabrica de las secciones: el hospital los cambia en Ajustes.
  nombresSecciones: {},
  // Jornadas y duracion de consulta tipicas del hospital. El administrador las
  // cambia desde "Ajustes"; de aqui sale la parrilla del horario.
  duracionCitaMinutos: 15,
  jornadaMananaInicio: '07:00',
  jornadaMananaFin: '12:00',
  jornadaTardeInicio: '13:00',
  jornadaTardeFin: '17:00',
}
