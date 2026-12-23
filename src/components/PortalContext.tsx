"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import type { InstitutionConfig, SessionUser, Ward } from "@/lib/types";

interface SessionResponse {
  authenticated: boolean;
  user?: SessionUser;
  wards?: Ward[];
  unreadCount?: number;
  config?: InstitutionConfig;
}

interface PortalContextValue {
  user: SessionUser | null;
  wards: Ward[];
  selectedWard: Ward | null;
  selectedWardId: string;
  setSelectedWardId: (wardId: string) => void;
  unreadCount: number;
  setUnreadCount: React.Dispatch<React.SetStateAction<number>>;
  config: InstitutionConfig | null;
  loading: boolean;
  refreshSession: () => Promise<void>;
  logout: () => Promise<void>;
}

const SELECTED_WARD_STORAGE_KEY = "proxima_selected_ward_id";

const PortalContext = createContext<PortalContextValue | undefined>(undefined);

export function PortalProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();

  const [user, setUser] = useState<SessionUser | null>(null);
  const [wards, setWards] = useState<Ward[]>([]);
  const [selectedWardId, setSelectedWardIdState] = useState<string>("");
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [config, setConfig] = useState<InstitutionConfig | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const setSelectedWardId = useCallback((wardId: string) => {
    setSelectedWardIdState(wardId);
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(SELECTED_WARD_STORAGE_KEY, wardId);
      } catch {
        // Ignore storage errors in restricted environments
      }
    }
  }, []);

  const refreshSession = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/session", {
        cache: "no-store",
        credentials: "include",
      });
      if (!res.ok) {
        setUser(null);
        setWards([]);
        setSelectedWardIdState("");
        setUnreadCount(0);
        return;
      }

      const data = (await res.json()) as SessionResponse;
      if (!data.authenticated || !data.user) {
        setUser(null);
        setWards([]);
        setSelectedWardIdState("");
        setUnreadCount(0);
        if (data.config) {
          setConfig(data.config);
        }
        return;
      }

      const nextWards = data.wards ?? [];
      setUser(data.user);
      setWards(nextWards);
      setUnreadCount(data.unreadCount ?? 0);
      if (data.config) {
        setConfig(data.config);
      }

      let storedId = "";
      if (typeof window !== "undefined") {
        try {
          storedId = window.localStorage.getItem(SELECTED_WARD_STORAGE_KEY) ?? "";
        } catch {
          storedId = "";
        }
      }

      setSelectedWardIdState((prev) => {
        if (prev && nextWards.some((w) => w.id === prev)) {
          return prev;
        }
        if (storedId && nextWards.some((w) => w.id === storedId)) {
          return storedId;
        }
        return nextWards[0]?.id ?? "";
      });
    } catch {
      setUser(null);
      setWards([]);
      setSelectedWardIdState("");
      setUnreadCount(0);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshSession();
  }, [refreshSession]);

  useEffect(() => {
    if (!loading && !user && pathname !== "/login") {
      router.replace("/login");
    }
  }, [loading, user, pathname, router]);

  const logout = useCallback(async () => {
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "include",
      });
    } finally {
      setUser(null);
      setWards([]);
      setSelectedWardIdState("");
      setUnreadCount(0);
      if (typeof window !== "undefined") {
        try {
          window.localStorage.removeItem(SELECTED_WARD_STORAGE_KEY);
        } catch {
          // Ignore storage errors
        }
      }
      router.push("/login");
    }
  }, [router]);

  const selectedWard = useMemo(
    () => wards.find((w) => w.id === selectedWardId) ?? wards[0] ?? null,
    [wards, selectedWardId]
  );

  const value = useMemo<PortalContextValue>(
    () => ({
      user,
      wards,
      selectedWard,
      selectedWardId,
      setSelectedWardId,
      unreadCount,
      setUnreadCount,
      config,
      loading,
      refreshSession,
      logout,
    }),
    [
      user,
      wards,
      selectedWard,
      selectedWardId,
      setSelectedWardId,
      unreadCount,
      config,
      loading,
      refreshSession,
      logout,
    ]
  );

  return <PortalContext.Provider value={value}>{children}</PortalContext.Provider>;
}

export function usePortal(): PortalContextValue {
  const ctx = useContext(PortalContext);
  if (!ctx) {
    throw new Error("usePortal must be used within a PortalProvider");
  }
  return ctx;
}
