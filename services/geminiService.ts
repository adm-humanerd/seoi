
import { GoogleGenAI, Type, Schema } from "@google/genai";
import { ContentType, DigitalTwinProfile, SourceMaterial, AiProvider, OutlineItem, SourceCategory, PlanTier } from "../types.ts";
import { decryptData } from "../utils/secureStorage.ts";
import { supabase } from "./supabaseClient.ts";
// @ts-ignore
import mammoth from "mammoth";
// @ts-ignore
import JSZip from "jszip";

/**
 * UTILITY: Get configuration for the active provider
 */
const getProviderConfig = () => {
  const provider = (localStorage.getItem('selected_ai_provider') as AiProvider) || 'GEMINI';
  const encryptedKey = localStorage.getItem(`custom_api_key_${provider}`);
  const customKey = encryptedKey ? decryptData(encryptedKey) : '';
  
  // @ts-ignore
  const systemGeminiKey = process.env.API_KEY || '';

  return {
    provider,
    apiKey: customKey || (provider === 'GEMINI' ? systemGeminiKey : ''),
  };
};

/**
 * GEMINI INSTANCE
 */
export const getGenAI = () => {
  const { apiKey, provider } = getProviderConfig();
  // @ts-ignore
  const systemKey = process.env.API_KEY || '';
  const effectiveKey = (provider === 'GEMINI' ? apiKey : systemKey) || systemKey;
  
  if (!effectiveKey) {
    console.warn("Gemini API Key missing.");
  }
  return new GoogleGenAI({ apiKey: effectiveKey || "" });
};

// --- FILE & TEXT HELPERS ---

const readFileAsText = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsText(file);
  });
};

const fileToBase64 = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      const base64 = result.split(',')[1];
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
};

const extractTextFromPdfLocal = async (file: File): Promise<string> => {
  try {
    // @ts-ignore
    const pdfjsLib = await import("pdfjs-dist");
    if (typeof window !== 'undefined' && !pdfjsLib.GlobalWorkerOptions.workerSrc) {
      pdfjsLib.GlobalWorkerOptions.workerSrc = "https://aistudiocdn.com/pdfjs-dist@4.0.379/build/pdf.worker.min.mjs";
    }
    const arrayBuffer = await file.arrayBuffer();
    const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
    const pdf = await loadingTask.promise;
    let fullText = "";
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const textContent = await page.getTextContent();
      const pageText = textContent.items.map((item: any) => item.str).join(" ");
      fullText += `[Page ${i}]\n${pageText}\n\n`;
    }
    return fullText.trim();
  } catch (e) {
    console.error("Local PDF parsing failed:", e);
    throw new Error("PDF 파싱에 실패했습니다.");
  }
};

// --- CORE EXPORTED FUNCTIONS ---

export const testApiConnection = async (provider: AiProvider, key: string): Promise<boolean> => {
  try {
    if (provider === 'GEMINI') {
      const ai = new GoogleGenAI({ apiKey: key });
      await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: 'Hello',
      });
      return true;
    }
    // Implement other providers test logic here if needed
    return true; 
  } catch (e) {
    console.error("Connection Test Failed:", e);
    return false;
  }
};

export const extractContentFromUrl = async (
  url: string, 
  category: SourceCategory, 
  onProgress?: (msg: string) => void
): Promise<{ title: string; content: string; links?: string[] }> => {
  const ai = getGenAI();
  
  if (onProgress) onProgress("URL 콘텐츠 가져오는 중...");

  // 1. Fetch HTML via Proxy
  let htmlContent = "";
  try {
    const proxyUrl = `https://api.allorigins.win/get?url=${encodeURIComponent(url)}`;
    const response = await fetch(proxyUrl);
    const data = await response.json();
    htmlContent = data.contents;
  } catch (e) {
    console.error("Fetch failed", e);
    throw new Error("URL 내용을 가져오는데 실패했습니다.");
  }

  if (onProgress) onProgress("AI가 콘텐츠 정제 중...");

  // 2. Use Gemini to clean and extract
  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash',
    contents: `
      Extract the main article content from the following HTML.
      Ignore navigation, ads, footers, and scripts.
      Return the result in JSON format with 'title', 'content' (markdown), and 'links' (array of important URLs mentioned).
      
      HTML Snippet (truncated):
      ${htmlContent.substring(0, 30000)}
    `,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          content: { type: Type.STRING },
          links: { type: Type.ARRAY, items: { type: Type.STRING } }
        }
      }
    }
  });

  const result = JSON.parse(response.text || "{}");
  return {
    title: result.title || url,
    content: result.content || "",
    links: result.links || []
  };
};

