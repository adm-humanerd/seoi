
import { GoogleGenAI, Type, FunctionDeclaration, Part } from "@google/genai";
import { ContentType, DigitalTwinProfile, SourceMaterial, AiProvider, OutlineItem, SourceCategory, PlanTier, GeneratedContent } from "../types.ts";
import { decryptData } from "../utils/secureStorage.ts";

// Helper to get API Key (Env or LocalStorage)
const getApiKey = (provider: AiProvider = 'GEMINI'): string => {
  // 1. Try Custom Key from LocalStorage
  const encryptedKey = localStorage.getItem(`custom_api_key_${provider}`);
  if (encryptedKey) {
    const decrypted = decryptData(encryptedKey);
    if (decrypted) return decrypted;
  }
  
  // 2. Fallback to Env Var (Only for Gemini)
  if (provider === 'GEMINI') {
    return process.env.API_KEY || '';
  }
  
  return '';
};

// Export getGenAI for internal and external use
export const getGenAI = (customKey?: string) => {
  const apiKey = customKey || getApiKey('GEMINI');
  return new GoogleGenAI({ apiKey });
};

// --- 1. File Processing ---
export const processUploadedFile = async (file: File): Promise<{ title: string; content: string }> => {
  const ai = getGenAI();
  const fileType = file.type;
  
  // Text files
  if (fileType.includes('text') || fileType.includes('json') || fileType.includes('markdown')) {
    const text = await file.text();
    return { title: file.name, content: text };
  }

  // Images or PDF (Multimodal)
  // Convert to Base64
  const base64Data = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      // Remove data URL prefix (e.g. "data:image/png;base64,")
      const base64 = result.split(',')[1];
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: fileType,
              data: base64Data
            }
          },
          {
            text: "Extract all text content from this file. If it's an image, describe it in detail and extract any visible text. If it's a document, preserve the structure."
          }
        ]
      }
    });
    
    return { title: file.name, content: response.text || "" };
  } catch (error) {
    console.error("File processing failed:", error);
    throw new Error("Failed to process file with AI");
  }
};

// --- HELPER: Data Sanitization ---
// This ensures that the AI response strictly follows the expected schema, preventing crashes.
const sanitizeProfileData = (data: any) => {
  if (!data || typeof data !== 'object') return {};

  // Helper to ensure value is an array
  const forceArray = (val: any): string[] => {
    if (Array.isArray(val)) return val;
    if (typeof val === 'string') return val.split(',').map((s: string) => s.trim()).filter((s: string) => s);
    return [];
  };

  // 1. Top Level Fields
  data.tone = forceArray(data.tone);
  data.keywords = forceArray(data.keywords);
  
  // 2. Deep Analysis Structure
  if (!data.deepAnalysis) data.deepAnalysis = {};
  
  // Level 2: Style
  if (!data.deepAnalysis.level2_style) data.deepAnalysis.level2_style = {};
  if (!data.deepAnalysis.level2_style.diction) data.deepAnalysis.level2_style.diction = {};
  data.deepAnalysis.level2_style.diction.preferredSemantics = forceArray(data.deepAnalysis.level2_style.diction.preferredSemantics);

  // Level 3: Structure
  if (!data.deepAnalysis.level3_structure) data.deepAnalysis.level3_structure = {};
  data.deepAnalysis.level3_structure.persuasion = forceArray(data.deepAnalysis.level3_structure.persuasion);

  // Level 5: Variance (Critical for Crash Prevention)
  if (!data.deepAnalysis.level5_variance) data.deepAnalysis.level5_variance = {};
  data.deepAnalysis.level5_variance.endingHabits = forceArray(data.deepAnalysis.level5_variance.endingHabits);
  data.deepAnalysis.level5_variance.humanQuirks = forceArray(data.deepAnalysis.level5_variance.humanQuirks);

  // Ensure Traits exist with defaults
  // IMPORTANT: The defaults should only be used if the AI fails. The prompt below is strict.
  if (!data.deepAnalysis.traits) {
      data.deepAnalysis.traits = { analytical_emotional: 50, casual_formal: 50, brief_detailed: 50 };
  } else {
      // Force constraints 0-100
      const fix = (n: any) => Math.max(0, Math.min(100, Number(n) || 50));
      data.deepAnalysis.traits.analytical_emotional = fix(data.deepAnalysis.traits.analytical_emotional);
      data.deepAnalysis.traits.casual_formal = fix(data.deepAnalysis.traits.casual_formal);
      data.deepAnalysis.traits.brief_detailed = fix(data.deepAnalysis.traits.brief_detailed);
  }

  return data;
};

