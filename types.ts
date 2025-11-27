

export enum ContentType {
  BLOG = 'BLOG',
  INSTAGRAM = 'INSTAGRAM',
  LINKEDIN = 'LINKEDIN',
  YOUTUBE_SCRIPT = 'YOUTUBE_SCRIPT',
  SHORT_FORM_SCRIPT = 'SHORT_FORM_SCRIPT', // Added
  PODCAST_SCRIPT = 'PODCAST_SCRIPT',
  EMAIL = 'EMAIL',
  SUMMARY = 'SUMMARY',
  SOCIAL_MEDIA_POST = 'SOCIAL_MEDIA_POST', // General SNS container
  PRESS_RELEASE = 'PRESS_RELEASE'
}

export type SourceCategory = 'STYLE' | 'KNOWLEDGE';

export interface SourceMaterial {
  id: string;
  title: string;
  content: string;
  type: 'text' | 'file' | 'url';
  category: SourceCategory;
  dateAdded: number;
  lastModified?: number;
  metadata?: {
    url?: string;
    links?: string[]; // Grounding citations
    profileId?: string | null; // Associated Profile ID
    [key: string]: any;
  };
}

export interface DigitalTwinProfile {
  id?: string;
  name?: string;
  tone: string[];
  keywords: string[];
  sentenceStructure: string;
  targetAudience: string;
  analysisRaw: string;
  analyzedAt?: number;
}

export interface GeneratedContent {
  id: string;
  originalTopic: string;
  contentType: ContentType;
  content: string;
  createdAt: number;
  profileId?: string; // Which persona generated this?
}

export type PlanTier = 'FREE' | 'PRO' | 'TEAM' | 'ADMIN';

export type SubscriptionStatus = 'TRIAL' | 'ACTIVE' | 'EXPIRED';

export interface UserSubscription {
  tier: PlanTier;
  status: SubscriptionStatus;
  trialStartDate: number; 
  usageCount: number;
  usageLimit: number;
  maxProfiles: number;
  lastReset?: number;
  dataWiped?: boolean; // New field to track if data retention policy has run
}

export interface BlogPost {
  id: string;
  title: string;
  content: string;
  excerpt?: string;
  created_at: string;
  updated_at?: string;
  author_id?: string;
}

export interface FeedbackEntry {
  id: string;
  user_id: string;
  user_email?: string;
  responses: {
    persona?: string;
    discovery?: string;
    pain_point?: string;
    first_impression?: string;
    style_match?: string;
    content_logic?: string;
    efficiency?: string;
    friction?: string;
    retention?: string;
    value_price?: string;
    feature_request?: string;
    nps?: number;
    [key: string]: any;
  };
  created_at: string;
}

export type AiProvider = 'GEMINI' | 'OPENAI' | 'CLAUDE' | 'GROK' | 'PERPLEXITY' | 'OLLAMA';

// --- Long Form Types ---
export interface OutlineItem {
  id: string;
  title: string;
  description: string;
}

export interface LongFormState {
  step: 'TOPIC' | 'OUTLINE' | 'GENERATING' | 'REVIEW';
  topic: string;
  outline: OutlineItem[];
  generatedSections: Record<string, string>; // Map outline ID to content
  finalTitle?: string;
  finalIntro?: string;
  finalOutro?: string;
  summary?: string;
  thumbnailUrl?: string;
  progress: number;
}