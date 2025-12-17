
import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

declare const Deno: {
  env: {
    get(key: string): string | undefined;
  };
};

// Environment Variables
const GEMINI_API_KEY = Deno.env.get('GEMINI_API_KEY');
const SUPABASE_URL = Deno.env.get('SUPABASE_URL');
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

// Helper: Call Gemini REST API
async function generateWithGemini(model: string, prompt: string, apiKey: string, systemInstruction?: string) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
  
  const payload: any = {
    contents: [{ parts: [{ text: prompt }] }]
  };

  if (systemInstruction) {
    payload.systemInstruction = { parts: [{ text: systemInstruction }] };
  }

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
     const errorText = await response.text();
     throw new Error(`Gemini API Error: ${response.status} - ${errorText}`);
  }

  const data = await response.json();
  return data.candidates?.[0]?.content?.parts?.[0]?.text || "";
}

serve(async (req) => {
  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  };

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const { userId, userEmail, profile, outline, topic, experienceContext, isAceMode, sources, apiKey } = await req.json();
    
    const supabaseAdmin = createClient(SUPABASE_URL ?? '', SUPABASE_SERVICE_ROLE_KEY ?? '');
    
    // Validate API Key - Use provided key if server key is missing (Local/Dev Fallback)
    const apiKeyToUse = GEMINI_API_KEY || apiKey; 
    
    if (!apiKeyToUse) {
       console.error("Missing Gemini API Key. Server env not set and client didn't provide one.");
       throw new Error("Server GEMINI_API_KEY missing. Please configure Edge Function secrets.");
    }

    console.log(`[Generate Long Form] Starting job for user ${userId} on topic: ${topic}`);

    // Construct Context from Sources
    const sourceText = sources.map((s: any) => s.content.substring(0, 1000)).join('\n\n');
    let completedText = "";
    
    // 2. Generate Sections Loop (Body Only)
    // Filter out items that look like "Intro" or "Outro" to prevent double generation
    const bodyOutline = outline.filter((item: any) => {
       const t = item.title.toLowerCase();
       const isIntro = t.includes('intro') || t.includes('서론') || t.includes('들어가며') || t.includes('opening');
       const isOutro = t.includes('outro') || t.includes('결론') || t.includes('마치며') || t.includes('conclusion');
       return !isIntro && !isOutro;
    });

    const model = isAceMode ? 'gemini-3-pro-preview' : 'gemini-2.5-flash';
    
    const aceSystemInstruction = isAceMode 
      ? "You are an expert editor participating in a High-Quality Long-Form Writing task. Write strictly in Korean (한국어). Critique your own draft for flow, logic, and style fidelity internally. IMPORTANT: Output ONLY the final refined content. Do NOT output the critique, planning, or thought process. Do NOT cite sources explicitly." 
      : undefined;

    for (let i = 0; i < bodyOutline.length; i++) {
      const item = bodyOutline[i];
      console.log(`Generating section ${i+1}/${bodyOutline.length}: ${item.title}`);
      
      const prompt = `
        Write the blog section: "${item.title}"
        Description: ${item.description}
        Topic: ${topic}
        Language: Korean (한국어)
        
        Previous Context: ${completedText.slice(-1000)}
        Sources: ${sourceText}
        Experience: ${experienceContext || ''}
        Persona Tone: ${profile.tone.join(', ')}
        
        Instructions:
        - This is one part of a larger article. 
        - **DO NOT write a general introduction to the whole article.** Focus ONLY on the content for this specific section title.
        - Start directly with the section's content.
        - Write strictly in Korean (한국어). Absolutely NO English paragraphs unless explaining a term.
        - Write in the persona's exact style/tone.
        - Do NOT output the section title again. Just the body text.
        - Use Markdown formatting.
        - **Do NOT** include citations, references, or text like '(Source: ...)' or '(소스 참조: ...)'.
        ${isAceMode ? '- CRITICAL: Do NOT output your internal thought process, critique, or planning. Output ONLY the final result.' : ''}
      `;
      
      try {
         const sectionContent = await generateWithGemini(model, prompt, apiKeyToUse, aceSystemInstruction);
         completedText += `\n\n## ${item.title}\n\n${sectionContent}`;
      } catch (geminiError: any) {
         console.error(`Section generation failed for ${item.title}:`, geminiError);
         if (model !== 'gemini-2.5-flash') {
            console.log("Retrying with Gemini Flash...");
            const sectionContent = await generateWithGemini('gemini-2.5-flash', prompt, apiKeyToUse);
            completedText += `\n\n## ${item.title}\n\n${sectionContent}`;
         } else {
            throw geminiError;
         }
      }
    }

    // 3. Generate Metadata & Final Touches (Hook Intro, Impact Outro, Recap)
    const metaPrompt = `
      Based on the full blog post content below, generate the finishing touches.
      
      Task:
      1. **Title:** A catchy title (in persona's style).
      2. **Hook Intro:** A compelling introduction paragraph that hooks the reader based on the content (do not just summarize, make it interesting).
      3. **Impact Outro:** A final conclusion paragraph that inspires change or action (different from the body's last paragraph).
      4. **Teaser Summary:** A one-paragraph short summary for the top of the post (Meta description).
      5. **Recap Bullets:** A list of 3-5 bullet points summarizing the KEY takeaways from the body content. This will be placed before the outro.
      
      Language: Korean (한국어)
      Content: ${completedText.substring(0, 20000)}...
      
      Output JSON: { "title": "", "intro": "", "outro": "", "summary": "", "recap": ["point 1", "point 2", ...] }
    `;
    let meta = { title: topic, intro: "", outro: "", summary: "", recap: [] };
    try {
       const metaJsonStr = await generateWithGemini('gemini-2.5-flash', metaPrompt, apiKeyToUse);
       const cleanJson = metaJsonStr.replace(/```json|```/g, '');
       meta = JSON.parse(cleanJson);
    } catch (e) {
       console.error("Meta generation fail (non-fatal)", e);
    }

    // 4. Assemble Final HTML
    let finalHtml = `<h1>${meta.title || topic}</h1>`;
    if (meta.summary) finalHtml += `<blockquote><strong>📝 요약 (Teaser)</strong><br/>${meta.summary}</blockquote>`;
    if (meta.intro) finalHtml += `<p>${meta.intro}</p><hr/>`;
    
    // Markdown to HTML conversion
    let bodyHtml = completedText
      .replace(/^## (.*$)/gim, '<h2>$1</h2>')
      .replace(/^# (.*$)/gim, '<h1>$1</h1>')
      .replace(/\*\*(.*)\*\*/gim, '<b>$1</b>')
      .replace(/\n/gim, '<br>');
      
    finalHtml += bodyHtml;
    
    // Add Recap Block
    if (meta.recap && meta.recap.length > 0) {
       finalHtml += `<div class="bg-slate-50 p-6 rounded-xl my-8 border border-slate-200">
          <h3 class="text-lg font-bold mb-4 flex items-center gap-2">💡 핵심 요약 (Recap)</h3>
          <ul class="list-disc pl-5 space-y-2">
             ${meta.recap.map((r: string) => `<li>${r}</li>`).join('')}
          </ul>
       </div><hr/>`;
    }

    if (meta.outro) finalHtml += `<h3>🚀 결론 (Impact)</h3><p>${meta.outro}</p>`;

    // 5. Save to DB
    const newId = crypto.randomUUID();
    const { error: dbError } = await supabaseAdmin.from('history').insert({
      id: newId,
      user_id: userId,
      original_topic: topic,
      content_type: 'BLOG',
      content: finalHtml,
      created_at: new Date().toISOString(),
      profile_id: profile.id
    });

    if (dbError) {
        console.error("DB Save Error:", dbError);
        throw new Error(`Database Error: ${dbError.message}`);
    }

    // NOTE: Email sending logic moved to Client Side to prevent timeouts
    console.log("Job completed successfully");

    return new Response(
      JSON.stringify({ success: true, id: newId }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error: any) {
    console.error("Job Failed:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
})
    