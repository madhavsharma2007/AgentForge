# AgentForge — Low-Level Design (LLD)

Detailed module-level specification mapped directly to the repository source files, SQL migrations, API contracts, WebGL shader engine, and core algorithms.

---

## 1. Repository Layout

```text
AgentForge/
├── supabase/migrations/
│   ├── 0001_init.sql                    # 14 tables, pgvector, HNSW index, RLS
│   └── 0002_rpc_and_storage.sql         # match_chunks RPC, triggers, storage buckets
├── docs/
│   ├── PRD.md                           # Product Requirements Document
│   ├── HLD.md                           # High-Level Design
│   └── LLD.md                           # Low-Level Design (this file)
├── src/
│   ├── types/index.ts                   # Shared TypeScript interfaces & unions
│   ├── lib/                             # Server & shared domain modules (18 files)
│   │   ├── api-client.ts                # Client fetch wrapper w/ Bearer + workspace headers
│   │   ├── auth-server.ts               # Firebase JWT verify, user upsert, RBAC checks
│   │   ├── avatar-icons.ts              # 36 Lucide icon names + 16 hex colors
│   │   ├── business-hours.ts            # Timezone-aware open/closed evaluator
│   │   ├── chat-engine.ts               # SSE streaming & single-shot RAG chat pipelines
│   │   ├── config.ts                    # ConfigError, HttpError, env checker, handleApiError
│   │   ├── crypto.ts                    # AES-256-GCM encrypt/decrypt + randomToken
│   │   ├── email.ts                     # Resend / Nodemailer SMTP notifier
│   │   ├── firebase-admin.ts            # Server Firebase Admin singleton initializer
│   │   ├── firebase-client.ts           # Nullable browser Firebase Auth initializer
│   │   ├── gemini.ts                    # Gemini chat, streaming & batch embeddings
│   │   ├── guardrails.ts                # Injection filter, blocked words, leak guard, handoff intent
│   │   ├── language.ts                  # EN / HI / Hinglish heuristic detector
│   │   ├── rag.ts                       # Extract, chunk, scrape, ingest, vector retrieve
│   │   ├── rate-limit.ts                # Sliding-window IP/slug rate limiter
│   │   ├── supabase-admin.ts            # Server-only service-role Supabase singleton
│   │   ├── templates.ts                 # 8 ready-made industry agent blueprints
│   │   └── utils.ts                     # cn, slugify, CSV export, SSRF URL check, defaults
│   ├── components/
│   │   ├── ui/                          # Radix/shadcn primitives + particle-agent.tsx
│   │   │   ├── button.tsx / card.tsx / controls.tsx / dialog.tsx / input.tsx
│   │   │   └── particle-agent.tsx       # Plain WebGL faceless particle bust component
│   │   ├── particle-agent-hero.tsx      # Start-page hero w/ "AGENT FORGE" behind animation
│   │   ├── auth-provider.tsx            # Firebase Auth React Context
│   │   ├── workspace-provider.tsx       # Active workspace & /api/health React Context
│   │   ├── providers.tsx                # ThemeProvider + AuthProvider + Toaster
│   │   ├── agent-avatar.tsx             # Dynamic Lucide icon or custom image avatar
│   │   ├── avatar-picker.tsx            # 36-icon + 16-color + image upload control
│   │   ├── chat-widget-ui.tsx           # Reusable SSE chat UI (voice, citations, feedback, lead, handoff)
│   │   ├── config-banner.tsx            # Missing env var setup alert component
│   │   ├── embed-telegram-panel.tsx     # Public link, script snippet, live theme editor, Telegram UI
│   │   ├── knowledge-panel.tsx          # File/URL/text uploader & source status table
│   │   ├── prompt-versions-panel.tsx    # Version list, diffLines viewer, rollback trigger
│   │   └── theme-toggle.tsx             # Light/dark toggle
│   └── app/
│       ├── layout.tsx / globals.css
│       ├── page.tsx                     # Start page (ParticleAgentHero + Features + Templates + Footer)
│       ├── login/page.tsx & signup/page.tsx
│       ├── a/[slug]/page.tsx            # Standalone public chat
│       ├── embed/[slug]/page.tsx        # Iframe chat surface
│       ├── dashboard/...                # Protected console pages (11 routes)
│       └── api/...                      # Server Route Handlers (39 endpoints)
├── next.config.mjs / tailwind.config.ts / tsconfig.json
└── .env.example / README.md / SETUP.md / ASSUMPTIONS.md / PROGRESS.md
```

