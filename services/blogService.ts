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

  // Excerpt generation (simple first 150 chars)
  const excerpt = post.content ? post.content.substring(0, 150).replace(/[#*`]/g, '') + '...' : '';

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

/**
 * Uploads a file to Supabase Storage 'blog-assets' bucket
 * Returns the public URL
 */
export const uploadBlogAsset = async (file: File): Promise<string> => {
  // 1. Sanitize filename
  const fileExt = file.name.split('.').pop();
  const fileName = `${Date.now()}-${Math.random().toString(36).substring(2, 9)}.${fileExt}`;
  const filePath = `${fileName}`;

  // 2. Upload
  const { error: uploadError } = await supabase.storage
    .from('blog-assets')
    .upload(filePath, file);

  if (uploadError) {
    throw new Error(`Upload failed: ${uploadError.message}`);
  }

  // 3. Get Public URL
  const { data } = supabase.storage
    .from('blog-assets')
    .getPublicUrl(filePath);

  return data.publicUrl;
};
