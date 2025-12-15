
import { ContentType } from './content.ts';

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
