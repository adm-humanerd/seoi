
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

// --- CORE SCHEMA DEFINITION (For Debugging/Setup) ---
const CORE_SCHEMA_SQL = `
-- [Supabase SQL Editor에서 실행] 
-- 테이블이 없거나 스키마 오류 발생 시 이 스크립트를 실행하여 복구하세요.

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
  analyzed_at bigint, -- bigint로 설정 (Date.now())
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
  profile_id uuid -- 프로필 연동을 위한 필수 컬럼
);

-- 4. Feedback (피드백)
create table if not exists public.feedback (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id),
  user_email text,
  responses jsonb,
  created_at bigint
);

-- 5. 컬럼 안전 추가 (Schema Migration)
do $$ 
begin 
  -- history.profile_id (누락 시 추가)
  if not exists (select 1 from information_schema.columns where table_name='history' and column_name='profile_id') then 
    alter table public.history add column profile_id uuid; 
  end if;
  -- profiles.deep_analysis
  if not exists (select 1 from information_schema.columns where table_name='profiles' and column_name='deep_analysis') then 
    alter table public.profiles add column deep_analysis jsonb; 
  end if;
  -- profiles.analyzed_at
  if not exists (select 1 from information_schema.columns where table_name='profiles' and column_name='analyzed_at') then 
    alter table public.profiles add column analyzed_at bigint; 
  end if;
end $$;

-- 6. RLS (보안 정책) 활성화 및 설정
alter table public.profiles enable row level security;
alter table public.sources enable row level security;
alter table public.history enable row level security;
alter table public.feedback enable row level security;

-- 기존 정책 삭제 (중복 방지)
drop policy if exists "Users can manage own profiles" on public.profiles;
drop policy if exists "Users can manage own sources" on public.sources;
drop policy if exists "Users can manage own history" on public.history;
drop policy if exists "Users can insert feedback" on public.feedback;

-- 새 정책 생성
create policy "Users can manage own profiles" on public.profiles for all using (auth.uid() = user_id);
create policy "Users can manage own sources" on public.sources for all using (auth.uid() = user_id);
create policy "Users can manage own history" on public.history for all using (auth.uid() = user_id);
create policy "Users can insert feedback" on public.feedback for insert with check (true);
`;

// --- Helper: Payload Sanitizer ---
// 현재 DB 설정에 맞춰 데이터를 변환하거나 지원하지 않는 필드를 제거합니다.
const sanitizePayload = (table: string, payload: any) => {
  const cleanPayload = { ...payload };

  // 1. Remove unsupported columns based on cache
  if (table === 'history' && !dbConfig.hasProfileId) {
    // 경고: 프로필 ID가 누락되면 콘텐츠가 "Unassigned" 상태로 저장됩니다.
    if (payload.profile_id) {
       console.warn(`[DB Sanitizer] 'profile_id' column missing in 'history' table. Removing data to prevent crash. (Value: ${payload.profile_id})`);
    }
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

      // 0. Table Missing (42P01)
      if (error.code === '42P01' || (error.message?.includes('relation') && error.message?.includes('does not exist'))) {
         console.warn("%c⚠️ [DB 테이블 누락 감지] 아래 SQL을 복사하여 Supabase SQL Editor에서 실행하세요:", "color: #ff4b4b; font-weight: bold; font-size: 12px;");
         console.log(CORE_SCHEMA_SQL);
         if (attempts >= maxAttempts) throw new Error("DB 테이블이 없습니다. 개발자 도구 콘솔의 SQL을 실행해주세요.");
      }

      if (attempts >= maxAttempts) throw error; // Give up

      let configChanged = false;

      // --- Error Analysis & Auto-Healing ---

      // 1. Column Missing (42703: Undefined Column, PGRST204)
      if (error.code === '42703' || error.code === 'PGRST204' || error.message?.includes('does not exist')) {
        if (table === 'history' && error.message?.includes('profile_id')) {
          console.warn("%c⚠️ [DB 컬럼 누락] history 테이블에 profile_id 컬럼이 없습니다. 배속 문제 해결을 위해 아래 SQL을 실행하세요.", "color: red; font-weight: bold;");
          console.log(CORE_SCHEMA_SQL);
          
          // User-facing Alert for critical missing column
          if (attempts === 1) { // Alert only once
             alert("⚠️ 중요 업데이트 필요\n\n'history' 테이블에 'profile_id' 컬럼이 누락되어 콘텐츠가 프로필에 정상적으로 배속되지 않고 있습니다.\n\n해결 방법: 개발자 도구(F12) 콘솔에 출력된 SQL 스크립트를 Supabase SQL Editor에서 실행해주세요.");
          }
          
          console.log("Auto-Heal: Disabling 'profile_id' to save content anyway (will be unassigned).");
          dbConfig.hasProfileId = false;
          configChanged = true;
        }
        if (table === 'profiles' && error.message?.includes('deep_analysis')) {
          console.log("Auto-Heal: Disabling 'deep_analysis'");
          dbConfig.hasDeepAnalysis = false;
          configChanged = true;
        }
      }

      // 2. Type Mismatch or Out of Range
      
      // Case A: 22008 (DateTime Overflow) - Specific to sending Number to Timestamp
      // Solution: MUST use ISO String
      if (
        error.code === '22008' || 
        error.message?.includes('date/time field value out of range')
      ) {
        console.log(`Auto-Heal: Error 22008 detected. Enforcing ISO Date format.`);
        if (!dbConfig.useIsoDate) {
           dbConfig.useIsoDate = true;
           configChanged = true;
        }
      }
      
      // Case B: 22P02 (Invalid Text Representation) - Could be String->BigInt or Number->Timestamp
      // Solution: Toggle strategy
      else if (
        error.code === '22P02' || 
        error.message?.includes('invalid input syntax') ||
        error.message?.includes('out of range')
      ) {
        console.log(`Auto-Heal: Type Mismatch (${error.code}). Toggling Date Format (Current ISO: ${dbConfig.useIsoDate} -> ${!dbConfig.useIsoDate})`);
        dbConfig.useIsoDate = !dbConfig.useIsoDate;
        configChanged = true;
      }

      if (configChanged) {
        // Re-sanitize payload with new config and retry
        currentPayload = sanitizePayload(table, payload);
      } else {
        // Unknown error, cannot heal, retry anyway in case of transient network issue
        // But if it's a hard error, it will fail again.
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
    // Silent fail for fetch, return empty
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
