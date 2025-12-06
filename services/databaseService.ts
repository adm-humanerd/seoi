
import { supabase } from './supabaseClient.ts';
import { SourceMaterial, DigitalTwinProfile, GeneratedContent, FeedbackEntry, WebhookConfig, ApiKey, WebhookLog } from '../types.ts';
import { hashApiKey } from '../utils/secureStorage.ts';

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

      // Exponential Backoff: Wait before retrying (1s, 2s, 4s)
      if (attempts < maxAttempts) {
        await new Promise(resolve => setTimeout(resolve, 1000 * Math.pow(2, attempts - 1)));
      }

      if (error.code === '42P01') {
         // Table missing handled by caller usually or just log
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

  // 2. Fetch content AND metadata for these sources
  // CRITICAL FIX: Must select 'metadata' to preserve existing fields like 'profileId'
  const ids = missingSources.map(s => s.id);
  const { data, error } = await supabase
    .from('sources')
    .select('id, content, metadata')
    .in('id', ids);

  if (error || !data) {
    console.error('[Sync] Failed to fetch content for sizing', error);
    return null;
  }

  // 3. Calculate sizes and update DB
  const updates = data.map(async (item: any) => {
    const size = new Blob([item.content || ""]).size;
    const source = sources.find(s => s.id === item.id);
    
    if (source) {
      // Merge with existing metadata from DB to be safe
      const currentMetadata = item.metadata || {};
      const newMetadata = { ...currentMetadata, size: size };
      
      // Update DB
      await supabase
        .from('sources')
        .update({ metadata: newMetadata })
        .eq('id', item.id);
      
      // Update Local Object Reference
      source.metadata = newMetadata;
    }
  });

  await Promise.all(updates);
  console.log(`[Sync] Updated sizes for ${updates.length} items.`);
  
  // Return shallow copy to trigger React re-render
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
