"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Sparkles } from "lucide-react";
import {
  PARTICLE_AGENT_STATES,
  ParticleAgent,
  type ParticleAgentState,
} from "@/components/ui/particle-agent";
import { Button } from "@/components/ui/button";

export function ParticleAgentHero() {
  const [state, setState] = useState<ParticleAgentState>("idle");
  const activeState = PARTICLE_AGENT_STATES.find((item) => item.id === state);

  return (
    <section className="relative flex min-h-[calc(100vh-4rem)] w-full flex-col items-center justify-between overflow-hidden bg-black px-4 pb-8 pt-10 text-white">
      {/* Subtle ambient glow behind the wordmark */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 z-0 bg-[radial-gradient(ellipse_60%_50%_at_50%_45%,rgba(99,102,241,0.22),rgba(15,23,42,0.12)_55%,rgba(0,0,0,0)_100%)]"
      />

      {/* Giant "AGENT FORGE" display text positioned behind the WebGL particle bust */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 z-0 flex select-none items-center justify-center px-4"
      >
        <h1 className="w-full text-center font-black uppercase leading-[0.9] tracking-[-0.04em] text-transparent bg-clip-text bg-gradient-to-b from-white/30 via-white/15 to-white/[0.04] text-[clamp(3.25rem,14vw,13.5rem)]">
          AGENT
          <br />
          FORGE
        </h1>
      </div>

      {/* Transparent WebGL Particle Agent layer rendered IN FRONT of "AGENT FORGE" */}
      <ParticleAgent
        state={state}
        className="absolute inset-0 z-10 h-full w-full bg-transparent"
      />

      {/* Top badge */}
      <div className="pointer-events-none relative z-20 flex flex-col items-center gap-3 text-center">
        <div className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-1.5 text-xs font-medium text-white/80 backdrop-blur-md">
          <Sparkles className="h-3.5 w-3.5 text-indigo-400" />
          Powered by Google Gemini, pgvector RAG &amp; Firebase Auth
        </div>
      </div>

      {/* Bottom CTAs + Interactive State Switcher */}
      <div className="relative z-20 flex w-full max-w-4xl flex-col items-center gap-4">
        <p className="max-w-xl text-center text-sm text-white/70 sm:text-base">
          Build, train &amp; deploy custom AI agents with Master AI, private
          knowledge bases, and one-click embedding anywhere.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-3">
          <Button
            asChild
            size="lg"
            className="bg-white text-black hover:bg-white/90"
          >
            <Link href="/signup">
              Start Building Free
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
          <Button
            asChild
            variant="outline"
            size="lg"
            className="border-white/25 bg-white/5 text-white hover:bg-white/15 hover:text-white backdrop-blur-md"
          >
            <Link href="/dashboard">Open Dashboard</Link>
          </Button>
        </div>

        <div className="flex flex-col items-center gap-2 pt-2">
          <div
            role="radiogroup"
            aria-label="Agent state"
            className="flex max-w-full flex-wrap justify-center gap-1 rounded-2xl border border-white/10 bg-white/5 p-1.5 backdrop-blur-md"
          >
            {PARTICLE_AGENT_STATES.map((item) => (
              <button
                key={item.id}
                id={`state-${item.id}`}
                type="button"
                role="radio"
                aria-checked={state === item.id}
                title={item.note}
                onClick={() => setState(item.id)}
                className={`rounded-xl px-3 py-1.5 text-xs transition-colors ${
                  state === item.id
                    ? "bg-white/15 text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.2)]"
                    : "text-white/55 hover:text-white"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
          {activeState && (
            <p className="text-center text-xs text-white/50">
              {activeState.note}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
