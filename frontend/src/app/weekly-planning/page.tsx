"use client";

import * as React from "react";
import {
  CalendarPlus,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Trash2,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { apiFetch, downloadAuthenticatedFile } from "@/lib/api";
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
import { DAY_NAMES_ES, formatDate, getMondayOfWeek } from "@/lib/utils";
import type {
  PersonalSession,
  ScheduleOccurrence,
  SharedSession,
} from "@/lib/types";

export default function WeeklyPlanningPage() {
  const [weekStart, setWeekStart] = React.useState(getMondayOfWeek());
  const [occurrences, setOccurrences] = React.useState<ScheduleOccurrence[]>([]);
  const [sharedSessions, setSharedSessions] = React.useState<SharedSession[]>([]);
  const [personalSessions, setPersonalSessions] = React.useState<PersonalSession[]>([]);
  const [assignModalOcc, setAssignModalOcc] = React.useState<ScheduleOccurrence | null>(null);
  const [feedback, setFeedback] = React.useState<string | null>(null);

  const loadWeek = React.useCallback(async () => {
    const [wkRes, ssRes, psRes] = await Promise.all([
      apiFetch<{ occurrences: ScheduleOccurrence[] }>(
        `/weekly-plans?week_start=${weekStart}`
      ),
      apiFetch<{ sessions: SharedSession[] }>("/shared-sessions"),
      apiFetch<{ sessions: PersonalSession[] }>("/personal-sessions"),
    ]);
    setOccurrences(wkRes.occurrences || []);
    setSharedSessions(ssRes.sessions || []);
    setPersonalSessions(psRes.sessions || []);
  }, [weekStart]);

  React.useEffect(() => {
    loadWeek();
  }, [loadWeek]);

  const shiftWeek = (days: number) => {
    const d = new Date(`${weekStart}T00:00:00`);
    d.setDate(d.getDate() + days);
    setWeekStart(d.toISOString().slice(0, 10));
  };

  const handleMarkStatus = async (planId: number, status: "planned" | "taught") => {
    await apiFetch(`/weekly-plans/${planId}`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
    await loadWeek();
  };

  const handleUnlink = async (planId: number) => {
    await apiFetch(`/weekly-plans/${planId}`, { method: "DELETE" });
    await loadWeek();
    setFeedback("Vinculación retirada de la clase.");
  };

  // Group occurrences by day_of_week
  const byDay = React.useMemo(() => {
    const map = new Map<number, ScheduleOccurrence[]>();
    for (let d = 1; d <= 5; d++) map.set(d, []);
    for (const o of occurrences) {
      const list = map.get(o.day_of_week) || [];
      list.push(o);
      map.set(o.day_of_week, list);
    }
    return map;
  }, [occurrences]);

  return (
    <AppShell
      title="Mi Planificación Semanal (M6)"
      subtitle="Vincula cada bloque horario asignado con una versión exacta del banco compartido (Opción A) o un recurso de Mis Sesiones (Opción B)."
      actions={
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => shiftWeek(-7)}>
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            Semana anterior
          </Button>
          <span className="rounded-lg border border-[#E0E7FF] bg-[#F5F3FF] px-3 py-1.5 text-xs font-bold text-[#312E81]">
            Semana del {formatDate(weekStart)}
          </span>
          <Button variant="outline" size="sm" onClick={() => shiftWeek(7)}>
            Siguiente
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      }
    >
      {feedback && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] px-4 py-3 text-sm font-medium text-[#065F46]"
        >
          {feedback}
        </div>
      )}

      {/* Semantic responsive table of the week */}
      <Card>
        <CardHeader>
          <CardTitle>Agenda semanal por bloques horarios</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div
            tabIndex={0}
            role="region"
            aria-label="Tabla de planificación semanal"
            className="table-wrapper"
          >
            <table className="w-full border-collapse text-left text-sm">
              <thead className="bg-[#EEF2FF] text-xs font-bold uppercase text-[#312E81]">
                <tr>
                  <th className="px-4 py-3">Fecha y Horario</th>
                  <th className="px-4 py-3">Curso / Grado / Sección</th>
                  <th className="px-4 py-3">Documento Asociado</th>
                  <th className="px-4 py-3">Procedencia</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-4 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2FF]">
                {occurrences.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-[#475569]">
                      No tienes bloques horarios registrados en esta semana.
                    </td>
                  </tr>
                )}
                {occurrences.map((occ) => {
                  const plan = occ.weekly_plan;
                  return (
                    <tr
                      key={`${occ.class_schedule_id}-${occ.class_date}`}
                      className="hover:bg-[#F5F3FF]/60"
                    >
                      <td className="px-4 py-3.5 align-top">
                        <p className="font-semibold text-[#312E81]">
                          {DAY_NAMES_ES[occ.day_of_week]} · {formatDate(occ.class_date)}
                        </p>
                        <p className="text-xs text-[#475569]">
                          {occ.start_time.slice(0, 5)} – {occ.end_time.slice(0, 5)} ·{" "}
                          {occ.classroom || "Aula"}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 align-top">
                        <p className="font-semibold text-[#312E81]">{occ.subject?.name}</p>
                        <p className="text-xs text-[#475569]">
                          {occ.grade?.name} {occ.section?.name}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 align-top">
                        {plan ? (
                          <div>
                            <p className="font-semibold text-[#312E81]">
                              {plan.document_title_snapshot}
                            </p>
                            {plan.notes && (
                              <p className="mt-0.5 text-xs text-[#475569]">{plan.notes}</p>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs italic text-[#64748B]">
                            Aún sin sesión vinculada
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 align-top">
                        {plan ? (
                          <Badge tone={plan.source_origin === "shared" ? "indigo" : "emerald"}>
                            {plan.source_origin === "shared"
                              ? `Compartida v${plan.shared_version?.version_number ?? "?"}`
                              : "Personal"}
                          </Badge>
                        ) : (
                          <Badge tone="amber">Pendiente</Badge>
                        )}
                      </td>
                      <td className="px-4 py-3.5 align-top">
                        {occ.status === "cancelled" ? (
                          <Badge tone="rose">Cancelada</Badge>
                        ) : plan ? (
                          <Badge tone={plan.status === "taught" ? "emerald" : "slate"}>
                            {plan.status === "taught" ? "Dictada" : "Planificada"}
                          </Badge>
                        ) : (
                          <span className="text-xs text-[#64748B]">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right align-top">
                        <div className="inline-flex flex-wrap justify-end gap-1.5">
                          {!plan && occ.status !== "cancelled" && (
                            <Button
                              size="sm"
                              variant="accent"
                              onClick={() => setAssignModalOcc(occ)}
                            >
                              <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
                              Vincular sesión
                            </Button>
                          )}
                          {plan && (
                            <>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  if (
                                    plan.source_origin === "shared" &&
                                    plan.shared_session_version_id
                                  ) {
                                    downloadAuthenticatedFile(
                                      `/shared-sessions/versions/${plan.shared_session_version_id}/download`,
                                      plan.shared_version?.original_filename || "sesion.docx"
                                    );
                                  } else if (plan.personal_session_id) {
                                    downloadAuthenticatedFile(
                                      `/personal-sessions/${plan.personal_session_id}/download`,
                                      plan.personal_session?.original_filename || "sesion.docx"
                                    );
                                  }
                                }}
                                aria-label="Descargar sesión vinculada"
                              >
                                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                              </Button>
                              {plan.status !== "taught" && (
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  onClick={() => handleMarkStatus(plan.id, "taught")}
                                  title="Marcar como dictada"
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                                </Button>
                              )}
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => handleUnlink(plan.id)}
                                aria-label="Quitar vinculación"
                                className="text-[#DC2626]"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </Button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Daily quick cards */}
      <div className="grid gap-4 md:grid-cols-5">
        {[1, 2, 3, 4, 5].map((day) => {
          const items = byDay.get(day) || [];
          return (
            <Card key={day}>
              <CardHeader className="px-4 py-3">
                <CardTitle className="text-base">{DAY_NAMES_ES[day]}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 p-3">
                {items.length === 0 && (
                  <p className="text-xs text-[#64748B]">Sin clases</p>
                )}
                {items.map((o) => (
                  <div
                    key={`${o.class_schedule_id}-${o.class_date}`}
                    className="rounded-lg border border-[#E0E7FF] bg-[#F5F3FF]/60 p-2.5 text-xs"
                  >
                    <p className="font-bold text-[#312E81]">
                      {o.start_time.slice(0, 5)} · {o.subject?.name}
                    </p>
                    <p className="text-[#475569]">
                      {o.grade?.name} {o.section?.name}
                    </p>
                    {o.weekly_plan ? (
                      <p className="mt-1 truncate font-semibold text-[#059669]">
                        {o.weekly_plan.document_title_snapshot}
                      </p>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setAssignModalOcc(o)}
                        className="mt-1 font-semibold text-[#4F46E5] hover:underline"
                      >
                        + Vincular
                      </button>
                    )}
                  </div>
                ))}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {assignModalOcc && (
        <LinkSessionModal
          occurrence={assignModalOcc}
          sharedSessions={sharedSessions}
          personalSessions={personalSessions}
          onClose={() => setAssignModalOcc(null)}
          onLinked={async () => {
            setAssignModalOcc(null);
            await loadWeek();
            setFeedback("Clase planificada correctamente.");
          }}
        />
      )}
    </AppShell>
  );
}

function LinkSessionModal({
  occurrence,
  sharedSessions,
  personalSessions,
  onClose,
  onLinked,
}: {
  occurrence: ScheduleOccurrence;
  sharedSessions: SharedSession[];
  personalSessions: PersonalSession[];
  onClose: () => void;
  onLinked: () => void;
}) {
  const availableShared = sharedSessions.filter(
    (s) => s.grade_id === occurrence.grade?.id && s.subject_id === occurrence.subject?.id
  );
  const availablePersonal = personalSessions.filter(
    (ps) => ps.source_type === "uploaded" ||
      (ps.grade_id === occurrence.grade?.id && ps.subject_id === occurrence.subject?.id)
  );
  const [mode, setMode] = React.useState<"shared" | "personal">("shared");
  const [selectedSharedVersionId, setSelectedSharedVersionId] = React.useState(
    String(availableShared[0]?.latest_version?.id ?? "")
  );
  const [selectedPersonalId, setSelectedPersonalId] = React.useState(
    String(availablePersonal[0]?.id ?? "")
  );
  const [notes, setNotes] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await apiFetch("/weekly-plans", {
        method: "POST",
        body: JSON.stringify({
          teacher_assignment_id: occurrence.teacher_assignment_id,
          class_schedule_id: occurrence.class_schedule_id,
          class_date: occurrence.class_date,
          start_time: occurrence.start_time.slice(0, 5),
          end_time: occurrence.end_time.slice(0, 5),
          source_origin: mode,
          shared_session_version_id:
            mode === "shared" ? Number(selectedSharedVersionId) : undefined,
          personal_session_id:
            mode === "personal" ? Number(selectedPersonalId) : undefined,
          notes,
        }),
      });
      onLinked();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "No se pudo vincular la sesión.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalDialog
      open={true}
      onClose={onClose}
      title="Vincular sesión a clase"
      description={`${occurrence.subject?.name} (${occurrence.grade?.name} ${occurrence.section?.name}) · ${formatDate(occurrence.class_date)} ${occurrence.start_time.slice(0, 5)}–${occurrence.end_time.slice(0, 5)}`}
    >
      <form onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setMode("shared")}
            className={`rounded-lg border px-3 py-2 text-sm font-semibold ${
              mode === "shared"
                ? "border-[#6366F1] bg-[#EEF2FF] text-[#312E81]"
                : "border-[#E0E7FF] bg-white text-[#475569]"
            }`}
          >
            Opción A: Banco Compartido
          </button>
          <button
            type="button"
            onClick={() => setMode("personal")}
            className={`rounded-lg border px-3 py-2 text-sm font-semibold ${
              mode === "personal"
                ? "border-[#059669] bg-[#ECFDF5] text-[#065F46]"
                : "border-[#E0E7FF] bg-white text-[#475569]"
            }`}
          >
            Opción B: Mis Sesiones
          </button>
        </div>

        {mode === "shared" ? (
          <Field
            id="wp-shared"
            label="Sesión y versión exacta del banco"
            hint="Si luego se sube v2, tu planificación histórica seguirá apuntando a esta versión."
            required
          >
            <Select
              id="wp-shared"
              value={selectedSharedVersionId}
              onChange={(e) => setSelectedSharedVersionId(e.target.value)}
              required
            >
              {availableShared.map((s) =>
                s.latest_version ? (
                  <option key={s.id} value={s.latest_version.id}>
                    {s.title} (v{s.current_version_number} · {s.subject?.name})
                  </option>
                ) : null
              )}
            </Select>
            {availableShared.length === 0 && (
              <p className="text-sm text-[#9F1239]">No hay sesiones compartidas de este grado y área.</p>
            )}
          </Field>
        ) : (
          <Field id="wp-personal" label="Sesión de tu espacio privado" required>
            <Select
              id="wp-personal"
              value={selectedPersonalId}
              onChange={(e) => setSelectedPersonalId(e.target.value)}
              required
            >
              {availablePersonal.map((ps) => (
                <option key={ps.id} value={ps.id}>
                  {ps.title} ({ps.source_type === "shared_ref" ? "Ref. compartida" : "Propia"})
                </option>
              ))}
            </Select>
            {availablePersonal.length === 0 && (
              <p className="text-sm text-[#9F1239]">Aún no tienes sesiones disponibles para esta clase.</p>
            )}
          </Field>
        )}

        <Field id="wp-notes" label="Notas para la clase">
          <Textarea
            id="wp-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Observaciones o adaptaciones para la sección"
          />
        </Field>

        {error && <p role="alert" className="text-sm font-medium text-[#9F1239]">{error}</p>}

        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            type="submit"
            variant="accent"
            disabled={submitting || (mode === "shared" ? !selectedSharedVersionId : !selectedPersonalId)}
          >
            {submitting ? "Guardando…" : "Guardar en mi semana"}
          </Button>
        </div>
      </form>
    </ModalDialog>
  );
}
