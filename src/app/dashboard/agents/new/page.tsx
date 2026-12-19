"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Loader2, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/components/auth-provider";
import { useWorkspace } from "@/components/workspace-provider";
import { apiFetch } from "@/lib/api-client";
import { AvatarPicker } from "@/components/avatar-picker";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { SelectNative } from "@/components/ui/controls";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { Agent, Personality } from "@/types";

export default function NewAgentPage() {
  const router = useRouter();
  const { getToken } = useAuth();
  const { activeWorkspaceId } = useWorkspace();

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [personality, setPersonality] = useState<Personality>("friendly");
  const [systemPrompt, setSystemPrompt] = useState(
    "You are a helpful AI assistant for our business. Answer questions strictly using the provided knowledge base. If you don't know the answer, politely say so and offer to connect the user with our team."
  );
  const [avatar, setAvatar] = useState<{
    avatar_type: "icon" | "image";
    avatar_icon: string;
    avatar_color: string;
    avatar_url: string | null;
  }>({
    avatar_type: "icon",
    avatar_icon: "Bot",
    avatar_color: "#6366f1",
    avatar_url: null,
  });
  const [starters, setStarters] = useState<string[]>([
    "What services do you offer?",
    "What are your business hours?",
  ]);
  const [newStarter, setNewStarter] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (name.trim().length < 2) {
      toast.error("Agent name must be at least 2 characters.");
      return;
    }
    setSubmitting(true);
    try {
      const token = await getToken();
      const data = await apiFetch<{ agent: Agent }>("/api/agents", {
        method: "POST",
        token,
        workspaceId: activeWorkspaceId,
        body: JSON.stringify({
          workspace_id: activeWorkspaceId || undefined,
          name: name.trim(),
          description: description.trim(),
          personality,
          system_prompt: systemPrompt.trim(),
          starter_questions: starters.filter(Boolean),
          ...avatar,
        }),
      });
      toast.success(`Agent "${data.agent.name}" created!`);
      router.push(`/dashboard/agents/${data.agent.id}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to create agent");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex items-center gap-3">
        <Button asChild variant="ghost" size="icon">
          <Link href="/dashboard">
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Create New Agent</h1>
          <p className="text-sm text-muted-foreground">
            Configure your agent&apos;s identity, personality, and instructions.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Avatar & Identity</CardTitle>
            <CardDescription>Choose how your agent appears to visitors.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <AvatarPicker
              avatarType={avatar.avatar_type}
              avatarIcon={avatar.avatar_icon}
              avatarColor={avatar.avatar_color}
              avatarUrl={avatar.avatar_url}
              name={name || "Agent"}
              onChange={setAvatar}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="name">Agent Name</Label>
                <Input
                  id="name"
                  placeholder="e.g., Support Genie"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="personality">Personality</Label>
                <SelectNative
                  id="personality"
                  value={personality}
                  onChange={(e) => setPersonality(e.target.value as Personality)}
                >
                  <option value="friendly">Friendly</option>
                  <option value="professional">Professional</option>
                  <option value="funny">Funny</option>
                  <option value="strict">Strict & Factual</option>
                </SelectNative>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="description">Short Description</Label>
              <Input
                id="description"
                placeholder="What does this agent help customers with?"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">System Prompt</CardTitle>
            <CardDescription>
              Define the agent&apos;s role, tone, and rules. Saved automatically as v1.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Textarea
              rows={7}
              value={systemPrompt}
              onChange={(e) => setSystemPrompt(e.target.value)}
              required
              minLength={10}
            />
            <div className="space-y-2">
              <Label>Suggested Starter Questions</Label>
              <div className="flex flex-wrap gap-2">
                {starters.map((q, i) => (
                  <span
                    key={i}
                    className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1 text-xs"
                  >
                    {q}
                    <button
                      type="button"
                      onClick={() => setStarters((s) => s.filter((_, idx) => idx !== i))}
                      className="text-muted-foreground hover:text-foreground"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
              <div className="flex gap-2">
                <Input
                  placeholder="Add a starter question..."
                  value={newStarter}
                  onChange={(e) => setNewStarter(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      if (newStarter.trim() && starters.length < 8) {
                        setStarters((s) => [...s, newStarter.trim()]);
                        setNewStarter("");
                      }
                    }
                  }}
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    if (newStarter.trim() && starters.length < 8) {
                      setStarters((s) => [...s, newStarter.trim()]);
                      setNewStarter("");
                    }
                  }}
                >
                  <Plus className="h-4 w-4" />
                  Add
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="flex justify-end gap-2">
          <Button asChild variant="outline">
            <Link href="/dashboard">Cancel</Link>
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            Create Agent
          </Button>
        </div>
      </form>
    </div>
  );
}
