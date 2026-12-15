"use client";

import { AppShell } from "@/components/shell/app-shell";
import { AuthProvider } from "@/contexts/auth-context";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <AppShell mode="admin">{children}</AppShell>
    </AuthProvider>
  );
}
