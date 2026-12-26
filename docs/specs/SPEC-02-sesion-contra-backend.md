# SPEC-02 — Sesión de funcionarios contra el Backend

Estado: hecha (5-dic-2026), **sin verificar contra el Backend real**
(bloqueada por SPEC-03). Alcance: `lib/auth.ts`, `types/next-auth.d.ts`,
`proxy.ts`, `lib/backend/*`. Contrato: `/api/auth/login` y `/api/auth/logout`
(SPEC-03).

## Problema

Auth.js validaba usuario y contraseña contra Prisma (bcrypt), llevaba el freno
de intentos, el registro de actividad y la revalidación de la cuenta en cada
petición. Todo eso es del Backend.

## Propuesta aplicada (patrón Vibetel)

1. `Credentials.authorize` llama `POST /api/auth/login` del Backend.
2. El JWT guarda `accessToken` y `expiraEn` del Backend. La sesión del
   navegador **no** los lleva (ADR-0002).
3. `401`/`400` → credenciales inválidas. `429` → cuenta u origen en espera
   (`codigo`). `5xx` o sin red → "fuente no disponible". Los códigos ya los
   entiende `lib/auth-ingreso.ts`, la pantalla no cambió.
4. Se mantienen en el Frontend: tope de 12 h e inactividad por rol
   (`lib/seguridad/sesion-personal.ts`), revocación local al salir
   (`lib/seguridad/revocados.ts`), `VigiaDeInactividad`.
5. La sesión cae si vence el token del Backend.
6. Al salir: `POST /api/auth/logout` con el Bearer (mejor esfuerzo).
7. **Los permisos son los de ahora, no los del ingreso** (T-02.5). Las páginas que deciden con el rol o las
   secciones usan `sesionAlDia()` (`lib/backend/sesion-al-dia.ts`), que los vuelve a leer del Backend, y no
   `auth()`. En la pantalla que ya estaba abierta, `PermisosAlDia` actualiza el menú de la admisionista y el
   portero al volver a ella o cuando el Backend responde 403.

## Tareas

- [x] T-02.1 `lib/auth.ts` delega en el Backend.
- [x] T-02.2 Tipos de sesión y JWT.
- [ ] T-02.3 Probar login, salida, inactividad y `401` contra el Backend real.
- [ ] T-02.4 Si el Backend tiene refresh token, renovar en `jwt` antes de `expiraEn`.
- [x] T-02.5 Quitar o dar un permiso cambia el menú sin volver a entrar (26-dic-2026).
- [x] T-02.6 `VigiaDeInactividad` va en `AppShell`: estaba escrito, pero ninguna pantalla lo usaba, y la sesión
  vencía 3 h después de entrar (6 h el administrador) aunque se estuviera trabajando (26-dic-2026).

## Criterios de aceptación

1. Usuario válido entra y ve su menú según rol y secciones.
2. Contraseña mala: "Usuario o contraseña incorrectos".
3. Backend caído: mensaje de fuente no disponible, nunca "contraseña incorrecta".
4. El token del Backend no aparece en `/api/auth/session` ni en el JS de la página.
5. Cuenta desactivada en el Backend: la siguiente petición da `401` y vuelve al login.
