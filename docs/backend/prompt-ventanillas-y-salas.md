# Prompt para el Backend: «admisión» ya no es un lugar (SPEC-55)

> **Hecho el 23-dic-2026** (SPEC-52 del Backend). Queda como historia.

Solo cambian textos en español. Ninguna ruta, campo, llave ni permiso cambia.

## Qué cambió y por qué

En las instituciones, una admisión es el acto de registrar a la persona. La pantalla donde
se configura desde dónde llama cada admisionista se llamaba «Admisiones» y confundía. En
el Frontend ahora:

- Esa pantalla se llama **Ventanillas**.
- El lugar con ventanillas se llama **sala**, igual que en Televisores.
- **Admisión** es solo registrar a la persona.

## Qué se pide

El Frontend muestra algunos textos del Backend tal cual. En los que usan «admisión» o
«admisiones» para el lugar, decir «sala»; para lo que llama en el televisor, «ventanillas».

1. `GET /api/users/roles`, `description` del rol `PORTER` (hoy termina en «a qué admisión va
   cada una»):

   ```json
   { "role": "PORTER", "description": "Registra a las personas que llegan (nombre y apellido) y elige a qué sala va cada una." }
   ```

2. Mensajes de error (`message`) de `/api/admissions/*`, `/api/desks/*`, `/api/rooms/*`,
   `/api/screens/*` y `/api/users/*`. Por ejemplo:

   | Antes | Ahora |
   | --- | --- |
   | Elige a qué admisión va. | Elige a qué sala va. |
   | El televisor tiene que mostrar consultorios, admisiones o las dos cosas. | El televisor tiene que mostrar consultorios, ventanillas o las dos cosas. |

   El mensaje de «falta elegir a dónde va» debe llevar la palabra «sala»: con ella el
   Frontend lo pone junto a ese campo.

## Qué no tocar

- El nombre del servicio «Admisiones»: es el que ve el paciente en el televisor.
- Rutas, campos (`admissionRooms`, `showAdmissions`, `isAdmissions`...) y llaves de sección.

## Pruebas

- `GET /api/users/roles` devuelve la descripción nueva.
- `POST /api/admissions` sin sala, con varias disponibles: 400 con «sala» en `message`.

## Al terminar

Devolver la lista de mensajes que cambiaron. Mientras tanto todo funciona: solo se verían
esos textos con la palabra anterior.
