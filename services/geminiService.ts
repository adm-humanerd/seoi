import { GoogleGenAI, Type } from "@google/genai";
import { ContentType, DigitalTwinProfile, SourceMaterial } from "../types.ts";
// @ts-ignore
import mammoth from "mammoth";
// @ts-ignore
import JSZip from "jszip";

// Initialize Gemini Client
// Logic: Check for Custom User API Key in localStorage first, then fallback to system env key.
export const getGenAI = () => {
  const customKey = localStorage.getItem('custom_api_key_GEMINI');
  
  // @ts-ignore
  const systemKey = process.env.API_KEY;
  
  const apiKey = customKey || systemKey;

  if (!apiKey) {
    console.error("API Key not found. Please ensure process.env.API_KEY is configured or set a custom key in settings.");
  }
  return new GoogleGenAI({ apiKey: apiKey || "" });
};

// Helper: Read file as Text
const readFileAsText = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsText(file);
  });
};

// Helper: Read file as Base64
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

/**
 * Handles file uploads.
 */
export const processUploadedFile = async (file: File): Promise<{ title: string; content: string }> => {
  const fileType = file.type;
  const ai = getGenAI();

  try {
    // 1. Handle PDF
    if (fileType === 'application/pdf') {
      const base64 = await fileToBase64(file);
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: {
          parts: [
            { inlineData: { mimeType: 'application/pdf', data: base64 } },
            { text: "Extract all text content from this PDF document explicitly." }
          ]
        }
      });
      return { title: file.name, content: response.text || "" };
    } 
    
    // 2. Handle Images
    else if (fileType.startsWith('image/')) {
      const base64 = await fileToBase64(file);
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: {
          parts: [
            { inlineData: { mimeType: fileType, data: base64 } },
            { text: "Transcribe any text found in this image. If no text, describe the visual content in detail." }
          ]
        }
      });
      return { title: file.name, content: response.text || "" };
    }

    // 3. Handle DOCX
    else if (fileType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
      const arrayBuffer = await file.arrayBuffer();
      const result = await mammoth.extractRawText({ arrayBuffer });
      return { title: file.name, content: result.value || "" };
    }

    // 4. Handle PPTX
    else if (fileType === 'application/vnd.openxmlformats-officedocument.presentationml.presentation') {
      const arrayBuffer = await file.arrayBuffer();
      const zip = new JSZip();
      await zip.loadAsync(arrayBuffer);
      let slidesText: string[] = [];
      const slideFiles = Object.keys(zip.files).filter(path => path.startsWith("ppt/slides/slide") && path.endsWith(".xml"));
      
      slideFiles.sort((a, b) => {
        const numA = parseInt(a.match(/slide(\d+)\.xml/)?.[1] || "0");
        const numB = parseInt(b.match(/slide(\d+)\.xml/)?.[1] || "0");
        return numA - numB;
      });

      const parser = new DOMParser();
      for (const slidePath of slideFiles) {
        // Fix for TS error: Object is possibly 'null'
        const zipFile = zip.file(slidePath);
        if (!zipFile) continue;

        const slideXml = await zipFile.async("string");
        const xmlDoc = parser.parseFromString(slideXml, "text/xml");
        const textNodes = xmlDoc.getElementsByTagName("a:t");
        let slideContent = "";
        for (let i = 0; i < textNodes.length; i++) slideContent += textNodes[i].textContent + " ";
        if (slideContent.trim()) {
           const slideNum = slidePath.match(/slide(\d+)\.xml/)?.[1] || "?";
           slidesText.push(`[Slide ${slideNum}]\n${slideContent.trim()}`);
        }
      }
      return { title: file.name, content: slidesText.join("\n\n") || "" };
    }

    // 5. Fallback Text
    else {
      const text = await readFileAsText(file);
      return { title: file.name, content: text };
    }
  } catch (e) {
    console.error("File processing error:", e);
    throw new Error("FAILED_TO_PROCESS_FILE");
  }
};

/**
 * Extracts content from a URL using Google Search Grounding.
 */
