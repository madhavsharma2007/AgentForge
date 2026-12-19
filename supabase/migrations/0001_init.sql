-- ============================================================
-- AgentForge Initial Database Schema
-- Run in Supabase SQL Editor (Migration 0001)
-- ============================================================

create extension if not exists "pgcrypto";
create extension if not exists "vector";

-- 1. USERS (synced from Firebase Auth)
create table if not exists public.users (
  id text primary key, -- Firebase UID
  email text not null unique,
  name text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. WORKSPACES
create table if not exists public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  owner_id text not null references public.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. WORKSPACE MEMBERS (RBAC: owner, admin, editor, viewer)
create table if not exists public.workspace_members (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id text references public.users(id) on delete cascade,
  email text not null,
  role text not null check (role in ('owner', 'admin', 'editor', 'viewer')),
  status text not null default 'active' check (status in ('active', 'invited')),
  invited_at timestamptz default now(),
  created_at timestamptz not null default now(),
  unique(workspace_id, email)
);
create index if not exists idx_workspace_members_user on public.workspace_members(user_id);
create index if not exists idx_workspace_members_email on public.workspace_members(lower(email));

-- 4. AGENTS
create table if not exists public.agents (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  slug text not null unique,
  name text not null,
  description text not null default '',
  system_prompt text not null default '',
  personality text not null default 'friendly' check (personality in ('friendly', 'professional', 'funny', 'strict')),
  status text not null default 'active' check (status in ('active', 'draft', 'paused')),
  avatar_type text not null default 'icon' check (avatar_type in ('icon', 'image')),
  avatar_icon text not null default 'Bot',
  avatar_color text not null default '#6366f1',
  avatar_url text,
  starter_questions jsonb not null default '[]'::jsonb,
  theme jsonb not null default '{
    "primaryColor": "#6366f1",
    "backgroundColor": "#ffffff",
    "userBubbleColor": "#6366f1",
    "botBubbleColor": "#f1f5f9",
    "textColor": "#0f172a",
    "welcomeMessage": "Hi! How can I help you today?",
    "bubblePosition": "bottom-right",
    "launcherLabel": "Chat with us",
    "allowedDomains": []
  }'::jsonb,
  business_hours jsonb not null default '{
    "enabled": false,
    "timezone": "Asia/Kolkata",
    "start": "09:00",
    "end": "18:00",
    "days": [1, 2, 3, 4, 5]
  }'::jsonb,
  offline_message text not null default 'We are currently outside business hours. Leave your contact details and we will get back to you soon!',
  lead_config jsonb not null default '{
    "enabled": true,
    "promptAfterMessages": 2,
    "fields": [
      {"key": "name", "label": "Full Name", "type": "text", "required": true},
      {"key": "email", "label": "Email", "type": "email", "required": true},
      {"key": "phone", "label": "Phone Number", "type": "tel", "required": false}
    ]
  }'::jsonb,
  guardrails jsonb not null default '{
    "allowedTopics": [],
    "blockedWords": [],
    "refusalMessage": "I can only help with questions related to this business and my trained knowledge base.",
    "promptInjectionProtection": true,
    "neverRevealSystemPrompt": true
  }'::jsonb,
  rate_limit_per_min int not null default 20 check (rate_limit_per_min between 1 and 200),
  telegram_bot_token_enc text,
  telegram_webhook_secret text,
  telegram_bot_username text,
  is_published boolean not null default false,
  created_by text references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_agents_workspace on public.agents(workspace_id);
create index if not exists idx_agents_slug on public.agents(slug);

-- 5. AGENT PROMPT VERSIONS
create table if not exists public.agent_prompt_versions (
  id uuid primary key default gen_random_uuid(),
  agent_id uuid not null references public.agents(id) on delete cascade,
  version_number int not null,
  system_prompt text not null,
  note text not null default 'Prompt updated',
  created_by text references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  unique(agent_id, version_number)
);
create index if not exists idx_prompt_versions_agent on public.agent_prompt_versions(agent_id, version_number desc);

