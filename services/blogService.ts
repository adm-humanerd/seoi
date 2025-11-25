import { supabase } from './supabaseClient.ts';
import { BlogPost } from '../types.ts';

export const getPosts = async (): Promise<BlogPost[]> => {
  const { data, error } = await supabase
    .from('posts')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) {
    console.error("Error fetching posts:", error);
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

  // Create a plain text excerpt from HTML content
  const tempDiv = document.createElement('div');
  tempDiv.innerHTML = post.content || '';
  const plainText = tempDiv.textContent || tempDiv.innerText || '';
  const excerpt = plainText.substring(0, 150) + (plainText.length > 150 ? '...' : '');

  const payload = {
    ...post,
    excerpt,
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

  if (error) throw error;
  return data;
};

export const deletePost = async (id: string) => {
   const { error } = await supabase.from('posts').delete().eq('id', id);
   if (error) throw error;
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
      const msg = "Supabase Storage에 'blog-assets' 버킷이 존재하지 않습니다. SQL Editor에서 버킷 생성 스크립트를 실행해주세요.";
      console.warn(msg);
      alert(msg);
    }
    
    throw new Error(`이미지 업로드 실패: ${uploadError.message}`);
  }

  const { data } = supabase.storage
    .from('blog-assets')
    .getPublicUrl(fileName);

  return data.publicUrl;
};