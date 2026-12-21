# AgentForge — High-Level Design (HLD)

| Field | Value |
| :--- | :--- |
| **System** | AgentForge — Multi-Tenant AI Agent Builder SaaS |
| **Architecture Style** | Full-Stack Serverless Modular Monolith (Next.js 14 App Router) |
| **Auth** | Firebase Authentication + `firebase-admin` JWT Verification |
| **Primary Data Store** | Supabase Postgres with `pgvector` (768-dim HNSW index) |
| **Object Storage** | Supabase Storage (`knowledge-files` private, `avatars` public) |
| **AI Provider** | Google Gemini API (`gemini-2.0-flash`, `text-embedding-004`) |
| **Hero Rendering** | Plain WebGL 1.0 Particle Engine (`ParticleAgent`, zero 3D libraries) |
| **Hosting Target** | Vercel |
| **Last Updated** | 2026-12-21 |

---

## 1. System Context Diagram

```mermaid
flowchart TB
    Owner["Business Owner / Team Member"]
    Visitor["Website / Public Link Visitor"]
    HostSite["External Customer Website"]
    TGUser["Telegram User"]

    subgraph Platform["AgentForge Platform (Next.js 14 on Vercel)"]
        Landing["Landing Page + ParticleAgent WebGL Hero"]
        UI["Web Dashboard & Public Chat UI"]
        API["Server-Side API Routes (Route Handlers)"]
        WidgetJS["Shadow DOM Widget Script"]
    end

    Firebase["Firebase Auth (Identity & JWT)"]
    Supabase["Supabase Postgres + pgvector + Storage"]
    Gemini["Google Gemini API (Chat & Embeddings)"]
    Telegram["Telegram Bot API"]
    Email["Resend / SMTP Email Service"]
    TargetWeb["External Websites (URL Scraper)"]

    Visitor --> Landing
    Owner --> UI
    Visitor --> UI
    HostSite --> WidgetJS
    WidgetJS --> UI
    TGUser --> Telegram
    Telegram -->|Webhook POST| API

    UI -->|Firebase Client SDK| Firebase
    UI -->|HTTPS + Bearer ID Token| API
    API -->|Verify JWT| Firebase
    API -->|Service Role Key| Supabase
    API -->|Embed & Stream| Gemini
    API -->|setWebhook / sendMessage| Telegram
    API -->|Handoff & Invite Emails| Email
    API -->|SSRF-Checked Fetch| TargetWeb
```

---

## 2. Layered Application Architecture

AgentForge uses a 4-layer architecture inside a single Next.js 14 App Router repository:

1. **Presentation Layer (`src/app/**/page.tsx`, `src/components/*`)**
   - Public landing experience (`src/app/page.tsx`) with `ParticleAgentHero` (`src/components/particle-agent-hero.tsx`) rendering the transparent WebGL `ParticleAgent` canvas (`src/components/ui/particle-agent.tsx`) above the `"AGENT FORGE"` display typography.
   - Authenticated dashboard and standalone `/a/[slug]` + `/embed/[slug]` views styled with Tailwind CSS and Radix UI primitives.
   - Manages auth session (`AuthProvider`), active workspace state (`WorkspaceProvider`), dark/light theme (`next-themes`), toast notifications (`sonner`), and SSE stream rendering (`ChatWidgetUI`).
   - Holds **zero** backend secrets; accesses data exclusively via `/api/*`.

2. **API / Controller Layer (`src/app/api/**/route.ts`)**
   - Thin Next.js Route Handlers handling HTTP parsing, Zod schema validation, auth (`requireAuth`), RBAC (`requireWorkspaceAccess` / `requireAgentAccess`), rate limiting, and error formatting (`handleApiError`).

3. **Domain / Service Layer (`src/lib/*`)**
   - `auth-server.ts`, `chat-engine.ts`, `rag.ts`, `guardrails.ts`, `language.ts`, `business-hours.ts`, `crypto.ts`, `rate-limit.ts`, `email.ts`, `gemini.ts`, `config.ts`, `templates.ts`, `avatar-icons.ts`, `utils.ts`.

