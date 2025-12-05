import { supabase } from './supabaseClient.ts';
import { SourceMaterial, DigitalTwinProfile, GeneratedContent, FeedbackEntry, WebhookConfig, ApiKey, WebhookLog } from '../types.ts';

// --- Intelligent Schema Capability Cache ---
const dbConfig = {
  // Columns Capability
  hasProfileId: true,      // history.profile_id 지원 여부
  hasDeepAnalysis: true,   // profiles.deep_analysis 지원 여부
  
  // Data Type Capability
  useIsoDate: false,        // Default to False (Epoch BigInt)
  
  // State
  isInitialized: false
};

// --- CORE SCHEMA DEFINITION (For Debugging/Setup) ---
const CORE_SCHEMA_SQL = `
-- [Supabase SQL Editor에서 실행] 

-- 1. Profiles (사용자 페르소나)
create table if not exists public.profiles (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) not null,
  name text,
  tone text[],
  keywords text[],
  sentence_structure text,
  target_audience text,
  analysis_raw text,
  deep_analysis jsonb,
  analyzed_at bigint,
  created_at bigint
);

-- 2. Sources (지식/스타일 소스)
create table if not exists public.sources (
  id text primary key,
  user_id uuid references auth.users(id) not null,
  title text,
  content text,
  type text,
  category text,
  date_added bigint,
  last_modified bigint,
  metadata jsonb
);

-- 3. History (생성 기록)
create table if not exists public.history (
  id text primary key,
  user_id uuid references auth.users(id) not null,
  original_topic text,
  content_type text,
  content text,
  created_at bigint,
  profile_id uuid
);

-- 4. Feedback (피드백)
create table if not exists public.feedback (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id),
  user_email text,
  responses jsonb,
  created_at bigint
);

-- 5. Connect Suite (New)
create table if not exists public.webhooks (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) not null,
  url text,
  is_active boolean default false,
  events text[],
  last_triggered_at bigint,
  status text
);

create table if not exists public.webhook_logs (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) not null,
  webhook_id uuid references public.webhooks(id),
  event text,
  status int, 
  payload jsonb,
  error_message text,
  created_at bigint default (extract(epoch from now()) * 1000)::bigint
);

create table if not exists public.api_keys (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) not null,
  label text,
  key_prefix text, -- Only store first 8 chars for display
  key_hash text,   -- Store hashed key for verification (not plaintext)
  created_at bigint,
  last_used_at bigint
);

-- 6. RLS (보안 정책) 활성화 및 설정
alter table public.profiles enable row level security;
alter table public.sources enable row level security;
alter table public.history enable row level security;
alter table public.feedback enable row level security;
alter table public.webhooks enable row level security;
alter table public.webhook_logs enable row level security;
alter table public.api_keys enable row level security;

-- 정책 생성 (중복 방지 로직 필요시 drop 후 create)
create policy "Users can manage own profiles" on public.profiles for all using (auth.uid() = user_id);
create policy "Users can manage own sources" on public.sources for all using (auth.uid() = user_id);
create policy "Users can manage own history" on public.history for all using (auth.uid() = user_id);
create policy "Users can insert feedback" on public.feedback for insert with check (true);
create policy "Users can manage own webhooks" on public.webhooks for all using (auth.uid() = user_id);
create policy "Users can see own webhook logs" on public.webhook_logs for select using (auth.uid() = user_id);
create policy "Users can insert own webhook logs" on public.webhook_logs for insert with check (auth.uid() = user_id);
create policy "Users can manage own api_keys" on public.api_keys for all using (auth.uid() = user_id);
`;

// --- Helper: Payload Sanitizer ---
const sanitizePayload = (table: string, payload: any) => {
  const cleanPayload = { ...payload };

  if (table === 'history' && !dbConfig.hasProfileId) {
    delete cleanPayload.profile_id;
  }
  if (table === 'profiles' && !dbConfig.hasDeepAnalysis) {
    delete cleanPayload.deep_analysis;
  }

  const dateFields = ['created_at', 'updated_at', 'analyzed_at', 'date_added', 'last_modified', 'last_triggered_at', 'last_used_at'];
  
  dateFields.forEach(field => {
    if (cleanPayload[field] !== undefined && cleanPayload[field] !== null) {
      if (dbConfig.useIsoDate) {
        if (typeof cleanPayload[field] === 'number') {
          cleanPayload[field] = new Date(cleanPayload[field]).toISOString();
        }
      } else {
        if (typeof cleanPayload[field] === 'string') {
          cleanPayload[field] = new Date(cleanPayload[field]).getTime();
        }
      }
    }
  });

  return cleanPayload;
};