// --- 2. Style Analysis ---
export const analyzeStyle = async (sources: SourceMaterial[], tier: PlanTier): Promise<any> => {
  const ai = getGenAI();
  
  // Combine sources (limit length to fit context)
  const combinedText = sources
    .map(s => `[Title: ${s.title}]\n${s.content.substring(0, 5000)}`) // Limit per source
    .join('\n\n');

  const systemInstruction = `
    You are an expert Linguistic Analyst. Analyze the provided writing samples to create a 'Digital Twin' profile.
    
    Output Format: JSON only, matching the 'DeepProfileAnalysis' structure.
    
    Fields required:
    - name: Suggested name for this persona (e.g. "Professional Analyst", "Friendly Guide").
    - tone: Array of strings (adjectives describing tone).
    - keywords: Array of strings (frequently used words/topics).
    - sentenceStructure: Description of syntax habits.
    - targetAudience: Inferred audience.
    - analysisRaw: A summary paragraph of the analysis.
    - deepAnalysis: {
        level1_core: { coreValues: [], worldview: "", selfConcept: "" },
        level2_style: { tone: { attitude: "", engagement: "" }, diction: { complexity: "", preferredSemantics: [] }, rhythm: "" },
        level3_structure: { logic: "", narrative: "", persuasion: [] },
        level4_context: { situationalAdaptability: "", audienceDesign: "" },
        level5_variance: { sentenceBreathing: "", endingHabits: ["~요", "~다", etc], startPatterns: "", humanQuirks: ["uses parenthesis", "starts with question", etc] },
        traits: { 
            analytical_emotional: number (0=Pure Logic, 100=Pure Emotion), 
            casual_formal: number (0=Slang/Casual, 100=Academic/Formal), 
            brief_detailed: number (0=Concise/Short, 100=Verbose/Long) 
        }
      }
      
    IMPORTANT: 
    1. 'level5_variance.endingHabits' MUST extract the specific sentence endings the user uses (e.g. "합니다", "해요", "한다", "거야").
    2. 'level5_variance.humanQuirks' MUST capture unique formatting or punctuation habits (e.g. "frequent ellipses...", "using (parenthesis) for thoughts").
    3. The 'traits' scores must be precise quantitative assessments.
  `;

  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash',
    contents: `Analyze these writings:\n\n${combinedText.substring(0, 100000)}`, // Hard limit
    config: {
      systemInstruction: systemInstruction,
      responseMimeType: "application/json",
    }
  });

  try {
    const rawData = JSON.parse(response.text || "{}");
    // Apply sanitization to prevent data integrity issues
    return sanitizeProfileData(rawData);
  } catch (e) {
    console.error("JSON parsing or sanitization failed", e);
    throw new Error("Analysis failed to produce valid JSON");
  }
};

// --- HELPER: Construct Strong Style Prompt ---
const constructStylePrompt = (profile: DigitalTwinProfile): string => {
  const quirks = profile.deepAnalysis?.level5_variance?.humanQuirks || [];
  const endings = profile.deepAnalysis?.level5_variance?.endingHabits || [];
  const tone = profile.tone || [];
  
  return `
    [CRITICAL STYLE INSTRUCTIONS]
    You are acting as a Digital Twin. You MUST copy the user's writing style exactly.
    
    1. **Sentence Endings (어미):** You MUST use these endings: ${endings.join(', ') || "Natural Korean endings"}. 
       - If the user mixes polite(존댓말) and casual(반말), mimic that mix.
    2. **Tone:** ${tone.join(', ')}.
    3. **Quirks & Habits:** Implement these specific habits: ${quirks.join(', ') || "None"}.
    4. **Breathing:** ${profile.deepAnalysis?.level5_variance?.sentenceBreathing || "Natural flow"}.
    
    DO NOT write like a generic AI. Write like THIS person.
  `;
};

