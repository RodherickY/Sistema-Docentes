"use client";

import * as React from "react";
import { Lock, Plus, Save, Shield, UserPlus } from "lucide-react";
import { AppShell } from "@/components/app-shell";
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
import type { ModuleItem, Role, User } from "@/lib/types";

export default function AdminRbacPage() {
  const [roles, setRoles] = React.useState<Role[]>([]);
  const [modules, setModules] = React.useState<ModuleItem[]>([]);
  const [users, setUsers] = React.useState<User[]>([]);
  const [selectedRoleId, setSelectedRoleId] = React.useState<number | null>(null);
  const [checkedPermIds, setCheckedPermIds] = React.useState<Set<number>>(new Set());
  const [openNewUser, setOpenNewUser] = React.useState(false);
  const [openNewRole, setOpenNewRole] = React.useState(false);
  const [feedback, setFeedback] = React.useState<string | null>(null);

  const loadData = React.useCallback(async () => {
    const [mtx, usr] = await Promise.all([
      apiFetch<{ roles: Role[]; modules: ModuleItem[] }>("/rbac/matrix"),
      apiFetch<{ users: User[] }>("/users"),
    ]);
    setRoles(mtx.roles || []);
    setModules(mtx.modules || []);
    setUsers(usr.users || []);

    const targetId = selectedRoleId || mtx.roles[0]?.id || null;
    if (targetId) {
      setSelectedRoleId(targetId);
      const roleObj = mtx.roles.find((r) => r.id === targetId);
      setCheckedPermIds(new Set((roleObj?.permissions || []).map((p) => p.id)));
    }
  }, [selectedRoleId]);

  React.useEffect(() => {
    loadData();
  }, [loadData]);

  const selectRole = (role: Role) => {
    setSelectedRoleId(role.id);
    setCheckedPermIds(new Set((role.permissions || []).map((p) => p.id)));
  };

  const togglePerm = (permId: number) => {
    setCheckedPermIds((prev) => {
      const next = new Set(prev);
      if (next.has(permId)) next.delete(permId);
      else next.add(permId);
      return next;
    });
  };

  const saveMatrix = async () => {
    if (!selectedRoleId) return;
    await apiFetch(`/rbac/roles/${selectedRoleId}/permissions`, {
      method: "PUT",
      body: JSON.stringify({ permission_ids: Array.from(checkedPermIds) }),
    });
    await loadData();
    setFeedback("Matriz de permisos actualizada en PostgreSQL y registrada en auditoría.");
    setTimeout(() => setFeedback(null), 4000);
  };

  const selectedRole = roles.find((r) => r.id === selectedRoleId);

  return (
    <AppShell
      title="Usuarios, Roles y Matriz RBAC (M1 · CU-02B)"
      subtitle="Administración de cuentas individuales y configuración granular de permisos por módulo y acción."
      actions={
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setOpenNewRole(true)}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Nuevo rol
          </Button>
          <Button variant="accent" onClick={() => setOpenNewUser(true)}>
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            Nuevo usuario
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

      {/* Role Matrix */}
      <Card>
        <CardHeader className="flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5 text-[#6366F1]" aria-hidden="true" />
              Matriz configurable de Roles y Permisos
            </CardTitle>
            <p className="text-xs text-[#475569]">
              Los roles base (Administrador, Coordinador académico, Profesor) están protegidos
              contra eliminación.
            </p>
          </div>
          <Button variant="accent" onClick={saveMatrix} disabled={!selectedRoleId}>
            <Save className="h-4 w-4" aria-hidden="true" />
            Guardar matriz del rol
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {roles.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => selectRole(r)}
                className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-sm font-semibold ${
                  selectedRoleId === r.id
                    ? "border-[#6366F1] bg-[#6366F1] text-white"
                    : "border-[#E0E7FF] bg-[#F5F3FF] text-[#312E81] hover:bg-[#EBEFF9]"
                }`}
              >
                {r.is_system && <Lock className="h-3.5 w-3.5" aria-hidden="true" />}
                {r.name}
              </button>
            ))}
          </div>

          {selectedRole && (
            <div tabIndex={0} role="region" aria-label="Matriz de permisos" className="table-wrapper">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="bg-[#EEF2FF] text-xs font-bold uppercase text-[#312E81]">
                  <tr>
                    <th className="px-4 py-3">Módulo del sistema</th>
                    <th className="px-4 py-3">Acciones permitidas para «{selectedRole.name}»</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF2FF]">
                  {modules.map((m) => (
                    <tr key={m.id}>
                      <td className="px-4 py-3 font-semibold text-[#312E81]">{m.name}</td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-3">
                          {m.permissions.map((perm) => {
                            const checked = checkedPermIds.has(perm.id);
                            return (
                              <label
                                key={perm.id}
                                className="inline-flex items-center gap-2 rounded-lg border border-[#E0E7FF] bg-white px-3 py-1.5 text-xs font-medium text-[#312E81] hover:bg-[#F5F3FF]"
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => togglePerm(perm.id)}
                                  className="h-4 w-4 accent-[#059669]"
                                />
                                <span>{perm.action}</span>
                              </label>
                            );
                          })}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Users list */}
      <Card>
        <CardHeader>
          <CardTitle>Cuentas de usuario ({users.length})</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div tabIndex={0} role="region" aria-label="Listado de usuarios" className="table-wrapper">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="bg-[#EEF2FF] text-xs font-bold uppercase text-[#312E81]">
                <tr>
                  <th className="px-4 py-3">Nombre</th>
                  <th className="px-4 py-3">Correo</th>
                  <th className="px-4 py-3">Rol</th>
                  <th className="px-4 py-3">Especialidad</th>
                  <th className="px-4 py-3">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2FF]">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="px-4 py-3 font-semibold">{u.name}</td>
                    <td className="px-4 py-3 text-[#475569]">{u.email}</td>
                    <td className="px-4 py-3">
                      <Badge tone="indigo">{u.role?.name}</Badge>
                    </td>
                    <td className="px-4 py-3 text-[#475569]">{u.specialty || "—"}</td>
                    <td className="px-4 py-3">
                      <Badge tone={u.is_active ? "emerald" : "rose"}>
                        {u.is_active ? "Activo" : "Inactivo"}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {openNewUser && (
        <NewUserModal
          roles={roles}
          onClose={() => setOpenNewUser(false)}
          onCreated={async () => {
            setOpenNewUser(false);
            await loadData();
            setFeedback("Usuario creado correctamente.");
          }}
        />
      )}

      {openNewRole && (
        <NewRoleModal
          onClose={() => setOpenNewRole(false)}
          onCreated={async () => {
            setOpenNewRole(false);
            await loadData();
            setFeedback("Rol personalizado creado.");
          }}
        />
      )}
    </AppShell>
  );
}

function NewUserModal({
  roles,
  onClose,
  onCreated,
}: {
  roles: Role[];
  onClose: () => void;
  onCreated: () => void;
}) {
  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("Siged2026!");
  const [roleId, setRoleId] = React.useState(String(roles[0]?.id || ""));
  const [specialty, setSpecialty] = React.useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch("/users", {
      method: "POST",
      body: JSON.stringify({
        name,
        email,
        password,
        role_id: Number(roleId),
        specialty,
      }),
    });
    onCreated();
  };

  return (
    <ModalDialog open={true} onClose={onClose} title="Crear cuenta de usuario">
      <form onSubmit={submit} className="space-y-4">
        <Field id="nu-name" label="Nombre completo" required>
          <Input id="nu-name" required value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field id="nu-email" label="Correo institucional" required>
          <Input
            id="nu-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="nu-role" label="Rol" required>
            <Select id="nu-role" value={roleId} onChange={(e) => setRoleId(e.target.value)}>
              {roles.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field id="nu-spec" label="Especialidad / Área">
            <Input
              id="nu-spec"
              value={specialty}
              onChange={(e) => setSpecialty(e.target.value)}
              placeholder="Ej. Matemática 5.º"
            />
          </Field>
        </div>
        <Field id="nu-pass" label="Contraseña inicial" required>
          <Input
            id="nu-pass"
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </Field>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" variant="accent">
            Crear usuario
          </Button>
        </div>
      </form>
    </ModalDialog>
  );
}

function NewRoleModal({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: () => void;
}) {
  const [name, setName] = React.useState("");
  const [description, setDescription] = React.useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch("/rbac/roles", {
      method: "POST",
      body: JSON.stringify({ name, description }),
    });
    onCreated();
  };

  return (
    <ModalDialog open={true} onClose={onClose} title="Crear rol personalizado">
      <form onSubmit={submit} className="space-y-4">
        <Field id="nr-name" label="Nombre del rol" required>
          <Input
            id="nr-name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ej. Jefe de Área"
          />
        </Field>
        <Field id="nr-desc" label="Descripción">
          <Input
            id="nr-desc"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </Field>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" variant="accent">
            Crear rol
          </Button>
        </div>
      </form>
    </ModalDialog>
  );
}
