/**
 * Datos de la pagina "Sobre nosotros" (SPEC-10). Todo el texto vive aqui para
 * cambiarlo sin tocar el diseño.
 *
 * Instituciones (hospitales, IPS, EPS): agregar una es agregar una linea a
 * `INSTITUCIONES`; aparece sola en la cinta de aliados.
 * `logo` es opcional; sin logo se muestra un sello con las iniciales. Los
 * logos van en `public/img/nosotros/` (T-10.3).
 */

export type Institucion = {
  nombre: string
  /** Ciudad y departamento. */
  lugar: string
  /** Ruta en `public/`, p. ej. `/img/nosotros/hospital-chinu.png`. */
  logo?: string
  /** Proporción del logo (ancho / alto); 1 si es cuadrado o redondo. */
  proporcion?: number
  /** Iniciales del sello cuando no hay logo. */
  iniciales: string
}

export const INSTITUCIONES: Institucion[] = [
  {
    nombre: 'ESE Hospital San Rafael de Chinú',
    lugar: 'Chinú, Córdoba',
    logo: '/img/nosotros/hospital-chinu.webp',
    iniciales: 'SR',
  },
]

/** Logo de Salud Plus (tomado de saludplus.co, 300x55). */
export const LOGO_SALUD_PLUS = { src: '/img/nosotros/salud-plus.png', ancho: 300, alto: 55 } as const

export const HISTORIA = [
  {
    cuando: 'Inicios de 2026',
    titulo: 'Nace Turnetix',
    texto:
      'Nubitech crea Turnetix para resolver un problema concreto: salas de espera llenas, pacientes sin saber cuándo los llaman y personal ocupado en organizar filas.',
  },
  {
    cuando: '2026',
    titulo: 'Construido junto al hospital',
    texto:
      'Desarrollamos el sistema de la mano de la ESE Hospital San Rafael de Chinú, escuchando a admisiones, médicos y pacientes en cada etapa.',
  },
  {
    cuando: '2026',
    titulo: 'En operación',
    texto:
      'Admisiones, consultorios y la pantalla de la sala de espera trabajan conectados: cada llamado aparece en el televisor y se anuncia por voz.',
  },
  {
    cuando: 'Hoy',
    titulo: 'Conectados con Salud Plus',
    texto:
      'Integramos Turnetix con Salud Plus para leer la agenda del día sin duplicar trabajo, y seguimos creciendo con nuevas instituciones.',
  },
] as const

export const PROCESO = [
  {
    titulo: 'Diagnóstico',
    texto: 'Conocemos tus servicios, consultorios y el recorrido real del paciente antes de configurar nada.',
  },
  {
    titulo: 'Configuración e integración',
    texto: 'Creamos servicios, profesionales y pantallas, y conectamos Turnetix con tu sistema de información.',
  },
  {
    titulo: 'Capacitación',
    texto: 'Entrenamos a admisiones, médicos y administradores en su propio puesto de trabajo.',
  },
  {
    titulo: 'Soporte y acompañamiento',
    texto: 'Seguimos contigo después de la puesta en marcha: resolvemos dudas y ajustamos lo que haga falta.',
  },
] as const
