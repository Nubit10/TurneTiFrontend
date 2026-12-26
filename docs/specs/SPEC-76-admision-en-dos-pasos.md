# SPEC-76 — Admisión por pasos: quién llegó, a dónde va y confirmar

Estado: hecha y probada en local (v2, 26-dic-2026); falta que el dueño la revise.
Pedido del dueño: 25-dic-2026, con captura; v2 (confirmar antes de registrar), 26-dic-2026. Valen como aprobación. Alcance: `/operador/registrar`.
Contrato con el Backend: no cambia. Ajusta la vista de la SPEC-75.

## Problema

El formulario muestra todo junto: los dos campos y, debajo, un árbol de piso, sala con una raya y ventanillas.
Compiten entre sí, no se sabe qué va primero y se ve desordenado.

## Propuesta

- **Paso 1, Datos:** nombre y apellido, uno debajo del otro, y «Continuar». Enter pasa de campo y luego de paso.
- **Paso 2, Ventanilla:** arriba, a quién se registra, con «Cambiar datos». Debajo, una tarjeta por sala con su
  piso, y adentro sus ventanillas: nombre, lo que hace, cuántos esperan y si alguien atiende.
- **Paso 3, Confirmar (v2):** tocar la ventanilla ya no registra: el portero puede equivocarse. Se ve quién es y a
  dónde va, cada dato con su «Cambiar», y «Volver» o «Confirmar». Solo «Confirmar» registra, y vuelve al paso 1.

## Reglas

- Con una sola ventanilla posible, o una sola en la sala de la cuenta, se pasa de los datos a confirmar. Si hay
  otras, se cambia con «Cambiar».
- Al llegar a confirmar, el botón no responde durante medio segundo: un doble toque en la ventanilla no registra. Dos
  toques en «Confirmar» registran una sola vez.
- En el celular y la tableta, «Volver» y «Confirmar» quedan pegados abajo, y al registrar no se abre el teclado.
- Si la ventanilla elegida se apaga mientras tanto, se vuelve a elegir y se dice por qué.
- Entrar al paso 2 no deja ninguna ventanilla con el foco: un Enter de más no registra.
- Con más de 6 ventanillas en varios pisos, unos botones dejan ver un solo piso.
- Un error del nombre devuelve al paso 1, en su campo; uno de la ventanilla se queda en el paso 2. Lo escrito no
  se pierde.
- La confirmación dice a dónde va la persona y deja «Deshacer», como antes.
- Si ya estaba registrada y se responde «No registrar», queda listo para la siguiente.

## Tareas

- [x] T-76.1 Los dos pasos
- [x] T-76.2 `verify` y navegador (1366 y 390)
- [x] T-76.3 v2: paso «Confirmar», y la barra de arriba con el nombre completo de la institución en tableta
- [x] T-76.4 `verify` y navegador (375, 390, 768, 820, 1024 y 1366)
