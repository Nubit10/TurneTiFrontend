import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      /*
       * Entradas y salidas de listas, calendarios y ventanas. Son propias y
       * no del plugin `tailwindcss-animate`: ese plugin redefine `duration-*`
       * y `ease-*`, y las clases `duration-[var(--suave)]` del sistema
       * quedaban ambiguas y dejaban de generarse.
       */
      keyframes: {
        'flotante-entra': { from: { opacity: '0', transform: 'translateY(-4px) scale(0.97)' }, to: { opacity: '1', transform: 'none' } },
        'flotante-sale': { from: { opacity: '1', transform: 'none' }, to: { opacity: '0', transform: 'translateY(-4px) scale(0.97)' } },
        funde: { from: { opacity: '0' }, to: { opacity: '1' } },
        'ventana-entra': { from: { opacity: '0', transform: 'translateY(12px) scale(0.98)' }, to: { opacity: '1', transform: 'none' } },
        // Sistema de diseno de referencia (Terram, ver docs/diseno/sistema-de-diseno.md):
        // solo opacity y transform, se apagan con movimiento reducido.
        'fade-up': { from: { opacity: '0', transform: 'translate3d(0, 10px, 0)' } },
        'fade-in': { from: { opacity: '0' } },
        'page-in': { from: { transform: 'translate3d(0, 6px, 0)' } },
        'pop-in': { from: { opacity: '0', transform: 'scale(0.96)' } },
        'drawer-left': { from: { transform: 'translate3d(-100%, 0, 0)' } },
        'drawer-up': { from: { transform: 'translate3d(0, 100%, 0)' } },
        // Franja de aliados (SPEC-10): la lista va dos veces; correr la mitad empalma la vuelta.
        'logos-desliza': { from: { transform: 'translate3d(0, 0, 0)' }, to: { transform: 'translate3d(-50%, 0, 0)' } },
        // Campanita de avisos: vibra un instante y descansa (se apaga con movimiento reducido).
        campana: {
          '0%, 40%, 100%': { transform: 'rotate(0)' },
          '5%': { transform: 'rotate(16deg)' },
          '10%': { transform: 'rotate(-14deg)' },
          '15%': { transform: 'rotate(10deg)' },
          '20%': { transform: 'rotate(-8deg)' },
          '25%': { transform: 'rotate(4deg)' },
          '30%': { transform: 'rotate(-2deg)' },
        },
      },
      animation: {
        'flotante-entra': 'flotante-entra 140ms cubic-bezier(0.32, 0.72, 0, 1)',
        'flotante-sale': 'flotante-sale 100ms ease-in',
        funde: 'funde 180ms ease-out',
        'ventana-entra': 'ventana-entra 200ms cubic-bezier(0.32, 0.72, 0, 1)',
        'fade-up': 'fade-up 0.5s cubic-bezier(0.22, 1, 0.36, 1) both',
        'fade-in': 'fade-in 0.35s ease-out both',
        'page-in': 'page-in 0.32s cubic-bezier(0.22, 1, 0.36, 1) both',
        'pop-in': 'pop-in 0.28s cubic-bezier(0.22, 1, 0.36, 1) both',
        'drawer-left': 'drawer-left 0.24s cubic-bezier(0.22, 1, 0.36, 1) both',
        'drawer-up': 'drawer-up 0.26s cubic-bezier(0.22, 1, 0.36, 1) both',
        'logos-desliza': 'logos-desliza 40s linear infinite',
        campana: 'campana 3.5s ease-in-out infinite',
      },
      colors: {
        // Pagina de inicio publica (SPEC-06): colores de los bosquejos de Turnetix.
        inicio: {
          azul: '#0559f4',
          'azul-hover': '#0349d0',
          'azul-suave': '#e7f0ff',
          tinta: '#181735',
          'tinta-suave': '#4a5068',
          fondo: '#eef5fe',
          borde: '#dbe5f3',
        },
        /*
         * TOKENS SEMANTICOS (sistema de diseno, docs/diseno/sistema-de-diseno.md).
         * Las pantallas nuevas usan estos nombres y no colores sueltos: cambiar
         * la paleta es cambiar solo estas lineas.
         *   canvas     lienzo del panel (las tarjetas blancas resaltan sobre el)
         *   superficie tarjetas, ventanas y menus
         *   tinta      texto principal; `tinta-suave` el secundario
         *   borde      bordes de tarjetas y campos
         *   primario   la accion principal de cada pantalla
         */
        canvas: 'var(--ds-canvas)',
        superficie: 'var(--ds-superficie)',
        tinta: { DEFAULT: 'var(--ds-tinta)', suave: 'var(--ds-tinta-suave)' },
        borde: 'var(--ds-borde)',
        primario: { DEFAULT: 'var(--ds-primario)', hover: 'var(--ds-primario-hover)', suave: 'var(--ds-primario-suave)' },
        // Identidad institucional del hospital: teal sanitario sobre azul
        // profundo. Alto contraste, pensado tambien para leerse de lejos en la
        // pantalla publica de sala de espera.
        // TURNETIX — MEDICAL BLUE (paleta de marca, dic. 2026). `brand-600` es
        // el primario (#2563EB), `700` el hover y `800` el activo.
        brand: {
          50:  '#eff6ff',
          100: '#dbeafe',
          200: '#bfdbfe',
          300: '#93c5fd',
          400: '#60a5fa',
          500: '#3b82f6',
          600: '#2563eb',
          700: '#1d4ed8',
          800: '#1e40af',
          900: '#1e3a8a',
          950: '#172554',
        },
        // Teal institucional anterior: solo /tv y /pantalla (no se migran, AGENTS.md regla 8).
        hospital: {
          50:  '#eff8fb',
          100: '#d7eef5',
          200: '#aeddeb',
          300: '#79c4da',
          400: '#41a4c2',
          500: '#1c86a8',
          600: '#146c8c',
          700: '#135872',
          800: '#14495e',
          900: '#143d4f',
          950: '#0a2634',
        },

        /*
         * ACENTO: EL AZUL DE LO QUE SE PUEDE TOCAR.
         *
         * El teal de `brand` es la identidad —la barra lateral, el logo, la
         * pantalla de sala de espera— y por eso esta en todas partes. Eso era
         * justo el problema: cuando el color de la marca tambien es el color
         * del boton, de la pestaña encendida y de la seccion activa, nada
         * destaca, porque todo lleva el mismo tono.
         *
         * Este azul se reserva para UNA cosa: donde esta el usuario y que
         * puede pulsar. Es mas saturado y mas frio que el teal, asi que salta
         * sobre el, y no se usa para superficies grandes ni para decorar.
         */
        /*
         * EL AZUL DEL LOGO: el anillo del isotipo es `500` (#10b3f4). La barra
         * lateral va en `700`, el mismo azul mas profundo, porque sobre el tono
         * del anillo el texto blanco no se lee (2.4:1); en `700` da 4.8:1.
         */
        logo: {
          50:  '#e8f7fe',
          100: '#cbeefd',
          200: '#9ddffb',
          300: '#63cbf8',
          400: '#2fbaf6',
          500: '#10b3f4',
          600: '#0185cf',
          700: '#0477bd',
          800: '#075985',
          900: '#0b4a6e',
          950: '#082f49',
        },

        // Lo que se puede tocar: el mismo azul de la marca.
        acento: {
          50:  '#eff6ff',
          100: '#dbeafe',
          200: '#bfdbfe',
          300: '#93c5fd',
          400: '#60a5fa',
          500: '#3b82f6',
          600: '#2563eb',
          700: '#1d4ed8',
          800: '#1e40af',
          900: '#1e3a8a',
          950: '#172554',
        },
      },
    },
  },
  plugins: [],
}
export default config