// --- Helper: Robust DB Operation Executor ---
const performDbOperation = async (
  operationType: 'INSERT' | 'UPDATE' | 'DELETE',
  table: string,
  payload: any,
  matchConditions?: Record<string, any>
): Promise<any> => {
  
  let currentPayload = sanitizePayload(table, payload);
  let attempts = 0;
  const maxAttempts = 3;

  while (attempts < maxAttempts) {
    try {
      let query = supabase.from(table);
      let result;

      if (operationType === 'INSERT') {
        result = await query.insert(currentPayload).select();
      } else if (operationType === 'UPDATE') {
        let updateQuery = query.update(currentPayload);
        if (matchConditions) {
          Object.entries(matchConditions).forEach(([key, value]) => {
            updateQuery = updateQuery.eq(key, value);
          });
        }
        result = await updateQuery.select();
      } else if (operationType === 'DELETE') {
        let deleteQuery = query.delete();
        if (matchConditions) {
          Object.entries(matchConditions).forEach(([key, value]) => {
            deleteQuery = deleteQuery.eq(key, value);
          });
        }
        result = await deleteQuery;
      }

      if (result && result.error) throw result.error;
      
      dbConfig.isInitialized = true;
      return result?.data;

    } catch (error: any) {
      attempts++;
      console.warn(`DB Operation Failed (${attempts}/${maxAttempts}): ${error.code} - ${error.message}`);

      // 0. Table Missing (42P01)
      if (error.code === '42P01' || (error.message?.includes('relation') && error.message?.includes('does not exist'))) {
         console.warn("%c⚠️ [DB 테이블 누락 감지] 아래 SQL을 복사하여 Supabase SQL Editor에서 실행하세요:", "color: #ff4b4b; font-weight: bold; font-size: 12px;");
         console.log(CORE_SCHEMA_SQL);
         if (attempts >= maxAttempts) throw new Error("DB 테이블이 없습니다. 개발자 도구 콘솔의 SQL을 실행해주세요.");
      }

      if (attempts >= maxAttempts) throw error; 

      let configChanged = false;

      // 1. Column Missing
      if (error.code === '42703' || error.code === 'PGRST204' || error.message?.includes('does not exist')) {
        if (table === 'history' && error.message?.includes('profile_id')) {
          dbConfig.hasProfileId = false;
          configChanged = true;
        }
        if (table === 'profiles' && error.message?.includes('deep_analysis')) {
          dbConfig.hasDeepAnalysis = false;
          configChanged = true;
        }
      }

      // 2. Type Mismatch
      if (error.code === '22008' || error.message?.includes('date/time field value out of range')) {
        if (!dbConfig.useIsoDate) {
           dbConfig.useIsoDate = true;
           configChanged = true;
        }
      } else if (error.code === '22P02' || error.message?.includes('invalid input syntax')) {
        dbConfig.useIsoDate = !dbConfig.useIsoDate;
        configChanged = true;
      }

      if (configChanged) {
        currentPayload = sanitizePayload(table, payload);
      }
    }
  }
};

/**
 * 1. SOURCES
 */
export const fetchSources = async (userId: string): Promise<SourceMaterial[]> => {
  const { data, error } = await supabase
    .from('sources')
    .select('*')
    .eq('user_id', userId)
    .order('date_added', { ascending: false });

  if (error) {
    console.error('Error fetching sources:', error);
    return [];
  }
  
  return data.map((item: any) => ({
    id: item.id,
    title: item.title,
    content: item.content,
    type: item.type,
    category: item.category,
    dateAdded: new Date(item.date_added).getTime(),
    lastModified: item.last_modified ? new Date(item.last_modified).getTime() : undefined,
    metadata: item.metadata
  }));
};

export const addSourceToDB = async (userId: string, source: SourceMaterial) => {
  const payload = {
    id: source.id,
    user_id: userId,
    title: source.title,
    content: source.content,
    type: source.type,
    category: source.category,
    date_added: source.dateAdded,
    last_modified: source.lastModified,
    metadata: source.metadata
  };
  await performDbOperation('INSERT', 'sources', payload);
};

export const updateSourceInDB = async (userId: string, source: SourceMaterial) => {
  const payload = {
    title: source.title,
    content: source.content,
    category: source.category,
    last_modified: Date.now(),
    metadata: source.metadata
  };
  await performDbOperation('UPDATE', 'sources', payload, { id: source.id, user_id: userId });
};

export const deleteSourcesFromDB = async (userId: string, ids: string[]) => {
  const { error } = await supabase.from('sources').delete().in('id', ids).eq('user_id', userId);
  if (error) throw error;
};

// --- ACTIVE LEARNING FEATURE ---
export const learnStyleFromContent = async (userId: string, profileId: string, content: string, topic: string): Promise<SourceMaterial> => {
  const newId = self.crypto.randomUUID ? self.crypto.randomUUID() : Date.now().toString();
  const newSource: SourceMaterial = {
    id: newId,
    title: `[Learned] ${topic.substring(0, 30)}${topic.length > 30 ? '...' : ''}`,
    content: content,
    type: 'text',
    category: 'STYLE',
    dateAdded: Date.now(),
    metadata: {
      profileId: profileId,
      isLearned: true,
      originalTopic: topic
    }
  };
  await addSourceToDB(userId, newSource);
  return newSource;
};

