"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Store, Search, Copy, Eye, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/components/auth-provider";
import { useWorkspace } from "@/components/workspace-provider";
import { apiFetch } from "@/lib/api-client";
import { AgentAvatar } from "@/components/agent-avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SelectNative } from "@/components/ui/controls";
import { Badge, Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { Agent, MarketplaceListing } from "@/types";

const CATEGORIES = [
  "All",
  "General",
  "Restaurant",
  "Clinic",
  "School",
  "E-commerce",
  "Gym",
  "Salon",
  "Real Estate",
  "SaaS",
];

export default function MarketplacePage() {
  const router = useRouter();
  const { getToken } = useAuth();
  const { activeWorkspaceId } = useWorkspace();
  const [listings, setListings] = useState<MarketplaceListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [preview, setPreview] = useState<MarketplaceListing | null>(null);
  const [cloningId, setCloningId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("q", search.trim());
      if (category !== "All") params.set("category", category);
      const res = await fetch(`/api/marketplace?${params.toString()}`);
      const data = await res.json();
      if (res.ok) setListings(data.listings || []);
    } catch {
      // handled gracefully
    } finally {
      setLoading(false);
    }
  }, [search, category]);

  useEffect(() => {
    load();
  }, [load]);

  async function cloneListing(listing: MarketplaceListing) {
    setCloningId(listing.id);
    try {
      const token = await getToken();
      const data = await apiFetch<{ agent: Agent }>(
        `/api/marketplace/${listing.id}/clone`,
        {
          method: "POST",
          token,
          workspaceId: activeWorkspaceId,
        }
      );
      toast.success(`Cloned "${listing.title}" into your workspace!`);
      router.push(`/dashboard/agents/${data.agent.id}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Clone failed");
    } finally {
      setCloningId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
          <Store className="h-5 w-5 text-primary" />
          Agent Marketplace
        </h1>
        <p className="text-sm text-muted-foreground">
          Discover and clone community-published agent prompts, avatars, and themes.
          Private documents are never shared.
        </p>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="h-4 w-4 absolute left-3 top-2.5 text-muted-foreground" />
          <Input
            className="pl-9"
            placeholder="Search marketplace agents..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <SelectNative
          className="sm:w-44"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </SelectNative>
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      ) : listings.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            No community agents published yet. Open any agent&apos;s Marketplace tab to
            publish the first one!
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {listings.map((item) => (
            <Card key={item.id} className="flex flex-col">
              <CardContent className="p-5 flex-1 flex flex-col gap-3">
                <div className="flex items-center gap-3">
                  <AgentAvatar
                    type={item.avatar_type}
                    icon={item.avatar_icon}
                    color={item.avatar_color}
                    url={item.avatar_url}
                    name={item.title}
                    size="md"
                  />
                  <div className="min-w-0">
                    <Badge variant="secondary" className="text-[10px] mb-1">
                      {item.category}
                    </Badge>
                    <h3 className="font-semibold text-sm truncate">{item.title}</h3>
                  </div>
                </div>
                <p className="text-xs text-muted-foreground line-clamp-3 flex-1">
                  {item.description || "Community-published AI agent."}
                </p>
                <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                  <span className="capitalize">{item.personality}</span>
                  <span>{item.clone_count} clones</span>
                </div>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    className="flex-1"
                    onClick={() => setPreview(item)}
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Preview
                  </Button>
                  <Button
                    size="sm"
                    className="flex-1"
                    disabled={cloningId === item.id}
                    onClick={() => cloneListing(item)}
                  >
                    {cloningId === item.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    Clone
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={Boolean(preview)} onOpenChange={(o) => !o && setPreview(null)}>
        {preview && (
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <div className="flex items-center gap-3">
                <AgentAvatar
                  type={preview.avatar_type}
                  icon={preview.avatar_icon}
                  color={preview.avatar_color}
                  url={preview.avatar_url}
                  size="md"
                />
                <div>
                  <DialogTitle>{preview.title}</DialogTitle>
                  <DialogDescription>
                    {preview.category} • {preview.clone_count} clones
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">{preview.description}</p>
              <div>
                <p className="text-xs font-semibold uppercase text-muted-foreground mb-1">
                  System Prompt
                </p>
                <pre className="rounded-lg bg-muted p-3 text-xs font-mono whitespace-pre-wrap max-h-60 overflow-y-auto">
                  {preview.system_prompt}
                </pre>
              </div>
              {preview.tags?.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {preview.tags.map((t) => (
                    <Badge key={t} variant="outline">
                      #{t}
                    </Badge>
                  ))}
                </div>
              )}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setPreview(null)}>
                Close
              </Button>
              <Button
                disabled={cloningId === preview.id}
                onClick={() => cloneListing(preview)}
              >
                Clone to My Workspace
              </Button>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}
