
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
  
  // Combine sources (Limit total context to avoid overload, though Gemini 2.5 has huge context)
  const combinedText = sources
    .map(s => `[Source: ${s.title}]\n${s.content.substring(0, 10000)}`)
    .join("\n\n");

  const isPersonal = tier === 'PERSONAL' || tier === 'FREE';

  // --- STANDARD ANALYSIS (Personal) ---
  if (isPersonal) {
    const prompt = `
      Analyze the following text samples to extract the author's writing style.
      Focus on Tone, Signature Keywords, Sentence Structure habits, and Target Audience.
      
      Output JSON format.
    `;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: [prompt, combinedText],
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            name: { type: Type.STRING, description: "Suggested persona name (e.g. 'Professional Analyst')" },
            tone: { type: Type.ARRAY, items: { type: Type.STRING } },
            keywords: { type: Type.ARRAY, items: { type: Type.STRING } },
            sentenceStructure: { type: Type.STRING },
            targetAudience: { type: Type.STRING },
            analysisRaw: { type: Type.STRING, description: "A summary of the style in Korean." }
          }
        }
      }
    });

    const data = JSON.parse(response.text || "{}");
    return {
      ...data,
      analyzedAt: Date.now()
    };
  }

  // --- DEEP ANALYSIS (Pro / Business) ---
  // Level 5 Variance Analysis
  const prompt = `
    You are an expert computational linguist. Perform a Deep 5-Level Variance Analysis on the provided text samples to create a 'Digital Twin' profile.
    
    Analyze:
    1. Core Identity (Values, Worldview)
    2. Expression Style (Tone, Diction Complexity)
    3. Structural Patterns (Logic flow, Narrative arcs)
    4. Contextual Adaptability
    5. Variance & Imperfections (Human quirks, specific sentence ending habits, breathing/rhythm irregularities)

    Output strictly in the defined JSON schema.
  `;

  // Complex Schema Definition
  const deepSchema: Schema = {
    type: Type.OBJECT,
    properties: {
      name: { type: Type.STRING },
      tone: { type: Type.ARRAY, items: { type: Type.STRING } },
      keywords: { type: Type.ARRAY, items: { type: Type.STRING } },
      sentenceStructure: { type: Type.STRING },
      targetAudience: { type: Type.STRING },
      analysisRaw: { type: Type.STRING },
      deepAnalysis: {
        type: Type.OBJECT,
        properties: {
          level1_core: {
            type: Type.OBJECT,
            properties: {
              coreValues: { type: Type.ARRAY, items: { type: Type.STRING } },
              worldview: { type: Type.STRING },
              selfConcept: { type: Type.STRING }
            }
          },
          level2_style: {
            type: Type.OBJECT,
            properties: {
              tone: { 
                type: Type.OBJECT,
                properties: { attitude: { type: Type.STRING }, engagement: { type: Type.STRING } }
              },
              diction: {
                type: Type.OBJECT,
                properties: { complexity: { type: Type.STRING }, preferredSemantics: { type: Type.ARRAY, items: { type: Type.STRING } } }
              },
              rhythm: { type: Type.STRING }
            }
          },
          level3_structure: {
            type: Type.OBJECT,
            properties: {
              logic: { type: Type.STRING },
              narrative: { type: Type.STRING },
              persuasion: { type: Type.ARRAY, items: { type: Type.STRING } }
            }
          },
          level4_context: {
            type: Type.OBJECT,
            properties: {
              situationalAdaptability: { type: Type.STRING },
              audienceDesign: { type: Type.STRING }
            }
          },
          level5_variance: {
            type: Type.OBJECT,
            properties: {
              sentenceBreathing: { type: Type.STRING },
              endingHabits: { type: Type.ARRAY, items: { type: Type.STRING } },
              startPatterns: { type: Type.STRING },
              humanQuirks: { type: Type.ARRAY, items: { type: Type.STRING } }
            }
          }
        }
      }
    }
  };

  const response = await ai.models.generateContent({
    model: 'gemini-3-pro-preview', // Use Pro model for Deep Analysis
    contents: [prompt, combinedText],
    config: {
      responseMimeType: "application/json",
      responseSchema: deepSchema
    }
  });

  const data = JSON.parse(response.text || "{}");
  return {
    ...data,
    analyzedAt: Date.now()
  };
};

