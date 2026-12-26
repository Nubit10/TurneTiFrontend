# SPEC-76 — Admisión en dos pasos: quién llegó y a dónde va

Estado: hecha y probada en local (25-dic-2026); falta que el dueño la revise.
Pedido del dueño: 25-dic-2026, con captura; vale como aprobación. Alcance: `/operador/registrar`.
Contrato con el Backend: no cambia. Ajusta la vista de la SPEC-75.

## Problema

El formulario muestra todo junto: los dos campos y, debajo, un árbol de piso, sala con una raya y ventanillas.
Compiten entre sí, no se sabe qué va primero y se ve desordenado.

## Propuesta

- **Paso 1, Datos:** nombre y apellido, uno debajo del otro, y «Continuar». Enter pasa de campo y luego de paso.
- **Paso 2, Ventanilla:** arriba, a quién se registra, con «Cambiar datos». Debajo, una tarjeta por sala con su
  piso, y adentro sus ventanillas: nombre, lo que hace, cuántos esperan y si alguien atiende.
- **Tocar la ventanilla registra** y vuelve al paso 1, listo para la siguiente persona. No hay un tercer paso.

## Reglas

- Con una sola ventanilla posible no hay paso 2: se dice a dónde va y Enter registra. Si es la de la sala de la
  cuenta y hay otras, «Elegir otra ventanilla» abre el paso 2.
- Entrar al paso 2 no deja ninguna ventanilla con el foco: un Enter de más no registra.
- Con más de 6 ventanillas en varios pisos, unos botones dejan ver un solo piso.
- Un error del nombre devuelve al paso 1, en su campo; uno de la ventanilla se queda en el paso 2. Lo escrito no
  se pierde.
- La confirmación dice a dónde va la persona y deja «Deshacer», como antes.
- Si ya estaba registrada y se responde «No registrar», queda listo para la siguiente.

## Tareas

- [x] T-76.1 Los dos pasos
- [x] T-76.2 `verify` y navegador (1366 y 390)
