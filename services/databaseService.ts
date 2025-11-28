
import { supabase } from './supabaseClient.ts';
import { SourceMaterial, DigitalTwinProfile, GeneratedContent, FeedbackEntry } from '../types.ts';

// --- Schema Capability Cache ---
// DB 스키마 상태를 기억하여 세션 내에서 반복적인 에러 발생을 방지합니다.
const dbSchemaConfig = {
  supportsProfileId: true, // profile_id 컬럼 지원 여부
  expectsIsoDate: true,    // created_at이 ISO String(timestamptz)인지 여부 (false면 bigint/number)
  isInitialized: false     // 한 번이라도 검증되었는지 여부
};

/**
 * 1. SOURCES (지식/스타일 데이터)
 */
export const fetchSources = async (userId: string): Promise<SourceMaterial[]> => {
  const { data, error } = await supabase
    .from('sources')
    .select('*')
    .eq('user_id', userId)
    .order('date_added', { ascending: false });

  if (error) {
    console.error('Error fetching sources:', error);
    throw error;
  }
  
  // DB 컬럼명(snake_case)을 앱 타입(camelCase)으로 매핑
  return data.map((item: any) => ({
    id: item.id,
    title: item.title,
    content: item.content,
    type: item.type,
    category: item.category,
    dateAdded: typeof item.date_added === 'number' ? item.date_added : new Date(item.date_added).getTime(),
    lastModified: item.last_modified 
      ? (typeof item.last_modified === 'number' ? item.last_modified : new Date(item.last_modified).getTime()) 
      : undefined,
    metadata: item.metadata
  }));
};

export const addSourceToDB = async (userId: string, source: SourceMaterial) => {
  const { error } = await supabase.from('sources').insert({
    id: source.id,
    user_id: userId,
    title: source.title,
    content: source.content,
    type: source.type,
    category: source.category,
    // Note: Assuming sources table handles timestamptz correctly or we might need similar logic here later
    date_added: new Date(source.dateAdded).toISOString(), 
    last_modified: source.lastModified ? new Date(source.lastModified).toISOString() : null,
    metadata: source.metadata
  });
  if (error) throw error;
};

export const updateSourceInDB = async (userId: string, source: SourceMaterial) => {
  const { error } = await supabase.from('sources').update({
    title: source.title,
    content: source.content,
    category: source.category,
    last_modified: new Date().toISOString(),
    metadata: source.metadata
  }).eq('id', source.id).eq('user_id', userId);
  if (error) throw error;
};

export const deleteSourcesFromDB = async (userId: string, ids: string[]) => {
  const { error } = await supabase.from('sources').delete().in('id', ids).eq('user_id', userId);
  if (error) throw error;
};

/**
 * 2. PROFILES (스타일 분석 결과 - 멀티 프로필 지원)
 */

export const fetchProfiles = async (userId: string): Promise<DigitalTwinProfile[]> => {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: true });

  if (error) {
    console.error('Error fetching profiles:', error);
    throw error;
  }

  return data.map((item: any) => ({
    id: item.id,
    name: item.name || '기본 프로필',
    tone: item.tone || [],
    keywords: item.keywords || [],
    sentenceStructure: item.sentence_structure || '',
    targetAudience: item.target_audience || '',
    analysisRaw: item.analysis_raw || '',
    // Handle both ISO string and number timestamps safely
    analyzedAt: item.analyzed_at 
      ? (typeof item.analyzed_at === 'number' ? item.analyzed_at : new Date(item.analyzed_at).getTime()) 
      : undefined
  }));
};

export const createProfileInDB = async (userId: string, name: string): Promise<DigitalTwinProfile> => {
  const newProfile = {
    user_id: userId,
    name: name,
    tone: [],
    keywords: [],
    sentence_structure: '',
    target_audience: '',
    analysis_raw: '',
    analyzed_at: null
  };

  const { data, error } = await supabase
    .from('profiles')
    .insert(newProfile)
    .select()
    .single();

  if (error) throw error;

  return {
    id: data.id,
    name: data.name,
    tone: data.tone,
    keywords: data.keywords,
    sentenceStructure: data.sentence_structure,
    targetAudience: data.target_audience,
    analysisRaw: data.analysis_raw,
    analyzedAt: data.analyzed_at 
      ? (typeof data.analyzed_at === 'number' ? data.analyzed_at : new Date(data.analyzed_at).getTime()) 
      : undefined
  };
};

export const saveProfileToDB = async (userId: string, profile: DigitalTwinProfile) => {
  if (!profile.id) throw new Error("Profile ID is missing for update.");

  const payload = {
    name: profile.name,
    tone: profile.tone,
    keywords: profile.keywords,
    sentence_structure: profile.sentenceStructure,
    target_audience: profile.targetAudience,
    analysis_raw: profile.analysisRaw,
    analyzed_at: profile.analyzedAt ? new Date(profile.analyzedAt).toISOString() : null
  };

  const { error } = await supabase
    .from('profiles')
    .update(payload)
    .eq('id', profile.id)
    .eq('user_id', userId);

  if (error) throw error;
};

export const deleteProfileFromDB = async (userId: string, profileId: string) => {
  const { error } = await supabase
    .from('profiles')
    .delete()
    .eq('id', profileId)
    .eq('user_id', userId);

  if (error) throw error;
};

/**
 * 3. HISTORY (생성된 콘텐츠)
 */
