# Correcciones — Frontend

## Resueltas
- [x] A-14: texto de la pantalla de estudiantes.
- [x] A-18: `.env.example` del frontend e instrucciones de instalación.
- [x] A-19: regla de idioma actualizada en `ESTANDARES.md`.
- [x] B-01: servicios y pantallas asíncronos.
- [x] B-05: inicio de sesión real con cookie.
- [x] B-06: nombre de la escuela fuera de los datos de prueba.
- [x] C-06: confirmación antes de descartar cambios.
- [x] C-11: dominio de correo de los mensajes de error unificado.
- [x] C-13: `AppShell` ya no importa `userService`.
- [x] C-14: fuentes guardadas en el proyecto.
- [x] B-03 (usuarios): paginación desde el servidor.

## Conectado al backend
- [x] Grupos y asignaturas.
- [x] Usuarios.
- [x] Horario base.
- [x] Agenda (docente y estudiante).

## Pendientes (esperan al backend)
- [ ] B-03 (resto): la bitácora espera su ruta; grupos y asignaturas son listas pequeñas.
- [ ] B-04: paneles con los endpoints de resumen (Fase 4, Dev 2).
- [ ] B-07: mensajería en tiempo real (el proxy ya está listo).
- [ ] C-01: paginación de agendas, mensajes y notificaciones.
- [ ] Conectar anuncios, mensajes y notificaciones (Dev 3).
- [ ] Conectar la bitácora (Fase 4, Dev 2).

## Al final, antes de producción
- [ ] B-08: quitar `mockDb.js` y los accesos de demostración.


## Avisos para backend
- `npm audit` muestra 9 alertas (5 altas, 4 moderadas).
- Falta la ruta para mostrar las notificaciones en la app.