"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  BookOpen,
  Calendar,
  CalendarDays,
  FileText,
  FolderKanban,
  GraduationCap,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  Shield,
  Sliders,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "@/components/auth-context";
import { apiFetch } from "@/lib/api";
import { Badge, Button } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  permission?: string;
  badge?: number;
}

export function AppShell({
  title,
  subtitle,
  actions,
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { user, loading, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [unreadCount, setUnreadCount] = React.useState(0);

  React.useEffect(() => {
    if (!loading && !user) {
      router.replace("/login");
    }
  }, [loading, user, router]);

  React.useEffect(() => {
    if (!user) return;
    apiFetch<{ unread_count: number }>("/notifications?summary=1")
      .then((res) => setUnreadCount(res.unread_count ?? 0))
      .catch(() => {});
  }, [user, pathname]);

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F5F3FF]">
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-[#E0E7FF] bg-white px-8 py-6 shadow-md">
          <GraduationCap className="h-8 w-8 animate-pulse text-[#6366F1]" aria-hidden="true" />
          <p className="text-sm font-medium text-[#475569]">Cargando SIGED…</p>
        </div>
      </div>
    );
  }

  const roleSlug = user.role?.slug || "teacher";
  const can = (permission: string) => roleSlug === "admin" || user.permissions.includes(permission);

  const primaryNav: NavItem[] = [
    { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, permission: "dashboard.view" },
    { href: "/collaboration", label: "Colaboración y Banco", icon: Users, permission: "collaboration.view" },
    { href: "/my-sessions", label: "Mis Sesiones (Privado)", icon: Lock, permission: "personal_sessions.view" },
    { href: "/weekly-planning", label: "Mi Planificación Semanal", icon: CalendarDays, permission: "weekly_planning.view" },
    { href: "/calendar", label: "Calendario Académico", icon: Calendar, permission: "calendar.view" },
    { href: "/documents", label: "Documentación", icon: FolderKanban, permission: "documentation.view" },
    {
      href: "/notifications",
      label: "Tareas y Avisos",
      icon: Bell,
      badge: unreadCount,
      permission: "notifications.view",
    },
  ].filter((item) => !item.permission || can(item.permission));

  const adminNav: NavItem[] = [
    ...(can("academic.view") && can("schedules.view")
      ? [{ href: "/admin/academic", label: "Académico y Horarios", icon: Sliders }]
      : []),
    ...(can("users.view") && can("roles.manage")
      ? [{ href: "/admin/rbac", label: "Usuarios, Roles y RBAC", icon: Shield }]
      : []),
    ...(can("audit.view")
      ? [{ href: "/admin/audit", label: "Auditoría y OpenAPI", icon: FileText }]
      : []),
  ];

  const roleLabel =
    roleSlug === "admin"
      ? "Administrador"
      : roleSlug === "coordinator"
      ? "Coordinador (Lectura global)"
      : user.role?.name || "Usuario";

  const handleLogout = async () => {
    await logout();
    router.replace("/login");
  };

  const renderNavLinks = (onNavigate?: () => void) => (
    <div className="flex flex-col gap-6">
      <div>
        <p className="mb-2 px-3 text-xs font-bold uppercase tracking-wider text-[#64748B]">
          Gestión Docente
        </p>
        <ul className="space-y-1">
          {primaryNav.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={onNavigate}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                    active
                      ? "bg-[#6366F1] text-white shadow-sm"
                      : "text-[#312E81] hover:bg-[#EBEFF9]"
                  )}
                >
                  <span className="flex items-center gap-3">
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </span>
                  {typeof item.badge === "number" && item.badge > 0 && (
                    <span
                      aria-label={`${item.badge} notificaciones sin leer`}
                      className={cn(
                        "rounded-full px-2 py-0.5 text-xs font-bold",
                        active ? "bg-white text-[#312E81]" : "bg-[#059669] text-white"
                      )}
                    >
                      {item.badge}
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </div>

      {adminNav.length > 0 && (
        <div>
          <p className="mb-2 px-3 text-xs font-bold uppercase tracking-wider text-[#64748B]">
            Administración y Control
          </p>
          <ul className="space-y-1">
            {adminNav.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                      active
                        ? "bg-[#6366F1] text-white shadow-sm"
                        : "text-[#312E81] hover:bg-[#EBEFF9]"
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <div className="mt-auto rounded-xl border border-[#E0E7FF] bg-[#F5F3FF] p-3 text-xs text-[#475569]">
        <div className="flex items-center gap-2 font-semibold text-[#312E81]">
          <BookOpen className="h-4 w-4 text-[#6366F1]" aria-hidden="true" />
          <span>Documentación API</span>
        </div>
        <p className="mt-1">Especificación OpenAPI 3.0 local.</p>
        <a
          href="http://localhost:8000/api/docs"
          target="_blank"
          rel="noreferrer"
          className="mt-2 inline-block font-semibold text-[#4F46E5] underline-offset-2 hover:underline"
        >
          Abrir Swagger UI
        </a>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F5F3FF] text-[#312E81]">
      {/* Topbar */}
      <header className="sticky top-0 z-30 border-b border-[#E0E7FF] bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Abrir menú de navegación"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#E0E7FF] text-[#312E81] hover:bg-[#EBEFF9] lg:hidden"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <Link href="/dashboard" className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#6366F1] text-white shadow-sm">
                <GraduationCap className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <span className="font-heading text-xl font-bold tracking-tight text-[#312E81]">
                  SIGED
                </span>
                <span className="hidden text-xs text-[#475569] sm:inline sm:ml-2">
                  Gestión Docente
                </span>
              </div>
            </Link>
          </div>

          <div className="flex items-center gap-3">
            <Badge tone={roleSlug === "admin" ? "indigo" : roleSlug === "coordinator" ? "amber" : "emerald"}>
              {roleLabel}
            </Badge>
            <div className="hidden text-right sm:block">
              <p className="text-sm font-semibold text-[#312E81]">{user.name}</p>
              <p className="text-xs text-[#475569]">{user.specialty || user.email}</p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={handleLogout}
              aria-label="Cerrar sesión"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Salir</span>
            </Button>
          </div>
        </div>
      </header>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <nav
            aria-label="Navegación móvil"
            className="relative z-50 flex h-full w-72 flex-col bg-white p-5 shadow-xl"
          >
            <div className="mb-4 flex items-center justify-between border-b border-[#EEF2FF] pb-3">
              <span className="font-heading text-lg font-bold">SIGED</span>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Cerrar menú"
                className="rounded-lg p-1.5 hover:bg-[#EBEFF9]"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">
              {renderNavLinks(() => setMobileOpen(false))}
            </div>
          </nav>
        </div>
      )}

      {/* Main layout */}
      <div className="mx-auto flex max-w-[1440px] gap-6 px-4 py-6 sm:px-6">
        <aside className="hidden w-64 shrink-0 lg:block">
          <nav
            aria-label="Navegación principal"
            className="sticky top-22 rounded-2xl border border-[#E0E7FF] bg-white p-4 shadow-[0_2px_8px_rgba(49,46,129,0.05)]"
          >
            {renderNavLinks()}
          </nav>
        </aside>

        <main className="min-w-0 flex-1 space-y-6">
          <div className="flex flex-col gap-3 rounded-2xl border border-[#E0E7FF] bg-white px-6 py-5 shadow-[0_2px_8px_rgba(49,46,129,0.05)] sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="font-heading text-2xl font-bold text-[#312E81] sm:text-3xl">
                {title}
              </h1>
              {subtitle && (
                <p className="mt-1 text-sm text-[#475569]">{subtitle}</p>
              )}
            </div>
            {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
          </div>

          {children}
        </main>
      </div>
    </div>
  );
}
