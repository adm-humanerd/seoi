
import { supabase } from './supabaseClient.ts';
import { SourceMaterial, DigitalTwinProfile, GeneratedContent, FeedbackEntry } from '../types.ts';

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
  // DB의 timestamptz는 ISO string으로 반환되므로 Date.getTime()으로 변환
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
  const { error } = await supabase.from('sources').insert({
    id: source.id,
    user_id: userId,
    title: source.title,
    content: source.content,
    type: source.type,
    category: source.category,
    date_added: new Date(source.dateAdded).toISOString(), // Convert timestamp to ISO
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

// Fetch ALL profiles for a user
export const fetchProfiles = async (userId: string): Promise<DigitalTwinProfile[]> => {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: true }); // 생성 순서대로 정렬

  if (error) {
    console.error('Error fetching profiles:', error);
    throw error;
  }

  return data.map((item: any) => ({
    id: item.id,
    name: item.name || '기본 프로필', // 이름이 없으면 기본값
    tone: item.tone || [],
    keywords: item.keywords || [],
    sentenceStructure: item.sentence_structure || '',
    targetAudience: item.target_audience || '',
    analysisRaw: item.analysis_raw || '',
    analyzedAt: item.analyzed_at ? new Date(item.analyzed_at).getTime() : undefined
  }));
};

// Create a new empty profile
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
    analyzedAt: data.analyzed_at ? new Date(data.analyzed_at).getTime() : undefined
  };
};

// Update/Save an existing profile (Analysis result or Name change)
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

// Delete a profile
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
    createdAt: new Date(item.created_at).getTime(),
    profileId: item.profile_id // Fetch profile relation
  }));
};

/**
 * Robustly adds history to the database, handling schema and type mismatches.
 */
export const addHistoryToDB = async (userId: string, item: GeneratedContent) => {
  // Configurable Helper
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

  // Attempt 1: Standard (ISO Date + Profile ID if exists)
  let { error } = await performInsert(true, true);

  if (!error) return;

  console.warn("History insert failed, attempting recovery...", error.code, error.message);

  let useProfileId = true;
  let useIsoDate = true;
  
  // --- Recovery Strategy ---
  
  // 1. Check for Missing Column (Schema Mismatch: profile_id)
  const isProfileIdMissing = error.code === '42703' || error.code === 'PGRST204' || error.message?.includes('profile_id');
  if (isProfileIdMissing) {
    useProfileId = false;
  }

  // 2. Check for Type Mismatch (BigInt vs String for Date)
  // Code 22P02: invalid input syntax for type bigint
  const isTypeMismatch = error.code === '22P02' || error.message?.includes('bigint');
  if (isTypeMismatch) {
    useIsoDate = false;
  }

  // If we identified a fixable cause, retry immediately
  if (isProfileIdMissing || isTypeMismatch) {
    console.log(`Retrying insert with: ProfileID=${useProfileId}, IsoDate=${useIsoDate}`);
    const { error: retryError } = await performInsert(useIsoDate, useProfileId);
    
    if (!retryError) return;

    // --- Second Level Recovery ---
    // If the retry failed, it might be because BOTH issues were present but we only caught one.
    // e.g. First error was "Missing Profile ID", we fixed it, but now we hit "Type Mismatch" on Date.
    
    let secondRetryNeeded = false;
    
    // Check if Date Type failed on the retry
    if ((retryError.code === '22P02' || retryError.message?.includes('bigint')) && useIsoDate) {
      useIsoDate = false;
      secondRetryNeeded = true;
    }
    
    // Check if Profile ID failed on the retry (unlikely order, but possible)
    if ((retryError.code === '42703' || retryError.code === 'PGRST204') && useProfileId) {
      useProfileId = false;
      secondRetryNeeded = true;
    }

    if (secondRetryNeeded) {
      console.log(`Second retry insert with: ProfileID=${useProfileId}, IsoDate=${useIsoDate}`);
      const { error: finalError } = await performInsert(useIsoDate, useProfileId);
      if (finalError) throw finalError;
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
 * Deletes Profiles and Sources, but keeps the account and potentially history.
 */
export const wipeUserData = async (userId: string) => {
  // Delete Profile
  const { error: profError } = await supabase.from('profiles').delete().eq('user_id', userId);
  if (profError) {
    console.error("Failed to wipe profile", profError);
    throw profError;
  }

  // Delete Sources
  const { error: srcError } = await supabase.from('sources').delete().eq('user_id', userId);
  if (srcError) {
    console.error("Failed to wipe sources", srcError);
    throw srcError;
  }
};

/**
 * 5. FEEDBACK (설문 조사)
 */
export const submitFeedback = async (userId: string, feedbackData: any, userEmail?: string) => {
  // Store email within the responses JSON if column is missing, or adjust query if column exists
  // Ideally, use a separate column 'user_email' if available in your schema
  const payload = {
    user_id: userId,
    user_email: userEmail, // Will only work if 'user_email' column exists
    responses: { ...feedbackData, _email: userEmail }, // Redundant safety inside JSON
    created_at: new Date().toISOString()
  };

  const { error } = await supabase.from('feedback').insert(payload);
  
  if (error) {
    console.warn("Feedback submission error:", error);
    // Fallback: if 'user_email' column doesn't exist, try inserting without it
    if (error.message?.includes('user_email')) {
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