4. **Infrastructure & Data Layer**
   - **Supabase Postgres + `pgvector`**: 14 relational tables + `match_chunks` RPC.
   - **Supabase Storage**: `knowledge-files` (private docs) and `avatars` (public images).
   - **External APIs**: Firebase Admin SDK, Google Gemini SDK, Telegram Bot API, Resend/Nodemailer.

---

## 3. Landing Page Visual Layering Architecture

```mermaid
flowchart TB
    subgraph Hero["ParticleAgentHero (min-h: calc(100vh - 4rem), bg-black)"]
        Glow["Ambient Radial Glow (z-0, pointer-events-none)"]
        Text["AGENT FORGE Display Wordmark (z-0, gradient text, select-none)"]
        Canvas["ParticleAgent Transparent WebGL Canvas (z-10, bg-transparent)"]
        Controls["Top Badge, CTAs & 12-State Radio Switcher (z-20, backdrop-blur)"]
    end

    Glow --> Text
    Text --> Canvas
    Canvas --> Controls
```

- Because the WebGL context uses `alpha: true`, `premultipliedAlpha: true`, and `gl.clearColor(0, 0, 0, 0)`, passing `bg-transparent` to `<ParticleAgent />` lets the **`AGENT FORGE`** display typography appear directly behind the glowing particle silhouette.
- An `IntersectionObserver` pauses the `requestAnimationFrame` loop whenever the hero scrolls out of view, keeping CPU/GPU usage minimal while browsing the Features/Templates sections below.

---

## 4. Data Architecture (Entity-Relationship Diagram)

All database access is restricted to `SUPABASE_SERVICE_ROLE_KEY`. Row-Level Security (RLS) is enabled across all 14 tables with zero `anon` policies.

```mermaid
erDiagram
    USERS ||--o{ WORKSPACES : owns
    USERS ||--o{ WORKSPACE_MEMBERS : joins
    WORKSPACES ||--o{ WORKSPACE_MEMBERS : has
    WORKSPACES ||--o{ AGENTS : contains
    AGENTS ||--o{ AGENT_PROMPT_VERSIONS : versions
    AGENTS ||--o{ KNOWLEDGE_SOURCES : trained_on
    KNOWLEDGE_SOURCES ||--o{ CHUNKS : splits_into
    AGENTS ||--o{ CHUNKS : isolates
    AGENTS ||--o{ CONVERSATIONS : handles
    CONVERSATIONS ||--o{ MESSAGES : contains
    MESSAGES ||--o| FEEDBACK : rated_by
    AGENTS ||--o{ LEADS : captures
    CONVERSATIONS ||--o{ LEADS : sources
    AGENTS ||--o{ UNANSWERED_QUESTIONS : logs
    KNOWLEDGE_SOURCES ||--o| UNANSWERED_QUESTIONS : resolves
    AGENTS ||--o{ HANDOFF_REQUESTS : escalates
    CONVERSATIONS ||--o{ HANDOFF_REQUESTS : attaches
    AGENTS ||--o| MARKETPLACE_LISTINGS : publishes

    USERS {
        text id PK "Firebase UID"
        text email UK
        text name
        text avatar_url
    }
    WORKSPACES {
        uuid id PK
        text name
        text owner_id FK
    }
    WORKSPACE_MEMBERS {
        uuid id PK
        uuid workspace_id FK
        text user_id FK
        text email
        text role "owner|admin|editor|viewer"
        text status "active|invited"
    }
    AGENTS {
        uuid id PK
        uuid workspace_id FK
        text slug UK
        text name
        text system_prompt
        text personality
        text status
        jsonb theme
        jsonb business_hours
        jsonb lead_config
        jsonb guardrails
        int rate_limit_per_min
        text telegram_bot_token_enc
        boolean is_published
    }
    CHUNKS {
        uuid id PK
        uuid agent_id FK
        uuid source_id FK
        text content
        int page_number
        vector embedding "vector(768)"
    }
    KNOWLEDGE_SOURCES {
        uuid id PK
        uuid agent_id FK
        text type "pdf|docx|txt|text|url|faq"
        text status "processing|ready|failed"
        int chunk_count
    }
    CONVERSATIONS {
        uuid id PK
        uuid agent_id FK
        text channel "playground|public|widget|telegram"
        text language "en|hi|hinglish"
    }
    MESSAGES {
        uuid id PK
        uuid conversation_id FK
        text role "user|assistant|system"
        text content
        jsonb citations
        int response_time_ms
    }
    MARKETPLACE_LISTINGS {
        uuid id PK
        uuid agent_id UK
        text title
        text category
        text system_prompt
        int clone_count
    }
```

