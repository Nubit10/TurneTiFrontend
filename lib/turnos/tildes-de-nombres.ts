/**
 * Las tildes de los nombres, SOLO para la voz.
 *
 * Los reportes del hospital traen los nombres en MAYUSCULAS y sin tilde
 * ("JOSE PEREZ") y el sintetizador (Piper sobre espeak-ng) acentua la silaba
 * equivocada: "peRÉZ", "BELtran", "maRIA". Antes de hablar se recupera la
 * tilde de los nombres y apellidos comunes en Colombia. Lo que se muestra en
 * pantalla y lo guardado no pasan por aqui.
 *
 * Solo entran palabras sin ambiguedad: si la forma sin tilde tambien existe
 * como nombre (Ruiz, Ortiz, Valeria, Cristian) no se toca. La ñ escrita como
 * n se recupera solo en apellidos donde no hay otra lectura (Muñoz, Núñez).
 *
 * Es puro: no sabe de audio, ni de React, ni de la base.
 */

const NOMBRES = [
  'josé', 'maría', 'jesús', 'sofía', 'andrés', 'iván', 'ángel', 'ángeles', 'rocío', 'inés',
  'raúl', 'martín', 'simón', 'julián', 'mónica', 'verónica', 'ángela', 'angélica', 'lucía', 'bárbara',
  'débora', 'úrsula', 'estefanía', 'rosalía', 'noemí', 'nohemí', 'belén', 'concepción', 'asunción', 'jazmín',
  'sebastián', 'nicolás', 'tomás', 'óscar', 'héctor', 'víctor', 'césar', 'félix', 'néstor', 'darío',
  'álvaro', 'adrián', 'fabián', 'damián', 'germán', 'hernán', 'joaquín', 'agustín', 'benjamín', 'efraín',
  'rubén', 'ramón', 'matías', 'elías', 'tobías', 'isaías', 'jeremías', 'josué', 'teófilo', 'arístides',
  'eliécer', 'rené', 'fermín', 'lázaro', 'hipólito', 'moisés', 'león', 'río', 'ríos', 'efrén',
]

const APELLIDOS = [
  'garcía', 'gonzález', 'rodríguez', 'hernández', 'martínez', 'sánchez', 'ramírez', 'pérez', 'gómez', 'lópez',
  'díaz', 'gutiérrez', 'jiménez', 'álvarez', 'vásquez', 'velásquez', 'vázquez', 'velázquez', 'suárez', 'benítez',
  'fernández', 'márquez', 'domínguez', 'chávez', 'beltrán', 'durán', 'galván', 'guzmán', 'bermúdez', 'cárdenas',
  'muñoz', 'peña', 'ibáñez', 'núñez', 'castaño', 'ordóñez', 'patiño', 'bolaños', 'mejía', 'narváez',
  'rincón', 'calderón', 'garzón', 'peñaloza', 'avendaño', 'londoño', 'montaño', 'zúñiga', 'quiñones', 'valdés',
  'cortés', 'solís', 'marín', 'rendón', 'tobón', 'echeverría', 'echavarría', 'arévalo', 'ávila', 'báez',
  'páez', 'méndez', 'vélez', 'téllez', 'sepúlveda', 'gálvez', 'acuña', 'chacón', 'córdoba', 'córdova',
  'garcés', 'rentería', 'cuéllar', 'muñetón', 'pinzón', 'pájaro', 'tuirán', 'lambraño', 'agámez', 'yáñez',
  'berrío', 'barón', 'morón', 'rondón', 'obregón', 'girón', 'leguízamo', 'bohórquez', 'enríquez', 'henríquez',
  'peñaranda', 'castañeda', 'saldaña', 'carreño', 'briceño', 'ureña', 'mariño', 'cáceres', 'aragón', 'fandiño',
  'gaitán', 'quirós', 'sáez', 'ballén', 'galán', 'román', 'pabón', 'ramón', 'muñiz', 'sáenz',
]

/** "Núñez" -> "nunez": como llega en los reportes, en minuscula. */
function sinTildes(palabra: string): string {
  return palabra.normalize('NFD').replace(/\p{M}/gu, '').normalize('NFC')
}

function tieneTilde(palabra: string): boolean {
  return sinTildes(palabra) !== palabra.normalize('NFC')
}

const CON_TILDE: ReadonlyMap<string, string> = new Map(
  [...NOMBRES, ...APELLIDOS].filter(tieneTilde).map((correcta) => [sinTildes(correcta), correcta]),
)

/** La palabra (en minuscula) con su tilde si es un nombre conocido; si no, igual. */
export function conTildeDeNombre(palabra: string): string {
  if (tieneTilde(palabra)) return palabra
  return CON_TILDE.get(palabra) ?? palabra
}
