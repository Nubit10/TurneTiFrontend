/**
 * Una direccion que no existe (SPEC-54): un enlace viejo o mal escrito. Sin
 * este archivo salia la pagina de fabrica, en ingles y sin salida.
 */
import Link from 'next/link'
import { Button } from '@/components/ui/Button'
import PantallaDeError from '@/components/ui/PantallaDeError'

export const metadata = { title: 'Página no encontrada' }

export default function PaginaNoEncontrada() {
  return (
    <PantallaDeError titulo="Esta página no existe" descripcion="La dirección está mal escrita o la página ya no está. Entra otra vez y elige en el menú a dónde quieres ir.">
      <Link href="/auth/redirect">
        <Button type="button">Ir a mi pantalla</Button>
      </Link>
      <Link href="/" className="text-sm font-semibold text-brand-700 underline-offset-4 hover:underline">
        Ir a la página de inicio
      </Link>
    </PantallaDeError>
  )
}