export const processUploadedFile = async (file: File): Promise<{ title: string; content: string }> => {
  const fileType = file.type;
  let content = "";

  if (fileType === "application/pdf") {
    content = await extractTextFromPdfLocal(file);
  } else if (
    fileType === "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ) {
    const arrayBuffer = await file.arrayBuffer();
    const result = await mammoth.extractRawText({ arrayBuffer });
    content = result.value;
  } else if (fileType.startsWith("text/")) {
    content = await readFileAsText(file);
  } else if (fileType.startsWith("image/")) {
    // Gemini Vision
    const ai = getGenAI();
    const base64 = await fileToBase64(file);
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: {
        parts: [
          { inlineData: { mimeType: fileType, data: base64 } },
          { text: "Transcribe the text in this image perfectly. If it's a screenshot of a post, extract the main content." }
        ]
      }
    });
    content = response.text || "";
  } else {
    throw new Error("지원하지 않는 파일 형식입니다.");
  }

  return {
    title: file.name,
    content: content.substring(0, 100000) // Safety limit
  };
};

export const analyzeStyle = async (
  sources: SourceMaterial[], 
  tier: PlanTier = 'PRO'
): Promise<Partial<DigitalTwinProfile>> => {
  const ai = getGenAI();
  
  // Combine sources (Limit total context)
  const combinedText = sources
    .map(s => `[Source: ${s.title}]\n${s.content.substring(0, 10000)}`)
    .join("\n\n");

  const isPersonal = tier === 'PERSONAL' || tier === 'FREE';

  // --- STANDARD ANALYSIS (Personal) ---
  if (isPersonal) {
    const prompt = `
      Analyze the following text samples to extract the author's writing style.
      Focus on Tone, Signature Keywords, Sentence Structure habits, and Target Audience.
      
      Output JSON format with these exact keys:
      - tone: array of strings (e.g. ["Professional", "Witty"])
      - keywords: array of strings
      - sentenceStructure: string
      - targetAudience: string
      - analysisRaw: string (A summary of the style in KOREAN)

      [CONSTRAINT]:
      - Be strictly analytical. Do not hallucinate.
      - If the same text is provided, the output must be consistent.
      - IMPORTANT: The 'analysisRaw', 'sentenceStructure', and 'targetAudience' values MUST be in KOREAN.
    `;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: `${prompt}\n\n[TEXT SAMPLES]:\n${combinedText}`,
      config: { 
        responseMimeType: "application/json",
        temperature: 0.0 // Deterministic for consistency
      }
    });

    const data = JSON.parse(response.text || "{}");
    // Explicitly filter out 'name' to preserve user setting
    return {
      tone: data.tone || [],
      keywords: data.keywords || [],
      sentenceStructure: data.sentenceStructure || "",
      targetAudience: data.targetAudience || "",
      analysisRaw: data.analysisRaw || "",
      analyzedAt: Date.now()
    };
  }

  // --- DEEP ANALYSIS (Pro / Business) ---
  const systemPrompt = `
    You are a Linguistic Anthropologist.
    Analyze the provided text to extract the "Digital Twin DNA".
    
    [STRICT CONSISTENCY RULES]:
    1. Act as a deterministic engine. If inputs are similar, outputs must be identical.
    2. Focus on extraction of observable patterns, not creative interpretation.
    3. Be precise with 'diction' and 'rhythm' analysis.
    4. Accurately score the 'traits' based on the text.

    Output JSON with this schema:
    {
      "level1_core": { "coreValues": [], "worldview": "", "selfConcept": "" },
      "level2_style": { "tone": { "attitude": "", "engagement": "" }, "diction": { "complexity": "", "preferredSemantics": [] }, "rhythm": "" },
      "level3_structure": { "logic": "", "narrative": "", "persuasion": [] },
      "level4_context": { "situationalAdaptability": "", "audienceDesign": "" },
      "level5_variance": { "sentenceBreathing": "", "endingHabits": [], "startPatterns": "", "humanQuirks": [] },
      "traits": { 
         "analytical_emotional": number, // 0 (Logical/Dry) to 100 (Emotional/Passionate)
         "casual_formal": number,       // 0 (Casual/Slang) to 100 (Formal/Academic)
         "brief_detailed": number       // 0 (Brief/Concise) to 100 (Detailed/Explanatory)
      },
      "tone": [],
      "keywords": [],
      "sentenceStructure": "",
      "targetAudience": "",
      "analysisRaw": "Summary of this profile's writing style in KOREAN"
    }

    IMPORTANT: All string descriptions (analysisRaw, sentenceStructure, etc.) MUST be written in KOREAN for UI compatibility.
  `;

  const response = await ai.models.generateContent({
    model: 'gemini-3-pro-preview', // Better for reasoning
    contents: `${systemPrompt}\n\n[TEXT SAMPLES]:\n${combinedText}`,
    config: { 
      responseMimeType: "application/json",
      thinkingConfig: { thinkingBudget: 2048 }, // Deep thinking for quality
      temperature: 0.0 // Deterministic for consistency
    }
  });

  const data = JSON.parse(response.text || "{}");
  
  return {
    deepAnalysis: {
      level1_core: data.level1_core,
      level2_style: data.level2_style,
      level3_structure: data.level3_structure,
      level4_context: data.level4_context,
      level5_variance: data.level5_variance,
      traits: data.traits // Store numeric traits
    },
    // Map legacy fields for compatibility
    tone: data.tone || [],
    keywords: data.keywords || [],
    sentenceStructure: data.sentenceStructure || "",
    targetAudience: data.targetAudience || "",
    analysisRaw: data.analysisRaw || "",
    // name field removed to preserve user's custom name
    analyzedAt: Date.now()
  };
};

