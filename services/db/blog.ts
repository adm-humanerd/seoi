
import { supabase } from '../supabaseClient.ts';
import { BlogPost } from '../../types/index.ts';

// SQL Fix Script for Console (Moved from blogService)
export const MISSING_BLOG_TABLE_SQL = `
-- [Supabase SQL Editor에서 실행하여 DB 성능을 최적화하세요]

-- 1. 테이블 생성 (존재하지 않을 경우)
create table if not exists public.posts (
  id uuid default gen_random_uuid() primary key,
  title text not null,
  content text,
  excerpt text,
  category text,
  slug text unique,
  author_id uuid references auth.users(id) default (select auth.uid()), -- 최적화
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now())
);

-- 2. 컬럼 안전 추가
do $$ 
begin 
  if not exists (select 1 from information_schema.columns where table_name='posts' and column_name='category') then 
    alter table public.posts add column category text; 
  end if;
  if not exists (select 1 from information_schema.columns where table_name='posts' and column_name='slug') then 
    alter table public.posts add column slug text unique; 
  end if; 
end $$;

-- 3. RLS 활성화
alter table public.posts enable row level security;
alter table public.sources enable row level security;
alter table public.profiles enable row level security;
alter table public.history enable row level security;

-- 4. [중요] 기존의 느린 정책 삭제 및 최적화된 정책 재생성
-- (select auth.uid()) 래핑을 통해 쿼리 성능을 대폭 향상시킵니다.

-- === POSTS TABLE ===
drop policy if exists "Public posts are viewable by everyone" on public.posts;
drop policy if exists "Authenticated users can insert posts" on public.posts;
drop policy if exists "Users can update own posts" on public.posts;
drop policy if exists "Users can delete own posts" on public.posts;

create policy "Public posts are viewable by everyone" on public.posts for select using (true);
create policy "Authenticated users can insert posts" on public.posts for insert with check (auth.role() = 'authenticated');
create policy "Users can update own posts" on public.posts for update using (author_id = (select auth.uid()));
create policy "Users can delete own posts" on public.posts for delete using (author_id = (select auth.uid()));

-- === SOURCES TABLE ===
drop policy if exists "Users can see their own sources" on public.sources;
drop policy if exists "Users can insert their own sources" on public.sources;
drop policy if exists "Users can update their own sources" on public.sources;
drop policy if exists "Users can delete their own sources" on public.sources;

create policy "Users can see their own sources" on public.sources for select using (user_id = (select auth.uid()));
create policy "Users can insert their own sources" on public.sources for insert with check (user_id = (select auth.uid()));
create policy "Users can update their own sources" on public.sources for update using (user_id = (select auth.uid()));
create policy "Users can delete their own sources" on public.sources for delete using (user_id = (select auth.uid()));

-- === PROFILES TABLE (중복 정책 해결) ===
-- 기존 정책 이름들을 알 수 없으므로 광범위하게 삭제 시도
drop policy if exists "Users can see their own profile" on public.profiles;
drop policy if exists "Users can insert/update their own profile" on public.profiles;

create policy "Users can see their own profile" on public.profiles for select using (user_id = (select auth.uid()));
create policy "Users can insert their own profile" on public.profiles for insert with check (user_id = (select auth.uid()));
create policy "Users can update their own profile" on public.profiles for update using (user_id = (select auth.uid()));
create policy "Users can delete their own profile" on public.profiles for delete using (user_id = (select auth.uid()));

-- === HISTORY TABLE ===
drop policy if exists "Users can see their own history" on public.history;
drop policy if exists "Users can insert their own history" on public.history;
drop policy if exists "Users can update their own history" on public.history;
drop policy if exists "Users can delete their own history" on public.history;

create policy "Users can see their own history" on public.history for select using (user_id = (select auth.uid()));
create policy "Users can insert their own history" on public.history for insert with check (user_id = (select auth.uid()));
create policy "Users can update their own history" on public.history for update using (user_id = (select auth.uid()));
create policy "Users can delete their own history" on public.history for delete using (user_id = (select auth.uid()));

-- 5. Storage 버킷 설정
insert into storage.buckets (id, name, public) values ('blog-assets', 'blog-assets', true)
on conflict (id) do nothing;

do $$
begin
  if not exists (select 1 from pg_policies where tablename = 'objects' and policyname = 'Public Access') then
    create policy "Public Access" on storage.objects for select using ( bucket_id = 'blog-assets' );
  end if;
  if not exists (select 1 from pg_policies where tablename = 'objects' and policyname = 'Auth Upload') then
    create policy "Auth Upload" on storage.objects for insert with check ( bucket_id = 'blog-assets' and auth.role() = 'authenticated' );
  end if;
end $$;
`;

