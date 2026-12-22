"use client";

import * as React from "react";
import {
  AlertTriangle,
  AudioLines,
  Moon,
  Radio,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from "@/components/ui/navigation-menu";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import type { ParticleAgentState } from "@/components/ui/particle-agent";

type SubItem = {
  state: ParticleAgentState;
  label: string;
  description?: string;
  icon?: "AudioLines" | "Radio" | "AlertTriangle" | "Moon";
};

type MenuGroup =
  | { state: ParticleAgentState; label: string; submenu?: false }
  | {
      label: string;
      submenu: true;
      type: "description" | "simple" | "icon";
      items: SubItem[];
    };

const STATE_MENU_GROUPS: MenuGroup[] = [
  { state: "idle", label: "Idle" },
  {
    label: "Reasoning",
    submenu: true,
    type: "description",
    items: [
      {
        state: "listening",
        label: "Listening",
        description: "Leans in as the user types or focuses the prompt.",
      },
      {
        state: "thinking",
        label: "Thinking",
        description: "Light bands orbit the head while waves climb the body.",
      },
      {
        state: "research",
        label: "Research",
        description: "A turning latitude/longitude grid scans across the form.",
      },
    ],
  },
  {
    label: "Perception",
    submenu: true,
    type: "simple",
    items: [
      { state: "voice", label: "Voice" },
      { state: "review", label: "Review" },
      { state: "analyse", label: "Analyse" },
      { state: "reading", label: "Reading" },
    ],
  },
  {
    label: "Output & System",
    submenu: true,
    type: "icon",
    items: [
      { state: "speaking", label: "Speaking", icon: "AudioLines" },
      { state: "streaming", label: "Streaming", icon: "Radio" },
      { state: "error", label: "Error", icon: "AlertTriangle" },
      { state: "asleep", label: "Asleep", icon: "Moon" },
    ],
  },
];

function ItemIcon({ name }: { name?: SubItem["icon"] }) {
  if (name === "AudioLines") {
    return <AudioLines className="h-4 w-4 text-white/70" aria-hidden="true" />;
  }
  if (name === "Radio") {
    return <Radio className="h-4 w-4 text-white/70" aria-hidden="true" />;
  }
  if (name === "AlertTriangle") {
    return (
      <AlertTriangle className="h-4 w-4 text-amber-400/90" aria-hidden="true" />
    );
  }
  if (name === "Moon") {
    return <Moon className="h-4 w-4 text-indigo-300/90" aria-hidden="true" />;
  }
  return null;
}

export interface NavigationMenu4Props {
  activeState: ParticleAgentState;
  onSelectState: (state: ParticleAgentState) => void;
  className?: string;
}

export function NavigationMenu4({
  activeState,
  onSelectState,
  className,
}: NavigationMenu4Props) {
  const [mobileOpen, setMobileOpen] = React.useState(false);

  const pick = (next: ParticleAgentState) => {
    onSelectState(next);
    setMobileOpen(false);
  };

  return (
    <div
      className={cn(
        "relative flex items-center justify-center rounded-2xl border border-white/15 bg-white/5 px-2 py-1.5 backdrop-blur-md shadow-[0_8px_32px_rgba(0,0,0,0.45)]",
        className
      )}
    >
      {/* Mobile menu trigger */}
      <Popover open={mobileOpen} onOpenChange={setMobileOpen}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label="Choose agent state"
            className="group gap-2 text-white hover:bg-white/10 hover:text-white md:hidden"
          >
            <svg
              className="pointer-events-none"
              width={16}
              height={16}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path
                d="M4 12L20 12"
                className="origin-center -translate-y-[6px] transition-all duration-300 group-aria-expanded:translate-y-0 group-aria-expanded:rotate-[315deg]"
              />
              <path
                d="M4 12H20"
                className="origin-center transition-all duration-300 group-aria-expanded:rotate-45"
              />
              <path
                d="M4 12H20"
                className="origin-center translate-y-[6px] transition-all duration-300 group-aria-expanded:translate-y-0 group-aria-expanded:rotate-[135deg]"
              />
            </svg>
            <span className="text-xs font-medium capitalize">
              State: {activeState}
            </span>
          </Button>
        </PopoverTrigger>
        <PopoverContent
          side="top"
          align="center"
          sideOffset={10}
          className="w-64 border-white/15 bg-zinc-950/95 p-2 text-white backdrop-blur-xl md:hidden"
        >
          <div className="flex flex-col gap-0.5">
            {STATE_MENU_GROUPS.map((group, idx) => (
              <div key={group.label}>
                {group.submenu ? (
                  <>
                    <p className="px-2 py-1 text-[11px] font-medium uppercase tracking-wider text-white/45">
                      {group.label}
                    </p>
                    <ul className="space-y-0.5">
                      {group.items.map((item) => (
                        <li key={item.state}>
                          <button
                            type="button"
                            onClick={() => pick(item.state)}
                            className={cn(
                              "flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors",
                              activeState === item.state
                                ? "bg-white/15 text-white font-medium"
                                : "text-white/70 hover:bg-white/10 hover:text-white"
                            )}
                          >
                            {group.type === "icon" && (
                              <ItemIcon name={item.icon} />
                            )}
                            {item.label}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => pick(group.state)}
                    className={cn(
                      "flex w-full items-center rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors",
                      activeState === group.state
                        ? "bg-white/15 text-white font-medium"
                        : "text-white/70 hover:bg-white/10 hover:text-white"
                    )}
                  >
                    {group.label}
                  </button>
                )}
                {idx < STATE_MENU_GROUPS.length - 1 && (
                  <div
                    role="separator"
                    aria-orientation="horizontal"
                    className="my-1.5 h-px w-full bg-white/10"
                  />
                )}
              </div>
            ))}
          </div>
        </PopoverContent>
      </Popover>

      {/* Desktop navigation menu (opens upward cleanly above bottom hero bar) */}
      <div className="hidden md:flex md:items-center md:gap-2">
        <NavigationMenu
          openUp
          viewportClassName="border-white/15 bg-zinc-950/95 backdrop-blur-xl"
        >
          <NavigationMenuList>
            {STATE_MENU_GROUPS.map((group) => {
              const groupActive = group.submenu
                ? group.items.some((it) => it.state === activeState)
                : activeState === group.state;

              return (
                <NavigationMenuItem key={group.label}>
                  {group.submenu ? (
                    <>
                      <NavigationMenuTrigger
                        className={cn(
                          "bg-transparent hover:bg-white/10 hover:text-white data-[state=open]:bg-white/15 data-[state=open]:text-white",
                          groupActive ? "bg-white/15 text-white" : "text-white/65"
                        )}
                      >
                        {group.label}
                      </NavigationMenuTrigger>
                      <NavigationMenuContent>
                        <ul
                          className={cn(
                            "grid gap-1.5 p-3",
                            group.type === "description"
                              ? "w-[360px] grid-cols-1"
                              : "w-[320px] grid-cols-2"
                          )}
                        >
                          {group.items.map((item) => {
                            const selected = activeState === item.state;
                            return (
                              <li key={item.state}>
                                <NavigationMenuLink asChild>
                                  <button
                                    type="button"
                                    onClick={() => pick(item.state)}
                                    className={cn(
                                      "flex w-full select-none flex-col items-start gap-1 rounded-xl p-2.5 text-left transition-colors outline-none",
                                      selected
                                        ? "bg-white/15 text-white"
                                        : "text-white/80 hover:bg-white/10 hover:text-white"
                                    )}
                                  >
                                    {group.type === "icon" && (
                                      <span className="flex items-center gap-2 text-xs font-medium">
                                        <ItemIcon name={item.icon} />
                                        {item.label}
                                      </span>
                                    )}
                                    {group.type === "description" && (
                                      <>
                                        <span className="text-xs font-semibold leading-none">
                                          {item.label}
                                        </span>
                                        <span className="text-[11px] leading-snug text-white/55">
                                          {item.description}
                                        </span>
                                      </>
                                    )}
                                    {group.type === "simple" && (
                                      <span className="text-xs font-medium leading-none">
                                        {item.label}
                                      </span>
                                    )}
                                  </button>
                                </NavigationMenuLink>
                              </li>
                            );
                          })}
                        </ul>
                      </NavigationMenuContent>
                    </>
                  ) : (
                    <NavigationMenuLink asChild>
                      <button
                        type="button"
                        onClick={() => pick(group.state)}
                        className={cn(
                          "inline-flex h-9 items-center justify-center rounded-xl px-3 text-xs font-medium transition-colors",
                          groupActive
                            ? "bg-white/15 text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.2)]"
                            : "text-white/65 hover:bg-white/10 hover:text-white"
                        )}
                      >
                        {group.label}
                      </button>
                    </NavigationMenuLink>
                  )}
                </NavigationMenuItem>
              );
            })}
          </NavigationMenuList>
        </NavigationMenu>

        <span className="mx-1 h-4 w-px bg-white/15" aria-hidden="true" />
        <span className="rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-medium capitalize text-white/85">
          {activeState}
        </span>
      </div>
    </div>
  );
}

export default NavigationMenu4;
