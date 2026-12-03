# Etapa 7: Backlog Priorizado del MVP — SIGED

## Sprint 0: Infraestructura y Base de Datos
- **US-00:** Configurar Docker Compose (`postgres`, `backend` PHP/Laravel, `frontend` Next.js) con volúmenes persistentes `siged_pgdata` y `siged_storage` fuera de `public/`.
- **US-01:** Implementar esquema PostgreSQL completo, migraciones y seeders realistas (colegio de ejemplo con 5.º A–E, áreas curriculares, horarios, usuarios Admin/Coordinador/Docentes).

## Sprint 1: Seguridad, RBAC y Estructura Académica (M1 + M2)
- **US-02:** Autenticación individual con Sanctum (`login`, `logout`, `me`) y registro de auditoría.
- **US-03:** Gestión de usuarios y matriz configurable de Roles y Permisos (`CU-02B`) protegiendo roles base (`is_system = true`).
- **US-04:** Gestión de años académicos, grados, secciones, asignaturas, asignaciones docentes y bloques horarios (con excepciones/reprogramaciones por el Administrador).

## Sprint 2: Colaboración Docente y Banco Compartido (M3 + M4)
- **US-05:** Grupos de colaboración por grado y año (validando asignación docente activa), ciclos flexibles y flujo proponer/aceptar/rechazar/completar responsabilidades.
- **US-06:** Visibilidad global de solo lectura para el Coordinador académico; edición/eliminación por el Administrador.
- **US-07:** Banco de sesiones compartidas (`.doc`, `.docx`, `.pdf` ≤ 20 MB), validación real de MIME, compresión gzip en servidor, descarga transparente y versionado inmutable (`v1`, `v2`...).

## Sprint 3: Espacio Privado, Planificación Semanal y Calendario (M5 + M6 + M7)
- **US-08:** Mis Sesiones estrictamente privado (`RSEC-06`), subida con reemplazo simple y guardado de referencias compartidas sin duplicación física.
- **US-09:** Mi Planificación Semanal ligada a fecha y bloque horario real, soportando Opción A (referencia exacta a versión compartida `v1`) y Opción B (documento personal), preservando integridad histórica ante nuevas versiones (`v2`).
- **US-10:** Calendario académico unificado (vistas semanal y mensual) con clases, planificaciones, eventos institucionales y vencimientos.

## Sprint 4: Documentación, Notificaciones, Dashboard y Cierre (M8 + M9 + M10)
- **US-11:** Repositorio transversal de Documentación (`personal`, `group`, `institutional`) con categorías y versionado en compartidos/institucionales.
- **US-12:** Bandeja de Tareas y Notificaciones internas y Dashboard operativo diferenciado por rol.
- **US-13:** Documentación OpenAPI/Swagger accesible localmente y verificación integral end-to-end en Docker Compose.