const handleTableError = (error: any) => {
  // PGRST205: Relation not found (Table missing)
  // PGRST204: Column not found
  if (
    error.code === 'PGRST205' || 
    error.code === 'PGRST204' || 
    error.message?.includes('Could not find the table') || 
    error.message?.includes('Could not find the') || 
    error.message?.includes('slug')
  ) {
    console.warn("%c⚠️ [DB 성능 최적화 필요] 아래 SQL을 복사하여 Supabase SQL Editor에서 실행하세요:", "color: #ff4b4b; font-weight: bold; font-size: 12px;");
    console.log(MISSING_BLOG_TABLE_SQL);
    alert("데이터베이스 최적화가 필요합니다. 개발자 도구(F12) 콘솔을 확인하여 SQL 스크립트를 실행해주세요.");
    throw new Error("DB 스키마 오류: 콘솔을 확인하세요.");
  }
  throw error;
};

export const fetchPosts = async (): Promise<BlogPost[]> => {
  const { data, error } = await supabase
    .from('posts')
    .select('*')
    .order('created_at', { ascending: false });
  
  if (error) {
    if (error.code === 'PGRST205') {
       console.warn("⚠️ Missing Table 'posts'. See console for SQL fix.");
       console.log(MISSING_BLOG_TABLE_SQL);
    } else {
       console.error("Error fetching posts:", error);
    }
    return [];
  }
  return data || [];
};

export const fetchPostMetaList = async (): Promise<BlogPost[]> => {
  const { data, error } = await supabase
    .from('posts')
    .select('id, title, slug, category, created_at')
    .order('created_at', { ascending: false });
    
  if (error) {
    console.error("Error fetching post meta:", error);
    return [];
  }
  
  // Return typed objects with placeholder content
  return (data || []).map((p: any) => ({
    ...p,
    content: "", 
    excerpt: ""  
  })) as BlogPost[];
};

export const fetchPostByIdOrSlug = async (idOrSlug: string): Promise<BlogPost | null> => {
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(idOrSlug);
  
  let query = supabase.from('posts').select('*');
  if (isUuid) {
    query = query.eq('id', idOrSlug);
  } else {
    query = query.eq('slug', idOrSlug);
  }

  const { data, error } = await query.single();
  if (error) return null;
  return data;
};

export const checkSlugCollision = async (slug: string, excludeId?: string): Promise<boolean> => {
    const { data: existing } = await supabase.from('posts').select('id').eq('slug', slug).maybeSingle();
    if (existing && existing.id !== excludeId) {
        return true;
    }
    return false;
}

export const upsertPost = async (payload: any): Promise<BlogPost> => {
  const { data, error } = await supabase
    .from('posts')
    .upsert(payload)
    .select()
    .single();

  if (error) handleTableError(error);
  return data;
};

export const removePost = async (id: string) => {
   const { error } = await supabase.from('posts').delete().eq('id', id);
   if (error) handleTableError(error);
};

export const uploadImageToStorage = async (bucket: string, path: string, file: File | Blob, contentType?: string): Promise<string> => {
  const { error: uploadError } = await supabase.storage
    .from(bucket)
    .upload(path, file, {
      cacheControl: '3600',
      upsert: false,
      contentType
    });

  if (uploadError) {
    console.error("Upload error:", uploadError);
    if (uploadError.message.includes("Bucket not found") || uploadError.message.includes("row not found")) {
      const msg = `Storage Bucket '${bucket}' missing. Check console for SQL.`;
      console.warn(msg);
      console.log(MISSING_BLOG_TABLE_SQL);
      throw new Error(msg);
    }
    throw new Error(`이미지 업로드 실패: ${uploadError.message}`);
  }

  const { data } = supabase.storage
    .from(bucket)
    .getPublicUrl(path);

  return data.publicUrl;
};
