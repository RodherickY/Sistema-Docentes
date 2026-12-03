"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  Bell,
  CalendarDays,
  CheckCircle2,
  Clock,
  FileText,
  FolderKanban,
  Lock,
  Shield,
  Users,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { useAuth } from "@/components/auth-context";
import { apiFetch, downloadAuthenticatedFile } from "@/lib/api";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/primitives";
import { formatBytes, formatDate } from "@/lib/utils";
import type {
  CycleResponsibility,
  NotificationItem,
  ScheduleOccurrence,
  SharedSession,
} from "@/lib/types";

interface DashboardPayload {
  role: string;
  stats: Record<string, number>;
  upcoming_classes?: ScheduleOccurrence[];
  pending_responsibilities?: CycleResponsibility[];
  recent_shared_sessions?: SharedSession[];
  unread_notifications?: NotificationItem[];
  groups_overview?: Array<{
    id: number;
    name: string;
    grade_name: string;
    members_count: number;
    cycles_count: number;
    shared_sessions_count: number;
    completed_responsibilities: number;
    total_responsibilities: number;
  }>;
  recent_audit_logs?: Array<{
    id: number;
    action: string;
    module: string;
    user_name?: string;
    created_at: string;
  }>;
}

export default function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = React.useState<DashboardPayload | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const loadDashboard = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<DashboardPayload>("/dashboard");
      setData(res);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error cargando dashboard");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const roleSlug = user?.role?.slug || "teacher";

  const handleRespond = async (id: number, status: "accepted" | "rejected") => {
    try {
      await apiFetch(`/collaboration/responsibilities/${id}/respond`, {
        method: "POST",
        body: JSON.stringify({ status }),
      });
      await loadDashboard();
    } catch (e) {
      alert(e instanceof Error ? e.message : "No se pudo responder");
    }
  };

  return (
    <AppShell
      title={`Bienvenido, ${user?.name || "Docente"}`}
      subtitle={
        roleSlug === "admin"
          ? "Panel de administración del sistema, horarios, estructura académica y RBAC."
          : roleSlug === "coordinator"
          ? "Supervisión global de solo lectura sobre grupos, ciclos de planificación y sesiones compartidas."
          : "Resumen operativo de tus clases programadas, sesiones compartidas y acuerdos docentes."
      }
      actions={
        roleSlug === "teacher" ? (
          <>
            <Link href="/weekly-planning">
              <Button variant="accent">
                <CalendarDays className="h-4 w-4" aria-hidden="true" />
                Ir a Mi Semana
              </Button>
            </Link>
            <Link href="/my-sessions">
              <Button variant="outline">
                <Lock className="h-4 w-4" aria-hidden="true" />
                Mis Sesiones
              </Button>
            </Link>
          </>
        ) : roleSlug === "admin" ? (
          <Link href="/admin/academic">
            <Button variant="accent">
              <Shield className="h-4 w-4" aria-hidden="true" />
              Gestionar Horarios
            </Button>
          </Link>
        ) : undefined
      }
    >
      {loading && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-28 animate-pulse rounded-xl border border-[#E0E7FF] bg-white"
            />
          ))}
        </div>
      )}

      {error && (
        <Card className="border-[#FECACA] bg-[#FEF2F2]">
          <CardContent className="flex items-center gap-3 text-sm text-[#991B1B]">
            <AlertCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </CardContent>
        </Card>
      )}

      {data && (
        <>
          {/* KPI Strip */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {roleSlug === "teacher" && (
              <>
                <StatCard
                  label="Clases esta semana"
                  value={data.stats.classes_this_week ?? 0}
                  icon={CalendarDays}
                  tone="indigo"
                />
                <StatCard
                  label="Clases planificadas"
                  value={data.stats.planned_classes ?? 0}
                  icon={CheckCircle2}
                  tone="emerald"
                />
                <StatCard
                  label="Responsabilidades pendientes"
                  value={data.stats.pending_responsibilities ?? 0}
                  icon={Users}
                  tone="amber"
                />
                <StatCard
                  label="Mis sesiones privadas"
                  value={data.stats.personal_sessions ?? 0}
                  icon={Lock}
                  tone="indigo"
                />
              </>
            )}

            {roleSlug === "coordinator" && (
              <>
                <StatCard
                  label="Grupos activos"
                  value={data.stats.active_groups ?? 0}
                  icon={Users}
                  tone="indigo"
                />
                <StatCard
                  label="Ciclos en curso"
                  value={data.stats.active_cycles ?? 0}
                  icon={Clock}
                  tone="amber"
                />
                <StatCard
                  label="Sesiones compartidas"
                  value={data.stats.shared_sessions ?? 0}
                  icon={FolderKanban}
                  tone="emerald"
                />
                <StatCard
                  label="Docentes activos"
                  value={data.stats.active_teachers ?? 0}
                  icon={CheckCircle2}
                  tone="indigo"
                />
              </>
            )}

            {roleSlug === "admin" && (
              <>
                <StatCard
                  label="Usuarios activos"
                  value={data.stats.active_users ?? 0}
                  icon={Users}
                  tone="indigo"
                />
                <StatCard
                  label="Bloques horarios"
                  value={data.stats.active_schedules ?? 0}
                  icon={CalendarDays}
                  tone="emerald"
                />
                <StatCard
                  label="Grupos de colaboración"
                  value={data.stats.active_groups ?? 0}
                  icon={FolderKanban}
                  tone="indigo"
                />
                <StatCard
                  label="Archivos almacenados"
                  value={data.stats.stored_files ?? 0}
                  icon={FileText}
                  tone="amber"
                />
              </>
            )}
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            {/* Teacher upcoming classes OR Coordinator groups overview OR Admin audit */}
            <div className="space-y-6 lg:col-span-7">
              {roleSlug === "teacher" && (
                <Card>
                  <CardHeader className="flex-row items-center justify-between">
                    <CardTitle>Próximas clases de la semana</CardTitle>
                    <Link
                      href="/weekly-planning"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#4F46E5] hover:underline"
                    >
                      Planificar semana
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {(!data.upcoming_classes || data.upcoming_classes.length === 0) && (
                      <p className="text-sm text-[#475569]">
                        No tienes bloques horarios programados para esta semana.
                      </p>
                    )}
                    {data.upcoming_classes?.slice(0, 6).map((cls) => (
                      <div
                        key={`${cls.class_schedule_id}-${cls.class_date}`}
                        className="flex flex-col justify-between gap-2 rounded-xl border border-[#E0E7FF] bg-[#F5F3FF]/60 p-3.5 sm:flex-row sm:items-center"
                      >
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-bold text-[#312E81]">
                              {cls.subject?.name} · {cls.grade?.name} {cls.section?.name}
                            </span>
                            {cls.weekly_plan ? (
                              <Badge tone={cls.weekly_plan.source_origin === "shared" ? "indigo" : "emerald"}>
                                {cls.weekly_plan.source_origin === "shared"
                                  ? `Compartida v${cls.weekly_plan.shared_version?.version_number ?? "?"}`
                                  : "Personal"}
                              </Badge>
                            ) : (
                              <Badge tone="amber">Sin sesión vinculada</Badge>
                            )}
                          </div>
                          <p className="mt-1 text-xs text-[#475569]">
                            {formatDate(cls.class_date)} · {cls.start_time.slice(0, 5)} –{" "}
                            {cls.end_time.slice(0, 5)} · {cls.classroom || "Aula asignada"}
                          </p>
                          {cls.weekly_plan && (
                            <p className="mt-1 text-xs font-medium text-[#065F46]">
                              Sesión: {cls.weekly_plan.document_title_snapshot}
                            </p>
                          )}
                        </div>
                        <Link href="/weekly-planning">
                          <Button size="sm" variant="outline">
                            {cls.weekly_plan ? "Ver clase" : "Vincular sesión"}
                          </Button>
                        </Link>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}

              {(roleSlug === "coordinator" || roleSlug === "admin") && (
                <Card>
                  <CardHeader className="flex-row items-center justify-between">
                    <CardTitle>Avance de grupos de colaboración</CardTitle>
                    <Link
                      href="/collaboration"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#4F46E5] hover:underline"
                    >
                      Explorar grupos
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {data.groups_overview?.map((grp) => {
                      const pct =
                        grp.total_responsibilities > 0
                          ? Math.round(
                              (grp.completed_responsibilities / grp.total_responsibilities) * 100
                            )
                          : 0;
                      return (
                        <div
                          key={grp.id}
                          className="rounded-xl border border-[#E0E7FF] bg-[#F5F3FF]/60 p-4"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <p className="font-semibold text-[#312E81]">{grp.name}</p>
                              <p className="text-xs text-[#475569]">
                                {grp.grade_name} · {grp.members_count} docentes ·{" "}
                                {grp.shared_sessions_count} sesiones compartidas
                              </p>
                            </div>
                            <Badge tone="emerald">{pct}% completado</Badge>
                          </div>
                          <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[#E0E7FF]">
                            <div
                              className="h-full rounded-full bg-[#059669]"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </CardContent>
                </Card>
              )}

              {/* Recent shared sessions */}
              <Card>
                <CardHeader className="flex-row items-center justify-between">
                  <CardTitle>Sesiones compartidas recientes</CardTitle>
                  <Link
                    href="/collaboration"
                    className="text-xs font-semibold text-[#4F46E5] hover:underline"
                  >
                    Ver banco completo
                  </Link>
                </CardHeader>
                <CardContent className="space-y-3">
                  {(!data.recent_shared_sessions || data.recent_shared_sessions.length === 0) && (
                    <p className="text-sm text-[#475569]">Aún no hay sesiones compartidas.</p>
                  )}
                  {data.recent_shared_sessions?.map((s) => (
                    <div
                      key={s.id}
                      className="flex flex-col justify-between gap-2 rounded-xl border border-[#E0E7FF] p-3.5 sm:flex-row sm:items-center"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="truncate text-sm font-semibold text-[#312E81]">
                            {s.title}
                          </span>
                          <Badge tone="indigo">v{s.current_version_number}</Badge>
                        </div>
                        <p className="mt-0.5 text-xs text-[#475569]">
                          {s.subject?.name} · {s.grade?.name} · Autor: {s.author?.name}
                          {s.latest_version
                            ? ` · ${formatBytes(s.latest_version.original_size_bytes)}`
                            : ""}
                        </p>
                      </div>
                      {s.latest_version && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            downloadAuthenticatedFile(
                              `/shared-sessions/versions/${s.latest_version!.id}/download`,
                              s.latest_version!.original_filename
                            )
                          }
                        >
                          Descargar
                        </Button>
                      )}
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>

            {/* Right column: Responsibilities & Notifications */}
            <div className="space-y-6 lg:col-span-5">
              {roleSlug === "teacher" && (
                <Card>
                  <CardHeader>
                    <CardTitle>Responsabilidades por atender</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {(!data.pending_responsibilities ||
                      data.pending_responsibilities.length === 0) && (
                      <p className="text-sm text-[#475569]">
                        No tienes propuestas pendientes en tus grupos.
                      </p>
                    )}
                    {data.pending_responsibilities?.map((r) => (
                      <div
                        key={r.id}
                        className="rounded-xl border border-[#E0E7FF] bg-[#F5F3FF]/60 p-3.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-sm font-semibold text-[#312E81]">{r.title}</p>
                            <p className="text-xs text-[#475569]">
                              {r.subject?.name} · Vence {formatDate(r.due_date)}
                            </p>
                          </div>
                          <Badge tone={r.status === "proposed" ? "amber" : "indigo"}>
                            {r.status === "proposed" ? "Propuesta" : "Aceptada"}
                          </Badge>
                        </div>
                        {r.status === "proposed" && (
                          <div className="mt-3 flex gap-2">
                            <Button
                              size="sm"
                              variant="accent"
                              onClick={() => handleRespond(r.id, "accepted")}
                            >
                              Aceptar
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleRespond(r.id, "rejected")}
                            >
                              Rechazar
                            </Button>
                          </div>
                        )}
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}

              <Card>
                <CardHeader className="flex-row items-center justify-between">
                  <CardTitle className="flex items-center gap-2">
                    <Bell className="h-5 w-5 text-[#6366F1]" aria-hidden="true" />
                    Notificaciones recientes
                  </CardTitle>
                  <Link
                    href="/notifications"
                    className="text-xs font-semibold text-[#4F46E5] hover:underline"
                  >
                    Ver todas
                  </Link>
                </CardHeader>
                <CardContent className="space-y-2.5">
                  {(!data.unread_notifications || data.unread_notifications.length === 0) && (
                    <p className="text-sm text-[#475569]">Sin notificaciones pendientes.</p>
                  )}
                  {data.unread_notifications?.map((n) => (
                    <div
                      key={n.id}
                      className="rounded-xl border border-[#E0E7FF] bg-white p-3"
                    >
                      <p className="text-sm font-semibold text-[#312E81]">{n.title}</p>
                      <p className="mt-0.5 text-xs text-[#475569]">{n.body}</p>
                    </div>
                  ))}
                </CardContent>
              </Card>

              {roleSlug === "admin" && data.recent_audit_logs && (
                <Card>
                  <CardHeader className="flex-row items-center justify-between">
                    <CardTitle>Auditoría reciente</CardTitle>
                    <Link
                      href="/admin/audit"
                      className="text-xs font-semibold text-[#4F46E5] hover:underline"
                    >
                      Bitácora
                    </Link>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {data.recent_audit_logs.slice(0, 5).map((log) => (
                      <div
                        key={log.id}
                        className="flex items-center justify-between border-b border-[#EEF2FF] pb-2 text-xs last:border-0"
                      >
                        <div>
                          <span className="font-semibold text-[#312E81]">{log.action}</span>{" "}
                          <span className="text-[#475569]">({log.module})</span>
                        </div>
                        <span className="text-[#64748B]">{log.user_name || "Sistema"}</span>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}
            </div>
          </div>
        </>
      )}
    </AppShell>
  );
}

function StatCard({
  label,
  value,
  icon: Icon,
  tone,
}: {
  label: string;
  value: number;
  icon: React.ComponentType<{ className?: string }>;
  tone: "indigo" | "emerald" | "amber";
}) {
  const colors = {
    indigo: "bg-[#EEF2FF] text-[#4F46E5]",
    emerald: "bg-[#ECFDF5] text-[#059669]",
    amber: "bg-[#FFFBEB] text-[#D97706]",
  }[tone];

  return (
    <Card>
      <CardContent className="flex items-center justify-between p-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-[#475569]">
            {label}
          </p>
          <p className="mt-1 font-heading text-3xl font-bold text-[#312E81]">{value}</p>
        </div>
        <div className={`flex h-12 w-12 items-center justify-center rounded-xl ${colors}`}>
          <Icon className="h-6 w-6" aria-hidden="true" />
        </div>
      </CardContent>
    </Card>
  );
}
