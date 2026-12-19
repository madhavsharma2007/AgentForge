"use client";

import React, { useEffect, useState, useCallback } from "react";
import { diffLines } from "diff";
import { History, RotateCcw, Loader2, GitCompare } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "./auth-provider";
import { apiFetch } from "@/lib/api-client";
import { Button } from "./ui/button";
import { Badge, Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card";
import type { PromptVersion } from "@/types";
import { cn } from "@/lib/utils";

export function PromptVersionsPanel({
  agentId,
  currentPrompt,
  onRollback,
}: {
  agentId: string;
  currentPrompt: string;
  onRollback: (newPrompt: string) => void;
}) {
  const { getToken } = useAuth();
  const [versions, setVersions] = useState<PromptVersion[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [rollingBack, setRollingBack] = useState<string | null>(null);

  const loadVersions = useCallback(async () => {
    setLoading(true);
    try {
      const token = await getToken();
      const data = await apiFetch<{ versions: PromptVersion[] }>(
        `/api/agents/${agentId}/versions`,
        { token }
      );
      setVersions(data.versions);
      if (data.versions.length > 0 && !selectedId) {
        setSelectedId(data.versions[0].id);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load versions");
    } finally {
      setLoading(false);
    }
  }, [agentId, getToken, selectedId]);

  useEffect(() => {
    loadVersions();
  }, [loadVersions, currentPrompt]);

  async function handleRollback(version: PromptVersion) {
    setRollingBack(version.id);
    try {
      const token = await getToken();
      await apiFetch(`/api/agents/${agentId}/versions/${version.id}/rollback`, {
        method: "POST",
        token,
      });
      toast.success(`Rolled back to v${version.version_number}`);
      onRollback(version.system_prompt);
      await loadVersions();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Rollback failed");
    } finally {
      setRollingBack(null);
    }
  }

  const selected = versions.find((v) => v.id === selectedId) || versions[0] || null;
  const diff = selected ? diffLines(selected.system_prompt, currentPrompt) : [];

  return (
    <div className="grid gap-4 lg:grid-cols-12">
      <Card className="lg:col-span-4">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <History className="h-4 w-4 text-primary" />
            Version History
          </CardTitle>
          <CardDescription>
            Every system prompt edit is saved automatically.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2 max-h-[480px] overflow-y-auto">
          {loading ? (
            <div className="flex items-center justify-center py-8 text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin" />
            </div>
          ) : versions.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4">
              No saved versions yet. Edit and save the prompt to create a version.
            </p>
          ) : (
            versions.map((v, i) => (
              <div
                key={v.id}
                onClick={() => setSelectedId(v.id)}
                className={cn(
                  "cursor-pointer rounded-lg border p-3 transition-colors space-y-1.5",
                  selected?.id === v.id
                    ? "border-primary bg-primary/5"
                    : "hover:bg-muted/60"
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Badge variant={i === 0 ? "default" : "secondary"}>
                      v{v.version_number}
                    </Badge>
                    {i === 0 && (
                      <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
                        Latest
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] text-muted-foreground">
                    {new Date(v.created_at).toLocaleDateString()}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground truncate">{v.note}</p>
                {v.system_prompt !== currentPrompt && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 text-xs w-full mt-1"
                    disabled={rollingBack === v.id}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleRollback(v);
                    }}
                  >
                    {rollingBack === v.id ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <RotateCcw className="h-3 w-3" />
                    )}
                    Rollback to v{v.version_number}
                  </Button>
                )}
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Card className="lg:col-span-8">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <GitCompare className="h-4 w-4 text-primary" />
            {selected
              ? `Diff: v${selected.version_number} vs Current Prompt`
              : "Prompt Diff Preview"}
          </CardTitle>
          <CardDescription>
            Green lines are added in the current prompt; red lines are from the selected version.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {!selected ? (
            <p className="text-sm text-muted-foreground py-8 text-center">
              Select a version to inspect changes.
            </p>
          ) : selected.system_prompt === currentPrompt ? (
            <div className="space-y-3">
              <Badge variant="success">Identical to current prompt</Badge>
              <pre className="rounded-lg bg-muted p-4 text-xs font-mono whitespace-pre-wrap max-h-[400px] overflow-y-auto">
                {selected.system_prompt}
              </pre>
            </div>
          ) : (
            <div className="rounded-lg border overflow-hidden font-mono text-xs max-h-[440px] overflow-y-auto">
              {diff.map((part, idx) => (
                <pre
                  key={idx}
                  className={cn(
                    "px-3 py-1 whitespace-pre-wrap border-b last:border-b-0",
                    part.added &&
                      "bg-emerald-500/15 text-emerald-900 dark:text-emerald-200",
                    part.removed && "bg-red-500/15 text-red-900 dark:text-red-200 line-through",
                    !part.added && !part.removed && "text-muted-foreground"
                  )}
                >
                  {part.added ? "+ " : part.removed ? "- " : "  "}
                  {part.value.replace(/\n$/, "")}
                </pre>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
