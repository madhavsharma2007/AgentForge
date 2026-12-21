# AgentForge — Product Requirements Document (PRD)

| Field | Value |
| :--- | :--- |
| **Product Name** | AgentForge — AI Agent Builder Platform |
| **Version** | 1.1 (Core SaaS + Interactive ParticleAgent Landing Page) |
| **Status** | Implemented & Build-Verified |
| **Repository** | `madhavsharma2007/AgentForge` |
| **Deploy Target** | Vercel (Next.js 14 App Router) |
| **Designer** | Madhav Sharma |
| **Last Updated** | 2026-12-21 |

---

## 1. Executive Summary

**AgentForge** is a multi-tenant SaaS platform that enables businesses, agencies, and solo founders to design, train, customize, and deploy specialized AI chatbots (**agents**) without writing code. A built-in conversational architect (**Master AI**) interviews the business owner and drafts the complete agent configuration. Owners then ground the agent in their own private knowledge sources (PDFs, DOCX, TXT, pasted FAQs, and websites) using isolated vector search (`pgvector`), customize the chat widget theme, and deploy simultaneously across a **website widget**, a **public share link**, and **Telegram**.

The landing page opens with an interactive WebGL **ParticleAgent** hero figure layered over the **`AGENT FORGE`** display wordmark, allowing visitors to preview 12 live agent states (Idle, Listening, Thinking, Voice, Research, Review, Analyse, Reading, Speaking, Streaming, Error, Asleep) before signing up.

---

## 2. Problem Statement

Small and mid-sized businesses (clinics, restaurants, schools, gyms, salons, real estate agencies, e-commerce stores, SaaS teams) face three recurring problems with customer support and lead qualification:

1. **Prompt engineering & setup friction**: Most chatbot platforms drop non-technical owners into a blank system-prompt box with little guidance.
2. **Hallucinations & data leakage**: Generic LLMs invent prices, timings, or policies — or mix knowledge between bots.
3. **Fragmented channels & languages**: Customers in markets like India switch fluidly between **English**, **Hindi (Devanagari)**, and **Hinglish (Romanized Hindi)**, and expect support on websites, shareable links, and messaging apps like Telegram — plus a clean way to reach a human when stuck.

AgentForge solves all three in one unified, secure platform.

---

## 3. Product Vision & Goals

### 3.1 Vision
Make production-grade, knowledge-grounded, multilingual AI customer assistants launchable by any business in under 5 minutes.

### 3.2 Primary Goals
- **G1 — Effortless Creation**: Go from a plain-language business description to a configured agent via Master AI or 8 ready-made industry templates.
- **G2 — Trustworthy Grounding**: Ensure agents answer strictly from their own indexed documents with visible source citations (title + page number), and gracefully escalate when information is missing.
- **G3 — Omnichannel Reach**: Deploy the same agent brain to a CSS-isolated website `<script>` widget, a standalone `/a/[slug]` public page, and Telegram bots.
- **G4 — Continuous Improvement Loop**: Automatically capture unanswered questions and turn owner answers into live embedded FAQs in one click.
- **G5 — Conversion & Retention**: Support in-chat lead capture, CSV exports, human handoff escalation, business-hours offline mode, and usage analytics.
- **G6 — Enterprise-Minded Security**: Server-side Firebase token verification, workspace RBAC, private service-role DB access, AES-256-GCM bot token encryption, rate limiting, and per-agent guardrails.
- **G7 — Memorable First Impression**: Deliver a lightweight, zero-3D-library WebGL start page showcasing AgentForge's live AI agent states while respecting `prefers-reduced-motion`.

### 3.3 Non-Goals (Out of Scope for v1.1)
- Billing, subscription tiers, and payment gateway integration (Stripe/Razorpay).
- Live real-time human-to-visitor chat console (handoffs escalate via email and persistent dashboard queue).
- Fine-tuning custom LLM weights (grounding is achieved purely via RAG + prompt versioning).
- WhatsApp Business API and Instagram DM integrations (future roadmap).
- Multi-region distributed Redis rate limiting (uses in-memory sliding window for v1.1; noted in `SETUP.md`).

---

## 4. Target Users & Personas

