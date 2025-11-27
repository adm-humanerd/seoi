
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