/**
 * 2. PROFILES
 */
export const fetchProfiles = async (userId: string): Promise<DigitalTwinProfile[]> => {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: true });

  if (error) {
    console.error('Error fetching profiles:', error);
    return [];
  }

  return data.map((item: any) => ({
    id: item.id,
    name: item.name || '기본 프로필',
    tone: item.tone || [],
    keywords: item.keywords || [],
    sentenceStructure: item.sentence_structure || '',
    targetAudience: item.target_audience || '',
    analysisRaw: item.analysis_raw || '',
    deepAnalysis: item.deep_analysis || undefined,
    analyzedAt: item.analyzed_at ? new Date(item.analyzed_at).getTime() : undefined
  }));
};

export const createProfileInDB = async (userId: string, name: string): Promise<DigitalTwinProfile> => {
  const payload = {
    user_id: userId,
    name: name,
    tone: [],
    keywords: [],
    created_at: Date.now()
  };
  const result = await performDbOperation('INSERT', 'profiles', payload);
  const data = result[0];
  return {
    id: data.id,
    name: data.name,
    tone: [],
    keywords: [],
    sentenceStructure: '',
    targetAudience: '',
    analysisRaw: '',
    analyzedAt: undefined
  };
};

export const saveProfileToDB = async (userId: string, profile: DigitalTwinProfile) => {
  if (!profile.id) throw new Error("Profile ID is missing.");
  const payload = {
    name: profile.name,
    tone: profile.tone,
    keywords: profile.keywords,
    sentence_structure: profile.sentenceStructure,
    target_audience: profile.targetAudience,
    analysis_raw: profile.analysisRaw,
    analyzed_at: profile.analyzedAt,
    deep_analysis: profile.deepAnalysis
  };
  await performDbOperation('UPDATE', 'profiles', payload, { id: profile.id, user_id: userId });
};

export const deleteProfileFromDB = async (userId: string, profileId: string) => {
  const { error } = await supabase.from('profiles').delete().eq('id', profileId).eq('user_id', userId);
  if (error) throw error;
};

/**
 * 3. HISTORY
 */
export const fetchHistory = async (userId: string): Promise<GeneratedContent[]> => {
  const { data, error } = await supabase
    .from('history')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error fetching history:', error);
    return [];
  }

  return data.map((item: any) => ({
    id: item.id,
    originalTopic: item.original_topic,
    contentType: item.content_type,
    content: item.content,
    createdAt: new Date(item.created_at).getTime(),
    profileId: item.profile_id
  }));
};

export const addHistoryToDB = async (userId: string, item: GeneratedContent) => {
  const payload = {
    id: item.id,
    user_id: userId,
    original_topic: item.originalTopic,
    content_type: item.contentType,
    content: item.content,
    created_at: item.createdAt,
    profile_id: item.profileId
  };
  await performDbOperation('INSERT', 'history', payload);
};

export const updateHistoryInDB = async (userId: string, item: GeneratedContent) => {
  const payload = { content: item.content };
  await performDbOperation('UPDATE', 'history', payload, { id: item.id, user_id: userId });
};

export const deleteHistoryFromDB = async (userId: string, id: string) => {
  const { error } = await supabase.from('history').delete().eq('id', id).eq('user_id', userId);
  if (error) throw error;
};

/**
 * 4. DATA RETENTION
 */
export const wipeUserData = async (userId: string) => {
  await supabase.from('profiles').delete().eq('user_id', userId);
  await supabase.from('sources').delete().eq('user_id', userId);
  await supabase.from('history').delete().eq('user_id', userId);
  await supabase.from('webhooks').delete().eq('user_id', userId);
  await supabase.from('api_keys').delete().eq('user_id', userId);
};

/**
 * 5. FEEDBACK
 */
export const submitFeedback = async (userId: string, feedbackData: any, userEmail?: string) => {
  const payload = {
    user_id: userId,
    user_email: userEmail,
    responses: { ...feedbackData, _email: userEmail },
    created_at: Date.now()
  };
  await performDbOperation('INSERT', 'feedback', payload);
};

export const fetchAllFeedback = async (): Promise<FeedbackEntry[]> => {
  const { data, error } = await supabase
    .from('feedback')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) return [];
  return data || [];
};

/**
 * 6. CONNECT (WEBHOOKS & API KEYS)
 */