| Persona | Profile | Primary Need | Key Features Used |
| :--- | :--- | :--- | :--- |
| **Small Business Owner ("Priya")** | Runs a dental clinic, salon, or restaurant; non-technical | Wants 24/7 FAQ replies in English/Hinglish and appointment leads | Master AI, Templates, PDF upload, Public link, Lead capture, Business hours |
| **Agency / SaaS Ops Manager ("Rohan")** | Manages multiple client brands and support teammates | Needs isolated workspaces, role permissions, prompt rollback, and embed widgets | Multi-workspace, RBAC team invites, Prompt versions & diff, Allowed domains, Analytics |
| **Developer / Power User ("Aarav")** | Integrates bots into existing web apps and Telegram | Wants lightweight CSS-isolated embed scripts, guardrails, and clean CSV logs | Shadow DOM widget, Telegram Bot webhook, Safety guardrails, Rate limiting, Logs export |
| **End Visitor / Customer** | Visits a business website, public link, or Telegram bot | Fast, accurate, cited answers in their preferred language (or voice) | Multilingual chat, Voice STT/TTS, Starter chips, Feedback thumbs, Human handoff |

---

## 5. Functional Requirements

### A. Authentication, Workspaces & RBAC
| ID | Requirement | Acceptance Criteria |
| :--- | :--- | :--- |
| **FR-A1** | Email/password & Google authentication | Users can sign up, sign in, and sign out via Firebase Auth (`/login`, `/signup`). Protected dashboard routes redirect unauthenticated users to `/login` when Firebase is configured. |
| **FR-A2** | Server-side identity verification | Every authenticated API route verifies the Firebase ID token via `firebase-admin` Bearer header and upserts the user record in `users`. |
| **FR-A3** | Automatic default workspace | First-time authenticated users automatically receive a personal workspace with `owner` role. |
| **FR-A4** | Multi-workspace & Team Invites | Users can create/switch workspaces and invite teammates by email with role `admin`, `editor`, or `viewer`. Pending invites auto-activate when the invitee signs in with the matching email. |
| **FR-A5** | API-enforced RBAC | Hierarchy `owner > admin > editor > viewer` is checked server-side on every workspace/agent operation. |

### B. Master AI & Agent Creation
| ID | Requirement | Acceptance Criteria |
| :--- | :--- | :--- |
| **FR-B1** | Master AI conversational builder | At `/dashboard/master-ai`, user describes their business; Master AI asks 2–4 concise follow-up questions and returns structured JSON draft (`name`, `description`, `personality`, `system_prompt`, `starter_questions`, `welcome_message`, `avatar_icon`, `avatar_color`). |
| **FR-B2** | Manual agent form | At `/dashboard/agents/new`, users create agents with name, description, system prompt, personality (`friendly`, `professional`, `funny`, `strict`), avatar, and up to 8 starter questions. |
| **FR-B3** | Avatar picker | 36 curated Lucide icons + 16-color palette + custom image upload (`PNG`, `JPEG`, `WebP`, `GIF` up to 5 MB) in Supabase Storage `avatars` bucket. |
| **FR-B4** | Prompt templates | 8 ready-made templates: Restaurant, Clinic, School, E-commerce, Gym, Salon, Real Estate, and SaaS — previewable and one-click clonable. |
| **FR-B5** | Prompt version history | Every `system_prompt` edit auto-saves an incremented row in `agent_prompt_versions` with line-by-line diff (`diffLines`) and one-click rollback. |
| **FR-B6** | Agent dashboard cards | Avatar, name, status badge (`active`, `draft`, `paused`), personality, source/chat counts, and `Test`, `Edit`, `Embed`, `Duplicate`, `Delete` actions. |

### C. Knowledge Base (RAG)
| ID | Requirement | Acceptance Criteria |
| :--- | :--- | :--- |
| **FR-C1** | Multi-format ingestion | Supports `PDF`, `DOCX`, `TXT`/`MD` (≤15 MB), pasted raw text, FAQs, and website URLs (SSRF-safe scraping via `cheerio`). |
| **FR-C2** | Extraction, chunking & embedding | Preserves PDF `page_number`, chunks at ~800 chars with 120-char overlap (capped at 150 chunks/source), embeds with Gemini `text-embedding-004` (768-d), stores in `chunks` tagged by `agent_id`. |
| **FR-C3** | Source lifecycle management | Shows `processing`, `ready`, or `failed` status, error message, chunk count, file size; supports delete and reprocess. |
| **FR-C4** | Strict per-agent isolation | `match_chunks` RPC filters strictly by `match_agent_id` and `ks.status = 'ready'`. |
| **FR-C5** | Polite fallback & unanswered capture | Logs unanswerable questions into `unanswered_questions` and politely offers human handoff in the user's language. |
| **FR-C6** | Source citations | Deduplicated citation chips displaying source title and page number. |

