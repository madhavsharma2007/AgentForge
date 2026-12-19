"use client";

import React, { useRef, useState } from "react";
import { Upload, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { AVATAR_ICONS, AVATAR_COLORS } from "@/lib/avatar-icons";
import { AgentAvatar, LucideIconByName } from "./agent-avatar";
import { Button } from "./ui/button";
import { cn } from "@/lib/utils";
import { apiFetch } from "@/lib/api-client";
import { useAuth } from "./auth-provider";

export function AvatarPicker({
  agentId,
  avatarType,
  avatarIcon,
  avatarColor,
  avatarUrl,
  name,
  onChange,
}: {
  agentId?: string;
  avatarType: "icon" | "image";
  avatarIcon: string;
  avatarColor: string;
  avatarUrl: string | null;
  name: string;
  onChange: (next: {
    avatar_type: "icon" | "image";
    avatar_icon: string;
    avatar_color: string;
    avatar_url: string | null;
  }) => void;
}) {
  const { getToken } = useAuth();
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!agentId) {
      toast.error("Save the agent first, then upload a custom avatar image.");
      return;
    }
    setUploading(true);
    try {
      const token = await getToken();
      const form = new FormData();
      form.append("file", file);
      const data = await apiFetch<{ avatar_url: string }>(
        `/api/agents/${agentId}/avatar`,
        {
          method: "POST",
          body: form,
          token,
        }
      );
      onChange({
        avatar_type: "image",
        avatar_icon: avatarIcon,
        avatar_color: avatarColor,
        avatar_url: data.avatar_url,
      });
      toast.success("Custom avatar uploaded!");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-4">
        <AgentAvatar
          type={avatarType}
          icon={avatarIcon}
          color={avatarColor}
          url={avatarUrl}
          name={name}
          size="xl"
        />
        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant={avatarType === "icon" ? "default" : "outline"}
              size="sm"
              onClick={() =>
                onChange({
                  avatar_type: "icon",
                  avatar_icon: avatarIcon,
                  avatar_color: avatarColor,
                  avatar_url: avatarUrl,
                })
              }
            >
              Use Icon
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={uploading}
              onClick={() => fileRef.current?.click()}
            >
              {uploading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Upload className="h-3.5 w-3.5" />
              )}
              Upload Image
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              className="hidden"
              onChange={handleFileChange}
            />
          </div>
          <p className="text-xs text-muted-foreground">
            {agentId
              ? "Pick from 36 icons or upload a PNG/JPEG/WebP up to 5 MB."
              : "Pick an icon and color now. Custom image upload is available after saving."}
          </p>
        </div>
      </div>

      <div className="space-y-2">
        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
          Color Palette
        </p>
        <div className="flex flex-wrap gap-2">
          {AVATAR_COLORS.map((hex) => (
            <button
              key={hex}
              type="button"
              style={{ backgroundColor: hex }}
              onClick={() =>
                onChange({
                  avatar_type: "icon",
                  avatar_icon: avatarIcon,
                  avatar_color: hex,
                  avatar_url: avatarUrl,
                })
              }
              className={cn(
                "h-7 w-7 rounded-full transition-transform hover:scale-110",
                avatarColor === hex && avatarType === "icon"
                  ? "ring-2 ring-ring ring-offset-2 ring-offset-background scale-110"
                  : ""
              )}
              aria-label={`Select color ${hex}`}
            />
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
          Icon Library ({AVATAR_ICONS.length} icons)
        </p>
        <div className="grid grid-cols-6 sm:grid-cols-9 md:grid-cols-12 gap-1.5">
          {AVATAR_ICONS.map((iconName) => {
            const active = avatarType === "icon" && avatarIcon === iconName;
            return (
              <button
                key={iconName}
                type="button"
                title={iconName}
                onClick={() =>
                  onChange({
                    avatar_type: "icon",
                    avatar_icon: iconName,
                    avatar_color: avatarColor,
                    avatar_url: avatarUrl,
                  })
                }
                className={cn(
                  "flex h-9 w-9 items-center justify-center rounded-lg border transition-colors",
                  active
                    ? "border-primary bg-primary/15 text-primary"
                    : "border-transparent bg-muted/60 hover:bg-muted text-foreground"
                )}
              >
                <LucideIconByName name={iconName} className="h-4 w-4" />
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
