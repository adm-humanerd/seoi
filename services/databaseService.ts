
import { supabase } from './supabaseClient.ts';
import { SourceMaterial, DigitalTwinProfile, GeneratedContent, FeedbackEntry, WebhookConfig, ApiKey, WebhookLog, Campaign, ContentNode } from '../types.ts';
import { hashApiKey } from '../utils/secureStorage.ts';

// --- Intelligent Schema Capability Cache ---
const dbConfig = {
  // Columns Capability
  hasProfileId: true,      // history.profile_id 지원 여부
  hasDeepAnalysis: true,   // profiles.deep_analysis 지원 여부
  
  // Data Type Capability
  // [FIX] Default to FALSE to match DB schema (BigInt/Number) immediately.
  // This prevents the "22P02" error on the first attempt.
  useIsoDate: false,       
  
  // State
  isInitialized: false
};

// SQL Schema Fix for Content Planner
const MISSING_PLANNER_TABLE_SQL = `
-- [Supabase SQL Editor에서 실행하여 Planner 기능을 활성화하세요]

-- 1. Campaign Table (기존 테이블이 있으면 profile_id 추가)
create table if not exists public.campaigns (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id),
  profile_id text, -- Added for persona separation
  title text,
  goal text,
  status text, -- 'PLANNING', 'ACTIVE', 'COMPLETED'
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now())
);

-- profile_id 컬럼 안전 추가 (이미 존재하면 무시)
do $$ 
begin 
  if not exists (select 1 from information_schema.columns where table_name='campaigns' and column_name='profile_id') then 
    alter table public.campaigns add column profile_id text; 
  end if; 
end $$;

-- 2. Content Nodes Table (Tree)
create table if not exists public.content_nodes (
  id uuid default gen_random_uuid() primary key,
  campaign_id uuid references campaigns(id) on delete cascade,
  parent_id uuid references content_nodes(id) on delete cascade, -- NULL if Mother
  type text, -- 'MOTHER' or 'BABY'
  title text,
  outline text,
  content_type text, -- 'BLOG', 'INSTAGRAM' etc.
  status text, -- 'DRAFT', 'APPROVED', 'GENERATING', 'COMPLETED', 'ERROR'
  generated_content_id text, -- ID from history table (loose link to prevent fk issues)
  platform text,
  scheduled_date bigint,
  order_index int default 0, -- Added for ordering
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- order_index 컬럼 안전 추가
do $$ 
begin 
  if not exists (select 1 from information_schema.columns where table_name='content_nodes' and column_name='order_index') then 
    alter table public.content_nodes add column order_index int default 0; 
  end if; 
end $$;

-- scheduled_date 컬럼 안전 추가
do $$ 
begin 
  if not exists (select 1 from information_schema.columns where table_name='content_nodes' and column_name='scheduled_date') then 
    alter table public.content_nodes add column scheduled_date bigint; 
  end if; 
end $$;

-- 3. RLS Policies
alter table public.campaigns enable row level security;
alter table public.content_nodes enable row level security;

drop policy if exists "Users can manage own campaigns" on public.campaigns;
create policy "Users can manage own campaigns" on public.campaigns 
  for all using (auth.uid() = user_id);

drop policy if exists "Users can manage own content nodes" on public.content_nodes;
create policy "Users can manage own content nodes" on public.content_nodes 
  for all using (
    exists (
      select 1 from public.campaigns 
      where campaigns.id = content_nodes.campaign_id 
      and campaigns.user_id = auth.uid()
    )
  );

-- 4. Schema Cache Reload (Critical for recognizing new columns immediately)
NOTIFY pgrst, 'reload schema';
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

  // [FIX] Added 'scheduled_date' to ensure it gets converted to a number
  const dateFields = ['created_at', 'updated_at', 'analyzed_at', 'date_added', 'last_modified', 'last_triggered_at', 'last_used_at', 'scheduled_date'];
  
  dateFields.forEach(field => {
    if (cleanPayload[field] !== undefined && cleanPayload[field] !== null) {
      if (dbConfig.useIsoDate) {
        // Convert Number -> ISO String
        if (typeof cleanPayload[field] === 'number') {
          cleanPayload[field] = new Date(cleanPayload[field]).toISOString();
        }
      } else {
        // Convert String/Date -> Number (Timestamp)
        // This fixes the 22P02 error by ensuring BigInt compatibility
        if (typeof cleanPayload[field] === 'string' || cleanPayload[field] instanceof Date) {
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
      
      const isRetryableSchemaError = 
        error.code === '42703' || // Column missing
        error.code === 'PGRST204' || // Column not found (PostgREST)
        error.code === '22008' || // Date/time field value out of range
        error.code === '22P02';   // Invalid input syntax (Type mismatch)

      if (isRetryableSchemaError) {
         console.warn(`[Auto-Fix] DB Schema mismatch detected (${attempts}/${maxAttempts}). Adjusting config and retrying...`);
      } else {
         console.warn(`DB Operation Failed (${attempts}/${maxAttempts}): ${error.code} - ${error.message}`);
      }

      // Exponential Backoff: Wait before retrying (1s, 2s, 4s)
      if (attempts < maxAttempts) {
        await new Promise(resolve => setTimeout(resolve, 1000 * Math.pow(2, attempts - 1)));
      }

      // Check for missing table (Planner tables)
      if (error.code === '42P01' && (table === 'campaigns' || table === 'content_nodes')) {
         console.warn("%c⚠️ [Planner Table Missing] Run SQL in console.", "color: #ff4b4b; font-weight: bold;");
         console.log(MISSING_PLANNER_TABLE_SQL);
         throw new Error("PLANNER_TABLE_MISSING");
      }

      if (attempts >= maxAttempts) throw error; 

      let configChanged = false;

      // 1. Column Missing
      if (error.code === '42703' || error.code === 'PGRST204' || error.message?.includes('does not exist') || error.message?.includes('Could not find the')) {
        if (table === 'history' && error.message?.includes('profile_id')) {
          dbConfig.hasProfileId = false;
          configChanged = true;
        }
        if (table === 'profiles' && error.message?.includes('deep_analysis')) {
          dbConfig.hasDeepAnalysis = false;
          configChanged = true;
        }
        // Planner Schema Check
        if (table === 'content_nodes' && (error.message?.includes('order_index') || error.message?.includes('scheduled_date'))) {
             console.warn("%c⚠️ [Planner Schema Outdated] Missing columns. Run SQL below.", "color: #ff4b4b; font-weight: bold;");
             console.log(MISSING_PLANNER_TABLE_SQL);
        }
      }

      // 2. Type Mismatch (Timestamp issues)
      // 22008: overflow, 22P02: invalid syntax (string for bigint)
      if (error.code === '22008' || error.message?.includes('date/time field value out of range')) {
        if (!dbConfig.useIsoDate) {
           dbConfig.useIsoDate = true;
           configChanged = true;
        }
      } else if (error.code === '22P02' || error.message?.includes('invalid input syntax')) {
        // Toggle the date format setting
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
  // NOTE: Content removed for Egress Optimization. 
  // We rely on 'metadata.size' for storage calc and lazy loading for content display.
  const { data, error } = await supabase
    .from('sources')
    .select('id, title, type, category, date_added, last_modified, metadata')
    .eq('user_id', userId)
    .order('date_added', { ascending: false });

  if (error) {
    console.error('Error fetching sources:', error);
    return [];
  }
  
  return data.map((item: any) => ({
    id: item.id,
    title: item.title,
    content: "", // Content is lazy loaded
    type: item.type,
    category: item.category,
    dateAdded: new Date(item.date_added).getTime(),
    lastModified: item.last_modified ? new Date(item.last_modified).getTime() : undefined,
    metadata: item.metadata || {}
  }));
};

// --- SYNC MISSING SIZES (Background Migration) ---
export const syncMissingSizes = async (userId: string, sources: SourceMaterial[]): Promise<SourceMaterial[] | null> => {
  // 1. Identify sources missing 'size' in metadata
  const missingSources = sources.filter(s => 
    !s.metadata || 
    s.metadata.size === undefined || 
    s.metadata.size === null
  );

  if (missingSources.length === 0) return null;

  console.log(`[Sync] Found ${missingSources.length} sources with missing size info. Syncing...`);

  // 2. Fetch content for these sources
  const ids = missingSources.map(s => s.id);
  const { data, error } = await supabase
    .from('sources')
    .select('id, content')
    .in('id', ids);

  if (error || !data) {
    console.error('[Sync] Failed to fetch content for sizing', error);
    return null;
  }

  // 3. Calculate sizes and update DB
  const updates = data.map(async (item: any) => {
    const size = new Blob([item.content]).size;
    const source = sources.find(s => s.id === item.id);
    
    if (source) {
      const newMetadata = { ...source.metadata, size: size };
      
      // Update DB
      await supabase
        .from('sources')
        .update({ metadata: newMetadata })
        .eq('id', item.id);
      
      // Update Local Object
      source.metadata = newMetadata;
    }
  });

  await Promise.all(updates);
  console.log(`[Sync] Updated sizes for ${updates.length} items.`);
  
  // Return the fully updated source list (clone to trigger re-render)
  return [...sources];
};

// New: Fetch single source with content
export const fetchSourceItem = async (id: string): Promise<SourceMaterial | null> => {
  const { data, error } = await supabase
    .from('sources')
    .select('*')
    .eq('id', id)
    .single();

  if (error || !data) return null;

  return {
    id: data.id,
    title: data.title,
    content: data.content,
    type: data.type,
    category: data.category,
    dateAdded: new Date(data.date_added).getTime(),
    lastModified: data.last_modified ? new Date(data.last_modified).getTime() : undefined,
    metadata: data.metadata
  };
};

// New: Fetch multiple contents (for Analysis/Generation)
export const fetchSourceContents = async (ids: string[]): Promise<SourceMaterial[]> => {
  if (ids.length === 0) return [];
  
  const { data, error } = await supabase
    .from('sources')
    .select('*')
    .in('id', ids);

  if (error) {
    console.error("Batch fetch failed", error);
    return [];
  }

  return data.map((item: any) => ({
    id: item.id,
    title: item.title,
    content: item.content,
    type: item.type,
    category: item.category,
    dateAdded: new Date(item.date_added).getTime(),
    metadata: item.metadata
  }));
};

export const addSourceToDB = async (userId: string, source: SourceMaterial) => {
  // Store content size in metadata for future optimizations
  const contentSize = new Blob([source.content]).size;
  const metadata = { ...source.metadata, size: contentSize };

  const payload = {
    id: source.id,
    user_id: userId,
    title: source.title,
    content: source.content,
    type: source.type,
    category: source.category,
    date_added: source.dateAdded,
    last_modified: source.lastModified,
    metadata: metadata
  };
  await performDbOperation('INSERT', 'sources', payload);
};

export const updateSourceInDB = async (userId: string, source: SourceMaterial) => {
  // Update size in metadata
  const contentSize = new Blob([source.content]).size;
  const metadata = { ...source.metadata, size: contentSize };

  const payload = {
    title: source.title,
    content: source.content,
    category: source.category,
    last_modified: Date.now(),
    metadata: metadata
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
  const contentSize = new Blob([content]).size;
  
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
      originalTopic: topic,
      size: contentSize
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
 * 3. HISTORY (Optimized)
 */
export const fetchHistory = async (userId: string): Promise<GeneratedContent[]> => {
  // OPTIMIZATION: Exclude 'content' column. 
  const { data, error } = await supabase
    .from('history')
    .select('id, original_topic, content_type, created_at, profile_id')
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
    content: "", // Placeholder, fetch on demand
    createdAt: new Date(item.created_at).getTime(),
    profileId: item.profile_id
  }));
};

// New: Fetch single history item with content
export const fetchHistoryItem = async (id: string): Promise<GeneratedContent | null> => {
  const { data, error } = await supabase
    .from('history')
    .select('*')
    .eq('id', id)
    .single();

  if (error || !data) return null;

  return {
    id: data.id,
    originalTopic: data.original_topic,
    contentType: data.content_type,
    content: data.content,
    createdAt: new Date(data.created_at).getTime(),
    profileId: data.profile_id
  };
};

// Batch fetch history contents (for Export)
export const fetchHistoryContents = async (ids: string[]): Promise<GeneratedContent[]> => {
  if (ids.length === 0) return [];
  
  const { data, error } = await supabase
    .from('history')
    .select('*')
    .in('id', ids);
    
  if (error) {
    console.error("Batch history fetch failed", error);
    return [];
  }
  
  return data.map((d: any) => ({
      id: d.id,
      originalTopic: d.original_topic,
      contentType: d.content_type,
      content: d.content,
      createdAt: new Date(d.created_at).getTime(),
      profileId: d.profile_id
  }));
}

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
  await supabase.from('campaigns').delete().eq('user_id', userId);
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
export const triggerContentWebhook = async (
  userId: string, 
  contentData: any, // Can be GeneratedContent or BlogPost
  eventType: 'post.created' | 'post.updated' = 'post.created'
) => {
  try {
    const webhook = await fetchWebhook(userId);
    if (!webhook || !webhook.isActive || !webhook.url) return;

    if (webhook.events.includes(eventType)) {
      const payload = {
        event: eventType,
        data: contentData,
        timestamp: Date.now()
      };

      console.log(`🚀 Triggering Webhook [${eventType}]:`, webhook.url);
      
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
        
        await logWebhookAttempt(userId, webhook.id!, eventType, status, payload);

        // Update last triggered status in DB
        await performDbOperation('UPDATE', 'webhooks', {
          last_triggered_at: Date.now(),
          status: status >= 200 && status < 300 ? 'healthy' : 'failed'
        }, { id: webhook.id });

      } catch (networkError: any) {
        console.error('Webhook Network Error:', networkError);
        await logWebhookAttempt(userId, webhook.id!, eventType, 500, payload, networkError.message);
        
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
  const prefix = fullKey.substring(0, 8); // e.g. sk-seoi-
  // USE SHA-256 HASH for security (matching Supabase Edge Function logic)
  const hashedKey = hashApiKey(fullKey);

  const payload = {
    user_id: userId,
    label: label,
    key_prefix: prefix,
    key_hash: hashedKey,
    created_at: Date.now()
  };

  await performDbOperation('INSERT', 'api_keys', payload);
  return { ...payload, id: 'temp-id' };
};

export const deleteApiKeyFromDB = async (userId: string, keyId: string) => {
  const { error } = await supabase.from('api_keys').delete().eq('id', keyId).eq('user_id', userId);
  if (error) throw error;
};

// --- CONTENT PLANNER (CAMPAIGNS & NODES) ---

export const fetchCampaigns = async (userId: string, profileId?: string): Promise<Campaign[]> => {
  let query = supabase
    .from('campaigns')
    .select('*')
    .eq('user_id', userId);

  if (profileId) {
    query = query.eq('profile_id', profileId);
  }

  const { data, error } = await query.order('created_at', { ascending: false });

  if (error) {
    // Check specifically for missing column error
    if (error.code === 'PGRST204' || error.message?.includes('profile_id')) {
       console.warn("%c⚠️ [Planner Table Missing Column] Run SQL below.", "color: #ff4b4b; font-weight: bold;");
       console.log(MISSING_PLANNER_TABLE_SQL);
       throw new Error("MISSING_PROFILE_ID_COLUMN");
    }
    if (error.code === '42P01') {
       console.warn("%c⚠️ [Planner Table Missing] Run SQL below.", "color: #ff4b4b; font-weight: bold;");
       console.log(MISSING_PLANNER_TABLE_SQL);
       throw new Error("PLANNER_TABLE_MISSING");
    }
    console.error('Error fetching campaigns:', error);
    return [];
  }

  return data.map((item: any) => ({
    id: item.id,
    profileId: item.profile_id,
    title: item.title,
    goal: item.goal,
    status: item.status,
    createdAt: new Date(item.created_at).getTime(),
    updatedAt: item.updated_at ? new Date(item.updated_at).getTime() : undefined
  }));
};

export const createCampaign = async (userId: string, title: string, goal?: string, profileId?: string): Promise<Campaign> => {
  const payload = {
    user_id: userId,
    profile_id: profileId,
    title: title,
    goal: goal,
    status: 'PLANNING',
    created_at: Date.now()
  };
  const result = await performDbOperation('INSERT', 'campaigns', payload);
  const data = result[0];
  return {
    id: data.id,
    profileId: data.profile_id,
    title: data.title,
    goal: data.goal,
    status: data.status,
    createdAt: new Date(data.created_at).getTime()
  };
};

export const fetchContentNodes = async (campaignId: string): Promise<ContentNode[]> => {
  const { data, error } = await supabase
    .from('content_nodes')
    .select('*')
    .eq('campaign_id', campaignId)
    .order('order_index', { ascending: true }) // Sort by orderIndex first
    .order('created_at', { ascending: true }); // Fallback to creation date

  if (error) return [];

  return data.map((item: any) => ({
    id: item.id,
    campaignId: item.campaign_id,
    parentId: item.parent_id,
    type: item.type,
    title: item.title,
    outline: item.outline,
    contentType: item.content_type,
    status: item.status,
    generatedContentId: item.generated_content_id,
    platform: item.platform,
    scheduledDate: item.scheduled_date ? Number(item.scheduled_date) : undefined,
    orderIndex: item.order_index || 0 // Default to 0 if missing
  }));
};

export const createContentNode = async (node: Omit<ContentNode, 'id'>): Promise<ContentNode> => {
  // Get current max index to append to the end
  let nextOrderIndex = 0;
  
  try {
    const { data: maxOrderData, error } = await supabase
      .from('content_nodes')
      .select('order_index')
      .eq('campaign_id', node.campaignId)
      .order('order_index', { ascending: false })
      .limit(1)
      .maybeSingle();
      
    if (!error && maxOrderData) {
      nextOrderIndex = (maxOrderData.order_index ?? -1) + 1;
    }
  } catch (e) {
    // Suppress error if column missing, let insert fail naturally to trigger schema repair log
    console.warn("Could not fetch max order index, defaulting to 0");
  }

  const payload = {
    campaign_id: node.campaignId,
    parent_id: node.parentId,
    type: node.type,
    title: node.title,
    outline: node.outline,
    content_type: node.contentType,
    status: node.status,
    platform: node.platform,
    order_index: nextOrderIndex,
    created_at: Date.now()
  };
  const result = await performDbOperation('INSERT', 'content_nodes', payload);
  const data = result[0];
  return {
    ...node,
    id: data.id,
    orderIndex: data.order_index
  };
};

export const updateContentNodeStatus = async (nodeId: string, status: string, generatedContentId?: string) => {
  const payload: any = { status };
  if (generatedContentId) {
    payload.generated_content_id = generatedContentId;
  }
  await performDbOperation('UPDATE', 'content_nodes', payload, { id: nodeId });
};

// Generic update function for content nodes (title, outline, scheduledDate, etc.)
export const updateContentNode = async (nodeId: string, updates: Partial<ContentNode>) => {
  const payload: any = {};
  if (updates.title !== undefined) payload.title = updates.title;
  if (updates.outline !== undefined) payload.outline = updates.outline;
  if (updates.status !== undefined) payload.status = updates.status;
  if (updates.scheduledDate !== undefined) payload.scheduled_date = updates.scheduledDate;
  // Add other fields as needed
  
  await performDbOperation('UPDATE', 'content_nodes', payload, { id: nodeId });
};

export const deleteContentNode = async (nodeId: string) => {
  await supabase.from('content_nodes').delete().eq('id', nodeId);
};

// Batch Reorder Nodes
export const reorderContentNodes = async (updates: {id: string, orderIndex: number}[]) => {
  // Use Promise.all for simplicity as batch update via REST needs RPC or loop.
  // Loop is robust enough for small sets (< 20 items usually in a campaign).
  const promises = updates.map(update => 
    supabase
      .from('content_nodes')
      .update({ order_index: update.orderIndex })
      .eq('id', update.id)
  );
  
  await Promise.all(promises);
};
