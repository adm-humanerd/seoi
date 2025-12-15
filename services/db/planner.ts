
import { supabase } from '../supabaseClient.ts';
import { performDbOperation } from './core.ts';
import { Campaign, ContentNode } from '../../types.ts';

export const MISSING_PLANNER_TABLE_SQL = `
-- [Supabase SQL Editor에서 실행하여 Planner 기능을 활성화하세요]

create table if not exists public.campaigns (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id),
  profile_id text,
  title text,
  goal text,
  status text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now())
);

do $$ begin 
  if not exists (select 1 from information_schema.columns where table_name='campaigns' and column_name='profile_id') then 
    alter table public.campaigns add column profile_id text; 
  end if; 
end $$;

create table if not exists public.content_nodes (
  id uuid default gen_random_uuid() primary key,
  campaign_id uuid references campaigns(id) on delete cascade,
  parent_id uuid references content_nodes(id) on delete cascade,
  type text,
  title text,
  outline text,
  content_type text,
  status text,
  generated_content_id text,
  platform text,
  scheduled_date bigint,
  order_index int default 0,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

do $$ begin 
  if not exists (select 1 from information_schema.columns where table_name='content_nodes' and column_name='order_index') then 
    alter table public.content_nodes add column order_index int default 0; 
  end if; 
  if not exists (select 1 from information_schema.columns where table_name='content_nodes' and column_name='scheduled_date') then 
    alter table public.content_nodes add column scheduled_date bigint; 
  end if; 
end $$;

alter table public.campaigns enable row level security;
alter table public.content_nodes enable row level security;

drop policy if exists "Users can manage own campaigns" on public.campaigns;
create policy "Users can manage own campaigns" on public.campaigns for all using (auth.uid() = user_id);

drop policy if exists "Users can manage own content nodes" on public.content_nodes;
create policy "Users can manage own content nodes" on public.content_nodes for all using (
    exists (
      select 1 from public.campaigns 
      where campaigns.id = content_nodes.campaign_id 
      and campaigns.user_id = auth.uid()
    )
);

NOTIFY pgrst, 'reload schema';
`;

export const fetchCampaigns = async (userId: string, profileId?: string): Promise<Campaign[]> => {
  let query = supabase.from('campaigns').select('*').eq('user_id', userId);

  if (profileId) {
    query = query.eq('profile_id', profileId);
  }

  const { data, error } = await query.order('created_at', { ascending: false });

  if (error) {
    if (error.code === 'PGRST204' || error.message?.includes('profile_id')) {
       console.warn("%c⚠️ [Planner Table Missing Column] Run SQL below.", "color: #ff4b4b; font-weight: bold;");
       console.log(MISSING_PLANNER_TABLE_SQL);
       throw new Error("MISSING_PROFILE_ID_COLUMN");
    }
    if (error.code === '42P01') {
       console.warn("%c⚠️ [Planner Table Missing] Run SQL below.", "color: #ff4b4b; font-weight: bold;");
       console.log(MISSING_PLANNER_TABLE_SQL);
       throw new Error("PLANNER_TABLE_MISSING");
    }
    console.error('Error fetching campaigns:', error);
    return [];
  }

  return data.map((item: any) => ({
    id: item.id,
    profileId: item.profile_id,
    title: item.title,
    goal: item.goal,
    status: item.status,
    createdAt: new Date(item.created_at).getTime(),
    updatedAt: item.updated_at ? new Date(item.updated_at).getTime() : undefined
  }));
};

export const createCampaign = async (userId: string, title: string, goal?: string, profileId?: string): Promise<Campaign> => {
  const payload = {
    user_id: userId,
    profile_id: profileId,
    title: title,
    goal: goal,
    status: 'PLANNING',
    created_at: Date.now()
  };
  const result = await performDbOperation('INSERT', 'campaigns', payload);
  const data = result[0];
  return {
    id: data.id,
    profileId: data.profile_id,
    title: data.title,
    goal: data.goal,
    status: data.status,
    createdAt: new Date(data.created_at).getTime()
  };
};

export const deleteCampaign = async (campaignId: string) => {
  const { error } = await supabase.from('campaigns').delete().eq('id', campaignId);
  if (error) throw error;
};

export const fetchContentNodes = async (campaignId: string): Promise<ContentNode[]> => {
  const { data, error } = await supabase
    .from('content_nodes')
    .select('*')
    .eq('campaign_id', campaignId)
    .order('order_index', { ascending: true })
    .order('created_at', { ascending: true });

  if (error) return [];

  return data.map((item: any) => ({
    id: item.id,
    campaignId: item.campaign_id,
    parentId: item.parent_id,
    type: item.type,
    title: item.title,
    outline: item.outline,
    contentType: item.content_type,
    status: item.status,
    generatedContentId: item.generated_content_id,
    platform: item.platform,
    scheduledDate: item.scheduled_date ? Number(item.scheduled_date) : undefined,
    orderIndex: item.order_index || 0
  }));
};

export const createContentNode = async (node: Omit<ContentNode, 'id'>): Promise<ContentNode> => {
  let nextOrderIndex = 0;
  
  try {
    const { data: maxOrderData, error } = await supabase
      .from('content_nodes')
      .select('order_index')
      .eq('campaign_id', node.campaignId)
      .order('order_index', { ascending: false })
      .limit(1)
      .maybeSingle();
      
    if (!error && maxOrderData) {
      nextOrderIndex = (maxOrderData.order_index ?? -1) + 1;
    }
  } catch (e) {
    console.warn("Could not fetch max order index, defaulting to 0");
  }

  const payload = {
    campaign_id: node.campaignId,
    parent_id: node.parentId,
    type: node.type,
    title: node.title,
    outline: node.outline,
    content_type: node.contentType,
    status: node.status,
    platform: node.platform,
    order_index: nextOrderIndex,
    created_at: Date.now()
  };
  const result = await performDbOperation('INSERT', 'content_nodes', payload);
  const data = result[0];
  return {
    ...node,
    id: data.id,
    orderIndex: data.order_index
  };
};

export const updateContentNodeStatus = async (nodeId: string, status: string, generatedContentId?: string) => {
  const payload: any = { status };
  if (generatedContentId) {
    payload.generated_content_id = generatedContentId;
  }
  await performDbOperation('UPDATE', 'content_nodes', payload, { id: nodeId });
};

export const updateContentNode = async (nodeId: string, updates: Partial<ContentNode>) => {
  const payload: any = {};
  if (updates.title !== undefined) payload.title = updates.title;
  if (updates.outline !== undefined) payload.outline = updates.outline;
  if (updates.status !== undefined) payload.status = updates.status;
  if (updates.scheduledDate !== undefined) payload.scheduled_date = updates.scheduledDate;
  
  await performDbOperation('UPDATE', 'content_nodes', payload, { id: nodeId });
};

export const deleteContentNode = async (nodeId: string) => {
  await supabase.from('content_nodes').delete().eq('id', nodeId);
};

export const reorderContentNodes = async (updates: {id: string, orderIndex: number}[]) => {
  const promises = updates.map(update => 
    supabase
      .from('content_nodes')
      .update({ order_index: update.orderIndex })
      .eq('id', update.id)
  );
  
  await Promise.all(promises);
};
