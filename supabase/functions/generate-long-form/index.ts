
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

const EMAIL_STYLES = `
  body { font-family: 'Pretendard', 'Helvetica Neue', Arial, sans-serif; background-color: #F8F9FA; color: #333; margin: 0; padding: 0; line-height: 1.6; }
  .container { max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.05); border: 1px solid #eee; }
  .header { background-color: #1A1D21; padding: 32px 24px; text-align: center; }
  .header h1 { color: #ffffff; margin: 0; font-size: 20px; font-weight: 700; letter-spacing: -0.5px; }
  .logo { font-size: 24px; font-weight: 900; color: #97A07C; display: block; margin-bottom: 8px; }
  .content { padding: 40px 32px; }
  .greeting { font-size: 20px; font-weight: 800; color: #1a1a1a; margin-bottom: 20px; letter-spacing: -0.5px; }
  .message { color: #4B5563; margin-bottom: 32px; font-size: 16px; line-height: 1.7; }
  .card { background-color: #F8FAFC; padding: 24px; border-radius: 16px; margin-bottom: 32px; border: 1px solid #E2E8F0; }
  .card-item { margin-bottom: 12px; display: flex; justify-content: space-between; align-items: center; }
  .card-item:last-child { margin-bottom: 0; }
  .label { font-size: 12px; color: #64748B; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; }
  .value { font-size: 15px; color: #0F172A; font-weight: 600; text-align: right; }
  .btn { display: block; width: 100%; background-color: #97A07C; color: #ffffff !important; padding: 18px 0; text-decoration: none; border-radius: 12px; font-weight: 800; font-size: 16px; text-align: center; transition: background-color 0.2s; box-shadow: 0 4px 6px -1px rgba(151, 160, 124, 0.2); }
  .btn:hover { background-color: #868f6d; transform: translateY(-1px); }
  .footer { padding: 24px; text-align: center; color: #9CA3AF; font-size: 12px; border-top: 1px solid #F3F4F6; background-color: #FAFAFA; }
`;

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