### D. Chat Experience
| ID | Requirement | Acceptance Criteria |
| :--- | :--- | :--- |
| **FR-D1** | Streaming chat playground | Real-time SSE token streaming inside `/dashboard/agents/[id]?tab=chat`, starter chips, history, and clear chat. |
| **FR-D2** | Auto language detection | Detects `en`, `hi` (Devanagari), or `hinglish` (Romanized Hindi) and instructs Gemini to reply accordingly. |
| **FR-D3** | Voice input & output | Toggleable Web Speech API STT & TTS with graceful fallback notices. |
| **FR-D4** | Feedback collection | Thumbs up/down on every assistant reply with optional comment on negative feedback. |
| **FR-D5** | Business hours & offline mode | Timezone-aware schedule (including overnight windows); outside hours shows offline message and lead form. |

### E. Leads & Human Handoff
| ID | Requirement | Acceptance Criteria |
| :--- | :--- | :--- |
| **FR-E1** | Configurable lead capture | Per-agent toggle, prompt threshold, and dynamic fields (`name`, `email`, `phone`, custom fields). |
| **FR-E2** | Leads table & CSV export | `/dashboard/leads` with search, delete, and CSV download (`/api/leads/export`). |
| **FR-E3** | Human handoff workflow | Triggered by button or intent phrase; persists in `handoff_requests`, emails owner via Resend/SMTP if configured, and surfaces in `/dashboard/handoffs`. |

### F. Deployment & Sharing
| ID | Requirement | Acceptance Criteria |
| :--- | :--- | :--- |
| **FR-F1** | Embeddable `<script>` widget | `/api/widget/[slug]/script` mounts a Shadow DOM floating bubble and themed `/embed/[slug]` iframe. |
| **FR-F2** | Public share link | Standalone mobile-ready chat at `/a/[slug]` without exposing `system_prompt` or secrets. |
| **FR-F3** | Theme editor & live preview | Colors, welcome message, launcher label, bubble position, and `allowedDomains` allowlist. |
| **FR-F4** | Telegram Bot integration | Validates `@BotFather` token via `getMe`, encrypts with AES-256-GCM, registers webhook on HTTPS, supports disconnect. |

### G. Analytics & Insights
| ID | Requirement | Acceptance Criteria |
| :--- | :--- | :--- |
| **FR-G1** | Analytics dashboard | 5 KPI cards, daily usage area chart, language split bar chart, top 8 questions (7/14/30/90 days). |
| **FR-G2** | Unanswered → Add to FAQ | One-click **Add to FAQ** embeds the owner's answer into `pgvector` and marks the question `resolved`. |
| **FR-G3** | Conversation logs & CSV export | Search, language/feedback/date filters, transcript modal, and CSV export (`/api/logs/export`). |

### H. Marketplace
| ID | Requirement | Acceptance Criteria |
| :--- | :--- | :--- |
| **FR-H1** | Privacy-safe publishing | Copies blueprint fields only — never `knowledge_sources`, `chunks`, `leads`, or `conversations`. |
| **FR-H2** | Browse, preview & clone | Search, category filter, prompt preview modal, and clone into active workspace. |

### I. Safety, Security & Resilience
| ID | Requirement | Acceptance Criteria |
| :--- | :--- | :--- |
| **FR-I1** | Per-agent guardrails | Allowed topics, blocked words, refusal message, prompt-injection defense, and system-prompt leak guard. |
| **FR-I2** | Abuse & input protection | Sliding-window rate limiting, Zod validation, file type/size caps, SSRF blocking, and allowed-domain checks. |
| **FR-I3** | Graceful missing-key fallback | HTTP `503 MISSING_CONFIG` responses + UI `ConfigBanner` instead of crashes. |