---

## 2. Database Schema Reference

Defined in `supabase/migrations/0001_init.sql` and `0002_rpc_and_storage.sql`. Extensions: `pgcrypto`, `vector`.

| Table | Primary Key | Key Columns & Constraints | Indexes |
| :--- | :--- | :--- | :--- |
| `users` | `id text` (Firebase UID) | `email text unique not null`, `name`, `avatar_url` | PK, unique `email` |
| `workspaces` | `id uuid` | `name`, `owner_id fk -> users(id) cascade` | PK |
| `workspace_members` | `id uuid` | `workspace_id fk`, `user_id fk nullable`, `email`, `role check`, `status check`, `unique(workspace_id, email)` | `user_id`, `lower(email)` |
| `agents` | `id uuid` | `workspace_id fk`, `slug unique`, `name`, `description`, `system_prompt`, `personality`, `status`, avatar fields, `starter_questions`, `theme`, `business_hours`, `offline_message`, `lead_config`, `guardrails`, `rate_limit_per_min (1..200)`, `telegram_bot_token_enc`, `telegram_webhook_secret`, `telegram_bot_username`, `is_published`, `created_by` | `workspace_id`, `slug` |
| `agent_prompt_versions` | `id uuid` | `agent_id fk`, `version_number int`, `system_prompt`, `note`, `unique(agent_id, version_number)` | `(agent_id, version_number desc)` |
| `knowledge_sources` | `id uuid` | `agent_id fk`, `workspace_id fk`, `type`, `title`, `file_path`, `file_size`, `source_url`, `raw_content`, `status`, `error_message`, `chunk_count` | `agent_id` |
| `chunks` | `id uuid` | `agent_id fk`, `source_id fk`, `content`, `page_number`, `chunk_index`, `metadata`, `embedding vector(768)` | `agent_id`, `source_id`, HNSW `vector_cosine_ops` |
| `conversations` | `id uuid` | `agent_id fk`, `workspace_id fk`, `channel`, `visitor_id`, `language` | `(agent_id, updated_at desc)`, `(workspace_id, started_at desc)` |
| `messages` | `id uuid` | `conversation_id fk`, `agent_id fk`, `role`, `content`, `citations`, `language`, `response_time_ms` | `(conversation_id, created_at asc)`, `(agent_id, created_at desc)` |
| `feedback` | `id uuid` | `message_id fk unique`, `conversation_id fk`, `agent_id fk`, `workspace_id fk`, `rating`, `comment` | `(workspace_id, created_at desc)` |
| `leads` | `id uuid` | `agent_id fk`, `workspace_id fk`, `conversation_id fk set null`, `name`, `email`, `phone`, `custom_fields`, `source_channel` | `(workspace_id, created_at desc)` |
| `unanswered_questions` | `id uuid` | `agent_id fk`, `workspace_id fk`, `conversation_id fk set null`, `question`, `status`, `faq_source_id fk`, `resolved_at` | `(workspace_id, status, created_at desc)` |
| `marketplace_listings` | `id uuid` | `agent_id fk unique`, `workspace_id fk`, `publisher_id fk`, `title`, `description`, `category`, `tags text[]`, avatar fields, `system_prompt`, `personality`, `starter_questions`, `theme`, `clone_count` | `(category, clone_count desc)` |
| `handoff_requests` | `id uuid` | `agent_id fk`, `workspace_id fk`, `conversation_id fk set null`, `reason`, `visitor_contact`, `transcript`, `email_sent`, `status`, `notes`, `resolved_at` | `(workspace_id, status, created_at desc)` |

### RPC & Storage
- `match_chunks(query_embedding vector(768), match_agent_id uuid, match_threshold float default 0.35, match_count int default 6)`
- Storage buckets: `knowledge-files` (private, 15 MB), `avatars` (public, 5 MB).
- RLS enabled on all 14 tables with zero `anon`/`authenticated` policies.

---

## 3. Complete API Contract Specification (39 Endpoints)

- **Auth**: `Authorization: Bearer <firebase_id_token>`, optional `x-workspace-id` header or `?workspaceId=`.
- **RBAC**: `viewer (1) < editor (2) < admin (3) < owner (4)`.
- **Errors**: `400` validation, `401` missing/invalid JWT, `403` unauthorized role/paused/disallowed domain, `404` not found, `429` rate limit (`Retry-After`), `503` `{ code: "MISSING_CONFIG", service, missing }`.

