# Etapa 6: Prototipos UX/UI y Sistema de Diseño (`ui-ux-pro-max`) — SIGED

## 1. Lineamientos Generados con `ui-ux-pro-max`

El sistema de diseño maestro fue generado y persistido en:
- [MASTER.md](file:///c:/Users/USUARIO/Documents/Programación/SistemaDocentes/Sistema-Docentes/design-system/siged/MASTER.md)
- [tokens.css](file:///c:/Users/USUARIO/Documents/Programación/SistemaDocentes/Sistema-Docentes/design-system/siged/tokens.css)
- [tokens.json](file:///c:/Users/USUARIO/Documents/Programación/SistemaDocentes/Sistema-Docentes/design-system/siged/tokens.json)

### Decisiones Visuales y Ergonómicas
- **Estilo:** *Soft UI Evolution* (contraste ≥ 4.5:1, sombras limpias, bordes suaves `--color-border: #E0E7FF`).
- **Paleta:**
  - Primario: Indigo `#6366F1` (identidad institucional y foco).
  - Acento / CTA: Esmeralda `#059669` (acciones principales como *Subir sesión*, *Agregar a mi semana*, *Aceptar responsabilidad*).
  - Fondo de trabajo: `#F5F3FF` (suave, reduce fatiga visual) con tarjetas blancas `#FFFFFF` y texto principal `#312E81` / secundario `#475569`.
- **Tipografía:**
  - Títulos: **Crimson Pro** (tono editorial académico).
  - Cuerpo y tablas: **Atkinson Hyperlegible** (diseñada específicamente para máxima legibilidad en lectura docente prolongada).
- **Reglas obligatorias de accesibilidad y UI:**
  - Iconos exclusivamente SVG (`lucide-react`), nunca emojis como iconos de interfaz.
  - Navegación por teclado visible (`focus-visible:ring-2`), diálogo nativo/accesible (`Esc`, retorno de foco) y tablas responsivas con encabezados sticky y etiquetas explícitas.
  - Formularios con `<label>` visible asociado, validación al salir del campo (`onBlur`) y limpieza inmediata al escribir, sin usar placeholders como única etiqueta.
  - Respeto estricto a `prefers-reduced-motion`.

---

## 2. Arquitectura de Navegación y Prototipos de Pantallas Clave

### Shell Principal (Sidebar + Topbar Context)
```
┌────────────────────────────────────────────────────────────────────────────┐
│ [SIGED]  Año Activo: 2026 | Rol: Profesor (5.º Primaria)   [🔔 3] [Salir] │
├──────────────────┬─────────────────────────────────────────────────────────┤
│ Dashboard        │                                                         │
│ Colaboración M3  │   ÁREA DE CONTENIDO OPERATIVO                           │
│ Banco Sesiones   │   - Breadcrumb + Acción Principal (CTA Esmeralda)       │
│ Mis Sesiones M5  │   - KPIs / Filtros contextuales                         │
│ Plan Semanal M6  │   - Grilla / Tabla / Tarjetas de Trabajo                │
│ Calendario M7    │                                                         │
│ Documentos M8    │                                                         │
│ Tareas / Avisos  │                                                         │
│ ──────────────── │                                                         │
│ [Admin]          │                                                         │
│  Académico/Hor.  │                                                         │
│  Roles y Perm.   │                                                         │
│  Auditoría / API │                                                         │
└──────────────────┴─────────────────────────────────────────────────────────┘
```

### Flujo Clave 1: Colaboración y Banco Compartido → Mis Sesiones → Mi Semana
1. **Colaboración (`/collaboration`):** El docente de 5.º ve su grupo «Equipo 5.º Primaria 2026», los ciclos activos («Unidad 2 - Mayo»), sus responsabilidades propuestas (con botones *Aceptar* / *Rechazar* / *Completar*) y las sesiones del banco.
2. **Banco de Sesiones Compartidas (`/collaboration` pestaña Banco):** Lista tarjetas/filas con versión actual (`v2`), tamaño comprimido/original, autor y botones:
   - *Descargar v2* (descarga transparente en formato original `.docx`/`.pdf`).
   - *Historial de versiones* (permite descargar `v1` o subir `v3` inmutable).
   - *Guardar referencia en Mis Sesiones* (crea puntero sin duplicar archivo).
   - *Agregar a mi semana* (abre modal para elegir fecha y bloque horario exacto).
3. **Mis Sesiones (`/my-sessions`):** Banner de privacidad explícito («Espacio 100 % privado — Solo visible para ti»). Dos pestañas/filtros: *Documentos propios* (subir + reemplazo simple) y *Referencias compartidas* (con badge `Ref. Compartida v1`).
4. **Mi Planificación Semanal (`/weekly-planning`):** Grilla semanal por días (Lunes–Viernes) mostrando bloques horarios reales asignados por el Administrador (`08:00 - 09:30 · Matemática · 5.º A`), indicando claramente si la clase ya tiene sesión vinculada (`Compartida v1` o `Personal`) o está `Sin planificar`, con acción rápida de vinculación.
5. **Matriz RBAC (`/admin/rbac`):** Tabla de módulos × acciones (`ver`, `crear`, `editar`, `eliminar`, `subir`, `descargar`, `gestionar`) con checkboxes por rol y bloqueo visual en los 3 roles base del sistema (`admin`, `coordinator`, `teacher`).