// Helper to get platform-specific instructions for the Editor
const getFormatInstruction = (type: ContentType): string => {
  switch (type) {
    case ContentType.INSTAGRAM:
      return `
        [FORMAT RULE: INSTAGRAM]
        - **Structure**: DO NOT write long paragraphs. Use line breaks frequently.
        - **The Hook**: Start with a provocative question or a strong "One-Liner" that stops the scroll.
        - **Body**: Use Emoji Bullet Points (e.g., 📌, ✨, ✅) to list key points.
        - **Ending**: A sentimental or engaging closing sentence.
        - **Hashtags**: Add 10-15 relevant hashtags at the very bottom.
      `;
    case ContentType.X_THREAD:
      return `
        [FORMAT RULE: X / TWITTER THREAD]
        - **Structure**: Break content into a thread of 5-7 distinct tweets.
        - **Format**: Start each tweet with (1/N), (2/N)...
        - **Tweet 1 (The Hook)**: Must be under 50 characters. Punchy, contrarian, or intriguing.
        - **Body Tweets**: One single insight per tweet. Short sentences. High burstiness.
        - **Tone**: Cynical, Witty, or Sharp.
      `;
    case ContentType.LINKEDIN:
      return `
        [FORMAT RULE: LINKEDIN]
        - **Structure**: "Broetry" style. One or two sentences per paragraph maximum.
        - **Flow**: Hook (Problem) -> The Turn (Insight) -> The Solution (3 points) -> Call to Action.
        - **Tone**: Professional Leader, Insightful, yet Authentic/Vulnerable.
        - **Constraint**: Do not use hashtags in the middle of text. Only 3-5 at the end.
      `;
    case ContentType.BLOG:
        return `
        [FORMAT RULE: BLOG POST]
        - **Structure**: Use Markdown Headers (H2, H3) to structure the content.
        - **Depth**: Write in-depth paragraphs.
        - **Tone**: Informative, Engaging, and SEO-friendly.
        `;
    default:
      return `[Content Type: ${type}] - Follow standard conventions for this format.`;
  }
};

