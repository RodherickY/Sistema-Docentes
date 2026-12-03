"use client";

import * as React from "react";
import {
  BookmarkPlus,
  CalendarPlus,
  Check,
  Download,
  Eye,
  FileUp,
  History,
  Plus,
  Users,
  X,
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
  Field,
  Input,
  Select,
  Textarea,
} from "@/components/ui/primitives";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { formatBytes, formatDate } from "@/lib/utils";
import type {
  AcademicYear,
  CollaborationGroup,
  Grade,
  ScheduleOccurrence,
  SharedSession,
  Subject,
  User,
} from "@/lib/types";

export default function CollaborationPage() {
  const { user } = useAuth();
  const roleSlug = user?.role?.slug || "teacher";
  const isCoordinatorReadOnly = roleSlug === "coordinator";

  const [groups, setGroups] = React.useState<CollaborationGroup[]>([]);
  const [selectedGroupId, setSelectedGroupId] = React.useState<number | null>(null);
  const [groupDetail, setGroupDetail] = React.useState<CollaborationGroup | null>(null);
  const [sessions, setSessions] = React.useState<SharedSession[]>([]);
  const [subjects, setSubjects] = React.useState<Subject[]>([]);
  const [grades, setGrades] = React.useState<Grade[]>([]);
  const [years, setYears] = React.useState<AcademicYear[]>([]);
  const [eligibleTeachers, setEligibleTeachers] = React.useState<User[]>([]);
  const [mySchedules, setMySchedules] = React.useState<ScheduleOccurrence[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [feedback, setFeedback] = React.useState<string | null>(null);

  // Modals
  const [openNewGroup, setOpenNewGroup] = React.useState(false);
  const [openNewCycle, setOpenNewCycle] = React.useState(false);
  const [openNewResp, setOpenNewResp] = React.useState<number | null>(null);
  const [openUploadSession, setOpenUploadSession] = React.useState(false);
  const [versionModalSession, setVersionModalSession] = React.useState<SharedSession | null>(null);
  const [planModalSession, setPlanModalSession] = React.useState<SharedSession | null>(null);

  const loadAll = React.useCallback(async () => {
    setLoading(true);
    try {
      const [grpRes, catRes] = await Promise.all([
        apiFetch<{ groups: CollaborationGroup[] }>("/collaboration/groups"),
        apiFetch<{ years: AcademicYear[]; grades: Grade[]; subjects: Subject[] }>("/academic/catalogs"),
      ]);
      setGroups(grpRes.groups);
      setYears(catRes.years);
      setGrades(catRes.grades);
      setSubjects(catRes.subjects);

      const firstId = selectedGroupId || grpRes.groups[0]?.id || null;
      if (firstId) {
        setSelectedGroupId(firstId);
      }
    } finally {
      setLoading(false);
    }
  }, [selectedGroupId]);

  const loadGroupDetail = React.useCallback(async (groupId: number) => {
    const [detailRes, sessRes] = await Promise.all([
      apiFetch<{ group: CollaborationGroup; eligible_teachers: User[] }>(
        `/collaboration/groups/${groupId}`
      ),
      apiFetch<{ sessions: SharedSession[] }>(`/shared-sessions?group_id=${groupId}`),
    ]);
    setGroupDetail(detailRes.group);
    setEligibleTeachers(detailRes.eligible_teachers || []);
    setSessions(sessRes.sessions);
  }, []);

  React.useEffect(() => {
    loadAll();
  }, [loadAll]);

  React.useEffect(() => {
    if (selectedGroupId) {
      loadGroupDetail(selectedGroupId);
    }
  }, [selectedGroupId, loadGroupDetail]);

  const showToast = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 4000);
  };

  const handleSaveToPersonal = async (session: SharedSession) => {
    if (!session.latest_version) return;
    try {
      await apiFetch("/personal-sessions", {
        method: "POST",
        body: JSON.stringify({
          source_type: "shared_ref",
          title: session.title,
          subject_id: session.subject_id,
          grade_id: session.grade_id,
          unit_name: session.unit_name,
          shared_session_id: session.id,
          shared_session_version_id: session.latest_version.id,
        }),
      });
      showToast(
        `Referencia a "${session.title}" (v${session.latest_version.version_number}) guardada en Mis Sesiones sin duplicar archivo.`
      );
    } catch (e) {
      alert(e instanceof Error ? e.message : "Error al guardar referencia");
    }
  };

  const openAddToWeek = async (session: SharedSession) => {
    setPlanModalSession(session);
    try {
      const today = new Date();
      const day = today.getDay();
      const diff = today.getDate() - day + (day === 0 ? -6 : 1);
      const monday = new Date(today.setDate(diff)).toISOString().slice(0, 10);
      const res = await apiFetch<{ occurrences: ScheduleOccurrence[] }>(
        `/schedules?week_start=${monday}`
      );
      setMySchedules(res.occurrences || []);
    } catch {
      setMySchedules([]);
    }
  };

  const handleRespondResp = async (
    respId: number,
    status: "accepted" | "rejected" | "completed"
  ) => {
    try {
      await apiFetch(`/collaboration/responsibilities/${respId}/respond`, {
        method: "POST",
        body: JSON.stringify({ status }),
      });
      if (selectedGroupId) await loadGroupDetail(selectedGroupId);
      showToast("Estado de responsabilidad actualizado.");
    } catch (e) {
      alert(e instanceof Error ? e.message : "Error al actualizar");
    }
  };

  return (
    <AppShell
      title="Colaboración Docente y Banco de Sesiones"
      subtitle="Grupos por grado y año académico, distribución de acuerdos, ciclos flexibles y versiones inmutables (v1, v2…)."
      actions={
        !isCoordinatorReadOnly ? (
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setOpenNewGroup(true)}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Nuevo grupo
            </Button>
            {groupDetail && (
              <Button variant="accent" onClick={() => setOpenUploadSession(true)}>
                <FileUp className="h-4 w-4" aria-hidden="true" />
                Subir sesión compartida
              </Button>
            )}
          </div>
        ) : (
          <Badge tone="amber">
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            Visibilidad global de solo lectura
          </Badge>
        )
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

      {/* Group Selector Strip */}
      <div className="flex flex-wrap items-center gap-2">
        {groups.map((g) => (
          <button
            key={g.id}
            type="button"
            onClick={() => setSelectedGroupId(g.id)}
            className={`rounded-xl border px-4 py-2.5 text-left text-sm font-semibold transition-all ${
              selectedGroupId === g.id
                ? "border-[#6366F1] bg-[#6366F1] text-white shadow-sm"
                : "border-[#E0E7FF] bg-white text-[#312E81] hover:bg-[#EBEFF9]"
            }`}
          >
            <span>{g.name}</span>
            <span
              className={`ml-2 text-xs ${
                selectedGroupId === g.id ? "text-indigo-100" : "text-[#475569]"
              }`}
            >
              ({g.grade?.name})
            </span>
          </button>
        ))}
        {!loading && groups.length === 0 && (
          <Card className="w-full">
            <CardContent className="text-sm text-[#475569]">
              No perteneces a ningún grupo aún. Crea uno para tu grado activo.
            </CardContent>
          </Card>
        )}
      </div>

      {groupDetail && (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left: Members + Cycles */}
          <div className="space-y-6 lg:col-span-5">
            <Card>
              <CardHeader className="flex-row items-center justify-between">
                <CardTitle className="flex items-center gap-2">
                  <Users className="h-5 w-5 text-[#6366F1]" aria-hidden="true" />
                  Integrantes del grado
                </CardTitle>
                <Badge tone="indigo">{groupDetail.members?.length ?? 0} docentes</Badge>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-xs text-[#475569]">
                  Regla activa: solo docentes con asignación vigente en{" "}
                  <strong>{groupDetail.grade?.name}</strong> ({groupDetail.academic_year?.name})
                  pueden integrarse.
                </p>
                <ul className="space-y-2">
                  {groupDetail.members?.map((m) => (
                    <li
                      key={m.id}
                      className="flex items-center justify-between rounded-lg border border-[#E0E7FF] bg-[#F5F3FF]/60 px-3 py-2 text-sm"
                    >
                      <div>
                        <p className="font-semibold text-[#312E81]">{m.user?.name}</p>
                        <p className="text-xs text-[#475569]">{m.user?.specialty || m.user?.email}</p>
                      </div>
                      <Badge tone="slate">
                        {m.group_role === "coordinator_peer" ? "Impulsor" : "Miembro"}
                      </Badge>
                    </li>
                  ))}
                </ul>

                {!isCoordinatorReadOnly && eligibleTeachers.length > 0 && (
                  <AddMemberInline
                    groupId={groupDetail.id}
                    eligibleTeachers={eligibleTeachers}
                    onAdded={() => loadGroupDetail(groupDetail.id)}
                  />
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex-row items-center justify-between">
                <CardTitle>Ciclos y responsabilidades</CardTitle>
                {!isCoordinatorReadOnly && (
                  <Button size="sm" variant="outline" onClick={() => setOpenNewCycle(true)}>
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    Nuevo ciclo
                  </Button>
                )}
              </CardHeader>
              <CardContent className="space-y-4">
                {(!groupDetail.cycles || groupDetail.cycles.length === 0) && (
                  <p className="text-sm text-[#475569]">Sin ciclos registrados.</p>
                )}
                {groupDetail.cycles?.map((cycle) => (
                  <div
                    key={cycle.id}
                    className="rounded-xl border border-[#E0E7FF] bg-[#F5F3FF]/50 p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-[#312E81]">{cycle.title}</p>
                        <p className="text-xs text-[#475569]">
                          {formatDate(cycle.start_date)} – {formatDate(cycle.end_date)} · Tipo:{" "}
                          {cycle.cycle_type}
                        </p>
                      </div>
                      {!isCoordinatorReadOnly && (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => setOpenNewResp(cycle.id)}
                        >
                          Proponer
                        </Button>
                      )}
                    </div>

                    <div className="space-y-2">
                      {cycle.responsibilities?.map((r) => (
                        <div
                          key={r.id}
                          className="rounded-lg border border-[#E0E7FF] bg-white p-3 text-xs"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="font-semibold text-[#312E81]">{r.title}</p>
                              <p className="text-[#475569]">
                                {r.subject?.name} · Responsable: {r.assignee?.name} · Vence{" "}
                                {formatDate(r.due_date)}
                              </p>
                            </div>
                            <Badge
                              tone={
                                r.status === "completed"
                                  ? "emerald"
                                  : r.status === "rejected"
                                  ? "rose"
                                  : r.status === "accepted"
                                  ? "indigo"
                                  : "amber"
                              }
                            >
                              {r.status}
                            </Badge>
                          </div>

                          {!isCoordinatorReadOnly && r.assigned_to === user?.id && (
                            <div className="mt-2 flex flex-wrap gap-2">
                              {r.status === "proposed" && (
                                <>
                                  <Button
                                    size="sm"
                                    variant="accent"
                                    onClick={() => handleRespondResp(r.id, "accepted")}
                                  >
                                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                    Aceptar
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => handleRespondResp(r.id, "rejected")}
                                  >
                                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                                    Rechazar
                                  </Button>
                                </>
                              )}
                              {r.status === "accepted" && (
                                <Button
                                  size="sm"
                                  variant="default"
                                  onClick={() => handleRespondResp(r.id, "completed")}
                                >
                                  Marcar completada
                                </Button>
                              )}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>

          {/* Right: Banco de Sesiones Compartidas */}
          <div className="lg:col-span-7">
            <Card>
              <CardHeader className="flex-row items-center justify-between">
                <div>
                  <CardTitle>Banco de Sesiones Compartidas (M4)</CardTitle>
                  <p className="text-xs text-[#475569]">
                    Archivos .doc, .docx y .pdf hasta 20 MB con compresión en servidor y
                    versionado inmutable.
                  </p>
                </div>
                <Badge tone="emerald">{sessions.length} sesiones</Badge>
              </CardHeader>
              <CardContent className="space-y-4">
                {sessions.length === 0 && (
                  <p className="text-sm text-[#475569]">
                    Aún no se han subido sesiones en este grupo.
                  </p>
                )}

                {sessions.map((s) => (
                  <article
                    key={s.id}
                    className="rounded-xl border border-[#E0E7FF] bg-white p-4 shadow-xs transition-shadow hover:shadow-md"
                  >
                    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-heading text-lg font-bold text-[#312E81]">
                            {s.title}
                          </h3>
                          <Badge tone="indigo">v{s.current_version_number}</Badge>
                          <Badge tone="slate">{s.subject?.name}</Badge>
                        </div>
                        {s.description && (
                          <p className="text-sm text-[#475569]">{s.description}</p>
                        )}
                        <p className="text-xs text-[#64748B]">
                          Unidad: {s.unit_name || "General"} · Autor: {s.author?.name}
                          {s.latest_version &&
                            ` · Archivo: ${s.latest_version.original_filename} (${formatBytes(
                              s.latest_version.original_size_bytes
                            )} original / ${formatBytes(
                              s.latest_version.compressed_size_bytes
                            )} comprimido)`}
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap gap-2 border-t border-[#EEF2FF] pt-3">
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
                          <Download className="h-3.5 w-3.5" aria-hidden="true" />
                          Descargar v{s.current_version_number}
                        </Button>
                      )}

                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => setVersionModalSession(s)}
                      >
                        <History className="h-3.5 w-3.5" aria-hidden="true" />
                        Versiones ({s.versions?.length ?? s.current_version_number})
                      </Button>

                      {roleSlug === "teacher" && s.latest_version && (
                        <>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleSaveToPersonal(s)}
                          >
                            <BookmarkPlus className="h-3.5 w-3.5" aria-hidden="true" />
                            Guardar en Mis Sesiones
                          </Button>
                          <Button
                            size="sm"
                            variant="accent"
                            onClick={() => openAddToWeek(s)}
                          >
                            <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
                            Agregar a mi semana
                          </Button>
                        </>
                      )}
                    </div>
                  </article>
                ))}
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* Modal: New Group */}
      <NewGroupModal
        open={openNewGroup}
        onClose={() => setOpenNewGroup(false)}
        years={years}
        grades={grades}
        onCreated={async () => {
          setOpenNewGroup(false);
          await loadAll();
          showToast("Grupo de colaboración creado.");
        }}
      />

      {/* Modal: New Cycle */}
      {groupDetail && (
        <NewCycleModal
          open={openNewCycle}
          groupId={groupDetail.id}
          onClose={() => setOpenNewCycle(false)}
          onCreated={async () => {
            setOpenNewCycle(false);
            await loadGroupDetail(groupDetail.id);
            showToast("Ciclo de planificación creado.");
          }}
        />
      )}

      {/* Modal: New Responsibility */}
      {groupDetail && openNewResp && (
        <NewResponsibilityModal
          open={Boolean(openNewResp)}
          cycleId={openNewResp}
          members={groupDetail.members || []}
          subjects={subjects}
          onClose={() => setOpenNewResp(null)}
          onCreated={async () => {
            setOpenNewResp(null);
            await loadGroupDetail(groupDetail.id);
            showToast("Responsabilidad propuesta al docente.");
          }}
        />
      )}

      {/* Modal: Upload Shared Session */}
      {groupDetail && (
        <UploadSharedSessionModal
          open={openUploadSession}
          group={groupDetail}
          subjects={subjects}
          onClose={() => setOpenUploadSession(false)}
          onUploaded={async () => {
            setOpenUploadSession(false);
            await loadGroupDetail(groupDetail.id);
            showToast("Sesión compartida subida y comprimida en el banco.");
          }}
        />
      )}

      {/* Modal: Versions & Upload vNext */}
      {versionModalSession && (
        <VersionsModal
          session={versionModalSession}
          readOnly={isCoordinatorReadOnly}
          onClose={() => setVersionModalSession(null)}
          onUploaded={async () => {
            setVersionModalSession(null);
            if (selectedGroupId) await loadGroupDetail(selectedGroupId);
            showToast("Nueva versión inmutable registrada.");
          }}
        />
      )}

      {/* Modal: Add Shared Version to Weekly Plan */}
      {planModalSession && (
        <AddToWeekModal
          session={planModalSession}
          occurrences={mySchedules}
          onClose={() => setPlanModalSession(null)}
          onPlanned={() => {
            setPlanModalSession(null);
            showToast("Sesión vinculada exactamente a la versión actual en tu planificación semanal.");
          }}
        />
      )}
    </AppShell>
  );
}

function AddMemberInline({
  groupId,
  eligibleTeachers,
  onAdded,
}: {
  groupId: number;
  eligibleTeachers: User[];
  onAdded: () => void;
}) {
  const [userId, setUserId] = React.useState("");
  const handleAdd = async () => {
    if (!userId) return;
    await apiFetch(`/collaboration/groups/${groupId}/members`, {
      method: "POST",
      body: JSON.stringify({ user_id: Number(userId) }),
    });
    setUserId("");
    onAdded();
  };
  return (
    <div className="flex gap-2 pt-2">
      <Select
        aria-label="Seleccionar docente elegible"
        value={userId}
        onChange={(e) => setUserId(e.target.value)}
      >
        <option value="">Incorporar docente del grado…</option>
        {eligibleTeachers.map((t) => (
          <option key={t.id} value={t.id}>
            {t.name} ({t.specialty || t.email})
          </option>
        ))}
      </Select>
      <Button size="sm" variant="secondary" onClick={handleAdd} disabled={!userId}>
        Agregar
      </Button>
    </div>
  );
}

function NewGroupModal({
  open,
  onClose,
  years,
  grades,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  years: AcademicYear[];
  grades: Grade[];
  onCreated: () => void;
}) {
  const [name, setName] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [academicYearId, setAcademicYearId] = React.useState("");
  const [gradeId, setGradeId] = React.useState("");
  const [err, setErr] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (years.length && !academicYearId) {
      const active = years.find((y) => y.is_active) || years[0];
      setAcademicYearId(String(active.id));
    }
    if (grades.length && !gradeId) {
      setGradeId(String(grades[0].id));
    }
  }, [years, grades, academicYearId, gradeId]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    try {
      await apiFetch("/collaboration/groups", {
        method: "POST",
        body: JSON.stringify({
          name,
          description,
          academic_year_id: Number(academicYearId),
          grade_id: Number(gradeId),
        }),
      });
      setName("");
      setDescription("");
      onCreated();
    } catch (error) {
      setErr(error instanceof Error ? error.message : "No se pudo crear el grupo");
    }
  };

  return (
    <ModalDialog open={open} onClose={onClose} title="Crear grupo de colaboración">
      <form onSubmit={submit} className="space-y-4">
        {err && (
          <p role="alert" className="rounded-lg bg-[#FEF2F2] p-3 text-xs font-medium text-[#991B1B]">
            {err}
          </p>
        )}
        <Field id="grp-name" label="Nombre del grupo" required>
          <Input
            id="grp-name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ej. Docentes 5.º Primaria 2026"
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="grp-year" label="Año académico" required>
            <Select
              id="grp-year"
              value={academicYearId}
              onChange={(e) => setAcademicYearId(e.target.value)}
            >
              {years.map((y) => (
                <option key={y.id} value={y.id}>
                  {y.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field id="grp-grade" label="Grado" required>
            <Select
              id="grp-grade"
              value={gradeId}
              onChange={(e) => setGradeId(e.target.value)}
            >
              {grades.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <Field id="grp-desc" label="Acuerdo o descripción">
          <Textarea
            id="grp-desc"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </Field>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" variant="accent">
            Crear grupo
          </Button>
        </div>
      </form>
    </ModalDialog>
  );
}

function NewCycleModal({
  open,
  groupId,
  onClose,
  onCreated,
}: {
  open: boolean;
  groupId: number;
  onClose: () => void;
  onCreated: () => void;
}) {
  const [title, setTitle] = React.useState("");
  const [cycleType, setCycleType] = React.useState("unit");
  const [startDate, setStartDate] = React.useState("2026-12-01");
  const [endDate, setEndDate] = React.useState("2026-12-19");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch(`/collaboration/groups/${groupId}/cycles`, {
      method: "POST",
      body: JSON.stringify({
        title,
        cycle_type: cycleType,
        start_date: startDate,
        end_date: endDate,
      }),
    });
    setTitle("");
    onCreated();
  };

  return (
    <ModalDialog open={open} onClose={onClose} title="Nuevo ciclo de planificación">
      <form onSubmit={submit} className="space-y-4">
        <Field id="cyc-title" label="Nombre del ciclo" required>
          <Input
            id="cyc-title"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Ej. Unidad 4 — Diciembre"
          />
        </Field>
        <Field id="cyc-type" label="Duración / Tipo" required>
          <Select id="cyc-type" value={cycleType} onChange={(e) => setCycleType(e.target.value)}>
            <option value="weekly">Semanal</option>
            <option value="unit">Unidad</option>
            <option value="period">Periodo</option>
            <option value="custom">Fechas personalizadas</option>
          </Select>
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="cyc-start" label="Fecha inicio" required>
            <Input
              id="cyc-start"
              type="date"
              required
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </Field>
          <Field id="cyc-end" label="Fecha fin" required>
            <Input
              id="cyc-end"
              type="date"
              required
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </Field>
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" variant="accent">
            Crear ciclo
          </Button>
        </div>
      </form>
    </ModalDialog>
  );
}

function NewResponsibilityModal({
  open,
  cycleId,
  members,
  subjects,
  onClose,
  onCreated,
}: {
  open: boolean;
  cycleId: number;
  members: Array<{ user_id: number; user?: { name: string } }>;
  subjects: Subject[];
  onClose: () => void;
  onCreated: () => void;
}) {
  const [title, setTitle] = React.useState("");
  const [assignedTo, setAssignedTo] = React.useState(String(members[0]?.user_id || ""));
  const [subjectId, setSubjectId] = React.useState(String(subjects[0]?.id || ""));
  const [dueDate, setDueDate] = React.useState("2026-12-12");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch(`/collaboration/cycles/${cycleId}/responsibilities`, {
      method: "POST",
      body: JSON.stringify({
        title,
        assigned_to: Number(assignedTo),
        subject_id: Number(subjectId),
        due_date: dueDate,
      }),
    });
    onCreated();
  };

  return (
    <ModalDialog open={open} onClose={onClose} title="Proponer responsabilidad">
      <form onSubmit={submit} className="space-y-4">
        <Field id="resp-title" label="Entregable o sesión acordada" required>
          <Input
            id="resp-title"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Ej. Sesión de Fracciones Equivalentes"
          />
        </Field>
        <Field id="resp-user" label="Docente responsable" required>
          <Select
            id="resp-user"
            value={assignedTo}
            onChange={(e) => setAssignedTo(e.target.value)}
          >
            {members.map((m) => (
              <option key={m.user_id} value={m.user_id}>
                {m.user?.name}
              </option>
            ))}
          </Select>
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="resp-subj" label="Área / Asignatura" required>
            <Select
              id="resp-subj"
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
            >
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field id="resp-due" label="Fecha límite" required>
            <Input
              id="resp-due"
              type="date"
              required
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
            />
          </Field>
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" variant="accent">
            Enviar propuesta
          </Button>
        </div>
      </form>
    </ModalDialog>
  );
}

function UploadSharedSessionModal({
  open,
  group,
  subjects,
  onClose,
  onUploaded,
}: {
  open: boolean;
  group: CollaborationGroup;
  subjects: Subject[];
  onClose: () => void;
  onUploaded: () => void;
}) {
  const [title, setTitle] = React.useState("");
  const [subjectId, setSubjectId] = React.useState(String(subjects[0]?.id || ""));
  const [cycleId, setCycleId] = React.useState(String(group.cycles?.[0]?.id || ""));
  const [unitName, setUnitName] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [file, setFile] = React.useState<File | null>(null);
  const [err, setErr] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      setErr("Selecciona un archivo .doc, .docx o .pdf");
      return;
    }
    setBusy(true);
    setErr(null);
    try {
      const fd = new FormData();
      fd.append("group_id", String(group.id));
      fd.append("subject_id", subjectId);
      if (cycleId) fd.append("planning_cycle_id", cycleId);
      fd.append("title", title);
      if (unitName) fd.append("unit_name", unitName);
      if (description) fd.append("description", description);
      fd.append("file", file);

      await apiFetch("/shared-sessions", { method: "POST", body: fd });
      setTitle("");
      setFile(null);
      onUploaded();
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Error subiendo archivo");
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="Subir sesión compartida (v1)"
      description="Formatos admitidos: .doc, .docx, .pdf (máx. 20 MB). Se comprime automáticamente en servidor."
    >
      <form onSubmit={submit} className="space-y-4">
        {err && (
          <p role="alert" className="rounded-lg bg-[#FEF2F2] p-3 text-xs font-medium text-[#991B1B]">
            {err}
          </p>
        )}
        <Field id="ss-title" label="Título de la sesión" required>
          <Input
            id="ss-title"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Ej. Resolución de problemas multiplicativos"
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="ss-subj" label="Área" required>
            <Select id="ss-subj" value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field id="ss-cycle" label="Ciclo de planificación">
            <Select id="ss-cycle" value={cycleId} onChange={(e) => setCycleId(e.target.value)}>
              <option value="">Sin ciclo específico</option>
              {group.cycles?.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <Field id="ss-unit" label="Unidad o semana">
          <Input
            id="ss-unit"
            value={unitName}
            onChange={(e) => setUnitName(e.target.value)}
            placeholder="Ej. Unidad 4"
          />
        </Field>
        <Field id="ss-desc" label="Breve descripción">
          <Textarea
            id="ss-desc"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </Field>
        <Field id="ss-file" label="Archivo pedagógico (.doc, .docx, .pdf)" required>
          <input
            id="ss-file"
            type="file"
            accept=".doc,.docx,.pdf"
            required
            onChange={(e) => setFile(e.target.files?.[0] || null)}
            className="block w-full rounded-lg border border-[#CBD5E1] bg-white p-2.5 text-sm"
          />
        </Field>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" variant="accent" disabled={busy}>
            {busy ? "Subiendo y comprimiendo…" : "Publicar sesión v1"}
          </Button>
        </div>
      </form>
    </ModalDialog>
  );
}

function VersionsModal({
  session,
  readOnly,
  onClose,
  onUploaded,
}: {
  session: SharedSession;
  readOnly: boolean;
  onClose: () => void;
  onUploaded: () => void;
}) {
  const [file, setFile] = React.useState<File | null>(null);
  const [note, setNote] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  const uploadNext = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      if (note) fd.append("change_note", note);
      await apiFetch(`/shared-sessions/${session.id}/versions`, {
        method: "POST",
        body: fd,
      });
      onUploaded();
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalDialog
      open={true}
      onClose={onClose}
      title={`Historial de versiones: ${session.title}`}
      description="Las versiones anteriores son inmutables para proteger planificaciones históricas."
    >
      <div className="space-y-4">
        <ul className="space-y-2">
          {session.versions?.map((v) => (
            <li
              key={v.id}
              className="flex items-center justify-between gap-3 rounded-xl border border-[#E0E7FF] bg-[#F5F3FF]/60 p-3"
            >
              <div>
                <div className="flex items-center gap-2">
                  <Badge tone="indigo">v{v.version_number}</Badge>
                  <span className="text-sm font-semibold text-[#312E81]">
                    {v.original_filename}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-[#475569]">
                  {formatBytes(v.original_size_bytes)} · Subido por {v.uploader?.name || "Docente"}{" "}
                  · {formatDate(v.created_at)}
                </p>
                {v.change_note && (
                  <p className="mt-1 text-xs italic text-[#475569]">Nota: {v.change_note}</p>
                )}
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  downloadAuthenticatedFile(
                    `/shared-sessions/versions/${v.id}/download`,
                    v.original_filename
                  )
                }
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Descargar
              </Button>
            </li>
          ))}
        </ul>

        {!readOnly && (
          <form onSubmit={uploadNext} className="space-y-3 border-t border-[#EEF2FF] pt-4">
            <h2 className="text-sm font-bold text-[#312E81]">
              Subir nueva versión (v{session.current_version_number + 1})
            </h2>
            <Field id="ver-note" label="Nota de cambios">
              <Input
                id="ver-note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Ej. Ajustes de rúbrica y ejercicios extra"
              />
            </Field>
            <Field id="ver-file" label="Archivo (.doc, .docx, .pdf)" required>
              <input
                id="ver-file"
                type="file"
                accept=".doc,.docx,.pdf"
                required
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className="block w-full rounded-lg border border-[#CBD5E1] p-2 text-sm"
              />
            </Field>
            <div className="flex justify-end">
              <Button type="submit" variant="accent" disabled={busy || !file}>
                {busy ? "Registrando…" : `Publicar v${session.current_version_number + 1}`}
              </Button>
            </div>
          </form>
        )}
      </div>
    </ModalDialog>
  );
}

function AddToWeekModal({
  session,
  occurrences,
  onClose,
  onPlanned,
}: {
  session: SharedSession;
  occurrences: ScheduleOccurrence[];
  onClose: () => void;
  onPlanned: () => void;
}) {
  const [selectedKey, setSelectedKey] = React.useState("");
  const [notes, setNotes] = React.useState("");

  React.useEffect(() => {
    if (occurrences.length && !selectedKey) {
      const first = occurrences[0];
      setSelectedKey(`${first.class_schedule_id}|${first.class_date}`);
    }
  }, [occurrences, selectedKey]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedKey || !session.latest_version) return;
    const [schedId, classDate] = selectedKey.split("|");
    const occ = occurrences.find(
      (o) => String(o.class_schedule_id) === schedId && o.class_date === classDate
    );
    if (!occ) return;

    await apiFetch("/weekly-plans", {
      method: "POST",
      body: JSON.stringify({
        teacher_assignment_id: occ.teacher_assignment_id,
        class_schedule_id: occ.class_schedule_id,
        class_date: occ.class_date,
        start_time: occ.start_time,
        end_time: occ.end_time,
        source_origin: "shared",
        shared_session_version_id: session.latest_version.id,
        notes,
      }),
    });
    onPlanned();
  };

  return (
    <ModalDialog
      open={true}
      onClose={onClose}
      title="Agregar a mi semana (Opción A)"
      description={`Se vinculará exactamente a "${session.title}" v${session.current_version_number}.`}
    >
      <form onSubmit={submit} className="space-y-4">
        <Field id="plan-slot" label="Clase y horario programado" required>
          <Select
            id="plan-slot"
            value={selectedKey}
            onChange={(e) => setSelectedKey(e.target.value)}
            required
          >
            {occurrences.length === 0 && (
              <option value="">No tienes clases programadas esta semana</option>
            )}
            {occurrences.map((o) => (
              <option
                key={`${o.class_schedule_id}|${o.class_date}`}
                value={`${o.class_schedule_id}|${o.class_date}`}
              >
                {formatDate(o.class_date)} · {o.start_time.slice(0, 5)}–{o.end_time.slice(0, 5)} ·{" "}
                {o.subject?.name} ({o.grade?.name} {o.section?.name})
              </option>
            ))}
          </Select>
        </Field>
        <Field id="plan-notes" label="Notas de adaptación para tu clase">
          <Textarea
            id="plan-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Opcional: indicaciones específicas para esta sección"
          />
        </Field>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" variant="accent" disabled={!selectedKey}>
            Vincular a mi semana
          </Button>
        </div>
      </form>
    </ModalDialog>
  );
}
