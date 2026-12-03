"use client";

import * as React from "react";
import { CalendarClock, Plus, Trash2 } from "lucide-react";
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
} from "@/components/ui/primitives";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { DAY_NAMES_ES } from "@/lib/utils";
import type {
  AcademicYear,
  ClassSchedule,
  Grade,
  Section,
  Subject,
  TeacherAssignment,
  User,
} from "@/lib/types";

export default function AdminAcademicPage() {
  const { user } = useAuth();
  const isAdmin = user?.role?.slug === "admin";

  const [years, setYears] = React.useState<AcademicYear[]>([]);
  const [grades, setGrades] = React.useState<Grade[]>([]);
  const [sections, setSections] = React.useState<Section[]>([]);
  const [subjects, setSubjects] = React.useState<Subject[]>([]);
  const [assignments, setAssignments] = React.useState<TeacherAssignment[]>([]);
  const [schedules, setSchedules] = React.useState<ClassSchedule[]>([]);
  const [teachers, setTeachers] = React.useState<User[]>([]);

  const [openNewAssignment, setOpenNewAssignment] = React.useState(false);
  const [openNewSchedule, setOpenNewSchedule] = React.useState(false);
  const [rescheduleTarget, setRescheduleTarget] = React.useState<ClassSchedule | null>(null);
  const [feedback, setFeedback] = React.useState<string | null>(null);

  const loadAll = React.useCallback(async () => {
    const [catRes, assignRes, schedRes, usrRes] = await Promise.all([
      apiFetch<{
        years: AcademicYear[];
        grades: Grade[];
        sections: Section[];
        subjects: Subject[];
      }>("/academic/catalogs"),
      apiFetch<{ assignments: TeacherAssignment[] }>("/academic/assignments"),
      apiFetch<{ schedules: ClassSchedule[] }>("/schedules"),
      apiFetch<{ users: User[] }>("/users"),
    ]);
    setYears(catRes.years || []);
    setGrades(catRes.grades || []);
    setSections(catRes.sections || []);
    setSubjects(catRes.subjects || []);
    setAssignments(assignRes.assignments || []);
    setSchedules(schedRes.schedules || []);
    setTeachers(
      (usrRes.users || []).filter((u) => u.role?.slug === "teacher" && u.is_active)
    );
  }, []);

  React.useEffect(() => {
    loadAll();
  }, [loadAll]);

  const showToast = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 4000);
  };

  const deleteSchedule = async (id: number) => {
    if (!confirm("¿Eliminar este bloque horario?")) return;
    await apiFetch(`/schedules/${id}`, { method: "DELETE" });
    await loadAll();
    showToast("Bloque horario eliminado.");
  };

  return (
    <AppShell
      title="Estructura Académica y Horarios (M2)"
      subtitle="Años académicos, grados, secciones, asignaciones docentes y gestión centralizada de bloques horarios."
      actions={
        isAdmin ? (
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setOpenNewAssignment(true)}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Nueva asignación
            </Button>
            <Button variant="accent" onClick={() => setOpenNewSchedule(true)}>
              <CalendarClock className="h-4 w-4" aria-hidden="true" />
              Registrar bloque horario
            </Button>
          </div>
        ) : (
          <Badge tone="amber">Solo lectura</Badge>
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

      {/* Summary catalogs */}
      <div className="grid gap-4 sm:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-semibold text-[#475569]">Años académicos</p>
            <p className="mt-1 font-heading text-2xl font-bold">{years.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-semibold text-[#475569]">Grados / Secciones</p>
            <p className="mt-1 font-heading text-2xl font-bold">
              {grades.length} / {sections.length}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-semibold text-[#475569]">Asignaciones activas</p>
            <p className="mt-1 font-heading text-2xl font-bold">{assignments.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-semibold text-[#475569]">Bloques horarios</p>
            <p className="mt-1 font-heading text-2xl font-bold">{schedules.length}</p>
          </CardContent>
        </Card>
      </div>

      {/* Class Schedules Table */}
      <Card>
        <CardHeader>
          <CardTitle>Bloques horarios por asignación docente</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div tabIndex={0} role="region" aria-label="Bloques horarios" className="table-wrapper">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="bg-[#EEF2FF] text-xs font-bold uppercase text-[#312E81]">
                <tr>
                  <th className="px-4 py-3">Docente</th>
                  <th className="px-4 py-3">Grado / Sección</th>
                  <th className="px-4 py-3">Área</th>
                  <th className="px-4 py-3">Día y Horario</th>
                  <th className="px-4 py-3">Aula</th>
                  {isAdmin && <th className="px-4 py-3 text-right">Acciones</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2FF]">
                {schedules.map((sc) => (
                  <tr key={sc.id} className="hover:bg-[#F5F3FF]/60">
                    <td className="px-4 py-3 font-semibold">{sc.assignment?.teacher?.name}</td>
                    <td className="px-4 py-3">
                      {sc.assignment?.grade?.name} {sc.assignment?.section?.name}
                    </td>
                    <td className="px-4 py-3">{sc.assignment?.subject?.name}</td>
                    <td className="px-4 py-3">
                      {DAY_NAMES_ES[sc.day_of_week]} · {sc.start_time.slice(0, 5)} –{" "}
                      {sc.end_time.slice(0, 5)}
                    </td>
                    <td className="px-4 py-3">{sc.classroom || "—"}</td>
                    {isAdmin && (
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setRescheduleTarget(sc)}
                          >
                            Reprogramar fecha
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-[#DC2626]"
                            onClick={() => deleteSchedule(sc.id)}
                            aria-label="Eliminar bloque"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </Button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Teacher Assignments */}
      <Card>
        <CardHeader>
          <CardTitle>Asignaciones docentes activas</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {assignments.map((a) => (
            <div
              key={a.id}
              className="rounded-xl border border-[#E0E7FF] bg-[#F5F3FF]/60 p-3.5 text-sm"
            >
              <p className="font-semibold text-[#312E81]">{a.teacher?.name}</p>
              <p className="text-xs text-[#475569]">
                {a.subject?.name} · {a.grade?.name} {a.section?.name} ({a.academic_year?.name})
              </p>
            </div>
          ))}
        </CardContent>
      </Card>

      {openNewAssignment && (
        <NewAssignmentModal
          years={years}
          grades={grades}
          sections={sections}
          subjects={subjects}
          teachers={teachers}
          onClose={() => setOpenNewAssignment(false)}
          onCreated={async () => {
            setOpenNewAssignment(false);
            await loadAll();
            showToast("Asignación docente creada.");
          }}
        />
      )}

      {openNewSchedule && (
        <NewScheduleModal
          assignments={assignments}
          onClose={() => setOpenNewSchedule(false)}
          onCreated={async () => {
            setOpenNewSchedule(false);
            await loadAll();
            showToast("Bloque horario registrado.");
          }}
        />
      )}

      {rescheduleTarget && (
        <RescheduleModal
          schedule={rescheduleTarget}
          onClose={() => setRescheduleTarget(null)}
          onSaved={async () => {
            setRescheduleTarget(null);
            await loadAll();
            showToast("Excepción/reprogramación registrada.");
          }}
        />
      )}
    </AppShell>
  );
}

function NewAssignmentModal({
  years,
  grades,
  sections,
  subjects,
  teachers,
  onClose,
  onCreated,
}: {
  years: AcademicYear[];
  grades: Grade[];
  sections: Section[];
  subjects: Subject[];
  teachers: User[];
  onClose: () => void;
  onCreated: () => void;
}) {
  const [teacherId, setTeacherId] = React.useState(String(teachers[0]?.id || ""));
  const [yearId, setYearId] = React.useState(String(years[0]?.id || ""));
  const [gradeId, setGradeId] = React.useState(String(grades[0]?.id || ""));
  const [sectionId, setSectionId] = React.useState(String(sections[0]?.id || ""));
  const [subjectId, setSubjectId] = React.useState(String(subjects[0]?.id || ""));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch("/academic/assignments", {
      method: "POST",
      body: JSON.stringify({
        teacher_id: Number(teacherId),
        academic_year_id: Number(yearId),
        grade_id: Number(gradeId),
        section_id: Number(sectionId),
        subject_id: Number(subjectId),
      }),
    });
    onCreated();
  };

  return (
    <ModalDialog open={true} onClose={onClose} title="Nueva asignación docente">
      <form onSubmit={submit} className="space-y-4">
        <Field id="na-teacher" label="Profesor" required>
          <Select id="na-teacher" value={teacherId} onChange={(e) => setTeacherId(e.target.value)}>
            {teachers.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </Select>
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="na-year" label="Año" required>
            <Select id="na-year" value={yearId} onChange={(e) => setYearId(e.target.value)}>
              {years.map((y) => (
                <option key={y.id} value={y.id}>
                  {y.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field id="na-grade" label="Grado" required>
            <Select id="na-grade" value={gradeId} onChange={(e) => setGradeId(e.target.value)}>
              {grades.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="na-sec" label="Sección" required>
            <Select id="na-sec" value={sectionId} onChange={(e) => setSectionId(e.target.value)}>
              {sections.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field id="na-subj" label="Área" required>
            <Select id="na-subj" value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" variant="accent">
            Crear asignación
          </Button>
        </div>
      </form>
    </ModalDialog>
  );
}

function NewScheduleModal({
  assignments,
  onClose,
  onCreated,
}: {
  assignments: TeacherAssignment[];
  onClose: () => void;
  onCreated: () => void;
}) {
  const [assignmentId, setAssignmentId] = React.useState(String(assignments[0]?.id || ""));
  const [dayOfWeek, setDayOfWeek] = React.useState("1");
  const [startTime, setStartTime] = React.useState("08:00");
  const [endTime, setEndTime] = React.useState("09:30");
  const [classroom, setClassroom] = React.useState("Aula 501");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch("/schedules", {
      method: "POST",
      body: JSON.stringify({
        teacher_assignment_id: Number(assignmentId),
        day_of_week: Number(dayOfWeek),
        start_time: startTime,
        end_time: endTime,
        classroom,
      }),
    });
    onCreated();
  };

  return (
    <ModalDialog open={true} onClose={onClose} title="Registrar bloque horario">
      <form onSubmit={submit} className="space-y-4">
        <Field id="ns-asg" label="Asignación docente" required>
          <Select
            id="ns-asg"
            value={assignmentId}
            onChange={(e) => setAssignmentId(e.target.value)}
          >
            {assignments.map((a) => (
              <option key={a.id} value={a.id}>
                {a.teacher?.name} · {a.subject?.name} ({a.grade?.name} {a.section?.name})
              </option>
            ))}
          </Select>
        </Field>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field id="ns-day" label="Día" required>
            <Select id="ns-day" value={dayOfWeek} onChange={(e) => setDayOfWeek(e.target.value)}>
              {[1, 2, 3, 4, 5].map((d) => (
                <option key={d} value={d}>
                  {DAY_NAMES_ES[d]}
                </option>
              ))}
            </Select>
          </Field>
          <Field id="ns-start" label="Inicio" required>
            <Input
              id="ns-start"
              type="time"
              required
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
            />
          </Field>
          <Field id="ns-end" label="Fin" required>
            <Input
              id="ns-end"
              type="time"
              required
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
            />
          </Field>
        </div>
        <Field id="ns-room" label="Aula">
          <Input id="ns-room" value={classroom} onChange={(e) => setClassroom(e.target.value)} />
        </Field>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" variant="accent">
            Guardar bloque
          </Button>
        </div>
      </form>
    </ModalDialog>
  );
}

function RescheduleModal({
  schedule,
  onClose,
  onSaved,
}: {
  schedule: ClassSchedule;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [originalDate, setOriginalDate] = React.useState("2026-12-07");
  const [exceptionType, setExceptionType] = React.useState("rescheduled");
  const [newDate, setNewDate] = React.useState("2026-12-08");
  const [newStart, setNewStart] = React.useState("10:00");
  const [newEnd, setNewEnd] = React.useState("11:30");
  const [reason, setReason] = React.useState("Reprogramación por actividad institucional");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch(`/schedules/${schedule.id}/exceptions`, {
      method: "POST",
      body: JSON.stringify({
        original_date: originalDate,
        exception_type: exceptionType,
        new_date: exceptionType === "rescheduled" ? newDate : null,
        new_start_time: exceptionType === "rescheduled" ? newStart : null,
        new_end_time: exceptionType === "rescheduled" ? newEnd : null,
        reason,
      }),
    });
    onSaved();
  };

  return (
    <ModalDialog
      open={true}
      onClose={onClose}
      title="Reprogramar o cancelar clase"
      description={`${schedule.assignment?.teacher?.name} · ${schedule.assignment?.subject?.name}`}
    >
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="ex-orig" label="Fecha original" required>
            <Input
              id="ex-orig"
              type="date"
              required
              value={originalDate}
              onChange={(e) => setOriginalDate(e.target.value)}
            />
          </Field>
          <Field id="ex-type" label="Acción" required>
            <Select
              id="ex-type"
              value={exceptionType}
              onChange={(e) => setExceptionType(e.target.value)}
            >
              <option value="rescheduled">Reprogramar</option>
              <option value="cancelled">Cancelar por permiso/feriado</option>
            </Select>
          </Field>
        </div>
        {exceptionType === "rescheduled" && (
          <div className="grid gap-4 sm:grid-cols-3">
            <Field id="ex-ndate" label="Nueva fecha" required>
              <Input
                id="ex-ndate"
                type="date"
                required
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
              />
            </Field>
            <Field id="ex-ns" label="Hora inicio" required>
              <Input
                id="ex-ns"
                type="time"
                required
                value={newStart}
                onChange={(e) => setNewStart(e.target.value)}
              />
            </Field>
            <Field id="ex-ne" label="Hora fin" required>
              <Input
                id="ex-ne"
                type="time"
                required
                value={newEnd}
                onChange={(e) => setNewEnd(e.target.value)}
              />
            </Field>
          </div>
        )}
        <Field id="ex-reason" label="Motivo" required>
          <Input id="ex-reason" required value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" variant="accent">
            Registrar ajuste
          </Button>
        </div>
      </form>
    </ModalDialog>
  );
}