### Multi-Tenancy & Isolation Strategy
- **Tenant boundary**: Every workspace-owned table carries `workspace_id` with cascading deletes from `workspaces`.
- **Agent knowledge boundary**: `chunks` stores both `agent_id` and `source_id`, and `match_chunks` enforces `where c.agent_id = match_agent_id and ks.status = 'ready'`.
- **Marketplace boundary**: `marketplace_listings` is a separate snapshot table that never references `knowledge_sources`, `chunks`, `conversations`, or `leads`.

---

## 5. Core End-to-End Flows

### 5.1 Authenticated Request & RBAC Flow

```mermaid
sequenceDiagram
    participant C as Dashboard Client
    participant FB as Firebase Auth
    participant API as Next.js API Route
    participant Auth as auth-server.ts
    participant DB as Supabase (Service Role)

    C->>FB: Sign in (Google / Email)
    FB-->>C: Firebase ID Token (JWT)
    C->>API: Request + Authorization Bearer JWT
    API->>Auth: requireWorkspaceAccess / requireAgentAccess
    Auth->>FB: verifyIdToken(JWT) via firebase-admin
    FB-->>Auth: Decoded uid, email, name
    Auth->>DB: Upsert users + auto-claim invited memberships
    Auth->>DB: Query workspace_members(workspace_id, user_id, status='active')
    alt Member missing or role below required
        Auth-->>API: Throw HttpError(403)
        API-->>C: 403 Forbidden
    else Authorized
        Auth-->>API: Return { user, workspaceId, role }
        API->>DB: Execute scoped query
        API-->>C: 200 JSON Response
    end
```

### 5.2 Knowledge Base Ingestion (RAG Pipeline)

```mermaid
flowchart LR
    U["Upload PDF/DOCX/TXT, URL, Text, or FAQ"] --> V["Validate Type, Size (15 MB), SSRF"]
    V --> S["Optional Upload to knowledge-files Bucket"]
    S --> R["Create knowledge_sources Row (status: processing)"]
    R --> E["Extract Text Segments + Page Numbers"]
    E --> C["Chunk (~800 chars, 120 overlap, max 150 chunks)"]
    C --> M["Batch Embed via Gemini text-embedding-004 (768-d)"]
    M --> W["Delete old source chunks + Insert batches of 50"]
    W --> OK["Update status: ready + chunk_count"]
    E -.->|On Error| ERR["Update status: failed + error_message"]
    M -.->|On Error| ERR
```

### 5.3 Streaming Chat & Self-Healing Unanswered Flow

```mermaid
sequenceDiagram
    participant V as Visitor / Owner UI
    participant API as Chat Route Handler
    participant CE as chat-engine.ts
    participant DB as Supabase pgvector
    participant G as Gemini Streaming API

    V->>API: POST /chat { message, conversationId }
    API->>API: Origin check + Rate limit check (public)
    API->>CE: runAgentChatSSE()
    CE->>CE: detectLanguage() (en / hi / hinglish)
    CE->>DB: Ensure conversation + save user message
    CE-->>V: SSE event: meta { conversationId, language }

    alt Outside business hours (non-playground)
        CE-->>V: SSE token (offlineMessage) + done (suggestLead: true)
    else Blocked by input guardrails
        CE-->>V: SSE token (refusalMessage) + done (blocked: true)
    else Allowed
        CE->>DB: RPC match_chunks(embedding, agent_id, 0.30, 6)
        alt No chunks & not greeting/handoff
            CE->>DB: Insert unanswered_questions (status: open)
            CE-->>V: SSE polite fallback + done (unanswered: true, suggestHandoff: true)
        else Chunks retrieved
            CE->>G: sendMessageStream(grounded prompt + history)
            G-->>CE: Token stream
            CE->>CE: Detect [[UNANSWERED]] prefix + prompt leak check
            CE-->>V: SSE event: token (incremental chunks)
            CE->>DB: Save assistant message + citations + response_time_ms
            CE-->>V: SSE event: done { messageId, citations, suggestHandoff }
        end
    end
```