-- 6. KNOWLEDGE SOURCES
create table if not exists public.knowledge_sources (
  id uuid primary key default gen_random_uuid(),
  agent_id uuid not null references public.agents(id) on delete cascade,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  type text not null check (type in ('pdf', 'docx', 'txt', 'text', 'url', 'faq')),
  title text not null,
  file_path text,
  file_size int,
  source_url text,
  raw_content text,
  status text not null default 'processing' check (status in ('processing', 'ready', 'failed')),
  error_message text,
  chunk_count int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_knowledge_sources_agent on public.knowledge_sources(agent_id);

-- 7. CHUNKS (pgvector, 768 dims for Gemini text-embedding-004)
create table if not exists public.chunks (
  id uuid primary key default gen_random_uuid(),
  agent_id uuid not null references public.agents(id) on delete cascade,
  source_id uuid not null references public.knowledge_sources(id) on delete cascade,
  content text not null,
  page_number int,
  chunk_index int not null default 0,
  metadata jsonb not null default '{}'::jsonb,
  embedding vector(768),
  created_at timestamptz not null default now()
);
create index if not exists idx_chunks_agent on public.chunks(agent_id);
create index if not exists idx_chunks_source on public.chunks(source_id);
create index if not exists idx_chunks_embedding on public.chunks using hnsw (embedding vector_cosine_ops);

-- 8. CONVERSATIONS
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  agent_id uuid not null references public.agents(id) on delete cascade,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  channel text not null default 'playground' check (channel in ('playground', 'public', 'widget', 'telegram')),
  visitor_id text,
  language text not null default 'en',
  started_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_conversations_agent on public.conversations(agent_id, updated_at desc);
create index if not exists idx_conversations_workspace on public.conversations(workspace_id, started_at desc);

-- 9. MESSAGES
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  agent_id uuid not null references public.agents(id) on delete cascade,
  role text not null check (role in ('user', 'assistant', 'system')),
  content text not null,
  citations jsonb not null default '[]'::jsonb,
  language text not null default 'en',
  response_time_ms int,
  created_at timestamptz not null default now()
);
create index if not exists idx_messages_conversation on public.messages(conversation_id, created_at asc);
create index if not exists idx_messages_agent on public.messages(agent_id, created_at desc);

-- 10. FEEDBACK
create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.messages(id) on delete cascade,
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  agent_id uuid not null references public.agents(id) on delete cascade,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  rating text not null check (rating in ('up', 'down')),
  comment text,
  created_at timestamptz not null default now(),
  unique(message_id)
);
create index if not exists idx_feedback_workspace on public.feedback(workspace_id, created_at desc);

-- 11. LEADS
create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  agent_id uuid not null references public.agents(id) on delete cascade,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  conversation_id uuid references public.conversations(id) on delete set null,
  name text,
  email text,
  phone text,
  custom_fields jsonb not null default '{}'::jsonb,
  source_channel text not null default 'public',
  created_at timestamptz not null default now()
);
create index if not exists idx_leads_workspace on public.leads(workspace_id, created_at desc);

-- 12. UNANSWERED QUESTIONS
create table if not exists public.unanswered_questions (
  id uuid primary key default gen_random_uuid(),
  agent_id uuid not null references public.agents(id) on delete cascade,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  conversation_id uuid references public.conversations(id) on delete set null,
  question text not null,
  status text not null default 'open' check (status in ('open', 'resolved', 'ignored')),
  faq_source_id uuid references public.knowledge_sources(id) on delete set null,
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
create index if not exists idx_unanswered_workspace on public.unanswered_questions(workspace_id, status, created_at desc);

-- 13. MARKETPLACE LISTINGS (never contains private docs or chunks!)
create table if not exists public.marketplace_listings (
  id uuid primary key default gen_random_uuid(),
  agent_id uuid not null unique references public.agents(id) on delete cascade,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  publisher_id text references public.users(id) on delete set null,
  title text not null,
  description text not null default '',
  category text not null default 'General',
  tags text[] not null default '{}',
  avatar_type text not null default 'icon',
  avatar_icon text not null default 'Bot',
  avatar_color text not null default '#6366f1',
  avatar_url text,
  system_prompt text not null,
  personality text not null default 'friendly',
  starter_questions jsonb not null default '[]'::jsonb,
  theme jsonb not null default '{}'::jsonb,
  clone_count int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_marketplace_category on public.marketplace_listings(category, clone_count desc);

-- 14. HANDOFF REQUESTS (persists even when email provider is unconfigured)
create table if not exists public.handoff_requests (
  id uuid primary key default gen_random_uuid(),
  agent_id uuid not null references public.agents(id) on delete cascade,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  conversation_id uuid references public.conversations(id) on delete set null,
  reason text not null default 'User requested a human agent',
  visitor_contact text,
  transcript jsonb not null default '[]'::jsonb,
  email_sent boolean not null default false,
  status text not null default 'open' check (status in ('open', 'resolved')),
  notes text,
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
create index if not exists idx_handoffs_workspace on public.handoff_requests(workspace_id, status, created_at desc);

-- Lock down direct anon/authenticated access (all access goes via service_role in Next.js API routes)
alter table public.users enable row level security;
alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.agents enable row level security;
alter table public.agent_prompt_versions enable row level security;
alter table public.knowledge_sources enable row level security;
alter table public.chunks enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.feedback enable row level security;
alter table public.leads enable row level security;
alter table public.unanswered_questions enable row level security;
alter table public.marketplace_listings enable row level security;
alter table public.handoff_requests enable row level security;
