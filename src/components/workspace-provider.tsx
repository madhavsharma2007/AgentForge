"use client";

import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { useAuth } from "./auth-provider";
import { apiFetch } from "@/lib/api-client";
import type { Workspace, ServiceStatus } from "@/types";

interface WorkspaceContextValue {
  workspaces: Workspace[];
  activeWorkspace: Workspace | null;
  activeWorkspaceId: string | null;
  setActiveWorkspaceId: (id: string) => void;
  refreshWorkspaces: () => Promise<void>;
  loading: boolean;
  configError: { message: string; missing?: string[] } | null;
  services: ServiceStatus | null;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const { user, getToken } = useAuth();
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [activeWorkspaceId, setActiveId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [configError, setConfigError] = useState<{
    message: string;
    missing?: string[];
  } | null>(null);
  const [services, setServices] = useState<ServiceStatus | null>(null);

  useEffect(() => {
    fetch("/api/health")
      .then((r) => r.json())
      .then((d) => {
        if (d?.services) setServices(d.services);
      })
      .catch(() => {});
  }, []);

  const refreshWorkspaces = useCallback(async () => {
    if (!user) {
      setWorkspaces([]);
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const token = await getToken();
      const data = await apiFetch<{ workspaces: Workspace[] }>("/api/workspaces", {
        token,
      });
      setWorkspaces(data.workspaces);
      setConfigError(null);

      const saved =
        typeof window !== "undefined"
          ? window.localStorage.getItem("agentforge_workspace_id")
          : null;
      const found = data.workspaces.find((w) => w.id === saved);
      const next = found?.id || data.workspaces[0]?.id || null;
      setActiveId(next);
      if (next && typeof window !== "undefined") {
        window.localStorage.setItem("agentforge_workspace_id", next);
      }
    } catch (err) {
      const e = err as { code?: string; message?: string; missing?: string[] };
      if (e.code === "MISSING_CONFIG") {
        setConfigError({ message: e.message || "Missing config", missing: e.missing });
      } else if (e.message) {
        setConfigError({ message: e.message });
      }
    } finally {
      setLoading(false);
    }
  }, [user, getToken]);

  useEffect(() => {
    refreshWorkspaces();
  }, [refreshWorkspaces]);

  const setActiveWorkspaceId = useCallback((id: string) => {
    setActiveId(id);
    if (typeof window !== "undefined") {
      window.localStorage.setItem("agentforge_workspace_id", id);
    }
  }, []);

  const activeWorkspace =
    workspaces.find((w) => w.id === activeWorkspaceId) || workspaces[0] || null;

  return (
    <WorkspaceContext.Provider
      value={{
        workspaces,
        activeWorkspace,
        activeWorkspaceId: activeWorkspace?.id || null,
        setActiveWorkspaceId,
        refreshWorkspaces,
        loading,
        configError,
        services,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error("useWorkspace must be used inside WorkspaceProvider");
  return ctx;
}
