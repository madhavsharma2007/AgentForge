"use client";

import React from "react";
import {
  Bot,
  Sparkles,
  Brain,
  MessageSquare,
  Headphones,
  Cpu,
  Zap,
  Rocket,
  ShieldCheck,
  HeartHandshake,
  UtensilsCrossed,
  Coffee,
  Stethoscope,
  Pill,
  GraduationCap,
  BookOpen,
  ShoppingBag,
  ShoppingCart,
  Store,
  Dumbbell,
  Flame,
  Scissors,
  Palette,
  Building2,
  Home,
  Briefcase,
  Calculator,
  Plane,
  Car,
  Music,
  Camera,
  Globe,
  Compass,
  Lightbulb,
  Wrench,
  Star,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

const ICON_MAP: Record<string, LucideIcon> = {
  Bot,
  Sparkles,
  Brain,
  MessageSquare,
  Headphones,
  Cpu,
  Zap,
  Rocket,
  ShieldCheck,
  HeartHandshake,
  UtensilsCrossed,
  Coffee,
  Stethoscope,
  Pill,
  GraduationCap,
  BookOpen,
  ShoppingBag,
  ShoppingCart,
  Store,
  Dumbbell,
  Flame,
  Scissors,
  Palette,
  Building2,
  Home,
  Briefcase,
  Calculator,
  Plane,
  Car,
  Music,
  Camera,
  Globe,
  Compass,
  Lightbulb,
  Wrench,
  Star,
};

export function LucideIconByName({
  name,
  className,
}: {
  name: string;
  className?: string;
}) {
  const Icon = ICON_MAP[name] || Bot;
  return <Icon className={className} />;
}

export function AgentAvatar({
  type = "icon",
  icon = "Bot",
  color = "#6366f1",
  url,
  name = "Agent",
  size = "md",
  className,
}: {
  type?: "icon" | "image";
  icon?: string;
  color?: string;
  url?: string | null;
  name?: string;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  className?: string;
}) {
  const sizes = {
    xs: "h-7 w-7 rounded-lg",
    sm: "h-9 w-9 rounded-lg",
    md: "h-11 w-11 rounded-xl",
    lg: "h-14 w-14 rounded-2xl",
    xl: "h-20 w-20 rounded-2xl",
  };
  const iconSizes = {
    xs: "h-3.5 w-3.5",
    sm: "h-4.5 w-4.5",
    md: "h-5 w-5",
    lg: "h-7 w-7",
    xl: "h-10 w-10",
  };

  if (type === "image" && url) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={url}
        alt={name}
        className={cn(sizes[size], "object-cover shrink-0 border", className)}
      />
    );
  }

  return (
    <div
      style={{ backgroundColor: color }}
      className={cn(
        sizes[size],
        "flex shrink-0 items-center justify-center text-white shadow-sm",
        className
      )}
    >
      <LucideIconByName name={icon} className={iconSizes[size]} />
    </div>
  );
}
