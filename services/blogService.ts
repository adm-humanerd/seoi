
import { supabase } from './supabaseClient.ts';
import { BlogPost } from '../types.ts';

// SQL Fix Script for Console (To help developers fix the DB)
const MISSING_TABLE_SQL = `
-- [Supabase SQL Editor에서 실행하여 테이블을 생성하세요]

-- 1. posts 테이블 생성 (category 컬럼 포함)
create table if not exists public.posts (
  id uuid default gen_random_uuid() primary key,
  title text not null,
  content text,
  excerpt text,
  category text,  -- 카테고리 컬럼 추가됨
  author_id uuid references auth.users(id) default auth.uid(),
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now())
);

-- (선택) 기존 테이블이 있다면 category 컬럼 추가
do $$ 
begin 
  if not exists (select 1 from information_schema.columns where table_name='posts' and column_name='category') then 
    alter table public.posts add column category text; 
  end if; 
end $$;

-- 2. RLS(보안) 활성화
alter table public.posts enable row level security;

-- 3. 정책 설정
-- 누구나 조회 가능 (정책이 없을 경우에만 생성)
do $$ 
begin
  if not exists (select 1 from pg_policies where tablename = 'posts' and policyname = 'Public posts are viewable by everyone') then
    create policy "Public posts are viewable by everyone" on public.posts for select using (true);
  end if;
  
  if not exists (select 1 from pg_policies where tablename = 'posts' and policyname = 'Authenticated users can insert posts') then
    create policy "Authenticated users can insert posts" on public.posts for insert with check (auth.role() = 'authenticated');
  end if;

  if not exists (select 1 from pg_policies where tablename = 'posts' and policyname = 'Users can update own posts') then
    create policy "Users can update own posts" on public.posts for update using (auth.uid() = author_id);
  end if;

  if not exists (select 1 from pg_policies where tablename = 'posts' and policyname = 'Users can delete own posts') then
    create policy "Users can delete own posts" on public.posts for delete using (auth.uid() = author_id);
  end if;
end $$;

-- 4. 이미지 업로드용 Storage 버킷 생성 (이미 존재하면 무시)
insert into storage.buckets (id, name, public) values ('blog-assets', 'blog-assets', true)
on conflict (id) do nothing;

-- Storage 정책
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
  if (error.code === 'PGRST205' || error.message?.includes('Could not find the table') || error.message?.includes('404')) {
    console.warn("%c⚠️ [DB 오류 해결 가이드] 'posts' 테이블이 없습니다. 아래 SQL을 복사하여 Supabase SQL Editor에서 실행하세요:", "color: #ff4b4b; font-weight: bold; font-size: 12px;");
    console.log(MISSING_TABLE_SQL);
    throw new Error("데이터베이스에 'posts' 테이블이 없습니다. 브라우저 콘솔(F12)에 출력된 SQL 생성 스크립트를 확인하세요.");
  }
  throw error;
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

export const getPost = async (id: string): Promise<BlogPost | null> => {
  const { data, error } = await supabase
    .from('posts')
    .select('*')
    .eq('id', id)
    .single();
  if (error) {
    console.error("Error fetching post:", error);
    return null;
  }
  return data;
};

export const savePost = async (post: Partial<BlogPost>): Promise<BlogPost> => {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("로그인이 필요합니다.");

  // 1. Create a plain text excerpt from HTML content
  const tempDiv = document.createElement('div');
  tempDiv.innerHTML = post.content || '';
  const plainText = tempDiv.textContent || tempDiv.innerText || '';
  const excerpt = plainText.substring(0, 150) + (plainText.length > 150 ? '...' : '');

  // 2. Semantic Hierarchy Enforcer:
  // Convert all H1 tags in the body to H2.
  // The actual Blog Post Page uses the Title field as the H1.
  // Having H1s in the body ruins SEO and visual hierarchy.
  const sanitizedContent = (post.content || '')
    .replace(/<h1\b[^>]*>/gi, '<h2>')
    .replace(/<\/h1>/gi, '</h2>');

  const payload = {
    ...post,
    content: sanitizedContent, // Use fixed content
    excerpt,
    category: post.category || 'General', // Default category
    author_id: user.id,
    updated_at: new Date().toISOString(),
  };
  
  // If creating new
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
    
    // Help user identify missing bucket issue
    if (uploadError.message.includes("Bucket not found") || uploadError.message.includes("row not found")) {
      const msg = "Supabase Storage에 'blog-assets' 버킷이 존재하지 않습니다. F12 콘솔의 SQL 스크립트를 확인하여 버킷을 생성하세요.";
      console.warn(msg);
      console.log(MISSING_TABLE_SQL); // Also log SQL here as it contains bucket creation
      alert(msg);
    }
    
    throw new Error(`이미지 업로드 실패: ${uploadError.message}`);
  }

  const { data } = supabase.storage
    .from('blog-assets')
    .getPublicUrl(fileName);

  return data.publicUrl;
};

// Base64 문자열을 이미지 파일로 변환하여 업로드하는 함수
export const uploadBase64Image = async (base64Data: string): Promise<string> => {
  try {
    // 1. Data URI 형식 파싱 (data:image/png;base64,...)
    const matches = base64Data.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
    if (!matches || matches.length !== 3) {
      // Base64 형식이 아니면 그대로 반환 (이미 URL일 수 있음)
      return base64Data;
    }
    const type = matches[1];
    const data = matches[2];
    const extension = type.split('/')[1] || 'png';

    // 2. Base64 -> Blob 변환
    const byteCharacters = atob(data);
    const byteNumbers = new Array(byteCharacters.length);
    for (let i = 0; i < byteCharacters.length; i++) {
      byteNumbers[i] = byteCharacters.charCodeAt(i);
    }
    const byteArray = new Uint8Array(byteNumbers);
    const blob = new Blob([byteArray], { type });

    // 3. 업로드
    const fileName = `ai_thumb_${Date.now()}_${Math.random().toString(36).substring(7)}.${extension}`;
    
    const { error: uploadError } = await supabase.storage
      .from('blog-assets')
      .upload(fileName, blob, {
        contentType: type,
        upsert: false
      });

    if (uploadError) {
      console.error("Thumbnail upload error:", uploadError);
      if (uploadError.message.includes("Bucket not found")) {
         console.warn("Storage bucket missing. Using Base64 fallback.");
      }
      throw uploadError;
    }

    // 4. Public URL 획득
    const { data: urlData } = supabase.storage
      .from('blog-assets')
      .getPublicUrl(fileName);

    return urlData.publicUrl;
  } catch (error) {
    console.error("Base64 auto-upload failed:", error);
    return base64Data; // 실패 시 원본 Base64 반환 (이미지는 깨지지 않게)
  }
};
