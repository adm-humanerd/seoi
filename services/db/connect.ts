
import { supabase } from '../supabaseClient.ts';
import { performDbOperation } from './core.ts';
import { WebhookConfig, WebhookLog, ApiKey } from '../../types.ts';
import { hashApiKey } from '../../utils/secureStorage.ts';

// --- WEBHOOKS ---

export const fetchWebhook = async (userId: string): Promise<WebhookConfig | null> => {
  const { data, error } = await supabase
    .from('webhooks')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    if (error.code === '42P01') console.warn("Table 'webhooks' does not exist.");
    return null;
  }
  if (!data) return null;

  return {
    id: data.id,
    url: data.url,
    isActive: data.is_active,
    events: data.events || [],
    lastTriggeredAt: data.last_triggered_at ? new Date(data.last_triggered_at).getTime() : undefined,
    status: data.status as any
  };
};

export const saveWebhook = async (userId: string, config: WebhookConfig) => {
  const existing = await fetchWebhook(userId);
  
  const payload = {
    user_id: userId,
    url: config.url,
    is_active: config.isActive,
    events: config.events,
    status: config.status
  };

  if (existing?.id) {
    await performDbOperation('UPDATE', 'webhooks', payload, { id: existing.id });
  } else {
    await performDbOperation('INSERT', 'webhooks', payload);
  }
};

export const fetchWebhookLogs = async (userId: string): Promise<WebhookLog[]> => {
  const { data, error } = await supabase
    .from('webhook_logs')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(10);

  if (error) {
    if (error.code === '42P01') console.warn("Table 'webhook_logs' does not exist.");
    return [];
  }

  return data.map((log: any) => ({
    ...log,
    created_at: new Date(log.created_at).getTime()
  }));
};

const logWebhookAttempt = async (userId: string, webhookId: string, event: string, status: number, payload: any, errorMessage?: string) => {
  const logData = {
    user_id: userId,
    webhook_id: webhookId,
    event,
    status,
    payload,
    error_message: errorMessage,
    created_at: Date.now()
  };
  await performDbOperation('INSERT', 'webhook_logs', logData);
};

export const triggerContentWebhook = async (userId: string, contentData: any, eventType: 'post.created' | 'post.updated' = 'post.created') => {
  try {
    const webhook = await fetchWebhook(userId);
    if (!webhook || !webhook.isActive || !webhook.url) return;

    if (webhook.events.includes(eventType)) {
      const payload = {
        event: eventType,
        data: contentData,
        timestamp: Date.now()
      };

      console.log(`🚀 Triggering Webhook [${eventType}]:`, webhook.url);
      
      try {
        const response = await fetch(webhook.url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
          mode: 'no-cors'
        });

        const status = response.status === 0 ? 200 : response.status;
        
        await logWebhookAttempt(userId, webhook.id!, eventType, status, payload);

        await performDbOperation('UPDATE', 'webhooks', {
          last_triggered_at: Date.now(),
          status: status >= 200 && status < 300 ? 'healthy' : 'failed'
        }, { id: webhook.id });

      } catch (networkError: any) {
        console.error('Webhook Network Error:', networkError);
        await logWebhookAttempt(userId, webhook.id!, eventType, 500, payload, networkError.message);
        
        await performDbOperation('UPDATE', 'webhooks', {
          status: 'failed'
        }, { id: webhook.id });
      }
    }
  } catch (error) {
    console.error('Webhook Trigger Logic Failed:', error);
  }
};

// --- API KEYS ---

export const fetchApiKeys = async (userId: string): Promise<ApiKey[]> => {
  const { data, error } = await supabase
    .from('api_keys')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) {
    if (error.code === '42P01') console.warn("Table 'api_keys' does not exist.");
    return [];
  }

  return data.map((k: any) => ({
    id: k.id,
    label: k.label,
    keyPrefix: k.key_prefix,
    createdAt: new Date(k.created_at).getTime(),
    lastUsedAt: k.last_used_at ? new Date(k.last_used_at).getTime() : undefined
  }));
};

export const createApiKeyInDB = async (userId: string, label: string, fullKey: string) => {
  const prefix = fullKey.substring(0, 8);
  const hashedKey = hashApiKey(fullKey);

  const payload = {
    user_id: userId,
    label: label,
    key_prefix: prefix,
    key_hash: hashedKey,
    created_at: Date.now()
  };

  await performDbOperation('INSERT', 'api_keys', payload);
  return { ...payload, id: 'temp-id' };
};

export const deleteApiKeyFromDB = async (userId: string, keyId: string) => {
  const { error } = await supabase.from('api_keys').delete().eq('id', keyId).eq('user_id', userId);
  if (error) throw error;
};
