# SPEC-61 — Cartelera liviana en `/tv`

Estado: en progreso (23-dic-2026). Encargo del dueño de ese día, «la cartelera liviana en `/tv`»;
pedirlo es su visto bueno. Contrato: SPEC-51 del Backend, que sirve `/api/tv`, `/api/tv/app.js` y
`/api/tv/app.css`. No pide nada más al Backend.

## Problema

La cartelera de `/tv` necesita un navegador como Chrome 111 (lo mínimo de Next 16). Los
televisores que no son de los últimos modelos traen uno más viejo y la pantalla sale en blanco.

El Backend sirve ahora una cartelera liviana para ellos: se vincula con el mismo código, usa las
mismas rutas (`/api/screens/*`) y la misma cookie `turnos_televisor`, y suena. Es la **segunda
opción**: la primera sigue siendo un TV Box con Google TV y la app Turnetix TV, que se queda con
la cartelera de siempre.

## Qué se hace

1. **Una sola dirección.** La gente escribe `DOMINIO/tv` y cada televisor recibe la suya. Es un
   reenvío y no una redirección: la dirección sigue siendo `/tv`, la que el televisor guarda como
   favorito o página de inicio. El dominio no se escribe en el código.
2. **Quién recibe la liviana** (`lib/televisor/version-liviana.ts`): los navegadores de televisor,
   aunque sean nuevos, y los demás por debajo de lo mínimo. La app (`TurnosTV/`) nunca. Un
   navegador que no se reconoce, también la liviana: funciona en todos.
3. **`?version=liviana` y `?version=completa`** fuerzan una, para probar.
4. **La copia sin red.** `public/sw.js` guarda el cascarón de `/tv` para arrancar sin internet. La
   liviana no se guarda: su código está en `/api/tv/app.js`, que nunca se guarda, y su copia
   dejaría sin arranque a un equipo que usa la completa. `proxy.ts` la marca con `X-Cartelera`.
5. **La ayuda del panel** (Televisores → Vincular televisor) dice las dos formas de abrirla:
   primero el TV Box con la app; después, el navegador del televisor con la dirección actual y el
   OK del control para activar el sonido.

La política de contenido (CSP) no cambia: ya deja pasar lo que la liviana usa.

## Tareas

- [x] T-61.1 `necesitaLaLiviana` y sus pruebas
- [x] T-61.2 `/tv` en `proxy.ts`
- [x] T-61.3 El service worker no guarda la liviana
- [x] T-61.4 Ayuda del panel y `docs/app-televisor.md`
- [ ] T-61.5 Vincularla en el panel, oír un llamado y desvincularla (pide `admin`)
- [ ] T-61.6 `DOMINIO/tv` en un televisor real, Samsung o LG (el dueño)

## Criterios de aceptación

1. Pruebas, lint, tipos y build en verde.
2. En Chrome, `/tv` sigue igual y `/tv?version=liviana` muestra «Vincule este televisor» con el
   código, sin errores de CSP.
3. Con la app Turnetix TV, `/tv` abre la cartelera completa.
4. En un televisor real, `DOMINIO/tv` muestra el código, se vincula, llama y suena.

## Resultado (23-dic-2026)

Lint, tipos, build y 1449 pruebas en verde.

**Comprobado contra el Backend real:** `/api/tv` y sus dos archivos responden 200. Con el navegador
de un LG y con `?version=liviana`, `/tv` muestra «Vincule este televisor» con su código; con Chrome
de hoy, con la app y con `?version=completa`, la de siempre. Sin errores de CSP.

**Comprobado con un Backend simulado** que sirve esos mismos archivos, en Chrome 159 presentado
como un LG: se vincula, el OK quita el aviso del sonido, el llamado sale y pide su voz, al recargar
sigue vinculada y al desvincularla vuelve al código. El token no llega a la página.

**Sin comprobar:** vincularla en el panel real y oírla (pide `admin`), la app y un televisor real.

**Dos cosas que se notan en la sala:**

- El sonido pide el OK cada vez que se abre la página, también al recargar.
- Si el Backend está caído justo al abrir `/tv`, el televisor muestra «Internal Server Error» y no
  reintenta hasta que alguien recargue. La cartelera completa sí reintenta. Abierta ya, la liviana
  también se recupera sola.
