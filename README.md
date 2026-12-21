<div align="center">

# ⚡ AgentForge

### **Forge custom AI agents that actually know your business.**

*Describe your business to Master AI. Drop in your PDFs & websites. Customize the vibe. Ship everywhere — website widget, public link, or Telegram — in minutes.*

<p>
  <img src="https://img.shields.io/badge/Next.js-14_App_Router-000000?style=for-the-badge&logo=nextdotjs&logoColor=white" alt="Next.js 14" />
  <img src="https://img.shields.io/badge/TypeScript-Strict-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Supabase-pgvector_RAG-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white" alt="Supabase pgvector" />
  <img src="https://img.shields.io/badge/Firebase-Auth-FFCA28?style=for-the-badge&logo=firebase&logoColor=black" alt="Firebase Auth" />
  <img src="https://img.shields.io/badge/Google_Gemini-AI_%26_Embeddings-4285F4?style=for-the-badge&logo=googlegemini&logoColor=white" alt="Google Gemini" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-UI-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white" alt="Tailwind CSS" />
</p>

[Features](#-what-makes-agentforge-different) • [Architecture](#-how-it-works) • [Channels](#-deploy-anywhere) • [Quick Start](#-quick-start) • [PRD](./docs/PRD.md) • [HLD](./docs/HLD.md) • [LLD](./docs/LLD.md) • [Setup Guide](./SETUP.md)

</div>

---

## 🎯 Why AgentForge?

Most "chat with your docs" starters stop at a toy textarea. **AgentForge** is built like a real multi-tenant SaaS:

- **One Master AI** interviews you like a product strategist and drafts your agent automatically.
- **Strict, isolated RAG** ensures every bot answers *only* from its own documents — and cites the source + page number.
- **Zero-crash local experience** — even before you add API keys, the app boots cleanly and tells you exactly what to add in `.env.local`.
- **Self-healing knowledge** — when an agent doesn't know an answer, it logs the gap so you can turn it into live vector knowledge with **one click**.

---

## ✨ What Makes AgentForge Different

| Capability | What You Get |
| :--- | :--- |
| 🧠 **Master AI Builder** | Describe your business in plain English, Hindi, or Hinglish. Master AI asks 2–4 smart follow-up questions and generates an editable name, system prompt, personality, avatar, and starter questions. |
| 🎨 **Agent Studio & Templates** | Full CRUD, **36 Lucide icons + 16 colors + custom image upload**, **8 ready-made templates** (Restaurant, Clinic, School, E-commerce, Gym, Salon, Real Estate, SaaS), and automatic **prompt version history with line-by-line diff & one-click rollback**. |
| 📚 **Private RAG Pipeline** | Ingest **PDF** (with page numbers), **DOCX**, **TXT**, pasted text/FAQs, or **website URLs** (SSRF-safe scraping). Content is split into ~800-char overlapping chunks, embedded via Gemini `text-embedding-004`, and stored in `pgvector` strictly tagged by `agent_id`. |
| 🌍 **EN / HI / Hinglish + Voice** | Auto-detects the visitor's language and replies naturally in **English, Hindi, or Hinglish**, with toggleable **Speech-to-Text** and **Text-to-Speech** powered by the Web Speech API. |
| 🧲 **Leads & Human Handoff** | Configurable in-chat lead capture forms, searchable leads table + **CSV export**, and human handoff queue with transcript capture (emails via **Resend / SMTP**, and always persists in the dashboard even without email keys). |
| ⏰ **Business Hours Mode** | Set timezone, active days, and working hours. Outside those hours, visitors automatically see your offline message and contact form. |
| 📊 **Analytics & Self-Healing FAQs** | Total chats, messages, daily usage & language split charts (`recharts`), feedback score, average response time, top questions, searchable **conversation logs + CSV export**, and **Unanswered Questions → Add to FAQ**. |
| 🏪 **Agent Marketplace** | Publish your agent blueprint (prompt, avatar, theme — **never private documents or leads**), browse community listings, preview prompts, and clone into your workspace. |
| **🌌 Interactive ParticleAgent Hero** | Plain-WebGL faceless particle bust layered in front of giant **`AGENT FORGE`** typography with cursor tracking and 12 live states (Idle, Listening, Thinking, Voice, Research, Review, Analyse, Reading, Speaking, Streaming, Error, Asleep). |
| 👥 **Teams & Workspaces** | Multi-workspace switcher, email invites, and server-enforced RBAC roles: `Owner`, `Admin`, `Editor`, `Viewer`. |

---

## 🧩 How It Works

```mermaid
flowchart LR
    A[User describes business] --> B[Master AI Interview]
    B --> C[Draft Agent + Prompt v1]
    C --> D[Upload PDFs / DOCX / URLs]
    D --> E["Chunk (~800 chars) + Gemini Embed"]
    E --> F[(Supabase pgvector<br/>isolated per agent_id)]

    G[Visitor Message] --> H{Guardrails +<br/>Business Hours}
    H -->|Blocked| I[Custom Refusal]
    H -->|Allowed| J[Language Detect<br/>EN / HI / Hinglish]
    J --> K[match_chunks RPC]
    F --> K
    K -->|No match| L["Polite fallback +<br/>Log to Unanswered"]
    K -->|Relevant chunks| M[Gemini Streaming SSE<br/>+ Source Citations]

    L --> N[One-click Add to FAQ]
    N --> E
```

---

## 🚀 Deploy Anywhere

Pick one channel — or run all three at once from the same agent brain:

- **🌐 Embeddable Website Widget** — Drop a single `<script>` tag before `</body>`. Mounted inside a **Shadow DOM + iframe** so your host site's CSS never breaks it (and it never breaks your site). Includes live theme preview, bubble position control, and an allowed-domains allowlist.
  ```html
  <script src="https://your-domain.com/api/widget/your-agent-slug/script" async></script>
  ```
- **🔗 Standalone Public Link** — Share `/a/[agent-slug]` anywhere (bio links, WhatsApp, QR codes, emails).
- **✈️ Telegram Bot** — Paste your `@BotFather` token in the agent's dashboard. Tokens are encrypted at rest with **AES-256-GCM**, webhooks are registered automatically, and replies include source citations.

---

## 🔐 Security & Guardrails

Every layer is locked down by default:

- **Server-only database access**: All Supabase queries run inside Next.js API routes using `SUPABASE_SERVICE_ROLE_KEY`. Row-Level Security (RLS) is enabled with no `anon` access policies.
- **Verified identity on every route**: `firebase-admin` verifies Firebase ID tokens and checks workspace membership + RBAC role before returning or mutating data.
- **Per-agent AI guardrails**: Prompt-injection detector, blocked words list, allowed topics restriction, custom refusal message, and output scanning to prevent system-prompt leaks.
- **Abuse protection**: Sliding-window rate limiting on public chat/widget/lead/handoff endpoints, strict Zod input validation, SSRF blocking for URL scraping, and file type/size caps.
- **Safe Marketplace privacy**: Publishing strips out all knowledge sources, vector chunks, conversations, and leads.

---

## 🗄️ Database Schema (14 Tables)

All migrations live in [`supabase/migrations/`](./supabase/migrations):

`users` • `workspaces` • `workspace_members` • `agents` • `agent_prompt_versions` • `knowledge_sources` • `chunks` *(pgvector 768-d + HNSW)* • `conversations` • `messages` • `feedback` • `leads` • `unanswered_questions` • `marketplace_listings` • `handoff_requests`

---

## 🏁 Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables
cp .env.example .env.local

# 3. Start the dev server
npm run dev
```

Open **http://localhost:3000** to launch AgentForge.

> **Tip:** No API keys yet? You can still run `npm run dev` right away — AgentForge degrades gracefully and shows clear setup banners for any missing keys in `.env.local`.

### Scripts

| Command | Purpose |
| :--- | :--- |
| `npm run dev` | Start local development server |
| `npm run typecheck` | Run strict TypeScript check (`tsc --noEmit`) |
| `npm run lint` | Run ESLint across the codebase |
| `npm run build` | Build production bundle for Vercel |

---

## 📖 Project Documentation

- 📋 **[PRD.md](./docs/PRD.md)** — Product Requirements Document (personas, functional requirements A–J, NFRs, KPIs, roadmap).
- 🏗️ **[HLD.md](./docs/HLD.md)** — High-Level Design (context, layered architecture, hero layering, ER diagram, core flows, security).
- ⚙️ **[LLD.md](./docs/LLD.md)** — Low-Level Design (schema reference, all 39 API contracts, WebGL shader engine, RAG & guardrail algorithms).
- 🔑 **[SETUP.md](./SETUP.md)** — Step-by-step manual guide for Firebase, Supabase SQL migrations, Gemini API, Telegram, Email, and Vercel deployment.
- 🧭 **[ASSUMPTIONS.md](./ASSUMPTIONS.md)** — Key architectural choices and security decisions.
- ✅ **[PROGRESS.md](./PROGRESS.md)** — Complete phase-by-phase build log and verification summary.
- 🔐 **[.env.example](./.env.example)** — All environment variables explained.

---

<div align="center">

**Built with precision using Next.js 14 • Firebase • Supabase pgvector • Google Gemini • WebGL**

**Designed by Madhav Sharma**

*Star ⭐ the repo if you're forging your own AI agents!*

</div>
