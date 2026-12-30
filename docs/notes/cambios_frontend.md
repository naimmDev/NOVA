## Cambios del frontend (feature/frontend-vistas vs. main)

67 archivos modificados: 1854 líneas agregadas y 1769 eliminadas.

### Integración con el backend
- Nuevo `services/api.js` para las peticiones al backend.
- Inicio de sesión real.
- Usuarios, grupos, asignaturas, horario base y agenda conectados a la API.
- Paginación de usuarios desde el servidor.
- Nuevo `.env.example` y ajustes en `vite.config.js`.

### Organización del código
- Carpetas renombradas a inglés: audit, groups, subjects, schedules,
  messaging, profile y users.
- Nueva página `AdminUsersPage.jsx`.
- Eliminados recursos sin uso (iconos, logos) y `AgendaCard.jsx`.

### Funcionalidad y validaciones
- Nuevo componente `SearchPicker` y corrección de buscadores.
- Mejoras en formularios, mensajería y anuncios.
- Nuevas utilidades `fieldRules.js` y `validation.js`.
- Eliminada la conexión a Google Fonts.

### Diseño en celular
- Modales centrados, mensajería con desplazamiento interno,
  anuncios más legibles y barra superior fija.

### Pendiente
- Anuncios, mensajes, notificaciones y bitácora siguen con datos simulados.