"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import type { AccessibleGuild, Branding, Me } from "@/lib/types";

type AuthState = {
  me: Me | null;
  branding: Branding | null;
  loading: boolean;
  guild: (id: string | undefined) => AccessibleGuild | undefined;
  can: (guildId: string | undefined, modulo: string, perm: string) => boolean;
  refresh: () => Promise<void>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [me, setMe] = useState<Me | null>(null);
  const [branding, setBranding] = useState<Branding | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const [m, b] = await Promise.all([api<Me>("/api/me", { silent: true }), api<Branding>("/api/branding", { silent: true })]);
      setMe(m);
      setBranding(b);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const value = useMemo<AuthState>(() => {
    const guild = (id: string | undefined) => me?.guilds.find((g) => g.id === id);
    return {
      me,
      branding,
      loading,
      guild,
      can: (gid, mod, perm) => !!me && (me.isOwner || !!guild(gid)?.modulos.find((m) => m.slug === mod)?.permissoes.includes(perm)),
      refresh,
      logout: async () => {
        await api("/auth/logout", { method: "POST" }).catch(() => {});
        window.location.href = "/";
      },
    };
  }, [me, branding, loading, refresh]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth precisa estar dentro de <AuthProvider>");
  return ctx;
}
