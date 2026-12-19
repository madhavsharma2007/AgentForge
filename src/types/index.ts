export type Role = "owner" | "admin" | "editor" | "viewer";
export type Personality = "friendly" | "professional" | "funny" | "strict";
export type AgentStatus = "active" | "draft" | "paused";
export type SourceType = "pdf" | "docx" | "txt" | "text" | "url" | "faq";
export type SourceStatus = "processing" | "ready" | "failed";
export type LanguageCode = "en" | "hi" | "hinglish";
export type ChatChannel = "playground" | "public" | "widget" | "telegram";

export interface AgentTheme {
  primaryColor: string;
  backgroundColor: string;
  userBubbleColor: string;
  botBubbleColor: string;
  textColor: string;
  welcomeMessage: string;
  bubblePosition: "bottom-right" | "bottom-left";
  launcherLabel: string;
  allowedDomains: string[];
}

export interface BusinessHours {
  enabled: boolean;
  timezone: string;
  start: string; // "HH:MM"
  end: string;   // "HH:MM"
  days: number[]; // 0=Sun..6=Sat
}

export interface LeadField {
  key: string;
  label: string;
  type: "text" | "email" | "tel" | "textarea";
  required: boolean;
}

export interface LeadConfig {
  enabled: boolean;
  promptAfterMessages: number;
  fields: LeadField[];
}

export interface Guardrails {
  allowedTopics: string[];
  blockedWords: string[];
  refusalMessage: string;
  promptInjectionProtection: boolean;
  neverRevealSystemPrompt: boolean;
}

export interface Citation {
  sourceId: string;
  title: string;
  type: string;
  pageNumber?: number | null;
  similarity?: number;
  excerpt?: string;
}

export interface Agent {
  id: string;
  workspace_id: string;
  slug: string;
  name: string;
  description: string;
  system_prompt: string;
  personality: Personality;
  status: AgentStatus;
  avatar_type: "icon" | "image";
  avatar_icon: string;
  avatar_color: string;
  avatar_url: string | null;
  starter_questions: string[];
  theme: AgentTheme;
  business_hours: BusinessHours;
  offline_message: string;
  lead_config: LeadConfig;
  guardrails: Guardrails;
  rate_limit_per_min: number;
  telegram_bot_username: string | null;
  telegram_connected?: boolean;
  is_published: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  knowledge_count?: number;
  conversation_count?: number;
}

export interface PromptVersion {
  id: string;
  agent_id: string;
  version_number: number;
  system_prompt: string;
  note: string;
  created_by: string | null;
  created_at: string;
}

export interface KnowledgeSource {
  id: string;
  agent_id: string;
  workspace_id: string;
  type: SourceType;
  title: string;
  file_path: string | null;
  file_size: number | null;
  source_url: string | null;
  raw_content: string | null;
  status: SourceStatus;
  error_message: string | null;
  chunk_count: number;
  created_at: string;
  updated_at: string;
}

export interface ChatMessage {
  id: string;
  conversation_id: string;
  agent_id: string;
  role: "user" | "assistant" | "system";
  content: string;
  citations: Citation[];
  language: LanguageCode;
  response_time_ms: number | null;
  created_at: string;
  feedback?: { rating: "up" | "down"; comment?: string | null } | null;
}

export interface Workspace {
  id: string;
  name: string;
  owner_id: string;
  role: Role;
  created_at: string;
  updated_at: string;
}

export interface WorkspaceMember {
  id: string;
  workspace_id: string;
  user_id: string | null;
  email: string;
  role: Role;
  status: "active" | "invited";
  invited_at: string | null;
  created_at: string;
  user?: { name: string | null; avatar_url: string | null } | null;
}

export interface Lead {
  id: string;
  agent_id: string;
  workspace_id: string;
  conversation_id: string | null;
  name: string | null;
  email: string | null;
  phone: string | null;
  custom_fields: Record<string, string>;
  source_channel: string;
  created_at: string;
  agent?: { name: string; slug: string } | null;
}

export interface UnansweredQuestion {
  id: string;
  agent_id: string;
  workspace_id: string;
  conversation_id: string | null;
  question: string;
  status: "open" | "resolved" | "ignored";
  faq_source_id: string | null;
  created_at: string;
  resolved_at: string | null;
  agent?: { name: string } | null;
}

export interface HandoffRequest {
  id: string;
  agent_id: string;
  workspace_id: string;
  conversation_id: string | null;
  reason: string;
  visitor_contact: string | null;
  transcript: Array<{ role: string; content: string; created_at?: string }>;
  email_sent: boolean;
  status: "open" | "resolved";
  notes: string | null;
  created_at: string;
  resolved_at: string | null;
  agent?: { name: string } | null;
}

export interface MarketplaceListing {
  id: string;
  agent_id: string;
  workspace_id: string;
  publisher_id: string | null;
  title: string;
  description: string;
  category: string;
  tags: string[];
  avatar_type: "icon" | "image";
  avatar_icon: string;
  avatar_color: string;
  avatar_url: string | null;
  system_prompt: string;
  personality: Personality;
  starter_questions: string[];
  theme: AgentTheme;
  clone_count: number;
  created_at: string;
  updated_at: string;
}

export interface ServiceStatus {
  firebaseClient: boolean;
  firebaseAdmin: boolean;
  supabase: boolean;
  gemini: boolean;
  email: boolean;
  encryption: boolean;
  missing: {
    firebaseClient: string[];
    firebaseAdmin: string[];
    supabase: string[];
    gemini: string[];
    email: string[];
    encryption: string[];
  };
}
