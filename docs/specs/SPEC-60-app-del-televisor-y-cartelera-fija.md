# SPEC-60 — App del televisor y cartelera fija

Estado: en progreso (23-dic-2026). Encargo del dueño de ese día, «app del televisor y cartelera
fija»; pedirlo es su visto bueno. Es la spec propia que `android-pantalla/` necesitaba (regla 10
de `AGENTS.md`) y cierra la D-1 de la SPEC-23. No cambia el contrato ni pide nada al Backend: las
rutas que usa ya existen.

## Problema

El televisor de la sala tiene que encenderse solo y no dejar nunca la cartelera. Hoy:

- **Con la app**, Android 10 o más nuevo no la deja abrirse al encender y la sala queda en el
  menú; la app pregunta por versiones nuevas en una ruta que ya no existe (`/api/pantallas/version`)
  y nunca avisa.
- **Sin la app**, «Instalar página como app» desde `/tv` instala el panel y abre el inicio de
  sesión; la pantalla se puede apagar sola, el cursor queda encima de los turnos y a los 13 meses
  el televisor vuelve a pedir el código.

## 1. App Android (`android-pantalla/`)

La trae el parche del dueño, `apk-turnetix-tv.patch`: hecho sobre `d99addc`, 13 archivos, solo de
`android-pantalla/app/src/main`, y probado en un televisor virtual con Android 14. Se aplica tal
cual con `git apply`; no se reescribe a mano.

| Qué pasaba | Cómo queda |
| --- | --- |
| Al encender, Android 10+ bloqueaba la apertura y la sala quedaba en el menú | Pide una vez el permiso «Mostrar sobre otras aplicaciones» (`ArranqueSolo.kt`) y se abre sola |
| Si el televisor se iba al menú al apagarlo con el control, amanecía en el menú | Vuelve al frente (`vigilarElApagado`). Con ATRÁS dos veces no vuelve |
| Recién instalada y con la fecha mal: pantalla negra para siempre | Dice que la fecha está mal, reintenta y se recupera |
| Cargaba `/tv` dos veces al arrancar; la primera, cancelada, contaba como «cargada» | Una sola carga |
| Preguntaba la versión en `/api/pantallas/version` (404) | `/api/screens/app-version`; sigue sola tras dar el permiso y se reabre al actualizar |
| La cuenta de reintento usaba la hora del reloj | Usa el tiempo desde el encendido |
| Las ventanas podían tapar la cartelera todo el día y no se veía el botón elegido | Se quitan al minuto; el botón elegido va relleno |
| Ícono, banner y nombre del hospital San Rafael | Marca Turnetix, «Turnetix TV» |

**No cambian** `applicationId` ni la firma: los televisores instalados no podrían actualizarse.
El certificado del servidor nunca se salta.

## 2. Publicar una versión

1. **`deploy/publicar-apk.sh`**: la versión la responde el Backend, así que se anota en **su**
   `.env` (`SCREEN_APK_VERSION_CODE`, `SCREEN_APK_VERSION`, `SCREEN_APK_URL`) y se reinicia **su**
   servicio. La ruta del `.env` y el nombre del servicio son parámetros obligatorios, sin valor de
   fábrica. `deploy/actualizar-apk.sh` los recibe y se los pasa.
2. **Comprobación al final:** pregunta `/api/screens/app-version` por la dirección pública y dice
   si ya anuncia la versión publicada.
3. **`.github/workflows/apk-turnos-tv.yml`**: el dominio se escribe siempre (sin valor de
   fábrica) y la versión por defecto pasa de `1.2.N` a `1.3.N`. También en
   `android-pantalla/app/build.gradle.kts`: si no, la app diría «1.2.N» y el Release «1.3.N».
   El `versionCode` es el número de la ejecución **más 100**: el repositorio anterior ya publicó la
   versión 4 y este cuenta desde 1; Android no instala encima un número menor.
4. **`docs/app-televisor.md`** se reescribe: código de 6 dígitos, permiso de arranque, `/tv`
   instalada como app para los televisores sin la APK.

## 3. Cartelera web (`/tv`), para los televisores sin la app

1. **Manifiesto propio** (`public/televisor.webmanifest`): se instala «Turnetix TV», que abre
   `/tv` a pantalla completa. El resto del sistema sigue instalando el panel. En el HTML de `/tv`
   queda un solo `<link rel="manifest">`.
