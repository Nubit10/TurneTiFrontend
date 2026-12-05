# Sistema de Turnos — Frontend

Frontend del sistema de gestión y llamado de turnos de la **ESE Hospital San
Rafael de Chinú**. La lógica de negocio y los datos viven en un **Backend
externo**; este proyecto solo los presenta.

Empieza por [`AGENTS.md`](AGENTS.md): reglas, estado, specs activas y tareas.

## Interfaces

| Ruta | Para quién | Sesión |
| --- | --- | --- |
| `/operador`, `/operador/*` | Admisiones y ventanilla | Usuario y contraseña |
| `/admin/*` | Administrador | Usuario y contraseña |
| `/medico`, `/consultorio` | Médico | PIN |
| `/tv` | Televisor de la sala de espera (app Android) | PIN del televisor |
| `/pantalla` | Vista previa de la cartelera | Usuario y contraseña |

## Desarrollo

```bash
npm install
cp .env.example .env.local   # TURNOS_API_URL y NEXTAUTH_SECRET
npm run dev
```

Necesita el Backend corriendo en `TURNOS_API_URL`. Antes de dar un cambio por
terminado: `npm run verify`.

## Documentación

- [`PRODUCT.md`](PRODUCT.md) — para quién y por qué.
- [`docs/specs/`](docs/specs/README.md) — cómo se trabaja (SDD) y specs.
- [`docs/arquitectura/frontend.md`](docs/arquitectura/frontend.md) — capas, REST, sesión, tiempo real, errores.
- [`docs/diseno/sistema-de-diseno.md`](docs/diseno/sistema-de-diseno.md) — tokens, componentes, layout.
- [`docs/adr/`](docs/adr) — decisiones de arquitectura.
