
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

export type AiProvider = 'GEMINI' | 'OPENAI' | 'CLAUDE' | 'GROK' | 'PERPLEXITY' | 'OLLAMA';

// --- Notification Types ---
export type NotificationType = 'success' | 'error' | 'info' | 'warning';

export interface NotificationToast {
  id: string;
  type: NotificationType;
  message: string;
  duration?: number;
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
