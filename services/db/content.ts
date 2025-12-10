
import { supabase } from '../supabaseClient.ts';
import { performDbOperation } from './core.ts';
import { SourceMaterial, DigitalTwinProfile, GeneratedContent, FeedbackEntry } from '../../types.ts';

// --- SOURCES ---

export const fetchSources = async (userId: string): Promise<SourceMaterial[]> => {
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
    content: "", 
    type: item.type,
    category: item.category,
    dateAdded: new Date(item.date_added).getTime(),
    lastModified: item.last_modified ? new Date(item.last_modified).getTime() : undefined,
    metadata: item.metadata || {}
  }));
};

export const syncMissingSizes = async (userId: string, sources: SourceMaterial[]): Promise<SourceMaterial[] | null> => {
  const missingSources = sources.filter(s => !s.metadata || s.metadata.size === undefined || s.metadata.size === null);
  if (missingSources.length === 0) return null;

  const ids = missingSources.map(s => s.id);
  const { data, error } = await supabase.from('sources').select('id, content').in('id', ids);

  if (error || !data) return null;

  const updates = data.map(async (item: any) => {
    const size = new Blob([item.content]).size;
    const source = sources.find(s => s.id === item.id);
    if (source) {
      const newMetadata = { ...source.metadata, size: size };
      await supabase.from('sources').update({ metadata: newMetadata }).eq('id', item.id);
      source.metadata = newMetadata;
    }
  });

  await Promise.all(updates);
  return [...sources];
};

export const fetchSourceItem = async (id: string): Promise<SourceMaterial | null> => {
  const { data, error } = await supabase.from('sources').select('*').eq('id', id).single();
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

export const fetchSourceContents = async (ids: string[]): Promise<SourceMaterial[]> => {
  if (ids.length === 0) return [];
  const { data, error } = await supabase.from('sources').select('*').in('id', ids);
  if (error) return [];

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
    metadata: { profileId: profileId, isLearned: true, originalTopic: topic, size: contentSize }
  };
  await addSourceToDB(userId, newSource);
  return newSource;
};

// --- PROFILES ---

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

// --- HISTORY ---

export const fetchHistory = async (userId: string): Promise<GeneratedContent[]> => {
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
    content: "",
    createdAt: new Date(item.created_at).getTime(),
    profileId: item.profile_id
  }));
};

export const fetchHistoryItem = async (id: string): Promise<GeneratedContent | null> => {
  const { data, error } = await supabase.from('history').select('*').eq('id', id).single();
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

export const fetchHistoryContents = async (ids: string[]): Promise<GeneratedContent[]> => {
  if (ids.length === 0) return [];
  const { data, error } = await supabase.from('history').select('*').in('id', ids);
  if (error) return [];
  
  return data.map((d: any) => ({
      id: d.id,
      originalTopic: d.original_topic,
      contentType: d.content_type,
      content: d.content,
      createdAt: new Date(d.created_at).getTime(),
      profileId: d.profile_id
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

// --- DATA RETENTION ---

export const wipeUserData = async (userId: string) => {
  await supabase.from('profiles').delete().eq('user_id', userId);
  await supabase.from('sources').delete().eq('user_id', userId);
  await supabase.from('history').delete().eq('user_id', userId);
  await supabase.from('webhooks').delete().eq('user_id', userId);
  await supabase.from('api_keys').delete().eq('user_id', userId);
  await supabase.from('campaigns').delete().eq('user_id', userId);
};

// --- FEEDBACK ---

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