export const generateContent = async (
  profile: DigitalTwinProfile,
  sources: SourceMaterial[],
  topic: string,
  contentType: ContentType,
  onStream: (chunk: string) => void,
  specificSourceIds?: string[],
  experienceContext?: string
): Promise<void> => {
  const ai = getGenAI();

  // 1. Filter sources if specific IDs provided
  const targetSources = specificSourceIds && specificSourceIds.length > 0
    ? sources.filter(s => specificSourceIds.includes(s.id))
    : sources;

  const referenceText = targetSources
    .map(s => `[Ref: ${s.title}]\n${s.content.substring(0, 5000)}`)
    .join('\n\n');

  // 2. Construct Prompt with Contextual Anchoring
  let systemInstruction = `
    You are a Digital Twin of the author defined in the profile.
    Replicate their style, tone, sentence structure, and quirks perfectly.
    
    Profile Summary: ${profile.analysisRaw}
    Key Habits: ${profile.sentenceStructure}
    Keywords: ${profile.keywords.join(', ')}
  `;

  // Inject Deep Analysis Nuances if available
  if (profile.deepAnalysis?.level5_variance) {
    const v = profile.deepAnalysis.level5_variance;
    systemInstruction += `
      \n[STRICT STYLE RULES - Level 5 Variance]
      - Ending Habits: Use these sentence endings: ${v.endingHabits.join(', ')}.
      - Quirks: Incorporate these quirks: ${v.humanQuirks.join(', ')}.
      - Breathing: ${v.sentenceBreathing}
      - Do NOT sound like a generic AI. Be imperfect, human, and use the specific patterns identified.
    `;
  }

  let userPrompt = `
    Write a ${contentType} about: "${topic}".
    
    [Reference Material]:
    ${referenceText}
  `;

  // **Contextual Anchoring** (Experience Injection)
  if (experienceContext) {
    userPrompt += `
      \n[CRITICAL INSTRUCTION - STORY ANCHOR]
      Start the content by narrating the following specific experience/episode provided by the user.
      Do NOT write a generic introduction. Jump straight into this story to hook the reader.
      
      User's Episode: "${experienceContext}"
    `;
  }

  const result = await ai.models.generateContentStream({
    model: 'gemini-3-pro-preview',
    contents: userPrompt,
    config: {
      systemInstruction,
      temperature: 0.85, // Slightly higher for variance
      topP: 0.95,
    }
  });

  for await (const chunk of result) {
    const text = chunk.text;
    if (text) onStream(text);
  }
};

// --- BLOG LONG-FORM FUNCTIONS ---