2. **La pantalla no se apaga** (`navigator.wakeLock`): se pide al abrir y cada vez que la página
   vuelve a estar a la vista, porque el navegador lo suelta al ocultarse. Si no existe o falla, no
   se dice nada.
3. **Cursor** oculto tras 3 s sin mover el ratón; vuelve al moverlo.
4. **Cookie `turnos_televisor`**: se vuelve a poner (mismo valor y atributos, 400 días) cuando
   `/api/screens/board` responde bien, como mucho una vez al día. Un televisor encendido no vuelve
   a pedir el código por el paso del tiempo.

## Reglas

- El token del televisor sigue sin llegar a la página (ADR-0002): la cookie la renueva `proxy.ts`.
- Una respuesta mala (401, 5xx, sin red) no renueva la cookie.
- Nada de esto escribe avisos en la sala.

## Tareas

- [x] T-60.1 Aplicar `apk-turnetix-tv.patch`
- [x] T-60.2 `publicar-apk.sh` y `actualizar-apk.sh` contra el Backend
- [x] T-60.3 Workflow y versión `1.3.N`
- [x] T-60.4 `docs/app-televisor.md`
- [x] T-60.5 Manifiesto propio de `/tv` (el del dueño: `televisor.webmanifest`)
- [x] T-60.6 Pantalla encendida y cursor oculto
- [x] T-60.7 Renovación diaria de la cookie
- [ ] T-60.8 Compilar la app y probarla en un televisor real (el dueño)

## Criterios de aceptación

1. Pruebas, lint, tipos y build en verde. La app compila (`gradle assembleRelease` o el workflow).
2. En Chrome, `/tv` → Instalar abre la cartelera; `/login` sigue instalando el panel.
3. En DevTools → Application → Cookies, la fecha de `turnos_televisor` se corre.
4. En un televisor real: se permite el arranque, se desenchufa y se enchufa, y se abre sola;
   apagado y encendido con el control, vuelve a la cartelera.

## Resultado (23-dic-2026)

Hecho todo. Lint, tipos, build y pruebas en verde.

El parche y el manifiesto del dueño llegaron al final del día. El parche se aplicó tal cual (13
archivos, solo `android-pantalla/app/src/main`) después de leerlo: no cambia `applicationId` ni la
firma, solo habla con el servidor de siempre y cancela la conexión si el certificado falla. El
manifiesto del dueño reemplazó al escrito aquí: solo cambiaban los colores de apertura, que ahora
son los del panel (`#0a2634`).

**Comprobado** con el sistema compilado, un Backend simulado y Chrome 159 sin ventana:

- `/tv` trae un solo manifiesto, el suyo; Chrome lo da por instalable y la app instalada abre
  `/tv`. `/auth/login` sigue con el del panel.
- La pantalla encendida se concede al abrir, se suelta al ocultar la página y se vuelve a pedir al
  volver.
- El cursor se oculta a los 3 s y vuelve al moverlo.
- La cookie pasa de 10 a 400 días con la primera cartelera del día; el mismo día no se repite; con
  401 y 503 no se toca. La página sigue sin poder leerla.
- Los dos scripts de `deploy/`, con programas simulados: publican, y rechazan el `.env` del
  Frontend, una versión menor y la falta de dominio.

**Sin comprobar:**

- Compilar la app con el parche: en este equipo no hay JDK 17 ni SDK de Android. El dueño la
  recibió probada en un televisor virtual con Android 14.
- El workflow en GitHub, y los scripts en el servidor real.
- La pantalla completa de la cartelera instalada (Chrome sin ventana la abre como pestaña).
- Un televisor real.

**Para el dueño, antes de publicar la app:** los 4 secretos de la firma se crean en el repositorio
nuevo con la MISMA llave, y los televisores con una versión anterior a la 1.3 se actualizan una vez
a mano, porque preguntan en una ruta que ya no existe (`docs/app-televisor.md`).

## Fuera de alcance

- `applicationId`, la firma y la llave.
- `deploy/nginx/turnos.conf`: sigue con las rutas del monolito (pendiente de siempre, «Despliegue
  solo-Frontend» en `AGENTS.md`).