// --- 3. Content Generation ---
export const generateContent = async (
  profile: DigitalTwinProfile,
  sources: SourceMaterial[],
  topic: string,
  type: ContentType,
  onStream: (chunk: string) => void,
  specificSourceIds?: string[],
  experienceContext?: string,
  isRawInstruction?: boolean,
  isAceMode?: boolean,
  onProgress?: (step: string) => void
): Promise<boolean> => {
  const ai = getGenAI();
  
  // Context Construction
  let context = "";
  if (sources.length > 0) {
    context = "REFERENCE MATERIALS (Use this information to write the content, but do NOT cite them explicitly):\n" + sources.map(s => `- ${s.title}: ${s.content.substring(0, 2000)}`).join('\n') + "\n\n";
  }
  
  if (experienceContext) {
    context += `USER EXPERIENCE / EPISODE (Anchor this story): ${experienceContext}\n\n`;
  }

  let prompt = "";
  if (isRawInstruction) {
    prompt = topic; // In OSMU, topic contains the full prompt
  } else {
    const styleInstructions = constructStylePrompt(profile);

    prompt = `
      Topic: ${topic}
      Content Type: ${type}
      Language: Korean (한국어)
      
      ${context}
      
      Task: Write a piece of content about the topic, strictly adhering to the persona's style.
      
      ${styleInstructions}
      
      Constraints:
      1. Write strictly in Korean (한국어).
      2. If 'Experience/Episode' is provided, start with it as a hook.
      3. **DO NOT** cite sources or include references like '(소스 참조: ...)' or '(Source: ...)'. Internalize the information and write it as your own knowledge.
    `;
  }

  // ACE Mode (Agentic Workflow simulation via Chain of Thought or separate calls)
  const model = isAceMode ? 'gemini-3-pro-preview' : 'gemini-2.5-flash';
  
  if (isAceMode && onProgress) onProgress("Agent: Planning content structure...");

  const systemInstruction = isAceMode 
    ? "You are an expert writer with a Critic and Editor agent. Plan, Draft, Critique, and Refine the content internally before outputting the final result. Write strictly in Korean. Output ONLY the final refined result. Do NOT output internal reasoning. Do NOT output citations or source references." 
    : "You are a Digital Twin AI. Write strictly in the style of the analyzed persona. Output must be in Korean. Do NOT include source citations in the output.";

  try {
    const responseStream = await ai.models.generateContentStream({
      model: model,
      contents: prompt,
      config: {
        systemInstruction: systemInstruction,
      }
    });

    for await (const chunk of responseStream) {
      if (chunk.text) {
        onStream(chunk.text);
      }
    }
    return true;
  } catch (error) {
    console.error("Generation failed", error);
    return false;
  }
};

// --- 4. API Testing ---
export const testApiConnection = async (provider: AiProvider, key: string): Promise<boolean> => {
  if (provider === 'GEMINI') {
    try {
      const ai = new GoogleGenAI({ apiKey: key });
      await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: 'Hello',
      });
      return true;
    } catch (e) {
      console.error(e);
      return false;
    }
  }
  // Implement other providers if needed (mock for now as SDK is for Gemini)
  return true; 
};

// --- 5. Long Form & Planner Helpers ---

export const generateBlogOutline = async (topic: string, profile: DigitalTwinProfile, context?: string): Promise<OutlineItem[]> => {
  const ai = getGenAI();
  const prompt = `
    Create a detailed blog post outline for the topic: "${topic}".
    Language: Korean (한국어)
    
    Persona: ${profile.name}
    Context/Episode: ${context || 'None'}
    
    Output JSON format:
    [
      { "id": "1", "title": "Section Title", "description": "What to cover in this section" },
      ...
    ]
  `;
  
  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash',
    contents: prompt,
    config: { responseMimeType: 'application/json' }
  });
  
  try {
    return JSON.parse(response.text || "[]");
  } catch (e) {
    return [];
  }
};

