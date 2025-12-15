
import { supabase } from './supabaseClient.ts';
import { BlogPost } from '../types/index.ts';
import { getGenAI } from './geminiService.ts';
import { 
  fetchPosts, 
  fetchPostMetaList, 
  fetchPostByIdOrSlug, 
  upsertPost, 
  removePost, 
  checkSlugCollision,
  uploadImageToStorage 
} from './db/blog.ts';

// Exports for UI consumption
export { fetchPosts as getPosts, fetchPostMetaList as getPostMetaList };

export const getPost = async (idOrSlug: string): Promise<BlogPost | null> => {
  return fetchPostByIdOrSlug(idOrSlug);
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

export const savePost = async (post: Partial<BlogPost>): Promise<BlogPost> => {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("로그인이 필요합니다.");

  // 1. Business Logic: Create excerpt
  const tempDiv = document.createElement('div');
  tempDiv.innerHTML = post.content || '';
  const plainText = tempDiv.textContent || tempDiv.innerText || '';
  const excerpt = plainText.substring(0, 150) + (plainText.length > 150 ? '...' : '');

  // 2. Business Logic: Semantic Hierarchy Enforcer (H1 -> H2)
  const sanitizedContent = (post.content || '')
    .replace(/<h1/gi, '<h2')
    .replace(/<\/h1>/gi, '</h2>');

  // 3. Business Logic: Generate Slug if missing
  let slug = post.slug;
  if (!slug && post.title) {
    slug = await generateEnglishSlug(post.title);
    
    // Check for collision via DB service
    const isCollision = await checkSlugCollision(slug, post.id);
    if (isCollision) {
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

  // 4. DB Call
  return upsertPost(payload);
};

export const deletePost = async (id: string) => {
   return removePost(id);
};

export const uploadBlogImage = async (file: File): Promise<string> => {
  const fileName = `${Date.now()}_${Math.random().toString(36).substring(7)}_${file.name.replace(/[^a-zA-Z0-9.]/g, '')}`;
  return uploadImageToStorage('blog-assets', fileName, file);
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
    
    return uploadImageToStorage('blog-assets', fileName, blob, type);
  } catch (error) {
    console.error("Base64 auto-upload failed:", error);
    return base64Data;
  }
};
