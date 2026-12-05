/**
 * La eleccion de programas en la ficha del medico (Profesionales). La logica
 * es la misma que la de especialidades y vive en
 * `lib/catalogo-del-medico/eleccion.ts`; aqui solo se le dan los nombres de
 * programas que ya usan la ficha y sus pruebas.
 */
export {
  elegibles as programasElegibles,
  estadoDeLaLectura,
  hayQueLeer as hayQueLeerProgramas,
  idsAGuardar as programasAGuardar,
  idsParaGuardar,
  type EstadoDeLaLectura,
  type LecturaDeLaFicha,
} from '@/lib/catalogo-del-medico/eleccion'