export const generateBlogSection = async (
  topic: string, 
  item: OutlineItem, 
  profile: DigitalTwinProfile, 
  prevContext: string, 
  sources: SourceMaterial[], 
  isFirst: boolean, 
  experience?: string,
  isAceMode: boolean = false
): Promise<string> => {
  const ai = getGenAI();
  
  const sourceText = sources.map(s => s.content.substring(0, 1000)).join('\n\n');
  const styleInstructions = constructStylePrompt(profile);
  
  const prompt = `
    Write the blog section: "${item.title}"
    Description: ${item.description}
    Topic: ${topic}
    Language: Korean (한국어)
    
    Previous Context (Last few paragraphs generated):
    ${prevContext}
    
    Reference Sources:
    ${sourceText}
    
    User Experience (Inject ONLY if relevant to this section): ${experience || ''}
    
    ${styleInstructions}
    
    Instructions:
    - This is one part of a larger article. 
    - **DO NOT write a general introduction or conclusion to the whole article.** Focus ONLY on the content for this specific section title.
    - Start directly with the section's content.
    - Write strictly in Korean (한국어). Absolutely NO English paragraphs unless explaining a term.
    - Do NOT output the section title again. Just the body text.
    - Use Markdown formatting.
    - **Do NOT** include citations, references, or text like '(Source: ...)' or '(소스 참조: ...)'.
  `;

  // ACE Mode selection
  const model = isAceMode ? 'gemini-3-pro-preview' : 'gemini-2.5-flash';
  
  const systemInstruction = isAceMode 
    ? "You are an expert editor participating in a High-Quality Long-Form Writing task. Write strictly in Korean (한국어). Critique your own draft for flow, logic, and style fidelity internally. IMPORTANT: Output ONLY the final refined content. Do NOT output the critique, planning, or thought process text. Do NOT cite sources explicitly."
    : undefined;

  const response = await ai.models.generateContent({
    model: model,
    contents: prompt,
    config: {
      systemInstruction: systemInstruction
    }
  });
  
  return response.text || "";
};

export const generateBlogMetadata = async (content: string, profile: DigitalTwinProfile): Promise<{title: string, intro: string, outro: string, summary: string, recap: string[]}> => {
  const ai = getGenAI();
  const prompt = `
    Based on the full blog post content below, generate the finishing touches.
    
    Task:
    1. **Title:** A catchy title (in persona's style).
    2. **Hook Intro:** A compelling introduction paragraph that hooks the reader based on the content (do not just summarize, make it interesting).
    3. **Impact Outro:** A final conclusion paragraph that inspires change or action (different from the body's last paragraph).
    4. **Teaser Summary:** A one-paragraph short summary for the top of the post (Meta description).
    5. **Recap Bullets:** A list of 3-5 bullet points summarizing the KEY takeaways from the body content. This will be placed before the outro. Use clear, simple language. Avoid bolding the entire line.
    
    Language: Korean (한국어)
    Content: ${content.substring(0, 20000)}
    
    Output JSON: { "title": "", "intro": "", "outro": "", "summary": "", "recap": ["point 1", "point 2", ...] }
  `;
  
  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash',
    contents: prompt,
    config: { responseMimeType: 'application/json' }
  });
  
  try {
    return JSON.parse(response.text || "{}");
  } catch (e) {
    return { title: "", intro: "", outro: "", summary: "", recap: [] };
  }
};