### 5.4 Embeddable Widget Isolation Architecture

```mermaid
flowchart LR
    Host["Third-Party Website"] -->|Loads async script| Script["GET /api/widget/[slug]/script"]
    Script -->|Creates host div| Shadow["Open Shadow DOM (Isolated CSS)"]
    Shadow --> Button["Floating Launcher Button (Themed)"]
    Shadow --> Panel["Toggleable Panel"]
    Panel --> Iframe["iframe src=/embed/[slug]"]
    Iframe -->|POST SSE| PubAPI["/api/public/agents/[slug]/chat"]
```

### 5.5 Telegram Bot Webhook Flow
1. Admin pastes `@BotFather` token in `/dashboard/agents/[id]?tab=embed`.
2. Server validates token against Telegram `getMe`, encrypts with AES-256-GCM, generates `telegram_webhook_secret`, and calls `setWebhook` (on HTTPS deployments).
3. Incoming Telegram updates hit `POST /api/telegram/webhook/[agentId]`, verifying `x-telegram-bot-api-secret-token`, checking rate limit, reusing the latest Telegram conversation for `tg:<chatId>`, calling `runAgentChatOnce()`, and replying via `sendMessage`.

---

## 6. Security Architecture

| Threat | Control | Location |
| :--- | :--- | :--- |
| Unauthorized API access | Firebase ID token verification on all private routes | `src/lib/auth-server.ts` |
| Cross-tenant data leak | Mandatory `workspace_members` lookup & scoping; RLS locked down | `src/lib/auth-server.ts`, `0001_init.sql` |
| Database key exposure | `SUPABASE_SERVICE_ROLE_KEY` server-only | `src/lib/supabase-admin.ts` |
| Prompt injection & leaks | Input regex filter + system security clause + output sanitizer | `src/lib/guardrails.ts` |
| Telegram token exposure | AES-256-GCM authenticated encryption at rest; omitted from GET payloads | `src/lib/crypto.ts`, `agents/[id]/route.ts` |
| Unauthorized widget embedding | Optional `allowedDomains` Origin/Referer check | `public/agents/[slug]/chat/route.ts` |
| SSRF during URL scraping | Blocks non-HTTP(S), localhost, RFC-1918 private IPs, `.local`, `169.254.169.254` | `src/lib/utils.ts`, `src/lib/rag.ts` |
| API abuse | Sliding-window IP+slug rate limiter | `src/lib/rate-limit.ts` |
| Malicious uploads | MIME/extension allowlist + 5 MB avatar / 15 MB doc caps | `avatar/route.ts`, `knowledge/route.ts` |

---

## 7. Graceful Degradation & Deployment Topology

- **Missing-key fallback**: `GET /api/health` exposes readiness flags without secret values; `ConfigError` returns HTTP `503 MISSING_CONFIG`; email fallback persists handoffs in `handoff_requests`.
- **WebGL fallback**: `ParticleAgent` cleanly returns `null` if WebGL context creation fails, leaving the wordmark, CTAs, and navigation fully functional.
- **Vercel topology**: Static pages (`/`, `/login`, `/signup`, `/dashboard/*`) served via Edge CDN; dynamic API handlers and `/a/[slug]` + `/embed/[slug]` run as serverless functions with `serverComponentsExternalPackages: ["pdf-parse", "mammoth", "firebase-admin"]`.