### J. Start Page & Brand Experience
| ID | Requirement | Acceptance Criteria |
| :--- | :--- | :--- |
| **FR-J1** | Interactive ParticleAgent hero | Renders plain-WebGL faceless particle bust (`src/components/ui/particle-agent.tsx`) centered over giant **`AGENT FORGE`** display typography with cursor tracking in `idle` mode. |
| **FR-J2** | Live state switcher | 12 accessible radio buttons (`Idle`, `Listening`, `Thinking`, `Voice`, `Research`, `Review`, `Analyse`, `Reading`, `Speaking`, `Streaming`, `Error`, `Asleep`) cross-fade particle shader states smoothly and display state notes. |
| **FR-J3** | Reduced motion & mobile responsiveness | Respects `prefers-reduced-motion`, lowers particle count on viewports `< 640px`, pauses animation loop offscreen via `IntersectionObserver`, and scales cleanly down to mobile screens. |
| **FR-J4** | Footer attribution | Landing page footer credits **`Designed by Madhav Sharma`**. |

---

## 6. Non-Functional Requirements (NFRs)

| Category | Requirement | Target / Implementation |
| :--- | :--- | :--- |
| **Performance** | Fast initial render & streaming | SSE token streaming (`gemini-2.0-flash`), HNSW index on `chunks.embedding`, landing page JS `16.7 kB` route bundle (zero 3D library overhead). |
| **Accessibility** | Inclusive animation & controls | `prefers-reduced-motion` static frame fallback, ARIA `radiogroup`/`radio` semantics on state controls, light/dark theme toggle. |
| **Security** | Zero secret leakage | Server-only `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, Firebase Admin credentials, and AES-256-GCM Telegram tokens. |
| **Isolation** | Tenant & Agent isolation | Workspace membership verified on every private route; `match_chunks` scoped to `match_agent_id`; RLS enabled with no `anon` policies. |
| **Maintainability** | Strict typing & clean build | TypeScript `strict: true`, zero ESLint errors/warnings, modular `src/lib/*` services. |

---

## 7. Success Metrics (KPIs)

- **Activation**: % of signed-up users who create an agent AND upload ≥1 ready knowledge source within 15 minutes.
- **Time-to-First-Agent**: Median time from signup to first published agent (target: < 5 min).
- **Grounded Answer Rate**: `1 - (unanswered_questions / total_user_messages)` (target: > 85%).
- **Customer Satisfaction**: Thumbs-up ratio (`up / (up + down)`) (target: ≥ 80%).
- **Lead Conversion**: Leads captured per 100 public/widget conversations.
- **Landing Engagement**: % of visitors interacting with the ParticleAgent state switcher or clicking a hero CTA.

---

## 8. Key Risks & Mitigations

| Risk | Impact | Mitigation |
| :--- | :--- | :--- |
| Prompt injection / system prompt leak | Medium–High | Input regex filter + system security clause + output leak guard. |
| Hallucinated business facts | High | Strict RAG prompt framing + `match_threshold` filtering + `[[UNANSWERED]]` marker + citations. |
| WebGL unavailable on older browsers | Low | `createFigure()` returns `null` safely; `"AGENT FORGE"` wordmark, CTAs, and state bar remain fully usable. |
| Missing API keys breaking onboarding | Medium | Structured `503 MISSING_CONFIG` + `/api/health` + UI `ConfigBanner`. |
| In-memory rate limit reset across serverless instances | Medium | Upgrade path to Upstash Redis documented in `SETUP.md`. |
| SSRF via website URL scraper | High | `isValidExternalUrl()` blocks non-HTTP(S), loopback, private ranges, `.local`, and `169.254.169.254`. |

---

## 9. Release Roadmap

- **v1.0**: Core AgentForge SaaS (Phases 0–9).
- **v1.1 (Current)**: Interactive WebGL `ParticleAgent` start page with `"AGENT FORGE"` backdrop wordmark and `"Designed by Madhav Sharma"` footer attribution, plus complete PRD/HLD/LLD documentation.
- **v1.2 (Near-term)**: Upstash Redis distributed rate limiting, Playwright E2E tests, and syncing live chat widget status with `ParticleAgent` states (`listening`, `thinking`, `speaking`, `error`).
- **v2.0 (Future)**: Billing/quotas (Stripe/Razorpay), WhatsApp Business channel, live agent takeover inbox, and scheduled website re-crawling.
