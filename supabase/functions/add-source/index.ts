
import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

declare const Deno: {
  env: {
    get(key: string): string | undefined;
  };
};

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

// Helper to clean HTML using Gemini (Raw Fetch to avoid SDK dependency issues in Deno)
async function cleanHtmlWithGemini(html: string, apiKey: string): Promise<string> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;
  
  // Truncate HTML to avoid token limits (approx 30k chars is safe for simple extraction)
  const truncatedHtml = html.substring(0, 30000);

  const payload = {
    contents: [{
      parts: [{
        text: `Extract the main article content from the following HTML. 
        Remove ads, navigation, scripts, and footers. 
        Return ONLY the clean text (markdown format is okay). 
        
        HTML: 
        ${truncatedHtml}`
      }]
    }]
  };

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });

  const data = await response.json();
  return data.candidates?.[0]?.content?.parts?.[0]?.text || "Content extraction failed.";
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) {
      throw new Error('Missing Authorization header')
    }

    const apiKey = authHeader.replace('Bearer ', '').trim()
    
    // Initialize Supabase Admin
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    // 1. Verify API Key using SHA-256
    const encoder = new TextEncoder();
    const data = encoder.encode(apiKey);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const keyHash = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');

    const { data: keyData, error: keyError } = await supabaseAdmin
      .from('api_keys')
      .select('user_id')
      .eq('key_hash', keyHash)
      .single()

    if (keyError || !keyData) {
      return new Response(
        JSON.stringify({ error: 'Invalid API Key' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const userId = keyData.user_id
    const { profile_id, category, content, url, title } = await req.json()

    // 2. Validation
    if (!profile_id || !category) {
      throw new Error('Missing required fields: profile_id, category')
    }
    if (!content && !url) {
      throw new Error('Must provide either "content" or "url"')
    }

    let finalContent = content || "";
    let finalTitle = title || "API Uploaded Source";

    // 3. Process URL (if provided)
    if (url) {
      console.log(`Fetching URL: ${url}`);
      try {
        const urlRes = await fetch(url);
        const html = await urlRes.text();
        
        // Extract Title from HTML if not provided
        if (!title) {
          const titleMatch = html.match(/<title>(.*?)<\/title>/);
          finalTitle = titleMatch ? titleMatch[1] : url;
        }

        // Clean Content using Gemini
        const geminiKey = Deno.env.get('GEMINI_API_KEY');
        if (geminiKey) {
          finalContent = await cleanHtmlWithGemini(html, geminiKey);
        } else {
          // Fallback if no Gemini Key configured on server
          finalContent = html.replace(/<[^>]*>?/gm, ''); // Naive strip
        }
      } catch (e) {
        throw new Error(`Failed to fetch URL: ${e.message}`);
      }
    }

    // 4. Insert into Sources
    const newId = crypto.randomUUID();
    const { error: insertError } = await supabaseAdmin
      .from('sources')
      .insert({
        id: newId,
        user_id: userId,
        title: finalTitle,
        content: finalContent,
        type: url ? 'url' : 'text',
        category: category, // 'STYLE' or 'KNOWLEDGE'
        date_added: Date.now(),
        metadata: {
          profileId: profile_id,
          source: 'api',
          originalUrl: url
        }
      })

    if (insertError) throw insertError

    // 5. Update Usage
    supabaseAdmin
      .from('api_keys')
      .update({ last_used_at: Date.now() })
      .eq('key_hash', keyHash)
      .then(() => {})

    return new Response(
      JSON.stringify({ 
        success: true, 
        id: newId,
        message: 'Source added successfully',
        extracted_length: finalContent.length
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )

  } catch (error: any) {
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})