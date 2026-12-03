# SIGED — Sistema Integral de Gestión Docente

Plataforma web centralizada en arquitectura **Monolito Modular** para gestionar actividades académicas, colaboración docente, banco de sesiones compartidas, espacio privado de sesiones, planificación semanal vinculada a horarios, calendario académico, documentación transversal, tareas/notificaciones y dashboard por rol.

## Stack Tecnológico (100 % Local y Open Source)

- **Frontend:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4, componentes estilo shadcn/ui (`ui-ux-pro-max`).
- **Backend:** PHP 8.3, Laravel 13, API REST, Eloquent ORM, Laravel Sanctum y matriz RBAC con control contextual.
- **Base de datos:** PostgreSQL 16.
- **Infraestructura:** Docker y Docker Compose con volúmenes persistentes (`siged_pgdata`, `siged_storage`).

## Arranque Rápido con Docker Compose

```bash
cp .env.example .env
docker compose up -d --build
```

Servicios locales:
- **Frontend Web:** http://localhost:3000
- **Backend API REST:** http://localhost:8000/api/v1/health
- **Documentación OpenAPI / Swagger:** http://localhost:8000/api/docs
- **PostgreSQL:** `localhost:5432` (BD `siged`, usuario `siged_user`)

## Credenciales Demo (Seeders MVP)

| Rol | Correo | Contraseña |
|---|---|---|
| Administrador | `admin@siged.local` | `Siged2026!` |
| Coordinador académico | `coordinador@siged.local` | `Siged2026!` |
| Profesor (5.º A/B Matemática) | `carlos.mendoza@siged.local` | `Siged2026!` |
| Profesora (5.º C/D Comunicación) | `lucia.paredes@siged.local` | `Siged2026!` |
| Profesor (5.º E Ciencia y Tecnología) | `marco.quispe@siged.local` | `Siged2026!` |

## Documentación de Ingeniería

- [Etapa 3: Modelo Entidad-Relación (PostgreSQL)](./docs/etapa-3-modelo-er-postgresql.md)
- [Etapa 4: Arquitectura Técnica](./docs/etapa-4-arquitectura-tecnica.md)
- [Etapa 5: Especificación OpenAPI 3.0](./docs/etapa-5-openapi.yaml)
- [Etapa 6: Prototipos UX/UI (`ui-ux-pro-max`)](./docs/etapa-6-prototipos-ux-ui.md)
- [Etapa 7: Backlog Priorizado del MVP](./docs/etapa-7-backlog-mvp.md)
- [Etapa 8: Estado de implementación y verificación](./docs/etapa-8-implementacion-mvp.md)

## Verificación local

```bash
docker compose exec -T backend php artisan test
docker compose exec -T frontend npm run build
```

Swagger UI y las fuentes del frontend se sirven desde archivos locales. La base de datos y los documentos comprimidos permanecen en volúmenes de Docker.
