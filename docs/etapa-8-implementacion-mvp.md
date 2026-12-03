# Etapa 8 — Estado de implementación del MVP

Fecha de verificación: 3 de diciembre de 2026.

## Estado

El monolito modular SIGED funciona en Docker Compose con PostgreSQL 16, Laravel 13 y Next.js 15. Los diez módulos del MVP tienen rutas API y pantallas iniciales. La especificación de API está disponible en `/api/docs` y se sirve con Swagger UI local.

La matriz RBAC se aplica en cada ruta protegida, además de las comprobaciones contextuales por docente, grupo y propietario. Una cuenta inactiva no puede reutilizar un token previo. Los documentos personales se ocultan de las vistas globales de horarios y calendario.

La planificación semanal exige una clase activa del docente, fecha y horas coincidentes con el horario, grado y área compatibles en sesiones compartidas, y una única vinculación por clase y fecha. Las referencias compartidas conservan la versión elegida.

## Comprobaciones realizadas

- `docker compose up -d --build`: PostgreSQL, backend y frontend levantados.
- `docker compose exec -T backend php artisan test --compact`: 9 pruebas, 39 aserciones correctas. Las pruebas fuerzan SQLite en memoria antes de iniciar Laravel; cubren la transferencia de PDF y DOCX, el rechazo de un ZIP disfrazado, la privacidad frente al Administrador y la conservación de v1 tras publicar v2.
- `docker compose run --rm --no-deps frontend npm run build`: compilación y generación de las 15 rutas correctas.
- `npm audit --omit=dev`: 0 vulnerabilidades con el lockfile actual.
- API HTTP: salud, login y 22 lecturas de módulos con cuentas de Profesor, Coordinador y Administrador respondieron 200.
- `http://localhost:3000/login` y Swagger UI local respondieron 200.

## Incidencia de datos durante la validación

Antes de corregir el arranque de PHPUnit, el comando de pruebas heredó la conexión PostgreSQL de Docker y dejó vacías sus tablas de datos. Se restauraron los datos de demostración mediante `db:seed` y se comprobó que el comando de pruebas normal ya no altera PostgreSQL (5 usuarios y 1 planificación antes y después). No se encontró un respaldo SQL en el repositorio. El volumen privado conserva 12 archivos comprimidos; la base restaurada referencia 3 y los otros 9 no se borraron para permitir una posible recuperación de contenido. Si existían registros adicionales a la semilla, sus metadatos requieren una copia externa de la base.

## Siguiente revisión funcional

Realizar una prueba manual completa de los flujos de carga y descarga de `.doc`, `.docx` y `.pdf`, colaboración, reprogramación de horarios y permisos modificados desde la matriz, usando las cuentas demo de `README.md`.
