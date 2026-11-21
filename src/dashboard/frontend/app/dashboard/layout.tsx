"use client";

import { AppShell } from "@/components/shell/app-shell";
import { AuthProvider } from "@/contexts/auth-context";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <AppShell mode="guild">{children}</AppShell>
    </AuthProvider>
  );
}
