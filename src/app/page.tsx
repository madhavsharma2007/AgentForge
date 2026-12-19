import React from "react";
import Link from "next/link";
import {
  Sparkles,
  Bot,
  FileText,
  Globe,
  ShieldCheck,
  BarChart3,
  Send,
  Mic,
  ArrowRight,
  CheckCircle2,
  Languages,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme-toggle";
import { AGENT_TEMPLATES } from "@/lib/templates";
import { AgentAvatar } from "@/components/agent-avatar";

const FEATURES = [
  {
    icon: Sparkles,
    title: "Master AI Agent Builder",
    desc: "Describe your business in plain words. Master AI asks 2–4 smart questions and crafts the prompt, personality, avatar, and starters.",
  },
  {
    icon: FileText,
    title: "Private RAG Knowledge Base",
    desc: "Upload PDFs, DOCX, TXT, pasted FAQs, or scrape websites. Every answer cites sources and stays strictly grounded in your agent's data.",
  },
  {
    icon: Globe,
    title: "Deploy Anywhere in Seconds",
    desc: "Embed with a single Shadow DOM <script> tag, share a public /a/slug link, or connect a live Telegram bot with encrypted tokens.",
  },
  {
    icon: Languages,
    title: "English, Hindi & Hinglish + Voice",
    desc: "Auto-detects the visitor's language and replies naturally, complete with toggleable speech-to-text and text-to-speech.",
  },
  {
    icon: BarChart3,
    title: "Analytics & Self-Healing FAQs",
    desc: "Track chats, top questions, feedback scores, and latency. Turn unanswered questions into live knowledge with one click.",
  },
  {
    icon: ShieldCheck,
    title: "Guardrails & Team Security",
    desc: "Prompt-injection defense, blocked words, rate limiting, Firebase token verification, and workspace RBAC roles.",
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      {/* Navbar */}
      <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2 font-bold text-lg">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm">
              <Sparkles className="h-4 w-4" />
            </span>
            AgentForge
          </Link>
          <nav className="hidden md:flex items-center gap-6 text-sm text-muted-foreground">
            <a href="#features" className="hover:text-foreground transition-colors">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-foreground transition-colors">
              How it works
            </a>
            <a href="#templates" className="hover:text-foreground transition-colors">
              Templates
            </a>
          </nav>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Button asChild variant="ghost" size="sm">
              <Link href="/login">Sign in</Link>
            </Button>
            <Button asChild size="sm">
              <Link href="/signup">
                Get Started
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden bg-grid-pattern border-b">
        <div className="absolute inset-0 bg-gradient-to-b from-primary/5 via-transparent to-background pointer-events-none" />
        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 py-20 lg:py-28 text-center space-y-8">
          <div className="inline-flex items-center gap-2 rounded-full border bg-background/90 px-4 py-1.5 text-xs font-medium shadow-sm">
            <Sparkles className="h-3.5 w-3.5 text-primary" />
            Powered by Google Gemini, pgvector RAG &amp; Firebase Auth
          </div>

          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.1] max-w-4xl mx-auto">
            Build, train &amp; deploy custom{" "}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-500 via-violet-500 to-sky-500">
              AI agents
            </span>{" "}
            for your business in minutes
          </h1>

          <p className="text-base sm:text-lg text-muted-foreground max-w-2xl mx-auto leading-relaxed">
            Describe your business to Master AI, upload PDFs or website URLs, customize
            the theme, and ship everywhere — website widget, public link, or Telegram —
            with full citations, lead capture, and human handoff.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Button asChild size="lg">
              <Link href="/signup">
                Start Building Free
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button asChild variant="outline" size="lg">
              <Link href="/dashboard">Open Dashboard</Link>
            </Button>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-muted-foreground pt-4">
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> Source citations
            </span>
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> English, Hindi &amp; Hinglish
            </span>
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> Lead capture &amp; CSV export
            </span>
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> Shadow DOM widget
            </span>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="max-w-7xl mx-auto px-4 sm:px-6 py-20 space-y-12">
        <div className="text-center max-w-2xl mx-auto space-y-3">
          <h2 className="text-3xl font-bold tracking-tight">
            Everything you need for production AI chatbots
          </h2>
          <p className="text-muted-foreground">
            From private knowledge pipelines to safety guardrails and analytics — no glue
            code required.
          </p>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feat) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.title}
                className="rounded-2xl border bg-card p-6 space-y-3 hover:border-primary/50 hover:shadow-md transition-all"
              >
                <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="font-semibold text-base">{feat.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {feat.desc}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="border-y bg-muted/30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-20 space-y-12">
          <div className="text-center max-w-2xl mx-auto space-y-3">
            <h2 className="text-3xl font-bold tracking-tight">Go live in 3 steps</h2>
            <p className="text-muted-foreground">
              Built for founders, agencies, clinics, schools, and support teams.
            </p>
          </div>
          <div className="grid gap-6 md:grid-cols-3">
            {[
              {
                step: "01",
                title: "Design with Master AI",
                desc: "Chat briefly with Master AI or clone a ready-made template. Fine-tune personality, starter questions, and versioned prompts.",
                icon: Bot,
              },
              {
                step: "02",
                title: "Train on your content",
                desc: "Upload PDFs, DOCX, TXT, pasted FAQs, or website links. Documents are chunked, embedded, and isolated per agent.",
                icon: Mic,
              },
              {
                step: "03",
                title: "Embed & grow",
                desc: "Drop one <script> tag on your site, share /a/your-agent, or connect Telegram. Capture leads and resolve gaps from Analytics.",
                icon: Send,
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className="rounded-2xl border bg-background p-6 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-primary bg-primary/10 px-2.5 py-1 rounded-full">
                      STEP {item.step}
                    </span>
                    <Icon className="h-5 w-5 text-muted-foreground" />
                  </div>
                  <h3 className="font-semibold text-lg">{item.title}</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Templates Showcase */}
      <section id="templates" className="max-w-7xl mx-auto px-4 sm:px-6 py-20 space-y-10">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-2">
            <h2 className="text-3xl font-bold tracking-tight">
              Start fast with industry templates
            </h2>
            <p className="text-muted-foreground">
              {AGENT_TEMPLATES.length} curated blueprints ready to clone, customize, and
              train.
            </p>
          </div>
          <Button asChild variant="outline">
            <Link href="/dashboard/templates">View all templates</Link>
          </Button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {AGENT_TEMPLATES.slice(0, 8).map((tpl) => (
            <div
              key={tpl.id}
              className="rounded-xl border bg-card p-4 space-y-3 hover:border-primary/40 transition-colors"
            >
              <div className="flex items-center gap-3">
                <AgentAvatar
                  icon={tpl.avatar_icon}
                  color={tpl.avatar_color}
                  size="sm"
                  name={tpl.name}
                />
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-primary">{tpl.category}</p>
                  <h3 className="font-semibold text-sm truncate">{tpl.name}</h3>
                </div>
              </div>
              <p className="text-xs text-muted-foreground line-clamp-2">
                {tpl.description}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 pb-20 w-full">
        <div className="rounded-3xl bg-gradient-to-br from-indigo-600 via-violet-600 to-sky-600 text-white p-10 sm:p-14 text-center space-y-5 shadow-xl">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-medium">
            <Users className="h-3.5 w-3.5" /> Built for teams &amp; solo founders
          </div>
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight">
            Ready to launch your first AI agent?
          </h2>
          <p className="text-white/85 max-w-xl mx-auto text-sm sm:text-base">
            Create an account, connect your keys, and deploy a fully branded,
            knowledge-grounded chatbot in under 5 minutes.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Button
              asChild
              size="lg"
              className="bg-white text-indigo-700 hover:bg-slate-100"
            >
              <Link href="/signup">
                Create Free Account
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t py-8 mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-muted-foreground">
          <div className="flex items-center gap-2 font-semibold text-foreground">
            <Sparkles className="h-4 w-4 text-primary" />
            AgentForge
          </div>
          <p>Next.js App Router • Firebase Auth • Supabase pgvector • Google Gemini</p>
        </div>
      </footer>
    </div>
  );
}
