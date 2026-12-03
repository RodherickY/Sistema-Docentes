# Etapa 4: Arquitectura Técnica (Monolito Modular) — SIGED

## 1. Visión Arquitectónica

SIGED adopta una arquitectura **Monolito Modular** 100 % auto-hospedada en **Docker Compose** (sin microservicios, Redis, S3 ni dependencias externas pagas):

```
[ Browser / Docente / Coordinador / Admin ]
                  │  HTTP (localhost:3000)
                  ▼
┌─────────────────────────────────────────┐
│  Frontend: Next.js (App Router, TS)     │
│  Tailwind CSS + shadcn/ui + Tokens      │
└─────────────────┬───────────────────────┘
                  │  REST API JSON / Multipart / Stream
                  │  Sanctum Bearer Auth (localhost:8000/api/v1)
                  ▼
┌─────────────────────────────────────────┐
│  Backend: PHP 8.3 + Laravel 13          │
│  Monolito Modular (app/Modules/*)       │
│  ├─ AuthRbac (Sanctum + Matriz RBAC)    │
│  ├─ AcademicStructure (M2 + Horarios)   │
│  ├─ Collaboration (M3)                  │
│  ├─ SharedSessions (M4 + Versionado)    │
│  ├─ PersonalSessions (M5 Privado)       │
│  ├─ WeeklyPlanning (M6)                 │
│  ├─ Calendar (M7)                       │
│  ├─ Documentation (M8)                  │
│  ├─ Notifications (M9)                  │
│  └─ Dashboard (M10)                     │
│  Servicios Transversales:               │
│  ├─ FileStorageService (MIME + gzip)    │
│  └─ AuditLogger (audit_logs)            │
└───────────┬─────────────────┬───────────┘
            │                 │
            ▼                 ▼
┌───────────────────┐  ┌──────────────────────┐
│ PostgreSQL 16     │  │ Volumen Local Privado│
│ (siged_pgdata)    │  │ (siged_storage)      │
│ Datos + Auditoría │  │ Archivos .gz fuera   │
└───────────────────┘  │ de carpeta pública   │
                       └──────────────────────┘
```

---

## 2. Organización Modular del Backend (`backend/app/Modules`)

Cada dominio reside en `app/Modules/<Modulo>` con controladores y servicios; las Policies de documentos y sesiones se registran en `AppServiceProvider` y los modelos Eloquent permanecen en `app/Models`:

1. **Capa de Seguridad y Control de Acceso (Defense in Depth)**
   - **Autenticación:** Laravel Sanctum (`auth:sanctum`). Cuentas individuales, contraseñas con `bcrypt`/`argon2id`.
   - **RBAC Dinámico (`CheckPermission` Middleware):** Verifica en `role_permission` si el rol del usuario tiene `<module>.<action>` habilitado (ej. `collaboration.create`).
   - **Control contextual:** Además del permiso de rol, las Policies y validaciones de módulo aplican reglas por registro:
     - *M3:* El controlador solo admite docentes con `teacher_assignment` activo en el grado y año del grupo. El Coordinador tiene lectura global pero `403` en mutaciones de grupos/ciclos/responsabilidades.
     - *M4:* Subir/descargar sesiones compartidas requiere ser miembro del grupo (o Admin, o lectura para Coordinador).
     - *M5:* `PersonalSessionPolicy` exige `$session->user_id === $user->id` sin excepciones (ni Admin ni Coordinador pueden ver o descargar sesiones privadas de un docente — **RSEC-06**).
     - *M8:* `DocumentPolicy` aplica `personal` (solo `owner_id`), `group` (miembros + Coordinador lectura + Admin) e `institutional` (todos lectura/descarga; Admin/Coordinador subida y versionado).