// IMPROVED: Consistent Thumbnail Generation with Safer Prompting
export const generateBlogThumbnail = async (topic: string, summary: string): Promise<string> => {
  const ai = getGenAI();
  
  // 1. Generate a SAFE, Abstract Prompt
  // We explicitly force abstract/minimalist styles to avoid safety filters often triggered by photorealistic humans/complex scenes.
  const promptResponse = await ai.models.generateContent({
    model: 'gemini-2.5-flash',
    contents: `Create a safe, abstract, and high-quality image generation prompt for a blog post about "${topic}".
    Summary: "${summary}"
    Style: Minimalist digital art, flat design, vector illustration, soft lighting, abstract geometric shapes.
    
    CRITICAL CONSTRAINTS:
    1. ABSOLUTELY NO TEXT in the image.
    2. NO photorealistic humans (use abstract figures, silhouettes, or no humans).
    3. Focus on objects, symbols, landscapes, or concepts.
    4. Avoid any sensitive, violent, or NSFW content.
    
    Output ONLY the English prompt text.`
  });
  
  const imagePrompt = promptResponse.text || `Minimalist digital art illustration about ${topic}, abstract style, no text`;

  // Helper function to extract base64 image from response
  const extractImage = (response: any) => {
    const candidates = response.candidates;
    if (candidates && candidates.length > 0 && candidates[0].content && candidates[0].content.parts) {
       const parts = candidates[0].content.parts;
       for (const part of parts) {
          if (part.inlineData) {
             return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
          }
       }
    }
    return null;
  };

  // 2. Try High Quality Model (Primary)
  try {
    console.log("Generating thumbnail with Pro model...");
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
    
    const img = extractImage(response);
    if (img) return img;
    
  } catch (e) {
    console.warn("Primary image model (Pro) failed, attempting fallback...", e);
  }

  // 3. Fallback to Flash Image (Secondary - More stable/permissive)
  try {
    console.log("Generating thumbnail with Flash model (Fallback)...");
    const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: {
            parts: [{ text: imagePrompt }]
        },
        config: {
            imageConfig: { aspectRatio: "1:1" }
        }
    });
    const img = extractImage(response);
    if (img) return img;
  } catch (e) {
    console.error("All image generation attempts failed", e);
  }
  
  return "";
};

// Optimized for speed but with robust fallback
export const generateShareCaption = async (profile: DigitalTwinProfile): Promise<string> => {
  try {
    const ai = getGenAI();
    
    // 1. Check for sufficient data
    if (!profile.analysisRaw && (!profile.tone || profile.tone.length === 0)) {
       // Return a manual fallback immediately if data is missing
       return `문체 분석이 완료되었습니다. 나만의 고유한 스타일을 확인해보세요.\n\n- 아직 분석된 데이터가 충분하지 않습니다.\n- 지식 베이스에 더 많은 글을 추가하고 분석해주세요.\n\nSEO-i | 내 문체를 복제하는 AI 콘텐츠 스튜디오\nhttps://seo-i.com`;
    }

    const prompt = `
      [역할]
      당신은 텍스트의 미묘한 뉘앙스를 간파하는 '수석 문체 분석가'입니다.
      
      [입력 데이터]
      - 분석 요약: ${profile.analysisRaw || "정보 없음"}
      - 키워드: ${Array.isArray(profile.keywords) ? profile.keywords.join(', ') : "정보 없음"}
      - 특징: ${Array.isArray(profile.tone) ? profile.tone.join(', ') : "정보 없음"}
      - 세부 분석: ${JSON.stringify(profile.deepAnalysis || {})}
      
      [임무]
      이 사람의 글쓰기 스타일이 가진 **핵심 특징**을 3~5개의 불렛포인트로 요약하세요.
      
      [제약 사항]
      1. 각 줄은 불렛포인트(-)로 시작하세요.
      2. 각 줄은 간결한 평서문(..하다. ..이다.)으로 끝내세요.
      3. 구체적인 특징(어조, 문장 길이, 표현 습관 등)을 언급하세요.
      4. 전체 길이는 300자 이내.
      
      [예시]
      - 냉소적인 유머와 단문 위주의 빠른 호흡을 사용합니다.
      - '솔직히', '결국' 등의 접속사를 통해 독자와 공감대를 형성합니다.
      - 논리적인 구조 속에 감성적인 비유를 섞어 설득력을 높입니다.
    `;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        maxOutputTokens: 300, 
        temperature: 0.7 
      }
    });

    const summary = response.text?.trim();

    if (summary) {
      return `문체 분석이 완료되었습니다. 나만의 고유한 스타일을 확인해보세요.\n\n${summary}\n\nSEO-i | 내 문체를 복제하는 AI 콘텐츠 스튜디오\nhttps://seo-i.com`;
    }
    
    throw new Error("AI response empty");

  } catch (e) {
    console.error("Share caption generation failed, using fallback:", e);
    
    // Fallback: Manual Construction Logic
    let fallbackSummary = "";
    
    // Attempt to construct points from available structured data
    if (Array.isArray(profile.tone) && profile.tone.length > 0) {
      fallbackSummary += `- 주요 분위기는 ${profile.tone.slice(0, 3).join(', ')}한 특징을 가집니다.\n`;
    }
    if (Array.isArray(profile.keywords) && profile.keywords.length > 0) {
      fallbackSummary += `- 자주 사용하는 키워드는 '${profile.keywords.slice(0, 3).join("', '")}' 등입니다.\n`;
    }
    // Attempt to extract first sentence from analysisRaw if present
    if (profile.analysisRaw) {
       const sentences = profile.analysisRaw.split(/[.!?]/);
       if (sentences.length > 0 && sentences[0].length > 10) {
          fallbackSummary += `- ${sentences[0].trim()}.`;
       } else {
          fallbackSummary += `- 독창적이고 일관된 문체 스타일을 보여줍니다.`;
       }
    }
    
    // Ultimate fallback if everything is empty
    if (!fallbackSummary.trim()) {
       fallbackSummary = "- 분석된 스타일 특징을 불러오는 데 실패했습니다. 잠시 후 다시 시도해주세요.";
    }

    return `문체 분석이 완료되었습니다. 나만의 고유한 스타일을 확인해보세요.\n\n${fallbackSummary.trim()}\n\nSEO-i | 내 문체를 복제하는 AI 콘텐츠 스튜디오\nhttps://seo-i.com`;
  }
};

