-- ============================================================
-- AgentForge Vector Search RPC & Storage Buckets
-- Run in Supabase SQL Editor (Migration 0002)
-- ============================================================

-- Vector similarity search strictly scoped to a single agent_id
create or replace function public.match_chunks(
  query_embedding vector(768),
  match_agent_id uuid,
  match_threshold float default 0.35,
  match_count int default 6
)
returns table (
  id uuid,
  source_id uuid,
  source_title text,
  source_type text,
  content text,
  page_number int,
  similarity float
)
language sql stable
as $$
  select
    c.id,
    c.source_id,
    ks.title as source_title,
    ks.type as source_type,
    c.content,
    c.page_number,
    1 - (c.embedding <=> query_embedding) as similarity
  from public.chunks c
  join public.knowledge_sources ks on ks.id = c.source_id
  where c.agent_id = match_agent_id
    and ks.status = 'ready'
    and c.embedding is not null
    and 1 - (c.embedding <=> query_embedding) > match_threshold
  order by c.embedding <=> query_embedding
  limit match_count;
$$;

-- Updated-at trigger helper
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_users_updated_at on public.users;
create trigger trg_users_updated_at before update on public.users
for each row execute function public.set_updated_at();

drop trigger if exists trg_workspaces_updated_at on public.workspaces;
create trigger trg_workspaces_updated_at before update on public.workspaces
for each row execute function public.set_updated_at();

drop trigger if exists trg_agents_updated_at on public.agents;
create trigger trg_agents_updated_at before update on public.agents
for each row execute function public.set_updated_at();

drop trigger if exists trg_knowledge_sources_updated_at on public.knowledge_sources;
create trigger trg_knowledge_sources_updated_at before update on public.knowledge_sources
for each row execute function public.set_updated_at();

drop trigger if exists trg_conversations_updated_at on public.conversations;
create trigger trg_conversations_updated_at before update on public.conversations
for each row execute function public.set_updated_at();

drop trigger if exists trg_marketplace_updated_at on public.marketplace_listings;
create trigger trg_marketplace_updated_at before update on public.marketplace_listings
for each row execute function public.set_updated_at();

-- Storage buckets (safe idempotent insert)
insert into storage.buckets (id, name, public, file_size_limit)
values
  ('knowledge-files', 'knowledge-files', false, 15728640),
  ('avatars', 'avatars', true, 5242880)
on conflict (id) do nothing;