2. **Servicio de Almacenamiento y Compresión (`FileStorageService`)**
   - **Validación estricta:**
     1. Tamaño máximo: `20 MB` (`20 * 1024 * 1024` bytes).
     2. Extensión permitida: `.doc`, `.docx`, `.pdf`.
     3. Inspección de MIME real mediante `finfo(FILEINFO_MIME_TYPE)` (magic bytes): `application/pdf`, `application/msword`, `application/vnd.openxmlformats-officedocument.wordprocessingml.document`, más `application/zip` o `application/octet-stream` únicamente cuando la extensión `.docx`/`.doc` coincide con firma OLE/OOXML verificada en servidor.
   - **Almacenamiento privado y compresión:**
     - El binario validado se comprime en servidor con `gzencode($bytes, 6)` y se escribe en `storage/app/private/vault/{scope}/{YYYY}/{MM}/{uuid}.bin.gz` (volumen Docker persistente `siged_storage`, completamente fuera de `public/`).
     - Se calcula `sha256` del archivo original para verificación de integridad.
   - **Descarga mediada por endpoint autenticado:**
     - Nunca se exponen rutas estáticas ni symlinks públicos.
     - El controlador autoriza vía Policy, registra descarga en `audit_logs` (cuando aplica), lee el `.gz`, descomprime con `gzdecode` (o stream zlib) y responde con `Content-Type` original y `Content-Disposition: attachment; filename="..."`.

3. **Motor de Horarios y Planificación (M2 + M6)**
   - `class_schedules` define bloques semanales por `teacher_assignment_id` (con rango `valid_from`..`valid_to`).
   - `schedule_exceptions` permite al Administrador reprogramar, cancelar o agregar bloques en fechas específicas.
   - Al consultar la semana o el calendario (`M2`/`M6`/`M7`), `ScheduleResolverService` proyecta las fechas exactas de clase de la semana solicitada y las cruza con `weekly_plans` por `(teacher_assignment_id, class_date, start_time)`.

4. **Auditoría (`AuditLogger`)**
   - Registra automáticamente en `audit_logs`: inicios/cierres de sesión, cambios en la matriz de permisos, creación/edición/eliminación de usuarios y roles, cambios de horarios, creación/eliminación de grupos, subidas/versionado de documentos y accesos denegados relevantes.

---

## 3. Arquitectura del Frontend (`frontend/src`)

- **Framework:** Next.js 15 App Router + TypeScript strict + Tailwind CSS v4 + componentes UI accesibles basados en Radix/shadcn (`ui-ux-pro-max`).
- **Sistema de Diseño (`design-system/siged`):**
  - Paleta *Calm Indigo + Success Green* (`--color-primary: #6366F1`, `--color-accent: #059669`, `--color-background: #F5F3FF`, `--color-foreground: #312E81`, `--color-card: #FFFFFF`).
  - Tipografía académica accesible: **Crimson Pro** (títulos) + **Atkinson Hyperlegible** (cuerpo y tablas, alta legibilidad para lectura docente prolongada).
  - *Soft UI Evolution*, densidad `7/10`, movimiento estándar respetando `prefers-reduced-motion`.
- **Estructura de rutas App Router:**
  - `/login`: Autenticación individual con cuentas demo rápidas para evaluación local.
  - `/dashboard`: M10 Dashboard operativo adaptado por rol (Profesor / Coordinador / Administrador).
  - `/collaboration`: M3 + M4 Grupos de colaboración, ciclos, responsabilidades y Banco de Sesiones Compartidas (con historial de versiones `v1, v2...` y acción directa «Guardar en Mis Sesiones» y «Agregar a mi semana»).
  - `/my-sessions`: M5 Espacio personal privado (subida con reemplazo simple + referencias compartidas sin duplicación).
  - `/weekly-planning`: M6 Matriz semanal vinculada a bloques horarios y fechas exactas, con selector Opción A (compartida versionada) y Opción B (personal).
  - `/calendar`: M7 Vista semanal y mensual unificada (clases, planificaciones, eventos institucionales, vencimientos).
  - `/documents`: M8 Repositorio transversal con filtros por ámbito (`personal`, `group`, `institutional`), categoría e historial de versiones.
  - `/notifications`: M9 Bandeja de tareas pendientes (aceptar/rechazar responsabilidades) y notificaciones.
  - `/admin/academic`: M2 Gestión de años académicos, grados, secciones, asignaturas, asignaciones docentes y horarios (solo Admin / lectura).
  - `/admin/rbac`: M1 Gestión de usuarios, roles base protegidos y matriz configurable de permisos por módulo/acción (solo Admin).
  - `/api/docs`: Visor integrado de documentación OpenAPI / Swagger para el equipo técnico.
