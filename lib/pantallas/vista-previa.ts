/**
 * La pantalla de un televisor armada con lo que se esta editando (SPEC-35):
 * la usa "Ver en pantalla completa" del editor para mostrar el diseño y los
 * videos e imagenes ANTES de guardar. Puro: sin red ni React.
 */
import type { ElementoDeGaleria } from '@/lib/galeria/backend'
import { esDePublicidad, type ContenidoDelTelevisor, type DisenoDelTelevisor } from './diseno-del-televisor'
import type { MedioDeLaPantalla, PantallaDelTelevisor } from './salas-del-backend'

const comoMedio = (e: ElementoDeGaleria): MedioDeLaPantalla => ({
  id: e.id,
  url: e.url,
  miniatura: e.miniatura,
  ancho: e.ancho,
  alto: e.alto,
  duracion: e.duracion,
  nombre: e.nombre,
})

/** `null` = todos los de la galeria, en su orden; una lista = esos, en ese orden (los borrados no). */
function elegidos(ids: string[] | null, delTipo: ElementoDeGaleria[]): MedioDeLaPantalla[] {
  if (ids === null) return delTipo.map(comoMedio)
  const porId = new Map(delTipo.map((e) => [e.id, e]))
  return ids.flatMap((id) => {
    const e = porId.get(id)
    return e ? [comoMedio(e)] : []
  })
}

export function pantallaDeVistaPrevia(
  televisor: { id: string; nombre: string; sala: string; piso: number | null },
  diseno: DisenoDelTelevisor,
  contenido: ContenidoDelTelevisor,
  galeria: readonly ElementoDeGaleria[] | null,
): PantallaDelTelevisor {
  const elementos = galeria ?? []
  return {
    ...televisor,
    diseno,
    publicidad: esDePublicidad(diseno),
    videos: elegidos(contenido.videoIds, elementos.filter((e) => e.tipo === 'video')),
    imagenes: elegidos(contenido.imagenIds, elementos.filter((e) => e.tipo === 'imagen')),
    segundosPorImagen: contenido.segundosPorImagen,
    videoSinSonido: contenido.videoSinSonido,
  }
}
