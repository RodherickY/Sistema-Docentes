"use client";

import * as React from "react";
import { Download, FileUp, History, Lock, ShieldCheck, Users } from "lucide-react";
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
  CollaborationGroup,
  DocumentCategory,
  TransversalDocument,
} from "@/lib/types";

export default function DocumentsPage() {
  const { user } = useAuth();
  const roleSlug = user?.role?.slug || "teacher";

  const [docs, setDocs] = React.useState<TransversalDocument[]>([]);
  const [categories, setCategories] = React.useState<DocumentCategory[]>([]);
  const [groups, setGroups] = React.useState<CollaborationGroup[]>([]);
  const [scopeFilter, setScopeFilter] = React.useState<string>("all");
  const [openUpload, setOpenUpload] = React.useState(false);
  const [versionDoc, setVersionDoc] = React.useState<TransversalDocument | null>(null);

  const loadDocs = React.useCallback(async () => {
    const [docRes, grpRes] = await Promise.all([
      apiFetch<{ documents: TransversalDocument[]; categories: DocumentCategory[] }>("/documents"),
      apiFetch<{ groups: CollaborationGroup[] }>("/collaboration/groups"),
    ]);
    setDocs(docRes.documents || []);
    setCategories(docRes.categories || []);
    setGroups(grpRes.groups || []);
  }, []);

  React.useEffect(() => {
    loadDocs();
  }, [loadDocs]);

  const filtered = docs.filter((d) =>
    scopeFilter === "all" ? true : d.scope === scopeFilter
  );

  return (
    <AppShell
      title="Documentación Transversal (M8)"
      subtitle="Repositorio organizado por categorías para documentos institucionales, de grupo e individuales privados."
      actions={
        <Button variant="accent" onClick={() => setOpenUpload(true)}>
          <FileUp className="h-4 w-4" aria-hidden="true" />
          Subir documento
        </Button>
      }
    >
      <div className="flex flex-wrap gap-2">
        {[
          { key: "all", label: "Todos" },
          { key: "institutional", label: "Institucionales" },
          { key: "group", label: "De grupo" },
          { key: "personal", label: "Personales (Solo míos)" },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setScopeFilter(t.key)}
            className={`rounded-lg px-4 py-2 text-sm font-semibold ${
              scopeFilter === t.key
                ? "bg-[#6366F1] text-white"
                : "border border-[#E0E7FF] bg-white text-[#312E81] hover:bg-[#EBEFF9]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {filtered.map((doc) => {
          const latest = doc.versions?.[0];
          return (
            <Card key={doc.id}>
              <CardHeader className="flex-row items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <CardTitle className="text-lg">{doc.title}</CardTitle>
                    <Badge
                      tone={
                        doc.scope === "institutional"
                          ? "indigo"
                          : doc.scope === "group"
                          ? "amber"
                          : "emerald"
                      }
                    >
                      {doc.scope === "institutional" ? (
                        <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                      ) : doc.scope === "group" ? (
                        <Users className="h-3 w-3" aria-hidden="true" />
                      ) : (
                        <Lock className="h-3 w-3" aria-hidden="true" />
                      )}
                      {doc.scope === "institutional"
                        ? "Institucional"
                        : doc.scope === "group"
                        ? `Grupo: ${doc.group?.name || ""}`
                        : "Personal"}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-[#475569]">
                    Categoría: {doc.category?.name} · Versión actual: v{doc.current_version_number}
                  </p>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {doc.description && (
                  <p className="text-sm text-[#475569]">{doc.description}</p>
                )}
                {latest && (
                  <p className="text-xs text-[#64748B]">
                    Archivo: <strong>{latest.original_filename}</strong> (
                    {formatBytes(latest.original_size_bytes)}) · {formatDate(latest.created_at)}
                  </p>
                )}
                <div className="flex flex-wrap gap-2 border-t border-[#EEF2FF] pt-3">
                  {latest && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        downloadAuthenticatedFile(
                          `/documents/versions/${latest.id}/download`,
                          latest.original_filename
                        )
                      }
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      Descargar v{latest.version_number}
                    </Button>
                  )}
                  {doc.scope !== "personal" && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => setVersionDoc(doc)}
                    >
                      <History className="h-3.5 w-3.5" aria-hidden="true" />
                      Historial ({doc.versions?.length ?? 1})
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {openUpload && (
        <UploadDocumentModal
          roleSlug={roleSlug}
          categories={categories}
          groups={groups}
          onClose={() => setOpenUpload(false)}
          onUploaded={async () => {
            setOpenUpload(false);
            await loadDocs();
          }}
        />
      )}

      {versionDoc && (
        <DocumentVersionsModal
          doc={versionDoc}
          canUploadNew={
            versionDoc.scope === "institutional"
              ? roleSlug === "admin" || roleSlug === "coordinator"
              : roleSlug !== "coordinator"
          }
          onClose={() => setVersionDoc(null)}
          onUploaded={async () => {
            setVersionDoc(null);
            await loadDocs();
          }}
        />
      )}
    </AppShell>
  );
}

function UploadDocumentModal({
  roleSlug,
  categories,
  groups,
  onClose,
  onUploaded,
}: {
  roleSlug: string;
  categories: DocumentCategory[];
  groups: CollaborationGroup[];
  onClose: () => void;
  onUploaded: () => void;
}) {
  const [title, setTitle] = React.useState("");
  const [categoryId, setCategoryId] = React.useState(String(categories[0]?.id || ""));
  const [scope, setScope] = React.useState(
    roleSlug === "admin" || roleSlug === "coordinator" ? "institutional" : "personal"
  );
  const [groupId, setGroupId] = React.useState(String(groups[0]?.id || ""));
  const [description, setDescription] = React.useState("");
  const [file, setFile] = React.useState<File | null>(null);
  const [err, setErr] = React.useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    setErr(null);
    try {
      const fd = new FormData();
      fd.append("title", title);
      fd.append("category_id", categoryId);
      fd.append("scope", scope);
      if (scope === "group" && groupId) fd.append("group_id", groupId);
      if (description) fd.append("description", description);
      fd.append("file", file);
      await apiFetch("/documents", { method: "POST", body: fd });
      onUploaded();
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Error subiendo documento");
    }
  };

  return (
    <ModalDialog open={true} onClose={onClose} title="Subir documento al repositorio">
      <form onSubmit={submit} className="space-y-4">
        {err && (
          <p role="alert" className="rounded-lg bg-[#FEF2F2] p-3 text-xs font-medium text-[#991B1B]">
            {err}
          </p>
        )}
        <Field id="doc-title" label="Título" required>
          <Input id="doc-title" required value={title} onChange={(e) => setTitle(e.target.value)} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="doc-cat" label="Categoría" required>
            <Select id="doc-cat" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field id="doc-scope" label="Ámbito" required>
            <Select id="doc-scope" value={scope} onChange={(e) => setScope(e.target.value)}>
              <option value="personal">Personal (Solo yo)</option>
              {roleSlug !== "coordinator" && <option value="group">Grupo de colaboración</option>}
              {(roleSlug === "admin" || roleSlug === "coordinator") && (
                <option value="institutional">Institucional</option>
              )}
            </Select>
          </Field>
        </div>
        {scope === "group" && (
          <Field id="doc-grp" label="Grupo destino" required>
            <Select id="doc-grp" value={groupId} onChange={(e) => setGroupId(e.target.value)}>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </Select>
          </Field>
        )}
        <Field id="doc-desc" label="Descripción">
          <Textarea id="doc-desc" value={description} onChange={(e) => setDescription(e.target.value)} />
        </Field>
        <Field id="doc-file" label="Archivo (.doc, .docx, .pdf, máx 20 MB)" required>
          <input
            id="doc-file"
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
          <Button type="submit" variant="accent">
            Subir documento
          </Button>
        </div>
      </form>
    </ModalDialog>
  );
}

function DocumentVersionsModal({
  doc,
  canUploadNew,
  onClose,
  onUploaded,
}: {
  doc: TransversalDocument;
  canUploadNew: boolean;
  onClose: () => void;
  onUploaded: () => void;
}) {
  const [file, setFile] = React.useState<File | null>(null);
  const [note, setNote] = React.useState("");

  const upload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    if (note) fd.append("change_note", note);
    await apiFetch(`/documents/${doc.id}/versions`, { method: "POST", body: fd });
    onUploaded();
  };

  return (
    <ModalDialog open={true} onClose={onClose} title={`Versiones: ${doc.title}`}>
      <div className="space-y-4">
        <ul className="space-y-2">
          {doc.versions?.map((v) => (
            <li
              key={v.id}
              className="flex items-center justify-between rounded-xl border border-[#E0E7FF] bg-[#F5F3FF]/60 p-3 text-sm"
            >
              <div>
                <Badge tone="indigo">v{v.version_number}</Badge>{" "}
                <span className="font-semibold">{v.original_filename}</span>
                <p className="text-xs text-[#475569]">
                  {formatBytes(v.original_size_bytes)} · {formatDate(v.created_at)}
                </p>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  downloadAuthenticatedFile(
                    `/documents/versions/${v.id}/download`,
                    v.original_filename
                  )
                }
              >
                Descargar
              </Button>
            </li>
          ))}
        </ul>

        {canUploadNew && (
          <form onSubmit={upload} className="space-y-3 border-t border-[#EEF2FF] pt-4">
            <Field id="dv-note" label="Nota de actualización">
              <Input id="dv-note" value={note} onChange={(e) => setNote(e.target.value)} />
            </Field>
            <Field id="dv-file" label="Nueva versión (.doc, .docx, .pdf)" required>
              <input
                id="dv-file"
                type="file"
                accept=".doc,.docx,.pdf"
                required
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className="block w-full rounded-lg border border-[#CBD5E1] p-2 text-sm"
              />
            </Field>
            <div className="flex justify-end">
              <Button type="submit" variant="accent" disabled={!file}>
                Publicar v{doc.current_version_number + 1}
              </Button>
            </div>
          </form>
        )}
      </div>
    </ModalDialog>
  );
}
