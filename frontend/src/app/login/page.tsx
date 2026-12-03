"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { GraduationCap, Lock, ShieldCheck, Users } from "lucide-react";
import { useAuth } from "@/components/auth-context";
import { ApiError } from "@/lib/api";
import { Button, Card, CardContent, Field, Input } from "@/components/ui/primitives";

const DEMO_ACCOUNTS = [
  {
    label: "Profesor 5.º A/B (Matemática)",
    email: "carlos.mendoza@siged.local",
    role: "Profesor",
  },
  {
    label: "Profesora 5.º C/D (Comunicación)",
    email: "lucia.paredes@siged.local",
    role: "Profesor",
  },
  {
    label: "Coordinador Académico (Solo lectura global)",
    email: "coordinador@siged.local",
    role: "Coordinador",
  },
  {
    label: "Administrador del Sistema",
    email: "admin@siged.local",
    role: "Administrador",
  },
];

export default function LoginPage() {
  const { login, user } = useAuth();
  const router = useRouter();
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  React.useEffect(() => {
    if (user) {
      router.replace("/dashboard");
    }
  }, [user, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(email.trim(), password);
      router.replace("/dashboard");
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError("No se pudo conectar con el servidor SIGED.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F3FF] px-4 py-10 sm:px-6 lg:py-16">
      <div className="mx-auto grid max-w-5xl gap-8 lg:grid-cols-12 lg:items-center">
        {/* Left institutional panel */}
        <section className="space-y-6 lg:col-span-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#C7D2FE] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#4338CA] shadow-xs">
            <GraduationCap className="h-4 w-4" aria-hidden="true" />
            <span>SIGED · Plataforma Local 100 % Institucional</span>
          </div>

          <h1 className="font-heading text-4xl font-bold leading-tight text-[#312E81] sm:text-5xl">
            Gestión docente centralizada, colaborativa y segura.
          </h1>
          <p className="text-base leading-relaxed text-[#475569]">
            Coordina sesiones por grado y sección, versiona recursos compartidos sin
            duplicar archivos, protege tu espacio personal privado y vincula cada clase
            con su horario semanal real.
          </p>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-[#E0E7FF] bg-white p-4 shadow-xs">
              <Users className="h-5 w-5 text-[#6366F1]" aria-hidden="true" />
              <p className="mt-2 text-sm font-semibold text-[#312E81]">
                Acuerdos por Grado
              </p>
              <p className="mt-1 text-xs text-[#475569]">
                Grupos de colaboración por grado y banco de sesiones con historial v1, v2…
              </p>
            </div>
            <div className="rounded-xl border border-[#E0E7FF] bg-white p-4 shadow-xs">
              <Lock className="h-5 w-5 text-[#059669]" aria-hidden="true" />
              <p className="mt-2 text-sm font-semibold text-[#312E81]">
                Privacidad RSEC-06
              </p>
              <p className="mt-1 text-xs text-[#475569]">
                Tus documentos en Mis Sesiones son estrictamente privados y comprimidos.
              </p>
            </div>
          </div>
        </section>

        {/* Login card */}
        <section className="lg:col-span-6">
          <Card className="shadow-lg">
            <CardContent className="p-6 sm:p-8">
              <div className="mb-6 flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#6366F1] text-white">
                  <ShieldCheck className="h-6 w-6" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="font-heading text-2xl font-bold text-[#312E81]">
                    Iniciar sesión
                  </h2>
                  <p className="text-sm text-[#475569]">
                    Ingresa con tu cuenta institucional individual
                  </p>
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="mb-4 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm font-medium text-[#991B1B]"
                >
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <Field id="login-email" label="Correo institucional" required>
                  <Input
                    id="login-email"
                    name="email"
                    type="email"
                    autoComplete="username"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="docente@siged.local"
                  />
                </Field>

                <Field id="login-password" label="Contraseña" required>
                  <Input
                    id="login-password"
                    name="password"
                    type="password"
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                  />
                </Field>

                <Button
                  type="submit"
                  variant="accent"
                  size="lg"
                  className="w-full"
                  disabled={submitting}
                >
                  {submitting ? "Verificando credenciales…" : "Ingresar a SIGED"}
                </Button>
              </form>

              <div className="mt-6 border-t border-[#EEF2FF] pt-5">
                <p className="mb-2.5 text-xs font-bold uppercase tracking-wider text-[#64748B]">
                  Cuentas de prueba locales (clave: Siged2026!)
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {DEMO_ACCOUNTS.map((acc) => (
                    <button
                      key={acc.email}
                      type="button"
                      onClick={() => {
                        setEmail(acc.email);
                        setPassword("Siged2026!");
                        setError(null);
                      }}
                      className="rounded-lg border border-[#E0E7FF] bg-[#F5F3FF] px-3 py-2 text-left transition-colors hover:border-[#6366F1] hover:bg-[#EEF2FF]"
                    >
                      <span className="block text-xs font-bold text-[#312E81]">
                        {acc.role}
                      </span>
                      <span className="block truncate text-xs text-[#475569]">
                        {acc.label}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        </section>
      </div>
    </div>
  );
}
