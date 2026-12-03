"use client";

import * as React from "react";
import { Bell, Check, CheckCheck, ClipboardList, X } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { apiFetch } from "@/lib/api";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/primitives";
import { formatDate } from "@/lib/utils";
import type { CycleResponsibility, NotificationItem } from "@/lib/types";

export default function NotificationsPage() {
  const [notifications, setNotifications] = React.useState<NotificationItem[]>([]);
  const [tasks, setTasks] = React.useState<CycleResponsibility[]>([]);

  const load = React.useCallback(async () => {
    const res = await apiFetch<{
      notifications: NotificationItem[];
      tasks: CycleResponsibility[];
    }>("/notifications");
    setNotifications(res.notifications || []);
    setTasks(res.tasks || []);
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  const markRead = async (id: number) => {
    await apiFetch(`/notifications/${id}/read`, { method: "POST" });
    await load();
  };

  const respondTask = async (
    id: number,
    status: "accepted" | "rejected" | "completed"
  ) => {
    await apiFetch(`/collaboration/responsibilities/${id}/respond`, {
      method: "POST",
      body: JSON.stringify({ status }),
    });
    await load();
  };

  return (
    <AppShell
      title="Tareas y Notificaciones (M9)"
      subtitle="Solicitudes pendientes de aceptar o rechazar, fechas límite y avisos del sistema."
    >
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ClipboardList className="h-5 w-5 text-[#059669]" aria-hidden="true" />
                Mis responsabilidades y solicitudes
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {tasks.length === 0 && (
                <p className="text-sm text-[#475569]">No tienes tareas pendientes.</p>
              )}
              {tasks.map((t) => (
                <div
                  key={t.id}
                  className="rounded-xl border border-[#E0E7FF] bg-[#F5F3FF]/60 p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-[#312E81]">{t.title}</p>
                      <p className="text-xs text-[#475569]">
                        {t.subject?.name} · Propuesto por {t.proposer?.name} · Vence{" "}
                        {formatDate(t.due_date)}
                      </p>
                    </div>
                    <Badge tone={t.status === "proposed" ? "amber" : "indigo"}>
                      {t.status}
                    </Badge>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2">
                    {t.status === "proposed" && (
                      <>
                        <Button
                          size="sm"
                          variant="accent"
                          onClick={() => respondTask(t.id, "accepted")}
                        >
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          Aceptar
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => respondTask(t.id, "rejected")}
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                          Rechazar
                        </Button>
                      </>
                    )}
                    {t.status === "accepted" && (
                      <Button
                        size="sm"
                        variant="default"
                        onClick={() => respondTask(t.id, "completed")}
                      >
                        Marcar completada
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Bell className="h-5 w-5 text-[#6366F1]" aria-hidden="true" />
                Centro de notificaciones
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {notifications.length === 0 && (
                <p className="text-sm text-[#475569]">Sin notificaciones.</p>
              )}
              {notifications.map((n) => (
                <div
                  key={n.id}
                  className={`flex items-start justify-between gap-3 rounded-xl border p-4 ${
                    n.read_at
                      ? "border-[#EEF2FF] bg-white opacity-75"
                      : "border-[#C7D2FE] bg-[#EEF2FF]/60"
                  }`}
                >
                  <div>
                    <p className="text-sm font-semibold text-[#312E81]">{n.title}</p>
                    <p className="mt-0.5 text-xs text-[#475569]">{n.body}</p>
                    <p className="mt-1 text-[11px] text-[#64748B]">
                      {formatDate(n.created_at)}
                    </p>
                  </div>
                  {!n.read_at && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => markRead(n.id)}
                      title="Marcar como leída"
                    >
                      <CheckCheck className="h-4 w-4 text-[#059669]" aria-hidden="true" />
                    </Button>
                  )}
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