export const fetchHistory = async (userId: string): Promise<GeneratedContent[]> => {
  const { data, error } = await supabase
    .from('history')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error fetching history:', error);
    throw error;
  }

  return data.map((item: any) => ({
    id: item.id,
    originalTopic: item.original_topic,
    contentType: item.content_type,
    content: item.content,
    // Safely handle created_at whether it's an ISO string or a number (bigint)
    createdAt: typeof item.created_at === 'number' 
      ? item.created_at 
      : new Date(item.created_at).getTime(),
    profileId: item.profile_id
  }));
};

/**
 * Robustly adds history to the database with intelligent caching of schema capabilities.
 * Stops 400 errors from spamming console after the first successful adjustment.
 */
export const addHistoryToDB = async (userId: string, item: GeneratedContent) => {
  // Helper to perform the insert with specific options
  const performInsert = async (useIsoDate: boolean, useProfileId: boolean) => {
    const payload: any = {
      id: item.id,
      user_id: userId,
      original_topic: item.originalTopic,
      content_type: item.contentType,
      content: item.content,
      created_at: useIsoDate ? new Date(item.createdAt).toISOString() : item.createdAt,
    };
    if (useProfileId && item.profileId) {
      payload.profile_id = item.profileId;
    }
    return await supabase.from('history').insert(payload);
  };

  // Attempt 1: Use cached configuration (Optimistic)
  let { error } = await performInsert(dbSchemaConfig.expectsIsoDate, dbSchemaConfig.supportsProfileId);

  // Success Case
  if (!error) {
    dbSchemaConfig.isInitialized = true;
    return;
  }

  console.warn(`Initial insert failed (${error.code}), attempting auto-correction...`);

  // --- Recovery Strategy & Cache Update ---
  
  let retryNeeded = false;

  // 1. Check for Missing Column (Schema Mismatch: profile_id)
  // Codes: 42703 (Undefined Column), PGRST204 (Column not found)
  if (error.code === '42703' || error.code === 'PGRST204' || error.message?.includes('profile_id')) {
    console.log("Schema detection: 'profile_id' column missing. Disabling for future inserts.");
    dbSchemaConfig.supportsProfileId = false;
    retryNeeded = true;
  }

  // 2. Check for Type Mismatch (BigInt vs String for Date)
  // Code: 22P02 (Invalid Text Representation)
  if (error.code === '22P02' || error.message?.includes('bigint')) {
    console.log("Schema detection: 'created_at' expects number (bigint). Disabling ISO date for future inserts.");
    dbSchemaConfig.expectsIsoDate = false;
    retryNeeded = true;
  }

  if (retryNeeded) {
    // Retry with updated configuration
    const { error: retryError } = await performInsert(dbSchemaConfig.expectsIsoDate, dbSchemaConfig.supportsProfileId);
    
    if (!retryError) {
      console.log("Recovery successful. Schema config updated.");
      return;
    }

    // --- Second Level Recovery ---
    // It's possible BOTH errors exist, but we only caught the first one.
    // e.g. We fixed profile_id, but now we hit the date format error.
    let secondRetryNeeded = false;

    if ((retryError.code === '22P02' || retryError.message?.includes('bigint')) && dbSchemaConfig.expectsIsoDate) {
        dbSchemaConfig.expectsIsoDate = false;
        secondRetryNeeded = true;
    }
    
    if ((retryError.code === '42703' || retryError.code === 'PGRST204') && dbSchemaConfig.supportsProfileId) {
        dbSchemaConfig.supportsProfileId = false;
        secondRetryNeeded = true;
    }

    if (secondRetryNeeded) {
        console.log("Secondary recovery attempt...");
        const { error: finalError } = await performInsert(dbSchemaConfig.expectsIsoDate, dbSchemaConfig.supportsProfileId);
        if (finalError) throw finalError;
        console.log("Secondary recovery successful.");
        return;
    }

    throw retryError;
  }

  throw error;
};

export const updateHistoryInDB = async (userId: string, item: GeneratedContent) => {
  const { error } = await supabase.from('history').update({
    content: item.content
  }).eq('id', item.id).eq('user_id', userId);
  if (error) throw error;
};

export const deleteHistoryFromDB = async (userId: string, id: string) => {
  const { error } = await supabase.from('history').delete().eq('id', id).eq('user_id', userId);
  if (error) throw error;
};

/**
 * 4. DATA RETENTION (데이터 초기화)
 */
export const wipeUserData = async (userId: string) => {
  const { error: profError } = await supabase.from('profiles').delete().eq('user_id', userId);
  if (profError) throw profError;

  const { error: srcError } = await supabase.from('sources').delete().eq('user_id', userId);
  if (srcError) throw srcError;
};

/**
 * 5. FEEDBACK (설문 조사)
 */
export const submitFeedback = async (userId: string, feedbackData: any, userEmail?: string) => {
  const payload = {
    user_id: userId,
    user_email: userEmail,
    responses: { ...feedbackData, _email: userEmail },
    created_at: new Date().toISOString()
  };

  const { error } = await supabase.from('feedback').insert(payload);
  
  if (error) {
    console.warn("Feedback submission error:", error);
    if (error.message?.includes('user_email')) {
       // Retry without user_email column if it doesn't exist
       const { error: retryError } = await supabase.from('feedback').insert({
          user_id: userId,
          responses: { ...feedbackData, _email: userEmail },
          created_at: new Date().toISOString()
       });
       if (retryError) console.error("Retry failed:", retryError);
    }
  }
};

export const fetchAllFeedback = async (): Promise<FeedbackEntry[]> => {
  const { data, error } = await supabase
    .from('feedback')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    console.error("Error fetching feedback:", error);
    return [];
  }
  return data || [];
};