export const generateContent = async (
  profile: DigitalTwinProfile, 
  sources: SourceMaterial[], 
  topic: string, 
  type: ContentType,
  onStream: (chunk: string) => void,
  specificSourceIds?: string[],
  experienceContext?: string,
  isRawInstruction: boolean = false,
  isAceMode: boolean = false, // Added ACE Mode Flag
  onProgress?: (step: string) => void // Added Progress Callback for ACE steps
) => {
  const ai = getGenAI();
  
  // 1. Filter Knowledge Sources (Explicit selection or all relevant)
  let knowledgeContext = "";
  if (!isRawInstruction) {
    if (specificSourceIds && specificSourceIds.length > 0) {
       const selected = sources.filter(s => specificSourceIds.includes(s.id));
       knowledgeContext = selected.map(s => `[Source: ${s.title}]\n${s.content}`).join("\n\n");
    } else {
       // If no specific selection, use all knowledge (with limits)
       knowledgeContext = sources
         .filter(s => s.category === 'KNOWLEDGE')
         .map(s => `[Source: ${s.title}]\n${s.content.substring(0, 5000)}`)
         .join("\n\n");
    }
  }

  // 2. Prepare DNA Context
  const dnaContext = profile.deepAnalysis 
    ? JSON.stringify(profile.deepAnalysis, null, 2)
    : `Tone: ${profile.tone.join(', ')}, Structure: ${profile.sentenceStructure}, Keywords: ${profile.keywords.join(', ')}`;

  // 3. Platform Specific Formatting
  const formatRules = isRawInstruction ? "" : getFormatInstruction(type);

  // --- BASE INSTRUCTIONS ---
  const getBaseInstruction = () => `
    You are a professional writer acting as the user's "Digital Twin".
    Your goal is to write content that is indistinguishable from the user's own writing.
    
    [User DNA]:
    ${dnaContext}
    
    ${formatRules}
    
    [Language Rule]: 
    Detect the language of the 'Topic' provided by the user. 
    Write the response in that SAME language. 
    (e.g., if Topic is Korean, write in Korean. If Topic is English, write in English).
    
    [Variance Rules]:
    - Do NOT be boring or generic. 
    - Use the "Human Quirks" and "Sentence Breathing" patterns defined in the DNA.
    - If "Story Anchor" is provided, start with it immediately.
  `;

  let prompt = "";

  if (isRawInstruction) {
    prompt = topic;
  } else {
    prompt = `Write about: "${topic}"\n\n`;
    if (experienceContext) {
      prompt += `[STORY ANCHOR / EXPERIENCE]:\n"${experienceContext}"\n\nIMPORTANT: Start the post with this experience. Do not write a generic intro.\n\n`;
    }
    if (knowledgeContext) {
      prompt += `[Reference Knowledge]:\n${knowledgeContext}\n\n`;
    }
    // OSMU Extraction Trigger
    if (topic.length > 300) {
       prompt += `
       [CRITICAL: RAW CONTENT DETECTED]
       The user has provided a LONG text input (length > 300).
       Do NOT treat this as a simple title/topic.
       
       YOUR TASK:
       1. **EXTRACT**: Identify the core message and key points from the input.
       2. **DISCARD**: Remove fluff, intros, and generic structure.
       3. **RECONSTRUCT**: Rewrite the extracted content completely into the target format (${type}).
       
       Do not output "Here is the summary". Just write the final content.
       `;
    }
  }

  // --- ACE MODE: Agentic Contrastive Elicitation ---
  if (isAceMode) {
    // STEP 1: Generator (Drafting)
    if (onProgress) onProgress("Agent: Writer (Drafting)...");
    
    const draftResponse = await ai.models.generateContent({
      model: 'gemini-2.5-flash', // Fast for drafting
      contents: prompt,
      config: {
        systemInstruction: getBaseInstruction(),
        temperature: 0.8
      }
    });
    const draftText = draftResponse.text || "";

    // STEP 2: Contraster (Critique)
    if (onProgress) onProgress("Agent: Critic (Reviewing)...");
    
    const critiquePrompt = `
      You are the "Contraster" - a ruthless literary critic.
      Your job is to compare the following [Draft] against the [User DNA] and identify "AI Hallucinations" (generic tropes, boring rhythm, lack of specific quirks).
      
      [User DNA]:
      ${dnaContext}

      [Draft]:
      ${draftText}

      [Task]:
      List 3-5 specific bullet points where the draft fails to sound like the user.
      Focus on: Sentence Breathing, specific Sentence Endings, and "Human Quirks" defined in DNA.
      Be extremely critical.
    `;

    const critiqueResponse = await ai.models.generateContent({
      model: 'gemini-3-pro-preview', // High reasoning for critique
      contents: critiquePrompt,
      config: {
        temperature: 0.2
      }
    });
    const critiqueText = critiqueResponse.text || "No critique generated.";

    // STEP 3: Elicitor (Refining)
    if (onProgress) onProgress("Agent: Editor (Refining)...");
    
    const elicitorPrompt = `
      You are the "Elicitor" - a master editor.
      Rewrite the following [Draft] entirely, based on the [Critique] to perfectly match the [User DNA].
      
      [Critique]:
      ${critiqueText}
      
      [Draft]:
      ${draftText}
      
      [Final Task]:
      Output ONLY the rewritten final content. Do not output the critique.
      Ensure maximum "Burstiness" and apply the specific quirks mentioned in the critique.
    `;

    const streamResponse = await ai.models.generateContentStream({
      model: 'gemini-3-pro-preview',
      contents: elicitorPrompt,
      config: {
        systemInstruction: getBaseInstruction(), // Re-inject base context
        temperature: 0.7,
        thinkingConfig: { thinkingBudget: 2048 } // Deep thinking for final polish
      }
    });

    for await (const chunk of streamResponse) {
      if (chunk.text) {
        onStream(chunk.text);
      }
    }
    return;
  }

  // --- STANDARD MODE (Legacy) ---
  let thinkingBudget = 0;
  if ([
    ContentType.BLOG,
    ContentType.LINKEDIN,
    ContentType.EMAIL,
    ContentType.PRESS_RELEASE,
    ContentType.YOUTUBE_SCRIPT,
    ContentType.PODCAST_SCRIPT
  ].includes(type)) {
    thinkingBudget = 2048;
  }

  const response = await ai.models.generateContentStream({
    model: 'gemini-3-pro-preview',
    contents: prompt,
    config: {
      systemInstruction: getBaseInstruction(),
      temperature: 0.7,
      topK: 40,
      thinkingConfig: thinkingBudget > 0 ? { thinkingBudget } : undefined
    }
  });

  for await (const chunk of response) {
    if (chunk.text) {
      onStream(chunk.text);
    }
  }
};