// Webhooks
export const fetchWebhook = async (userId: string): Promise<WebhookConfig | null> => {
  const { data, error } = await supabase
    .from('webhooks')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    if (error.code === '42P01') console.warn("Table 'webhooks' does not exist.");
    return null;
  }
  if (!data) return null;

  return {
    id: data.id,
    url: data.url,
    isActive: data.is_active,
    events: data.events || [],
    lastTriggeredAt: data.last_triggered_at ? new Date(data.last_triggered_at).getTime() : undefined,
    status: data.status as any
  };
};

export const saveWebhook = async (userId: string, config: WebhookConfig) => {
  // Check if exists
  const existing = await fetchWebhook(userId);
  
  const payload = {
    user_id: userId,
    url: config.url,
    is_active: config.isActive,
    events: config.events,
    status: config.status
  };

  if (existing?.id) {
    await performDbOperation('UPDATE', 'webhooks', payload, { id: existing.id });
  } else {
    await performDbOperation('INSERT', 'webhooks', payload);
  }
};

// Webhook Logs
export const fetchWebhookLogs = async (userId: string): Promise<WebhookLog[]> => {
  const { data, error } = await supabase
    .from('webhook_logs')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(10); // 최근 10개만

  if (error) {
    if (error.code === '42P01') console.warn("Table 'webhook_logs' does not exist.");
    return [];
  }

  return data.map((log: any) => ({
    ...log,
    created_at: new Date(log.created_at).getTime()
  }));
};

const logWebhookAttempt = async (
  userId: string, 
  webhookId: string, 
  event: string, 
  status: number, 
  payload: any, 
  errorMessage?: string
) => {
  const logData = {
    user_id: userId,
    webhook_id: webhookId,
    event,
    status,
    payload,
    error_message: errorMessage,
    created_at: Date.now()
  };
  await performDbOperation('INSERT', 'webhook_logs', logData);
};

// Trigger Webhook Logic
export const triggerContentWebhook = async (userId: string, contentData: GeneratedContent) => {
  try {
    const webhook = await fetchWebhook(userId);
    if (!webhook || !webhook.isActive || !webhook.url) return;

    if (webhook.events.includes('post.created')) {
      const payload = {
        event: 'post.created',
        data: contentData,
        timestamp: Date.now()
      };

      console.log('🚀 Triggering Webhook:', webhook.url);
      
      try {
        // Client-side fetch
        const response = await fetch(webhook.url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
          mode: 'no-cors' // Zapier 등은 CORS가 없을 수 있음 (Opaque response)
        });

        // no-cors 모드에서는 status가 0으로 옴 -> 성공으로 간주
        const status = response.status === 0 ? 200 : response.status;
        
        await logWebhookAttempt(userId, webhook.id!, 'post.created', status, payload);

        // Update last triggered status in DB
        await performDbOperation('UPDATE', 'webhooks', {
          last_triggered_at: Date.now(),
          status: status >= 200 && status < 300 ? 'healthy' : 'failed'
        }, { id: webhook.id });

      } catch (networkError: any) {
        console.error('Webhook Network Error:', networkError);
        await logWebhookAttempt(userId, webhook.id!, 'post.created', 500, payload, networkError.message);
        
        await performDbOperation('UPDATE', 'webhooks', {
          status: 'failed'
        }, { id: webhook.id });
      }
    }
  } catch (error) {
    console.error('Webhook Trigger Logic Failed:', error);
  }
};

// API Keys
export const fetchApiKeys = async (userId: string): Promise<ApiKey[]> => {
  const { data, error } = await supabase
    .from('api_keys')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) {
    if (error.code === '42P01') console.warn("Table 'api_keys' does not exist.");
    return [];
  }

  return data.map((k: any) => ({
    id: k.id,
    label: k.label,
    keyPrefix: k.key_prefix,
    createdAt: new Date(k.created_at).getTime(),
    lastUsedAt: k.last_used_at ? new Date(k.last_used_at).getTime() : undefined
  }));
};

export const createApiKeyInDB = async (userId: string, label: string, fullKey: string) => {
  // Note: In a real backend, we'd hash the key here. For this demo, we assume client-side logic sends hash.
  // We'll simulate hashing by just storing the prefix clearly and 'hashing' the rest.
  const prefix = fullKey.substring(0, 8); // e.g. sk-seo-i
  const dummyHash = btoa(fullKey); // Simple base64 for demo purposes (NOT SECURE for production)

  const payload = {
    user_id: userId,
    label: label,
    key_prefix: prefix,
    key_hash: dummyHash,
    created_at: Date.now()
  };

  await performDbOperation('INSERT', 'api_keys', payload);
  return { ...payload, id: 'temp-id' }; // Caller usually refreshes list
};

export const deleteApiKeyFromDB = async (userId: string, keyId: string) => {
  const { error } = await supabase.from('api_keys').delete().eq('id', keyId).eq('user_id', userId);
  if (error) throw error;
};