// --- PLANNER AI HELPERS ---

export const generateCampaignStrategy = async (goal: string, profile: DigitalTwinProfile, sources: SourceMaterial[]): Promise<{ title: string; outline: string }[]> => {
  const ai = getGenAI();
  const sourceText = sources.slice(0, 5).map(s => s.title).join(", ");
  
  const prompt = `
    You are a Content Strategist. Based on the user's goal and their persona, generate 3 strategic "Mother Content" ideas (Long-form/Blog topics).
    
    Language: Korean (한국어)
    User Goal: "${goal}"
    Persona: ${profile.name} (Tone: ${profile.tone.join(', ')})
    Knowledge Base Context: ${sourceText}
    
    Output JSON:
    [
      { "title": "Catchy Title 1", "outline": "Brief description of the angle and value proposition." },
      ...
    ]
  `;

  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash',
    contents: prompt,
    config: { responseMimeType: 'application/json' }
  });

  try {
    return JSON.parse(response.text || "[]");
  } catch (e) {
    return [];
  }
};

export const generateContentPlan = async (motherTopic: string, profile: DigitalTwinProfile, targetPlatforms: ContentType[]): Promise<{ platform: string; title: string; outline: string; contentType: ContentType }[]> => {
  const ai = getGenAI();
  
  const platformsString = targetPlatforms.join(', ');

  const prompt = `
    You are an OSMU (One Source Multi Use) Planner.
    Given the "Mother Topic": "${motherTopic}", plan "Baby Content" pieces specifically for the requested platforms to create a content tree.
    
    Language: Korean (한국어)
    Persona: ${profile.name}
    Target Platforms: ${platformsString}
    
    Task: For EACH requested platform, create a specific plan.
    - Fragment the long-form idea into bite-sized, platform-native formats.
    - Adjust hooks and tone to match the platform culture (e.g. LinkedIn=Professional, Insta=Visual/Emotional).
    
    Output JSON:
    [
      { "platform": "Platform Name", "title": "Specific Hook Title...", "outline": "Structure/Angle description...", "contentType": "ENUM_VALUE" },
      ...
    ]
  `;

  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash',
    contents: prompt,
    config: { responseMimeType: 'application/json' }
  });

  try {
    return JSON.parse(response.text || "[]");
  } catch (e) {
    return [];
  }
};
