"use client";

import * as React from "react";
import { BookOpen, ExternalLink, Shield } from "lucide-react";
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
import type { AuditLogItem } from "@/lib/types";

export default function AdminAuditPage() {
  const [logs, setLogs] = React.useState<AuditLogItem[]>([]);

  React.useEffect(() => {
    apiFetch<{ logs: AuditLogItem[] }>("/audit-logs")
      .then((res) => setLogs(res.logs || []))
      .catch(() => {});
  }, []);

  return (
    <AppShell
      title="Auditoría de Seguridad y OpenAPI"
      subtitle="Trazabilidad de operaciones críticas (audit_logs) y acceso directo a la documentación Swagger/OpenAPI."
      actions={
        <a href="http://localhost:8000/api/docs" target="_blank" rel="noreferrer">
          <Button variant="accent">
            <BookOpen className="h-4 w-4" aria-hidden="true" />
            Abrir Swagger UI
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        </a>
      }
    >
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-[#6366F1]" aria-hidden="true" />
            Registro de eventos de auditoría ({logs.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div tabIndex={0} role="region" aria-label="Bitácora de auditoría" className="table-wrapper">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="bg-[#EEF2FF] text-xs font-bold uppercase text-[#312E81]">
                <tr>
                  <th className="px-4 py-3">Fecha</th>
                  <th className="px-4 py-3">Usuario</th>
                  <th className="px-4 py-3">Módulo</th>
                  <th className="px-4 py-3">Acción</th>
                  <th className="px-4 py-3">Detalle</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2FF]">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-[#F5F3FF]/60">
                    <td className="px-4 py-3 text-xs text-[#475569]">
                      {formatDate(log.created_at)}
                    </td>
                    <td className="px-4 py-3 font-semibold text-[#312E81]">
                      {log.user?.name || "Sistema"}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone="indigo">{log.module}</Badge>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs">{log.action}</td>
                    <td className="px-4 py-3 text-xs text-[#475569]">
                      {log.entity_type ? `${log.entity_type} #${log.entity_id ?? ""}` : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </AppShell>
  );
}
