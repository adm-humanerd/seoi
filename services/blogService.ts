
import { supabase } from './supabaseClient.ts';
import { BlogPost } from '../types.ts';
import { getGenAI } from './geminiService.ts';

// SQL Fix Script for Console (Optimized for Performance)
const MISSING_TABLE_SQL = `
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
  // Schema Cache Error
  if (
    error.code === 'PGRST205' || 
    error.code === 'PGRST204' || 
    error.message?.includes('Could not find the table') || 
    error.message?.includes('Could not find the') || // General column error
    error.message?.includes('slug')
  ) {
    console.warn("%c⚠️ [DB 성능 최적화 필요] 아래 SQL을 복사하여 Supabase SQL Editor에서 실행하세요:", "color: #ff4b4b; font-weight: bold; font-size: 12px;");
    console.log(MISSING_TABLE_SQL);
    alert("데이터베이스 최적화가 필요합니다. 개발자 도구(F12) 콘솔을 확인하여 SQL 스크립트를 실행해주세요.");
    throw new Error("DB 스키마 오류: 콘솔을 확인하세요.");
  }
  throw error;
};

// Generate English slug using Gemini
const generateEnglishSlug = async (title: string): Promise<string> => {
  try {
    const ai = getGenAI();
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: `Translate the following blog post title into English and format it as a URL slug.
      
      Rules:
      1. Use lowercase English letters only.
      2. Use hyphens (-) instead of spaces.
      3. Remove special characters.
      4. Maximum length: 25 characters.
      5. Output ONLY the slug string. No explanation.

      Title: "${title}"`,
    });
    
    let slug = response.text?.trim() || "";
    // Clean up
    slug = slug.replace(/[^a-z0-9-]/g, '').replace(/-+/g, '-').replace(/^-|-$/g, '');
    
    // Fallback
    if (!slug) {
      slug = `post-${Date.now().toString().slice(-6)}`;
    }
    
    return slug;
  } catch (e) {
    console.warn("Slug generation failed, using timestamp fallback", e);
    return `post-${Date.now().toString().slice(-6)}`;
  }
};

export const getPosts = async (): Promise<BlogPost[]> => {
  const { data, error } = await supabase
    .from('posts')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) {
    if (error.code === 'PGRST205') {
       console.warn("⚠️ Missing Table 'posts'. See console for SQL fix.");
       console.log(MISSING_TABLE_SQL);
    } else {
       console.error("Error fetching posts:", error);
    }
    return [];
  }
  return data || [];
};

// NEW: Lightweight fetch for internal linking and recommendations
export const getPostMetaList = async (): Promise<BlogPost[]> => {
  const { data, error } = await supabase
    .from('posts')
    .select('id, title, slug, category, created_at')
    .order('created_at', { ascending: false });
    
  if (error) {
    console.error("Error fetching post meta:", error);
    return [];
  }
  
  // Return typed objects with placeholder content to satisfy BlogPost interface
  return (data || []).map((p: any) => ({
    id: p.id,
    title: p.title,
    slug: p.slug,
    category: p.category,
    created_at: p.created_at,
    content: "", // Placeholder for metadata-only fetch
    excerpt: ""  // Placeholder
  })) as BlogPost[];
};

export const getPost = async (idOrSlug: string): Promise<BlogPost | null> => {
  // Try finding by slug first (if it doesn't look like a UUID)
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(idOrSlug);
  
  let query = supabase.from('posts').select('*');
  
  if (isUuid) {
    query = query.eq('id', idOrSlug);
  } else {
    query = query.eq('slug', idOrSlug);
  }

  const { data, error } = await query.single();
  
  if (error) {
    return null;
  }
  return data;
};

export const savePost = async (post: Partial<BlogPost>): Promise<BlogPost> => {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("로그인이 필요합니다.");

  // 1. Create excerpt
  const tempDiv = document.createElement('div');
  tempDiv.innerHTML = post.content || '';
  const plainText = tempDiv.textContent || tempDiv.innerText || '';
  const excerpt = plainText.substring(0, 150) + (plainText.length > 150 ? '...' : '');

  // 2. Semantic Hierarchy Enforcer (H1 -> H2)
  const sanitizedContent = (post.content || '')
    .replace(/<h1/gi, '<h2')
    .replace(/<\/h1>/gi, '</h2>');

  // 3. Generate Slug if missing
  let slug = post.slug;
  if (!slug && post.title) {
    slug = await generateEnglishSlug(post.title);
    
    // Check for collision (naive check)
    // If collision, we append a random string
    const { data: existing } = await supabase.from('posts').select('id').eq('slug', slug).maybeSingle();
    if (existing && existing.id !== post.id) {
       slug = `${slug}-${Math.random().toString(36).substring(2, 6)}`;
    }
  }

  const payload: any = {
    ...post,
    content: sanitizedContent,
    excerpt,
    category: post.category || 'General',
    slug,
    author_id: user.id,
    updated_at: new Date().toISOString(),
  };
  
  if (!post.id) {
    delete payload.id;
  }

  const { data, error } = await supabase
    .from('posts')
    .upsert(payload)
    .select()
    .single();

  if (error) handleTableError(error);
  return data;
};

export const deletePost = async (id: string) => {
   const { error } = await supabase.from('posts').delete().eq('id', id);
   if (error) handleTableError(error);
};

export const uploadBlogImage = async (file: File): Promise<string> => {
  const fileName = `${Date.now()}_${Math.random().toString(36).substring(7)}_${file.name.replace(/[^a-zA-Z0-9.]/g, '')}`;
  
  const { error: uploadError } = await supabase.storage
    .from('blog-assets')
    .upload(fileName, file, {
      cacheControl: '3600',
      upsert: false
    });

  if (uploadError) {
    console.error("Upload error:", uploadError);
    if (uploadError.message.includes("Bucket not found") || uploadError.message.includes("row not found")) {
      const msg = "Storage Bucket 'blog-assets' missing. Check console for SQL.";
      console.warn(msg);
      console.log(MISSING_TABLE_SQL);
      alert(msg);
    }
    throw new Error(`이미지 업로드 실패: ${uploadError.message}`);
  }

  const { data } = supabase.storage
    .from('blog-assets')
    .getPublicUrl(fileName);

  return data.publicUrl;
};

export const uploadBase64Image = async (base64Data: string): Promise<string> => {
  try {
    const matches = base64Data.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
    if (!matches || matches.length !== 3) return base64Data;
    
    const type = matches[1];
    const data = matches[2];
    const extension = type.split('/')[1] || 'png';

    const byteCharacters = atob(data);
    const byteNumbers = new Array(byteCharacters.length);
    for (let i = 0; i < byteCharacters.length; i++) {
      byteNumbers[i] = byteCharacters.charCodeAt(i);
    }
    const byteArray = new Uint8Array(byteNumbers);
    const blob = new Blob([byteArray], { type });

    const fileName = `ai_thumb_${Date.now()}_${Math.random().toString(36).substring(7)}.${extension}`;
    
    const { error: uploadError } = await supabase.storage
      .from('blog-assets')
      .upload(fileName, blob, { contentType: type, upsert: false });

    if (uploadError) throw uploadError;

    const { data: urlData } = supabase.storage
      .from('blog-assets')
      .getPublicUrl(fileName);

    return urlData.publicUrl;
  } catch (error) {
    console.error("Base64 auto-upload failed:", error);
    return base64Data;
  }
};