export const extractContentFromUrl = async (url: string): Promise<{ title: string; content: string; links: string[] }> => {
  try {
    const parsedUrl = new URL(url);
    if (!['http:', 'https:'].includes(parsedUrl.protocol)) throw new Error("INVALID_PROTOCOL");
  } catch (e: any) {
    throw new Error(e.message === "INVALID_PROTOCOL" ? "INVALID_URL_PROTOCOL" : "INVALID_URL_FORMAT");
  }

  const prompt = `
    Access this URL: ${url}
    
    Task:
    1. Extract the main title of the page or video.
    2. Extract the full main content text. If it's a video, provide a detailed transcript or comprehensive summary.
    
    Output Format:
    TITLE: [Title]
    CONTENT_START
    [Content]
    CONTENT_END
  `;

  const ai = getGenAI();
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        tools: [{ googleSearch: {} }],
        // responseMimeType is not allowed with googleSearch
      }
    });

    const text = response.text || "";
    
    // Extract Grounding Links
    const links: string[] = [];
    const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;
    if (chunks) {
      chunks.forEach((chunk: any) => {
        if (chunk.web?.uri) links.push(chunk.web.uri);
      });
    }
    const uniqueLinks = Array.from(new Set(links));

    // Parse Text
    const titleMatch = text.match(/TITLE:\s*(.*)/);
    const title = titleMatch ? titleMatch[1].trim() : "Untitled Source";
    const contentMatch = text.match(/CONTENT_START([\s\S]*?)CONTENT_END/);
    let content = contentMatch ? contentMatch[1].trim() : text.replace(/TITLE:.*\n?/, '').trim();

    if (!content) throw new Error("NO_CONTENT");

    return { title, content, links: uniqueLinks };
  } catch (error: any) {
    console.error("URL Extraction Error:", error);
    if (error.message?.includes("candidates") || error.message?.includes("safety")) throw new Error("SAFETY_ERROR");
    if (error.message?.includes("404")) throw new Error("CONTENT_NOT_FOUND");
    throw error;
  }
};

/**
 * Analyzes style using Gemini 3 Pro with Thinking.
 */
export const analyzeStyle = async (sources: SourceMaterial[]): Promise<DigitalTwinProfile> => {
  const styleSources = sources.filter(s => s.category === 'STYLE');
  if (styleSources.length === 0) throw new Error("분석할 '말투 학습용(Style)' 소스 데이터가 없습니다.");

  const combinedText = styleSources.map(s => `[Title: ${s.title}]\n${s.content}`).join("\n\n---\n\n");
  
  const prompt = `
    Analyze the following texts to create a "Digital Twin" author profile.
    Focus deeply on the nuances of tone, sentence rhythm, and vocabulary choice.
    
    Texts:
    ${combinedText.substring(0, 100000)} 
  `;

  const ai = getGenAI();
  const response = await ai.models.generateContent({
    model: 'gemini-3-pro-preview', // Upgraded model
    contents: prompt,
    config: {
      thinkingConfig: { thinkingBudget: 2048 }, // Enable Thinking for deep analysis
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          tone: { type: Type.ARRAY, items: { type: Type.STRING } },
          keywords: { type: Type.ARRAY, items: { type: Type.STRING } },
          sentenceStructure: { type: Type.STRING },
          targetAudience: { type: Type.STRING },
          analysisRaw: { type: Type.STRING },
        },
        required: ["tone", "keywords", "sentenceStructure", "targetAudience", "analysisRaw"]
      }
    }
  });

  const text = response.text;
  if (!text) throw new Error("분석 결과를 생성하지 못했습니다.");
  
  const profile = JSON.parse(text) as DigitalTwinProfile;
  profile.analyzedAt = Date.now();
  return profile;
};

/**
 * Generates content using Gemini 3 Pro with Thinking.
 */
export const generateContent = async (
  profile: DigitalTwinProfile, 
  sources: SourceMaterial[], 
  topic: string, 
  type: ContentType
): Promise<string> => {
  const knowledgeSources = sources.filter(s => s.category === 'KNOWLEDGE');
  const styleSources = sources.filter(s => s.category === 'STYLE');

  const contextSample = knowledgeSources
    .slice(0, 10)
    .map(s => `[Source: ${s.title}]\n${s.content.substring(0, 3000)}`)
    .join("\n\n");

  const styleSample = styleSources
    .slice(0, 3)
    .map(s => `[Style Example: ${s.title}]\n${s.content.substring(0, 1000)}`)
    .join("\n\n");

  const prompt = `
    Act as the "Digital Twin" of the author defined below. 
    You MUST mimic their specific tone, vocabulary, and sentence structure perfectly.
    
    === PROFILE ===
    Tone: ${profile.tone.join(", ")}
    Keywords: ${profile.keywords.join(", ")}
    Structure: ${profile.sentenceStructure}
    Audience: ${profile.targetAudience}

    === STYLE SAMPLES ===
    ${styleSample}

    === KNOWLEDGE BASE ===
    ${contextSample || "Use general knowledge."}

    === TASK ===
    Topic: "${topic}"
    Format: ${type}
    Language: Korean (default).
    Output: Only the content body.
  `;

  const ai = getGenAI();
  const response = await ai.models.generateContent({
    model: 'gemini-3-pro-preview',
    contents: prompt,
    config: {
      temperature: 0.8,
      thinkingConfig: { thinkingBudget: 2048 } // Enable Thinking for creative writing
    }
  });

  return response.text || "생성 실패";
};