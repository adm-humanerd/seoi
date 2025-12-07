import { GoogleGenAI, Type, Schema, FunctionDeclaration, Part } from "@google/genai";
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
        level5_variance: { sentenceBreathing: "", endingHabits: [], startPatterns: "", humanQuirks: [] },
        traits: { analytical_emotional: number (0-100), casual_formal: number (0-100), brief_detailed: number (0-100) }
      }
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
    return JSON.parse(response.text || "{}");
  } catch (e) {
    console.error("JSON parsing failed", e);
    throw new Error("Analysis failed to produce valid JSON");
  }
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
    context = "REFERENCE MATERIALS:\n" + sources.map(s => `- ${s.title}: ${s.content.substring(0, 2000)}`).join('\n') + "\n\n";
  }
  
  if (experienceContext) {
    context += `USER EXPERIENCE / EPISODE (Anchor this story): ${experienceContext}\n\n`;
  }

  let prompt = "";
  if (isRawInstruction) {
    prompt = topic; // In OSMU, topic contains the full prompt
  } else {
    prompt = `
      Topic: ${topic}
      Content Type: ${type}
      
      ${context}
      
      Task: Write a piece of content about the topic, strictly adhering to the persona's style.
      
      Persona Analysis:
      - Tone: ${profile.tone.join(', ')}
      - Keywords: ${profile.keywords.join(', ')}
      - Habits: ${profile.deepAnalysis?.level5_variance?.humanQuirks.join(', ') || ''}
      - Ending Habits: ${profile.deepAnalysis?.level5_variance?.endingHabits.join(', ') || ''}
      
      Constraints:
      1. Mimic the sentence breathing and rhythm of the persona.
      2. Use the specific ending habits (e.g. ~다, ~요) defined in the analysis.
      3. If 'Experience/Episode' is provided, start with it as a hook.
    `;
  }

  // ACE Mode (Agentic Workflow simulation via Chain of Thought or separate calls)
  // For streaming, we'll stick to a single smart call for now unless we chain.
  // Ideally ACE Mode would be multiple steps. Here we simulate it via a complex system prompt if isAceMode is true.
  
  const model = isAceMode ? 'gemini-3-pro-preview' : 'gemini-2.5-flash';
  
  if (isAceMode && onProgress) onProgress("Agent: Planning content structure...");

  const systemInstruction = isAceMode 
    ? "You are an expert writer with a Critic and Editor agent. Plan, Draft, Critique, and Refine the content internally before outputting the final result. Output ONLY the final refined result." 
    : "You are a Digital Twin AI. Write strictly in the style of the analyzed persona.";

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

// --- 5. Long Form Generator Helpers ---

export const generateBlogOutline = async (topic: string, profile: DigitalTwinProfile, context?: string): Promise<OutlineItem[]> => {
  const ai = getGenAI();
  const prompt = `
    Create a detailed blog post outline for the topic: "${topic}".
    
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
  experience?: string
): Promise<string> => {
  const ai = getGenAI();
  
  const sourceText = sources.map(s => s.content.substring(0, 1000)).join('\n\n');
  
  const prompt = `
    Write the blog section: "${item.title}"
    Description: ${item.description}
    Topic: ${topic}
    
    Previous Context (Last few paragraphs):
    ${prevContext}
    
    Reference Sources:
    ${sourceText}
    
    User Experience (Inject if relevant): ${experience || ''}
    
    Persona: ${profile.analysisRaw}
    
    Instructions:
    - Write in the persona's exact style/tone.
    - ${isFirst ? "This is the Introduction. Hook the reader immediately." : "Maintain flow from previous section."}
    - Do NOT output the section title again. Just the body text.
    - Use Markdown formatting.
  `;

  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash',
    contents: prompt
  });
  
  return response.text || "";
};

export const generateBlogMetadata = async (content: string, profile: DigitalTwinProfile): Promise<{title: string, intro: string, outro: string, summary: string}> => {
  const ai = getGenAI();
  const prompt = `
    Based on the full blog post content below, generate:
    1. A catchy Title (in persona's style).
    2. A short Intro (2-3 sentences).
    3. A short Outro (Conclusion/CTA).
    4. A one-paragraph Summary.
    
    Content: ${content.substring(0, 10000)}
    
    Output JSON: { "title": "", "intro": "", "outro": "", "summary": "" }
  `;
  
  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash',
    contents: prompt,
    config: { responseMimeType: 'application/json' }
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

export const generateShareCaption = async (profile: DigitalTwinProfile): Promise<string> => {
  const ai = getGenAI();
  
  const prompt = `
    Based on the following writing style analysis profile, generate a short, witty, 1st-person social media caption (max 3 sentences) that summarizes this persona.
    The tone should be: "Look at my writing DNA analysis result!".
    
    [Profile Data]
    Name: ${profile.name}
    Analysis: ${profile.analysisRaw}
    Keywords: ${profile.keywords.join(', ')}
    
    [Constraints]
    1. Language: Korean.
    2. Tone: Playful, confident, or slightly self-deprecating depending on the analysis.
    3. Do NOT include phrases like "Here is the summary". Just the caption text.
    4. MUST end with exactly this link: https://seo-i.com
    5. Add 2-3 relevant hashtags before the link.
  `;

  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash',
    contents: prompt,
    config: {
      temperature: 0.8
    }
  });

  return response.text?.trim() || `제 글쓰기 DNA 분석 결과입니다! #SEOi #글쓰기분석 https://seo-i.com`;
};