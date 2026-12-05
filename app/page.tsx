import { redirect } from 'next/navigation'

/**
 * La entrada del dominio y de la app instalada (`start_url` del manifiesto).
 *
 * Siempre a `/auth/redirect`: con sesion, cada quien a su pantalla; sin sesion,
 * al login (que tiene el boton para los medicos). Nunca directo al PIN.
 */
export default function HomePage() {
  redirect('/auth/redirect')
}
