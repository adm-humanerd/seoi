
import { supabase } from './supabaseClient.ts';
import { SourceMaterial, DigitalTwinProfile, GeneratedContent, FeedbackEntry } from '../types.ts';

// --- Intelligent Schema Capability Cache ---
// DB 스키마 상태를 학습하여 세션 내에서 반복적인 400 에러 발생을 방지합니다.
const dbConfig = {
  // Columns Capability
  hasProfileId: true,      // history.profile_id 지원 여부
  hasDeepAnalysis: true,   // profiles.deep_analysis 지원 여부
  
  // Data Type Capability
  useIsoDate: false,        // Default to False (Epoch BigInt) based on error 'invalid input syntax for type bigint'
  
  // State
  isInitialized: false
};

// --- Helper: Payload Sanitizer ---
// 현재 DB 설정에 맞춰 데이터를 변환하거나 지원하지 않는 필드를 제거합니다.
const sanitizePayload = (table: string, payload: any) => {
  const cleanPayload = { ...payload };

  // 1. Remove unsupported columns based on cache
  if (table === 'history' && !dbConfig.hasProfileId) {
    delete cleanPayload.profile_id;
  }
  if (table === 'profiles' && !dbConfig.hasDeepAnalysis) {
    delete cleanPayload.deep_analysis;
  }

  // 2. Adjust Date Formats
  // 대상 필드: created_at, updated_at, analyzed_at, date_added, last_modified
  const dateFields = ['created_at', 'updated_at', 'analyzed_at', 'date_added', 'last_modified'];
  
  dateFields.forEach(field => {
    if (cleanPayload[field] !== undefined && cleanPayload[field] !== null) {
      if (dbConfig.useIsoDate) {
        // DB expects ISO String
        if (typeof cleanPayload[field] === 'number') {
          cleanPayload[field] = new Date(cleanPayload[field]).toISOString();
        }
      } else {
        // DB expects Number (BigInt)
        if (typeof cleanPayload[field] === 'string') {
          cleanPayload[field] = new Date(cleanPayload[field]).getTime();
        }
      }
    }
  });

  return cleanPayload;
};

// --- Helper: Robust DB Operation Executor ---
// 에러 발생 시 에러 코드를 분석하여 설정을 수정하고 재시도합니다.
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
      
      // Success!
      dbConfig.isInitialized = true;
      return result?.data;

    } catch (error: any) {
      attempts++;
      console.warn(`DB Operation Failed (${attempts}/${maxAttempts}): ${error.code} - ${error.message}`);

      if (attempts >= maxAttempts) throw error; // Give up

      let configChanged = false;

      // --- Error Analysis & Auto-Healing ---

      // 1. Column Missing (42703: Undefined Column, PGRST204)
      if (error.code === '42703' || error.code === 'PGRST204' || error.message?.includes('does not exist')) {
        if (table === 'history' && error.message?.includes('profile_id')) {
          console.log("Auto-Heal: Disabling 'profile_id'");
          dbConfig.hasProfileId = false;
          configChanged = true;
        }
        if (table === 'profiles' && error.message?.includes('deep_analysis')) {
          console.log("Auto-Heal: Disabling 'deep_analysis'");
          dbConfig.hasDeepAnalysis = false;
          configChanged = true;
        }
      }

      // 2. Type Mismatch (22P02: Invalid Text Representation for BigInt/Timestamp)
      if (error.code === '22P02' || error.message?.includes('invalid input syntax')) {
        // Toggle Date Strategy
        console.log(`Auto-Heal: Switching Date Format (Current ISO: ${dbConfig.useIsoDate} -> ${!dbConfig.useIsoDate})`);
        dbConfig.useIsoDate = !dbConfig.useIsoDate;
        configChanged = true;
      }

      if (configChanged) {
        // Re-sanitize payload with new config and retry
        currentPayload = sanitizePayload(table, payload);
      } else {
        // Unknown error, cannot heal
        throw error;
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
    date_added: source.dateAdded, // Will be sanitized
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
  // Bulk delete is tricky with generic helper, standard delete is robust enough usually
  const { error } = await supabase.from('sources').delete().in('id', ids).eq('user_id', userId);
  if (error) throw error;
};

// --- ACTIVE LEARNING FEATURE ---
export const learnStyleFromContent = async (
  userId: string, 
  profileId: string, 
  content: string, 
  topic: string
): Promise<SourceMaterial> => {
  // 1. Create a SourceMaterial object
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

  // 2. Add to DB
  await addSourceToDB(userId, newSource);
  
  // 3. Return the new source for state update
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
    deepAnalysis: item.deep_analysis || undefined, // JSONB field
    analyzedAt: item.analyzed_at ? new Date(item.analyzed_at).getTime() : undefined
  }));
};

export const createProfileInDB = async (userId: string, name: string): Promise<DigitalTwinProfile> => {
  const payload = {
    user_id: userId,
    name: name,
    tone: [],
    keywords: [],
    created_at: Date.now() // Initial creation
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
    deep_analysis: profile.deepAnalysis // This might trigger 400 if column missing, auto-heal handles it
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
    profileId: item.profile_id // This might be null if column doesn't exist/wasn't selected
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
  // History is usually kept? Or wiped too? Assuming wipe all.
  await supabase.from('history').delete().eq('user_id', userId);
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
  
  // Feedback table might also have schema variance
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