export const generateBlogOutline = async (topic: string, profile: DigitalTwinProfile, experienceContext?: string): Promise<OutlineItem[]> => {
  const ai = getGenAI();
  
  const prompt = `
    You are an expert content strategist acting as a "Digital Twin" for the user.
    
    [User Persona Profile]
    Target Audience: ${profile.targetAudience}
    Tone: ${profile.tone.join(', ')}
    
    [Task]
    Topic: "${topic}"
    ${experienceContext ? `Story Anchor (Must include): "${experienceContext}"` : ''}

    Create a structured blog post outline with 5-7 distinct sections.
    
    [Output Rules]
    1. Language: Strictly detect the language of the 'Topic' (e.g., Korean) and write ALL titles and descriptions in that SAME language. Do NOT write in English if the topic is Korean.
    2. Content: 
       - 'title': A catchy, concise section header (max 10 words).
       - 'description': A brief directive on what to write in this section (2-3 sentences).
    3. NO Meta-Commentary: Do not put instructions like "The blog post needs to be in Korean" inside the JSON fields. The fields must contain ONLY the content itself.

    Output JSON Schema:
    [
      {
        "id": "1",
        "title": "Section Title",
        "description": "Description of section content."
      }
    ]
  `;

  const response = await ai.models.generateContent({
    model: 'gemini-3-pro-preview', // Upgraded to Pro for better instruction following
    contents: prompt,
    config: { 
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            id: { type: Type.STRING },
            title: { type: Type.STRING },
            description: { type: Type.STRING }
          },
          required: ["id", "title", "description"]
        }
      },
      thinkingConfig: { thinkingBudget: 1024 }
    }
  });

  return JSON.parse(response.text || "[]");
};

