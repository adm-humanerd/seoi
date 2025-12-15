

export enum ContentType {
  BLOG = 'BLOG',
  INSTAGRAM = 'INSTAGRAM',
  LINKEDIN = 'LINKEDIN',
  X_TWITTER = 'X_TWITTER', // Renamed from X_THREAD
  THREADS = 'THREADS',   
  YOUTUBE_SCRIPT = 'YOUTUBE_SCRIPT',
  SHORT_FORM_SCRIPT = 'SHORT_FORM_SCRIPT', 
  PODCAST_SCRIPT = 'PODCAST_SCRIPT', 
  EMAIL = 'EMAIL',
  SUMMARY = 'SUMMARY',
  SOCIAL_MEDIA_POST = 'SOCIAL_MEDIA_POST', 
  PRESS_RELEASE = 'PRESS_RELEASE',
  MEMO = 'MEMO'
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

// --- Deep Analysis Types (Academic Framework) ---

export interface CoreIdentity {
  coreValues: string[]; // Schwartz, Rokeach
  worldview: string; // Koltko-Rivera
  selfConcept: string; // Higgins
}

export interface ExpressionStyle {
  tone: {
    attitude: string; // Affect, Judgement
    engagement: string; // Engagement level
  };
  diction: {
    complexity: string; // Lexical sophistication
    preferredSemantics: string[]; // Semantic fields
  };
  rhythm: string; // Syntactic & Prosodic rhythm
}

export interface StructuralPatterns {
  logic: string; // Toulmin, Argumentation
  narrative: string; // Labov, Storytelling structure
  persuasion: string[]; // Aristotle (Ethos/Pathos/Logos) & Cialdini
}

export interface ContextualVariations {
  situationalAdaptability: string; // Hymes
  audienceDesign: string; // Bell (Audience Design)
}

// Level 5: The "Human Touch" - Imperfections & Variance
export interface VariancePatterns {
  sentenceBreathing: string; // Short vs Long sentence distribution habits
  endingHabits: string[]; // Specific sentence endings (~다, ~요, ~함)
  startPatterns: string; // How they start paragraphs (Skip conjunctions, etc.)
  humanQuirks: string[]; // Unique imperfections (e.g., specific punctuation usage, fragments)
}

// Explicit Traits Scoring for Visualization
export interface StyleTraits {
  analytical_emotional: number; // 0 (Logical) - 100 (Emotional)
  casual_formal: number;       // 0 (Casual) - 100 (Formal)
  brief_detailed: number;      // 0 (Brief/Concise) - 100 (Detailed)
}

export interface DeepProfileAnalysis {
  level1_core: CoreIdentity;
  level2_style: ExpressionStyle;
  level3_structure: StructuralPatterns;
  level4_context: ContextualVariations;
  level5_variance?: VariancePatterns; 
  traits?: StyleTraits; // Added for visualization accuracy
}

export interface DigitalTwinProfile {
  id?: string;
  name?: string;
  // Legacy/Simple Fields for Quick Use
  tone: string[];
  keywords: string[];
  sentenceStructure: string;
  targetAudience: string;
  
  // New Deep Analysis Field
  deepAnalysis?: DeepProfileAnalysis;
  
  analysisRaw: string; // Summary text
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

export type PlanTier = 'FREE' | 'PERSONAL' | 'PRO' | 'TEAM' | 'BUSINESS' | 'ENTERPRISE' | 'ADMIN';

export type SubscriptionStatus = 'TRIAL' | 'ACTIVE' | 'EXPIRED';

export interface UserSubscription {
  tier: PlanTier;
  status: SubscriptionStatus;
  trialStartDate: number; 
  usageCount: number;
  usageLimit: number;
  maxProfiles: number;
  storageLimit: number; // Bytes
  lastReset?: number;
  dataWiped?: boolean; // New field to track if data retention policy has run
}

export interface BlogPost {
  id: string;
  title: string;
  content: string;
  excerpt?: string;
  category?: string;
  slug?: string; // URL Friendly ID
  created_at: string;
  updated_at?: string;
  author_id?: string;
}

// Feedback Types
export type SurveyType = 'GENERAL' | 'EARLY' | 'POWER';

export interface FeedbackEntry {
  id: string;
  user_id: string;
  user_email?: string;
  survey_type?: SurveyType;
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

// --- Connect & API Types ---

export interface WebhookConfig {
  id?: string;
  url: string;
  isActive: boolean;
  events: ('post.created' | 'post.updated')[];
  lastTriggeredAt?: number;
  status?: 'healthy' | 'failed';
}

export interface WebhookLog {
  id: string;
  webhook_id: string;
  event: string;
  status: number;
  payload: any;
  error_message?: string;
  created_at: number;
}

export interface ApiKey {
  id: string;
  label: string;
  keyPrefix: string; // Display only first few chars
  createdAt: number;
  lastUsedAt?: number;
}

export type AiProvider = 'GEMINI' | 'OPENAI' | 'CLAUDE' | 'GROK' | 'PERPLEXITY' | 'OLLAMA';

// --- Long Form Types ---
export interface OutlineItem {
  id: string;
  title: string;
  description: string;
}

export interface LongFormState {
  step: 'TOPIC' | 'OUTLINE' | 'GENERATING' | 'COMPLETED' | 'ERROR';
  topic: string;
  outline: OutlineItem[];
  generatedSections: Record<string, string>; // Map outline ID to content
  finalTitle?: string;
  finalIntro?: string;
  finalOutro?: string;
  summary?: string;
  thumbnailUrl?: string;
  progress: number;
  resultId?: string; // ID of the generated content in History
  finalContent?: string; // Final HTML content for in-place editing
}

// --- Notification Types ---
export type NotificationType = 'success' | 'error' | 'info' | 'warning';

export interface NotificationToast {
  id: string;
  type: NotificationType;
  message: string;
  duration?: number;
}

// --- Content Planner Types (NEW) ---
export type CampaignStatus = 'PLANNING' | 'ACTIVE' | 'COMPLETED';
export type NodeStatus = 'DRAFT' | 'APPROVED' | 'GENERATING' | 'COMPLETED' | 'ERROR';
export type NodeType = 'MOTHER' | 'BABY';

export interface Campaign {
  id: string;
  profileId?: string; // Separates campaigns by persona
  title: string;
  goal?: string;
  status: CampaignStatus;
  createdAt: number;
  updatedAt?: number;
}

export interface ContentNode {
  id: string;
  campaignId: string;
  parentId?: string | null; // If null, it's a Mother node
  type: NodeType;
  title: string;
  outline?: string; // Brief description or structure
  contentType: ContentType;
  status: NodeStatus;
  generatedContentId?: string | null; // Link to history
  platform?: string; // e.g., 'Instagram', 'LinkedIn'
  scheduledDate?: number;
  orderIndex?: number; // Added for ordering
}