"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/auth-context";
import { GraduationCap } from "lucide-react";

export default function HomePage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  React.useEffect(() => {
    if (!loading) {
      router.replace(user ? "/dashboard" : "/login");
    }
  }, [user, loading, router]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F5F3FF]">
      <div className="flex items-center gap-3 rounded-2xl border border-[#E0E7FF] bg-white px-6 py-4 shadow-md">
        <GraduationCap className="h-6 w-6 animate-pulse text-[#6366F1]" aria-hidden="true" />
        <span className="text-sm font-medium text-[#312E81]">Iniciando SIGED…</span>
      </div>
    </div>
  );
}
