"use client";

import * as React from "react";
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  Plus,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { useAuth } from "@/components/auth-context";
import { apiFetch } from "@/lib/api";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Field,
  Input,
  Select,
  Textarea,
} from "@/components/ui/primitives";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { formatDate, getMondayOfWeek } from "@/lib/utils";
import type { AcademicYear } from "@/lib/types";

interface CalendarItem {
  id: string;
  kind: "class" | "event" | "deadline";
  title: string;
  date: string;
  start_time?: string | null;
  end_time?: string | null;
  subtitle?: string | null;
  badge?: string | null;
}

export default function CalendarPage() {
  const { user } = useAuth();
  const roleSlug = user?.role?.slug || "teacher";
  const canCreateEvent = roleSlug === "admin" || roleSlug === "coordinator";

  const [viewMode, setViewMode] = React.useState<"week" | "month">("week");
  const [anchorDate, setAnchorDate] = React.useState(getMondayOfWeek());
  const [items, setItems] = React.useState<CalendarItem[]>([]);
  const [years, setYears] = React.useState<AcademicYear[]>([]);
  const [openNewEvent, setOpenNewEvent] = React.useState(false);

  const range = React.useMemo(() => {
    const base = new Date(`${anchorDate}T00:00:00`);
    if (viewMode === "week") {
      const end = new Date(base);
      end.setDate(base.getDate() + 6);
      return {
        start: base.toISOString().slice(0, 10),
        end: end.toISOString().slice(0, 10),
      };
    }
    const first = new Date(base.getFullYear(), base.getMonth(), 1);
    const last = new Date(base.getFullYear(), base.getMonth() + 1, 0);
    return {
      start: first.toISOString().slice(0, 10),
      end: last.toISOString().slice(0, 10),
    };
  }, [anchorDate, viewMode]);

  const loadCalendar = React.useCallback(async () => {
    const [calRes, catRes] = await Promise.all([
      apiFetch<{ items: CalendarItem[] }>(
        `/calendar?start=${range.start}&end=${range.end}`
      ),
      apiFetch<{ years: AcademicYear[] }>("/academic/catalogs"),
    ]);
    setItems(calRes.items || []);
    setYears(catRes.years || []);
  }, [range.start, range.end]);

  React.useEffect(() => {
    loadCalendar();
  }, [loadCalendar]);

  const shiftPeriod = (dir: number) => {
    const d = new Date(`${anchorDate}T00:00:00`);
    if (viewMode === "week") {
      d.setDate(d.getDate() + dir * 7);
    } else {
      d.setMonth(d.getMonth() + dir);
    }
    setAnchorDate(d.toISOString().slice(0, 10));
  };

  // Group items by date
  const grouped = React.useMemo(() => {
    const map = new Map<string, CalendarItem[]>();
    for (const it of items) {
      const arr = map.get(it.date) || [];
      arr.push(it);
      map.set(it.date, arr);
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [items]);

  // Month grid days
  const monthDays = React.useMemo(() => {
    const base = new Date(`${range.start}T00:00:00`);
    const year = base.getFullYear();
    const month = base.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const firstWeekday = (new Date(year, month, 1).getDay() + 6) % 7; // Mon=0
    const cells: Array<{ date: string | null; day: number | null }> = [];
    for (let i = 0; i < firstWeekday; i++) cells.push({ date: null, day: null });
    for (let d = 1; d <= daysInMonth; d++) {
      const dt = new Date(year, month, d).toISOString().slice(0, 10);
      cells.push({ date: dt, day: d });
    }
    return cells;
  }, [range.start]);

  return (
    <AppShell
      title="Calendario Académico (M7)"
      subtitle="Vista unificada de clases programadas, sesiones vinculadas, vencimientos de ciclos y eventos institucionales."
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-[#E0E7FF] bg-[#F5F3FF] p-1">
            <button
              type="button"
              onClick={() => setViewMode("week")}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
                viewMode === "week" ? "bg-[#6366F1] text-white" : "text-[#312E81]"
              }`}
            >
              Vista Semanal
            </button>
            <button
              type="button"
              onClick={() => setViewMode("month")}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
                viewMode === "month" ? "bg-[#6366F1] text-white" : "text-[#312E81]"
              }`}
            >
              Vista Mensual
            </button>
          </div>

          <Button variant="outline" size="sm" onClick={() => shiftPeriod(-1)} aria-label="Anterior">
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </Button>
          <span className="text-xs font-bold text-[#312E81]">
            {formatDate(range.start)} – {formatDate(range.end)}
          </span>
          <Button variant="outline" size="sm" onClick={() => shiftPeriod(1)} aria-label="Siguiente">
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </Button>

          {canCreateEvent && (
            <Button variant="accent" size="sm" onClick={() => setOpenNewEvent(true)}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Nuevo evento
            </Button>
          )}
        </div>
      }
    >
      {viewMode === "week" ? (
        <div className="space-y-4">
          {grouped.length === 0 && (
            <Card>
              <CardContent className="text-sm text-[#475569]">
                No hay actividades registradas en este rango semanal.
              </CardContent>
            </Card>
          )}
          {grouped.map(([date, dayItems]) => (
            <Card key={date}>
              <CardHeader className="py-3">
                <CardTitle className="flex items-center gap-2 text-lg">
                  <CalendarIcon className="h-4 w-4 text-[#6366F1]" aria-hidden="true" />
                  {formatDate(date)}
                </CardTitle>
              </CardHeader>
              <CardContent className="grid gap-3 sm:grid-cols-2">
                {dayItems.map((it) => (
                  <div
                    key={it.id}
                    className="rounded-xl border border-[#E0E7FF] bg-[#F5F3FF]/50 p-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-semibold text-[#312E81]">{it.title}</p>
                      <Badge
                        tone={
                          it.kind === "class"
                            ? "indigo"
                            : it.kind === "deadline"
                            ? "amber"
                            : "emerald"
                        }
                      >
                        {it.badge || it.kind}
                      </Badge>
                    </div>
                    {it.start_time && (
                      <p className="mt-1 flex items-center gap-1 text-xs text-[#475569]">
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                        {it.start_time.slice(0, 5)}
                        {it.end_time ? ` – ${it.end_time.slice(0, 5)}` : ""}
                      </p>
                    )}
                    {it.subtitle && (
                      <p className="mt-1 text-xs text-[#475569]">{it.subtitle}</p>
                    )}
                  </div>
                ))}
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="p-4">
            <div className="grid grid-cols-7 gap-2 text-center text-xs font-bold uppercase text-[#475569]">
              {["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"].map((d) => (
                <div key={d} className="py-2">
                  {d}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-2">
              {monthDays.map((cell, idx) => {
                if (!cell.date) {
                  return <div key={`empty-${idx}`} className="min-h-[96px] rounded-lg bg-[#F8FAFC]" />;
                }
                const dayItems = items.filter((i) => i.date === cell.date);
                return (
                  <div
                    key={cell.date}
                    className="min-h-[104px] rounded-lg border border-[#E0E7FF] bg-white p-2"
                  >
                    <p className="text-xs font-bold text-[#312E81]">{cell.day}</p>
                    <div className="mt-1 space-y-1">
                      {dayItems.slice(0, 3).map((it) => (
                        <div
                          key={it.id}
                          className={`truncate rounded px-1.5 py-0.5 text-[11px] font-medium ${
                            it.kind === "class"
                              ? "bg-[#EEF2FF] text-[#3730A3]"
                              : it.kind === "deadline"
                              ? "bg-[#FFFBEB] text-[#92400E]"
                              : "bg-[#ECFDF5] text-[#065F46]"
                          }`}
                          title={it.title}
                        >
                          {it.title}
                        </div>
                      ))}
                      {dayItems.length > 3 && (
                        <p className="text-[10px] font-semibold text-[#475569]">
                          +{dayItems.length - 3} más
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {openNewEvent && (
        <CreateEventModal
          years={years}
          onClose={() => setOpenNewEvent(false)}
          onCreated={async () => {
            setOpenNewEvent(false);
            await loadCalendar();
          }}
        />
      )}
    </AppShell>
  );
}

function CreateEventModal({
  years,
  onClose,
  onCreated,
}: {
  years: AcademicYear[];
  onClose: () => void;
  onCreated: () => void;
}) {
  const [title, setTitle] = React.useState("");
  const [eventType, setEventType] = React.useState("institutional");
  const [yearId, setYearId] = React.useState(String(years[0]?.id || ""));
  const [date, setDate] = React.useState("2026-12-15");
  const [description, setDescription] = React.useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch("/calendar/events", {
      method: "POST",
      body: JSON.stringify({
        academic_year_id: Number(yearId),
        title,
        event_type: eventType,
        start_datetime: `${date}T08:00:00`,
        end_datetime: `${date}T17:00:00`,
        all_day: true,
        description,
      }),
    });
    onCreated();
  };

  return (
    <ModalDialog open={true} onClose={onClose} title="Registrar evento institucional">
      <form onSubmit={submit} className="space-y-4">
        <Field id="ev-title" label="Título del evento" required>
          <Input id="ev-title" required value={title} onChange={(e) => setTitle(e.target.value)} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="ev-type" label="Tipo" required>
            <Select id="ev-type" value={eventType} onChange={(e) => setEventType(e.target.value)}>
              <option value="institutional">Institucional</option>
              <option value="meeting">Reunión docente</option>
              <option value="exam">Evaluación</option>
              <option value="deadline">Fecha límite</option>
              <option value="holiday">Feriado</option>
            </Select>
          </Field>
          <Field id="ev-date" label="Fecha" required>
            <Input
              id="ev-date"
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </Field>
        </div>
        <Field id="ev-year" label="Año académico" required>
          <Select id="ev-year" value={yearId} onChange={(e) => setYearId(e.target.value)}>
            {years.map((y) => (
              <option key={y.id} value={y.id}>
                {y.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field id="ev-desc" label="Descripción">
          <Textarea id="ev-desc" value={description} onChange={(e) => setDescription(e.target.value)} />
        </Field>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" variant="accent">
            Publicar evento
          </Button>
        </div>
      </form>
    </ModalDialog>
  );
}