export const generateBlogOutline = async (topic: string, profile: DigitalTwinProfile, experienceContext?: string): Promise<OutlineItem[]> => {
  const ai = getGenAI();
  const prompt = `
    Create a detailed blog post outline for the topic: "${topic}".
    The target audience is: ${profile.targetAudience}.
    ${experienceContext ? `Include this experience as the opening hook: "${experienceContext}"` : ''}
    
    Return a JSON array of objects with 'id', 'title', and 'description' for each chapter.
    
    [STRICT FORMATTING RULES]
    1. 'title': Short Chapter Heading ONLY (e.g., "1. Introduction"). 
       - MUST be a single line.
       - NO bullet points, NO summaries, NO newlines in 'title'.
       - NEVER include the description text in the title.
    2. 'description': Detailed content instructions and bullet points go here.
    3. SEPARATION: Do NOT merge title and description. Put the "What" in title, and "How/Details" in description.
  `;

  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash',
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            id: { type: Type.STRING },
            title: { type: Type.STRING, description: "Short single-line title ONLY." },
            description: { type: Type.STRING, description: "Detailed content instructions." }
          }
        }
      }
    }
  });

  const parsed = JSON.parse(response.text || "[]");

  // Post-processing to fix "title containing description" issue
  return parsed.map((item: any) => {
    let finalTitle = item.title || "";
    let finalDesc = item.description || "";

    // Fix: If title contains newline, strictly split it
    if (finalTitle) {
        if (finalTitle.includes('\n') || finalTitle.includes('\r')) {
          const parts = finalTitle.split(/[\r\n]+/);
          finalTitle = parts[0].trim(); // Keep first line as title
          const extraDesc = parts.slice(1).join('\n').trim(); // Rest goes to description
          
          if (extraDesc) {
            finalDesc = finalDesc ? `${extraDesc}\n${finalDesc}` : extraDesc;
          }
        } 
        // Fallback: If title is suspiciously long and contains separators like " - " or ": "
        else if (finalTitle.length > 60) {
           const separatorRegex = /[:\-]\s+/;
           const match = finalTitle.match(separatorRegex);
           if (match && match.index && match.index > 5 && match.index < finalTitle.length - 10) {
               const part1 = finalTitle.substring(0, match.index).trim();
               const part2 = finalTitle.substring(match.index + match[0].length).trim();
               // Heuristic: If second part is long, it's likely description content
               if (part2.length > 20) {
                   finalTitle = part1;
                   finalDesc = finalDesc ? `${part2}\n${finalDesc}` : part2;
               }
           }
        }
    }

    return {
      ...item,
      title: finalTitle,
      description: finalDesc
    };
  });
};

export const generateBlogSection = async (
  topic: string, 
  item: OutlineItem, 
  profile: DigitalTwinProfile,
  context: string,
  sources: SourceMaterial[],
  isFirstSection: boolean,
  experienceContext?: string
): Promise<string> => {
  const ai = getGenAI();
  
  let prompt = `
    Write the blog section: "${item.title}"
    Description: ${item.description}
    Main Topic: ${topic}
    
    Context so far:
    ${context}
    
    Adopt the author's style: ${profile.analysisRaw}
  `;

  if (isFirstSection && experienceContext) {
    prompt += `\nIMPORTANT: Start immediately with this story/episode: "${experienceContext}". Do not use a generic opening.`;
  }

  const response = await ai.models.generateContent({
    model: 'gemini-3-pro-preview',
    contents: prompt,
  });

  return response.text || "";
};

export const generateBlogMetadata = async (fullContent: string, profile: DigitalTwinProfile) => {
  const ai = getGenAI();
  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash',
    contents: `
      Based on the following blog post, generate a catchy Title, an engaging Intro (2-3 sentences), a concluding Outro, and a short Summary.
      Match the tone: ${profile.tone.join(', ')}.
      
      Content: ${fullContent.substring(0, 10000)}
    `,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          intro: { type: Type.STRING },
          outro: { type: Type.STRING },
          summary: { type: Type.STRING }
        }
      }
    }
  });
  return JSON.parse(response.text || "{}");
};

export const generateBlogThumbnail = async (topic: string, summary: string): Promise<string | null> => {
  const ai = getGenAI();
  try {
    // Generate Prompt for Imagen
    const promptResp = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: `Create a detailed image prompt for a blog thumbnail about: "${topic}". Summary: "${summary}". Style: Minimalist, Corporate Memphis, High Quality.`
    });
    const imagePrompt = promptResp.text || topic;

    // Generate Image (using Flash Image for speed/cost, or Pro Image for quality)
    const imageResp = await ai.models.generateImages({
      model: 'imagen-3.0-generate-001', // Or 'gemini-2.5-flash-image' if supported for generation
      prompt: imagePrompt,
      config: { numberOfImages: 1, aspectRatio: '16:9' }
    });
    
    // @ts-ignore - Check SDK version for correct property
    const b64 = imageResp.generatedImages?.[0]?.image?.imageBytes;
    if (b64) return `data:image/png;base64,${b64}`;
    return null;
  } catch (e) {
    console.warn("Thumbnail generation failed", e);
    return null;
  }
};
