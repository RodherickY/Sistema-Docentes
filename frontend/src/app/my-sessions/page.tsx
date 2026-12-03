"use client";

import * as React from "react";
import {
  BookmarkCheck,
  CalendarPlus,
  Download,
  FileUp,
  Lock,
  RefreshCw,
  ShieldAlert,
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
import { formatBytes, formatDate, getMondayOfWeek } from "@/lib/utils";
import type {
  Grade,
  PersonalSession,
  ScheduleOccurrence,
  Subject,
} from "@/lib/types";

export default function MySessionsPage() {
  const [sessions, setSessions] = React.useState<PersonalSession[]>([]);
  const [subjects, setSubjects] = React.useState<Subject[]>([]);
  const [grades, setGrades] = React.useState<Grade[]>([]);
  const [filterType, setFilterType] = React.useState<"all" | "uploaded" | "shared_ref">("all");
  const [openUpload, setOpenUpload] = React.useState(false);
  const [replaceTarget, setReplaceTarget] = React.useState<PersonalSession | null>(null);
  const [planTarget, setPlanTarget] = React.useState<PersonalSession | null>(null);
  const [occurrences, setOccurrences] = React.useState<ScheduleOccurrence[]>([]);
  const [feedback, setFeedback] = React.useState<string | null>(null);

  const loadData = React.useCallback(async () => {
    const [sessRes, catRes] = await Promise.all([
      apiFetch<{ sessions: PersonalSession[] }>("/personal-sessions"),
      apiFetch<{ grades: Grade[]; subjects: Subject[] }>("/academic/catalogs"),
    ]);
    setSessions(sessRes.sessions);
    setGrades(catRes.grades);
    setSubjects(catRes.subjects);
  }, []);

  React.useEffect(() => {
    loadData();
  }, [loadData]);

  const showToast = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 4000);
  };

  const filtered = sessions.filter((s) =>
    filterType === "all" ? true : s.source_type === filterType
  );

  const handleDelete = async (id: number) => {
    if (!confirm("¿Eliminar esta sesión de tu espacio personal?")) return;
    await apiFetch(`/personal-sessions/${id}`, { method: "DELETE" });
    await loadData();
    showToast("Sesión personal eliminada.");
  };

  const openAddToWeek = async (ps: PersonalSession) => {
    setPlanTarget(ps);
    const monday = getMondayOfWeek();
    const res = await apiFetch<{ occurrences: ScheduleOccurrence[] }>(
      `/schedules?week_start=${monday}`
    );
    setOccurrences(res.occurrences || []);
  };

  return (
    <AppShell
      title="Mis Sesiones (Espacio Privado)"
      subtitle="Tus documentos personales y referencias guardadas del banco compartido sin duplicar archivos."
      actions={
        <Button variant="accent" onClick={() => setOpenUpload(true)}>
          <FileUp className="h-4 w-4" aria-hidden="true" />
          Subir sesión personal
        </Button>
      }
    >
      {/* RSEC-06 Privacy Assurance Banner */}
      <div className="flex items-start gap-3 rounded-2xl border border-[#A7F3D0] bg-[#ECFDF5] px-5 py-4 text-sm text-[#065F46]">
        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
        <div>
          <p className="font-bold">Privacidad absoluta garantizada (RSEC-06)</p>
          <p className="text-xs leading-relaxed">
            Nadie más puede ver ni descargar los documentos de este espacio personal (ni otros
            docentes, ni el Coordinador académico, ni el Administrador). Los archivos subidos se
            comprimen y almacenan fuera de rutas públicas.
          </p>
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-xl border border-[#C7D2FE] bg-[#EEF2FF] px-4 py-3 text-sm font-medium text-[#3730A3]"
        >
          {feedback}
        </div>
      )}

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { key: "all", label: `Todas (${sessions.length})` },
          {
            key: "uploaded",
            label: `Documentos propios (${sessions.filter((s) => s.source_type === "uploaded").length})`,
          },
          {
            key: "shared_ref",
            label: `Referencias compartidas (${sessions.filter((s) => s.source_type === "shared_ref").length})`,
          },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFilterType(tab.key as "all" | "uploaded" | "shared_ref")}
            className={`rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
              filterType === tab.key
                ? "bg-[#6366F1] text-white"
                : "border border-[#E0E7FF] bg-white text-[#312E81] hover:bg-[#EBEFF9]"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {filtered.map((ps) => {
          const isRef = ps.source_type === "shared_ref";
          const downloadPath = isRef
            ? `/shared-sessions/versions/${ps.shared_session_version_id}/download`
            : `/personal-sessions/${ps.id}/download`;
          const filename = isRef
            ? ps.shared_version?.original_filename || `${ps.title}.docx`
            : ps.original_filename || `${ps.title}.docx`;

          return (
            <Card key={ps.id}>
              <CardHeader className="flex-row items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <CardTitle className="text-lg">{ps.title}</CardTitle>
                    {isRef ? (
                      <Badge tone="indigo">
                        <BookmarkCheck className="h-3.5 w-3.5" aria-hidden="true" />
                        Ref. Compartida v{ps.shared_version?.version_number ?? "?"}
                      </Badge>
                    ) : (
                      <Badge tone="emerald">
                        <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                        Documento privado
                      </Badge>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-[#475569]">
                    {ps.subject?.name || "Área general"} · {ps.grade?.name || "Grado libre"} ·{" "}
                    {ps.unit_name || "Sin unidad"}
                  </p>
                </div>
              </CardHeader>

              <CardContent className="space-y-3">
                {ps.personal_notes && (
                  <p className="rounded-lg bg-[#F5F3FF] p-3 text-xs text-[#475569]">
                    {ps.personal_notes}
                  </p>
                )}

                <div className="text-xs text-[#64748B]">
                  <p>
                    Archivo: <strong>{filename}</strong> (
                    {formatBytes(
                      isRef
                        ? ps.shared_version?.original_size_bytes
                        : ps.original_size_bytes
                    )}
                    )
                  </p>
                  <p className="mt-0.5">
                    Usos en planificación: <strong>{ps.usage_count}</strong> · Último uso:{" "}
                    {formatDate(ps.last_used_at)}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2 border-t border-[#EEF2FF] pt-3">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => downloadAuthenticatedFile(downloadPath, filename)}
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    Descargar
                  </Button>

                  {!isRef && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => setReplaceTarget(ps)}
                    >
                      <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                      Reemplazar archivo
                    </Button>
                  )}

                  <Button
                    size="sm"
                    variant="accent"
                    onClick={() => openAddToWeek(ps)}
                  >
                    <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
                    Agregar a mi semana
                  </Button>

                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => handleDelete(ps.id)}
                    aria-label={`Eliminar ${ps.title}`}
                    className="text-[#DC2626] hover:bg-[#FEF2F2]"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          );
        })}

        {filtered.length === 0 && (
          <Card className="md:col-span-2">
            <CardContent className="text-sm text-[#475569]">
              No hay sesiones registradas en esta vista. Sube tu primera sesión o guarda una
              referencia desde Colaboración.
            </CardContent>
          </Card>
        )}
      </div>

      {/* Upload personal file modal */}
      <UploadPersonalModal
        open={openUpload}
        subjects={subjects}
        grades={grades}
        onClose={() => setOpenUpload(false)}
        onUploaded={async () => {
          setOpenUpload(false);
          await loadData();
          showToast("Sesión personal guardada de forma privada.");
        }}
      />

      {/* Simple replacement modal */}
      {replaceTarget && (
        <ReplaceFileModal
          session={replaceTarget}
          onClose={() => setReplaceTarget(null)}
          onReplaced={async () => {
            setReplaceTarget(null);
            await loadData();
            showToast("Archivo reemplazado correctamente (sin historial en MVP).");
          }}
        />
      )}

      {/* Add to weekly planning modal */}
      {planTarget && (
        <PlanPersonalModal
          session={planTarget}
          occurrences={occurrences}
          onClose={() => setPlanTarget(null)}
          onPlanned={async () => {
            setPlanTarget(null);
            await loadData();
            showToast("Sesión vinculada a tu planificación semanal.");
          }}
        />
      )}
    </AppShell>
  );
}

function UploadPersonalModal({
  open,
  subjects,
  grades,
  onClose,
  onUploaded,
}: {
  open: boolean;
  subjects: Subject[];
  grades: Grade[];
  onClose: () => void;
  onUploaded: () => void;
}) {
  const [title, setTitle] = React.useState("");
  const [subjectId, setSubjectId] = React.useState("");
  const [gradeId, setGradeId] = React.useState("");
  const [unitName, setUnitName] = React.useState("");
  const [notes, setNotes] = React.useState("");
  const [file, setFile] = React.useState<File | null>(null);
  const [err, setErr] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    setBusy(true);
    setErr(null);
    try {
      const fd = new FormData();
      fd.append("source_type", "uploaded");
      fd.append("title", title);
      if (subjectId) fd.append("subject_id", subjectId);
      if (gradeId) fd.append("grade_id", gradeId);
      if (unitName) fd.append("unit_name", unitName);
      if (notes) fd.append("personal_notes", notes);
      fd.append("file", file);
      await apiFetch("/personal-sessions", { method: "POST", body: fd });
      setTitle("");
      setFile(null);
      onUploaded();
    } catch (error) {
      setErr(error instanceof Error ? error.message : "No se pudo subir");
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="Subir sesión privada"
      description="Solo tú tendrás acceso a este archivo (.doc, .docx, .pdf, máx. 20 MB)."
    >
      <form onSubmit={submit} className="space-y-4">
        {err && (
          <p role="alert" className="rounded-lg bg-[#FEF2F2] p-3 text-xs font-medium text-[#991B1B]">
            {err}
          </p>
        )}
        <Field id="ps-title" label="Título" required>
          <Input id="ps-title" required value={title} onChange={(e) => setTitle(e.target.value)} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="ps-subj" label="Área">
            <Select id="ps-subj" value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
              <option value="">Seleccionar…</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field id="ps-grade" label="Grado">
            <Select id="ps-grade" value={gradeId} onChange={(e) => setGradeId(e.target.value)}>
              <option value="">Seleccionar…</option>
              {grades.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <Field id="ps-unit" label="Unidad">
          <Input id="ps-unit" value={unitName} onChange={(e) => setUnitName(e.target.value)} />
        </Field>
        <Field id="ps-notes" label="Notas personales">
          <Textarea id="ps-notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
        </Field>
        <Field id="ps-file" label="Documento (.doc, .docx, .pdf)" required>
          <input
            id="ps-file"
            type="file"
            accept=".doc,.docx,.pdf"
            required
            onChange={(e) => setFile(e.target.files?.[0] || null)}
            className="block w-full rounded-lg border border-[#CBD5E1] p-2 text-sm"
          />
        </Field>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" variant="accent" disabled={busy}>
            {busy ? "Subiendo…" : "Guardar en Mis Sesiones"}
          </Button>
        </div>
      </form>
    </ModalDialog>
  );
}

function ReplaceFileModal({
  session,
  onClose,
  onReplaced,
}: {
  session: PersonalSession;
  onClose: () => void;
  onReplaced: () => void;
}) {
  const [file, setFile] = React.useState<File | null>(null);
  const [busy, setBusy] = React.useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      await apiFetch(`/personal-sessions/${session.id}/replace-file`, {
        method: "POST",
        body: fd,
      });
      onReplaced();
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalDialog
      open={true}
      onClose={onClose}
      title={`Reemplazar archivo: ${session.title}`}
      description="El reemplazo en Mis Sesiones sustituye directamente el archivo privado anterior."
    >
      <form onSubmit={submit} className="space-y-4">
        <Field id="rep-file" label="Nuevo archivo (.doc, .docx, .pdf)" required>
          <input
            id="rep-file"
            type="file"
            accept=".doc,.docx,.pdf"
            required
            onChange={(e) => setFile(e.target.files?.[0] || null)}
            className="block w-full rounded-lg border border-[#CBD5E1] p-2 text-sm"
          />
        </Field>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" variant="accent" disabled={busy || !file}>
            {busy ? "Reemplazando…" : "Reemplazar"}
          </Button>
        </div>
      </form>
    </ModalDialog>
  );
}

function PlanPersonalModal({
  session,
  occurrences,
  onClose,
  onPlanned,
}: {
  session: PersonalSession;
  occurrences: ScheduleOccurrence[];
  onClose: () => void;
  onPlanned: () => void;
}) {
  const [selectedKey, setSelectedKey] = React.useState("");

  React.useEffect(() => {
    if (occurrences.length && !selectedKey) {
      const f = occurrences[0];
      setSelectedKey(`${f.class_schedule_id}|${f.class_date}`);
    }
  }, [occurrences, selectedKey]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const [schedId, classDate] = selectedKey.split("|");
    const occ = occurrences.find(
      (o) => String(o.class_schedule_id) === schedId && o.class_date === classDate
    );
    if (!occ) return;

    const isRef = session.source_type === "shared_ref";
    await apiFetch("/weekly-plans", {
      method: "POST",
      body: JSON.stringify({
        teacher_assignment_id: occ.teacher_assignment_id,
        class_schedule_id: occ.class_schedule_id,
        class_date: occ.class_date,
        start_time: occ.start_time,
        end_time: occ.end_time,
        source_origin: isRef ? "shared" : "personal",
        shared_session_version_id: isRef ? session.shared_session_version_id : undefined,
        personal_session_id: session.id,
      }),
    });
    onPlanned();
  };

  return (
    <ModalDialog open={true} onClose={onClose} title="Vincular a Mi Semana">
      <form onSubmit={submit} className="space-y-4">
        <Field id="pp-slot" label="Clase programada" required>
          <Select id="pp-slot" value={selectedKey} onChange={(e) => setSelectedKey(e.target.value)}>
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
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" variant="accent" disabled={!selectedKey}>
            Confirmar vinculación
          </Button>
        </div>
      </form>
    </ModalDialog>
  );
}