| Domain | Endpoints | Auth / Role |
| :--- | :--- | :--- |
| **Health** | `GET /api/health` | Public |
| **Workspaces** | `GET/POST /api/workspaces`, `GET/PATCH/DELETE /api/workspaces/[id]`, `POST /api/workspaces/[id]/members`, `PATCH/DELETE /api/workspaces/[id]/members/[memberId]` | Auth / `viewer` / `admin` / `owner` |
| **Agents** | `GET/POST /api/agents`, `GET/PATCH/DELETE /api/agents/[id]`, `POST /api/agents/[id]/duplicate`, `POST /api/agents/[id]/avatar`, `GET /api/agents/[id]/versions`, `POST /api/agents/[id]/versions/[versionId]/rollback` | `viewer` / `editor` / `admin` |
| **Knowledge** | `GET/POST /api/agents/[id]/knowledge`, `DELETE /api/agents/[id]/knowledge/[sourceId]`, `POST /api/agents/[id]/knowledge/[sourceId]/reprocess` | `viewer` / `editor` |
| **Playground Chat** | `POST /api/agents/[id]/chat` | `viewer` (SSE) |
| **Master AI** | `POST /api/master-ai` | Auth (JSON mode) |
| **Public / Widget** | `GET /api/public/agents/[slug]`, `POST /api/public/agents/[slug]/chat`, `POST /api/public/agents/[slug]/feedback`, `POST /api/public/agents/[slug]/leads`, `POST /api/public/agents/[slug]/handoff`, `GET /api/widget/[slug]/script` | Public (RL + Domain check on chat) |
| **Telegram** | `POST/DELETE /api/agents/[id]/telegram`, `POST /api/telegram/webhook/[agentId]` | `admin` / Webhook Secret Header |
| **Analytics & Ops** | `GET /api/analytics`, `GET /api/unanswered`, `POST /api/unanswered/[id]/faq`, `PATCH/DELETE /api/unanswered/[id]`, `GET /api/logs`, `GET /api/logs/[conversationId]`, `GET /api/logs/export`, `GET /api/leads`, `DELETE /api/leads/[id]`, `GET /api/leads/export`, `GET /api/handoffs`, `PATCH /api/handoffs/[id]` | `viewer` / `editor` |
| **Marketplace** | `GET /api/marketplace`, `POST /api/marketplace/publish`, `POST /api/marketplace/[id]/clone` | Public / `admin` / `editor` |

---

## 4. Core Module & Algorithm Designs

### 4.1 ParticleAgent WebGL Engine (`src/components/ui/particle-agent.tsx`)
- **Zero-dependency WebGL 1.0**: Single `gl.POINTS` draw call with premultiplied alpha (`gl.ONE, gl.ONE_MINUS_SRC_ALPHA`), `alpha: true`, and transparent clear color.
- **Particle Budget**:
  - Bust surface: `30,000` points on mobile (`< 640px`), `70,000` on desktop (`>= 640px`).
  - Eyes feature: `2,400` points (`aKind = 1`), halo ring: `18,000` points (`aKind = 2`), two arms + hands: `2 × (3,600 + 5,000) = 17,200` points (`aKind = 3, 4`).
- **Procedural Geometry (`buildBust`, `buildEyes`)**: Surface-area CDF sampling using seeded `mulberry` PRNG over superellipse cross-sections (`section(y)`) merged via `smoothMax()` with finite-difference outward normals for rim + key + bounce shading.
- **CPU Spring Physics**: Each particle has stiffness `14..40` and exponential damping `exp(-dt * 7)`, creating the dust-assembly arrival effect on mount.
- **GPU State Cross-Fading**: 12 exported states (`idle`, `listening`, `thinking`, `voice`, `research`, `review`, `analyse`, `reading`, `speaking`, `streaming`, `error`, `asleep`) cross-fade smoothly via shader weight uniforms and `POSE` head yaw/pitch/roll targets.
- **Transparent Background Override**: If `className` includes a Tailwind `bg-*` utility (e.g., `bg-transparent`), the root wrapper omits `bg-black` so `ParticleAgentHero` can render the **`AGENT FORGE`** wordmark behind the canvas.
- **Accessibility & Performance**: Uses `useSyncExternalStore` on `(prefers-reduced-motion: reduce)` to render static settled frames without an animation loop, and `IntersectionObserver` to pause `requestAnimationFrame` when offscreen.

