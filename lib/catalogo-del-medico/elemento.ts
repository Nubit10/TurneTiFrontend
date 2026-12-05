/**
 * Lo que comparten los catalogos que el administrador arma DENTRO de un
 * servicio y asigna al medico: los programas (PYM, Cronicos...) y las
 * especialidades (Pediatria, Ginecologia...). Son cosas distintas para el
 * hospital, pero se guardan, se validan y se eligen igual.
 */
export interface ElementoDelCatalogo {
  id: string
  nombre: string
  servicioId: string
  activo: boolean
  creadoEn: string
}
