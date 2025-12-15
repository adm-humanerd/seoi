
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