// Helper: Call internal send-email function
async function sendEmailNotification(to: string, subject: string, html: string, token: string) {
  // Ensure SUPABASE_URL is valid
  if (!SUPABASE_URL) {
    console.error("[Email Error] SUPABASE_URL environment variable is missing.");
    return;
  }

  const emailFunctionUrl = `${SUPABASE_URL}/functions/v1/send-email`;
  console.log(`[Email] Invoking function at: ${emailFunctionUrl}`);

  try {
    const res = await fetch(emailFunctionUrl, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`, // Use the same anon/service token
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ to, subject, html })
    });
    
    if (!res.ok) {
        const errorText = await res.text();
        console.error(`[Email Failed] Status: ${res.status}, Response: ${errorText}`);
        // Consider: Throwing here would fail the whole request, maybe we just want to log it for now
        // throw new Error(`Email Function Error: ${errorText}`);
    } else {
        const result = await res.json();
        console.log(`[Email Success] Provider: ${result.provider}, ID: ${result.id}`);
    }
  } catch (e: any) {
    console.error("[Email Exception] Failed to reach send-email function:", e.message);
  }
}

const getEmailHtml = (topic: string, personaName: string, link: string) => {
  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <style>${EMAIL_STYLES}</style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <span class="logo">SEO-i</span>
          <h1 style="opacity: 0.8; font-weight: 500;">Digital Twin Partner</h1>
        </div>
        <div class="content">
          <div class="greeting">작가님, 초안 작성을 마쳤습니다. ✍️</div>
          <p class="message">
            안녕하세요. 작가님의 페르소나 <strong>'${personaName}'</strong>입니다.<br/>
            지시하신 주제로 긴 글(Long-Form) 초안을 완성해두었습니다.<br/>
            <br/>
            제가 작성한 글이 작가님의 의도와 잘 맞았으면 좋겠네요.<br/>
            부족한 부분은 에디터에서 다듬어주세요.
          </p>
          <div class="card">
            <div class="card-item">
              <span class="label">Topic</span>
              <span class="value" style="max-width: 60%; text-overflow: ellipsis; white-space: nowrap; overflow: hidden;">${topic}</span>
            </div>
            <div class="card-item">
              <span class="label">Writer (Persona)</span>
              <span class="value">${personaName}</span>
            </div>
            <div class="card-item">
              <span class="label">Status</span>
              <span class="value" style="color:#10B981; font-weight: 800;">● Draft Ready</span>
            </div>
          </div>
          <a href="${link}" class="btn">작성된 글 확인하기</a>
        </div>
        <div class="footer">
          &copy; ${new Date().getFullYear()} SEO-i Studio. All rights reserved.<br/>
          가장 나다운 글쓰기, SEO-i
        </div>
      </div>
    </body>
    </html>
  `;
};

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
    
    // 2. Generate Sections Loop
    // Fallback to flash if pro not supported by key or if Ace mode off
    const model = isAceMode ? 'gemini-3-pro-preview' : 'gemini-2.5-flash';
    
    const aceSystemInstruction = isAceMode 
      ? "You are an expert editor participating in a High-Quality Long-Form Writing task. Write strictly in Korean (한국어). Critique your own draft for flow, logic, and style fidelity internally. IMPORTANT: Output ONLY the final refined content. Do NOT output the critique, planning, or thought process. Do NOT cite sources explicitly." 
      : undefined;

    for (let i = 0; i < outline.length; i++) {
      const item = outline[i];
      console.log(`Generating section ${i+1}/${outline.length}: ${item.title}`);
      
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
        - Output strictly in Korean (한국어). Do not write in English.
        - Output only the body text for this section in Markdown.
        - **Do NOT** include citations or references like '(Source: ...)'.
        ${isAceMode ? '- CRITICAL: Do NOT output your internal thought process, critique, or planning. Output ONLY the final result.' : ''}
      `;
      
      try {
         const sectionContent = await generateWithGemini(model, prompt, apiKeyToUse, aceSystemInstruction);
         completedText += `\n\n## ${item.title}\n\n${sectionContent}`;
      } catch (geminiError: any) {
         console.error(`Section generation failed for ${item.title}:`, geminiError);
         // Fallback to flash if Pro fails (e.g. 404 model not found)
         if (model !== 'gemini-2.5-flash') {
            console.log("Retrying with Gemini Flash...");
            const sectionContent = await generateWithGemini('gemini-2.5-flash', prompt, apiKeyToUse);
            completedText += `\n\n## ${item.title}\n\n${sectionContent}`;
         } else {
            throw geminiError;
         }
      }
    }

    // 3. Generate Metadata
    const metaPrompt = `
      Based on this content, generate JSON with title, intro, outro, summary.
      Language: Korean (한국어)
      Content: ${completedText.substring(0, 5000)}...
    `;
    let meta = { title: topic, intro: "", outro: "", summary: "" };
    try {
       const metaJsonStr = await generateWithGemini('gemini-2.5-flash', metaPrompt + "\nOutput JSON: {title, intro, outro, summary}", apiKeyToUse);
       const cleanJson = metaJsonStr.replace(/```json|```/g, '');
       meta = JSON.parse(cleanJson);
    } catch (e) {
       console.error("Meta generation fail (non-fatal)", e);
    }

    // 4. Assemble Final HTML
    let finalHtml = `<h1>${meta.title || topic}</h1>`;
    if (meta.summary) finalHtml += `<blockquote><strong>📝 요약</strong><br/>${meta.summary}</blockquote>`;
    if (meta.intro) finalHtml += `<p>${meta.intro}</p><hr/>`;
    
    // Markdown to HTML conversion (Simple regex based for server-side)
    let bodyHtml = completedText
      .replace(/^## (.*$)/gim, '<h2>$1</h2>')
      .replace(/^# (.*$)/gim, '<h1>$1</h1>')
      .replace(/\*\*(.*)\*\*/gim, '<b>$1</b>')
      .replace(/\n/gim, '<br>');
      
    finalHtml += bodyHtml;
    if (meta.outro) finalHtml += `<hr/><h3>결론</h3><p>${meta.outro}</p>`;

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

    // 6. Send Email (Robust Error Handling added)
    if (userEmail) {
       console.log(`Preparing to send email to ${userEmail}...`);
       const emailHtml = getEmailHtml(topic, profile.name, `https://seo-i.com/app/history`);
       
       // Note: We use SUPABASE_SERVICE_ROLE_KEY to authorize the internal function call
       if (!SUPABASE_SERVICE_ROLE_KEY) {
          console.error("[Email Error] SUPABASE_SERVICE_ROLE_KEY is missing. Cannot invoke send-email.");
       } else {
          await sendEmailNotification(userEmail, `[SEO-i] 📝 작가님의 글이 완성되었습니다: ${topic}`, emailHtml, SUPABASE_SERVICE_ROLE_KEY);
       }
    } else {
       console.log("No user email provided, skipping notification.");
    }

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