export const generateBlogSection = async (
  topic: string, 
  section: OutlineItem, 
  profile: DigitalTwinProfile,
  previousContext: string,
  sources: SourceMaterial[],
  isFirstSection: boolean,
  experienceContext?: string
): Promise<string> => {
  const ai = getGenAI();
  
  const sourceText = sources
    .filter(s => s.category === 'KNOWLEDGE')
    .map(s => s.content.substring(0, 3000))
    .join("\n\n");

  const prompt = `
    Role: Professional Writer matching this persona:
    [Tone]: ${profile.tone.join(', ')}
    [Keywords]: ${profile.keywords.join(', ')}
    [Structure]: ${profile.sentenceStructure}
    
    Topic: ${topic}
    Current Section: ${section.title}
    Section Description: ${section.description}
    
    ${experienceContext && isFirstSection ? `[CRITICAL INSTRUCTION]: Start this section with this specific experience/story: "${experienceContext}". Do not write a generic intro.` : ''}

    Context (Previous content):
    ${previousContext}

    Reference Knowledge:
    ${sourceText}

    Task: Write the content for this section in Markdown.
    
    [Language Rule]:
    Detect the language of the 'Topic' and 'Section Title'. 
    Write the content strictly in that SAME language.
    Do NOT output any system notes or English meta-commentary.
    
    - Be strictly faithful to the persona's tone.
    - If this is the first section, start with a hook.
    - NO introduction about "In this section...". Just write the content.
  `;

  const response = await ai.models.generateContent({
    model: 'gemini-3-pro-preview',
    contents: prompt,
    config: {
        thinkingConfig: { thinkingBudget: 2048 }
    }
  });

  return response.text || "";
};

export const generateBlogMetadata = async (fullContent: string, profile: DigitalTwinProfile): Promise<{ title: string; intro: string; outro: string; summary: string }> => {
  const ai = getGenAI();
  
  const prompt = `
    Read the following blog post and generate metadata.
    
    [Language Rule]:
    Detect the language of the provided Blog Content. 
    The output (title, intro, outro, summary) MUST be in the SAME language as the content.
    Do NOT include any English instructions in the output fields.

    1. A catchy Title (optimized for clicks).
    2. A short, engaging Introduction (2-3 sentences).
    3. A concluding Outro (call to action or summary).
    4. A one-sentence Summary.

    Blog Content:
    ${fullContent.substring(0, 10000)}...

    Persona Tone: ${profile.tone.join(', ')}

    Output JSON format: { "title": "...", "intro": "...", "outro": "...", "summary": "..." }
  `;

  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash',
    contents: prompt,
    config: { responseMimeType: "application/json" }
  });

  return JSON.parse(response.text || "{}");
};

export const generateBlogThumbnail = async (topic: string, summary: string): Promise<string> => {
  const ai = getGenAI();
  
  // 1. Generate Image Prompt
  const promptResponse = await ai.models.generateContent({
    model: 'gemini-2.5-flash',
    contents: `Create a high-quality image generation prompt for a blog post about "${topic}".
    Summary of post: "${summary}"
    
    Output ONLY the prompt text in English. Describe a clean, modern, minimal style illustration or photo.`
  });
  
  const imagePrompt = promptResponse.text || `Minimalist illustration about ${topic}`;

  // 2. Generate Image using Gemini 3 Pro Image (High Quality)
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-pro-image-preview', 
      contents: {
        parts: [
          { text: imagePrompt },
        ],
      },
      config: {
        imageConfig: {
            imageSize: "1K" // Force high quality
        }
      }
    });
    
    // SAFE PARSING: Explicit check for candidates array
    const candidates = response.candidates;
    if (candidates && candidates.length > 0 && candidates[0].content && candidates[0].content.parts) {
       const parts = candidates[0].content.parts;
       for (const part of parts) {
          // Check for inline data (base64)
          if (part.inlineData) {
             return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
          }
       }
    }
    
  } catch (e) {
    console.error("Thumbnail generation failed, fallback to none", e);
  }
  
  return "";
};