### 4.2 ParticleAgent Hero (`src/components/particle-agent-hero.tsx`)
- `z-0`: Radial indigo ambient glow + giant responsive **`AGENT FORGE`** gradient wordmark (`clamp(3.25rem, 14vw, 13.5rem)`).
- `z-10`: `<ParticleAgent state={state} className="absolute inset-0 z-10 h-full w-full bg-transparent" />`.
- `z-20`: Top tech badge, bottom tagline, `Start Building Free` / `Open Dashboard` CTAs, and accessible `role="radiogroup"` 12-state switcher pill bar with active note.

### 4.3 RAG Pipeline (`src/lib/rag.ts`)
- `CHUNK_SIZE = 800`, `CHUNK_OVERLAP = 120`, cap `150` chunks/source, insert batch size `50`, default retrieval `matchCount = 6`, `matchThreshold = 0.30` (chat) / `0.32` (default).
- `pdf-parse` custom `pagerender` callback preserves `pageNumber: pageIndex + 1`; `mammoth` extracts DOCX; `cheerio` strips script/style/nav/footer/header after SSRF check and 15s timeout.
- Citations deduplicated by `${source_id}:${page_number ?? "na"}`.

### 4.4 Streaming Chat Engine (`src/lib/chat-engine.ts`)
- SSE events: `meta`, `token`, `done`, `error`.
- Pipeline: `detectLanguage()` → save user msg → check business hours (public/widget) → `checkInputGuardrails()` → `detectHandoffIntent()` → `match_chunks` → polite fallback + `unanswered_questions` insert if empty → Gemini stream w/ `[[UNANSWERED]]` prefix buffer → `sanitizeOutputForPromptLeak()` → persist assistant msg & `response_time_ms`.

### 4.5 Guardrails, Language, Crypto, Rate Limit & Business Hours
- **`guardrails.ts`**: 10 injection regexes, case-insensitive blocked words, 80-char system-prompt leak guard, handoff intent regexes.
- **`language.ts`**: Devanagari Unicode block (`U+0900–U+097F`) → `hi`, ~70 Hinglish markers → `hinglish`, default → `en`.
- **`crypto.ts`**: `AES-256-GCM` keyed via `SHA-256(ENCRYPTION_SECRET)` with fresh 12-byte IV (`iv:tag:ciphertext`).
- **`rate-limit.ts`**: In-memory sliding window over 60s buckets with periodic `.unref()` cleanup.
- **`business-hours.ts`**: `Intl.DateTimeFormat` IANA timezone evaluation supporting overnight windows.
- **`auth-server.ts`**: Verifies Firebase JWT, upserts `users`, auto-claims `status = 'invited'` rows, enforces `owner > admin > editor > viewer`.

---

## 5. Frontend State & Providers

- **`AuthProvider`**: Firebase `onIdTokenChanged`, token getter, Google + email/password auth helpers.
- **`WorkspaceProvider`**: Loads `/api/health` and `/api/workspaces`, persists active workspace in `localStorage`.
- **`ChatWidgetUI`**: Shared SSE client across Playground, `/a/[slug]`, and `/embed/[slug]` with Web Speech API STT/TTS, inline lead form, human handoff form, and thumbs feedback.
- **`AgentDetailPage`**: 8-tab workbench (`settings`, `knowledge`, `chat`, `versions`, `embed`, `leads`, `safety`, `publish`).

---

## 6. Environment Variables Matrix

| Variable | Scope | Required | Used By |
| :--- | :--- | :--- | :--- |
| `NEXT_PUBLIC_APP_URL` | Public | Yes | `utils.ts`, `embed-telegram-panel.tsx`, `telegram/route.ts` |
| `NEXT_PUBLIC_FIREBASE_*` (6 vars) | Public | Yes | `firebase-client.ts` |
| `FIREBASE_SERVICE_ACCOUNT_JSON` **or** 3 individual `FIREBASE_*` vars | Server | Yes | `firebase-admin.ts` |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Server | Yes | `supabase-admin.ts` |
| `GEMINI_API_KEY` (+ optional `GEMINI_CHAT_MODEL`, `GEMINI_EMBEDDING_MODEL`) | Server | Yes | `gemini.ts` |
| `ENCRYPTION_SECRET` (min 16 chars, recommend 32+) | Server | For Telegram | `crypto.ts` |
| `RESEND_API_KEY` or `SMTP_HOST`/`PORT`/`USER`/`PASS` + `EMAIL_FROM` | Server | Optional | `email.ts` |
