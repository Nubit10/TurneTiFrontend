# SPEC-80 — La publicidad no se cobra, y la guía de la VPS

Estado: hecha y probada en local (26-dic-2026); falta correr la guía en la VPS.
Pedido del dueño: 26-dic-2026, con captura del PDF de los planes. Vale como aprobación.
Contrato con el Backend: su SPEC-66 (sin `adsPrice` ni `hasAds`). Las dos se publican juntas.

## Reglas

1. Ninguna pantalla ni el PDF nombran la publicidad como algo del plan: planes, crear y editar un plan, cotizador, alta
   de un cliente, «Cambiar el plan», ficha y «Mi plan».
2. Los televisores siguen pudiendo mostrar imágenes y videos, en cualquier plan y sin costo.
3. `docs/despliegue.md` lleva, en orden, todos los comandos para instalar los dos proyectos en una VPS nueva.

## Tareas

- [x] T-80.1 Quitar el cobro de las pantallas, la cuenta y el PDF.
- [x] T-80.2 Pruebas, build y navegador (1366), contra una instalación de ensayo en modo producción.
- [x] T-80.3 Guía de la VPS; nginx deja renovar el certificado sin apagarse.
- [x] T-80.5 Primera VPS: `demo.cliqcut.com`, junto a CliqCut (pedido del dueño). `docs/vps-demo-cliqcut.md` y
      `deploy/configurar-nginx.sh`. La sesión usa su propia cookie (`COOKIE_DE_LA_SESION`): CliqCut comparte la suya, con el
      nombre de Auth.js, con todos los subdominios.
- [x] T-80.6 En esa VPS ya funciona el turnero de un solo cliente con los nombres `turnos`: lo de Turnetix pasa a
      `turnetix` (nginx, PM2, carpetas, base) para no pisarlo.
- [x] T-80.7 Un solo comando, `deploy/instalar.sh` del Backend, probado en un Ubuntu 24.04 con otro sistema en nginx,
      PM2 y PostgreSQL, que quedó intacto.
- [ ] T-80.4 Correr la guía en la VPS, con `nginx -t` (T-69.8).
